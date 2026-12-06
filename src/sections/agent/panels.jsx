import { AnimatePresence, motion } from 'motion/react'
import { CAPITAL } from '../../sim/agentSim.js'
import { STATES, stateLabel } from '../../lib/agentRules.js'
import { CheckIcon, CloseIcon } from '../../components/Icons'
import { EASE } from '../../components/Reveal'

/* --------------------------------- format --------------------------------- */

const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 })
export const usd = (v) => (Math.abs(v) >= 1000 ? compact.format(v) : `$${v.toFixed(0)}`)
const signedUsd = (v) => `${v >= 0 ? '+' : '−'}${usd(Math.abs(v))}`
const pct = (v, digits = 2) => `${v.toFixed(digits)}%`
const signedPct = (v, digits = 2) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}%`
const tokens = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

/** Market state → colour on the dark console. */
export const STATE_COLOR = {
  calm: 'var(--color-accent)',
  trending_up: 'var(--color-paper)',
  trending_down: 'var(--color-paper)',
  thin: 'var(--color-secondary-light)',
  volatile: 'var(--color-secondary-light)',
  manipulated: 'var(--color-secondary-light)',
  unknown: 'color-mix(in srgb, var(--color-paper) 55%, transparent)',
}

const OUTCOME = {
  Filled: 'bg-accent text-ink',
  Blocked: 'bg-secondary text-paper',
  Waited: 'bg-paper/10 text-paper/75',
  'Stood down': 'bg-secondary text-paper',
  Paused: 'bg-paper text-ink',
}

/* ---------------------------------- frame --------------------------------- */

export function Panel({ title, aside, className = '', children }) {
  return (
    <section className={`flex min-w-0 flex-col rounded-[1.75rem] bg-paper/[0.035] p-5 ring-1 ring-paper/10 md:p-6 ${className}`}>
      <header className="flex items-center justify-between gap-3">
        <h3 className="label text-paper/55">{title}</h3>
        {aside}
      </header>
      <div className="mt-5 flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  )
}

function Bar({ weight, tone = 'bg-paper' }) {
  return (
    <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-paper/10">
      <motion.span
        className={`absolute inset-y-0 left-0 rounded-full ${tone}`}
        initial={false}
        animate={{ width: `${clamp(weight, 0, 100)}%` }}
        transition={{ duration: 0.6, ease: EASE }}
      />
    </span>
  )
}

export function OutcomeChip({ outcome }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${OUTCOME[outcome]}`}>
      {outcome}
    </span>
  )
}

/* --------------------------------- market --------------------------------- */

const W = 640
const H = 240
const SLOTS = 90 // must match the simulation's HISTORY

