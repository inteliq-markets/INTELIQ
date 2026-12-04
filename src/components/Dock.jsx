import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useSpring } from 'motion/react'
import { Link } from '../lib/router'
import { scrollToSection, scrollToY } from '../lib/smoothScroll'
import { EASE } from './Reveal'

/** Pages, for the dock on pages other than the overview. */
const PAGES = [
  { to: '/', label: 'Home' },
  { to: '/agent', label: 'Demo' },
  { to: '/docs', label: 'Docs' },
]

/**
 * The overview's sections, for the dock on the overview. `also`: sections
 * further down that still count as this item (Home covers the intro and the thesis).
 */
const SECTIONS = [
  { id: 'top', label: 'Home', also: ['thesis'] },
  { id: 'stats', label: 'Stats' },
  { id: 'how', label: 'How it works' },
  { id: 'execution', label: 'Execution' },
  { id: 'creators', label: 'For creators' },
  { id: 'faq', label: 'FAQ' },
]

// Every observed section id, in page order, with the dock item it lights up.
const OBSERVED = SECTIONS.flatMap((s) => [s.id, ...(s.also ?? [])].map((id) => ({ id, item: s.id })))

const go = (id) => (id === 'top' ? scrollToY(0) : scrollToSection(id))

/** The overview section crossing the middle of the screen. */
function useCurrentSection(enabled) {
  const [current, setCurrent] = useState('top')
  useEffect(() => {
    if (!enabled) return undefined
    const visible = new Set()
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target.id) : visible.delete(entry.target.id)))
        const last = OBSERVED.findLast((s) => visible.has(s.id))
        if (last) setCurrent(last.item)
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    OBSERVED.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [enabled])
  return current
}

const ITEM = 'relative shrink-0 whitespace-nowrap rounded-full px-3 py-2.5 text-[13px] font-medium tracking-tight sm:px-4'

function Pill({ active, children }) {
  return (
    <>
      {active && (
        <motion.span
          layoutId="dock-active"
          className="absolute inset-0 rounded-full bg-paper/14"
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        />
      )}
      <span className={`relative transition-opacity duration-300 ${active ? '' : 'opacity-60 hover:opacity-100'}`}>{children}</span>
    </>
  )
}

/**
 * Floating navigation pinned to the bottom of the viewport. On the overview it
 * moves between the page's sections; elsewhere, between pages.
 */
export default function Dock({ ready = true, page = '/' }) {
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 })
  const sections = page === '/'
  const current = useCurrentSection(sections)
  const listRef = useRef(null)

  // On a narrow screen the list scrolls sideways: keep the current section in view.
  useEffect(() => {
    if (!sections) return
    const list = listRef.current
    const item = list?.querySelector('[aria-current]')
    if (!list || !item || list.scrollWidth <= list.clientWidth) return
    list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2, behavior: 'smooth' })
  }, [current, sections])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3 md:bottom-6">
      <motion.nav
        aria-label={sections ? 'On this page' : 'Pages'}
        initial={{ y: 90, opacity: 0 }}
        animate={ready ? { y: 0, opacity: 1 } : { y: 90, opacity: 0 }}
        transition={{ duration: 1, ease: EASE, delay: 0.9 }}
        className="pointer-events-auto relative max-w-full overflow-hidden rounded-full bg-ink/92 p-1.5 text-paper shadow-[0_18px_50px_-12px_color-mix(in_srgb,var(--color-ink)_55%,transparent)] ring-1 ring-paper/10 backdrop-blur-md"
      >
        <div ref={listRef} className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sections
            ? SECTIONS.map((section) => {
                const active = section.id === current
                return (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    onClick={(event) => {
                      event.preventDefault()
                      go(section.id)
                    }}
                    aria-current={active ? 'true' : undefined}
                    className={ITEM}
                  >
                    <Pill active={active}>{section.label}</Pill>
                  </a>
                )
              })
            : PAGES.map((item) => {
                const active = item.to === page
                return (
                  <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={ITEM}>
                    <Pill active={active}>{item.label}</Pill>
                  </Link>
                )
              })}
        </div>

        {/* page progress */}
        <motion.span aria-hidden style={{ scaleX: progress }} className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent" />
      </motion.nav>
    </div>
  )
}
