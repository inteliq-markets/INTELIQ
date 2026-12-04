/**
 * Formatting for the INTELIQ app: amounts, prices, percents, bps, durations
 * and times. Pure (no React, no import.meta), so `node --test` runs its tests.
 * A missing or unreadable value prints as DASH.
 */

const amountFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const compactFmt = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
const clockFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const stampFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

export const DASH = '—'

/** A number from a number or a decimal string; NaN for null, undefined, '' and anything unreadable. */
export function toNum(v) {
  if (typeof v === 'number') return v
  if (v === null || v === undefined || v === '') return NaN
  return Number(v)
}

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

const MINUS = '−' // U+2212, never the ASCII hyphen

/**
 * A finite number as text: `magnitude` formats its absolute value, and the sign comes from that
 * rounded text, so a value that rounds to zero is a zero (−0.04 at one decimal is 0.0, not −0.0).
 * Negatives take a true minus; `plus` puts + on positives and on a rounded zero.
 */
function withSign(n, magnitude, plus = false) {
  const text = magnitude(Math.abs(n))
  if (!/[1-9]/.test(text)) return plus ? `+${text}` : text
  if (n < 0) return `${MINUS}${text}`
  return plus ? `+${text}` : text
}

function amountText(a) {
  if (a >= 100_000) return compactFmt.format(a)
  if (a > 0 && a < 0.01) return a < 0.000001 ? '<0.000001' : String(Number(a.toPrecision(2)))
  return amountFmt.format(a)
}

/** 1,234.57 · 123.46K · 0.00003 · −2.5 */
export function fmtAmount(v) {
  const n = toNum(v)
  return Number.isFinite(n) ? withSign(n, amountText) : DASH
}

const priceText = (a) => (a === 0 ? '0' : a >= 1 ? a.toFixed(4) : a.toPrecision(4))

/** A price: four decimals from 1 up, four significant digits under 1. */
export function fmtPrice(v) {
  const n = toNum(v)
  return Number.isFinite(n) ? withSign(n, priceText) : DASH
}

/** +1.2 · −0.4 · +0.0 */
export function signedNum(v, digits = 1) {
  const n = toNum(v)
  return Number.isFinite(n) ? withSign(n, (a) => a.toFixed(digits), true) : DASH
}

/** +0.31 · −1,234.5 */
export function signedAmount(v) {
  const n = toNum(v)
  return Number.isFinite(n) ? withSign(n, amountText, true) : DASH
}

/** A fraction as a percent: 0.0125 → 1.25% */
export function pct(f, digits = 2) {
  const n = toNum(f)
  return Number.isFinite(n) ? `${(n * 100).toFixed(digits)}%` : DASH
}

/** A fraction as a signed percent: −0.0021 → −0.21% */
export function signedPct(f, digits = 2) {
  const n = toNum(f)
  return Number.isFinite(n) ? `${withSign(n, (a) => (a * 100).toFixed(digits), true)}%` : DASH
}

const percentText = (digits) => (a) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(a)

/** A value already in percent: 5 → 5%, 62.5 → 62.5% */
export function pctValue(v, digits = 1) {
  const n = toNum(v)
  return Number.isFinite(n) ? `${withSign(n, percentText(digits))}%` : DASH
}

/** A value already in percent, signed: 0.4 → +0.4%, −0.62 → −0.62% */
export function signedPctValue(v, digits = 2) {
  const n = toNum(v)
  return Number.isFinite(n) ? `${withSign(n, percentText(digits), true)}%` : DASH
}

/** 3.1 bps · −1.5 bps */
export function fmtBps(v, digits = 1) {
  const n = toNum(v)
  return Number.isFinite(n) ? `${withSign(n, (a) => a.toFixed(digits))} bps` : DASH
}

/** 45 s · 10 min · 1 min 30 s · 1 h 30 min */
export function fmtDuration(sec) {
  const n = toNum(sec)
  if (!Number.isFinite(n) || n < 0) return DASH
  const s = Math.round(n)
  if (s < 60) return `${s} s`
  if (s < 3600) {
    const m = Math.floor(s / 60)
    const r = s % 60
    return r ? `${m} min ${r} s` : `${m} min`
  }
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Hours left in a trial or probation: 42 → '42 h left', 0.4 → 'under 1 h left' */
export function hoursLeft(h) {
  const n = toNum(h)
  if (!Number.isFinite(n)) return DASH
  return n < 1 ? 'under 1 h left' : `${Math.round(n)} h left`
}

/** '9 s ago' · '3 min ago' · '3 h ago' · '2 d ago' */
export function ago(at, now) {
  const t = Date.parse(at)
  if (!Number.isFinite(t)) return DASH
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return `${s} s ago`
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86_400)} d ago`
}

const when = (fmt) => (at) => {
  const t = Date.parse(at)
  return Number.isFinite(t) ? fmt.format(t) : DASH
}

/** Local wall-clock time: 12:03:08 */
export const clock = when(clockFmt)
/** Local date and time: 3 Dec, 12:03 */
export const dateTime = when(dateTimeFmt)
/** Local date and time to the second: 3 Dec, 12:03:08 */
export const stamp = when(stampFmt)

/** A UTC day 'YYYY-MM-DD' as 'Mon 30 Nov' */
export function dayLabel(day) {
  const t = Date.parse(`${day}T00:00:00Z`)
  return Number.isFinite(t) ? dayFmt.format(t) : DASH
}

/** 0x1234…cdef; strings short enough to read are left as they are */
export function shortHash(s, lead = 6, tail = 4) {
  if (typeof s !== 'string' || !s) return DASH
  return s.length <= lead + tail + 3 ? s : `${s.slice(0, lead)}…${s.slice(-tail)}`
}

export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** 'trending_down' → 'trending down' */
export const humanize = (s) => String(s ?? '').replaceAll('_', ' ')

/** $0.21 */
export function usdCost(v) {
  const n = toNum(v)
  return Number.isFinite(n) ? `$${n.toFixed(2)}` : DASH
}
