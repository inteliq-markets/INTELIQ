/**
 * The agent's events in plain words, for the feed and the tabs.
 * Pure, so `node --test` runs its tests.
 */
import { capitalize, clock, fmtAmount, fmtPrice, humanize, pct, shortHash, signedPct } from './format.js'

// The agent's market states, as it acts on them.
export const STATE = {
  calm: { label: 'Calm', color: 'var(--color-accent-deep)', note: 'Orderly two-way trading. It trades normally.' },
  trending_up: { label: 'Trending up', color: 'var(--color-ink)', note: 'A sustained rise. It waits for a larger move and trades smaller.' },
  trending_down: { label: 'Trending down', color: 'var(--color-ink)', note: 'A sustained fall. It stops buying, waits for a larger move and trades at half size.' },
  thin: { label: 'Thin', color: 'var(--color-secondary)', note: 'Little liquidity: small trades move the price. Larger move needed, half size.' },
  volatile: { label: 'Volatile', color: 'var(--color-secondary)', note: 'Large, fast swings. It doubles the move it needs and trades at half size.' },
  manipulated: { label: 'Manipulated', color: 'var(--color-secondary)', note: 'Signs of wash trading, sandwiches or engineered jumps. It stands down.', alarm: true },
  unknown: { label: 'Unknown', color: 'color-mix(in srgb, var(--color-ink) 55%, transparent)', note: 'Too little or stale data to judge. It stands down until it can.' },
}
export const stateOf = (s) => STATE[s] ?? STATE.unknown

export const WAIT = {
  inside_band: (p) => `The price is ${signedPct(p.d)} from its average; it trades only past ±${pct(p.t)}.`,
  state_unknown: () => 'Market state unknown, so it stands down.',
  state_manipulated: () => 'Market flagged as manipulated, so it stands down.',
  below_min_trade: () => 'A trade this small would be under the minimum size.',
  buys_off: () => 'It would buy, but buying is off in this market state.',
  sells_off: () => 'It would sell, but selling is off in this market state.',
  no_price: () => 'No usable price this cycle.',
  no_capital: () => 'No capital to trade with.',
  no_tokens: () => 'No tokens to sell.',
}

export const OUTCOME = {
  wait: ['Waited', 'bg-ink/10 text-ink/75'],
  blocked: ['Blocked', 'bg-secondary/15 text-secondary'],
  paper_filled: ['Filled · paper', 'bg-accent/20 text-accent-deep'],
  paper_reverted: ['Reverted · paper', 'bg-secondary/15 text-secondary'],
  live_filled: ['Filled', 'bg-accent/20 text-accent-deep'],
  live_reverted: ['Reverted', 'bg-secondary/15 text-secondary'],
  live_pending: ['Pending', 'bg-ink text-paper'],
  error: ['Error', 'bg-secondary/15 text-secondary'],
}

export const KIND = {
  decision: 'Decision',
  trade: 'Trade',
  intel: 'Claude',
  status: 'Status',
  anomaly: 'Flag',
  learning: 'Learning',
  funding: 'Funding',
}

export const STATUS_REASON = {
  started: 'Agent started',
  risk: 'A loss limit stopped trading',
  barred: 'The send RPC barred the account for an hour',
  claude_pause: 'Claude asked for a pause',
  rebaseline: 'A limit was re-baselined on resume',
  limits_clamped: 'Limits brought within the ceilings at start',
  limits_corrupt: 'A stored limit was invalid: trading paused',
  recipient_is_trading: 'Safety stop: the fee recipient became the trading wallet',
  trade_stuck: 'A live trade is stuck',
  send_stuck: 'A send is stuck without its receipt',
}

export const COMMAND = {
  pause: 'Operator paused trading',
  resume: 'Operator resumed trading',
  kill: 'Operator stopped the agent',
  live: 'Operator changed the live switches',
  limits: 'Operator changed the risk limits',
  intel_run: 'Operator asked Claude for a read',
  funding_run: 'Operator ran a funding cycle',
  strategy_activate: 'Operator approved a strategy',
  strategy_reject: 'Operator rejected a strategy',
  strategy_rollback: 'Operator rolled back the strategy',
  learning_run: 'Operator started a learning cycle',
  trade_settle: 'Operator settled a stuck trade',
}

export const ANOMALY = {
  round_trip: 'Round trip: one trader bought and sold within a minute',
  sandwich: 'Sandwich: a trade was boxed in by another trader in one block',
  price_jump: 'Price jump: 8% or more within a minute',
  concentration: 'Concentration: one trader made half the hour’s volume',
  liquidity_change: 'Liquidity changed by a quarter with the price unmoved',
  stale_data: 'The pool could not be read for 30 s or more',
}

export const LEARNING = {
  cycle_finished: (e) => ['Learning cycle finished', e.detail ? `Outcome: ${String(e.detail).replaceAll('_', ' ')}` : ''],
  shadow_started: (e) => [`Strategy ${e.versionId} entered a shadow trial`, 'Traded on paper next to the active one before anyone can approve it.'],
  proposed: (e) => [`Strategy ${e.versionId} proposed`, 'It passed its trial and waits for the operator.'],
  activated: (e) => [`Strategy ${e.versionId} activated`, 'Now on probation: rolled back if it does worse.'],
  rejected: (e) => [`Strategy ${e.versionId} rejected`, e.detail?.reason ?? ''],
  rolled_back: (e) => [`Rolled back to strategy ${e.versionId}`, e.detail?.reason ?? ''],
  probation_passed: (e) => [`Strategy ${e.versionId} passed probation`, ''],
}

