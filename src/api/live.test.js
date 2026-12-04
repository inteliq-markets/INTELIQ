import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiError, INITIAL, getJson, reduce } from './live.js'

const SNAP = { status: { mode: 'paper' }, market: null, history: [], intel: null, effective: null, reads: [], decisions: [], trades: [], anomalies: [], pnl: null }

test('each streamed event type is counted; ticks are not', () => {
  let s = reduce(INITIAL, { type: 'trade', data: { id: 1, mode: 'paper', at: '2026-12-03T12:00:00Z' }, eventId: '5' })
  assert.equal(s.events.trade, 1)
  s = reduce(s, { type: 'learning', data: { reason: 'proposed', versionId: 'v1.1' }, eventId: '6' })
  assert.equal(s.events.learning, 1)
  s = reduce(s, { type: 'anomaly', data: { id: 'a1', type: 'price_jump', at: '2026-12-03T12:00:01Z' }, eventId: '7' })
  assert.equal(s.events.anomaly, 1)
  const before = s.events
  s = reduce(s, { type: 'tick', data: { at: '2026-12-03T12:00:05Z', mid: 1, ref: 1 } })
  s = reduce(s, { type: 'pnl', data: { mode: 'paper' } })
  s = reduce(s, { type: 'conn', conn: 'live' })
  assert.deepEqual(s.events, before)
})

test('a fresh snapshot is counted', () => {
  const s = reduce(INITIAL, { type: 'snapshot', snap: SNAP })
  assert.equal(s.events.snapshot, 1)
  assert.equal(s.events.trade, 0)
})

test('a shadow trial’s decisions and fills are neither shown nor counted', () => {
  assert.equal(reduce(INITIAL, { type: 'trade', data: { id: 2, mode: 'shadow' } }), INITIAL)
  assert.equal(reduce(INITIAL, { type: 'decision', data: { id: 3, mode: 'shadow' } }), INITIAL)
})

test('getJson rejects with the status, the error code and Retry-After', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: false,
    status: 429,
    headers: new Headers({ 'Retry-After': '30' }),
    json: async () => ({ error: { code: 'rate_limited', message: 'slow down' } }),
  }))
  await assert.rejects(getJson('/api/trades'), (e) => e instanceof ApiError && e.status === 429 && e.code === 'rate_limited' && e.retryAfterSec === 30)
})

test('getJson copes with an error answer that is not JSON', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 502, headers: new Headers(), json: async () => { throw new SyntaxError('not json') } }))
  await assert.rejects(getJson('/api/strategy'), (e) => e instanceof ApiError && e.status === 502 && e.code === null && e.retryAfterSec === null)
})

test('getJson returns the parsed answer', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, headers: new Headers(), json: async () => ({ items: [], next: null }) }))
  assert.deepEqual(await getJson('/api/swaps'), { items: [], next: null })
})