export function MarketPanel({ snapshot }) {
  const { history, fills, price, startPrice, tvl, symbol, cycle, last } = snapshot
  const step = W / (SLOTS - 1)
  const xAt = (c) => W - (cycle - c) * step

  // While it stands down there is no trade line: carry the last one so the band stays continuous.
  let carried = 0
  const lines = history.map((h) => (carried = h.line ?? carried))
  const values = history.flatMap((h, i) => [h.price, h.ref * (1 + lines[i] / 100), h.ref * (1 - lines[i] / 100)])
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo) * 0.1 || hi * 0.01
  const yAt = (v) => H - ((v - (lo - pad)) / (hi - lo + pad * 2)) * H

  const path = (pick) => history.map((h, i) => `${i ? 'L' : 'M'}${xAt(h.cycle).toFixed(1)},${yAt(pick(h, i)).toFixed(1)}`).join(' ')
  const upper = history.map((h, i) => `${xAt(h.cycle).toFixed(1)},${yAt(h.ref * (1 + lines[i] / 100)).toFixed(1)}`)
  const lower = history.map((h, i) => `${xAt(h.cycle).toFixed(1)},${yAt(h.ref * (1 - lines[i] / 100)).toFixed(1)}`).reverse()
  const band = `M${upper.join(' L')} L${lower.join(' L')} Z`
  const change = (price / startPrice - 1) * 100

  return (
    <Panel title="Market · simulated pool" aside={<span className="label tabular-nums text-paper/45">Minute {cycle}</span>} className="lg:col-span-8">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <p className="font-mono text-[clamp(1.6rem,3.4vw,2.75rem)] leading-none tracking-tight">
          ${symbol}
          <span className="ml-4 text-paper/80 tabular-nums">${price.toFixed(6)}</span>
        </p>
        <dl className="flex flex-wrap gap-x-8 gap-y-3 font-mono text-sm tabular-nums">
          <div>
            <dt className="label text-paper/45">From average</dt>
            <dd className="mt-1">{signedPct(last.d)}</dd>
          </div>
          <div>
            <dt className="label text-paper/45">Trade line</dt>
            <dd className="mt-1">{last.t === null ? '—' : `±${pct(last.t)}`}</dd>
          </div>
          <div>
            <dt className="label text-paper/45">Since start</dt>
            <dd className={`mt-1 ${change >= 0 ? 'text-accent' : 'text-secondary-light'}`}>{signedPct(change)}</dd>
          </div>
          <div>
            <dt className="label text-paper/45">Liquidity</dt>
            <dd className="mt-1">{usd(tvl)}</dd>
          </div>
        </dl>
      </div>

      <div className="relative mt-6 min-h-56 flex-1 md:min-h-64">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Price of ${symbol} over the last ${history.length} minutes, its moving average, the no-trade band around it and the agent's fills.`}
          className="absolute inset-0 size-full overflow-visible"
        >
          {[0.25, 0.5, 0.75].map((t) => (
            <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="var(--color-paper)" strokeOpacity="0.06" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={band} fill="var(--color-accent)" fillOpacity="0.1" />
          <path d={path((h) => h.ref)} fill="none" stroke="var(--color-paper)" strokeOpacity="0.45" strokeWidth="1.25" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
          <path d={path((h) => h.price)} fill="none" stroke="var(--color-paper)" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* markers in % so they stay round however the chart stretches */}
        {fills.map((fill) => (
          <span
            key={`${fill.cycle}-${fill.side}`}
            aria-hidden
            style={{ left: `${(xAt(fill.cycle) / W) * 100}%`, top: `${(yAt(fill.price) / H) * 100}%` }}
            className={`pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-ink ${
              fill.side === 'buy' ? 'bg-accent' : 'bg-secondary-light'
            }`}
          />
        ))}
        <span
          aria-hidden
          style={{ left: '100%', top: `${(yAt(price) / H) * 100}%` }}
          className="pointer-events-none absolute grid size-3 -translate-x-1/2 -translate-y-1/2 place-items-center"
        >
          <span className="absolute size-3 animate-ping-slow rounded-full bg-paper/60" />
          <span className="size-2 rounded-full bg-paper" />
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] text-paper/60">
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full bg-paper" /> Price
        </span>
        <span className="flex items-center gap-2">
          <span className="w-5 border-t border-dashed border-paper/60" /> Moving average
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-sm bg-accent/25" /> No-trade band (average ± trade line)
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-accent" /> Agent buy
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-secondary-light" /> Agent sell
        </span>
      </div>
    </Panel>
  )
}

/* ------------------------------ market state ------------------------------ */

function Signal({ label, value, weight, risky }) {
  return (
    <li className="flex items-center gap-3 font-mono text-[11px]">
      <span className="w-20 text-paper/60">{label}</span>
      <Bar weight={weight} tone={risky ? 'bg-secondary-light' : 'bg-paper'} />
      <span className="w-16 text-right tabular-nums">{value}</span>
    </li>
  )
}

