import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { getJson } from '../api/live'
import { RESOURCE_INITIAL, resourceReducer } from './lib/resource'
import { PAGED_INITIAL, pagedReducer } from './lib/paging'
import { reloadDelay } from './lib/reload'

const HIDDEN_RELOAD_MS = 30_000

/**
 * GET one public route of the agent's API and keep it fresh.
 *   watch     a value that changes when the data may have changed (useEventKey): a change fetches
 *             again, never sooner than minGapMs after the last fetch
 *   everyMs   also fetch on this interval, while the page is visible
 *   enabled   false: fetch nothing
 * It also fetches again when the page is shown after being hidden for 30 s or more, and retries a
 * failure after the wait resourceReducer sets (5 s, 15 s, 60 s; a 429's Retry-After).
 * Returns { status, data, error, failures, retryInMs, reload } (src/app/lib/resource.js).
 */
export function useResource(path, { watch = null, minGapMs = 10_000, everyMs = null, enabled = true } = {}) {
  const [state, dispatch] = useReducer(resourceReducer, RESOURCE_INITIAL)
  const [nonce, setNonce] = useState(0)
  const lastFetchAt = useRef(-Infinity)
  const notBefore = useRef(-Infinity) // a 429's hold: no automatic reload before this time
  const reload = useCallback(() => setNonce((n) => n + 1), [])

  // The fetch: on mount, when the path changes, and on every reload.
  useEffect(() => {
    if (!enabled) return undefined
    const ctrl = new AbortController()
    lastFetchAt.current = Date.now()
    getJson(path, ctrl.signal).then(
      (data) => {
        if (!ctrl.signal.aborted) dispatch({ type: 'success', data })
      },
      (error) => {
        if (!ctrl.signal.aborted) dispatch({ type: 'failure', error })
      },
    )
    return () => ctrl.abort()
  }, [path, enabled, nonce])

  // A watched value changed: fetch again once the gap since the last fetch has passed.
  const firstWatch = useRef(true)
  useEffect(() => {
    if (firstWatch.current) {
      firstWatch.current = false
      return undefined
    }
    let id
    const arm = () => {
      const wait = reloadDelay({ lastFetchAt: lastFetchAt.current, notBefore: notBefore.current, now: Date.now(), minGapMs })
      if (wait > 0) {
        id = setTimeout(arm, wait)
      } else {
        reload()
      }
    }
    arm()
    return () => clearTimeout(id)
  }, [watch, minGapMs, reload])

  // An interval, only while the page is visible.
  useEffect(() => {
    if (!everyMs || !enabled) return undefined
    const id = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() >= notBefore.current) reload()
    }, everyMs)
    return () => clearInterval(id)
  }, [everyMs, enabled, reload])

  // Back after a while in a hidden tab: the data may be old.
  useEffect(() => {
    if (!enabled) return undefined
    let hiddenAt = null
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
      } else {
        if (hiddenAt !== null && Date.now() - hiddenAt >= HIDDEN_RELOAD_MS && Date.now() >= notBefore.current) reload()
        hiddenAt = null
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [enabled, reload])

  // A 429 holds every automatic reload until its Retry-After has passed; a success lifts the hold.
  useEffect(() => {
    notBefore.current = state.error?.kind === 'rate' && state.retryInMs ? Date.now() + state.retryInMs : -Infinity
  }, [state.failures, state.retryInMs, state.error?.kind])

  // Retry after a failure.
  useEffect(() => {
    if (!state.retryInMs) return undefined
    const id = setTimeout(reload, state.retryInMs)
    return () => clearTimeout(id)
  }, [state.failures, state.retryInMs, reload])

  return { ...state, reload }
}

/**
 * A paged list route ({ items, next }, newest first). The newest page comes from useResource and
 * stays fresh; loadMore() adds the next older page.
 *   path    the route with its query, without `before`: '/api/trades?limit=50'
 *   keyOf   (item) => its unique key
 * Returns useResource's fields plus { items, hasMore, loadMore, loadingMore, moreError }.
 */
export function usePaged(path, keyOf, options) {
  const first = useResource(path, options)
  const [list, dispatch] = useReducer(pagedReducer, PAGED_INITIAL)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState(null)
  const keyRef = useRef(keyOf)
  keyRef.current = keyOf

  useEffect(() => {
    if (first.data) dispatch({ type: 'first', page: first.data, keyOf: keyRef.current })
  }, [first.data])

  const loadMore = useCallback(async () => {
    if (list.next === null || loadingMore) return
    setLoadingMore(true)
    setMoreError(null)
    try {
      const sep = path.includes('?') ? '&' : '?'
      const page = await getJson(`${path}${sep}before=${encodeURIComponent(list.next)}`)
      dispatch({ type: 'more', page, keyOf: keyRef.current })
    } catch (error) {
      setMoreError(error)
    } finally {
      setLoadingMore(false)
    }
  }, [path, list.next, loadingMore])

  return { ...first, items: list.items, hasMore: list.next !== null, loadMore, loadingMore, moreError }
}
