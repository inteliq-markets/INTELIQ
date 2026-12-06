/**
 * How the live INTELIQ agent decides, in one place, for the parts of the site
 * that explain or simulate it: the demo console (/agent), the Execution
 * section and the "How it works" loop. Pure, so `node --test` runs its tests.
 *
 * The defaults below are the live agent's own (strategy v1.0 and its risk
 * limits). Where the live API is connected, the site loads the current values
 * from GET /api/strategy and GET /api/limits instead (see useLiveRules), so the
 * demo follows whatever the real agent runs.
 */

/** The live agent's starting strategy (v1.0). */
export const DEFAULT_STRATEGY = {
  edgeBps: 50, // the edge it wants on top of the round-trip fee
  refHalflifeMin: 30, // half-life of the moving average it trades around
  targetTokenPct: 50, // share of capital it steers toward the token
  sizeScale: 1,
  volHigh: 0.03, // volatility (per minute) at which a market counts as volatile
  thinImpactBps: 100, // price impact of a probe trade at which a market counts as thin
  trendPct: 10, // price move over an hour at which a market counts as trending
  states: {
    calm: { thresholdMult: 1, sizeMult: 1, allowBuys: true, allowSells: true },
    trending_up: { thresholdMult: 1.25, sizeMult: 0.75, allowBuys: true, allowSells: true },
    trending_down: { thresholdMult: 1.5, sizeMult: 0.5, allowBuys: false, allowSells: true },
    thin: { thresholdMult: 1.5, sizeMult: 0.5, allowBuys: true, allowSells: true },
    volatile: { thresholdMult: 2, sizeMult: 0.5, allowBuys: true, allowSells: true },
  },
}

/** The live agent's risk limits. Each can be made stricter, never looser than its ceiling. */
export const DEFAULT_LIMITS = {
  maxTradePct: 10, // % of capital in one trade
  maxImpactBps: 100, // how far one trade may move the price
  maxWindowMoveBps: 300, // how far its own trades may move the price over an hour
  maxVolumeSharePct: 40, // its share of the pool's volume over an hour
  maxNetBuyPct24h: 40, // % of capital it may net-buy over 24 hours
  oppositeSideGapSec: 300, // wait between a buy and a sell
  minTradeGapSec: 60, // wait between any two trades
  maxTradesPerHour: 20,
  maxDailyLossPct: 5, // pauses trading until 00:00 UTC
  maxDrawdownPct: 15, // stops it until the operator resumes it
}

/** Trades are sized so one moves the price about this much, before the state's size multiplier. */
export const DEPTH_TARGET_BPS = 70

/** The market states, least careful first. Manipulated and unknown never trade. */
export const STATE_ORDER = ['calm', 'trending_up', 'thin', 'trending_down', 'volatile', 'manipulated', 'unknown']

export const STATES = {
  calm: { label: 'Calm', note: 'Orderly two-way trading. It trades normally.' },
  trending_up: { label: 'Trending up', note: 'A sustained rise. It waits for a larger move and trades smaller.' },
  trending_down: { label: 'Trending down', note: 'A sustained fall. It stops buying, waits for a larger move and trades at half size.' },
  thin: { label: 'Thin', note: 'Little liquidity: small trades move the price. Larger move needed, half size.' },
  volatile: { label: 'Volatile', note: 'Large, fast swings. It doubles the move it needs and trades at half size.' },
  manipulated: { label: 'Manipulated', note: 'Signs of wash trading, sandwiches or engineered jumps. It stands down.', alarm: true },
  unknown: { label: 'Unknown', note: 'Too little or stale data to judge. It stands down until it can.', alarm: true },
}

export const stateLabel = (state) => STATES[state]?.label ?? STATES.unknown.label

/** Whichever of two states is more careful: Claude's read can tighten the rules, never loosen them. */
export function moreCareful(a, b) {
  const rank = (s) => {
    const i = STATE_ORDER.indexOf(s)
    return i < 0 ? STATE_ORDER.length : i
  }
  if (!b) return a
  if (!a) return b
  return rank(b) > rank(a) ? b : a
}

/** A state's trading settings, or null when it never trades (manipulated, unknown). */
export function stateSettings(strategy, state) {
  return strategy?.states?.[state] ?? null
}

/**
 * The trade line in %: how far the price has to sit from its moving average
 * before the agent trades. The edge plus the round-trip fee, times the
 * state's "move needed" multiplier.
 */
export function tradeLinePct(strategy, feePct, state) {
  const settings = stateSettings(strategy, state)
  if (!settings) return null
  return (strategy.edgeBps / 100 + 2 * feePct) * settings.thresholdMult
}

