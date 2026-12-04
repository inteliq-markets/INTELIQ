import { memo, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { site } from '../../config/site'
import { EASE } from '../../components/Reveal'
import { useLive, useSymbols } from '../LiveContext'
import { Chip, Meter, Panel, useNow } from '../ui'
import { ago, clock, fmtAmount, fmtPrice, pct, signedAmount, signedPct, toNum } from '../lib/format'
import { KIND, describe, stateOf } from '../lib/words'

/* --------------------------------- market --------------------------------- */

const W = 640
const H = 220

function PriceLine({ history, threshold }) {
  if (history.length < 3) {
    return <p className="absolute inset-0 grid place-items-center text-[14px] text-ink/55">Drawing the price line as ticks arrive…</p>
  }
  const t = Number.isFinite(threshold) ? threshold : 0
  const values = history.flatMap((h) => [h.mid, h.ref * (1 + t), h.ref * (1 - t)]).filter(Number.isFinite)
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo) * 0.12 || hi * 0.002
  const x = (i) => (i / (history.length - 1)) * W
  const y = (v) => H - ((v - (lo - pad)) / (hi - lo + pad * 2)) * H
  const line = history.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(h.mid).toFixed(1)}`).join(' ')
  const ref = history.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(h.ref).toFixed(1)}`).join(' ')
  const upper = history.map((h, i) => `${x(i).toFixed(1)},${y(h.ref * (1 + t)).toFixed(1)}`)
  const lower = history.map((h, i) => `${x(i).toFixed(1)},${y(h.ref * (1 - t)).toFixed(1)}`).reverse()
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Price over the last hour, with its average and the band it must leave before it trades" className="absolute inset-0 size-full overflow-visible">
      {t > 0 && <path d={`M${upper.join(' L')} L${lower.join(' L')} Z`} fill="var(--color-accent)" fillOpacity="0.1" />}
      <path d={ref} fill="none" stroke="var(--color-ink)" strokeOpacity="0.35" strokeDasharray="4 5" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
      <path d={line} fill="none" stroke="var(--color-ink)" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function MarketPanel({ market, history, threshold, sym, now }) {
  const ref = market?.ref !== null && typeof market?.ref === 'object' ? market.ref.value : market?.ref
  const fee = market?.fee?.totalPct
  return (
    <Panel
      title={`Market · ${sym.token} / ${sym.quote} on ${site.launchpad}`}
      aside={<span className="caption tabular-nums text-ink/55">{market ? `Block ${market.blockNumber} · ${ago(market.at, now)}` : 'Waiting for the first tick'}</span>}
      className="lg:col-span-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <p className="text-[clamp(2rem,3.4vw,3rem)] font-semibold leading-none tracking-[-0.03em]">
          <span className="tabular-nums">{fmtPrice(market?.mid)}</span>
          <span className="ml-3 text-[0.4em] font-medium tracking-tight text-ink/55">
            {sym.quote} per {sym.token}
          </span>
        </p>
        <dl className="flex flex-wrap gap-x-8 gap-y-3 text-[16px] font-semibold tabular-nums">
          <div>
            <dt className="caption text-ink/55">From average</dt>
            <dd className="mt-1">{signedPct(market?.d)}</dd>
          </div>
          <div>
            <dt className="caption text-ink/55">Trades past</dt>
            <dd className="mt-1">{Number.isFinite(threshold) ? `±${pct(threshold)}` : '—'}</dd>
          </div>
          <div>
            <dt className="caption text-ink/55">Average</dt>
            <dd className="mt-1">{fmtPrice(ref)}</dd>
          </div>
          <div>
            <dt className="caption text-ink/55">Pool fee</dt>
            <dd className="mt-1">{Number.isFinite(fee) ? `${fee}%` : '—'}</dd>
          </div>
        </dl>
      </div>
      <div className="relative mt-6 min-h-52 flex-1 md:min-h-60">
        <PriceLine history={history} threshold={threshold} />
      </div>
      <p className="mt-4 text-[13px] leading-relaxed text-ink/55">
        The last hour. Solid: the pool price. Dashed: its moving average. Shaded: the current no-trade band around it. It buys below the band and sells above it; inside, it waits.
      </p>
    </Panel>
  )
}

