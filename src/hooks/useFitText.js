import { useLayoutEffect, useRef } from 'react'

// Width-axis range of the display font (Archivo Variable).
const NARROW = 62
const WIDE = 125

/**
 * Sizes a single line of text so it spans the full width of its box,
 * whatever the string is. Attach `boxRef` to a block element (no padding)
 * and `textRef` to an inline-block, nowrap child.
 *
 * `maxHeightRatio` caps the font size at a share of the viewport height.
 * When the cap is hit the letters get wider instead of smaller, so the
 * line still runs edge to edge.
 */
export function useFitText({ maxHeightRatio } = {}) {
  const boxRef = useRef(null)
  const textRef = useRef(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    const text = textRef.current
    if (!box || !text) return undefined

    const widthAt = (stretch) => {
      text.style.fontStretch = `${stretch}%`
      return text.offsetWidth
    }

    const fit = () => {
      const width = box.clientWidth
      text.style.fontSize = '100px'
      const natural = widthAt(NARROW)
      if (!natural || !width) return

      let size = (100 * width) / natural
      const cap = maxHeightRatio ? window.innerHeight * maxHeightRatio : Infinity

      if (size > cap) {
        text.style.fontSize = `${cap}px`
        let lo = NARROW
        let hi = WIDE
        if (widthAt(hi) <= width) {
          lo = hi
        } else {
          for (let i = 0; i < 8; i += 1) {
            const mid = (lo + hi) / 2
            if (widthAt(mid) > width) hi = mid
            else lo = mid
          }
        }
        size = (cap * width) / widthAt(lo)
      }

      text.style.fontSize = `${size * 0.995}px`
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    window.addEventListener('resize', fit)
    document.fonts?.ready.then(fit)
    document.fonts?.addEventListener?.('loadingdone', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
      document.fonts?.removeEventListener?.('loadingdone', fit)
    }
  }, [maxHeightRatio])

  return { boxRef, textRef }
}
