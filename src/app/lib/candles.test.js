import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_CANDLES, MIN_SLOTS, buildCandles, neededSince, priceTicks } from './candles.js'

const MIN = 60_000
const at = (ms) => new Date(ms).toISOString()
const NOW = Date.UTC(2026, 11, 6, 12, 0, 30) // 30 s into a minute

test('candles take open from the previous close and high/low/close from the swaps', () => {
  const swaps = [
    { at: at(NOW - 3 * MIN), priceAfter: 10, quote: '1', side: 'buy' },
    { at: at(NOW - 2 * MIN + 1000), priceAfter: 12, quote: '2', side: 'buy' },
    { at: at(NOW - 2 * MIN + 2000), priceAfter: 9, quote: '3', side: 'sell', ours: true },
    { at: at(NOW - 2 * MIN + 3000), priceAfter: 11, quote: '1', side: 'buy' },
  ]
  const candles = buildCandles(swaps, { intervalMs: MIN, now: NOW })
  assert.equal(candles.length, MIN_SLOTS)
  const busy = candles.find((c) => c.trades === 3)
  assert.deepEqual([busy.open, busy.high, busy.low, busy.close], [10, 12, 9, 11])
  assert.equal(busy.volume, 6)
  assert.equal(busy.ours, 3)
  assert.equal(busy.ourSells, 1)
  // a quiet minute after it is flat at the last price
  const after = candles[candles.indexOf(busy) + 1]
  assert.deepEqual([after.open, after.high, after.low, after.close, after.trades], [11, 11, 11, 11, 0])
  // slots before the first swap are empty
  assert.ok(candles[0].empty)
})

test('the live tick closes the newest candle when it is newer than the last swap', () => {
  const swaps = [{ at: at(NOW - 5 * MIN), priceAfter: 10, quote: '1' }]
  const candles = buildCandles(swaps, { intervalMs: MIN, now: NOW, live: { at: at(NOW - 1000), mid: 10.5 } })
  const last = candles[candles.length - 1]
  assert.deepEqual([last.open, last.high, last.close], [10, 10.5, 10.5])
  // an older tick is ignored
  const stale = buildCandles(swaps, { intervalMs: MIN, now: NOW, live: { at: at(NOW - 10 * MIN), mid: 99 } })
  assert.equal(stale[stale.length - 1].close, 10)
})

test('never more than MAX_CANDLES, and older swaps only set the opening price', () => {
  const swaps = [
    { at: at(NOW - 500 * MIN), priceAfter: 5, quote: '1' },
    { at: at(NOW - 10 * MIN), priceAfter: 6, quote: '1' },
  ]
  const candles = buildCandles(swaps, { intervalMs: MIN, now: NOW })
  assert.equal(candles.length, MAX_CANDLES)
  assert.equal(candles[0].open, 5)
  assert.ok(neededSince(MIN, NOW) <= candles[0].t)
})

test('no swaps, no candles; price ticks are round and inside the range', () => {
  assert.deepEqual(buildCandles([], { intervalMs: MIN, now: NOW }), [])
  const ticks = priceTicks(4.38e-7, 4.62e-7)
  assert.ok(ticks.length >= 3 && ticks.length <= 6)
  assert.ok(ticks.every((v) => v >= 4.38e-7 && v <= 4.62e-7 + 1e-18))
})

