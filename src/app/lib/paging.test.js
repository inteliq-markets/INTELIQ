import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAGED_INITIAL, appendPage, pagedReducer, prependPage } from './paging.js'

const keyOf = (x) => x.id
const ids = (items) => items.map((x) => x.id)

test('the first page starts the list', () => {
  const s = pagedReducer(PAGED_INITIAL, { type: 'first', page: { items: [{ id: 3 }, { id: 2 }], next: 2 }, keyOf })
  assert.deepEqual(ids(s.items), [3, 2])
  assert.equal(s.next, 2)
  assert.equal(s.started, true)
})

test('a fresh newest page adds new items on top and replaces changed ones', () => {
  const state = { items: [{ id: 3, status: 'pending' }, { id: 2 }], next: 2, started: true }
  const s = pagedReducer(state, { type: 'first', page: { items: [{ id: 4 }, { id: 3, status: 'filled' }], next: 3 }, keyOf })
  assert.deepEqual(ids(s.items), [4, 3, 2])
  assert.equal(s.items[1].status, 'filled')
  assert.equal(s.next, 2, 'older pages already loaded keep their cursor')
})

test('a fresh page that does not reach the list, with older items beyond it, replaces the list', () => {
  const state = { items: [{ id: 3 }, { id: 2 }], next: 2, started: true }
  const s = pagedReducer(state, { type: 'first', page: { items: [{ id: 9 }, { id: 8 }], next: 8 }, keyOf })
  assert.deepEqual(ids(s.items), [9, 8])
  assert.equal(s.next, 8)
})

test('an empty list takes the cursor of its first non-empty page', () => {
  const state = { items: [], next: null, started: true }
  const s = pagedReducer(state, { type: 'first', page: { items: [{ id: 1 }], next: 1 }, keyOf })
  assert.deepEqual(ids(s.items), [1])
  assert.equal(s.next, 1)
})

test('more appends older items without duplicates', () => {
  const state = { items: [{ id: 3 }, { id: 2 }], next: 2, started: true }
  const s = pagedReducer(state, { type: 'more', page: { items: [{ id: 2 }, { id: 1 }], next: null }, keyOf })
  assert.deepEqual(ids(s.items), [3, 2, 1])
  assert.equal(s.next, null)
})

test('prependPage and appendPage on their own', () => {
  assert.deepEqual(prependPage([{ id: 2 }], [{ id: 3 }, { id: 2 }], keyOf, true), { items: [{ id: 3 }, { id: 2 }], reset: false })
  assert.deepEqual(prependPage([{ id: 2 }], [{ id: 9 }], keyOf, false), { items: [{ id: 9 }, { id: 2 }], reset: false })
  assert.deepEqual(appendPage([{ id: 2 }], [{ id: 2 }, { id: 1 }], keyOf), [{ id: 2 }, { id: 1 }])
})

test('unknown actions change nothing', () => {
  assert.equal(pagedReducer(PAGED_INITIAL, { type: 'other' }), PAGED_INITIAL)
})
