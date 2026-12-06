import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useMotionValueEvent, useScroll } from 'motion/react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { scrollToY } from '../lib/smoothScroll'
import { EASE, MaskLine } from '../components/Reveal'
import SectionBackground from '../components/SectionBackground'
import SectionLabel from '../components/SectionLabel'

/**
 * Pinned explainer. The section is four screens tall; its stage sticks to the
 * viewport while you scroll through it, and each quarter of the scroll moves
 * the network on the right into its next arrangement.
 */

const steps = [
  {
    n: '01',
    title: 'Observe',
    body: `Every minute it reads the pool — price, depth, volatility, the hour’s move, suspicious trades — and names the market: calm, trending, thin, volatile, manipulated or unknown. Claude reads it too, and the more careful read wins.`,
    focus: 'pool',
    color: 'var(--color-step-1)',
  },
  {
    n: '02',
    title: 'Decide',
    body: 'It trades around a moving average of the price: buy only when the price is far enough below it, sell only when it is far enough above. Riskier markets widen that band and shrink the trade; manipulated or unknown markets stop it.',
    focus: 'engine',
    color: 'var(--color-step-2)',
  },
  {
    n: '03',
    title: 'Guard',
    body: 'Every trade has to clear ten hard risk limits — size, price impact, volume share, gaps between trades, daily loss and drawdown. One fail and it does not trade.',
    focus: 'guard',
    color: 'var(--color-step-3)',
  },
  {
    n: '04',
    title: 'Learn',
    body: 'Every decision is logged, and every fill is scored by where the price went next. Each day it proposes better settings, tests them on days it has not seen and on paper, and a person approves before anything changes.',
    focus: 'learn',
    color: 'var(--color-step-4)', // the divider after this section (App.jsx) starts from this colour
  },
]

/* --------------------------------- network -------------------------------- */

// What each node is, and what its hover card says.
const NODES = {
  pool: {
    kind: 'wallet',
    label: 'Pool',
    title: 'The pool',
    info: `A token’s liquidity pool. Its price, reserves and every swap are public.`,
  },
  p1: { kind: 'long', label: 'Depth', title: 'Depth', info: 'How far a small probe trade would move the price. Too far, and the market counts as thin.' },
  p2: { kind: 'long', label: 'Move', title: 'Volatility and trend', info: 'How fast the price swings, and how far it has moved in the last hour.' },
  p3: {
    kind: 'short',
    label: 'Flag',
    title: 'Manipulation flag',
    info: 'A sandwich, a round trip, a sudden jump or a liquidity pull. It comes and goes — watch the engine react.',
  },
  engine: {
    kind: 'vault',
    label: 'Engine',
    title: 'The engine',
    info: 'Deterministic rules: the market state sets how far the price must move and how big the trade is. Claude can only make them more careful.',
  },
  m1: { kind: 'mirror', label: 'Size', title: 'Trade size', info: 'Sized to the pool’s depth, scaled down in riskier states, steered toward a 50/50 position.' },
  m2: { kind: 'mirror', label: 'Band', title: 'No-trade band', info: 'Its edge plus the round-trip fee, around the moving average. Inside it, it waits.' },
  m3: {
    kind: 'mirror-short',
    label: 'Stand down',
    title: 'Stand down',
    info: 'While a critical flag is up, or the market reads as manipulated or unknown, it does not trade at all.',
  },
  guard: {
    kind: 'token',
    label: 'Guard',
    title: 'Risk limits',
    info: 'Ten hard limits, checked in order before every trade. A daily loss pauses it; a drawdown stops it until a person resumes it.',
  },
  approve: { kind: 'follow', label: '✓ Trade', title: 'Trade', info: 'Past the band and within every limit: the trade goes out.' },
  reject: { kind: 'fade', label: '✕ Wait', title: 'Wait or block', info: 'Inside the band, or a limit said no. Waiting is a decision too.' },
  learn: {
    kind: 'you',
    label: 'Learn',
    title: 'Learn',
    info: 'Fills are scored after 5 and 30 minutes. New settings are replayed on unseen days and run on paper before a person approves them.',
  },
}

