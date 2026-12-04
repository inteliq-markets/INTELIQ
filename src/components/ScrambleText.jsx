import { useEffect, useRef, useState } from 'react'
import { useInView } from 'motion/react'

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789/#_'

/** Resolves from random glyphs to the real text the first time it is seen. */
export default function ScrambleText({ text, className = '', active = true }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const [output, setOutput] = useState(text)

  useEffect(() => {
    if (!inView || !active) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const totalFrames = 14 + text.length
    let frame = 0
    const id = setInterval(() => {
      frame += 1
      const settled = Math.floor((frame / totalFrames) * text.length)
      setOutput(
        text
          .split('')
          .map((char, i) =>
            char === ' ' || i < settled ? char : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
          )
          .join(''),
      )
      if (frame >= totalFrames) {
        clearInterval(id)
        setOutput(text)
      }
    }, 32)
    return () => clearInterval(id)
  }, [inView, active, text])

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{output}</span>
    </span>
  )
}