/* ---------------------------------- state --------------------------------- */

function StatePanel({ effective, status }) {
  const s = stateOf(effective?.state ?? status?.effectiveState)
  const reasons = (effective?.reasons ?? []).filter((r) => r !== 'no rule fired').slice(0, 3)
  const pauses = status?.pauses ?? []
  return (
    <Panel title="Market state · what it acts on">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={s.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: EASE }}
          style={{ color: s.color }}
          className="display flex items-center gap-3 text-[clamp(2.5rem,4.6vw,3.75rem)]"
        >
          {s.alarm && <span aria-hidden className="size-3 shrink-0 animate-pulse rounded-full bg-secondary" />}
          {s.label}
        </motion.p>
      </AnimatePresence>
      <p className="mt-3 text-[14px] leading-relaxed text-ink/70">{s.note}</p>
      {effective?.source && (
        <p className="caption mt-4 text-ink/55">Decided by {effective.source === 'claude' ? 'Claude’s read (the more careful one)' : 'the rules'}</p>
      )}
      {reasons.length > 0 && (
        <ul className="mt-4 space-y-2 border-t border-ink/10 pt-4 text-[13px] leading-snug text-ink/65">
          {reasons.map((r) => (
            <li key={r}>{r.replace(/^claude: /, '')}</li>
          ))}
        </ul>
      )}
      {(status?.paused || status?.killed) && (
        <p className="mt-5 rounded-2xl bg-secondary/12 px-4 py-3 text-[13px] leading-snug text-ink/90">
          {status.killed ? 'Stopped by a safety stop or the operator.' : 'Paused'}
          {!status.killed && pauses.length > 0 && `: ${pauses.map((p) => `${p.reason ?? p.by}${p.until ? ` (until ${clock(p.until)})` : ''}`).join('; ')}`}
        </p>
      )}
    </Panel>
  )
}

/* --------------------------------- claude --------------------------------- */

function ClaudePanel({ intel, now }) {
  const s = intel?.suggest
  const effects = s
    ? [
        s.threshold_mult > 1 && `Waits for ${s.threshold_mult}× the usual move`,
        s.size_mult < 1 && `Trades at ${Math.round(s.size_mult * 100)}% size`,
        s.allow_buys === false && 'No buying',
        s.allow_sells === false && 'No selling',
        s.pause_minutes > 0 && `Pause of ${s.pause_minutes} min`,
      ].filter(Boolean)
    : []
  return (
    <Panel title="Claude’s read · about every 10 min" aside={intel && <span className="caption text-ink/55">{ago(intel.at, now)}</span>} className="flex-1">
      {!intel && <p className="text-[14px] text-ink/55">No read yet.</p>}
      {intel?.error && <p className="text-[14px] leading-relaxed text-ink/70">The last read failed ({intel.error}). The rules decide alone until the next one.</p>}
      {intel && !intel.error && (
        <>
          <div className="flex items-center gap-4">
            <p className="display text-[clamp(1.75rem,3vw,2.5rem)]" style={{ color: stateOf(intel.state).color }}>
              {stateOf(intel.state).label}
            </p>
            <div className="flex flex-1 items-center gap-3 text-[13px] font-medium tabular-nums">
              <Meter value={intel.confidence ?? 0} tone="bg-accent" />
              <span className="w-16 text-right tabular-nums">{Math.round((intel.confidence ?? 0) * 100)}% sure</span>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-[13px] leading-snug text-ink/70">
            {(intel.reasons ?? []).slice(0, 4).map((r) => (
              <li key={r} className="flex gap-2">
                <span aria-hidden className="mt-[0.45em] size-1 shrink-0 rounded-full bg-ink/40" />
                {r}
              </li>
            ))}
          </ul>
          <p className="caption mt-5 border-t border-ink/10 pt-4 text-ink/55">{effects.length ? `In effect: ${effects.join(' · ')}` : 'No extra caution asked for'}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink/55">Claude only advises, and can only make the agent more careful, never bolder.</p>
        </>
      )}
    </Panel>
  )
}

