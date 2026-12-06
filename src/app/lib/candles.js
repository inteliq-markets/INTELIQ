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

export const MAX_CANDLES = 360 // the most candles kept: zooming out shows up to this many
export const VIEW_CANDLES = 120 // how many show before any zoom

function clean(swaps) {
  return swaps
    .map((s) => ({ t: Date.parse(s.at), p: Number(s.priceAfter), q: Number(s.quote) || 0, ours: Boolean(s.ours), side: s.side }))
    .filter((s) => Number.isFinite(s.t) && Number.isFinite(s.p) && s.p > 0)
    .sort((a, b) => a.t - b.t)
}

/**
 * Candles the way Dexscreener or pump.fun draw them: one only for a period
 * in which somebody traded. Quiet periods get no candle, so the chart stops
 * at the last trade, and the next candle opens at the last price.
 * swaps: [{ at, priceAfter, quote, ours, side }] in any order.
 * → [{ t, open, high, low, close, volume, ours, ourBuys, ourSells, trades }], oldest first, at most `max`.
 */
export function tradeCandles(swaps, { intervalMs, max = MAX_CANDLES }) {
  const out = []
  let c = null
  let prev = null
  for (const s of clean(swaps)) {
    const t = Math.floor(s.t / intervalMs) * intervalMs
    if (!c || c.t !== t) {
      const open = prev ?? s.p
      c = { t, open, high: open, low: open, close: open, volume: 0, ours: 0, ourBuys: 0, ourSells: 0, trades: 0 }
      out.push(c)
    }
    c.high = Math.max(c.high, s.p)
    c.low = Math.min(c.low, s.p)
    c.close = s.p
    c.volume += s.q
    c.trades += 1
    if (s.ours) {
      c.ours += s.q
      if (s.side === 'buy') c.ourBuys += 1
      else c.ourSells += 1
    }
    prev = s.p
  }
  return out.slice(-max)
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

