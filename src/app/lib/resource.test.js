import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RESOURCE_INITIAL, classify, resourceReducer } from './resource.js'

const httpError = (status, extra = {}) => Object.assign(new Error(`answered ${status}`), { status, ...extra })

test('success stores the data and clears any error', () => {
  const failed = resourceReducer(RESOURCE_INITIAL, { type: 'failure', error: httpError(500) })
  const s = resourceReducer(failed, { type: 'success', data: { a: 1 } })
  assert.deepEqual(s, { status: 'ready', data: { a: 1 }, error: null, failures: 0, retryInMs: null })
})

test('503 and 404 mean nothing yet', () => {
  assert.equal(resourceReducer(RESOURCE_INITIAL, { type: 'failure', error: httpError(503) }).status, 'empty')
  assert.equal(resourceReducer(RESOURCE_INITIAL, { type: 'failure', error: httpError(404) }).status, 'empty')
})

test('a 429 waits for Retry-After', () => {
  const s = resourceReducer(RESOURCE_INITIAL, { type: 'failure', error: httpError(429, { retryAfterSec: 30 }) })
  assert.equal(s.status, 'error')
  assert.equal(s.error.kind, 'rate')
  assert.equal(s.retryInMs, 30_000)
  assert.equal(s.failures, 1)
})

test('other failures back off 5 s, 15 s, 60 s and keep the last data', () => {
  let s = resourceReducer(RESOURCE_INITIAL, { type: 'success', data: { a: 1 } })
  s = resourceReducer(s, { type: 'failure', error: httpError(500) })
  assert.equal(s.status, 'ready')
  assert.deepEqual(s.data, { a: 1 })
  assert.equal(s.error.kind, 'error')
  assert.equal(s.retryInMs, 5000)
  s = resourceReducer(s, { type: 'failure', error: new TypeError('Failed to fetch') })
  assert.equal(s.retryInMs, 15_000)
  s = resourceReducer(s, { type: 'failure', error: httpError(502) })
  assert.equal(s.retryInMs, 60_000)
  assert.equal(s.failures, 3)
})

test('a failure before any data is an error', () => {
  const s = resourceReducer(RESOURCE_INITIAL, { type: 'failure', error: httpError(500) })
  assert.equal(s.status, 'error')
  assert.equal(s.data, null)
})

test('an aborted request changes nothing', () => {
  const abort = Object.assign(new Error('aborted'), { name: 'AbortError' })
  assert.equal(resourceReducer(RESOURCE_INITIAL, { type: 'failure', error: abort }), RESOURCE_INITIAL)
})

test('classify', () => {
  assert.equal(classify(httpError(503)), 'empty')
  assert.equal(classify(httpError(429)), 'rate')
  assert.equal(classify(Object.assign(new Error('x'), { name: 'AbortError' })), 'aborted')
  assert.equal(classify(Object.assign(new Error('x'), { name: 'TimeoutError' })), 'error')
  assert.equal(classify(undefined), 'error')
})
