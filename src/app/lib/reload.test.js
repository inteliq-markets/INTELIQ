import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backoffMs, nextFetchDelay, reloadDelay, retryAfterMs } from './reload.js'

test('nextFetchDelay waits out the gap since the last fetch', () => {
  assert.equal(nextFetchDelay(1000, 4000, 10_000), 7000)
  assert.equal(nextFetchDelay(1000, 20_000, 10_000), 0)
  assert.equal(nextFetchDelay(-Infinity, 5, 10_000), 0)
})

test('backoffMs: 5 s, 15 s, then every 60 s', () => {
  assert.equal(backoffMs(1), 5000)
  assert.equal(backoffMs(2), 15_000)
  assert.equal(backoffMs(3), 60_000)
  assert.equal(backoffMs(9), 60_000)
})

test('retryAfterMs honours Retry-After, at least 5 s and at most 5 min', () => {
  assert.equal(retryAfterMs(30), 30_000)
  assert.equal(retryAfterMs(1), 5000)
  assert.equal(retryAfterMs(null), 5000)
  assert.equal(retryAfterMs(3600), 300_000)
})

test('reloadDelay: the gap, or a hold, whichever ends later', () => {
  const base = { lastFetchAt: 1000, now: 4000, minGapMs: 10_000 }
  assert.equal(reloadDelay({ ...base, notBefore: -Infinity }), 7000)
  assert.equal(reloadDelay({ ...base, notBefore: 24_000 }), 20_000)
  assert.equal(reloadDelay({ ...base, notBefore: 3000, lastFetchAt: -Infinity }), 0)
  assert.equal(reloadDelay({ ...base, notBefore: NaN }), 7000)
  assert.equal(reloadDelay({ ...base, notBefore: undefined }), 7000)
})
