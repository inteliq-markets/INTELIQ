import { motion } from 'motion/react'
import { site } from '../config/site'
import { Link, navigate, usePath } from '../lib/router'
import { scrollToY } from '../lib/smoothScroll'
import { ArrowUpRight, Mark } from './Icons'
import { EASE } from './Reveal'

/**
 * Sits inside a page's first section and enters with it (that section drives
 * hidden → show). Just the logo and "Launch app": moving between pages is the
 * dock's job (bottom of the screen), so there is only one page navigation.
 */
export default function Header() {
  const path = usePath()
  return (
    <motion.header
      variants={{
        hidden: { opacity: 0, y: -16 },
        show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE, delay: 0.1 } },
      }}
      className="absolute inset-x-0 top-0 z-30"
    >
      <div className="mx-auto flex max-w-[105rem] items-center justify-between gap-6 px-5 py-5 md:px-10 md:py-7">
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault()
            if (path === '/') scrollToY(0)
            else navigate('/')
          }}
          className="flex items-center gap-2.5"
          aria-label={`${site.name} — home`}
        >
          <Mark className="h-5 w-auto" />
          <span className="text-[1.0625rem] font-semibold tracking-tight">{site.name}</span>
        </a>

        <Link
          to="/app"
          className="group inline-flex items-center gap-2 rounded-full bg-ink py-2.5 pl-5 pr-4 text-[0.875rem] font-medium tracking-tight text-paper transition-colors duration-300 hover:bg-accent hover:text-ink"
        >
          Launch app
          <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </motion.header>
  )
}