/**
 * The rules' read of a market:
 *   { enoughData, stale, volatility (per minute), changePct (over an hour), impactBps (of a probe trade) }
 * → { state, reason }. Every rule that fires counts; the most careful one wins.
 */
export function classify(m, strategy = DEFAULT_STRATEGY) {
  if (!m.enoughData || m.stale) return { state: 'unknown', reason: m.stale ? 'The pool could not be read.' : 'Not enough history yet.' }
  const fired = []
  if (m.impactBps >= strategy.thinImpactBps) fired.push(['thin', `A probe trade would move the price ${Math.round(m.impactBps)} bps, past the ${strategy.thinImpactBps} bps line.`])
  if (m.volatility >= strategy.volHigh) fired.push(['volatile', `Volatility is ${(m.volatility * 100).toFixed(2)}% a minute, past the ${(strategy.volHigh * 100).toFixed(1)}% line.`])
  if (m.changePct >= strategy.trendPct) fired.push(['trending_up', `Up ${m.changePct.toFixed(1)}% in the last hour, past the ${strategy.trendPct}% line.`])
  if (m.changePct <= -strategy.trendPct) fired.push(['trending_down', `Down ${Math.abs(m.changePct).toFixed(1)}% in the last hour, past the ${strategy.trendPct}% line.`])
  if (!fired.length) return { state: 'calm', reason: 'No rule fired.' }
  const [state, reason] = fired.reduce((best, next) => (moreCareful(best[0], next[0]) === next[0] ? next : best))
  return { state, reason }
}

/**
 * What the agent would do at a distance `dPct` (%) from its moving average:
 *   { action: 'buy' | 'sell' | null, wait: reason code | null, t }
 * The reason codes are the live agent's own (see src/app/lib/words.js WAIT).
 */
export function decide(strategy, feePct, state, dPct) {
  const settings = stateSettings(strategy, state)
  if (!settings) return { action: null, wait: state === 'manipulated' ? 'state_manipulated' : 'state_unknown', t: null }
  const t = tradeLinePct(strategy, feePct, state)
  if (Math.abs(dPct) < t) return { action: null, wait: 'inside_band', t }
  const action = dPct < 0 ? 'buy' : 'sell'
  if (action === 'buy' && settings.allowBuys === false) return { action: null, wait: 'buys_off', t }
  if (action === 'sell' && settings.allowSells === false) return { action: null, wait: 'sells_off', t }
  return { action, wait: null, t }
}

const fmt = (v, digits = 2) => `${v.toFixed(digits)}%`
const signed = (v) => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v))}`

/** A wait reason in words, as the live app words it. */
export function waitText(code, dPct, t) {
  switch (code) {
    case 'inside_band':
      return `The price is ${signed(dPct)} from its average; it trades only past ±${fmt(t)}.`
    case 'state_manipulated':
      return 'Market flagged as manipulated, so it stands down.'
    case 'state_unknown':
      return 'Market state unknown, so it stands down.'
    case 'buys_off':
      return 'It would buy, but buying is off in this market state.'
    case 'sells_off':
      return 'It would sell, but selling is off in this market state.'
    case 'no_tokens':
      return 'No tokens to sell.'
    case 'no_capital':
      return 'No capital to trade with.'
    default:
      return String(code)
  }
}

/** A fill's reason, as the live app words it. */
export const fillText = (dPct, t) => `The price was ${signed(dPct)} from its average, past the ±${fmt(t)} line.`

/**
 * The live API's strategy and limits (GET /api/strategy, GET /api/limits) as
 * the plain objects above. Anything missing or invalid keeps its default.
 */
export function fromApi(strategyBody, limitsBody) {
  const params = strategyBody?.active?.params
  const strategy = { ...DEFAULT_STRATEGY, states: { ...DEFAULT_STRATEGY.states } }
  if (params && typeof params === 'object') {
    for (const key of Object.keys(DEFAULT_STRATEGY)) {
      if (key === 'states') continue
      if (Number.isFinite(params[key])) strategy[key] = params[key]
    }
    for (const [state, settings] of Object.entries(params.states ?? {})) {
      if (settings && Number.isFinite(settings.thresholdMult) && Number.isFinite(settings.sizeMult)) {
        strategy.states[state] = { ...DEFAULT_STRATEGY.states[state], ...settings }
      }
    }
  }
  const limits = { ...DEFAULT_LIMITS }
  for (const key of Object.keys(DEFAULT_LIMITS)) {
    const v = limitsBody?.limits?.[key]?.value
    if (Number.isFinite(v)) limits[key] = v
  }
  return { strategy, limits, version: strategyBody?.active?.label ?? strategyBody?.active?.id ?? null }
}
