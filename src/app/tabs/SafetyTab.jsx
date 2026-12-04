import { useLive, useEventKey, useSymbols } from '../LiveContext'
import { usePaged, useResource } from '../useResource'
import { Chip, Loaded, LoadMore, Panel, Table, Td, YesNo, useNow } from '../ui'
import { agentPulse } from '../lib/agent'
import { ago, dateTime, humanize } from '../lib/format'
import { limitRows } from '../lib/limits'
import { ANOMALY, evidenceText } from '../lib/words'

const PAUSE_BY = {
  operator: 'The operator paused it',
  daily_loss: 'The daily loss limit was reached',
  barred: 'The send RPC held its sends',
  claude: 'Claude asked for a pause',
  limits_corrupt: 'A stored limit is not a valid number',
}

// [switch, name, what it does]
const SWITCHES = [
  ['swaps', 'Live trading', 'Real orders on chain instead of paper'],
  ['funding', 'Funding', 'Creator fees into the trading wallet'],
  ['learning', 'Automatic changes', 'A version that passes its trial goes live without the operator'],
]

/** What bounds it: whether it is running, its switches, its risk limits, and the market flags it raised. */
export default function SafetyTab() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <StatusPanel />
      <LimitsPanel />
      <FlagsPanel />
    </div>
  )
}

