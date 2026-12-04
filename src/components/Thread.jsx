import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react'
import { useMediaQuery } from '../hooks/useMediaQuery'

/**
 * The thread: one line that draws itself down the page as you scroll.
 * It runs down a gutter beside each section, then sweeps across the page in
 * the empty band before the next one — so it reads as a divider that is
 * being drawn, and never runs through text.
 *
 * Two dots ride it. The ring is the trader — it is always exactly where you
 * are. The filled dot is the follower: it chases on a spring, falls behind
 * when you scroll fast, and catches up when you stop. At rest the pair sits
 * together like the mark in the header.
 *
 * Usage: first child of a `relative isolate` wrapper. Every following sibling
 * is treated as a section (unless it has data-thread-skip); the thread changes
 * side before each one.
 *   data-thread-cross="<px from the section's top>"  moves its crossing
 *     (negative = above the section, inside the previous one's bottom padding)
 *   data-thread-tone="dark"  the section is dark, so draw the thread light
 */

const ANCHOR = 0.6 // where the trader sits, as a share of the viewport height
const REST_GAP = 13 // px the follower keeps behind the trader

const STROKE = {
  light: { stroke: 'var(--color-ink)', strokeOpacity: 0.32 },
  dark: { stroke: 'var(--color-paper)', strokeOpacity: 0.42 },
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const ease = (t) => {
  const c = clamp(t, 0, 1)
  return c * c * c * (c * (c * 6 - 15) + 10) // smootherstep: vertical tangents at both ends
}

/** -1 = left gutter, 0 = centre, 1 = right gutter. */
function sideAt(y, crossings) {
  let side = 0
  for (const c of crossings) {
    if (y <= c.y - c.d) break
    side = c.from + (c.to - c.from) * ease((y - (c.y - c.d)) / (2 * c.d))
  }
  return side
}

function xAt(y, geo) {
  const margin = geo.w < 768 ? 6 : 12
  return geo.w / 2 + (geo.w / 2 - margin) * sideAt(y, geo.crossings)
}

/** Is the section under depth `y` a dark one? */
function darkAt(y, zones) {
  let dark = false
  for (const zone of zones) {
    if (y < zone.top) break
    dark = zone.dark
  }
  return dark
}

function measure(box) {
  const w = box.clientWidth
  const h = box.clientHeight
  const k = w < 768 ? 0.6 : 1
  const d = 55 * k
  // Dividers between sections opt out with data-thread-skip.
  const sections = [...box.parentElement.children].filter((el) => el !== box && !('threadSkip' in el.dataset))

  // Start in the centre, swing left, then alternate sides before each section.
  const crossings = [{ y: 90 * k, d: 90 * k, from: 0, to: -1 }]
  let side = -1
  sections.slice(1).forEach((section) => {
    const offset = Number(section.dataset.threadCross ?? 0) * k
    crossings.push({ y: section.offsetTop + offset, d, from: side, to: -side })
    side = -side
  })
  // …and home to the centre, just above the footer.
  crossings.push({ y: h - 60, d: 30, from: side, to: 0 })

  // A zone runs from a section's top to the next one's top.
  const zones = sections.map((section, i) => ({
    top: i === 0 ? 0 : section.offsetTop,
    dark: section.dataset.threadTone === 'dark',
  }))

  return { w, h, vh: window.innerHeight, crossings, zones }
}

export default function Thread() {
  const boxRef = useRef(null)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [geo, setGeo] = useState({ w: 0, h: 0, vh: 0, crossings: [], zones: [] })
  const geoMV = useMotionValue(geo)
  const topMV = useMotionValue(0)
  const { scrollY } = useScroll()

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return undefined
    const update = () => {
      const next = measure(box)
      topMV.set(box.getBoundingClientRect().top + window.scrollY)
      setGeo((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(box)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [topMV, reduced])

  useEffect(() => {
    geoMV.set(geo)
  }, [geo, geoMV])

  // Depth of each rider along the thread, in px from its top.
  const trader = useTransform(() => {
    const { h, vh } = geoMV.get()
    return clamp(scrollY.get() + vh * ANCHOR - topMV.get(), 0, h)
  })
  const chase = useSpring(trader, { stiffness: 42, damping: 10, mass: 1 })
  const follower = useTransform(() => clamp(chase.get() - REST_GAP, 0, geoMV.get().h))

  const traderX = useTransform(() => xAt(trader.get(), geoMV.get()))
  const followerX = useTransform(() => xAt(follower.get(), geoMV.get()))

  // Only the part of the line that has been travelled is visible.
  const clipPath = useTransform(() => {
    const drawn = Math.max(trader.get(), follower.get())
    return `inset(0px 0px ${Math.max(0, geoMV.get().h - drawn)}px 0px)`
  })
  const ridersOpacity = useTransform(trader, [0, 60], [0, 1])

  // The riders switch colours with the section they are passing.
  const [traderDark, setTraderDark] = useState(false)
  const [followerDark, setFollowerDark] = useState(false)
  useMotionValueEvent(trader, 'change', (y) => setTraderDark(darkAt(y, geoMV.get().zones)))
  useMotionValueEvent(follower, 'change', (y) => setFollowerDark(darkAt(y, geoMV.get().zones)))

  // One sub-path per section, so each can take that section's line colour.
  const segments = useMemo(() => {
    if (!geo.w || !geo.h) return []
    const inBand = (y) => geo.crossings.some((c) => y >= c.y - c.d && y <= c.y + c.d)
    return geo.zones.map((zone, i) => {
      const end = i + 1 < geo.zones.length ? geo.zones[i + 1].top : geo.h
      const points = []
      // Fine steps through the sweeps, coarse ones down the straights.
      for (let y = zone.top; y < end; y += inBand(y) ? 0.5 : 6) {
        points.push(`${xAt(y, geo).toFixed(1)},${y}`)
      }
      points.push(`${xAt(end, geo).toFixed(1)},${end}`)
      return { key: i, d: `M${points.join(' L')}`, dark: zone.dark }
    })
  }, [geo])

  if (reduced) return null

  const rider =
    'absolute left-0 top-0 -ml-[7px] -mt-[7px] size-3.5 rounded-full border-[1.5px] transition-colors duration-300 md:-ml-2 md:-mt-2 md:size-4'

  return (
    <div ref={boxRef} aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {segments.length > 0 && (
        <motion.svg width={geo.w} height={geo.h} style={{ clipPath }} className="absolute left-0 top-0">
          {segments.map((segment) => (
            <path
              key={segment.key}
              d={segment.d}
              fill="none"
              strokeWidth="1.5"
              strokeLinejoin="round"
              {...STROKE[segment.dark ? 'dark' : 'light']}
            />
          ))}
        </motion.svg>
      )}

      <motion.div style={{ opacity: ridersOpacity }}>
        <motion.span
          style={{ x: traderX, y: trader }}
          className={`${rider} ${traderDark ? 'border-paper bg-ink' : 'border-ink bg-paper'}`}
        />
        <motion.span
          style={{ x: followerX, y: follower }}
          className={`${rider} bg-accent ${followerDark ? 'border-paper' : 'border-ink'}`}
        />
      </motion.div>
    </div>
  )
}
