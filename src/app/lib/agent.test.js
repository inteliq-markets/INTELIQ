import { test } from 'node:test'
import assert from 'node:assert/strict'
import { agentPulse } from './agent.js'

const now = Date.parse('2026-12-03T12:00:00Z')

test('the last tick is the later of the streamed market tick and the status', () => {
  const statusAgent = { alive: true, lastTickAt: '2026-12-03T11:57:00Z' }
  assert.deepEqual(agentPulse({ statusAgent, marketAt: '2026-12-03T11:59:56Z', now }), { lastTickAt: '2026-12-03T11:59:56Z', alive: true })
  assert.deepEqual(agentPulse({ statusAgent: { lastTickAt: '2026-12-03T11:59:58Z' }, marketAt: '2026-12-03T11:59:50Z', now }), {
    lastTickAt: '2026-12-03T11:59:58Z',
    alive: true,
  })
})

test('alive means a tick in the last 30 s, whatever the status said', () => {
  const statusAgent = { alive: true, lastTickAt: '2026-12-03T11:59:00Z' }
  assert.deepEqual(agentPulse({ statusAgent, marketAt: '2026-12-03T11:59:30Z', now }), { lastTickAt: '2026-12-03T11:59:30Z', alive: false })
  assert.equal(agentPulse({ statusAgent, marketAt: '2026-12-03T11:59:30.001Z', now }).alive, true)
})

test('either time may be missing or unreadable', () => {
  assert.deepEqual(agentPulse({ statusAgent: null, marketAt: '2026-12-03T11:59:55Z', now }), { lastTickAt: '2026-12-03T11:59:55Z', alive: true })
  assert.deepEqual(agentPulse({ statusAgent: { lastTickAt: '2026-12-03T11:59:55Z' }, marketAt: undefined, now }), { lastTickAt: '2026-12-03T11:59:55Z', alive: true })
  assert.deepEqual(agentPulse({ statusAgent: { lastTickAt: 'not a time' }, marketAt: '2026-12-03T11:50:00Z', now }), { lastTickAt: '2026-12-03T11:50:00Z', alive: false })
  assert.deepEqual(agentPulse({ statusAgent: { lastTickAt: 12345 }, marketAt: null, now }), { lastTickAt: null, alive: false })
})

test('with neither time known: no last tick, not alive', () => {
  assert.deepEqual(agentPulse({ statusAgent: { alive: true, lastTickAt: null }, marketAt: null, now }), { lastTickAt: null, alive: false })
  assert.deepEqual(agentPulse({ now }), { lastTickAt: null, alive: false })
})
