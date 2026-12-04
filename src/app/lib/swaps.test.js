import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lastHourSummary } from './swaps.js'

const now = Date.parse('2026-12-03T12:00:00Z')
const swap = (at, side, quote) => ({ at, side, quote: String(quote) })

test('counts the last hour’s buys and sells and their quote', () => {
  const swaps = [
    swap('2026-12-03T11:59:00Z', 'buy', 10),
    swap('2026-12-03T11:30:00Z', 'sell', 4.5),
    swap('2026-12-03T11:10:00Z', 'buy', 2),
    swap('2026-12-03T10:30:00Z', 'buy', 100),
  ]
  assert.deepEqual(lastHourSummary(swaps, now, true), { count: 3, buys: 2, sells: 1, boughtQuote: 12, soldQuote: 4.5, atLeast: false })
})

test('when every loaded swap is inside the hour and older ones exist, the count is a floor', () => {
  const swaps = [swap('2026-12-03T11:59:00Z', 'buy', 1), swap('2026-12-03T11:58:00Z', 'sell', 1)]
  assert.equal(lastHourSummary(swaps, now, true).atLeast, true)
  assert.equal(lastHourSummary(swaps, now, false).atLeast, false)
})

test('no swaps', () => {
  assert.deepEqual(lastHourSummary([], now, true), { count: 0, buys: 0, sells: 0, boughtQuote: 0, soldQuote: 0, atLeast: false })
})
