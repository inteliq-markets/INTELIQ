import { useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react'
import { shortAddress } from '../config/site'
import { assess, money, pct, signedPct } from '../lib/execution'
import { STATES, stateLabel } from '../lib/agentRules'
import { pools, searchPools } from '../data/pools'
import { useLiveRules } from '../hooks/useLiveRules'
import { Link } from '../lib/router'
import { ArrowRight, CheckIcon, CloseIcon, SearchIcon } from '../components/Icons'
import Reveal, { EASE, MaskLine } from '../components/Reveal'
import SectionBackground from '../components/SectionBackground'
import SectionLabel from '../components/SectionLabel'

const TONE = {
  go: 'var(--color-accent)',
  adjust: 'var(--color-paper)',
  wait: 'color-mix(in srgb, var(--color-paper) 70%, transparent)',
  stop: 'var(--color-secondary-light)',
}

/* ---------------------------------- chart --------------------------------- */

const W = 640
const H = 280
const LO = 0.3
const HI = 2.6 // both axes, in units of the current reserves
const SAMPLES = 16

const sx = (x) => ((x - LO) / (HI - LO)) * W
const sy = (y) => H - ((y - LO) / (HI - LO)) * H
const toPath = (points) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ')

// x = token reserve, y = quote reserve, both 1 now; the curve is y = 1 / x.
const CURVE = toPath(
  Array.from({ length: 64 }, (_, i) => {
    const x = 1 / HI + (i / 63) * (HI - 1 / HI)
    return [x, 1 / x]
  }),
)

/** Where the trade lands on the curve (clamped to the chart) and the stretch it covers. */
function tradeGeometry(side, d) {
  const step = Math.min(d, HI - 1)
  const end = side === 'buy' ? 1 / (1 + step) : 1 + step
  const segment = Array.from({ length: SAMPLES }, (_, i) => {
    const x = 1 + ((end - 1) * i) / (SAMPLES - 1)
    return [x, 1 / x]
  })
  return { path: toPath(segment), end: [end, 1 / end] }
}

/* -------------------------------- controls -------------------------------- */

function Segmented({ label, options, value, onChange }) {
  const id = useId()
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3">
      <span className="label hidden opacity-55 sm:block">{label}</span>
      <div className="flex rounded-full bg-paper/8 p-1">
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className="relative cursor-pointer rounded-full px-4 py-2 text-sm font-medium tracking-tight"
            >
              {selected && (
                <motion.span
                  layoutId={id}
                  className="absolute inset-0 rounded-full bg-paper"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span className={`relative transition-colors duration-200 ${selected ? 'text-ink' : 'text-paper/65'}`}>
                {option.label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const SIZES = [
  { value: 250, label: '$250' },
  { value: 1000, label: '$1k' },
  { value: 5000, label: '$5k' },
]

/* ------------------------------- simulator -------------------------------- */

/** The pre-trade check for whichever pool is selected in the search panel. */
function Simulator({ pool }) {
  const [side, setSide] = useState('buy')
  const [size, setSize] = useState(1000)

  const { strategy, limits } = useLiveRules()
  const result = useMemo(() => assess(pool, side, size, strategy, limits), [pool, side, size, strategy, limits])
  const { path, end } = useMemo(() => tradeGeometry(side, result.d), [side, result.d])
  const color = TONE[result.tone]
  const transition = { duration: 0.8, ease: EASE }
  const sizeLabel = SIZES.find((s) => s.value === size)?.label

  const figures = [
    { k: 'From average', v: signedPct(pool.dPct) },
    { k: 'Trade line', v: result.t === null ? '—' : `±${pct(result.t)}` },
    { k: 'Most at once', v: result.max ? money(result.max) : '—' },
    { k: 'Price impact', v: `${Math.round(result.impact)} bps`, strong: true },
  ]

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-[2rem] bg-ink p-6 text-paper md:p-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="label opacity-55">Pool</p>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2 font-mono text-[clamp(1.5rem,4vw,3.5rem)] leading-none tracking-tight">
            <motion.span
              key={pool.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="inline-block"
            >
              ${pool.symbol}
            </motion.span>
            <span className="label rounded-full border border-paper/20 px-2.5 py-1 text-paper/70">{stateLabel(pool.state)}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="label opacity-55">Agent decision</p>
          <motion.p
            key={`${pool.id}-${side}-${size}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, color }}
            transition={{ duration: 0.45, ease: EASE }}
            className="mt-3 font-mono text-2xl md:text-3xl"
          >
            {result.verdict}
          </motion.p>
        </div>
      </div>

      {/* the chart takes whatever height is left, so this card matches the search card beside it */}
      <div className="relative mt-8 min-h-56 flex-1 md:min-h-64">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Illustrative pool curve for ${pool.symbol}: a ${sizeLabel} ${side} moves the price about ${Math.round(result.impact)} bps. Decision: ${result.verdict}.`}
          className="absolute inset-0 size-full overflow-visible"
        >
          {[0.25, 0.5, 0.75].map((t) => (
            <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="var(--color-paper)" strokeOpacity="0.07" vectorEffect="non-scaling-stroke" />
          ))}
          {/* the current price: where the reserves sit now */}
          <line x1={sx(1)} x2={sx(1)} y1="0" y2={H} stroke="var(--color-paper)" strokeOpacity="0.25" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
          <line x1="0" x2={W} y1={sy(1)} y2={sy(1)} stroke="var(--color-paper)" strokeOpacity="0.25" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
          <path
            d={CURVE}
            fill="none"
            stroke="var(--color-paper)"
            strokeOpacity="0.5"
            strokeWidth="1.5"
            strokeDasharray="5 5"
            vectorEffect="non-scaling-stroke"
          />
          <motion.path
            initial={false}
            animate={{ d: path, stroke: color }}
            transition={transition}
            fill="none"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {/* markers, positioned in % so they stay round at any width */}
        <span
          aria-hidden
          style={{ left: `${(sx(1) / W) * 100}%`, top: `${(sy(1) / H) * 100}%` }}
          className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper bg-ink"
        />
        <motion.span
          aria-hidden
          initial={false}
          animate={{ left: `${(sx(end[0]) / W) * 100}%`, top: `${(sy(end[1]) / H) * 100}%`, backgroundColor: color }}
          transition={transition}
          className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
        />
        <span className="label pointer-events-none absolute left-0 top-0 opacity-40">Quote reserve ↑</span>
        <span className="label pointer-events-none absolute bottom-0 right-0 opacity-40">Token reserve →</span>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-paper/12 pt-5 sm:grid-cols-4">
        {figures.map((c) => (
          <div key={c.k}>
            <dt className="label opacity-55">{c.k}</dt>
            <motion.dd
              key={`${c.k}-${pool.id}-${side}-${size}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, color: c.strong ? color : 'var(--color-paper)' }}
              transition={{ duration: 0.4, ease: EASE }}
              className="mt-1.5 font-mono text-lg tabular-nums"
            >
              {c.v}
            </motion.dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] text-paper/60">
        <span className="flex items-center gap-2">
          <span className="w-5 border-t border-dashed border-paper/60" /> Pool curve, x·y = k
        </span>
        <span className="flex items-center gap-2">
          <motion.span animate={{ backgroundColor: color }} className="h-0.5 w-5 rounded-full" /> This trade
        </span>
        <span className="ml-auto opacity-70">Example pools · the live agent’s rules</span>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-5 border-t border-paper/12 pt-6">
        <div className="flex flex-wrap items-center gap-4">
          <Segmented
            label="Side"
            value={side}
            onChange={setSide}
            options={[
              { value: 'buy', label: 'Buy' },
              { value: 'sell', label: 'Sell' },
            ]}
          />
          <Segmented label="Size" value={size} onChange={setSize} options={SIZES} />
        </div>
        <p className="max-w-[46ch] text-sm leading-relaxed text-paper/70" aria-live="polite">
          {result.reason}
        </p>
      </div>
    </div>
  )
}

/* ------------------------------- pool search ------------------------------ */

const normalise = (query) => query.trim().toLowerCase().replace(/^\$/, '')
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 0 })
const RISKY = new Set(Object.keys(STATES).filter((state) => STATES[state].alarm))

/** Renders `text` with the part that matches the query marked. */
function Highlight({ text, query }) {
  const q = normalise(query)
  const at = q ? text.toLowerCase().indexOf(q) : -1
  if (at < 0) return text
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[3px] bg-accent text-ink">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  )
}

function PoolRow({ pool, query, active, selected, id, onSelect, onHover }) {
  const q = normalise(query)
  const matchesAddress =
    q.length >= 2 && !pool.symbol.toLowerCase().includes(q) && pool.address.toLowerCase().includes(q)
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      onPointerMove={onHover}
      className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors duration-200 ${active ? 'bg-ink/[0.07]' : ''}`}
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-full font-mono text-xs uppercase transition-colors duration-300 ${selected ? 'bg-ink text-accent' : 'bg-ink/8'}`}
      >
        {selected ? <CheckIcon className="size-4" /> : pool.symbol[0]}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium tracking-tight">
          $<Highlight text={pool.symbol} query={query} />
        </span>
        <span className="block truncate font-mono text-[11px] text-mute">
          {matchesAddress ? <Highlight text={pool.address} query={query} /> : shortAddress(pool.address)}
        </span>
      </span>
      <span
        className={`shrink-0 font-mono text-[10px] ${RISKY.has(pool.state) ? 'text-secondary' : 'text-mute'} ${
          q && stateLabel(pool.state).toLowerCase().startsWith(q) ? 'rounded-[3px] bg-accent text-ink' : ''
        }`}
      >
        {stateLabel(pool.state)}
      </span>
    </li>
  )
}

/** Bar weights for the selected pool's card, 0–100. */
function signalsFor(pool) {
  // Liquidity on a log scale: $3k ≈ empty, $1M ≈ full.
  const depth = Math.max(4, Math.min(100, ((Math.log10(pool.tvl) - 3.5) / 2.5) * 100))
  return [
    { label: 'Depth', value: usd.format(pool.tvl), weight: depth, risky: depth < 35 },
    { label: 'Vol', value: String(pool.volatility), weight: pool.volatility, risky: pool.volatility > 60 },
    { label: 'Avg', value: signedPct(pool.dPct), weight: (Math.abs(pool.dPct) / 6) * 100, risky: Math.abs(pool.dPct) > 4 },
  ]
}

/**
 * Search the example pools (src/data/pools.js) by symbol, address or market state.
 * Arrow keys move through the results, Enter picks one, Esc clears.
 */
function PoolSearch({ selected, onSelect }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef(null)
  const listId = useId()
  const results = useMemo(() => searchPools(query), [query])

  // Scroll the results (never the page) so the highlighted row stays visible.
  const reveal = (index) => {
    const list = listRef.current
    const row = list?.children[index]
    if (!row) return
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight
    }
  }
  const move = (delta) => {
    const next = Math.min(results.length - 1, Math.max(0, active + delta))
    setActive(next)
    reveal(next)
  }
  const clear = () => {
    setQuery('')
    setActive(0)
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      move(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(-1)
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault()
      onSelect(results[active])
    } else if (event.key === 'Escape' && query) {
      event.preventDefault()
      clear()
    }
  }

  return (
    <div className="flex h-full flex-col rounded-[2rem] border border-ink/12 bg-paper p-5 md:p-6">
      <div className="flex items-center justify-between px-1">
        <p className="label">Find a pool</p>
        <p className="label tabular-nums opacity-50" aria-live="polite">
          {results.length} of {pools.length}
        </p>
      </div>

      <div className="relative mt-4">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-mute" />
        <input
          type="text"
          role="combobox"
          aria-label="Search pools by symbol, address or market state"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
            if (listRef.current) listRef.current.scrollTop = 0
          }}
          onKeyDown={onKeyDown}
          placeholder="Symbol, 0x address or state"
          autoComplete="off"
          spellCheck={false}
          className="h-12 w-full rounded-full border border-ink/15 bg-card pl-11 pr-11 text-[0.9375rem] outline-none transition-colors duration-200 placeholder:text-mute focus:border-ink"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={clear}
            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-colors hover:bg-ink/10"
          >
            <CloseIcon className="size-3.5" />
          </button>
        )}
      </div>

      {/* The list fills the space left in the card and scrolls inside it; it is
          taken out of flow so a long list can never make the card taller than
          the simulator card beside it.
          data-lenis-prevent: the wheel scrolls this list, not the page */}
      <div className="relative mt-3 min-h-[15rem] flex-1">
        {/* the bottom fades out to show there is more to scroll to */}
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Pools"
          data-lenis-prevent
          className="absolute inset-0 overflow-y-auto overscroll-contain pb-7 pr-1 [mask-image:linear-gradient(to_bottom,black_calc(100%-2.25rem),transparent)] [scrollbar-width:thin]"
        >
          {results.map((pool, i) => (
            <PoolRow
              key={pool.id}
              id={`${listId}-${pool.id}`}
              pool={pool}
              query={query}
              active={i === active}
              selected={pool.id === selected.id}
              onSelect={() => onSelect(pool)}
              onHover={() => setActive(i)}
            />
          ))}
          {results.length === 0 && (
            <li role="presentation" className="px-3 py-10 text-center text-sm leading-relaxed text-mute">
              No pool matches “{query.trim()}”.
              <br />
              <button type="button" onClick={clear} className="cursor-pointer font-medium text-ink underline underline-offset-4">
                Clear the search
              </button>
            </li>
          )}
        </ul>
      </div>

      {/* the selected pool */}
      <div className="mt-4 rounded-3xl bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="label opacity-55">Market state</span>
          <span className="truncate font-mono text-[11px]">{shortAddress(selected.address)}</span>
        </div>
        <ul className="mt-4 space-y-3">
          {signalsFor(selected).map((signal, i) => (
            <li key={`${selected.id}-${signal.label}`} className="flex items-center gap-3 font-mono text-[11px]">
              <span className="w-12">{signal.label}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/8">
                <motion.span
                  className={`block h-full rounded-full ${signal.risky ? 'bg-secondary' : 'bg-ink'}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${signal.weight}%` }}
                  transition={{ duration: 0.9, ease: EASE, delay: i * 0.08 }}
                />
              </span>
              <span className="w-12 text-right opacity-60">{signal.value}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] leading-snug text-ink/65">{selected.note}</p>
      </div>
    </div>
  )
}

/* --------------------------------- section -------------------------------- */

export default function Execution() {
  const ref = useRef(null)
  const [pool, setPool] = useState(pools[0])
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const ghostY = useTransform(scrollYProgress, [0, 1], [-260, 160])
  const ghostX = useTransform(scrollYProgress, [0, 1], ['6%', '-10%'])

  return (
    <section
      ref={ref}
      id="execution"
      data-thread-cross="70"
      className="relative overflow-clip px-5 pb-36 pt-36 md:px-10 md:pb-52 md:pt-48"
    >
      <SectionBackground className="bg-wash-alt" pattern="cross" />

      {/* slowest layer: the pool invariant, outlined, sliding out from behind the panels
          (the wrapper fades it out before the section ends) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_top,transparent_1.5rem,black_12rem)]"
      >
        <motion.span
          style={{ y: ghostY, x: ghostX }}
          className="display text-outline-ink absolute bottom-10 right-[3%] select-none text-[clamp(11rem,26vw,26rem)]"
        >
          x·y
        </motion.span>
      </div>

      <div className="relative mx-auto max-w-[105rem]">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <SectionLabel index="04">Execution</SectionLabel>
            <h2 className="display mt-8 text-[clamp(3.5rem,9vw,9.5rem)]">
              <MaskLine>Price it first.</MaskLine>
              <MaskLine delay={0.08}>Then decide.</MaskLine>
            </h2>
          </div>
          <Reveal className="max-w-[40ch]">
            <p className="text-[1.0625rem] leading-relaxed text-ink/65">
              The live agent buys only when the price is far enough below its moving average and sells
              only when it is far enough above — the line widens in riskier markets — and sizes every
              trade to the pool’s depth. Pick a pool, a side and a size to see what it would do.
            </p>
            <Link
              to="/agent"
              className="group mt-6 inline-flex items-center gap-2 rounded-full bg-ink py-3 pl-5 pr-4 text-[0.9375rem] font-medium tracking-tight text-paper transition-colors duration-300 hover:bg-accent hover:text-ink"
            >
              Watch the full agent run
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-5 lg:grid-cols-12">
          <Reveal className="lg:col-span-8">
            <Simulator pool={pool} />
          </Reveal>
          {/* on small screens the search comes first, since it drives the simulator */}
          <Reveal delay={0.1} className="order-first lg:order-none lg:col-span-4">
            <PoolSearch selected={pool} onSelect={setPool} />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
