import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { site } from '../config/site'
import { DOCS_UPDATED, groups, pageBySlug, pages } from '../docs/content'
import Blocks from '../docs/Blocks'
import { search } from '../docs/search'
import { Wordmark } from '../components/Wordmark'
import { Link, navigate } from '../lib/router'
import { lockScroll, scrollToY, unlockScroll } from '../lib/smoothScroll'
import { ArrowLeft, ArrowRight, ArrowUpRight, CloseIcon, GitHubIcon, ListIcon, Mark, SearchIcon, XIcon } from '../components/Icons'
import { EASE } from '../components/Reveal'

/**
 * /docs and /docs/<page> — a documentation site in the usual shape: search
 * and links on top, grouped pages on the left, the article in the middle,
 * "On this page" on the right, previous/next underneath. On phones the page
 * list opens as a drawer. Content lives in src/docs/content.js.
 */

const TOP = 64 // px, height of the sticky top bar
const updated = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(DOCS_UPDATED))

// An anchor to jump to once the next page has rendered (set by search).
let pendingAnchor = null

function scrollToAnchor(id) {
  const el = document.getElementById(id)
  if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY - TOP - 24, 0.8)
}

/* --------------------------------- top bar -------------------------------- */

function IconLink({ href, label, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-full text-ink/60 transition-colors hover:bg-ink/[0.06] hover:text-ink"
    >
      {children}
    </a>
  )
}

function TopBar({ onMenu, onSearch }) {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-3 px-4 md:px-6">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open the page list"
          className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-ink/[0.06] lg:hidden"
        >
          <ListIcon className="size-5" />
        </button>
        <Link to="/docs" className="flex items-center gap-2.5" aria-label={`${site.name} docs — welcome`}>
          <Mark className="h-5 w-auto" />
          <Wordmark className="h-[1.3rem]" />
          <span className="rounded-full bg-ink/[0.07] px-2 py-0.5 text-[12px] font-medium text-ink/65">Docs</span>
        </Link>

        <button
          type="button"
          onClick={onSearch}
          className="ml-auto flex h-10 cursor-pointer items-center gap-2.5 rounded-full bg-ink/[0.05] px-4 text-[0.875rem] text-ink/50 ring-1 ring-ink/8 transition-colors hover:bg-ink/[0.08] sm:w-72 md:ml-8 md:w-80"
        >
          <SearchIcon className="size-4" />
          <span className="hidden sm:inline">Search the docs</span>
          <kbd className="ml-auto hidden rounded-md bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink/45 ring-1 ring-ink/10 sm:inline">/</kbd>
        </button>

        <nav aria-label="Docs links" className="ml-auto flex items-center gap-1">
          <Link to="/" className="hidden rounded-full px-3 py-2 text-[0.875rem] font-medium text-ink/60 hover:text-ink md:inline">
            Website
          </Link>
          <Link to="/agent" className="hidden rounded-full px-3 py-2 text-[0.875rem] font-medium text-ink/60 hover:text-ink md:inline">
            Live demo
          </Link>
          <IconLink href={site.socials.github} label="GitHub">
            <GitHubIcon className="size-[18px]" />
          </IconLink>
          <IconLink href={site.socials.twitter} label="X (Twitter)">
            <XIcon className="size-4" />
          </IconLink>
          <Link
            to="/app"
            className="ml-1 hidden items-center gap-1.5 rounded-full bg-ink py-2 pl-4 pr-3 text-[0.875rem] font-medium text-paper transition-colors hover:bg-accent hover:text-ink sm:inline-flex"
          >
            Launch app
            <ArrowUpRight className="size-3.5" />
          </Link>
        </nav>
      </div>
    </header>
  )
}

/* --------------------------------- sidebar -------------------------------- */