function StatusPanel() {
  const { status, market } = useLive()
  const now = useNow(5000)
  const { lastTickAt } = agentPulse({ statusAgent: status?.agent, marketAt: market?.at, now })
  if (!status) {
    return (
      <Panel title="Status" className="lg:col-span-12">
        <p className="text-[14px] text-ink/55">Loading…</p>
      </Panel>
    )
  }
  const state = status.killed ? 'Stopped' : status.paused ? 'Paused' : 'Running'
  const killWho = status.kill?.by === 'agent' ? 'its own safety stop' : 'the operator'
  const line = status.killed
    ? `Stopped by ${killWho}${status.kill?.reason ? `: ${humanize(status.kill.reason)}` : ''}. Only the operator can start it again.`
    : status.paused
      ? 'It is not trading until every pause below clears.'
      : `Trading on ${status.mode === 'live' ? 'real money' : 'paper'}${lastTickAt ? `; last tick ${ago(lastTickAt, now)}` : ''}.`
  return (
    <Panel title="Status" className="lg:col-span-12">
      {/* the state on the left, the switches beside it */}
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div>
          <p className={`display text-[clamp(2.25rem,4vw,3.25rem)] ${state === 'Running' ? 'text-accent-deep' : 'text-secondary'}`}>{state}</p>
          <p className="mt-2 text-[14px] leading-relaxed text-ink/70">{line}</p>
          {(status.pauses ?? []).length > 0 && (
            <ul className="mt-4 space-y-2 text-[13px] text-ink/85">
              {status.pauses.map((p, i) => (
                <li key={`${p.by}-${i}`} className="rounded-2xl bg-secondary/10 px-4 py-2.5 ring-1 ring-secondary/20">
                  {PAUSE_BY[p.by] ?? humanize(p.by)}
                  {p.reason ? `: ${p.reason}` : ''}. {p.until ? `Until ${dateTime(p.until)}.` : 'Until the operator clears it.'}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <Table caption="The live switches" head={[{ label: 'Switch' }, { label: 'Server' }, { label: 'Operator' }, { label: 'On' }]} minWidth="24rem">
            {SWITCHES.map(([key, name, note]) => {
              const sw = status.switches?.[key] ?? {}
              return (
                <tr key={key}>
                  <Td>
                    <span className="font-medium">{name}</span>
                    <span className="block text-[12px] text-ink/50">
                      {note}
                      {key === 'funding' && sw.mode && sw.mode !== 'off' ? ` · ${sw.mode} mode` : ''}
                    </span>
                  </Td>
                  <Td>
                    <YesNo value={sw.env} />
                  </Td>
                  <Td>
                    <YesNo value={sw.runtime} />
                  </Td>
                  <Td>
                    <YesNo value={sw.live} />
                  </Td>
                </tr>
              )
            })}
          </Table>
          <p className="mt-3 text-[13px] leading-relaxed text-ink/55">Every switch needs both halves: the server’s setting and the operator’s. While live trading is off, it trades on paper.</p>
        </div>
      </div>
    </Panel>
  )
}

function LimitsPanel() {
  const watch = useEventKey('status')
  const sym = useSymbols()
  const limits = useResource('/api/limits', { watch })
  return (
    <Panel title="Risk limits · checked before every trade" className="lg:col-span-12">
      <Loaded resource={limits} empty="No limits yet: they appear after the agent’s first start.">
        {() => (
          <>
            <ul className="space-y-3">
              {limitRows(limits.data?.limits, sym.quote).map((r) => (
                <li
                  key={r.key}
                  className={`flex flex-col gap-1 border-b border-ink/8 pb-3 sm:flex-row sm:items-baseline sm:gap-6 ${r.corrupt ? 'text-secondary' : ''}`}
                >
                  <span className="caption w-40 shrink-0 text-ink/55">{r.label}</span>
                  <span className="flex-1 text-[14px] leading-snug">{r.text}</span>
                  {r.bound && <span className="text-[13px] text-ink/50 sm:text-right">{r.bound}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] leading-relaxed text-ink/55">
              The operator can make any limit more careful at any time, but never loosen one past its hard ceiling, which is set on the server.
            </p>
          </>
        )}
      </Loaded>
    </Panel>
  )
}

function FlagsPanel() {
  const watch = useEventKey('anomaly')
  const flags = usePaged('/api/anomalies?limit=50', (a) => a.id, { watch })
  const empty =
    'No flags yet. It watches for round trips, sandwiches, price jumps, one trader dominating the volume, liquidity pulled with the price unmoved, and stale data.'
  const inForce = flags.data?.live ?? []
  return (
    <Panel title="Market flags" className="lg:col-span-12">
      <Loaded resource={flags} empty={empty}>
        {() => (
          <>
            <h3 className="caption text-ink/55">In force now</h3>
            {inForce.length === 0 ? (
              <p className="mt-2 text-[13px] text-ink/60">None.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {inForce.map((a) => (
                  <li key={a.id} className="rounded-2xl bg-secondary/10 px-4 py-2.5 ring-1 ring-secondary/20 text-[13px] text-ink/85">
                    {ANOMALY[a.type] ?? humanize(a.type)}. Until {dateTime(a.expiresAt)}.{a.severity === 'critical' ? ' Critical: it stops trading until then.' : ''}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="caption mt-6 text-ink/55">History · newest first</h3>
            {flags.items.length === 0 ? (
              <p className="mt-2 max-w-[70ch] text-[13px] leading-relaxed text-ink/60">{empty}</p>
            ) : (
              <div className="mt-2">
                <Table caption="Every market flag, newest first" head={[{ label: 'Time' }, { label: 'Flag' }, { label: 'Severity' }, { label: 'Evidence' }, { label: 'Until' }]} minWidth="54rem">
                  {flags.items.map((a) => (
                    <tr key={a.id}>
                      <Td className="tabular-nums text-ink/70">{dateTime(a.at)}</Td>
                      <Td>{ANOMALY[a.type] ?? humanize(a.type)}</Td>
                      <Td>
                        <Chip chip={a.severity === 'critical' ? ['Critical', 'bg-secondary/15 text-secondary'] : ['Warning', 'bg-ink/10 text-ink/75']} />
                      </Td>
                      <Td className="tabular-nums text-[12px] text-ink/65">{evidenceText(a.evidence) || '—'}</Td>
                      <Td className="tabular-nums text-ink/70">{dateTime(a.expiresAt)}</Td>
                    </tr>
                  ))}
                </Table>
                <LoadMore list={flags} />
              </div>
            )}
          </>
        )}
      </Loaded>
    </Panel>
  )
}
