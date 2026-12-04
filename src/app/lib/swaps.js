/** The market tape (GET /api/swaps). Pure, so `node --test` runs its tests. */

const HOUR_MS = 3_600_000

/**
 * The last hour of the pool, from the swaps loaded so far (newest first).
 * atLeast: every loaded swap is inside the hour and older ones exist (hasMore),
 * so the real count may be higher.
 */
export function lastHourSummary(swaps, nowMs, hasMore = false) {
  const since = nowMs - HOUR_MS
  let count = 0
  let buys = 0
  let sells = 0
  let boughtQuote = 0
  let soldQuote = 0
  let allInside = swaps.length > 0
  for (const s of swaps) {
    const t = Date.parse(s.at)
    if (!Number.isFinite(t) || t < since) {
      allInside = false
      continue
    }
    count += 1
    const q = Number(s.quote)
    if (s.side === 'buy') {
      buys += 1
      if (Number.isFinite(q)) boughtQuote += q
    } else if (s.side === 'sell') {
      sells += 1
      if (Number.isFinite(q)) soldQuote += q
    }
  }
  return { count, buys, sells, boughtQuote, soldQuote, atLeast: allInside && hasMore }
}
