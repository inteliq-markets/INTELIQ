/**
 * Candles from the pool's swaps (GET /api/swaps): each swap carries the pool
 * price right after it, so a candle's high, low and close are real prices,
 * not samples. Pure, so `node --test` runs its tests.
 */

export const TIMEFRAMES = [
  { id: '1s', label: '1s', ms: 1_000 },
  { id: '30s', label: '30s', ms: 30_000 },
  { id: '1m', label: '1m', ms: 60_000 },
  { id: '5m', label: '5m', ms: 5 * 60_000 },
  { id: '15m', label: '15m', ms: 15 * 60_000 },
  { id: '1h', label: '1h', ms: 60 * 60_000 },
  { id: '4h', label: '4h', ms: 4 * 60 * 60_000 },
  { id: '1d', label: '1d', ms: 24 * 60 * 60_000 },
]

export const MAX_CANDLES = 360 // the most candles built: zooming out shows up to this many
export const VIEW_CANDLES = 120 // how many show before any zoom
export const MIN_SLOTS = 24 // a young pool still gets a full-width chart, filled from the right

/** The earliest time the chart can show for this candle size: older swaps aren't needed. */
export const neededSince = (intervalMs, now) => Math.floor(now / intervalMs) * intervalMs - (MAX_CANDLES - 1) * intervalMs

function clean(swaps) {
  return swaps
    .map((s) => ({ t: Date.parse(s.at), p: Number(s.priceAfter), q: Number(s.quote) || 0, ours: Boolean(s.ours), side: s.side }))
    .filter((s) => Number.isFinite(s.t) && Number.isFinite(s.p) && s.p > 0)
    .sort((a, b) => a.t - b.t)
}

/**
 * swaps: [{ at, priceAfter, quote, ours, side }] in any order.
 * live:  the latest pool price from the agent's tick, { at, mid }, used for
 *        the newest candle's close when it is newer than the last swap.
 * → [{ t, empty } | { t, open, high, low, close, volume, ours, ourBuys, ourSells, trades }], oldest first.
 * A minute without swaps is a flat candle at the last price; slots from
 * before the first recorded swap are `empty`.
 */
export function buildCandles(swaps, { intervalMs, now, live = null }) {
  const list = clean(swaps)
  if (!list.length) return []
  const lastStart = Math.floor(now / intervalMs) * intervalMs
  const firstStart = Math.floor(list[0].t / intervalMs) * intervalMs
  const available = Math.floor((lastStart - firstStart) / intervalMs) + 1
  const slots = Math.min(MAX_CANDLES, Math.max(MIN_SLOTS, available))
  const start = lastStart - (slots - 1) * intervalMs

  let i = 0
  let prev = null
  while (i < list.length && list[i].t < start) prev = list[i++].p

  const liveT = live ? Date.parse(live.at) : NaN
  const liveP = Number(live?.mid)
  const useLive = Number.isFinite(liveT) && Number.isFinite(liveP) && liveP > 0 && liveT >= list[list.length - 1].t

  const out = []
  for (let k = 0; k < slots; k += 1) {
    const t = start + k * intervalMs
    const inside = []
    while (i < list.length && list[i].t < t + intervalMs) inside.push(list[i++])
    if (prev === null && !inside.length) {
      out.push({ t, empty: true })
      continue
    }
    const open = prev ?? inside[0].p
    const c = { t, open, high: open, low: open, close: open, volume: 0, ours: 0, ourBuys: 0, ourSells: 0, trades: inside.length }
    for (const s of inside) {
      c.high = Math.max(c.high, s.p)
      c.low = Math.min(c.low, s.p)
      c.close = s.p
      c.volume += s.q
      if (s.ours) {
        c.ours += s.q
        if (s.side === 'buy') c.ourBuys += 1
        else c.ourSells += 1
      }
    }
    if (k === slots - 1 && useLive && liveT >= t) {
      c.close = liveP
      c.high = Math.max(c.high, liveP)
      c.low = Math.min(c.low, liveP)
    }
    out.push(c)
    prev = c.close
  }
  return out
}

/** "Nice" price levels for an axis between lo and hi: about `count` of them. */
export function priceTicks(lo, hi, count = 4) {
  if (!(hi > lo)) return [lo]
  const raw = (hi - lo) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  const ticks = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) ticks.push(v)
  return ticks
}

