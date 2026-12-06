import { test } from 'node:test'
import assert from 'node:assert/strict'
import { priceTicks, tradeCandles } from './candles.js'

const MIN = 60_000
const at = (ms) => new Date(ms).toISOString()
const NOW = Date.UTC(2026, 11, 6, 12, 0, 30) // 30 s into a minute

test('a candle only where somebody traded; each opens at the last price', () => {
  const swaps = [
    { at: at(NOW - 9 * MIN), priceAfter: 10, quote: '1', side: 'buy' },
    { at: at(NOW - 2 * MIN + 1000), priceAfter: 12, quote: '2', side: 'buy' },
    { at: at(NOW - 2 * MIN + 2000), priceAfter: 9, quote: '3', side: 'sell', ours: true },
    { at: at(NOW - 2 * MIN + 3000), priceAfter: 11, quote: '1', side: 'buy' },
  ]
  const candles = tradeCandles(swaps, { intervalMs: MIN })
  // seven quiet minutes between them get no candle
  assert.equal(candles.length, 2)
  assert.deepEqual([candles[0].open, candles[0].close, candles[0].trades], [10, 10, 1])
  const busy = candles[1]
  assert.deepEqual([busy.open, busy.high, busy.low, busy.close], [10, 12, 9, 11])
  assert.equal(busy.volume, 6)
  assert.equal(busy.ours, 3)
  assert.equal(busy.ourSells, 1)
})

test('never more than max candles, the newest kept', () => {
  const swaps = Array.from({ length: 50 }, (_, k) => ({ at: at(NOW - k * MIN), priceAfter: 1 + k, quote: '1' }))
  const candles = tradeCandles(swaps, { intervalMs: MIN, max: 20 })
  assert.equal(candles.length, 20)
  assert.equal(candles.at(-1).close, 1)
  assert.equal(candles[0].open, 21) // the price before the oldest one kept
})

test('no swaps, no candles; price ticks are round and inside the range', () => {
  assert.deepEqual(tradeCandles([], { intervalMs: MIN }), [])
  const ticks = priceTicks(4.38e-7, 4.62e-7)
  assert.ok(ticks.length >= 3 && ticks.length <= 6)
  assert.ok(ticks.every((v) => v >= 4.38e-7 && v <= 4.62e-7 + 1e-18))
})