export function StatePanel({ snapshot }) {
  const { last, rules, flags, cycle } = snapshot
  const m = last.market
  const s = rules.strategy
  const buys = ((1 + m.imbalance) / 2) * 100
  const claude = last.claude
  const ago = claude ? cycle - claude.cycle : null

  return (
    <Panel title="Observe · classify" className="lg:col-span-4">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={last.state}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: EASE }}
          style={{ color: STATE_COLOR[last.state] }}
          className="display flex items-center gap-3 text-[clamp(2.5rem,4.5vw,3.75rem)]"
        >
          {STATES[last.state]?.alarm && <span aria-hidden className="size-3 shrink-0 animate-pulse rounded-full bg-secondary-light" />}
          {stateLabel(last.state)}
        </motion.p>
      </AnimatePresence>
      <p className="mt-3 text-[0.875rem] leading-relaxed text-paper/70">{STATES[last.state]?.note}</p>

      {/* the two reads; the more careful one wins */}
      <dl className="mt-4 space-y-2 rounded-2xl bg-paper/[0.05] p-4 text-[12px] ring-1 ring-paper/10">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-paper/55">Rules</dt>
          <dd className={last.source === 'rules' ? 'font-medium' : 'text-paper/60'}>{stateLabel(last.rules.state)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-paper/55">Claude’s read{ago !== null ? ` · ${ago} min ago` : ''}</dt>
          <dd className={last.source === 'claude' ? 'font-medium' : 'text-paper/60'}>{claude ? stateLabel(claude.state) : '—'}</dd>
        </div>
        {claude && <p className="border-t border-paper/10 pt-2 leading-snug text-paper/55">{claude.reasons[0]}</p>}
        <p className="leading-snug text-paper/40">The more careful read wins. Claude can tighten the rules, never loosen them.</p>
      </dl>

      <ul className="mt-5 space-y-3.5 border-t border-paper/10 pt-5">
        <Signal
          label="Volatility"
          value={`${(m.volatility * 100).toFixed(2)}%/m`}
          weight={(m.volatility / (s.volHigh * 1.25)) * 100}
          risky={m.volatility >= s.volHigh}
        />
        <Signal label="1 h move" value={signedPct(m.changePct, 1)} weight={(Math.abs(m.changePct) / (s.trendPct * 1.25)) * 100} risky={Math.abs(m.changePct) >= s.trendPct} />
        <Signal label="Depth" value={`${Math.round(m.impactBps)} bps`} weight={(m.impactBps / (s.thinImpactBps * 1.25)) * 100} risky={m.impactBps >= s.thinImpactBps} />
        {/* flow: centre line is balanced, left is sellers, right is buyers */}
        <li className="flex items-center gap-3 font-mono text-[11px]">
          <span className="w-20 text-paper/60">Flow</span>
          <span className="relative h-1.5 flex-1 rounded-full bg-paper/10">
            <span className="absolute inset-y-[-3px] left-1/2 w-px bg-paper/40" />
            <motion.span
              className={`absolute inset-y-0 rounded-full ${Math.abs(m.imbalance) > 0.6 ? 'bg-secondary-light' : 'bg-paper'}`}
              initial={false}
              animate={{ left: `${m.imbalance < 0 ? 50 + m.imbalance * 50 : 50}%`, width: `${Math.abs(m.imbalance) * 50}%` }}
              transition={{ duration: 0.6, ease: EASE }}
            />
          </span>
          <span className="w-16 text-right tabular-nums">{pct(buys, 0)} buy</span>
        </li>
      </ul>
      <p className="mt-3 font-mono text-[10px] leading-snug text-paper/40">
        Lines: volatile {(s.volHigh * 100).toFixed(1)}%/m · trending ±{s.trendPct}% · thin {s.thinImpactBps} bps
      </p>

      {flags.length > 0 && (
        <ul className="mt-4 space-y-2">
          {flags.map((f) => (
            <li key={f.type} className={`rounded-2xl px-4 py-2.5 text-[12px] leading-snug ${f.severity === 'critical' ? 'bg-secondary/45 text-paper' : 'bg-paper/[0.07] text-paper/80'}`}>
              <span className="font-medium">{f.severity === 'critical' ? 'Critical flag' : 'Flag'}</span> · {f.label} · {f.left} min left
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/* -------------------------------- decision -------------------------------- */

export function DecisionPanel({ snapshot }) {
  const { last } = snapshot
  const settings = last.settings
  const figures = [
    { k: 'From average', v: signedPct(last.d) },
    { k: 'Trade line', v: last.t === null ? '—' : `±${pct(last.t)}` },
    { k: 'Move needed', v: settings ? `${settings.thresholdMult}×` : '—' },
    { k: 'Size', v: settings ? `${Math.round(settings.sizeMult * 100)}%` : '—' },
  ]

  return (
    <Panel title="Decide · guard" aside={<span className="label tabular-nums text-paper/45">Minute {last.cycle}</span>} className="lg:col-span-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 font-mono tabular-nums sm:grid-cols-4">
        {figures.map((f) => (
          <div key={f.k}>
            <dt className="label text-paper/45">{f.k}</dt>
            <dd className="mt-1 text-[15px]">{f.v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[12px] leading-snug text-paper/50">
        It buys only below the band and sells only above it. The line is its edge plus the round-trip fee, times the
        state’s “move needed”.
        {settings && settings.allowBuys === false && ' Buying is off in this state.'}
        {settings && settings.allowSells === false && ' Selling is off in this state.'}
      </p>

      <div className="mt-5 border-t border-paper/10 pt-5">
        <p className="label text-paper/45">
          Risk gate{last.proposal ? ` · ${last.proposal.side} ${usd(last.proposal.usd)}, moves the price ${Math.round(last.proposal.impactBps)} bps` : ''}
        </p>
        {last.checks.length ? (
          <ol key={last.cycle} className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {last.checks.map((check, i) => (
              <motion.li
                key={check.name}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: check.skipped ? 0.35 : 1, x: 0 }}
                transition={{ duration: 0.3, ease: EASE, delay: i * 0.05 }}
                title={check.skipped ? 'Not reached' : check.detail}
                className="flex items-center gap-2.5 text-[12px]"
              >
                <span
                  className={`grid size-4 shrink-0 place-items-center rounded-full ${
                    check.skipped ? 'bg-paper/10' : check.pass ? 'bg-accent text-ink' : 'bg-secondary-light text-ink'
                  }`}
                >
                  {check.skipped ? null : check.pass ? <CheckIcon className="size-2.5" /> : <CloseIcon className="size-2.5" />}
                </span>
                <span className="truncate">{check.name}</span>
              </motion.li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-[13px] leading-relaxed text-paper/55">
            {last.outcome === 'Waited' ? 'Nothing to check: waiting never needs permission.' : 'Nothing to check: it isn’t trading right now.'}
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-paper/10 pt-5">
        <OutcomeChip outcome={last.outcome} />
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-paper/75">{last.reason}</p>
      </div>
    </Panel>
  )
}

/* -------------------------------- position -------------------------------- */

function LossBar({ label, value, limit }) {
  const loss = Math.min(0, value * 100)
  return (
    <div>
      <p className="label flex justify-between text-paper/45">
        <span>{label}</span>
        <span className="tabular-nums text-paper/70">
          {pct(loss, 1)} / −{limit}%
        </span>
      </p>
      <div className="mt-2 flex">
        <Bar weight={(-loss / limit) * 100} tone={-loss > limit * 0.6 ? 'bg-secondary-light' : 'bg-paper'} />
      </div>
    </div>
  )
}

export function PositionPanel({ snapshot }) {
  const { position, rules } = snapshot
  const share = position.share * 100
  const target = position.target * 100

  return (
    <Panel title="Position" className="lg:col-span-3">
      <p className="label text-paper/45">Capital in tokens</p>
      <div className="relative mt-3 h-7 rounded-full bg-paper/8">
        <span className="absolute inset-y-1 w-px bg-paper/40" style={{ left: `${target}%` }} />
        <motion.span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-ink"
          initial={false}
          animate={{ left: `${clamp(share, 0, 100)}%` }}
          transition={{ duration: 0.6, ease: EASE }}
        />
      </div>
      <p className="mt-2 flex justify-between font-mono text-[10px] text-paper/45">
        <span>0%</span>
        <span className="text-paper">
          {pct(share, 0)} · aims for {pct(target, 0)}
        </span>
        <span>100%</span>
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-paper/10 pt-5 font-mono tabular-nums">
        <div>
          <dt className="label text-paper/45">Equity</dt>
          <dd className="mt-1 text-lg">{usd(position.equity)}</dd>
        </div>
        <div>
          <dt className="label text-paper/45">P&amp;L</dt>
          <dd className={`mt-1 text-lg ${position.pnl >= 0 ? 'text-accent' : 'text-secondary-light'}`}>{signedUsd(position.pnl)}</dd>
        </div>
        <div>
          <dt className="label text-paper/45">Tokens</dt>
          <dd className="mt-1 text-[13px]">{tokens.format(position.tokens)}</dd>
        </div>
        <div>
          <dt className="label text-paper/45">Cash</dt>
          <dd className="mt-1 text-[13px]">{usd(position.cash)}</dd>
        </div>
      </dl>

      <div className="mt-auto space-y-4 border-t border-paper/10 pt-5">
        <LossBar label="Today" value={position.today} limit={rules.limits.maxDailyLossPct} />
        <LossBar label="From peak" value={position.fromPeak} limit={rules.limits.maxDrawdownPct} />
        <p className="text-[12px] leading-snug text-paper/45">
          Started with {usd(CAPITAL)}, half in tokens. A {rules.limits.maxDailyLossPct}% loss in a day pauses it until the
          day ends; {rules.limits.maxDrawdownPct}% from its peak stops it until a person resumes it.
        </p>
      </div>
    </Panel>
  )
}

/* ---------------------------------- tape ---------------------------------- */

function TapeRow({ entry }) {
  const lp = entry.side === 'lp-in' || entry.side === 'lp-out'
  const label = {
    buy: '▲ Buy',
    sell: '▼ Sell',
    'lp-in': '+ Liquidity',
    'lp-out': '− Liquidity',
  }[entry.side]
  return (
    <li
      className={`flex animate-row-in items-center gap-3 rounded-xl px-3 py-2 font-mono text-[11px] ${
        entry.own ? 'bg-accent text-ink' : entry.flag ? 'bg-secondary/35' : ''
      }`}
    >
      <span className={`w-[5.5rem] shrink-0 ${entry.own ? '' : entry.side === 'buy' ? 'text-paper' : lp ? 'text-paper/60' : 'text-secondary-light'}`}>
        {label}
      </span>
      <span className="w-14 shrink-0 text-right tabular-nums">{usd(entry.usd)}</span>
      <span className={`min-w-0 flex-1 truncate ${entry.own ? 'font-medium' : 'text-paper/50'}`}>
        {entry.who}
        {entry.flag && <span className="ml-2 text-paper/85">· {entry.flag}</span>}
      </span>
    </li>
  )
}

export function TapePanel({ snapshot }) {
  return (
    <Panel title="Tape · everyone trading" className="lg:col-span-4">
      <ul className="-mx-3 space-y-0.5 overflow-hidden [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">
        {/* rows are keyed by id, so only new ones play the entrance */}
        {snapshot.tape.slice(0, 11).map((entry) => (
          <TapeRow key={entry.id} entry={entry} />
        ))}
      </ul>
      <p className="mt-auto pt-3 text-[12px] leading-snug text-paper/45">
        INTELIQ’s own fills are highlighted. It is one participant among many — never both sides of a trade.
      </p>
    </Panel>
  )
}

/* ----------------------------------- log ---------------------------------- */

export function LogPanel({ snapshot }) {
  return (
    <Panel title="Every move" aside={<span className="label text-paper/45">Newest first</span>} className="lg:col-span-8">
      {/* data-lenis-prevent: the wheel scrolls this list, not the page */}
      <div data-lenis-prevent className="-mx-2 max-h-[22rem] overflow-y-auto overscroll-contain px-2 [scrollbar-width:thin]">
        <table className="w-full text-left text-[12px]">
          <caption className="sr-only">Every decision the agent made, newest first</caption>
          <thead className="sticky top-0 bg-ink">
            <tr className="text-paper/45">
              <th className="label w-14 pb-2 font-normal">Min</th>
              <th className="label w-28 pb-2 font-normal">State</th>
              <th className="label w-24 pb-2 font-normal">Trade</th>
              <th className="label w-28 pb-2 font-normal">Outcome</th>
              <th className="label hidden pb-2 font-normal md:table-cell">Why</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.log.map((row) => (
              <tr key={row.cycle} className="border-t border-paper/8 align-top">
                <td className="py-2.5 font-mono tabular-nums text-paper/45">{row.cycle}</td>
                <td className="py-2.5 font-mono" style={{ color: STATE_COLOR[row.state] }}>
                  {stateLabel(row.state)}
                </td>
                <td className="py-2.5 font-mono">{row.action}</td>
                <td className="py-2.5">
                  <OutcomeChip outcome={row.outcome} />
                </td>
                <td className="hidden py-2.5 leading-snug text-paper/65 md:table-cell">{row.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {snapshot.log.length === 0 && <p className="py-8 text-center text-sm text-paper/45">Waiting for the first minute…</p>}
      </div>
    </Panel>
  )
}

/* -------------------------------- learning -------------------------------- */

const markout = (v) => (v === null ? { v: '—', tone: '' } : { v: signedPct(v), tone: v >= 0 ? 'text-accent' : 'text-secondary-light' })

export function LearningPanel({ snapshot }) {
  const l = snapshot.learning
  const { version, live } = snapshot.rules
  const rows = [
    { k: 'Decisions logged', v: String(l.decisions) },
    { k: 'Filled', v: String(l.filled) },
    { k: 'Blocked by a risk check', v: String(l.blocked) },
    { k: 'Waited / stood down', v: `${l.waited} / ${l.stoodDown}` },
    { k: 'Claude’s reads · made it more careful', v: `${l.claudeReads} · ${l.claudeCareful}` },
    { k: 'Price 5 min after its fills', ...markout(l.m5) },
    { k: 'Price 30 min after its fills', ...markout(l.m30) },
  ]

  return (
    <Panel title="Learn" className="lg:col-span-4">
      <dl className="space-y-2.5">
        {rows.map((row) => (
          <div key={row.k} className="flex items-baseline justify-between gap-4 border-b border-paper/8 pb-2.5 text-[13px]">
            <dt className="text-paper/65">{row.k}</dt>
            <dd className={`font-mono tabular-nums ${row.tone ?? ''}`}>{row.v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[12px] leading-snug text-paper/50">
        After each fill, how the price moved from the agent’s side. Below zero means it was picked off.
      </p>
      <div className="mt-auto rounded-2xl bg-paper/[0.05] p-4 ring-1 ring-paper/10">
        <p className="label text-paper/45">Strategy</p>
        <p className="mt-2 font-mono text-sm">
          {version ?? 'v1.0'} · {live ? 'the live agent’s current settings' : 'the live agent’s starting settings'}
        </p>
        <p className="mt-2 text-[12px] leading-relaxed text-paper/60">
          The live agent runs a learning cycle every day: Claude diagnoses its results, a search proposes better
          settings, and each one is replayed on days it hasn’t seen. A winner trades on paper beside the active
          strategy, needs the operator’s approval, and is rolled back if it does worse. This console only records.
        </p>
      </div>
    </Panel>
  )
}
