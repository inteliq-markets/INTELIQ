import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DASH, ago, capitalize, clock, dateTime, dayLabel, fmtAmount, fmtBps, fmtDuration, fmtPrice, hoursLeft, humanize,
  pct, pctValue, shortHash, signedAmount, signedNum, signedPct, signedPctValue, stamp, toNum, usdCost,
} from './format.js'

test('toNum reads numbers and decimal strings, and nothing else', () => {
  assert.equal(toNum(5), 5)
  assert.equal(toNum('41.5'), 41.5)
  assert.ok(Number.isNaN(toNum(null)))
  assert.ok(Number.isNaN(toNum(undefined)))
  assert.ok(Number.isNaN(toNum('')))
  assert.ok(Number.isNaN(toNum('abc')))
})

test('fmtAmount: grouped, compact when large, significant digits when tiny', () => {
  assert.equal(fmtAmount(1234.567), '1,234.57')
  assert.equal(fmtAmount('41.306111111111111111'), '41.31')
  assert.equal(fmtAmount(123456), '123.46K')
  assert.equal(fmtAmount(1000), '1,000')
  assert.equal(fmtAmount(0), '0')
  assert.equal(fmtAmount(-2.5), '−2.5')
  assert.equal(fmtAmount(-123456), '−123.46K')
  assert.equal(fmtAmount(-0.00003), '−0.00003')
  assert.equal(fmtAmount(-0), '0')
  assert.equal(fmtAmount('0.00003'), '0.00003')
  assert.equal(fmtAmount(1e-9), '<0.000001')
  assert.equal(fmtAmount(null), DASH)
  assert.equal(fmtAmount('abc'), DASH)
})

test('fmtPrice: four decimals from 1, four significant digits under 1', () => {
  assert.equal(fmtPrice(0.07755122911678267), '0.07755')
  assert.equal(fmtPrice(1.5), '1.5000')
  assert.equal(fmtPrice(0), '0')
  assert.equal(fmtPrice(-1.5), '−1.5000')
  assert.equal(fmtPrice(-0.07755122911678267), '−0.07755')
  assert.equal(fmtPrice(undefined), DASH)
})

test('signed numbers use a true minus sign', () => {
  assert.equal(signedNum(1.24), '+1.2')
  assert.equal(signedNum(-0.4), '−0.4')
  assert.equal(signedNum(0.355, 2), '+0.35')
  assert.equal(signedNum(null), DASH)
  assert.equal(signedAmount(-1234.5), '−1,234.5')
  assert.equal(signedAmount('0.31'), '+0.31')
  assert.equal(signedAmount(undefined), DASH)
})

test('the sign comes from the rounded value: a rounded zero is +0 when signed, unsigned otherwise', () => {
  assert.equal(signedNum(-0.04), '+0.0')
  assert.equal(signedNum(-0.004, 2), '+0.00')
  assert.equal(signedPct(-0.00001), '+0.00%')
  assert.equal(signedPctValue(-0.001), '+0%')
  assert.equal(fmtBps(-0.04), '0.0 bps')
  assert.equal(pctValue(-0.01), '0%')
})

test('percents: fractions, and values already in percent', () => {
  assert.equal(pct(0.0125), '1.25%')
  assert.equal(pct(0.1), '10.00%')
  assert.equal(pct(0.43, 0), '43%')
  assert.equal(pct(null), DASH)
  assert.equal(signedPct(0.0021), '+0.21%')
  assert.equal(signedPct(-0.0021), '−0.21%')
  assert.equal(pctValue(5), '5%')
  assert.equal(pctValue(62.5), '62.5%')
  assert.equal(pctValue(0.43, 2), '0.43%')
  assert.equal(pctValue(undefined), DASH)
  assert.equal(pctValue(-5), '−5%')
  assert.equal(signedPctValue(0.4), '+0.4%')
  assert.equal(signedPctValue(-0.62), '−0.62%')
})

test('bps', () => {
  assert.equal(fmtBps(3.1), '3.1 bps')
  assert.equal(fmtBps(100, 0), '100 bps')
  assert.equal(fmtBps(-1.5), '−1.5 bps')
  assert.equal(fmtBps(null), DASH)
})

test('fmtDuration: seconds, minutes, hours', () => {
  assert.equal(fmtDuration(45), '45 s')
  assert.equal(fmtDuration(60), '1 min')
  assert.equal(fmtDuration(90), '1 min 30 s')
  assert.equal(fmtDuration(600), '10 min')
  assert.equal(fmtDuration(3600), '1 h')
  assert.equal(fmtDuration(5400), '1 h 30 min')
  assert.equal(fmtDuration(-1), DASH)
  assert.equal(fmtDuration(null), DASH)
})

test('hoursLeft', () => {
  assert.equal(hoursLeft(42), '42 h left')
  assert.equal(hoursLeft(0.4), 'under 1 h left')
  assert.equal(hoursLeft(null), DASH)
})

test('ago counts seconds, minutes, hours and days', () => {
  const now = Date.parse('2026-12-03T12:00:00Z')
  assert.equal(ago('2026-12-03T11:59:51Z', now), '9 s ago')
  assert.equal(ago('2026-12-03T11:57:00Z', now), '3 min ago')
  assert.equal(ago('2026-12-03T09:00:00Z', now), '3 h ago')
  assert.equal(ago('2026-12-01T12:00:00Z', now), '2 d ago')
  assert.equal(ago('2026-12-03T12:00:05Z', now), '0 s ago')
  assert.equal(ago('not a time', now), DASH)
})

test('times: local clock, date and stamp; UTC day labels', () => {
  assert.match(clock('2026-12-03T12:03:08Z'), /^\d{2}:\d{2}:\d{2}$/)
  assert.equal(clock(null), DASH)
  assert.match(dateTime('2026-12-03T12:03:08Z'), /Dec, \d{2}:\d{2}$/)
  assert.equal(dateTime('x'), DASH)
  assert.match(stamp('2026-12-03T12:03:08Z'), /Dec, \d{2}:\d{2}:\d{2}$/)
  assert.equal(stamp(undefined), DASH)
  assert.equal(dayLabel('2026-11-30'), 'Mon 30 Nov')
  assert.equal(dayLabel(undefined), DASH)
})

test('shortHash shortens long strings only', () => {
  assert.equal(shortHash(`0x${'a'.repeat(63)}2`), '0xaaaa…aaa2')
  assert.equal(shortHash('t_5c965f2198'), 't_5c965f2198')
  assert.equal(shortHash(null), DASH)
})

test('words and costs', () => {
  assert.equal(capitalize('wait'), 'Wait')
  assert.equal(capitalize(''), '')
  assert.equal(humanize('trending_down'), 'trending down')
  assert.equal(humanize(null), '')
  assert.equal(usdCost(0.2134), '$0.21')
  assert.equal(usdCost(null), DASH)
})
