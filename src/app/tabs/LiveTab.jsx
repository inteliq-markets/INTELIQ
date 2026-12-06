import { memo, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { site } from '../../config/site'
import { EASE } from '../../components/Reveal'
import { useLive, useSymbols } from '../LiveContext'
import { Chip, Meter, Panel, useNow } from '../ui'
import CandleChart, { DOWN, UP, UP_DEEP } from '../CandleChart'
import { usePoolSwaps } from '../usePoolSwaps'
import { useMarketCap } from '../useMarketCap'
import { TIMEFRAMES, buildCandles, neededSince } from '../lib/candles'
import { ago, clock, fmtAmount, fmtPrice, pct, signedAmount, signedPct, toNum } from '../lib/format'
import { KIND, describe, stateOf } from '../lib/words'

/* --------------------------------- market --------------------------------- */

const CANDLE_WORDS = { '1s': '1 second', '30s': '30 seconds', '1m': '1 minute', '5m': '5 minutes', '15m': '15 minutes', '1h': 'an hour', '4h': '4 hours', '1d': 'a day' }
const usdCap = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 })
const usdPrice = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const CHART_MODES = [
  { id: 'candles', label: 'Candles' },
  { id: 'line', label: 'Line' },
]

/** How long the chart covers, in words: "60 min", "5 h", "2 days". */
function spanWords(ms) {
  if (ms < 120_000) return `${Math.round(ms / 1000)} s`
  const min = Math.round(ms / 60_000)
  if (min < 120) return `${min} min`
  const hours = Math.round(min / 60)
  if (hours < 48) return `${hours} h`
  return `${Math.round(hours / 24)} days`
}