/* -------------------------------- portfolio -------------------------------- */

function PortfolioPanel({ pnl, sym, mode }) {
  const rows = pnl
    ? [
        { k: 'Capital', v: `${fmtAmount(pnl.capitalQuote)} ${sym.quote}` },
        { k: `${sym.quote} held`, v: fmtAmount(pnl.quote) },
        { k: `${sym.token} held`, v: fmtAmount(pnl.token) },
        { k: 'Realised P&L', v: `${signedAmount(pnl.realizedQuote)} ${sym.quote}`, tone: toNum(pnl.realizedQuote) >= 0 ? 'text-accent-deep' : 'text-secondary' },
        { k: 'Unrealised P&L', v: `${signedAmount(pnl.unrealizedQuote)} ${sym.quote}`, tone: toNum(pnl.unrealizedQuote) >= 0 ? 'text-accent-deep' : 'text-secondary' },
        { k: 'Trades today', v: String(pnl.today?.trades ?? 0) },
        { k: 'Fees paid', v: `${fmtAmount(pnl.feesQuote)} ${sym.quote}` },
      ]
    : []
  return (
    <Panel title={mode ? `Portfolio · ${mode === 'live' ? 'live' : 'paper'}` : 'Portfolio'} className="lg:col-span-4">
      {!pnl && <p className="text-[14px] text-ink/55">No portfolio yet: it appears after the first tick.</p>}
      {pnl && (
        <>
          <dl className="space-y-3">
            {rows.map((row) => (
              <div key={row.k} className="flex items-baseline justify-between gap-4 border-b border-ink/8 pb-3 text-[15px]">
                <dt className="text-ink/65">{row.k}</dt>
                <dd className={`font-semibold tabular-nums ${row.tone ?? ''}`}>{row.v}</dd>
              </div>
            ))}
          </dl>
          {Number.isFinite(pnl.tokenValueShare) && (
            <div className="mt-5 flex items-center gap-3 text-[13px] font-medium tabular-nums">
              <span className="w-24 text-ink/60">In {sym.token}</span>
              <Meter value={pnl.tokenValueShare} />
              <span className="w-12 text-right tabular-nums">{pct(pnl.tokenValueShare, 0)}</span>
            </div>
          )}
          {mode === 'paper' && <p className="mt-4 text-[13px] leading-relaxed text-ink/55">Paper money: a practice portfolio, priced on the real pool.</p>}
        </>
      )}
    </Panel>
  )
}

/* ---------------------------------- feed ---------------------------------- */

const FILTERS = [
  { id: 'all', label: 'Everything', kinds: null },
  { id: 'decision', label: 'Decisions', kinds: ['decision'] },
  { id: 'trade', label: 'Trades', kinds: ['trade'] },
  { id: 'intel', label: 'Claude', kinds: ['intel'] },
  { id: 'alerts', label: 'Status & flags', kinds: ['status', 'anomaly', 'funding'] },
  { id: 'learning', label: 'Learning', kinds: ['learning'] },
]

