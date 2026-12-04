import { motion, useScroll, useSpring, useTransform } from 'motion/react'

const CELL = 72 // must match the bg-grid cell size in index.css

/**
 * The page backdrop: a grid that never stops drifting, with two soft glows
 * wandering over it. Everything also shifts with the scroll, slower than the
 * content, so the page always feels a few layers deep.
 * Transform-only animation — nothing here triggers layout or repaint.
 */
export default function LivingBackground() {
  const { scrollY } = useScroll()
  const smooth = useSpring(scrollY, { stiffness: 90, damping: 24, mass: 0.4 })

  // Wrap to one cell so the grid can scroll forever without running out.
  const gridY = useTransform(smooth, (v) => -((v * 0.22) % CELL))
  const glowA = useTransform(smooth, (v) => v * -0.09)
  const glowB = useTransform(smooth, (v) => v * 0.06)

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <motion.div style={{ y: gridY }} className="absolute -inset-[72px]">
        <div className="bg-grid absolute inset-0 animate-grid-drift" />
      </motion.div>

      <motion.div style={{ y: glowA }} className="absolute -left-[20vmax] top-[10%]">
        <div className="size-[62vmax] animate-glow-a rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-accent)_28%,transparent),transparent)]" />
      </motion.div>
      <motion.div style={{ y: glowB }} className="absolute -right-[24vmax] top-[45%]">
        <div className="size-[56vmax] animate-glow-b rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-secondary)_10%,transparent),transparent)]" />
      </motion.div>
    </div>
  )
}
