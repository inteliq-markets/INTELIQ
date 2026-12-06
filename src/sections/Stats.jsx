import { useEffect, useLayoutEffect, useRef } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useTransform,
} from 'motion/react'
import { isMockStats, useStats } from '../api/stats'
import { site } from '../config/site'
import { RetryIcon } from '../components/Icons'
import Parallax from '../components/Parallax'
import { EASE } from '../components/Reveal'
import SectionBackground from '../components/SectionBackground'
import SectionLabel from '../components/SectionLabel'

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
})
const clock = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

const PANEL_RADIUS = 36 // px, corner radius of the accent panel before it spreads

const formatVolume = (v) => usd.format(v)

/** Counts from the previously shown value to the new one. */
function CountUp({ value, format }) {
  const ref = useRef(null)
  const shown = useRef(0)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })

  useEffect(() => {
    if (!inView) return undefined
    const controls = animate(shown.current, value, {
      duration: 1.8,
      ease: EASE,
      onUpdate: (v) => {
        shown.current = v
        if (ref.current) ref.current.textContent = format(v)
      },
    })
    return () => controls.stop()
  }, [inView, value, format])

  return (
    <span className="tabular-nums">
      <span className="sr-only">{format(value)}</span>
      <span ref={ref} aria-hidden>
        {format(0)}
      </span>
    </span>
  )
}

function Figure({ label, loading, speed, className = '', children }) {
  return (
    <div
      className={`relative grid gap-x-12 gap-y-6 px-6 py-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-12 md:py-16 ${className}`}
    >
      {/* the label sits on the right, opposite the figure (above it on phones) */}
      <h3 className="display text-[clamp(2.25rem,5vw,5rem)] leading-[0.95] md:order-2 md:w-min md:text-right">{label}</h3>
      <div className="min-w-0">
        <Parallax speed={speed} className="display text-[clamp(4.5rem,12vw,13rem)]">
          {loading ? (
            <span aria-hidden className="skeleton block h-[0.84em] w-[70%] rounded-2xl" />
          ) : (
            children
          )}
        </Parallax>
      </div>
    </div>
  )
}

function RetryButton({ onRetry, compact = false }) {
  return (
    <button
      type="button"
      onClick={onRetry}
      className={`group inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-ink font-medium tracking-tight text-paper transition-transform duration-300 ease-expo hover:scale-[1.03] active:scale-95 ${
        compact ? 'h-9 px-4 text-[13px]' : 'h-12 px-6 text-[0.9375rem]'
      }`}
    >
      <RetryIcon className="size-4 transition-transform duration-700 ease-expo group-hover:rotate-[360deg]" />
      Retry
    </button>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="flex flex-col items-start gap-6 px-6 py-14 md:px-12 md:py-24"
    >
      <p className="display text-[clamp(3rem,8vw,7rem)]">No signal.</p>
      <p className="max-w-[44ch] text-[0.9375rem] leading-relaxed text-ink/70">
        We couldn’t load the volume figures. {message} Nothing is wrong on your side — try
        again.
      </p>
      <RetryButton onRetry={onRetry} />
    </motion.div>
  )
}

/**
 * The volume INTELIQ has generated, across every token it runs for: the last
 * 24 hours and the total. Both come from src/api/stats.js (GET /stats).
 */
