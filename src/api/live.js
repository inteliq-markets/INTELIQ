/**
 * The INTELIQ agent, live: the pool it trades, the market state it acts on,
 * Claude's reads, and every decision and trade, from the agent's own API.
 *
 *   VITE_LIVE_API_URL=https://api.inteliqmarkets.com   (no trailing slash, no /api)
 *
 * It feeds the app at /app. Empty: /app says the agent isn't connected, and
 * nothing else on the site changes. It is separate from VITE_API_URL on
 * purpose: that one feeds the stats section, which speaks a different contract.
 *
 * How it stays live:
 *   1. one REST snapshot when the page opens (status, market and its last
 *      hour of prices, Claude's latest read, recent decisions, trades and
 *      flags, the portfolio). If it fails, it is tried again after 5 s, 15 s,
 *      then every 60 s until one succeeds (while polling, each poll is that
 *      retry);
 *   2. then one EventSource on /api/stream. The server pushes `tick` about
 *      every 5 s and `decision`, `trade`, `intel`, `status`, `anomaly`,
 *      `learning` and `funding` as they happen. Each event's data has the
 *      same shape as the matching REST item;
 *   3. if the stream cannot be held (the server caps open streams and answers
 *      429; a proxy cuts it), it polls the REST routes every 10 s instead and
 *      tries the stream again a minute later;
 *   4. a tab hidden for 30 s closes its stream (they are capped server-side),
 *      and reopens it with a fresh snapshot when it is shown again.
 *
 * The agent's API reference is docs/API.md in the agent's repository.
 */
import { useEffect, useReducer } from 'react'
import { backoffMs } from '../app/lib/reload.js'

// `?.`: Vite replaces import.meta.env when it builds; under `node --test` it is undefined.
export const LIVE_API_URL = (import.meta.env?.VITE_LIVE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/, '')
export const liveEnabled = Boolean(LIVE_API_URL)

const TIMEOUT_MS = 15_000
const POLL_MS = 10_000
const RETRY_STREAM_MS = 60_000
const HIDDEN_CLOSE_MS = 30_000
const FEED_MAX = 150
const HISTORY_MS = 60 * 60 * 1000 // the price line shows the last hour
const HISTORY_MAX = 1000
const EVENT_TYPES = ['tick', 'decision', 'trade', 'intel', 'status', 'anomaly', 'learning', 'funding']

/* --------------------------------- fetch --------------------------------- */

/** A failed request: the HTTP status, the API's error code (or null), and Retry-After in seconds (or null). */
export class ApiError extends Error {
  constructor(path, status, code, retryAfterSec) {
    super(`${path} answered ${status}${code ? ` (${code})` : ''}`)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfterSec = retryAfterSec
  }
}

