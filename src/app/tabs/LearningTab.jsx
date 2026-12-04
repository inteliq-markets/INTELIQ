import { useEventKey } from '../LiveContext'
import { usePaged, useResource } from '../useResource'
import { Chip, Loaded, LoadMore, Panel, Table, Td, YesNo, toneOf } from '../ui'
import { dateTime, hoursLeft, humanize, pctValue, signedAmount, signedNum, signedPctValue, usdCost } from '../lib/format'
import { CYCLE_OUTCOME, STATE_LABEL, VERSION_STATUS, changeText, currentStep, paramRows, reasonText, stateRows } from '../lib/strategy'

// Learning moves slowly (a cycle a day): reload at most every 30 s.
const GAP = 30_000
const FIRST_CYCLE = 'No learning cycle has finished yet: the first runs about 24 hours after the learner starts.'

function Empty({ children }) {
  return <p className="max-w-[60ch] text-[14px] leading-relaxed text-ink/55">{children}</p>
}

/** How it learns: the strategy in force, what is being tried, Claude's track record, every version and every cycle. */
export default function LearningTab() {
  const learningKey = useEventKey('learning')
  const strategyKey = useEventKey('learning', 'status')
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <StrategyPanel watch={strategyKey} />
      {/* Claude's record and the version history stacked beside the strategy */}
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
        <TrackRecordPanel watch={learningKey} />
        <VersionsPanel watch={learningKey} />
      </div>
      <CyclesPanel watch={learningKey} />
    </div>
  )
}

