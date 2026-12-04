/**
 * The one HTTP client every API call goes through.
 *
 *   VITE_API_URL set   → requests go to `${VITE_API_URL}${path}`
 *   VITE_API_URL empty → no backend: the stats section serves its own mock in
 *                        development and says it is unavailable in production
 *
 * The request/response shapes are documented in docs/API.md.
 */

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const TIMEOUT_MS = 15_000
const SESSION_KEY = 'elymm.session'

export const isDemo = !API_URL

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'error' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/* --------------------------------- session -------------------------------- */

// { token, address, expiresAt } from POST /auth/verify, kept across reloads.
let session = readSession()
const listeners = new Set()

function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY))
    if (saved?.token && (!saved.expiresAt || new Date(saved.expiresAt) > new Date())) return saved
  } catch {
    // no storage, or nothing saved
  }
  return null
}

export function getSession() {
  return session
}

export function setSession(next) {
  session = next
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // storage unavailable: the session lasts until the tab closes
  }
  listeners.forEach((listener) => listener(session))
}

export function onSessionChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/* --------------------------------- request -------------------------------- */

export async function request(path, { method = 'GET', body, signal } = {}) {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(session?.token && { Authorization: `Bearer ${session.token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError('Couldn’t reach the INTELIQ service. Check your connection and try again.', { code: 'network' })
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    // An expired or revoked session: forget it so the app asks to sign in again.
    if (response.status === 401) setSession(null)
    throw new ApiError(data?.error?.message || `The INTELIQ service responded with ${response.status}.`, {
      status: response.status,
      code: data?.error?.code || (response.status === 401 ? 'unauthorized' : 'error'),
    })
  }
  return data
}

/** Resolve after `ms`, or reject when `signal` aborts. */
export function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const id = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(id)
        reject(signal.reason)
      },
      { once: true },
    )
  })
}
