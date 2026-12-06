import { useRef } from 'react'
import { animate, motion, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { site } from '../config/site'
import { Mark } from './Icons'

const RIM = Array.from({ length: 17 }, (_, i) => i - 8) // stacked discs fake the rim
const FACE_Z = 9
const DEGREES_PER_PX = 0.45 // one full turn for every 800px scrolled

/**
 * A 3D coin built from plain CSS transforms (no WebGL).
 *
 * It spins with the page: scrolling down turns it one way, scrolling up turns
 * it back, with a little inertia so it settles instead of stopping dead. It
 * also sways on its own, leans toward the pointer while hovered, and can be
 * grabbed and thrown — drag sideways to spin it, let go and it coasts.
 *
 * Size comes from the `--coin` CSS variable (set it on a parent or through
 * `className`), so the lettering scales with it.
 */
export default function Coin({ className = '' }) {
  const text = 'Self-learning · Adaptive liquidity · '.toUpperCase()

  const { scrollY } = useScroll()
  const scrolled = useSpring(scrollY, { stiffness: 70, damping: 20, mass: 0.6 })
  const thrown = useMotionValue(0)
  const coast = useRef(null)

  // Lean toward the pointer while it is over the coin.
  const leanX = useSpring(useMotionValue(0), { stiffness: 120, damping: 16 })
  const leanY = useSpring(useMotionValue(0), { stiffness: 120, damping: 16 })
  const onPointerMove = (event) => {
    if (event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    leanY.set(((event.clientX - rect.left) / rect.width - 0.5) * 30)
    leanX.set(((event.clientY - rect.top) / rect.height - 0.5) * -30)
  }
  const onPointerLeave = () => {
    leanX.set(0)
    leanY.set(0)
  }

  const rotateY = useTransform(() => scrolled.get() * DEGREES_PER_PX + thrown.get() + leanY.get())

  const onPanStart = () => coast.current?.stop()
  const onPan = (_, info) => thrown.set(thrown.get() + info.delta.x * 0.9)
  const onPanEnd = (_, info) => {
    coast.current = animate(thrown, thrown.get() + info.velocity.x * 0.4, {
      type: 'spring',
      stiffness: 26,
      damping: 13,
    })
  }

  const face = 'absolute inset-0 grid place-items-center rounded-full [backface-visibility:hidden]'

  return (
    <motion.div
      onPanStart={onPanStart}
      onPan={onPan}
      onPanEnd={onPanEnd}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`relative size-[var(--coin)] cursor-grab touch-pan-y select-none active:cursor-grabbing ${className}`}
      style={{ perspective: 1100 }}
    >
      {/* soft glow underneath, in place of a shadow on the dark background */}
      <span className="absolute -bottom-8 left-1/2 h-8 w-3/4 -translate-x-1/2 rounded-[100%] bg-accent/30 blur-2xl" />

      <div className="size-full animate-coin [transform-style:preserve-3d]">
        <motion.div style={{ rotateX: leanX, rotateY, transformStyle: 'preserve-3d' }} className="relative size-full">
          {RIM.map((z) => (
            <span
              key={z}
              className="absolute inset-0 rounded-full bg-accent-deep"
              style={{ transform: `translateZ(${z}px)` }}
            />
          ))}

          <div className={`${face} bg-accent text-ink`} style={{ transform: `translateZ(${FACE_Z}px)` }}>
            <span className="absolute inset-[5%] rounded-full border border-ink/20" />
            <svg viewBox="0 0 120 120" className="absolute inset-0 animate-spin-slow">
              <defs>
                <path id="seal-ring" d="M60,60 m-43,0 a43,43 0 1,1 86,0 a43,43 0 1,1 -86,0" />
              </defs>
              {/* textLength spreads the string around the full circumference (2π·43) */}
              <text className="fill-current font-mono text-[7.4px]">
                <textPath href="#seal-ring" textLength="268" lengthAdjust="spacing">
                  {text}
                </textPath>
              </text>
            </svg>
            <span className="display text-[calc(var(--coin)*0.33)]">${site.ticker.slice(0, 1)}</span>
          </div>

          <div
            className={`${face} bg-ink text-paper`}
            style={{ transform: `rotateY(180deg) translateZ(${FACE_Z}px)` }}
          >
            <span className="absolute inset-[5%] rounded-full border border-dashed border-paper/30" />
            <Mark dark className="w-1/2" />
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
