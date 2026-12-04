import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { usePath } from './lib/router'
import { scrollToTopNow, startSmoothScroll } from './lib/smoothScroll'
import Dock from './components/Dock'
import Intro from './components/Intro'
import LivingBackground from './components/LivingBackground'
import Home from './pages/Home'

// Inner pages load on first visit, so the overview stays light.
const Agent = lazy(() => import('./pages/Agent'))
const InteliqApp = lazy(() => import('./pages/InteliqApp'))
const Docs = lazy(() => import('./pages/Docs'))

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// path → page. '/app/<tab>' and '/docs/<page>' belong to their sections;
// '/safety' (the old Safety page) opens its docs article. Anything unknown
// shows the overview. Docs sets its own title per article.
const PAGES = {
  '/': { title: 'INTELIQ — A Self-Learning Intelligence for Smarter Market Making', content: '#stats' },
  '/agent': { title: 'Live demo — INTELIQ', content: '#console', Page: Agent },
  '/app': { content: '#app' }, // the app titles each of its tabs itself
  '/docs': { content: '#docs' },
}

const within = (path, base) => path === base || path.startsWith(`${base}/`)
const pageFor = (path) => {
  if (within(path, '/app')) return '/app'
  if (within(path, '/docs') || path === '/safety') return '/docs'
  return PAGES[path] ? path : '/'
}

export default function App() {
  const path = usePath()
  const page = pageFor(path)
  const { Page } = PAGES[page]

  // The intro plays once, and only when a visit starts on the overview; it is
  // skipped entirely for visitors who ask for reduced motion.
  const [skipIntro] = useState(() => prefersReducedMotion() || page !== '/')
  const [ready, setReady] = useState(skipIntro)
  const onIntroDone = useCallback(() => setReady(true), [])

  useEffect(() => startSmoothScroll(), [])

  // A new page starts at the top.
  const lastPath = useRef(path)
  useEffect(() => {
    if (path === lastPath.current) return
    lastPath.current = path
    scrollToTopNow()
  }, [path])

  // Keep the address bar clean: drop any #section left in the URL (from an old
  // link or bookmark). Navigation here scrolls without touching the address.
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

  useEffect(() => {
    if (PAGES[page].title) document.title = PAGES[page].title
  }, [page])

  return (
    <MotionConfig reducedMotion="user">
      {!skipIntro && <Intro onDone={onIntroDone} />}
      <a
        href={PAGES[page].content}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>

      <LivingBackground />

      {/* overflow-x-clip (not hidden) so pinned sections can stay sticky */}
      <div key={page} className="overflow-x-clip">
        <Suspense fallback={<div className="min-h-svh" />}>
          {page === '/' && <Home ready={ready} />}
          {page === '/app' && <InteliqApp path={path} />}
          {page === '/docs' && <Docs path={path} />}
          {Page && (
            <div className="relative isolate">
              <Page />
            </div>
          )}
        </Suspense>
      </div>

      {/* the app and the docs have their own navigation */}
      {page !== '/app' && page !== '/docs' && <Dock ready={ready} page={page} />}
    </MotionConfig>
  )
}