/** GET one public route of the agent's API: the parsed JSON, or an ApiError. */
export async function getJson(path, signal) {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  const res = await fetch(`${LIVE_API_URL}${path}`, {
    headers: { Accept: 'application/json' },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!res.ok) {
    let code = null
    try {
      code = (await res.json())?.error?.code ?? null
    } catch {
      // not JSON: no code
    }
    const retryAfter = Number(res.headers.get('Retry-After') ?? NaN)
    throw new ApiError(path, res.status, code, Number.isFinite(retryAfter) && retryAfter >= 0 ? retryAfter : null)
  }
  return res.json()
}

// 503 no_data is normal right after a start (no tick or portfolio yet): treat it as "nothing yet".
const optional = (promise) => promise.catch((e) => (e.status === 503 || e.status === 404 ? null : Promise.reject(e)))

export async function loadSnapshot(signal) {
  const [status, market, history, intel, reads, decisions, trades, anomalies, pnl] = await Promise.all([
    getJson('/api/status', signal),
    optional(getJson('/api/market', signal)),
    optional(getJson('/api/market/history?window=1h', signal)),
    optional(getJson('/api/intel/latest', signal)),
    optional(getJson('/api/intel?limit=10', signal)),
    optional(getJson('/api/decisions?limit=60', signal)),
    optional(getJson('/api/trades?limit=30', signal)),
    optional(getJson('/api/anomalies?limit=20', signal)),
    optional(getJson('/api/pnl', signal)),
  ])
  return {
    status,
    market,
    history: history?.points ?? [],
    intel: intel?.intel ?? null,
    effective: intel?.effective ?? null,
    reads: reads?.items ?? [],
    decisions: decisions?.items ?? [],
    trades: trades?.items ?? [],
    anomalies: anomalies?.items ?? [],
    pnl,
  }
}

/* --------------------------------- state --------------------------------- */

export const INITIAL = {
  conn: liveEnabled ? 'connecting' : 'disabled', // connecting · live · polling · paused · error · disabled
  error: null,
  status: null,
  market: null,
  history: [], // [{ at, mid, ref }], the last hour, oldest first
  intel: null,
  effective: null,
  pnl: null,
  feed: [], // [{ key, kind, at, seq, data, eventId }] newest first
  seq: 0,
  // How many of each stream event (and fresh snapshots) arrived: a tab reloads its own data when one it shows moves.
  events: { snapshot: 0, decision: 0, trade: 0, intel: 0, status: 0, anomaly: 0, learning: 0, funding: 0 },
}

const time = (at) => {
  const t = Date.parse(at)
  return Number.isFinite(t) ? t : 0
}
const newestFirst = (a, b) => time(b.at) - time(a.at) || b.seq - a.seq

/** Add or replace feed items by key (a decision and a trade are written, then settled). */
function upsert(state, items) {
  let seq = state.seq
  const byKey = new Map(state.feed.map((f) => [f.key, f]))
  for (const item of items) {
    const prev = byKey.get(item.key)
    byKey.set(item.key, { ...item, seq: prev ? prev.seq : ++seq })
  }
  const feed = [...byKey.values()].sort(newestFirst).slice(0, FEED_MAX)
  return { ...state, feed, seq }
}

const nowIso = () => new Date().toISOString()

function feedItem(kind, data, eventId) {
  switch (kind) {
    case 'decision':
    case 'trade':
    case 'intel':
    case 'funding':
      return { key: `${kind}:${data.id}`, kind, at: data.at ?? nowIso(), data, eventId }
    case 'anomaly':
      return { key: `anomaly:${data.id}`, kind, at: data.at ?? nowIso(), data, eventId }
    // status and learning events carry no id or time of their own: the event's id keys them.
    default:
      return { key: `${kind}:${eventId || nowIso()}`, kind, at: nowIso(), data, eventId }
  }
}

const refOf = (m) => (m.ref !== null && typeof m.ref === 'object' ? m.ref.value : m.ref)

/** Merge price points by time, oldest first, keeping the last hour. */
function mergeHistory(history, points) {
  const byAt = new Map(history.map((h) => [h.at, h]))
  for (const m of points) {
    if (m && m.at && Number.isFinite(m.mid)) byAt.set(m.at, { at: m.at, mid: m.mid, ref: refOf(m) })
  }
  const all = [...byAt.values()].sort((a, b) => time(a.at) - time(b.at))
  const since = time(all.length ? all[all.length - 1].at : 0) - HISTORY_MS
  return all.filter((h) => time(h.at) >= since).slice(-HISTORY_MAX)
}

const pushHistory = (history, market) => (market ? mergeHistory(history, [market]) : history)

function withoutEventFields(status) {
  const { command, reason, ...rest } = status
  return rest
}

function apply(state, action) {
  switch (action.type) {
    case 'conn':
      return { ...state, conn: action.conn, error: action.error ?? null }
    case 'snapshot': {
      const s = action.snap
      // Keep a newer streamed tick over an older snapshot.
      const market = state.market && s.market && time(state.market.at) > time(s.market.at) ? state.market : s.market ?? state.market
      const next = {
        ...state,
        error: null,
        status: s.status,
        market,
        history: mergeHistory(state.history, [...(s.history ?? []), ...(market ? [market] : [])]),
        intel: s.intel ?? state.intel,
        effective: s.effective ?? state.effective,
        pnl: s.pnl ?? state.pnl,
      }
      return upsert(next, [
        ...s.decisions.map((d) => feedItem('decision', d)),
        ...s.trades.map((t) => feedItem('trade', t)),
        ...s.anomalies.map((a) => feedItem('anomaly', a)),
        ...(s.reads ?? []).map((r) => feedItem('intel', r)),
        ...(s.intel ? [feedItem('intel', s.intel)] : []),
      ])
    }
    case 'tick': {
      // A tick that did not probe depth carries depth: null; keep the last probe.
      const market = { ...action.data, depth: action.data.depth ?? state.market?.depth ?? null }
      return { ...state, market, history: pushHistory(state.history, market) }
    }
    case 'decision': {
      const next = action.data.effective ? { ...state, effective: { ...action.data.effective, at: action.data.at } } : state
      return upsert(next, [feedItem('decision', action.data, action.eventId)])
    }
    case 'intel':
      return upsert({ ...state, intel: action.data }, [feedItem('intel', action.data, action.eventId)])
    case 'status':
      return upsert({ ...state, status: withoutEventFields(action.data) }, [feedItem('status', action.data, action.eventId)])
    case 'trade':
    case 'anomaly':
    case 'learning':
    case 'funding':
      return upsert(state, [feedItem(action.type, action.data, action.eventId)])
    case 'pnl':
      return { ...state, pnl: action.data }
    default:
      return state
  }
}

const COUNTED = new Set(['snapshot', 'decision', 'trade', 'intel', 'status', 'anomaly', 'learning', 'funding'])

export function reduce(state, action) {
  // A learning trial's decisions and fills (mode "shadow") are not the agent's own: never shown or counted.
  if ((action.type === 'decision' || action.type === 'trade') && action.data?.mode === 'shadow') return state
  const next = apply(state, action)
  if (!COUNTED.has(action.type)) return next
  const events = next.events ?? INITIAL.events
  return { ...next, events: { ...events, [action.type]: (events[action.type] ?? 0) + 1 } }
}

/* ---------------------------------- hook --------------------------------- */

/**
 * const live = useLiveAgent()
 *   live.conn      'connecting' | 'live' | 'polling' | 'paused' | 'error' | 'disabled'
 *   live.status    GET /api/status (mode, pause, pool, strategy, agent alive)
 *   live.market    the latest tick (GET /api/market shape)
 *   live.history   the last hour of { at, mid, ref }, for a price line
 *   live.intel     Claude's latest read;  live.effective  the state the agent acts on
 *   live.pnl       the portfolio (GET /api/pnl)
 *   live.feed      every event, newest first: { key, kind, at, data }
 *   live.events    counts of each stream event and of fresh snapshots: { snapshot, trade, learning, … }
 */
export function useLiveAgent() {
  const [state, dispatch] = useReducer(reduce, INITIAL)

  useEffect(() => {
    if (!liveEnabled) return undefined
    let closed = false
    let source = null
    let pollTimer = null
    let retryTimer = null
    let snapshotTimer = null
    let snapshotFailures = 0 // failed snapshots in a row
    let hiddenTimer = null
    let pnlTimer = null
    let ctrl = new AbortController()

    const streamOpen = () => source !== null && source.readyState === EventSource.OPEN

    const clearSnapshotRetry = () => {
      clearTimeout(snapshotTimer)
      snapshotTimer = null
    }

    const refresh = async () => {
      const { signal } = ctrl // a pause swaps ctrl: check the signal this request was made with
      try {
        const snap = await loadSnapshot(signal)
        if (closed) return true
        dispatch({ type: 'snapshot', snap })
        snapshotFailures = 0
        clearSnapshotRetry()
        // One failed poll said 'error': a good one says it is polling again.
        if (pollTimer) dispatch({ type: 'conn', conn: 'polling' })
        return true
      } catch (error) {
        if (closed || signal.aborted) return false
        snapshotFailures += 1
        // An open stream still delivers every event, so it stays 'live' while the snapshot is retried.
        if (!streamOpen()) dispatch({ type: 'conn', conn: 'error', error })
        scheduleSnapshotRetry()
        return false
      }
    }

    // After a failed snapshot: try again in 5 s, 15 s, then every 60 s, one retry at a time. While
    // polling, the poll every 10 s is the retry, so nothing is scheduled.
    function scheduleSnapshotRetry() {
      if (closed || snapshotTimer || pollTimer || snapshotFailures === 0) return
      snapshotTimer = setTimeout(() => {
        snapshotTimer = null
        if (!pollTimer) refresh()
      }, backoffMs(snapshotFailures))
    }

    // The portfolio is revalued every tick but has no event of its own: refresh it every 30 s.
    const refreshPnl = async () => {
      try {
        const pnl = await getJson('/api/pnl', ctrl.signal)
        if (!closed) dispatch({ type: 'pnl', data: pnl })
      } catch {
        // keep the last one
      }
    }

    const stopPolling = () => {
      clearInterval(pollTimer)
      clearTimeout(retryTimer)
      pollTimer = null
      retryTimer = null
    }

    const closeStream = () => {
      source?.close()
      source = null
    }

    const openStream = () => {
      if (closed) return
      if (typeof EventSource === 'undefined') return startPolling()
      const es = new EventSource(`${LIVE_API_URL}/api/stream`)
      source = es
      es.onopen = () => dispatch({ type: 'conn', conn: 'live' })
      es.onerror = () => {
        // While CONNECTING the browser retries by itself. CLOSED means it gave up: a 429 (too many
        // open streams), a refused CORS check, or an answer that was not a stream.
        if (es.readyState === EventSource.CLOSED) {
          if (source === es) source = null
          startPolling()
        } else if (!closed) {
          dispatch({ type: 'conn', conn: 'connecting' })
        }
      }
      for (const type of EVENT_TYPES) {
        es.addEventListener(type, (e) => {
          let data
          try {
            data = JSON.parse(e.data)
          } catch {
            return
          }
          dispatch({ type, data, eventId: e.lastEventId })
        })
      }
    }

    function startPolling() {
      if (closed || pollTimer) return
      clearSnapshotRetry() // each poll is a snapshot: it is the retry now
      dispatch({ type: 'conn', conn: 'polling' })
      pollTimer = setInterval(refresh, POLL_MS)
      retryTimer = setTimeout(() => {
        stopPolling()
        openStream()
        scheduleSnapshotRetry() // only if the last poll failed
      }, RETRY_STREAM_MS)
    }

    const start = async () => {
      dispatch({ type: 'conn', conn: 'connecting' })
      await refresh()
      if (!closed && !source && !pollTimer) openStream()
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        clearTimeout(hiddenTimer)
        hiddenTimer = setTimeout(() => {
          closeStream()
          stopPolling()
          clearSnapshotRetry()
          snapshotFailures = 0 // shown again, it starts afresh with a snapshot
          ctrl.abort()
          ctrl = new AbortController()
          dispatch({ type: 'conn', conn: 'paused' })
        }, HIDDEN_CLOSE_MS)
      } else {
        clearTimeout(hiddenTimer)
        hiddenTimer = null
        if (!source && !pollTimer) start()
      }
    }

    start()
    pnlTimer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshPnl()
    }, 30_000)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      closed = true
      ctrl.abort()
      closeStream()
      stopPolling()
      clearSnapshotRetry()
      clearTimeout(hiddenTimer)
      clearInterval(pnlTimer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return state
}
