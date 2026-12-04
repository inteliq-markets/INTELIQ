import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIMIT_ORDER, limitRows } from './limits.js'

// The example from the agent's docs/API.md, GET /api/limits.
const EXAMPLE = {
  maxTradePct: { value: 5, moreCareful: 'lower', ceiling: 10, ceilingEnv: 'HARD_MAX_TRADE_PCT' },
  maxTradeQuote: { value: null, moreCareful: 'lower', ceiling: null, ceilingEnv: 'MAX_TRADE_QUOTE' },
  maxImpactBps: { value: 100, moreCareful: 'lower', ceiling: 200, ceilingEnv: 'HARD_MAX_IMPACT_BPS' },
  maxWindowMoveBps: { value: 300, moreCareful: 'lower', ceiling: 300, ceilingEnv: 'MAX_WINDOW_MOVE_BPS' },
  maxVolumeSharePct: { value: 20, moreCareful: 'lower', ceiling: 40, ceilingEnv: 'HARD_MAX_VOLUME_SHARE_PCT' },
  maxNetBuyPct24h: { value: 20, moreCareful: 'lower', ceiling: 40, ceilingEnv: 'HARD_MAX_NET_BUY_PCT_24H' },
  oppositeSideGapSec: { value: 600, moreCareful: 'higher', floor: 600, floorEnv: 'OPPOSITE_SIDE_GAP_SEC' },
  minTradeGapSec: { value: 60, moreCareful: 'higher', floor: 60, floorEnv: 'MIN_TRADE_GAP_SEC' },
  maxTradesPerHour: { value: 20, moreCareful: 'lower', ceiling: 20, ceilingEnv: 'MAX_TRADES_PER_HOUR' },
  maxDailyLossPct: { value: 5, moreCareful: 'lower', ceiling: 10, ceilingEnv: 'HARD_MAX_DAILY_LOSS_PCT' },
  maxDrawdownPct: { value: 15, moreCareful: 'lower', ceiling: 25, ceilingEnv: 'HARD_MAX_DRAWDOWN_PCT' },
}

test('every limit in plain words, in order, with its bound', () => {
  assert.deepEqual(limitRows(EXAMPLE, 'KNTQ').map((r) => [r.label, r.text, r.bound]), [
    ['Trade size', 'One trade may use at most 5% of capital.', 'Can’t be raised past 10%.'],
    ['Trade size cap', 'No fixed cap in KNTQ on one trade.', 'No ceiling.'],
    ['Price impact', 'One trade may move the price at most 100 bps.', 'Can’t be raised past 200 bps.'],
    ['Hourly price move', 'Its own trades may move the price at most 300 bps in total over an hour.', 'Can’t be raised past 300 bps.'],
    ['Volume share', 'It may make at most 20% of the pool’s volume over an hour.', 'Can’t be raised past 40%.'],
    ['Net buying', 'It may net-buy at most 20% of capital over 24 hours.', 'Can’t be raised past 40%.'],
    ['Buy–sell gap', 'It waits at least 10 min between a buy and a sell.', 'Can’t go under 10 min.'],
    ['Trade gap', 'It waits at least 1 min between any two trades.', 'Can’t go under 1 min.'],
    ['Trades per hour', 'At most 20 trades an hour.', 'Can’t be raised past 20.'],
    ['Daily loss', 'A loss of 5% in a day pauses trading until 00:00 UTC.', 'Can’t be raised past 10%.'],
    ['Drawdown', 'A fall of 15% from its peak stops it until the operator resumes it.', 'Can’t be raised past 25%.'],
  ])
  assert.deepEqual(LIMIT_ORDER, Object.keys(EXAMPLE))
})

test('a cap in the quote', () => {
  const [row] = limitRows({ maxTradeQuote: { value: 250, moreCareful: 'lower', ceiling: 1000 } }, 'KNTQ')
  assert.equal(row.text, 'One trade may be at most 250 KNTQ.')
  assert.equal(row.bound, 'Can’t be raised past 1,000 KNTQ.')
})

test('a corrupt limit says trading is paused', () => {
  const [row] = limitRows({ maxDailyLossPct: { value: null, corrupt: true, moreCareful: 'lower', ceiling: 10 } })
  assert.equal(row.corrupt, true)
  assert.equal(row.label, 'Daily loss')
  assert.equal(row.text, 'Not a valid number. Trading is paused until the operator sets it.')
  assert.equal(row.bound, null)
})

test('a limit this site does not know yet is listed by name', () => {
  assert.deepEqual(limitRows({ maxSomethingNew: { value: 3 } }), [
    { key: 'maxSomethingNew', label: 'maxSomethingNew', text: 'maxSomethingNew: 3', bound: null, corrupt: false },
  ])
})

test('no limits, no rows', () => {
  assert.deepEqual(limitRows(null), [])
  assert.deepEqual(limitRows('x'), [])
})
