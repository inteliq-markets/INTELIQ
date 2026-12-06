import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TABS, appPath, parseAppPath, titleFor } from './tabs.js'

const tab = (id) => TABS.find((t) => t.id === id)

test('each token has an address, and each of its tabs one under it', () => {
  assert.deepEqual(parseAppPath('/app/INTELIQ'), { token: 'INTELIQ', tab: tab('live') })
  assert.deepEqual(parseAppPath('/app/INTELIQ/results'), { token: 'INTELIQ', tab: tab('results') })
  assert.deepEqual(parseAppPath('/app/TFG/learning/'), { token: 'TFG', tab: tab('learning') })
  assert.equal(appPath('INTELIQ'), '/app/INTELIQ')
  assert.equal(appPath('INTELIQ', tab('safety')), '/app/INTELIQ/safety')
  for (const t of TABS) assert.deepEqual(parseAppPath(appPath('INTELIQ', t)), { token: 'INTELIQ', tab: t })
})

test('/app and the old /app/<tab> addresses name no token', () => {
  assert.deepEqual(parseAppPath('/app'), { token: null, tab: tab('live') })
  assert.deepEqual(parseAppPath('/app/'), { token: null, tab: tab('live') })
  assert.deepEqual(parseAppPath('/app/market'), { token: null, tab: tab('market') })
})

test('an unknown tab, or too long an address, is the token’s Live tab', () => {
  assert.deepEqual(parseAppPath('/app/INTELIQ/nope'), { token: 'INTELIQ', tab: tab('live') })
  assert.deepEqual(parseAppPath('/app/INTELIQ/results/extra'), { token: 'INTELIQ', tab: tab('live') })
  assert.deepEqual(parseAppPath(undefined), { token: null, tab: tab('live') })
  assert.equal(parseAppPath('/app/%E0%A4%A').token, '%E0%A4%A')
})

test('titles', () => {
  assert.equal(titleFor(tab('live'), 'INTELIQ'), 'INTELIQ · Live — INTELIQ app')
  assert.equal(titleFor(tab('learning')), 'Learning — INTELIQ app')
})
