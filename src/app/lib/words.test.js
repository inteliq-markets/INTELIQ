import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describe as say, evidenceText, stateOf } from './words.js'

const sym = { token: 'MONTRA', quote: 'KNTQ' }

test('a wait inside the band', () => {
  const t = say({ kind: 'decision', data: { outcome: 'wait', proposal: { reason: 'inside_band', d: 0.0021, t: 0.1 } } }, sym)
  assert.equal(t.title, 'Wait')
  assert.equal(t.detail, 'The price is +0.21% from its average; it trades only past ±10.00%.')
  assert.equal(t.chip[0], 'Waited')
})

test('a paper buy decision', () => {
  const t = say({ kind: 'decision', data: { outcome: 'paper_filled', proposal: { action: 'buy', amountInQuote: '41.39', d: -0.12, t: 0.1 } } }, sym)
  assert.equal(t.title, 'Buy 41.39 KNTQ')
  assert.equal(t.detail, 'The price was −12.00% from its average, past the ±10.00% line.')
  assert.equal(t.chip[0], 'Filled · paper')
})

test('a blocked decision names the failed risk check, even one without a code', () => {
  const blocked = (checks) => say({ kind: 'decision', data: { outcome: 'blocked', proposal: { action: 'buy' }, checks } }, sym)
  assert.equal(blocked([{ ok: true, code: 'max_trade' }, { ok: false, code: 'daily_loss', detail: 'down 5%' }]).detail, 'Risk check “daily loss”: down 5%')
  const t = blocked([{ ok: true, code: 'max_trade' }, { ok: false, detail: 'over the daily cap' }])
  assert.equal(t.title, 'Buy blocked')
  assert.equal(t.detail, 'Risk check “check”: over the daily cap')
  assert.equal(t.chip[0], 'Blocked')
})

test('a paper fill says it was never sent', () => {
  const t = say({ kind: 'trade', data: { side: 'buy', status: 'filled', mode: 'paper', token: '41936.4', quote: '41.388', price: 0.000986969 } }, sym)
  assert.equal(t.title, 'Bought 41,936.4 MONTRA')
  assert.equal(t.detail, 'For 41.39 KNTQ at 0.0009870 KNTQ each, fee included. Paper fill: priced on the real pool, never sent.')
  assert.equal(t.chip[0], 'Filled · paper')
})

test('Claude’s read, a learning event, an operator pause', () => {
  const read = say({ kind: 'intel', data: { state: 'volatile', confidence: 0.55, reasons: ['Price rose 3.56% in 15 min.'] } }, sym)
  assert.deepEqual([read.title, read.detail, read.chip[0]], ['Claude reads: Volatile', 'Price rose 3.56% in 15 min.', '55% sure'])
  assert.equal(say({ kind: 'learning', data: { reason: 'proposed', versionId: 'v1.3' } }, sym).title, 'Strategy v1.3 proposed')
  const pause = say({ kind: 'status', data: { command: { type: 'pause' }, paused: true, pauses: [{ by: 'operator', reason: null, until: null }] } }, sym)
  assert.deepEqual([pause.title, pause.detail, pause.chip[0]], ['Operator paused trading', 'Paused: operator.', 'Paused'])
})

test('unknown kinds and states', () => {
  assert.equal(say({ kind: 'something', data: {} }, sym).title, 'something')
  assert.equal(stateOf('nope').label, 'Unknown')
})

test('evidenceText', () => {
  const evidence = { trader: 't_ab3b6b9455', buyTx: `0x${'a'.repeat(63)}8`, blocks: 2, seconds: 3, buyQuote: 10, sellQuote: 10.1 }
  assert.equal(evidenceText(evidence), 'trader t_ab3b6b9455 · buy tx 0xaaaa…aaa8 · blocks 2 · seconds 3 · buy quote 10 · sell quote 10.1')
  assert.equal(evidenceText(null), '')
})
