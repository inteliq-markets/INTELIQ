import { backoffMs, retryAfterMs } from './reload.js'

/**
 * The state of one fetched route, for a panel. Pure, so `node --test` runs its tests.
 *   status     'loading' (nothing yet) · 'ready' (data) · 'empty' (the route has nothing yet:
 *              503 no_data, 404) · 'error' (failed, and no data to show)
 *   data       the last good answer, kept through later failures
 *   error      { kind: 'rate' | 'error', message } while the last request failed, else null
 *   failures   failures in a row
 *   retryInMs  when to try again after a failure, else null
 */
export const RESOURCE_INITIAL = { status: 'loading', data: null, error: null, failures: 0, retryInMs: null }

/** What a failed request means for a panel. */
export function classify(error) {
  if (error?.name === 'AbortError') return 'aborted'
  if (error?.status === 503 || error?.status === 404) return 'empty'
  if (error?.status === 429) return 'rate'
  return 'error'
}

export function resourceReducer(state, action) {
  switch (action.type) {
    case 'success':
      return { status: 'ready', data: action.data, error: null, failures: 0, retryInMs: null }
    case 'failure': {
      const kind = classify(action.error)
      if (kind === 'aborted') return state
      if (kind === 'empty') return { ...RESOURCE_INITIAL, status: 'empty' }
      const failures = state.failures + 1
      return {
        status: state.data === null ? 'error' : 'ready',
        data: state.data,
        error: { kind, message: String(action.error?.message ?? 'request failed') },
        failures,
        retryInMs: kind === 'rate' ? retryAfterMs(action.error?.retryAfterSec) : backoffMs(failures),
      }
    }
    default:
      return state
  }
}
