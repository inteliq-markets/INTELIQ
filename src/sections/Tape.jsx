import { useRef } from 'react'
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react'
import { site } from '../config/site'

const items = ['Observe', 'Decide', 'Guard', 'Learn', 'Real liquidity', 'No wash volume', site.launchpad, site.chain]

const wrap = (min, max, v) => {
  const range = max - min
  return ((((v - min) % range) + range) % range) + min
}

function Star() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-[0.42em] shrink-0 animate-spin-slow fill-accent">
      <path d="M12 0c.9 6.6 4.4 10.1 12 12-7.6 1.9-11.1 5.4-12 12-.9-6.6-4.4-10.1-12-12 7.6-1.9 11.1-5.400 12-12Z" />
    </svg>
  )
}

/** Ticker band that speeds up and flips direction with the scroll. */
export default function Tape() {
  const baseX = useMotionValue(0)
  const { scrollY } = useScroll()
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 })
  const boost = useTransform(velocity, [0, 1000], [0, 4], { clamp: false })
  const skew = useTransform(velocity, [-2000, 2000], [8, -8])
  const x = useTransform(baseX, (v) => `${wrap(-50, 0, v)}%`)
  const direction = useRef(-1)

  useAnimationFrame((_, delta) => {
    const b = boost.get()
    if (b < 0) direction.current = 1
    else if (b > 0) direction.current = -1
    const step = direction.current * 1.6 * (delta / 1000)
    baseX.set(baseX.get() + step + step * Math.abs(b))
  })

  const row = (hidden) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {items.map((item) => (
        <li key={item} className="flex items-center gap-[0.5em] pr-[0.5em]">
          <span>{item}</span>
          <Star />
        </li>
      ))}
    </ul>
  )

  return (
    <div className="relative overflow-hidden bg-secondary py-5 text-paper md:py-7">
      <motion.div style={{ x, skewX: skew }} className="display flex w-max text-5xl md:text-7xl">
        {row(false)}
        {row(true)}
        {row(true)}
        {row(true)}
      </motion.div>
    </div>
  )
}