/** One feed item in words: { title, detail, chip: [label, classes] } */
export function describe(item, sym) {
  const d = item.data
  switch (item.kind) {
    case 'decision': {
      const p = d.proposal ?? {}
      const chip = OUTCOME[d.outcome] ?? [capitalize(String(d.outcome ?? '')), 'bg-ink/10 text-ink/75']
      if (d.outcome === 'wait') return { title: 'Wait', detail: (WAIT[p.reason] ?? (() => p.reason))(p), chip }
      if (d.outcome === 'blocked') {
        const failed = (d.checks ?? []).find((c) => !c.ok)
        return { title: `${capitalize(p.action)} blocked`, detail: failed ? `Risk check “${String(failed.code ?? 'check').replaceAll('_', ' ')}”: ${failed.detail}` : 'A risk check said no.', chip }
      }
      if (d.outcome === 'error') return { title: 'Error', detail: d.error ?? '', chip }
      const verb = p.action === 'sell' ? 'Sell' : 'Buy'
      const size = `${fmtAmount(p.amountInQuote)} ${sym.quote}`
      const why = `The price was ${signedPct(p.d)} from its average, past the ±${pct(p.t)} line.`
      return { title: `${verb} ${size}`, detail: d.error ? `${why} ${d.error}` : why, chip }
    }
    case 'trade': {
      const verb = d.side === 'sell' ? 'Sold' : 'Bought'
      const chip = d.status === 'filled' ? ['Filled', 'bg-accent/20 text-accent-deep'] : d.status === 'pending' ? ['Pending', 'bg-ink text-paper'] : ['Reverted', 'bg-secondary/15 text-secondary']
      return {
        title: `${verb} ${fmtAmount(d.token)} ${sym.token}`,
        detail: `For ${fmtAmount(d.quote)} ${sym.quote} at ${fmtPrice(d.price)} ${sym.quote} each, fee included.${d.mode === 'paper' ? ' Paper fill: priced on the real pool, never sent.' : ''}`,
        chip: [`${chip[0]}${d.mode === 'paper' ? ' · paper' : ''}`, chip[1]],
      }
    }
    case 'intel': {
      if (d.error) return { title: 'Claude’s read failed', detail: `${d.error}. The rules decide alone until the next read.`, chip: ['No read', 'bg-ink/10 text-ink/75'] }
      return {
        title: `Claude reads: ${stateOf(d.state).label}`,
        detail: (d.reasons ?? [])[0] ?? '',
        chip: [`${Math.round((d.confidence ?? 0) * 100)}% sure`, 'bg-ink/10 text-ink/75'],
      }
    }
    case 'status': {
      const title = d.command ? COMMAND[d.command.type] ?? `Operator: ${d.command.type}` : STATUS_REASON[d.reason] ?? 'Status changed'
      const pause = (d.pauses ?? [])[0]
      const detail = d.killed ? 'Stopped.' : d.paused && pause ? `Paused: ${pause.reason ?? pause.by}${pause.until ? ` until ${clock(pause.until)}` : ''}.` : d.paused ? 'Paused.' : 'Running.'
      return { title, detail, chip: [d.paused || d.killed ? 'Paused' : 'Running', d.paused || d.killed ? 'bg-ink text-paper' : 'bg-ink/10 text-ink/75'] }
    }
    case 'anomaly':
      return {
        title: ANOMALY[d.type] ?? `Flag: ${d.type}`,
        detail: d.expiresAt ? `In force until ${clock(d.expiresAt)}.${d.severity === 'critical' ? ' Critical: it stops trading until then.' : ''}` : '',
        chip: [d.severity === 'critical' ? 'Critical' : 'Warning', d.severity === 'critical' ? 'bg-secondary/15 text-secondary' : 'bg-ink/10 text-ink/75'],
      }
    case 'learning': {
      const [title, detail] = (LEARNING[d.reason] ?? ((e) => [`Learning: ${e.reason}`, '']))(d)
      return { title, detail, chip: ['Learning', 'bg-ink/10 text-ink/75'] }
    }
    case 'funding':
      return { title: 'Funding cycle', detail: d.status ? capitalize(String(d.status)) : '', chip: ['Funding', 'bg-ink/10 text-ink/75'] }
    default:
      return { title: item.kind, detail: '', chip: [item.kind, 'bg-ink/10 text-ink/75'] }
  }
}

const keyWords = (k) => humanize(k.replace(/([A-Z])/g, ' $1').toLowerCase())

/** A market flag's evidence in words: 'trader t_ab3b6b9455 · buy tx 0xaaaa…aaa8 · seconds 3' */
export function evidenceText(evidence) {
  if (!evidence || typeof evidence !== 'object') return ''
  return Object.entries(evidence)
    .map(([k, v]) => {
      const value = typeof v === 'number' ? fmtAmount(v) : typeof v === 'string' ? (v.startsWith('0x') ? shortHash(v) : v) : JSON.stringify(v)
      return `${keyWords(k)} ${value}`
    })
    .join(' · ')
}