export default function Stats() {
  const { status, data, error, retry } = useStats()
  const sectionRef = useRef(null)
  const panelRef = useRef(null)

  // The takeover: the section starts as wash with the accent sitting in a
  // rounded panel. As you scroll, the accent spreads out from the panel until
  // it has covered the wash and the whole section is accent.
  // `gap` is the wash margin around the panel, measured so the accent layer
  // (which spans the section) can start out clipped to exactly the panel.
  const gap = useMotionValue({ t: 96, r: 12, b: 128, l: 12 })
  useLayoutEffect(() => {
    const section = sectionRef.current
    const panel = panelRef.current
    if (!section || !panel) return undefined
    const update = () =>
      gap.set({
        t: panel.offsetTop,
        l: panel.offsetLeft,
        r: section.clientWidth - panel.offsetLeft - panel.offsetWidth,
        b: section.clientHeight - panel.offsetTop - panel.offsetHeight,
      })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(section)
    observer.observe(panel)
    return () => observer.disconnect()
  }, [gap])

  // Starts once the panel is well into view and is done as the section
  // reaches the top — or, on screens taller than the section, before its
  // bottom edge shows, so the next section always meets solid accent.
  const { scrollY } = useScroll()
  const clipPath = useTransform(() => {
    scrollY.get() // re-run on every scroll
    const g = gap.get()
    const section = sectionRef.current
    let p = 0
    if (section) {
      const vh = window.innerHeight
      const rect = section.getBoundingClientRect()
      const start = vh * 0.55
      const end = Math.min(start - 120, Math.max(vh * 0.02, vh - rect.height))
      p = Math.min(1, Math.max(0, (start - rect.top) / (start - end)))
    }
    const k = 1 - p * p * (3 - 2 * p) // smoothstep, 1 → 0
    return `inset(${g.t * k}px ${g.r * k}px ${g.b * k}px ${g.l * k}px round ${PANEL_RADIUS * k}px)`
  })

  const { scrollYProgress: drift } = useScroll({ target: sectionRef, offset: ['start end', 'end start'] })
  const ringsY = useTransform(drift, [0, 1], [-120, 120])
  const ringsRotate = useTransform(drift, [0, 1], [0, 90])

  const loading = status === 'loading'
  const failedCold = status === 'error' && !data
  const failedWarm = status === 'error' && Boolean(data)

  return (
    <section
      ref={sectionRef}
      id="stats"
      data-thread-cross="-190"
      className="relative px-4 pb-32 pt-24 md:px-10 md:pb-44 md:pt-36 xl:px-16"
    >
      <SectionBackground className="bg-wash" pattern="dots" />

      {/* the accent: clipped to the panel at first, then it takes the section over */}
      <motion.div
        aria-hidden
        style={{ clipPath }}
        className="pointer-events-none absolute inset-0 -z-20 overflow-clip bg-accent text-ink"
      >
        {/* parallax rings, uncovered as the accent spreads; they fade out before the section ends */}
        <div className="absolute inset-0 [mask-image:linear-gradient(to_top,transparent_1rem,black_11rem)]">
          <motion.svg
            viewBox="0 0 400 400"
            style={{ y: ringsY, rotate: ringsRotate }}
            className="absolute -bottom-40 -right-44 hidden size-[38rem] opacity-30 md:block"
          >
            {[190, 150, 110, 70, 30].map((r) => (
              <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="currentColor" strokeDasharray="2 7" />
            ))}
          </motion.svg>
        </div>
      </motion.div>

      <div ref={panelRef} className="relative mx-auto max-w-[105rem] text-ink">
        <header className="relative flex flex-wrap items-center justify-between gap-4 border-b border-ink/15 px-6 py-6 md:px-12 md:py-8">
          <SectionLabel index="02">{`${site.name} so far`}</SectionLabel>
          <div className="label flex items-center gap-4" aria-live="polite">
            <span className="flex items-center gap-2">
              <span className="relative grid size-2 place-items-center">
                {!failedCold && status !== 'unavailable' && <span className="absolute size-2 animate-ping-slow rounded-full bg-ink/60" />}
                <span className={`size-1.5 rounded-full ${failedCold || failedWarm ? 'bg-secondary' : 'bg-ink'}`} />
              </span>
              {loading && 'Loading'}
              {status === 'refreshing' && 'Updating'}
              {status === 'success' && (isMockStats ? 'Mock data' : 'Live')}
              {status === 'error' && 'Offline'}
              {status === 'unavailable' && 'Live data not connected yet'}
            </span>
            {data && !loading && (
              <span className="hidden opacity-60 sm:inline">Updated {clock.format(new Date(data.updatedAt))}</span>
            )}
          </div>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          {failedCold ? (
            <ErrorState key="error" message={error?.message ?? ''} onRetry={retry} />
          ) : (
            <motion.div
              key="figures"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              aria-busy={loading}
              className="relative"
            >
              <Figure label="Daily Volume" loading={loading} speed={0.06}>
                {data?.dailyVolumeUsd != null ? (
                  <CountUp value={data.dailyVolumeUsd} format={formatVolume} />
                ) : (
                  (data || status === 'unavailable') && '—'
                )}
              </Figure>
              <Figure label="Total Volume Generated" loading={loading} speed={0.1} className="border-t border-ink/15">
                {data ? <CountUp value={data.volumeUsd} format={formatVolume} /> : status === 'unavailable' && '—'}
              </Figure>
            </motion.div>
          )}
        </AnimatePresence>

        {/* a refresh failed but we still have the last good numbers */}
        <AnimatePresence>
          {failedWarm && (
            <motion.div
              role="alert"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="relative overflow-hidden border-t border-ink/15"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 md:px-12">
                <p className="text-sm text-ink/75">Couldn’t refresh — showing the last numbers we received.</p>
                <RetryButton onRetry={retry} compact />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}
