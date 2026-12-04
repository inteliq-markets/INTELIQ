import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CYCLE_OUTCOME, VERSION_STATUS, changeText, currentStep, paramRows, reasonText, stateRows } from './strategy.js'

const PARAMS = {
  edgeBps: 80, refHalflifeMin: 30, targetTokenPct: 50, sizeScale: 1, volHigh: 0.03, thinImpactBps: 100, trendPct: 10,
  states: {
    calm: { thresholdMult: 1, sizeMult: 1, allowBuys: true, allowSells: true },
    trending_up: { thresholdMult: 1.25, sizeMult: 0.75, allowBuys: true, allowSells: true },
    trending_down: { thresholdMult: 1.5, sizeMult: 0.5, allowBuys: false, allowSells: true },
    thin: { thresholdMult: 1.5, sizeMult: 0.5, allowBuys: false, allowSells: true },
    volatile: { thresholdMult: 2, sizeMult: 0.3, allowBuys: true, allowSells: true },
  },
}

test('paramRows: the settings in plain words', () => {
  assert.deepEqual(paramRows(PARAMS).map((r) => [r.label, r.value]), [
    ['Edge over the round-trip fee', '80 bps'],
    ['Half-life of its moving average', '30 min'],
    ['Share of capital it steers toward the token', '50%'],
    ['Trade size scale', '1×'],
    ['Volatile threshold', '0.03'],
    ['Thin threshold', '100 bps'],
    ['Trend threshold', '10%'],
  ])
  assert.deepEqual(paramRows(null), [])
})

test('stateRows: move needed, size, and the sides allowed', () => {
  const rows = stateRows(PARAMS.states)
  assert.deepEqual(rows.map((r) => r.state), ['calm', 'trending_up', 'trending_down', 'thin', 'volatile'])
  assert.deepEqual(rows[4], { state: 'volatile', label: 'Volatile', move: '2×', size: '30%', buys: true, sells: true })
  assert.equal(rows[2].buys, false)
  assert.deepEqual(stateRows(undefined), [])
})

test('changeText', () => {
  assert.equal(changeText({ param: 'edgeBps', from: 50, to: 80 }), 'Edge over the round-trip fee: 50 bps → 80 bps')
  assert.equal(changeText({ param: 'refHalflifeMin', from: 30, to: 20 }), 'Half-life of its moving average: 30 min → 20 min')
  assert.equal(changeText({ param: 'states.volatile.sizeMult', from: 0.5, to: 0.3 }), 'Volatile: size 50% → 30%')
  assert.equal(changeText({ param: 'states.thin.thresholdMult', from: 1.5, to: 2 }), 'Thin: move needed 1.5× → 2×')
  assert.equal(changeText({ param: 'states.thin.allowBuys', from: true, to: false }), 'Thin: buying on → off')
  assert.equal(changeText({ param: 'states.calm.allowSells', from: false, to: true }), 'Calm: selling off → on')
  assert.equal(changeText({ param: 'edgeBps', from: 50, to: 62.5, clamped: true, clampedFrom: 900 }), 'Edge over the round-trip fee: 50 bps → 62.5 bps (clamped)')
  assert.equal(changeText({ param: 'somethingNew', from: 1, to: 2 }), 'somethingNew: 1 → 2')
  assert.equal(changeText(null), '')
})

test('reasonText', () => {
  assert.equal(reasonText('min_gain'), 'gain too small')
  assert.equal(reasonText('training_rank'), 'not in the search’s top 3')
  assert.equal(reasonText('stress_selloff_score'), 'weak under sell-off stress')
  assert.equal(reasonText('stress_thin_breaches'), 'hit the loss limit under thin-market stress')
  assert.equal(reasonText('something_new'), 'something new')
})

test('currentStep: the first step without a result', () => {
  assert.equal(currentStep({ steps: { collect: { status: 'done' }, measure: { status: 'done' }, search: null } }), 'Searching for better settings')
  assert.equal(currentStep({ steps: {} }), 'Collecting history')
  const done = Object.fromEntries(['collect', 'measure', 'search', 'research', 'validate', 'explain', 'shadow'].map((k) => [k, { status: 'done' }]))
  assert.equal(currentStep({ steps: done }), null)
})

test('status and outcome words', () => {
  assert.equal(VERSION_STATUS.proposed, 'Waiting for approval')
  assert.equal(CYCLE_OUTCOME.no_winner, 'No change beat the current settings')
})