/** A tiny price the way crypto charts write it: 0.0₆4539 (six zeros, then 4539). */
function TinyPrice({ value }) {
  const v = Number(value)
  if (!(v > 0) || v >= 0.0001) return fmtPrice(value)
  const exp = Math.floor(Math.log10(v))
  const digits = String(Math.round(v / 10 ** (exp - 3))).slice(0, 4)
  return (
    <>
      0.0<sub className="text-[0.7em]">{-exp - 1}</sub>
      {digits}
    </>
  )
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-ink/[0.05] p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o)}
          className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-medium tabular-nums transition-all duration-300 ${
            value === o.id ? 'bg-paper text-ink shadow-[0_2px_8px_-3px_color-mix(in_srgb,var(--color-ink)_35%,transparent)] ring-1 ring-ink/10' : 'text-ink/55 hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** The pool: its market cap and price, and a chart of the market cap built from every swap in it. */
function MarketPanel({ market, status, sym, now, threshold }) {
  const [tf, setTf] = useState(TIMEFRAMES.find((t) => t.id === '1m'))
  const [mode, setMode] = useState(CHART_MODES[0])
  const minute = Math.floor(now / 60_000) * 60_000
  // seconds-long candles need fresher trades
  const swaps = usePoolSwaps(neededSince(tf.ms, minute), { everyMs: tf.ms < 60_000 ? 5_000 : 15_000 })
  const candles = useMemo(
    () => buildCandles(swaps.items, { intervalMs: tf.ms, now, live: market ? { at: market.at, mid: market.mid } : null }),
    [swaps.items, tf.ms, now, market],
  )
  // The chart shows market cap: price × supply, in dollars when the quote's dollar price is known.
  const { supply, quoteUsd } = useMarketCap({ token: status?.token, tokenDecimals: status?.pool?.tokenDecimals, quoteSymbol: sym.quote })
  const mult = supply ? supply * (quoteUsd ?? 1) : 1
  const formatCap = supply ? (v) => (quoteUsd ? usdCap.format(v) : `${fmtAmount(v)} ${sym.quote}`) : fmtPrice
  const shown = useMemo(
    () => (mult === 1 ? candles : candles.map((c) => (c.empty ? c : { ...c, open: c.open * mult, high: c.high * mult, low: c.low * mult, close: c.close * mult }))),
    [candles, mult],
  )
  const real = shown.filter((c) => !c.empty)
  const lastClose = real.at(-1)?.close
  const firstOpen = real[0]?.open
  const change = firstOpen && Number.isFinite(lastClose) ? (lastClose / firstOpen - 1) * 100 : null
  const priceUsd = quoteUsd && Number.isFinite(Number(market?.mid)) ? Number(market.mid) * quoteUsd : null
  const ref = market?.ref !== null && typeof market?.ref === 'object' ? market.ref.value : market?.ref
  const fee = market?.fee?.totalPct
  const stats = [
    ['From average', signedPct(market?.d)],
    ['Trades past', Number.isFinite(threshold) ? `±${pct(threshold)}` : '—'],
    ['Average', <TinyPrice key="a" value={ref} />],
    ['Pool fee', Number.isFinite(fee) ? `${fee}%` : '—'],
  ]
  return (
    <Panel
      title={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>Market</span>
          <span className="inline-flex items-center gap-2 rounded-full bg-ink/[0.05] py-1 pl-1.5 pr-3 text-[13px] font-medium text-ink/70 ring-1 ring-ink/[0.06]">
            <span className="flex -space-x-1.5" aria-hidden>
              <span className="size-4 rounded-full bg-accent ring-2 ring-paper" />
              <span className="size-4 rounded-full bg-ink ring-2 ring-paper" />
            </span>
            {sym.token} / {sym.quote}
          </span>
          <span className="text-[13px] font-normal text-ink/45">
            {site.launchpad} · {site.chain}
          </span>
        </span>
      }
      aside={
        <span className="inline-flex items-center gap-2 text-[12.5px] tabular-nums text-ink/50">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 animate-ping-slow rounded-full bg-accent opacity-60" />
            <span className="relative size-1.5 rounded-full bg-accent" />
          </span>
          {market ? `Block ${market.blockNumber} · ${ago(market.at, now)}` : 'Waiting for the first tick'}
        </span>
      }
      className="lg:col-span-12"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <p className="text-[13px] font-medium text-ink/50">{supply ? 'Market cap' : 'Price'}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-[clamp(2.25rem,4vw,3.25rem)] font-semibold leading-none tracking-[-0.04em] tabular-nums">
              {Number.isFinite(lastClose) ? formatCap(lastClose) : '—'}
            </span>
            {Number.isFinite(change) && (
              <span
                className="rounded-full px-2.5 py-1 text-[13px] font-semibold tabular-nums"
                style={{ color: change >= 0 ? UP_DEEP : DOWN, background: change >= 0 ? `${UP}1f` : `${DOWN}1c` }}
              >
                {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(2)}%
                <span className="ml-1.5 font-medium opacity-70">{spanWords(shown.length * tf.ms)}</span>
              </span>
            )}
          </p>
          <p className="mt-2.5 text-[14px] tabular-nums text-ink/55">
            <span className="font-medium text-ink">
              <TinyPrice value={market?.mid} />
            </span>{' '}
            {sym.quote} per {sym.token}
            {priceUsd !== null && <span className="ml-2 text-ink/40">≈ ${priceUsd.toPrecision(3)}</span>}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          {stats.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[12.5px] text-ink/50">{k}</dt>
              <dd className="mt-1 text-[15px] font-semibold tabular-nums tracking-tight">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-ink/[0.07] pt-5">
        <Segmented label="Chart style" options={CHART_MODES} value={mode.id} onChange={setMode} />
        <Segmented label="Candle size" options={TIMEFRAMES} value={tf.id} onChange={setTf} />
      </div>

      <div className="relative mt-4 flex h-[clamp(24rem,58vh,36rem)] flex-col">
        {candles.length ? (
          <CandleChart candles={shown} intervalMs={tf.ms} sym={sym} format={formatCap} mode={mode.id} />
        ) : (
          <p className="grid h-full place-items-center text-[14px] text-ink/55">
            {swaps.status === 'error' ? 'Couldn’t load the pool’s trades.' : swaps.status === 'loading' ? 'Loading the pool’s trades…' : 'No trades in the pool yet.'}
          </p>
        )}
      </div>
      <p className="mt-4 text-[12.5px] leading-relaxed text-ink/50">
        {supply && (
          <>
            Market cap = price × {fmtAmount(supply)} {sym.token}
            {quoteUsd ? `, in dollars at ${sym.quote}’s price now (${usdPrice.format(quoteUsd)})` : ''}.{' '}
          </>
        )}
        Each {mode.id === 'line' ? 'point' : 'candle'} is {CANDLE_WORDS[tf.id]} of swaps in the pool
        {mode.id === 'line' ? '' : ': teal when it closed higher, rose when lower'}. Bars underneath: volume.{' '}
        <b className="font-semibold" style={{ color: UP_DEEP }}>
          B
        </b>{' '}
        and{' '}
        <b className="font-semibold" style={{ color: DOWN }}>
          S
        </b>
        : INTELIQ’s own buys and sells.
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
  const { status, market, intel, effective, pnl, feed } = useLive()
  const now = useNow(1000)
  const sym = useSymbols()
  // The portfolio's own mode, else the agent's; null (no mode shown) until one is known.
  const mode = pnl?.mode ?? status?.mode ?? null
  const threshold = feed.find((f) => f.kind === 'decision')?.data?.proposal?.t
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-12">
        <MarketPanel market={market} status={status} threshold={threshold} sym={sym} now={now} />
        {/* the two reads of the market, side by side under the chart: what it acts on, and Claude's view */}
        <div className="grid min-w-0 gap-6 lg:col-span-12 lg:grid-cols-2">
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
