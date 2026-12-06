/**
 * Stats — the trading volume INTELIQ has generated, across every token it
 * runs for: in the last 24 hours, and in total.
 *
 *   GET {VITE_API_URL}/stats
 *   → { "dailyVolumeUsd": 186400, "volumeUsd": 4820000, "updatedAt": "2026-11-28T12:00:00Z" }
 *
 * `volumeUsd` is required. `dailyVolumeUsd` is optional: without it the daily
 * figure shows a dash and the total still works.
 *
 * Without VITE_API_URL: in development the mock below is served (through the
 * same code path); in a production build the section says the data isn't
 * connected yet, so the live site never shows made-up numbers.
 * If your endpoint uses other field names, adapt `normalizeStats` only.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { isDemo, request, wait } from './client'

export const isMockStats = isDemo && import.meta.env.DEV
export const statsUnavailable = isDemo && !import.meta.env.DEV

/* ---------------------------------- mock --------------------------------- */

const MOCK_STATS = { dailyVolumeUsd: 186_400, volumeUsd: 4_820_000 }
const MOCK_LATENCY_MS = 900

// Dev only: open the site with ?stats=fail to make the first mock request
// fail, so the error state and the retry button can be checked by hand.
let mockFailuresLeft =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('stats') === 'fail'
    ? 1
    : 0

async function fetchMockStats(signal) {
  await wait(MOCK_LATENCY_MS, signal)
  if (mockFailuresLeft > 0) {
    mockFailuresLeft -= 1
    throw new Error('The stats service did not respond.')
  }
  return { ...MOCK_STATS, updatedAt: new Date().toISOString() }
}

/* ---------------------------------- api ---------------------------------- */

function normalizeStats(raw) {
  const volumeUsd = Number(raw?.volumeUsd ?? raw?.volume_usd ?? raw?.volume)
  if (!Number.isFinite(volumeUsd)) {
    throw new Error('The stats service returned an unexpected response.')
  }
  const daily = Number(raw.dailyVolumeUsd ?? raw.daily_volume_usd ?? raw.volume24hUsd ?? raw.volume_24h_usd)
  return {
    volumeUsd,
    dailyVolumeUsd: Number.isFinite(daily) ? daily : null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? new Date().toISOString(),
  }
}

export async function fetchStats({ signal } = {}) {
  if (isMockStats) return normalizeStats(await fetchMockStats(signal))
  return normalizeStats(await request('/stats', { signal }))
}

/* ---------------------------------- hook --------------------------------- */

/**
 * status: 'loading' | 'refreshing' | 'success' | 'error' | 'unavailable' (no API configured)
 * `data` survives a failed refresh, so the UI can keep showing the last
 * good numbers next to the error.
 */
export function useStats({ refreshMs = 60_000 } = {}) {
  const [state, setState] = useState(() =>
    statsUnavailable ? { status: 'unavailable', data: null, error: null } : { status: 'loading', data: null, error: null },
  )
  const controllerRef = useRef(null)

  const load = useCallback(async () => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    setState((s) => ({ ...s, status: s.data ? 'refreshing' : 'loading', error: null }))
    try {
      const data = await fetchStats({ signal: controller.signal })
      if (controller.signal.aborted) return
      setState({ status: 'success', data, error: null })
    } catch (error) {
      if (controller.signal.aborted) return
      setState((s) => ({ status: 'error', data: s.data, error }))
    }
  }, [])

  useEffect(() => {
    if (statsUnavailable) return undefined
    load()
    return () => controllerRef.current?.abort()
  }, [load])

  useEffect(() => {
    if (!refreshMs || statsUnavailable) return undefined
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, refreshMs)
    return () => clearInterval(id)
  }, [load, refreshMs])

  return { ...state, retry: load }
}
