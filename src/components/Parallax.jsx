import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import { useMediaQuery } from '../hooks/useMediaQuery'

/**
 * Moves its children against the scroll while they cross the viewport.
 * `speed` 0 = moves with the page, 1 = drifts ~120px either side of rest.
 * Negative speeds lag behind instead of running ahead.
 * `from` limits the effect to viewports at least that wide (px).
 */
export default function Parallax({ children, speed = 0.3, from = 0, className = '' }) {
  const ref = useRef(null)
  const enabled = useMediaQuery(`(min-width: ${from}px)`)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [speed * 120, speed * -120])

  return (
    <motion.div ref={ref} style={enabled ? { y } : undefined} className={className}>
      {children}
    </motion.div>
  )
}
