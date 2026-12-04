import { useRef } from 'react'
import { motion, useInView } from 'motion/react'

export const EASE = [0.16, 1, 0.3, 1]

/** Fade-and-rise on first view. */
export default function Reveal({ children, delay = 0, y = 28, className = '', as = 'div' }) {
  const Tag = motion[as]
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </Tag>
  )
}

/** A line of text that slides up out of a mask. */
export function MaskLine({ children, delay = 0, className = '' }) {
  // Watch the mask, not the text: the text starts fully clipped, so it
  // would never count as "in view" on its own.
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  return (
    <span ref={ref} className={`block overflow-hidden pt-[0.06em] ${className}`}>
      <motion.span
        className="block"
        initial={{ y: '108%' }}
        animate={{ y: inView ? 0 : '108%' }}
        transition={{ duration: 1, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  )
}
