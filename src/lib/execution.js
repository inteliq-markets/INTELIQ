import { DEPTH_TARGET_BPS, stateLabel, stateSettings, tradeLinePct, waitText } from './agentRules.js'

/**
 * What the live agent would do with one trade on an example pool, using its
 * own rules (src/lib/agentRules.js): the market state, the trade line around
 * the moving average, depth-based sizing and the price-impact limit. The pools
 * are made up; the rules are the live agent's.
 */

export const pct = (v) => `${Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)}%`
export const signedPct = (v) => `${v >= 0 ? '+' : '−'}${pct(Math.abs(v))}`
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 })
export const money = (v) => (v >= 1000 ? usd.format(v) : `$${Math.round(v)}`)

/** How far a trade of `size` (USD) moves a constant-product pool's price, in bps. `d` is size / quote reserve. */
export const impactBps = (side, d) => (side === 'buy' ? (1 + d) ** 2 - 1 : 1 - 1 / (1 + d) ** 2) * 10_000

/** The most it trades at once on this pool: sized so one trade moves the price about DEPTH_TARGET_BPS, times the state's size. */
export function maxSize(pool, strategy) {
  const settings = stateSettings(strategy, pool.state)
  if (!settings) return 0
  const reserve = pool.tvl / 2
  return reserve * (Math.sqrt(1 + DEPTH_TARGET_BPS / 10_000) - 1) * settings.sizeMult * strategy.sizeScale
}

/**
 * The verdict for a `side` trade of `size` USD on `pool`:
 *   { verdict, tone: 'go' | 'adjust' | 'wait' | 'stop', reason, t, max, fill, d, impact }
 * `d` is the trade shown on the curve (size / quote reserve).
 */
export function assess(pool, side, size, strategy, limits) {
  const reserve = pool.tvl / 2
  const feePct = pool.feeBps / 100
  const settings = stateSettings(strategy, pool.state)
  const t = tradeLinePct(strategy, feePct, pool.state)
  const max = maxSize(pool, strategy)
  const base = { t, max, fill: 0, d: size / reserve, impact: impactBps(side, size / reserve) }
  const label = stateLabel(pool.state).toLowerCase()

  if (!settings) {
    return { ...base, verdict: 'Stand down', tone: 'stop', reason: `${waitText(`state_${pool.state}`)} Nothing trades, whatever the price.` }
  }
  if (side === 'buy' && settings.allowBuys === false) {
    return { ...base, verdict: 'Wait', tone: 'wait', reason: `${waitText('buys_off')} In a ${label} market it only sells.` }
  }
  if (side === 'sell' && settings.allowSells === false) {
    return { ...base, verdict: 'Wait', tone: 'wait', reason: waitText('sells_off') }
  }
  const past = side === 'buy' ? pool.dPct <= -t : pool.dPct >= t
  if (!past) {
    const where = side === 'buy' ? `buys only below −${pct(t)}` : `sells only above +${pct(t)}`
    return { ...base, verdict: 'Wait', tone: 'wait', reason: `The price is ${signedPct(pool.dPct)} from its average; it ${where}.` }
  }

  const fill = Math.min(size, max)
  const d = fill / reserve
  const impact = impactBps(side, d)
  if (impact > limits.maxImpactBps) {
    return { ...base, fill, d, impact, verdict: 'Blocked', tone: 'stop', reason: `It would move the price ${Math.round(impact)} bps, past the ${limits.maxImpactBps} bps limit.` }
  }
  const why = `The price is ${signedPct(pool.dPct)} from its average, past the ±${pct(t)} line.`
  if (fill < size) {
    return {
      ...base,
      fill,
      d,
      impact,
      verdict: `Sized to ${money(fill)}`,
      tone: 'adjust',
      reason: `${why} It ${side}s ${money(fill)}, not ${money(size)}: sized to this pool’s depth${
        settings.sizeMult < 1 ? `, at ${Math.round(settings.sizeMult * 100)}% size in a ${label} market` : ''
      }.`,
    }
  }
  return { ...base, fill, d, impact, verdict: side === 'buy' ? 'Buy' : 'Sell', tone: 'go', reason: `${why} The trade moves it ${Math.round(impact)} bps.` }
}
