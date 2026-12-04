import { createContext, useContext, useMemo } from 'react'
import { useLiveAgent } from '../api/live'

const LiveContext = createContext(null)

/** One live connection (snapshot, stream, polling fallback) for the whole app: every tab reads the same state. */
export function LiveProvider({ children }) {
  const live = useLiveAgent()
  return <LiveContext.Provider value={live}>{children}</LiveContext.Provider>
}

/** The live state of src/api/live.js (useLiveAgent), shared by the app. */
export function useLive() {
  const live = useContext(LiveContext)
  if (!live) throw new Error('useLive() needs a <LiveProvider> above it')
  return live
}

/**
 * A value for useResource's `watch` that changes when one of these stream events arrives. While the
 * stream is down and the app polls instead, each fresh snapshot changes it too, so the tabs keep reloading.
 */
export function useEventKey(...types) {
  const { events, conn } = useLive()
  const counts = types.map((t) => events?.[t] ?? 0).join(':')
  return conn === 'polling' ? `${counts}:p${events?.snapshot ?? 0}` : counts
}

/** The pool's symbols: { token, quote }. */
export function useSymbols() {
  const { status } = useLive()
  const token = status?.pool?.tokenSymbol ?? 'TOKEN'
  const quote = status?.pool?.quoteSymbol ?? status?.quoteSymbol ?? 'QUOTE'
  return useMemo(() => ({ token, quote }), [token, quote])
}
