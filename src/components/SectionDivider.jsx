import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'

/**
 * The join between two sections: a narrow band of its own with straight,
 * crisp edges. The next section's colour arrives as a stack of level lines —
 * hairline first, each one thicker and closer than the last, until they close
 * up into the section itself. Like the rungs of an order book.
 *
 * As the band scrolls up the screen the lines draw themselves across, one
 * after another, from alternating sides.
 *
 * It takes up its own space between sections, so it never sits behind content.
 *
 *   from: background class of the section above, e.g. 'bg-ink'
 *   to:   background class of the section below, e.g. 'bg-wash'
 *   flip: start the first line from the right instead of the left
 *
 * `data-thread-skip` tells the scroll thread this is not a section.
 */

// [top, height] of each line in % of the band, top to bottom. The gaps shrink
// (16, 13, 10, 7, 4) as the lines grow, and the last line touches the bottom.
const LINES = [
  [16, 3],
  [32, 6],
  [48, 10],
  [65, 15],
  [84, 16],
]

function Line({ top, height, index, progress, fromRight, className }) {
  // Each line gets its own slice of the scroll, so they arrive in sequence.
  const start = index * 0.13
  const scaleX = useTransform(progress, [start, start + 0.48], [0, 1])
  const last = index === LINES.length - 1
  return (
    <motion.span
      // the last line is part of the next section's edge, so it is always whole
      style={{ top: `${top}%`, height: last ? `calc(${height}% + 1px)` : `${height}%`, scaleX: last ? 1 : scaleX }}
      className={`absolute inset-x-0 block ${fromRight ? 'origin-right' : 'origin-left'} ${className}`}
    />
  )
}

export default function SectionDivider({ from, to, flip = false }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.45'] })

  return (
    <div ref={ref} aria-hidden data-thread-skip className="relative h-16 md:h-24">
      {/* -z-20 keeps it under the scroll thread, like the section backdrops */}
      <div className={`absolute inset-0 -z-20 ${from}`}>
        {LINES.map(([top, height], i) => (
          <Line
            key={top}
            top={top}
            height={height}
            index={i}
            progress={scrollYProgress}
            fromRight={(i % 2 === 1) !== flip}
            className={to}
          />
        ))}
      </div>
    </div>
  )
}
