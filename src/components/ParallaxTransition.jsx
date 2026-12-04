import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'

/**
 * The hand-off from the light hero to the dark sections below: three ridges,
 * like market charts seen one behind another, rising into place as you scroll.
 * Each moves at its own speed (the nearest fastest) and drifts sideways a
 * little, so the band has depth. The front ridge is the ink of the section
 * underneath, so the two meet with no seam.
 *
 * Every ridge runs well below the band (it's clipped), so moving them never
 * opens a gap at the bottom edge.
 */

// Ridge outlines in a 1440 × 400 box: the jagged top edge, then filled down.
const BACK =
  'M0,118 L110,92 L220,108 L330,64 L440,86 L560,42 L680,70 L800,34 L920,60 L1040,22 L1160,48 L1280,16 L1440,38 L1440,400 L0,400 Z'
const MID =
  'M0,96 L90,120 L200,78 L300,102 L420,58 L520,84 L640,40 L760,76 L880,46 L990,92 L1110,50 L1230,74 L1340,32 L1440,58 L1440,400 L0,400 Z'
const FRONT_EDGE =
  'M0,84 L80,104 L180,66 L280,92 L380,52 L470,80 L580,36 L690,70 L790,44 L900,88 L1010,54 L1120,96 L1230,48 L1340,72 L1440,30'
const FRONT = `${FRONT_EDGE} L1440,400 L0,400 Z`

function Ridge({ d, edge, className, y, x }) {
  return (
    <motion.div style={{ y, x }} className="absolute -inset-x-[8%] top-0 h-[190%]">
      <svg viewBox="0 0 1440 400" preserveAspectRatio="none" className="size-full" aria-hidden>
        <path d={d} className={className} />
        {edge && (
          <path d={edge} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
    </motion.div>
  )
}

export default function ParallaxTransition() {
  const ref = useRef(null)
  // 0 when the band's top meets the bottom of the screen, 1 when its bottom leaves the top.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })

  // Vertical travel, in % of each ridge's own height: the front ridge travels furthest.
  const backY = useTransform(scrollYProgress, [0, 1], ['20%', '-10%'])
  const midY = useTransform(scrollYProgress, [0, 1], ['30%', '-8%'])
  const frontY = useTransform(scrollYProgress, [0, 1], ['40%', '-6%'])
  // A little sideways drift, the layers going opposite ways.
  const backX = useTransform(scrollYProgress, [0, 1], ['-3%', '3%'])
  const midX = useTransform(scrollYProgress, [0, 1], ['2%', '-2%'])
  const frontX = useTransform(scrollYProgress, [0, 1], ['4%', '-4%'])

  return (
    // Pulled up over the bottom of the hero so the ridges rise straight out of its chart.
    <div
      ref={ref}
      aria-hidden
      data-thread-skip
      className="pointer-events-none relative z-10 -mt-[12vh] h-[34vh] min-h-48 overflow-hidden md:h-[42vh]"
    >
      <Ridge d={BACK} className="fill-accent/25" y={backY} x={backX} />
      <Ridge d={MID} className="fill-secondary" y={midY} x={midX} />
      <Ridge d={FRONT} edge={FRONT_EDGE} className="fill-ink" y={frontY} x={frontX} />
    </div>
  )
}
