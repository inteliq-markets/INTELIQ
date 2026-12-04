/** When to fetch again. Pure, so `node --test` runs its tests. */

/** How long to wait before fetching again: never sooner than minGapMs after the last fetch. */
export function nextFetchDelay(lastFetchAt, now, minGapMs) {
  if (!Number.isFinite(lastFetchAt)) return 0
  return Math.max(0, lastFetchAt + minGapMs - now)
}

/** The wait after failures in a row: 5 s, 15 s, then every 60 s. */
export function backoffMs(failures) {
  if (failures <= 1) return 5_000
  if (failures === 2) return 15_000
  return 60_000
}

/** A 429's wait: its Retry-After in seconds, at least 5 s and at most 5 min. */
export function retryAfterMs(retryAfterSec) {
  const n = Number(retryAfterSec)
  return Math.min(300_000, Math.max(5_000, Number.isFinite(n) ? n * 1000 : 0))
}

/**
 * How long to wait before an automatic reload: the gap since the last fetch, or the hold a 429 set
 * (notBefore, a timestamp), whichever ends later. A non-finite notBefore is no hold.
 */
export function reloadDelay({ lastFetchAt, notBefore, now, minGapMs }) {
  const gap = nextFetchDelay(lastFetchAt, now, minGapMs)
  const hold = Number.isFinite(notBefore) ? notBefore - now : 0
  return Math.max(gap, hold, 0)
}