// Where every node sits in each step: [x %, y %, visible 0|1, scale].
// Hidden nodes wait at the spot they will emerge from.
const LAYOUT = [
  {
    pool: [50, 50, 1, 1.15],
    p1: [22, 22, 1, 1],
    p2: [78, 27, 1, 1],
    p3: [35, 84, 1, 1],
    engine: [78, 50, 0, 0.5],
    m1: [78, 50, 0, 0.5],
    m2: [78, 50, 0, 0.5],
    m3: [78, 50, 0, 0.5],
    guard: [78, 50, 0, 0.5],
    approve: [78, 50, 0, 0.5],
    reject: [78, 50, 0, 0.5],
    learn: [96, 50, 0, 0.5],
  },
  {
    pool: [27, 50, 1, 1],
    p1: [10, 18, 1, 1],
    p2: [41, 14, 1, 1],
    p3: [15, 84, 1, 1],
    engine: [73, 50, 1, 1],
    m1: [90, 18, 1, 1],
    m2: [59, 14, 1, 1],
    m3: [85, 84, 1, 1],
    guard: [73, 50, 0, 0.5],
    approve: [73, 50, 0, 0.5],
    reject: [73, 50, 0, 0.5],
    learn: [96, 50, 0, 0.5],
  },
  {
    pool: [12, 34, 1, 0.8],
    p1: [12, 34, 0, 0.5],
    p2: [12, 34, 0, 0.5],
    p3: [12, 34, 0, 0.5],
    engine: [42, 52, 1, 1],
    m1: [31, 20, 1, 0.75],
    m2: [54, 18, 1, 0.75],
    m3: [36, 86, 1, 0.75],
    guard: [78, 50, 1, 1.15],
    approve: [78, 50, 0, 0.5],
    reject: [78, 50, 0, 0.5],
    learn: [96, 50, 0, 0.5],
  },
  {
    pool: [7, 22, 1, 0.7],
    p1: [7, 22, 0, 0.5],
    p2: [7, 22, 0, 0.5],
    p3: [7, 22, 0, 0.5],
    engine: [24, 52, 1, 0.85],
    m1: [24, 52, 0, 0.5],
    m2: [24, 52, 0, 0.5],
    m3: [24, 52, 0, 0.5],
    guard: [48, 50, 1, 1],
    approve: [71, 20, 1, 1],
    reject: [71, 80, 1, 1],
    learn: [92, 50, 1, 1],
  },
]

// `steps`: when the link exists. `blink`: it drops out now and then (the flag
// clearing). `beat`: it alternates with its twin (execute or reject, never both).
const LINKS = [
  { id: 'pool-p1', a: 'pool', b: 'p1', steps: [0, 1] },
  { id: 'pool-p2', a: 'pool', b: 'p2', steps: [0, 1] },
  { id: 'pool-p3', a: 'pool', b: 'p3', steps: [0, 1], blink: true },
  { id: 'engine-m1', a: 'engine', b: 'm1', steps: [1, 2] },
  { id: 'engine-m2', a: 'engine', b: 'm2', steps: [1, 2] },
  { id: 'engine-m3', a: 'engine', b: 'm3', steps: [1, 2], blink: true },
  { id: 'p1-m1', a: 'p1', b: 'm1', steps: [1], flow: true },
  { id: 'p2-m2', a: 'p2', b: 'm2', steps: [1], flow: true },
  { id: 'p3-m3', a: 'p3', b: 'm3', steps: [1], flow: true, blink: true },
  { id: 'pool-engine', a: 'pool', b: 'engine', steps: [2, 3], flow: true },
  { id: 'engine-guard', a: 'engine', b: 'guard', steps: [2, 3], flow: true, strong: true },
  { id: 'guard-approve', a: 'guard', b: 'approve', steps: [3], flow: true },
  { id: 'guard-reject', a: 'guard', b: 'reject', steps: [3], flow: true },
  { id: 'approve-learn', a: 'approve', b: 'learn', steps: [3], flow: true, strong: true, beat: 0 },
  { id: 'reject-learn', a: 'reject', b: 'learn', steps: [3], flow: true, strong: true, beat: 1 },
]

const BLINKERS = new Set(['p3', 'm3'])
const MOVE = { duration: 0.95, ease: EASE }

// The flag clears one beat in four (steps 1–2 only).
const positionClosed = (step, tick) => step <= 1 && tick % 4 === 3

const SHAPES = {
  wallet:
    'grid size-24 place-items-center rounded-full border-[1.5px] border-ink bg-paper font-mono text-[11px] uppercase tracking-[0.14em]',
  long: 'grid size-12 place-items-center rounded-full bg-ink font-mono text-[10px] text-paper',
  short: 'grid size-12 place-items-center rounded-full bg-secondary font-mono text-[10px] text-paper',
  mirror: 'grid size-12 place-items-center rounded-full bg-ink font-mono text-[10px] text-accent',
  'mirror-short':
    'grid size-12 place-items-center rounded-full border-[1.5px] border-secondary-light bg-ink font-mono text-[10px] text-secondary-light',
  vault:
    'grid size-24 place-items-center rounded-[1.6rem] bg-ink font-mono text-[11px] uppercase tracking-[0.14em] text-accent',
  token:
    'grid size-28 place-items-center rounded-full border-[1.5px] border-ink bg-accent font-mono text-xs font-medium shadow-[inset_0_-9px_0_color-mix(in_srgb,var(--color-ink)_12%,transparent)]',
  follow: 'whitespace-nowrap rounded-full border border-ink bg-accent px-4 py-2.5 font-mono text-xs font-medium',
  fade: 'whitespace-nowrap rounded-full border border-ink/25 bg-paper px-4 py-2.5 font-mono text-xs font-medium text-secondary',
  you: 'grid size-16 place-items-center rounded-full border-[1.5px] border-dashed border-ink bg-paper font-mono text-[11px] uppercase tracking-[0.14em]',
}

