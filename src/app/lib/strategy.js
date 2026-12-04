import { capitalize, humanize } from './format.js'

/**
 * The learner's strategy versions and cycles (GET /api/strategy, /api/strategy/versions,
 * /api/learning) in plain words, for the Learning tab. Pure, so `node --test` runs its tests.
 */

export const STATE_LABEL = {
  calm: 'Calm',
  trending_up: 'Trending up',
  trending_down: 'Trending down',
  thin: 'Thin',
  volatile: 'Volatile',
  manipulated: 'Manipulated',
  unknown: 'Unknown',
}

// The states a strategy has settings for; manipulated and unknown never trade.
const TRADABLE = ['calm', 'trending_up', 'trending_down', 'thin', 'volatile']

// [param, label, format]
const PARAMS = [
  ['edgeBps', 'Edge over the round-trip fee', (v) => `${v} bps`],
  ['refHalflifeMin', 'Half-life of its moving average', (v) => `${v} min`],
  ['targetTokenPct', 'Share of capital it steers toward the token', (v) => `${v}%`],
  ['sizeScale', 'Trade size scale', (v) => `${v}×`],
  ['volHigh', 'Volatile threshold', (v) => String(v)],
  ['thinImpactBps', 'Thin threshold', (v) => `${v} bps`],
  ['trendPct', 'Trend threshold', (v) => `${v}%`],
]
const LABEL = Object.fromEntries(PARAMS.map(([key, label]) => [key, label]))
const FORMAT = Object.fromEntries(PARAMS.map(([key, , fmt]) => [key, fmt]))

/** A version's settings as plain words: [{ key, label, value }]. Missing ones are left out. */
export function paramRows(params) {
  if (!params) return []
  return PARAMS.filter(([key]) => params[key] !== undefined && params[key] !== null).map(([key, label, fmt]) => ({
    key,
    label,
    value: fmt(params[key]),
  }))
}

/** One row per tradable state: { state, label, move, size, buys, sells }. */
export function stateRows(states) {
  if (!states) return []
  return TRADABLE.filter((s) => states[s]).map((s) => {
    const r = states[s]
    return {
      state: s,
      label: STATE_LABEL[s],
      move: `${r.thresholdMult}×`,
      size: `${Math.round(r.sizeMult * 100)}%`,
      buys: r.allowBuys !== false,
      sells: r.allowSells !== false,
    }
  })
}

const share = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : String(v))
const onOff = (b) => (b ? 'on' : 'off')

/** One parameter change in words: { param: 'states.volatile.sizeMult', from: 0.5, to: 0.3 } → 'Volatile: size 50% → 30%' */
export function changeText(change) {
  if (!change || typeof change.param !== 'string') return ''
  const { param, from, to } = change
  const clamped = change.clamped ? ' (clamped)' : ''
  const m = /^states\.([a-z_]+)\.(thresholdMult|sizeMult|allowBuys|allowSells)$/.exec(param)
  if (m) {
    const label = STATE_LABEL[m[1]] ?? capitalize(humanize(m[1]))
    if (m[2] === 'thresholdMult') return `${label}: move needed ${from}× → ${to}×${clamped}`
    if (m[2] === 'sizeMult') return `${label}: size ${share(from)} → ${share(to)}${clamped}`
    if (m[2] === 'allowBuys') return `${label}: buying ${onOff(from)} → ${onOff(to)}${clamped}`
    return `${label}: selling ${onOff(from)} → ${onOff(to)}${clamped}`
  }
  const fmt = FORMAT[param] ?? String
  return `${LABEL[param] ?? param}: ${fmt(from)} → ${fmt(to)}${clamped}`
}

export const VERSION_STATUS = {
  candidate: 'Candidate',
  shadow: 'In trial',
  proposed: 'Waiting for approval',
  active: 'Active',
  retired: 'Retired',
  rejected: 'Rejected',
  rolled_back: 'Rolled back',
}

export const CYCLE_OUTCOME = {
  shadow_queued: 'Winner sent to a shadow trial',
  winner_pending: 'Winner recorded: another version was being tried',
  no_winner: 'No change beat the current settings',
  model_error: 'Replay model too far off: nothing proposed',
  limits_corrupt: 'Stopped: a stored limit was invalid',
  failed: 'Failed',
  abandoned: 'Abandoned',
}

const REASON = {
  training_rank: 'not in the search’s top 3',
  min_gain: 'gain too small',
  win_share: 'won too few days',
  own_token: 'worse on this token’s own days',
  model_error: 'replay model too far off',
  no_validation: 'no held-out days',
  no_validation_segments: 'no held-out days',
}
const STRESS = { thin: 'thin-market', selloff: 'sell-off', abnormal: 'abnormal-trading' }

/** Why a candidate failed: 'stress_selloff_score' → 'weak under sell-off stress' */
export function reasonText(code) {
  if (Object.hasOwn(REASON, code)) return REASON[code]
  const m = /^stress_([a-z]+)_(score|breaches)$/.exec(String(code))
  if (m) {
    const kind = STRESS[m[1]] ?? m[1]
    return m[2] === 'score' ? `weak under ${kind} stress` : `hit the loss limit under ${kind} stress`
  }
  return humanize(code)
}

/** A learning cycle's steps, in order, in words. */
export const STEPS = [
  ['collect', 'Collecting history'],
  ['measure', 'Measuring its results'],
  ['search', 'Searching for better settings'],
  ['research', 'Asking Claude'],
  ['validate', 'Replaying the candidates'],
  ['explain', 'Writing the explanation'],
  ['shadow', 'Starting the trial'],
]

/** The step a running cycle is on (the first without a result), in words; null once every step has one. */
export function currentStep(cycle) {
  const steps = cycle?.steps ?? {}
  const found = STEPS.find(([key]) => !steps[key])
  return found ? found[1] : null
}
