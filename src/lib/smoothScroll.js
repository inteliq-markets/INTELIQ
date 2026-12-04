import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/**
 * One place that owns page scrolling: Lenis for the smooth wheel feel, plus
 * helpers the rest of the app uses to lock the page (intro)
 * and to scroll to a position.
 */

let lenis = null
let locks = 0

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Call once on mount. Returns a cleanup function. No-op with reduced motion. */
export function startSmoothScroll() {
  if (lenis || reducedMotion()) return () => {}
  lenis = new Lenis({ autoRaf: true, lerp: 0.1 })
  if (locks > 0) lenis.stop()
  return () => {
    lenis?.destroy()
    lenis = null
  }
}

/** Freeze page scrolling. Calls nest: unlock as many times as you lock. */
export function lockScroll() {
  locks += 1
  if (locks > 1) return
  const root = document.documentElement
  // Reserve the scrollbar's width so the layout doesn't jump when it goes.
  root.style.paddingRight = `${window.innerWidth - root.clientWidth}px`
  root.style.overflow = 'hidden'
  lenis?.stop()
}

export function unlockScroll() {
  if (locks === 0) return
  locks -= 1
  if (locks > 0) return
  const root = document.documentElement
  root.style.overflow = ''
  root.style.paddingRight = ''
  lenis?.start()
}

export function scrollToY(top, duration = 1.3) {
  if (lenis) lenis.scrollTo(top, { duration })
  else window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' })
}

/** Jump to the top with no animation (used when the page changes). */
export function scrollToTopNow() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo({ top: 0, behavior: 'instant' })
}

/** Move the page by `delta` px right now, with no easing (used while dragging). */
export function scrollByNow(delta) {
  if (lenis) lenis.scrollTo(window.scrollY + delta, { immediate: true })
  else window.scrollBy({ top: delta, behavior: 'instant' })
}

/**
 * Scroll to a section by id. A section can ask to be entered part-way with
 * `data-anchor-offset="<share of the viewport height>"` — used by pinned
 * sections whose opening transition should already have played.
 */
export function scrollToSection(id) {
  const el = document.getElementById(id)
  if (!el) return
  const offset = Number(el.dataset.anchorOffset ?? 0) * window.innerHeight
  scrollToY(el.getBoundingClientRect().top + window.scrollY + offset)
}
