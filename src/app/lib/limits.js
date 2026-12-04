import { fmtAmount, fmtDuration } from './format.js'

/**
 * The agent's risk limits (GET /api/limits) in plain words, for the Safety tab.
 * Pure, so `node --test` runs its tests.
 */
const LIMITS = {
  maxTradePct: { label: 'Trade size', unit: 'pct', words: (v) => `One trade may use at most ${v} of capital.` },
  maxTradeQuote: {
    label: 'Trade size cap',
    unit: 'quote',
    words: (v) => `One trade may be at most ${v}.`,
    none: (quote) => `No fixed cap in ${quote} on one trade.`,
  },
  maxImpactBps: { label: 'Price impact', unit: 'bps', words: (v) => `One trade may move the price at most ${v}.` },
  maxWindowMoveBps: { label: 'Hourly price move', unit: 'bps', words: (v) => `Its own trades may move the price at most ${v} in total over an hour.` },
  maxVolumeSharePct: { label: 'Volume share', unit: 'pct', words: (v) => `It may make at most ${v} of the pool’s volume over an hour.` },
  maxNetBuyPct24h: { label: 'Net buying', unit: 'pct', words: (v) => `It may net-buy at most ${v} of capital over 24 hours.` },
  oppositeSideGapSec: { label: 'Buy–sell gap', unit: 'sec', words: (v) => `It waits at least ${v} between a buy and a sell.` },
  minTradeGapSec: { label: 'Trade gap', unit: 'sec', words: (v) => `It waits at least ${v} between any two trades.` },
  maxTradesPerHour: { label: 'Trades per hour', unit: 'count', words: (v) => `At most ${v} trades an hour.` },
  maxDailyLossPct: { label: 'Daily loss', unit: 'pct', words: (v) => `A loss of ${v} in a day pauses trading until 00:00 UTC.` },
  maxDrawdownPct: { label: 'Drawdown', unit: 'pct', words: (v) => `A fall of ${v} from its peak stops it until the operator resumes it.` },
}

/** The order the Safety tab lists them in. */
export const LIMIT_ORDER = Object.keys(LIMITS)

function unitText(unit, v, quote) {
  switch (unit) {
    case 'pct':
      return `${v}%`
    case 'bps':
      return `${v} bps`
    case 'quote':
      return `${fmtAmount(v)} ${quote}`
    case 'sec':
      return fmtDuration(v)
    default:
      return String(v)
  }
}

function boundText(def, limit, quote) {
  if (limit.moreCareful === 'higher') return Number.isFinite(limit.floor) ? `Can’t go under ${unitText(def.unit, limit.floor, quote)}.` : null
  if (limit.ceiling === null || limit.ceiling === undefined) return 'No ceiling.'
  return `Can’t be raised past ${unitText(def.unit, limit.ceiling, quote)}.`
}

/**
 * GET /api/limits → [{ key, label, text, bound, corrupt }]. Known limits come
 * first, in LIMIT_ORDER; a limit this site does not know yet follows with its
 * raw name and value.
 */
export function limitRows(limits, quote = 'quote') {
  if (!limits || typeof limits !== 'object') return []
  const known = LIMIT_ORDER.filter((k) => Object.hasOwn(limits, k))
  const unknown = Object.keys(limits).filter((k) => !Object.hasOwn(LIMITS, k))
  return [...known, ...unknown].map((key) => {
    const limit = limits[key] ?? {}
    const def = Object.hasOwn(LIMITS, key) ? LIMITS[key] : null
    if (!def) return { key, label: key, text: `${key}: ${limit.value ?? '—'}`, bound: null, corrupt: Boolean(limit.corrupt) }
    if (limit.corrupt) {
      return { key, label: def.label, text: 'Not a valid number. Trading is paused until the operator sets it.', bound: null, corrupt: true }
    }
    const unset = limit.value === null || limit.value === undefined
    const text = unset ? (def.none ? def.none(quote) : 'Not set.') : def.words(unitText(def.unit, limit.value, quote))
    return { key, label: def.label, text, bound: boundText(def, limit, quote), corrupt: false }
  })
}
