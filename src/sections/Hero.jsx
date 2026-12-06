import { useRef } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { site } from '../config/site'
import Header from '../components/Header'
import { EASE } from '../components/Reveal'
import { LogoTagline, TITLE_ASPECT, TITLE_LETTERS, TitleSlice } from '../components/Wordmark'
import { ArrowRight } from '../components/Icons'
import { Link } from '../lib/router'

/**
 * Entrance animations are variants ("hidden" → "show") driven by the section,
 * so the whole hero waits for the intro and then plays as one sequence.
 */
const enter = (hidden, show, transition) => ({
  variants: { hidden, show: { ...show, transition } },
})

/* ------------------------------ title letters ----------------------------- */

const PULL = { stiffness: 210, damping: 15, mass: 0.6 }

/**
 * One letter of the title image (a slice of it, see TitleSlice), placed over
 * its own columns. Three nested layers per letter:
 *   scroll   — leaves the viewport at its own pace and tilt
 *   displace — stretches and leans while the pointer is near (see `cursor`)
 *   mask     — the letter rises out of it on entrance
 */
function Letter({ letter, index, progress, cursor }) {
  const y = useTransform(progress, [0, 1], [0, -30 - ((index * 53) % 130)])
  const rotate = useTransform(progress, [0, 1], [0, (index % 2 ? 1 : -1) * (2 + (index % 3) * 2)])

  // Signed distance from the pointer to this letter, in units of the falloff radius.
  const distance = () => {
    // Read every value up front: the transform only re-runs for values it has seen.
    const x = cursor.x.get()
    const width = cursor.width.get()
    const active = cursor.active.get()
    const centre = cursor.centres.get()[index]
    if (!active || centre === undefined) return null
    return (x - centre) / (width * 0.17)
  }
  const near = useSpring(
    useTransform(() => {
      const d = distance()
      return d === null ? 0 : Math.exp(-d * d)
    }),
    PULL,
  )
  const lean = useSpring(
    useTransform(() => {
      const d = distance()
      return d === null ? 0 : Math.max(-1, Math.min(1, d)) * Math.exp(-d * d * 0.6)
    }),
    PULL,
  )
  const scaleY = useTransform(near, (v) => 1 + v * 0.09)
  const lift = useTransform(near, (v) => v * -6)
  const skewX = useTransform(lean, (v) => v * 6.5)
  const push = useTransform(lean, (v) => v * -8)

  return (
    <motion.span style={{ y, rotate, left: `${letter.from}%`, width: `${letter.to - letter.from}%` }} className="absolute inset-y-0">
      <motion.span style={{ scaleY, y: lift, skewX, x: push }} className="absolute inset-0 origin-bottom">
        <span className="absolute inset-0 overflow-hidden">
          <motion.span
            className="absolute inset-0"
            {...enter({ y: '106%' }, { y: 0 }, { duration: 1.2, ease: EASE, delay: 0.1 + index * 0.07 })}
          >
            <TitleSlice letter={letter} />
          </motion.span>
        </span>
      </motion.span>
    </motion.span>
  )
}

/* -------------------------------- backdrop -------------------------------- */

const CHART =
  'M0,318 L70,300 L128,312 L190,270 L246,284 L310,238 L372,254 L430,214 L498,232 L560,188 L622,204 L690,150 L752,172 L818,128 L884,146 L950,98 L1012,118 L1080,74 L1146,92 L1212,52 L1280,66 L1350,30 L1440,14'

function Backdrop({ progress }) {
  const chartY = useTransform(progress, [0, 1], [0, 140])
  const chartScale = useTransform(progress, [0, 1], [1, 1.12])

  return (
    <motion.svg
      aria-hidden
      style={{ y: chartY, scaleY: chartScale }}
      viewBox="0 0 1440 340"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%] w-full origin-bottom md:h-[30%] lg:h-[50%]"
    >
      <defs>
        <linearGradient id="hero-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path
        d={`${CHART} L1440,340 L0,340 Z`}
        fill="url(#hero-area)"
        {...enter({ opacity: 0 }, { opacity: 1 }, { duration: 1.6, delay: 1.2 })}
      />
      <motion.path
        d={CHART}
        fill="none"
        stroke="var(--color-ink)"
        strokeOpacity="0.28"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        {...enter({ pathLength: 0 }, { pathLength: 1 }, { duration: 2.4, ease: EASE, delay: 0.3 })}
      />
    </motion.svg>
  )
}

/** Wraps a layer so it drifts with the pointer; `depth` sets how far. */
function Drift({ pointer, depth, className = '', children }) {
  const x = useTransform(pointer.x, (v) => v * depth)
  const y = useTransform(pointer.y, (v) => v * depth)
  return (
    <motion.div style={{ x, y }} className={className}>
      {children}
    </motion.div>
  )
}

/* ---------------------------------- hero ---------------------------------- */

/**
 * Composition, top to bottom:
 *   header → the name, edge to edge → a lower band with the buy button and
 *   contract address on the left, over the chart that rises to the right.
 */
