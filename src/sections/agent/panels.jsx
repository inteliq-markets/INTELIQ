import { AnimatePresence, motion } from 'motion/react'
import { CAPITAL, EXPOSURE, LOSS_LIMIT, TARGET } from '../../sim/agentSim.js'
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

/** Regime → colour on the dark console. */
export const REGIME_COLOR = {
  normal: 'var(--color-accent)',
  trending: 'var(--color-paper)',
  volatile: 'var(--color-secondary-light)',
  illiquid: 'var(--color-secondary-light)',
  abnormal: 'var(--color-secondary-light)',
  unsafe: 'var(--color-secondary-light)',
}
const ALARM = new Set(['abnormal', 'unsafe'])

const OUTCOME = {
  Executed: 'bg-accent text-ink',
  Rejected: 'bg-secondary text-paper',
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
  const { history, fills, price, startPrice, tvl, symbol, cycle } = snapshot
  const step = W / (SLOTS - 1)
  const xAt = (c) => W - (cycle - c) * step

  const values = history.flatMap((h) => [h.price, h.fair * (1 + h.half / 100), h.fair * (1 - h.half / 100)])
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo) * 0.12 || hi * 0.01
  const yAt = (v) => H - ((v - (lo - pad)) / (hi - lo + pad * 2)) * H

  const line = history.map((h, i) => `${i ? 'L' : 'M'}${xAt(h.cycle).toFixed(1)},${yAt(h.price).toFixed(1)}`).join(' ')
  const upper = history.map((h) => `${xAt(h.cycle).toFixed(1)},${yAt(h.fair * (1 + h.half / 100)).toFixed(1)}`)
  const lower = history.map((h) => `${xAt(h.cycle).toFixed(1)},${yAt(h.fair * (1 - h.half / 100)).toFixed(1)}`).reverse()
  const band = `M${upper.join(' L')} L${lower.join(' L')} Z`
  const change = (price / startPrice - 1) * 100

  return (
    <Panel
      title="Market · simulated pool"
      aside={<span className="label tabular-nums text-paper/45">Cycle {cycle}</span>}
      className="lg:col-span-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <p className="font-mono text-[clamp(1.6rem,3.4vw,2.75rem)] leading-none tracking-tight">
          ${symbol}
          <span className="ml-4 text-paper/80 tabular-nums">${price.toFixed(6)}</span>
        </p>
        <dl className="flex gap-8 font-mono text-sm tabular-nums">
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
          aria-label={`Price of ${symbol} over the last ${history.length} cycles, with the agent's quote band and fills.`}
          className="absolute inset-0 size-full overflow-visible"
        >
          {[0.25, 0.5, 0.75].map((t) => (
            <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="var(--color-paper)" strokeOpacity="0.06" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={band} fill="var(--color-accent)" fillOpacity="0.1" />
          <path d={line} fill="none" stroke="var(--color-paper)" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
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
          <span className="h-2.5 w-5 rounded-sm bg-accent/25" /> Quote band (fair ± half-spread)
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

export function StatePanel({ snapshot }) {
  const { last } = snapshot
  const m = last.market
  const buys = ((1 + m.imbalance) / 2) * 100
  const signals = [
    { label: 'Depth', value: usd(m.tvl), weight: (m.tvl / 260_000) * 100, risky: m.tvl < 130_000 },
    { label: 'Volatility', value: pct(m.volatility), weight: (m.volatility / 3) * 100, risky: m.volatility > 1.4 },
    { label: 'Liquidity Δ', value: m.liquidityDrop > 0.005 ? `−${pct(m.liquidityDrop * 100, 0)}` : '0%', weight: m.liquidityDrop * 200, risky: m.liquidityDrop > 0.35 },
  ]

  return (
    <Panel title="Observe · classify" className="lg:col-span-4">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={last.regime}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: EASE }}
          style={{ color: REGIME_COLOR[last.regime] }}
          className="display flex items-center gap-3 text-[clamp(2.75rem,5vw,4rem)] capitalize"
        >
          {ALARM.has(last.regime) && <span aria-hidden className="size-3 shrink-0 animate-pulse rounded-full bg-secondary-light" />}
          {last.regime}
        </motion.p>
      </AnimatePresence>
      <p className="mt-3 min-h-[4.5em] text-[0.875rem] leading-relaxed text-paper/70">{last.note}</p>

      <ul className="mt-5 space-y-3.5 border-t border-paper/10 pt-5">
        {signals.map((s) => (
          <li key={s.label} className="flex items-center gap-3 font-mono text-[11px]">
            <span className="w-20 text-paper/60">{s.label}</span>
            <Bar weight={s.weight} tone={s.risky ? 'bg-secondary-light' : 'bg-paper'} />
            <span className="w-14 text-right tabular-nums">{s.value}</span>
          </li>
        ))}
        {/* flow: centre line is balanced, left is sellers, right is buyers */}
        <li className="flex items-center gap-3 font-mono text-[11px]">
          <span className="w-20 text-paper/60">Flow</span>
          <span className="relative h-1.5 flex-1 rounded-full bg-paper/10">
            <span className="absolute inset-y-[-3px] left-1/2 w-px bg-paper/40" />
            <motion.span
              className={`absolute inset-y-0 rounded-full ${Math.abs(m.imbalance) > 0.6 ? 'bg-secondary-light' : 'bg-paper'}`}
              initial={false}
              animate={{
                left: `${m.imbalance < 0 ? 50 + m.imbalance * 50 : 50}%`,
                width: `${Math.abs(m.imbalance) * 50}%`,
              }}
              transition={{ duration: 0.6, ease: EASE }}
            />
          </span>
          <span className="w-14 text-right tabular-nums">{pct(buys, 0)} buy</span>
        </li>
      </ul>

      {m.sandwich && (
        <p className="mt-5 rounded-2xl bg-secondary/40 px-4 py-3 text-[13px] leading-snug text-paper/90">
          Flag: sandwich-shaped trades in the last few cycles.
        </p>
      )}
    </Panel>
  )
}

/* -------------------------------- decision -------------------------------- */

export function DecisionPanel({ snapshot }) {
  const { last } = snapshot
  const chosen = last.choice

  return (
    <Panel title="Decide · guard" aside={<span className="label tabular-nums text-paper/45">Cycle {last.cycle}</span>} className="lg:col-span-5">
      <table className="w-full font-mono text-[12px] tabular-nums">
        <caption className="sr-only">Candidate actions this cycle</caption>
        <thead>
          <tr className="text-left text-paper/45">
            <th className="label pb-2 font-normal">Action</th>
            <th className="label pb-2 text-right font-normal">Edge</th>
            <th className="label pb-2 text-right font-normal">Cost</th>
            <th className="label pb-2 text-right font-normal">Score</th>
          </tr>
        </thead>
        <tbody>
          {last.candidates.map((c) => {
            const picked = c === chosen || (c.action === chosen.action && c.side === chosen.side && c.usd === chosen.usd)
            const blocked = c.score === -Infinity
            return (
              <tr key={c.action} className={`border-t border-paper/8 ${blocked ? 'text-paper/35' : ''} ${picked ? 'text-accent' : ''}`}>
                <td className="py-2">
                  <span className="flex items-center gap-2">
                    <span className={`size-1.5 rounded-full ${picked ? 'bg-accent' : 'bg-transparent'}`} />
                    {c.action}
                    {c.usd > 0 && <span className="text-paper/45">{usd(c.usd)}</span>}
                  </span>
                </td>
                <td className="py-2 text-right">{c.action === 'Wait' ? '—' : signedPct(c.edge)}</td>
                <td className="py-2 text-right">{c.action === 'Wait' ? '—' : pct(c.cost)}</td>
                <td className="py-2 text-right">{blocked ? 'blocked' : c.action === 'Wait' ? '0.00' : signedPct(c.score).replace('%', '')}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="mt-5 border-t border-paper/10 pt-5">
        <p className="label text-paper/45">Risk gate</p>
        {last.checks.length ? (
          <ol key={last.cycle} className="mt-3 space-y-2">
            {last.checks.map((check, i) => (
              <motion.li
                key={check.name}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: check.skipped ? 0.35 : 1, x: 0 }}
                transition={{ duration: 0.3, ease: EASE, delay: i * 0.09 }}
                className="flex items-start gap-3 text-[13px]"
              >
                <span
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                    check.skipped ? 'bg-paper/10' : check.pass ? 'bg-accent text-ink' : 'bg-secondary-light text-ink'
                  }`}
                >
                  {check.skipped ? null : check.pass ? <CheckIcon className="size-3" /> : <CloseIcon className="size-3" />}
                </span>
                <span className="min-w-0">
                  <span className="font-medium">{check.name}</span>
                  <span className="block text-[12px] leading-snug text-paper/55">{check.skipped ? 'Not reached' : check.detail}</span>
                </span>
              </motion.li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-[13px] leading-relaxed text-paper/55">
            Nothing to check — waiting never needs permission.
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

export function PositionPanel({ snapshot }) {
  const { position } = snapshot
  const share = position.share * 100
  const drawdown = Math.min(0, position.drawdown * 100)

  return (
    <Panel title="Position" className="lg:col-span-3">
      <p className="label text-paper/45">Inventory in tokens</p>
      <div className="relative mt-3 h-7 rounded-full bg-paper/8">
        {/* allowed band and target */}
        <span
          className="absolute inset-y-0 rounded-full bg-paper/10"
          style={{ left: `${EXPOSURE[0] * 100}%`, width: `${(EXPOSURE[1] - EXPOSURE[0]) * 100}%` }}
        />
        <span className="absolute inset-y-1 w-px bg-paper/40" style={{ left: `${TARGET * 100}%` }} />
        <motion.span
          className={`absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-ink ${
            share < EXPOSURE[0] * 100 || share > EXPOSURE[1] * 100 ? 'bg-secondary-light' : 'bg-accent'
          }`}
          initial={false}
          animate={{ left: `${clamp(share, 0, 100)}%` }}
          transition={{ duration: 0.6, ease: EASE }}
        />
      </div>
      <p className="mt-2 flex justify-between font-mono text-[10px] text-paper/45">
        <span>{EXPOSURE[0] * 100}%</span>
        <span className="text-paper">{pct(share, 0)}</span>
        <span>{EXPOSURE[1] * 100}%</span>
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-paper/10 pt-5 font-mono tabular-nums">
        <div>
          <dt className="label text-paper/45">Equity</dt>
          <dd className="mt-1 text-lg">{usd(position.equity)}</dd>
        </div>
        <div>
          <dt className="label text-paper/45">PnL</dt>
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

      <div className="mt-auto border-t border-paper/10 pt-5">
        <p className="label flex justify-between text-paper/45">
          <span>Drawdown</span>
          <span className="tabular-nums text-paper/70">
            {pct(drawdown, 1)} / {pct(LOSS_LIMIT * 100, 0)}
          </span>
        </p>
        <div className="mt-3 flex">
          <Bar weight={(drawdown / (LOSS_LIMIT * 100)) * 100} tone={drawdown < LOSS_LIMIT * 60 ? 'bg-secondary-light' : 'bg-paper'} />
        </div>
        <p className="mt-3 text-[12px] leading-snug text-paper/45">
          Started with {usd(CAPITAL)}, half in tokens. Hitting the loss limit pauses the agent for a human.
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
    <Panel title="Decision log" aside={<span className="label text-paper/45">Newest first</span>} className="lg:col-span-8">
      {/* data-lenis-prevent: the wheel scrolls this list, not the page */}
      <div data-lenis-prevent className="-mx-2 max-h-[22rem] overflow-y-auto overscroll-contain px-2 [scrollbar-width:thin]">
        <table className="w-full text-left text-[12px]">
          <caption className="sr-only">Every decision the agent made, newest first</caption>
          <thead className="sticky top-0 bg-ink">
            <tr className="text-paper/45">
              <th className="label w-14 pb-2 font-normal">#</th>
              <th className="label w-24 pb-2 font-normal">State</th>
              <th className="label w-28 pb-2 font-normal">Action</th>
              <th className="label w-28 pb-2 font-normal">Outcome</th>
              <th className="label hidden pb-2 font-normal md:table-cell">Why</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.log.map((row) => (
              <tr key={row.cycle} className="border-t border-paper/8 align-top">
                <td className="py-2.5 font-mono tabular-nums text-paper/45">{row.cycle}</td>
                <td className="py-2.5 font-mono capitalize" style={{ color: REGIME_COLOR[row.regime] }}>
                  {row.regime}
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
        {snapshot.log.length === 0 && <p className="py-8 text-center text-sm text-paper/45">Waiting for the first cycle…</p>}
      </div>
    </Panel>
  )
}

/* -------------------------------- learning -------------------------------- */

export function LearningPanel({ snapshot }) {
  const l = snapshot.learning
  const rows = [
    { k: 'Decisions logged', v: String(l.fills + l.rejected + l.waited) },
    { k: 'Executed', v: String(l.fills) },
    { k: 'Rejected by the gate', v: String(l.rejected) },
    { k: 'Waited / stood down', v: String(l.waited) },
    { k: 'Avg. execution cost', v: l.fills ? pct(l.avgCost) : '—' },
    {
      k: 'Markout after 5 cycles',
      v: l.markout === null ? '—' : signedPct(l.markout),
      tone: l.markout === null ? '' : l.markout >= 0 ? 'text-accent' : 'text-secondary-light',
    },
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
        Markout: how the price moved after each fill, from the agent’s side. Below zero means it was picked off
        — adverse selection.
      </p>
      <div className="mt-auto rounded-2xl bg-paper/[0.05] p-4 ring-1 ring-paper/10">
        <p className="label text-paper/45">Strategy</p>
        <p className="mt-2 font-mono text-sm">Baseline v1.0 · fixed</p>
        <p className="mt-2 text-[12px] leading-relaxed text-paper/60">
          This console records outcomes; it never rewrites itself. New strategies are trained offline, replayed
          against history and stress scenarios, and promoted only if they beat the baseline — with rollback.
        </p>
      </div>
    </Panel>
  )
}
