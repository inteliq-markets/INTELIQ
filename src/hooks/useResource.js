import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Load something from the API and keep it fresh.
 *
 *   const { data, error, status, reload, set } = useResource((signal) => api.getAgent(id, { signal }), [id], { refreshMs: 20_000 })
 *
 * status: 'loading' (first load) · 'ready' · 'error'. A failed background
 * refresh keeps the last good `data`. `set` replaces data locally, e.g. with
 * the updated object a change returned.
 */
export function useResource(load, deps, { refreshMs = 0, enabled = true } = {}) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null })
  const controller = useRef(null)
  const loadRef = useRef(load)
  loadRef.current = load

  const reload = useCallback(async ({ quiet = false } = {}) => {
    controller.current?.abort()
    const ctrl = new AbortController()
    controller.current = ctrl
    if (!quiet) setState((s) => ({ ...s, status: s.data ? s.status : 'loading', error: null }))
    try {
      const data = await loadRef.current(ctrl.signal)
      if (!ctrl.signal.aborted) setState({ status: 'ready', data, error: null })
    } catch (error) {
      if (ctrl.signal.aborted) return
      setState((s) => (quiet && s.data ? s : { status: 'error', data: s.data, error }))
    }
  }, [])

  useEffect(() => {
    if (!enabled) return undefined
    setState({ status: 'loading', data: null, error: null })
    reload()
    return () => controller.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reload, ...deps])

  useEffect(() => {
    if (!enabled || !refreshMs) return undefined
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') reload({ quiet: true })
    }, refreshMs)
    return () => clearInterval(id)
  }, [enabled, refreshMs, reload])

  const set = useCallback((data) => setState({ status: 'ready', data, error: null }), [])

  return { ...state, reload, set }
}
