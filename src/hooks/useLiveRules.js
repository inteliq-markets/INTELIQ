import { useEffect, useState } from 'react'
import { getJson, liveEnabled } from '../api/live'
import { DEFAULT_LIMITS, DEFAULT_STRATEGY, fromApi } from '../lib/agentRules'

const DEFAULTS = { strategy: DEFAULT_STRATEGY, limits: DEFAULT_LIMITS, version: 'v1.0', live: false }

// One fetch per page load, shared by every part of the site that uses it.
let cached = null
let pending = null

function load() {
  pending ??= Promise.all([getJson('/api/strategy'), getJson('/api/limits')])
    .then(([strategy, limits]) => {
      cached = { ...fromApi(strategy, limits), live: true }
      return cached
    })
    .catch(() => {
      pending = null // try again next time something mounts
      return null
    })
  return pending
}

/**
 * The live agent's current strategy and risk limits, for the demo and the
 * explainers: { strategy, limits, version, live }. Until they load, or without
 * a live API, the live agent's defaults (src/lib/agentRules.js).
 */
export function useLiveRules() {
  const [rules, setRules] = useState(cached ?? DEFAULTS)
  useEffect(() => {
    if (cached || !liveEnabled) return undefined
    let alive = true
    load().then((next) => {
      if (alive && next) setRules(next)
    })
    return () => {
      alive = false
    }
  }, [])
  return rules
}