function BeingTried({ s }) {
  const lines = []
  if (s.shadow?.kind === 'trial') {
    lines.push(`${s.shadow.version?.label ?? 'A candidate'} is in its shadow trial: it trades on paper beside the active version · ${hoursLeft(s.shadow.hoursLeft)}.`)
  }
  if (s.shadow?.kind === 'probation') {
    lines.push(
      `${s.active?.label} is on probation: ${s.shadow.version?.label ?? 'the previous version'} keeps running beside it on paper, and it is rolled back if it does worse · ${hoursLeft(s.shadow.hoursLeft)}.`,
    )
  }
  if (s.proposed) lines.push(`${s.proposed.label ?? s.proposed.id} passed its trial and waits for the operator’s approval.`)
  if (s.rollbackDue) lines.push(`A rollback is due (${s.rollbackDue.reason}). Nothing trades until it is applied.`)
  const changes = (s.shadow?.kind === 'trial' ? s.shadow.version?.changes : s.proposed?.changes) ?? []
  return (
    <div className="mt-6 border-t border-ink/10 pt-5">
      <h3 className="caption text-ink/55">Being tried</h3>
      {lines.length === 0 ? (
        <p className="mt-2 text-[13px] text-ink/60">Nothing right now.</p>
      ) : (
        <ul className="mt-2 space-y-2 text-[13px] leading-snug text-ink/75">
          {lines.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      {changes.length > 0 && (
        <ul className="mt-3 space-y-1 tabular-nums text-[13px] text-ink/65">
          {changes.map((c) => (
            <li key={c.param}>{changeText(c)}</li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[13px] leading-relaxed text-ink/55">
        {s.auto?.live
          ? 'Automatic changes are on: a version that passes its trial is activated without the operator, unless it turns buying or selling back on.'
          : 'Automatic changes are off: the operator approves every version.'}
      </p>
    </div>
  )
}

function StrategyPanel({ watch }) {
  const strategy = useResource('/api/strategy', { watch, minGapMs: GAP })
  return (
    <Panel title="The strategy in force" className="lg:col-span-7">
      <Loaded resource={strategy} empty="No strategy versions yet: they appear once the agent has started with versions.">
        {() => {
          const s = strategy.data
          const a = s.active
          if (!a) return <Empty>No version is active.</Empty>
          const baseline = a.id === s.baseline || a.label === s.baseline
          return (
            <>
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                <p className="display text-[clamp(2rem,3.4vw,2.75rem)] text-accent-deep">{a.label}</p>
                <p className="caption text-ink/55">
                  {baseline ? 'The starting settings' : 'Learned'} · since {dateTime(a.activatedAt ?? a.createdAt)}
                </p>
              </div>
              <p className="mt-3 max-w-[70ch] text-[14px] leading-relaxed text-ink/70">{a.explanation ?? 'The settings it started with, from its deployment.'}</p>
              <dl className="mt-5 space-y-2">
                {paramRows(a.params).map((r) => (
                  <div key={r.key} className="flex items-baseline justify-between gap-4 border-b border-ink/8 pb-2 text-[13px]">
                    <dt className="text-ink/65">{r.label}</dt>
                    <dd className="tabular-nums">{r.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6">
                <Table
                  caption="How each market state changes its trading"
                  head={[{ label: 'Market state' }, { label: 'Move needed' }, { label: 'Trade size' }, { label: 'Buys' }, { label: 'Sells' }]}
                  minWidth="28rem"
                >
                  {stateRows(a.params?.states).map((r) => (
                    <tr key={r.state}>
                      <Td>{r.label}</Td>
                      <Td className="tabular-nums">{r.move}</Td>
                      <Td className="tabular-nums">{r.size}</Td>
                      <Td>
                        <YesNo value={r.buys} />
                      </Td>
                      <Td>
                        <YesNo value={r.sells} />
                      </Td>
                    </tr>
                  ))}
                </Table>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-ink/55">
                Move needed multiplies the usual distance from the average before it trades; trade size scales its usual size. Manipulated and unknown markets never trade.
              </p>
              <BeingTried s={s} />
            </>
          )
        }}
      </Loaded>
    </Panel>
  )
}

function TrackRecordPanel({ watch }) {
  const record = useResource('/api/intel/track-record', { watch, minGapMs: GAP })
  const empty = 'No track record yet: the first learning cycle measures how Claude’s reads turned out, about 24 hours after the learner starts.'
  return (
    <Panel title="Claude’s track record">
      <Loaded resource={record} empty={empty}>
        {() => {
          const rows = Object.entries(record.data?.byState ?? {})
          if (rows.length === 0) return <Empty>{empty}</Empty>
          return (
            <>
              <Table caption="How Claude’s market reads turned out, per state" head={[{ label: 'Claude read' }, { label: 'Reads' }, { label: 'Confirmed' }, { label: 'P&L while in force' }]} minWidth="24rem">
                {rows.map(([state, r]) => (
                  <tr key={state}>
                    <Td>{STATE_LABEL[state] ?? humanize(state)}</Td>
                    <Td className="tabular-nums">{r.n}</Td>
                    <Td className="tabular-nums">{pctValue(r.confirmedPct)}</Td>
                    <Td className={`tabular-nums ${toneOf(r.pnlQuote)}`}>{signedAmount(r.pnlQuote)}</Td>
                  </tr>
                ))}
              </Table>
              <p className="mt-3 text-[13px] leading-relaxed text-ink/55">
                From {dateTime(record.data.from)} to {dateTime(record.data.to)}. A read is confirmed when the rules reached the same state, or a more careful one, on at least a third
                of the next 30 minutes.
              </p>
            </>
          )
        }}
      </Loaded>
    </Panel>
  )
}

const STATUS_TONE = {
  active: 'bg-accent/20 text-accent-deep',
  proposed: 'bg-ink text-paper',
  shadow: 'bg-ink text-paper',
  rejected: 'bg-secondary/15 text-secondary',
  rolled_back: 'bg-secondary/15 text-secondary',
}

function VersionCard({ v }) {
  const e = v.evidence ?? {}
  const held = e.replay?.validation
  const against = e.replay?.baseline
  const stress = e.stress?.candidate
  const trial = e.shadow
  const evidence = [
    held && `Replay: scored ${signedNum(held.score, 2)} on held-out days against ${signedNum(against?.score, 2)}, and won ${pctValue(held.winPct)} of them.`,
    stress && `Stress: thin market ${signedNum(stress.thin?.score, 2)}, sell-off ${signedNum(stress.selloff?.score, 2)}, abnormal trading ${signedNum(stress.abnormal?.score, 2)}.`,
    trial &&
      `Shadow trial: ${trial.pass ? 'passed' : `failed${trial.reason ? ` (${trial.reason})` : ''}`}. It returned ${signedPctValue(trial.shadow?.returnPct)} against ${signedPctValue(trial.main?.returnPct)} for the version in force.`,
  ].filter(Boolean)
  return (
    <li className="rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/8">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums text-[15px]">{v.label}</span>
        <Chip chip={[VERSION_STATUS[v.status] ?? humanize(v.status), STATUS_TONE[v.status] ?? 'bg-ink/10 text-ink/75']} />
        <span className="caption text-ink/55">{dateTime(v.createdAt)}</span>
      </div>
      {(v.changes ?? []).length > 0 ? (
        <ul className="mt-3 space-y-1 tabular-nums text-[13px] text-ink/75">
          {v.changes.map((c) => (
            <li key={c.param}>{changeText(c)}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] text-ink/60">The starting settings.</p>
      )}
      {v.explanation && <p className="mt-3 max-w-[80ch] text-[13px] leading-relaxed text-ink/70">{v.explanation}</p>}
      {v.reason && (
        <p className="mt-2 text-[13px] text-secondary">
          Why it was {v.status === 'rolled_back' ? 'rolled back' : 'rejected'}: {v.reason}
        </p>
      )}
      {evidence.length > 0 && (
        <ul className="mt-3 space-y-1 text-[13px] leading-relaxed text-ink/50">
          {evidence.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </li>
  )
}

function VersionsPanel({ watch }) {
  const versions = usePaged('/api/strategy/versions?limit=20', (v) => v.id, { watch, minGapMs: GAP })
  const empty = 'No versions yet: the first appears once the agent has started with versions; learned ones follow from learning cycles, the first about 24 hours after the learner starts.'
  return (
    <Panel title="Version history · newest first" className="flex-1">
      <Loaded resource={versions} empty={empty}>
        {() =>
          versions.items.length === 0 ? (
            <Empty>{empty}</Empty>
          ) : (
            <>
              <ol className="space-y-4">
                {versions.items.map((v) => (
                  <VersionCard key={v.id} v={v} />
                ))}
              </ol>
              <LoadMore list={versions} />
              {/* pinned to the bottom when the card is stretched beside the strategy */}
              <p className="mt-auto pt-6 text-[13px] leading-relaxed text-ink/55">
                Scores are per recorded day, in percent of capital: the return, less the worst drawdown, less a small penalty for straying from its target share.
              </p>
            </>
          )
        }
      </Loaded>
    </Panel>
  )
}

function CycleCard({ c }) {
  const outcome = c.status === 'running' ? 'Running' : CYCLE_OUTCOME[c.outcome] ?? humanize(c.outcome ?? c.status)
  const research = c.research
  const candidates = c.candidates ?? []
  return (
    <li className="rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/8">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums text-[15px]">#{c.seq}</span>
        <Chip chip={[outcome, c.outcome === 'shadow_queued' ? 'bg-accent/20 text-accent-deep' : 'bg-ink/10 text-ink/75']} />
        <span className="caption text-ink/55">
          {c.trigger === 'operator' ? 'Started by the operator' : 'Scheduled'} · {dateTime(c.startedAt)}
          {c.finishedAt ? ` → ${dateTime(c.finishedAt)}` : ''}
        </span>
        {Number.isFinite(c.costUsd) && <span className="caption text-ink/55">Claude cost {usdCost(c.costUsd)}</span>}
      </div>
      {c.explanation && <p className="mt-3 max-w-[80ch] text-[13px] leading-relaxed text-ink/75">{c.explanation}</p>}
      {(research?.diagnosis ?? []).length > 0 && (
        <div className="mt-3">
          <h4 className="caption text-ink/55">Claude’s diagnosis</h4>
          <ul className="mt-1.5 space-y-1 text-[13px] leading-snug text-ink/70">
            {research.diagnosis.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      )}
      {(research?.hypotheses ?? []).length > 0 && (
        <div className="mt-3">
          <h4 className="caption text-ink/55">Claude’s ideas</h4>
          <ul className="mt-1.5 space-y-1 text-[13px] leading-snug text-ink/70">
            {research.hypotheses.map((h) => (
              <li key={h.id}>
                {h.hypothesis}
                {h.expected ? ` Expected: ${h.expected}.` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {research?.note && <p className="mt-2 text-[13px] text-ink/50">Note for next time: {research.note}</p>}
      {research?.error && <p className="mt-2 text-[13px] text-secondary">Claude’s research failed: {research.error}</p>}
      {candidates.length > 0 && (
        <div className="mt-4">
          <Table
            caption={`Candidates tried in cycle ${c.seq}`}
            head={[{ label: 'Candidate' }, { label: 'From' }, { label: 'Changes' }, { label: 'Held-out score' }, { label: 'Days won' }, { label: 'Result' }]}
            minWidth="50rem"
          >
            {candidates.map((k) => (
              <tr key={k.id}>
                <Td className="tabular-nums">
                  {k.id}
                  {c.winner?.candidateId === k.id && <span className="ml-1.5 text-accent-deep">winner</span>}
                </Td>
                <Td>{k.source === 'claude' ? 'Claude' : 'Search'}</Td>
                <Td className="tabular-nums text-[12px] text-ink/75">{(k.changes ?? []).map((ch) => changeText(ch)).join('; ') || '—'}</Td>
                <Td className="tabular-nums">{signedNum(k.validation?.score, 2)}</Td>
                <Td className="tabular-nums">{pctValue(k.validation?.winPct)}</Td>
                <Td>{k.pass === null || k.pass === undefined ? 'Undecided' : k.pass ? 'Passed' : `Failed: ${(k.reasons ?? []).map(reasonText).join(', ')}`}</Td>
              </tr>
            ))}
          </Table>
        </div>
      )}
    </li>
  )
}

function CyclesPanel({ watch }) {
  const cycles = usePaged('/api/learning?limit=10', (c) => c.id, { watch, minGapMs: GAP })
  const latest = useResource('/api/learning/latest', { watch, minGapMs: GAP })
  const running = latest.data?.running ?? null
  return (
    <Panel title="Learning cycles · newest first" className="lg:col-span-12">
      {running && (
        <p role="status" className="mb-4 rounded-2xl bg-accent/15 px-4 py-3 text-[13px] text-ink/85">
          Cycle #{running.seq} is running, started {dateTime(running.startedAt)}: {currentStep(running) ?? 'finishing'}.
        </p>
      )}
      <Loaded resource={cycles} empty={FIRST_CYCLE}>
        {() =>
          cycles.items.length === 0 ? (
            <Empty>{FIRST_CYCLE}</Empty>
          ) : (
            <>
              <ol className="space-y-4">
                {cycles.items.map((c) => (
                  <CycleCard key={c.id} c={c} />
                ))}
              </ol>
              <LoadMore list={cycles} />
            </>
          )
        }
      </Loaded>
    </Panel>
  )
}
