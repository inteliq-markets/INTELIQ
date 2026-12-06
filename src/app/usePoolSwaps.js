import { useEffect, useRef, useState } from 'react'
import { getJson } from '../api/live'

const PAGE = '/api/swaps?limit=200'
const MAX_PAGES = 30 // 6,000 swaps at most, however far back a timeframe reaches

/**
 * Every swap in the pool back to `sinceMs` (GET /api/swaps, newest first,
 * paged with `before`). The newest page is fetched again every `everyMs`, so
 * new swaps show up; older pages are fetched once, as far back as needed.
 * → { items, status: 'loading' | 'ready' | 'error', complete }
 */
export function usePoolSwaps(sinceMs, { everyMs = 15_000 } = {}) {
  const [state, setState] = useState({ items: [], status: 'loading', complete: false })
  const byKey = useRef(new Map())
  const next = useRef(undefined) // undefined: not known yet; null: nothing older
  const pages = useRef(0)
  const busy = useRef(false)

  const add = (items) => {
    for (const s of items ?? []) byKey.current.set(s.cursor ?? `${s.txHash}:${s.logIndex}`, s)
  }
  const publish = () => setState({ items: [...byKey.current.values()], status: 'ready', complete: next.current === null })

  // the newest page, now and then on a timer
  useEffect(() => {
    const ctrl = new AbortController()
    const load = () =>
      getJson(PAGE, ctrl.signal).then(
        (page) => {
          add(page.items)
          if (next.current === undefined) {
            next.current = page.next ?? null
            pages.current = 1
          }
          publish()
        },
        () => {
          if (!ctrl.signal.aborted) setState((s) => (s.items.length ? s : { ...s, status: 'error' }))
        },
      )
    load()
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, everyMs)
    return () => {
      ctrl.abort()
      clearInterval(id)
    }
  }, [everyMs])

  // older pages, one at a time, until they reach back to sinceMs
  useEffect(() => {
    if (state.status !== 'ready' || busy.current || !next.current || pages.current >= MAX_PAGES) return
    const oldest = state.items.reduce((m, s) => Math.min(m, Date.parse(s.at)), Infinity)
    if (oldest <= sinceMs) return
    busy.current = true
    getJson(`${PAGE}&before=${encodeURIComponent(next.current)}`).then(
      (page) => {
        add(page.items)
        next.current = page.next ?? null
        pages.current += 1
        busy.current = false
        publish()
      },
      () => {
        busy.current = false // tried again after the next refresh
      },
    )
  }, [state, sinceMs])

  return state
}