// Memoised: the tab re-renders every second for its clocks; the table only when the feed changes.
const FeedPanel = memo(function FeedPanel({ feed, sym }) {
  const [filter, setFilter] = useState('all')
  const kinds = FILTERS.find((f) => f.id === filter)?.kinds
  const shown = useMemo(() => (kinds ? feed.filter((f) => kinds.includes(f.kind)) : feed), [feed, kinds])
  return (
    <Panel
      title="Every move · newest first"
      aside={
        <div role="group" aria-label="Show" className="flex flex-wrap justify-end gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-medium ring-1 transition-colors duration-300 ${
                filter === f.id ? 'bg-ink text-paper ring-ink' : 'text-ink/70 ring-ink/15 hover:text-ink hover:ring-ink/40'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      }
      className="lg:col-span-8"
    >
      {/* data-lenis-prevent: the wheel scrolls this list, not the page */}
      <div data-lenis-prevent className="-mx-2 max-h-[30rem] overflow-y-auto overscroll-contain px-2 [scrollbar-width:thin]">
        <table className="w-full text-left text-[14px]">
          <caption className="sr-only">Everything the agent did, newest first</caption>
          <thead className="sticky top-0 bg-paper">
            <tr className="text-ink/55">
              <th className="caption w-24 pb-3 pr-4">Time</th>
              <th className="caption w-28 pb-3 pr-4">Kind</th>
              <th className="caption pb-3 pr-4">What</th>
              <th className="caption hidden w-40 pb-3 md:table-cell">Result</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {shown.map((item) => {
                const text = describe(item, sym)
                return (
                  <motion.tr
                    key={item.key}
                    initial={{ opacity: 0, backgroundColor: 'rgba(34, 184, 194, 0.14)' }}
                    animate={{ opacity: 1, backgroundColor: 'rgba(34, 184, 194, 0)' }}
                    transition={{ duration: 1.2, ease: EASE }}
                    className="border-t border-ink/8 align-top"
                  >
                    <td className="py-3 pr-4 tabular-nums text-ink/55">{clock(item.at)}</td>
                    <td className="py-3 pr-4 font-medium text-ink/70">{KIND[item.kind] ?? item.kind}</td>
                    <td className="py-3 pr-4 leading-snug">
                      <span className="font-medium text-ink">{text.title}</span>
                      {text.detail && <span className="block text-ink/60">{text.detail}</span>}
                      <span className="mt-1.5 inline-block md:hidden">
                        <Chip chip={text.chip} />
                      </span>
                    </td>
                    <td className="hidden py-3 md:table-cell">
                      <Chip chip={text.chip} />
                    </td>
                  </motion.tr>
                )
              })}
            </AnimatePresence>
          </tbody>
        </table>
        {shown.length === 0 && <p className="py-8 text-center text-[14px] text-ink/55">Nothing here yet. It fills as the agent works.</p>}
      </div>
    </Panel>
  )
})

/* ----------------------------------- tab ---------------------------------- */

/** The agent now: its market, the state it acts on, Claude's read, the portfolio and every move. No requests of its own. */
export default function LiveTab() {
  const { status, market, history, intel, effective, pnl, feed } = useLive()
  const now = useNow(1000)
  const sym = useSymbols()
  // The portfolio's own mode, else the agent's; null (no mode shown) until one is known.
  const mode = pnl?.mode ?? status?.mode ?? null
  const threshold = feed.find((f) => f.kind === 'decision')?.data?.proposal?.t
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-12">
        <MarketPanel market={market} history={history} threshold={threshold} sym={sym} now={now} />
        {/* the two reads of the market, stacked beside the chart: what it acts on, and Claude's view */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <StatePanel effective={effective} status={status} />
          <ClaudePanel intel={intel} now={now} />
        </div>
        <PortfolioPanel pnl={pnl} sym={sym} mode={mode} />
        <FeedPanel feed={feed} sym={sym} />
      </div>
      <p className="mt-8 max-w-[90ch] text-[13px] leading-relaxed text-ink/55">
        {status?.mode === 'paper' && status.paper_bias ? `${status.paper_bias} ` : ''}
        Every number here comes from the agent as it happens: no sample data. {site.name} waits far more often than it trades; that is the point.
      </p>
    </>
  )
}