function Node({ id, at, dim, focused, onSelect }) {
  const [x, y, visible, scale] = at
  const node = NODES[id]
  return (
    <motion.button
      type="button"
      initial={false}
      animate={{ left: `${x}%`, top: `${y}%`, opacity: visible ? (dim ? 0.22 : 1) : 0, scale }}
      transition={MOVE}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      aria-label={`${node.title}. ${node.info}`}
      onPointerEnter={() => onSelect(id)}
      onPointerLeave={() => onSelect(null)}
      onFocus={() => onSelect(id)}
      onBlur={() => onSelect(null)}
      onClick={() => onSelect(id)}
      style={{ pointerEvents: visible ? 'auto' : 'none' }}
      className="absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full"
    >
      {/* sized down as a whole on small screens */}
      <span className="relative block scale-[0.58] transition-transform duration-300 ease-expo hover:scale-[0.64] sm:scale-[0.78] sm:hover:scale-[0.86] lg:scale-100 lg:hover:scale-110">
        {focused && (
          <span className="absolute inset-0 animate-ping-slow rounded-full border border-ink/50" />
        )}
        <span className={`relative ${SHAPES[node.kind]}`}>{node.label}</span>
      </span>
    </motion.button>
  )
}

function Network({ step, wide }) {
  const ref = useRef(null)
  const inView = useInView(ref, { margin: '-10% 0px' })
  const [tick, setTick] = useState(0)
  const [selected, setSelected] = useState(null)

  // The network's heartbeat — only runs while it is on screen.
  useEffect(() => {
    if (!inView) return undefined
    const id = setInterval(() => setTick((t) => t + 1), 1500)
    return () => clearInterval(id)
  }, [inView])

  useEffect(() => setSelected(null), [step])

  const layout = LAYOUT[step]
  const closed = positionClosed(step, tick)

  const linkOn = (link) => {
    if (!link.steps.includes(step)) return false
    if (link.blink && closed) return false
    if (link.beat !== undefined) return tick % 2 === link.beat
    return true
  }

  const info = selected ? NODES[selected] : null
  const [sx, sy] = selected ? layout[selected] : [50, 50]

  return (
    <div
      ref={ref}
      className="relative h-full rounded-[2rem] bg-card text-ink shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)]"
      // tapping empty space dismisses the card on touch screens
      onPointerDown={(event) => event.target === event.currentTarget && setSelected(null)}
    >
      <div className="label pointer-events-none absolute inset-x-5 top-5 flex items-center justify-between md:inset-x-7 md:top-6">
        <span className="tabular-nums">
          {steps[step].n} — {steps[step].title}
        </span>
        <span className="opacity-50">{wide ? 'Hover a node' : 'Tap a node'}</span>
      </div>

      <div className="absolute inset-x-5 bottom-8 top-14 md:inset-x-10 md:bottom-12 md:top-20">
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          {LINKS.map((link) => {
            const [x1, y1] = layout[link.a]
            const [x2, y2] = layout[link.b]
            const on = linkOn(link)
            return (
              <motion.line
                key={link.id}
                initial={false}
                animate={{ x1, y1, x2, y2, opacity: on ? (link.flow ? 0.75 : 0.38) : 0 }}
                transition={{ ...MOVE, opacity: { duration: 0.35 } }}
                stroke="var(--color-ink)"
                strokeWidth={link.strong ? 2 : 1.25}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className={link.flow ? 'dash-flow' : undefined}
              />
            )
          })}
        </svg>

        {Object.keys(NODES).map((id) => (
          <Node
            key={id}
            id={id}
            at={layout[id]}
            dim={closed && BLINKERS.has(id)}
            focused={steps[step].focus === id}
            onSelect={setSelected}
          />
        ))}

        {/* hover card: floats beside the node on large screens */}
        <AnimatePresence>
          {info && wide && (
            <motion.div
              key={selected}
              role="tooltip"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.2 }}
              style={{
                left: `${sx}%`,
                top: `${sy}%`,
                // sit on whichever side of the node has room
                translate: `${sx > 58 ? 'calc(-100% - 4.5rem)' : '4.5rem'} ${sy > 70 ? '-100%' : sy < 30 ? '0%' : '-50%'}`,
              }}
              className="pointer-events-none absolute z-20 w-60 rounded-2xl bg-ink p-4 text-paper shadow-[0_24px_50px_-20px_color-mix(in_srgb,var(--color-ink)_60%,transparent)]"
            >
              <p className="label text-accent">{info.title}</p>
              <p className="mt-2.5 text-[13px] leading-relaxed text-paper/85">{info.info}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* on small screens the card docks to the bottom of the panel instead */}
      <AnimatePresence>
        {info && !wide && (
          <motion.div
            key={selected}
            role="tooltip"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none absolute inset-x-3 bottom-3 z-20 rounded-2xl bg-ink px-4 py-3 text-paper"
          >
            <p className="label text-accent">{info.title}</p>
            <p className="mt-1.5 text-[13px] leading-snug text-paper/85">{info.info}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* --------------------------------- section -------------------------------- */

export default function HowItWorks() {
  const ref = useRef(null)
  const wide = useMediaQuery('(min-width: 1024px)')
  const [step, setStep] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    setStep(Math.min(steps.length - 1, Math.max(0, Math.floor(v * steps.length))))
  })

  // Jump to the middle of a step's share of the pinned scroll.
  const goTo = (index) => {
    const section = ref.current
    const top = section.getBoundingClientRect().top + window.scrollY
    const travel = section.offsetHeight - window.innerHeight
    scrollToY(top + ((index + 0.5) / steps.length) * travel)
  }

  return (
    <section
      ref={ref}
      id="how"
      data-thread-cross="-160"
      data-thread-tone="dark"
      className="relative h-[400svh] text-paper"
    >
      {/* the background takes each step's colour in turn */}
      <SectionBackground
        className="transition-[background-color] duration-700 ease-out"
        style={{ backgroundColor: steps[step].color }}
        pattern="bars"
        tone="dark"
        glow="color-mix(in srgb, var(--color-accent) 12%, transparent)"
      />
      <div className="sticky top-0 flex h-svh flex-col justify-center px-5 pb-24 pt-16 md:px-10 lg:pt-10">
        <div className="mx-auto grid w-full max-w-[105rem] gap-x-12 gap-y-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-4">
            <SectionLabel index="03">How it works</SectionLabel>
            <h2 className="display mt-5 text-[clamp(2.5rem,9.5vw,3.5rem)] lg:mt-8 lg:text-[clamp(3rem,4.6vw,5.25rem)]">
              <MaskLine>One loop,</MaskLine>
              <MaskLine delay={0.08}>every trade.</MaskLine>
            </h2>

            {/* large screens: every step listed, the current one opens */}
            <ol className="mt-10 hidden lg:block">
              {steps.map((item, i) => {
                const current = i === step
                return (
                  <li key={item.n}>
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={current ? 'step' : undefined}
                      className="group flex w-full cursor-pointer gap-5 border-t border-paper/15 py-4 text-left"
                    >
                      <span
                        className={`display w-12 text-3xl transition-all duration-500 ${current ? 'text-accent' : 'opacity-25 group-hover:opacity-60'}`}
                      >
                        {item.n}
                      </span>
                      <span className="flex-1">
                        <span
                          className={`block text-xl font-semibold tracking-tight transition-opacity duration-500 ${current ? '' : 'opacity-35 group-hover:opacity-70'}`}
                        >
                          {item.title}
                        </span>
                        <motion.span
                          initial={false}
                          animate={{ height: current ? 'auto' : 0, opacity: current ? 1 : 0 }}
                          transition={{ duration: 0.55, ease: EASE }}
                          className="block overflow-hidden text-[0.9375rem] leading-relaxed text-paper/65"
                        >
                          <span className="block max-w-[38ch] pt-2">{item.body}</span>
                        </motion.span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="h-[36svh] min-h-56 lg:col-span-8 lg:h-[min(68svh,640px)]">
            <Network step={step} wide={wide} />
          </div>

          {/* small screens: only the current step, swapped as you scroll */}
          <div className="lg:hidden">
            <div className="flex gap-1.5" aria-hidden>
              {steps.map((item, i) => (
                <span key={item.n} className="h-0.5 flex-1 overflow-hidden rounded-full bg-paper/15">
                  <span
                    className={`block h-full origin-left bg-accent transition-transform duration-500 ease-expo ${i <= step ? '' : 'scale-x-0'}`}
                  />
                </span>
              ))}
            </div>
            <div className="relative mt-4 min-h-28">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="flex gap-4"
                >
                  <span className="display text-4xl">{steps[step].n}</span>
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight">{steps[step].title}</h3>
                    <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-paper/65">{steps[step].body}</p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