export default function Hero({ ready = true }) {
  const ref = useRef(null)
  const textRef = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })

  const actionsY = useTransform(scrollYProgress, [0, 1], [0, -90])
  const cueY = useTransform(scrollYProgress, [0, 1], [0, -200])

  // Text displacement: where the pointer is along the name, in px from its left edge.
  const cursor = {
    x: useMotionValue(0),
    width: useMotionValue(1),
    active: useMotionValue(0),
    centres: useMotionValue([]),
  }
  const onTitleEnter = (event) => {
    if (event.pointerType !== 'mouse') return
    const text = textRef.current
    const box = text.getBoundingClientRect()
    // Measured before anything is displaced, so the letters' rest positions.
    cursor.centres.set(
      [...text.children].map((letter) => {
        const rect = letter.getBoundingClientRect()
        return rect.left + rect.width / 2 - box.left
      }),
    )
    cursor.width.set(box.width)
    cursor.x.set(event.clientX - box.left)
    cursor.active.set(1)
  }
  const onTitleMove = (event) => {
    if (event.pointerType !== 'mouse' || !cursor.active.get()) return
    cursor.x.set(event.clientX - textRef.current.getBoundingClientRect().left)
  }
  const onTitleLeave = () => cursor.active.set(0)

  // Pointer parallax, normalised to -1..1 from the centre of the section.
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const pointer = {
    x: useSpring(px, { stiffness: 50, damping: 16 }),
    y: useSpring(py, { stiffness: 50, damping: 16 }),
  }
  const onPointerMove = (event) => {
    if (event.pointerType !== 'mouse') return
    const rect = ref.current.getBoundingClientRect()
    px.set(((event.clientX - rect.left) / rect.width - 0.5) * 2)
    py.set(((event.clientY - rect.top) / rect.height - 0.5) * 2)
  }


  return (
    <motion.section
      ref={ref}
      id="top"
      initial={false}
      animate={ready ? 'show' : 'hidden'}
      onPointerMove={onPointerMove}
      // full-screen on wide screens; on phones and tablets it is only as tall as
      // its content plus some room for the chart, so there is no empty stretch
      className="relative flex flex-col overflow-hidden lg:min-h-svh"
    >
      {/* the chart fades out before the hero ends, so the ridges below rise out of it with no hard edge */}
      <div aria-hidden className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black_62%,transparent_96%)]">
        <Backdrop progress={scrollYProgress} />
      </div>
      <Header />

      {/* the name: first thing under the header, as wide as the viewport */}
      <div className="relative z-10 mx-auto w-full max-w-[105rem] px-5 pt-24 md:px-10 md:pt-28">
        <Drift pointer={pointer} depth={7}>
          <h1
            aria-label={site.name}
            onPointerEnter={onTitleEnter}
            onPointerMove={onTitleMove}
            onPointerLeave={onTitleLeave}
            className="w-full text-center"
          >
            {/* the title image, letter by letter: as wide as the page, but never taller than 40% of the screen, so the buttons stay in view */}
            <span
              ref={textRef}
              aria-hidden
              className="relative mx-auto mt-4 block md:mt-10"
              style={{ aspectRatio: `${TITLE_ASPECT}`, width: `min(100%, calc(40svh * ${TITLE_ASPECT}))` }}
            >
              {TITLE_LETTERS.map((letter, i) => (
                <Letter key={letter.from} letter={letter} index={i} progress={scrollYProgress} cursor={cursor} />
              ))}
            </span>
          </h1>
        </Drift>
      </div>

      {/* lower band; bottom padding leaves room for the chart (and, on wide screens, the dock) */}
      <div className="relative z-20 mx-auto flex w-full max-w-[105rem] flex-1 flex-col items-center px-5 pb-24 md:px-10 md:pb-36 lg:pb-24">
        {/* centred under the name: the tagline */}
        <motion.div style={{ y: actionsY }} className="mt-6 flex w-full flex-col items-center md:mt-8">
          <motion.div
            {...enter({ opacity: 0 }, { opacity: 1 }, { duration: 0.8, delay: 0.45 })}
            // one line at every width: tighter type and a shorter rule on phones
            // the logo's line under the name
            className="text-center text-[clamp(0.7rem,1.35vw,1.15rem)] text-ink/70 sm:whitespace-nowrap"
          >
            <LogoTagline />
          </motion.div>

          {/* the two ways in: watch it decide, or read how it works */}
          <motion.div
            {...enter({ opacity: 0, y: 16 }, { opacity: 1, y: 0 }, { duration: 0.8, ease: EASE, delay: 0.6 })}
            className="mt-7 flex flex-wrap items-center justify-center gap-3 md:mt-9"
          >
            <Link
              to="/agent"
              className="group inline-flex items-center gap-2 rounded-full bg-ink py-3.5 pl-6 pr-5 text-[1rem] font-medium tracking-tight text-paper transition-colors duration-300 hover:bg-accent hover:text-ink"
            >
              Try the demo
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link
              to="/docs"
              className="inline-flex items-center gap-2 rounded-full bg-paper/70 px-6 py-3.5 text-[1rem] font-medium tracking-tight text-ink ring-1 ring-ink/15 backdrop-blur transition-colors duration-300 hover:ring-ink/40"
            >
              Read the docs
            </Link>
          </motion.div>
        </motion.div>

        {/* scroll cue, bottom right — the chart rises toward it */}
        <motion.div
          style={{ y: cueY }}
          className="absolute bottom-28 right-10 hidden md:block"
        >
          <motion.div
            {...enter({ opacity: 0 }, { opacity: 1 }, { duration: 0.8, delay: 1.3 })}
            className="label flex items-center gap-3 text-mute"
          >
            <span className="relative h-px w-14 overflow-hidden bg-ink/15">
              <motion.span
                className="absolute inset-y-0 left-0 w-1/2 bg-ink"
                animate={{ x: ['-100%', '200%'] }}
                transition={{ duration: 1.8, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.3 }}
              />
            </span>
            Scroll
          </motion.div>
        </motion.div>
      </div>
    </motion.section>
  )
}
