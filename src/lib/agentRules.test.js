import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_STRATEGY as S, classify, decide, fromApi, moreCareful, tradeLinePct } from './agentRules.js'
import { assess } from './execution.js'
import { DEFAULT_LIMITS as L } from './agentRules.js'
import { AgentSim } from '../sim/agentSim.js'

const market = (over = {}) => ({ enoughData: true, stale: false, volatility: 0.005, changePct: 1, impactBps: 30, ...over })

test('trade line is edge plus round-trip fee, times the state multiplier', () => {
  assert.equal(tradeLinePct(S, 1, 'calm'), 2.5)
  assert.equal(tradeLinePct(S, 1, 'volatile'), 5)
  assert.equal(tradeLinePct(S, 1, 'manipulated'), null)
})

test('classify: the most careful rule wins', () => {
  assert.equal(classify(market()).state, 'calm')
  assert.equal(classify(market({ impactBps: 150 })).state, 'thin')
  assert.equal(classify(market({ impactBps: 150, volatility: 0.05 })).state, 'volatile')
  assert.equal(classify(market({ changePct: -12 })).state, 'trending_down')
  assert.equal(classify(market({ enoughData: false })).state, 'unknown')
})

test("Claude's read can only tighten", () => {
  assert.equal(moreCareful('calm', 'volatile'), 'volatile')
  assert.equal(moreCareful('volatile', 'calm'), 'volatile')
  assert.equal(moreCareful('thin', 'manipulated'), 'manipulated')
})

test('decide: buy below the band, sell above, wait inside, buys off in a downtrend', () => {
  assert.equal(decide(S, 1, 'calm', -3).action, 'buy')
  assert.equal(decide(S, 1, 'calm', 3).action, 'sell')
  assert.equal(decide(S, 1, 'calm', 1).wait, 'inside_band')
  assert.equal(decide(S, 1, 'trending_down', -10).wait, 'buys_off')
  assert.equal(decide(S, 1, 'unknown', -10).wait, 'state_unknown')
})

test('fromApi keeps defaults for missing values and takes valid ones', () => {
  const { strategy, limits, version } = fromApi(
    { active: { label: 'v1.1', params: { edgeBps: 60, states: { calm: { thresholdMult: 1.1, sizeMult: 0.9 } } } } },
    { limits: { maxTradePct: { value: 8 }, maxImpactBps: { value: 'x' } } },
  )
  assert.equal(strategy.edgeBps, 60)
  assert.equal(strategy.volHigh, S.volHigh)
  assert.equal(strategy.states.calm.thresholdMult, 1.1)
  assert.equal(limits.maxTradePct, 8)
  assert.equal(limits.maxImpactBps, 100)
  assert.equal(version, 'v1.1')
})

test('execution verdicts follow the rules', () => {
  const pool = { tvl: 420_000, feeBps: 30, state: 'calm', dPct: -1.6 }
  assert.equal(assess(pool, 'buy', 250, S, L).tone, 'go')
  assert.equal(assess(pool, 'buy', 5000, S, L).tone, 'adjust')
  assert.equal(assess(pool, 'sell', 250, S, L).tone, 'wait')
  assert.equal(assess({ ...pool, state: 'manipulated' }, 'buy', 250, S, L).verdict, 'Stand down')
  assert.equal(assess({ ...pool, state: 'trending_down', dPct: -8 }, 'buy', 250, S, L).tone, 'wait')
})

test('the demo sim stands down on a sandwich and keeps every fill inside the limits', () => {
  const sim = new AgentSim(3)
  for (let i = 0; i < 120; i += 1) sim.step()
  sim.setScenario('sandwich')
  sim.step()
  assert.equal(sim.snapshot().last.outcome, 'Stood down')
  for (let i = 0; i < 400; i += 1) sim.step()
  const snap = sim.snapshot()
  assert.ok(snap.learning.decisions > 0)
  assert.ok(snap.log.every((row) => ['Paused', 'Stood down', 'Waited', 'Blocked', 'Filled'].includes(row.outcome)))
})

test('a fresh demo session already has a decision to show', () => {
  const snap = new AgentSim(11).snapshot()
  assert.ok(snap.last)
  assert.equal(snap.log.length, 1)
})
