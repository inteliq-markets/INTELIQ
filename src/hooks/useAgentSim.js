import { useCallback, useEffect, useRef, useState } from 'react'
import { AgentSim } from '../sim/agentSim.js'

export const TICK_MS = 1600

/**
 * Runs the agent simulation (src/sim/agentSim.js) on a clock and hands the
 * console a fresh snapshot after every cycle.
 *
 * speed: 0 (clock stopped), 1 or 3 cycles per tick. The clock also stops
 * while `active` is false (console off screen) or the tab is hidden.
 */
export function useAgentSim({ active = true } = {}) {
  const simRef = useRef(null)
  if (!simRef.current) simRef.current = new AgentSim(7)
  const [snapshot, setSnapshot] = useState(() => simRef.current.snapshot())
  const [speed, setSpeed] = useState(1)

  const act = useCallback((fn) => {
    fn(simRef.current)
    setSnapshot(simRef.current.snapshot())
  }, [])

  useEffect(() => {
    if (!active || !speed) return undefined
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      act((sim) => {
        for (let i = 0; i < speed; i += 1) sim.step()
      })
    }, TICK_MS)
    return () => clearInterval(id)
  }, [active, speed, act])

  return {
    snapshot,
    speed,
    setSpeed,
    step: () => act((sim) => sim.step()),
    setScenario: (kind) => act((sim) => sim.setScenario(kind)),
    pause: () => act((sim) => sim.pause()),
    resume: () => act((sim) => sim.resume()),
    reset: () => act((sim) => sim.reset(Math.floor(Math.random() * 1e9))),
  }
}
