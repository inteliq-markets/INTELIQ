/** Whether the agent is ticking. Pure, so `node --test` runs its tests. */

// The API's own agentAlive: the agent finished a tick in the last 30 seconds.
const ALIVE_MS = 30_000

const parse = (at) => (typeof at === 'string' ? Date.parse(at) : NaN)

/**
 * The agent's last tick and whether it is alive, from the latest streamed tick (market.at) and the
 * status (status.agent.lastTickAt), whichever is later: the status changes only on snapshots and
 * rare status events, while a tick streams about every 5 s.
 *   { lastTickAt: ISO string | null, alive: boolean }
 */
export function agentPulse({ statusAgent, marketAt, now }) {
  let lastTickAt = null
  let last = -Infinity
  for (const at of [statusAgent?.lastTickAt, marketAt]) {
    const t = parse(at)
    if (Number.isFinite(t) && t > last) {
      last = t
      lastTickAt = at
    }
  }
  return { lastTickAt, alive: lastTickAt !== null && now - last < ALIVE_MS }
}