function PageList({ slug, onNavigate }) {
  return (
    <nav aria-label="Docs pages" className="space-y-7">
      {groups.map((group) => (
        <div key={group}>
          <p className="label px-3 text-ink/45">{group}</p>
          <ul className="mt-2 space-y-0.5">
            {pages
              .filter((p) => p.group === group)
              .map((page) => {
                const active = page.slug === slug
                return (
                  <li key={page.slug}>
                    <Link
                      to={`/docs/${page.slug}`}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={`relative block rounded-lg px-3 py-2 text-[0.9375rem] transition-colors ${
                        active ? 'bg-accent/12 font-medium text-ink' : 'text-ink/65 hover:bg-ink/[0.04] hover:text-ink'
                      }`}
                    >
                      {active && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent" />}
                      {page.title}
                    </Link>
                  </li>
                )
              })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function Drawer({ open, slug, onClose }) {
  useEffect(() => {
    if (!open) return undefined
    lockScroll()
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      unlockScroll()
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Docs pages"
            className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,86vw)] flex-col bg-paper shadow-2xl lg:hidden"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <div className="flex h-16 items-center justify-between border-b border-ink/10 px-4">
              <span className="font-semibold tracking-tight">{site.name} docs</span>
              <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-ink/[0.06]">
                <CloseIcon className="size-4" />
              </button>
            </div>
            <div data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-3 py-6">
              <PageList slug={slug} onNavigate={onClose} />
              <div className="mt-8 space-y-1 border-t border-ink/10 px-3 pt-6 text-[0.9375rem]">
                <Link to="/app" onClick={onClose} className="block py-1.5 font-medium">Launch app</Link>
                <Link to="/agent" onClick={onClose} className="block py-1.5 text-ink/65">Live demo</Link>
                <Link to="/" onClick={onClose} className="block py-1.5 text-ink/65">Website</Link>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

/* ------------------------------ on this page ------------------------------ */

function OnThisPage({ slug }) {
  const [headings, setHeadings] = useState([])
  const [active, setActive] = useState(null)

  useEffect(() => {
    const els = [...document.querySelectorAll('article [data-toc]')]
    setHeadings(els.map((el) => ({ id: el.id, text: el.textContent.replace(/#$/, '').trim() })))
    setActive(els[0]?.id ?? null)
    if (!els.length) return undefined
    const visible = new Set()
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)))
        const first = els.find((el) => visible.has(el.id))
        if (first) setActive(first.id)
      },
      { rootMargin: `-${TOP + 8}px 0px -65% 0px` },
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [slug])

  if (!headings.length) return null
  return (
    <nav aria-label="On this page">
      <p className="label text-ink/45">On this page</p>
      <ul className="mt-3 space-y-1 border-l border-ink/10">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              onClick={(event) => {
                event.preventDefault()
                scrollToAnchor(h.id)
              }}
              className={`-ml-px block border-l-2 py-1 pl-4 text-[0.875rem] leading-snug transition-colors ${
                active === h.id ? 'border-accent font-medium text-ink' : 'border-transparent text-ink/55 hover:text-ink'
              }`}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/* --------------------------------- search --------------------------------- */

function SearchDialog({ open, onClose, slug }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const results = useMemo(() => search(query), [query])
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    lockScroll()
    setQuery('')
    setActive(0)
    requestAnimationFrame(() => inputRef.current?.focus())
    return unlockScroll
  }, [open])

  const go = (result) => {
    onClose()
    if (result.slug === slug) {
      if (result.anchor) scrollToAnchor(result.anchor)
      else scrollToY(0)
    } else {
      pendingAnchor = result.anchor
      navigate(`/docs/${result.slug}`)
    }
  }

  const onKeyDown = (event) => {
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(results.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault()
      go(results[active])
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/40 px-4 pt-[12vh] backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onPointerDown={(event) => event.target === event.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search the docs"
            initial={{ y: 12, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 8, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="w-full max-w-xl overflow-hidden rounded-[1.5rem] bg-paper shadow-2xl ring-1 ring-ink/10"
          >
            <div className="flex items-center gap-3 border-b border-ink/10 px-5">
              <SearchIcon className="size-5 shrink-0 text-ink/40" />
              <input
                ref={inputRef}
                type="search"
                role="combobox"
                aria-expanded={results.length > 0}
                aria-controls="docs-search-results"
                aria-activedescendant={results[active] ? `docs-result-${active}` : undefined}
                aria-label="Search the docs"
                placeholder="Search the docs…"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActive(0)
                }}
                onKeyDown={onKeyDown}
                className="h-14 flex-1 bg-transparent text-[1rem] outline-none placeholder:text-ink/40"
              />
              <kbd className="rounded-md px-1.5 py-0.5 font-mono text-[11px] text-ink/45 ring-1 ring-ink/10">Esc</kbd>
            </div>
            <ul id="docs-search-results" role="listbox" data-lenis-prevent className="max-h-[50vh] overflow-y-auto overscroll-contain p-2">
              {query && results.length === 0 && <li className="px-4 py-8 text-center text-[0.9375rem] text-ink/50">No results for “{query}”.</li>}
              {!query && <li className="px-4 py-6 text-center text-[0.875rem] text-ink/45">Search pages and sections — try “creator fees” or “wash trading”.</li>}
              {results.map((result, i) => (
                <li
                  key={`${result.slug}-${result.anchor}`}
                  id={`docs-result-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onPointerMove={() => setActive(i)}
                  onClick={() => go(result)}
                  className={`cursor-pointer rounded-xl px-4 py-3 ${i === active ? 'bg-accent/12' : ''}`}
                >
                  <p className="text-[12px] text-ink/45">
                    {result.group} · {result.page}
                  </p>
                  <p className="mt-0.5 font-medium">{result.title}</p>
                  {result.snippet && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink/55">{result.snippet}</p>}
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ---------------------------------- page ---------------------------------- */

function PrevNext({ slug }) {
  const i = pages.findIndex((p) => p.slug === slug)
  const prev = pages[i - 1]
  const next = pages[i + 1]
  return (
    <nav aria-label="Previous and next page" className="mt-12 grid gap-4 sm:grid-cols-2">
      {prev ? (
        <Link to={`/docs/${prev.slug}`} className="group rounded-2xl p-5 ring-1 ring-ink/10 transition-colors hover:ring-ink/30">
          <p className="flex items-center gap-1.5 text-[13px] text-ink/50">
            <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" /> Previous
          </p>
          <p className="mt-1 font-semibold tracking-tight">{prev.title}</p>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={`/docs/${next.slug}`} className="group rounded-2xl p-5 text-right ring-1 ring-ink/10 transition-colors hover:ring-ink/30">
          <p className="flex items-center justify-end gap-1.5 text-[13px] text-ink/50">
            Next <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </p>
          <p className="mt-1 font-semibold tracking-tight">{next.title}</p>
        </Link>
      )}
    </nav>
  )
}

export default function Docs({ path }) {
  // /safety used to be its own page; it now lives in the docs.
  const slug = path === '/safety' ? 'safety' : path.split('/')[2] || 'welcome'
  const page = pageBySlug[slug] ?? pageBySlug.welcome
  const [menu, setMenu] = useState(false)
  const [searching, setSearching] = useState(false)
  const closeMenu = useCallback(() => setMenu(false), [])
  const closeSearch = useCallback(() => setSearching(false), [])

  // Keyboard: "/" or Ctrl/⌘+K opens search.
  useEffect(() => {
    const onKey = (event) => {
      const typing = /input|textarea|select/i.test(event.target.tagName)
      if ((event.key === '/' && !typing) || (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey))) {
        event.preventDefault()
        setSearching(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Jump to a section: from search, or from a #link in the address on arrival.
  useEffect(() => {
    const anchor = pendingAnchor ?? (window.location.hash ? decodeURIComponent(window.location.hash.slice(1)) : null)
    pendingAnchor = null
    if (anchor) requestAnimationFrame(() => scrollToAnchor(anchor))
  }, [slug])

  useEffect(() => {
    document.title = `${page.title} — ${site.name} docs`
  }, [page.title])

  return (
    <div className="relative min-h-svh bg-paper">
      <TopBar onMenu={() => setMenu(true)} onSearch={() => setSearching(true)} />
      <Drawer open={menu} slug={page.slug} onClose={closeMenu} />
      <SearchDialog open={searching} onClose={closeSearch} slug={page.slug} />

      <div className="mx-auto grid max-w-[90rem] lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)_14rem]">
        <aside className="hidden border-r border-ink/10 lg:block">
          <div data-lenis-prevent className="sticky top-16 h-[calc(100svh-4rem)] overflow-y-auto overscroll-contain px-4 py-8">
            <PageList slug={page.slug} />
          </div>
        </aside>

        <main id="docs" className="min-w-0 px-5 pb-24 pt-10 md:px-10 md:pt-14">
          <article key={page.slug} className="mx-auto max-w-[46rem]">
            <p className="label text-accent-deep">{page.group}</p>
            <h1 className="mt-3 text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-[1.1] tracking-tight">{page.title}</h1>
            <p className="mt-4 text-[1.1875rem] leading-relaxed text-ink/60">{page.description}</p>
            <hr className="my-9 border-ink/10" />
            <Blocks blocks={page.blocks} />
            <p className="mt-14 text-[13px] text-ink/45">Last updated {updated}</p>
            <PrevNext slug={page.slug} />
          </article>
        </main>

        <aside className="hidden xl:block">
          <div className="sticky top-16 px-6 py-14">
            <OnThisPage slug={page.slug} />
          </div>
        </aside>
      </div>

      <footer className="border-t border-ink/10">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-4 px-5 py-8 text-[0.875rem] text-ink/55 md:px-10">
          <span className="flex items-center gap-2.5 text-ink">
            <Mark className="h-4 w-auto" /> <Wordmark className="h-4" /> · Self-learning market making
          </span>
          <span className="flex items-center gap-5">
            <a href={site.socials.github} target="_blank" rel="noopener noreferrer" className="hover:text-ink">GitHub</a>
            <a href={site.socials.twitter} target="_blank" rel="noopener noreferrer" className="hover:text-ink">X</a>
            <Link to="/" className="hover:text-ink">Website</Link>
          </span>
        </div>
      </footer>
    </div>
  )
}
