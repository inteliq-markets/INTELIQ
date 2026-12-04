import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TABS, tabFor, titleFor } from './tabs.js'

test('each tab has its own address', () => {
  assert.deepEqual(TABS.map((t) => t.path), ['/app', '/app/results', '/app/learning', '/app/safety', '/app/market'])
  assert.equal(tabFor('/app').id, 'live')
  assert.equal(tabFor('/app/results').id, 'results')
  assert.equal(tabFor('/app/learning/').id, 'learning')
  assert.equal(tabFor('/app/safety').id, 'safety')
  assert.equal(tabFor('/app/market').id, 'market')
})

test('any other address under /app is Live', () => {
  assert.equal(tabFor('/app/0xabc').id, 'live')
  assert.equal(tabFor('/app/results/extra').id, 'live')
  assert.equal(tabFor(undefined).id, 'live')
})

test('titles', () => {
  assert.equal(titleFor(tabFor('/app')), 'Live — INTELIQ app')
  assert.equal(titleFor(tabFor('/app/learning')), 'Learning — INTELIQ app')
})
