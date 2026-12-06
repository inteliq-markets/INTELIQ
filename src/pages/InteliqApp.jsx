import { useEffect } from 'react'
import { motion } from 'motion/react'
import { liveEnabled } from '../api/live'
import { site } from '../config/site'
import { Link, navigate } from '../lib/router'
import { GitHubIcon, Mark } from '../components/Icons'
import { Wordmark } from '../components/Wordmark'
import { LiveProvider, useLive, useSymbols } from '../app/LiveContext'
import { ConnBadge, Panel, TabErrorBoundary, useNow } from '../app/ui'
import { ago } from '../app/lib/format'
import { agentPulse } from '../app/lib/agent'
import { TABS, appPath, parseAppPath, titleFor } from '../app/lib/tabs'
import LiveTab from '../app/tabs/LiveTab'
import ResultsTab from '../app/tabs/ResultsTab'
import LearningTab from '../app/tabs/LearningTab'
import SafetyTab from '../app/tabs/SafetyTab'
import MarketTab from '../app/tabs/MarketTab'

// tab id → its view. A tab without one is left out of the strip, and its address opens Live.
const TAB_VIEWS = {
  live: LiveTab,
  results: ResultsTab,
  learning: LearningTab,
  safety: SafetyTab,
  market: MarketTab,
}

function TopBar() {
  return (
    <header className="relative z-30 mx-auto flex max-w-[105rem] items-center justify-between gap-4 px-4 py-5 md:px-10 md:py-6 xl:px-16">
      <div className="flex items-center gap-3">
        <Link to="/" className="flex items-center gap-2.5" aria-label={`${site.name} — back to the site`}>
          <Mark className="h-5 w-auto" />
          <Wordmark className="h-[1.3rem]" />
        </Link>
        <span aria-hidden className="text-ink/30">
          /
        </span>
        <Link to={appPath(site.ticker)} className="text-[15px] font-medium text-ink/65 hover:text-ink">
          App
        </Link>
      </div>
      <div className="flex items-center gap-2">
        <Link to="/docs" className="hidden rounded-full px-3 py-2 text-[14px] font-medium text-ink/60 hover:text-ink md:inline">
          Docs
        </Link>
        <a
          href={site.socials.github}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub"
          title="GitHub"
          className="grid size-10 place-items-center rounded-full text-ink/60 ring-1 ring-ink/15 transition-colors hover:text-ink hover:ring-ink/40"
        >
          <GitHubIcon className="size-[18px]" />
        </a>
        <Link to="/" className="rounded-full px-4 py-2 text-[14px] font-medium text-ink/65 ring-1 ring-ink/15 hover:text-ink hover:ring-ink/40">
          Back to site
        </Link>
      </div>
    </header>
  )
}

function TabStrip({ active, token }) {
  return (
    <nav aria-label="App sections" className="-mx-1 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
      <ul className="inline-flex gap-0.5 rounded-full bg-ink/[0.06] p-1">
        {TABS.filter((t) => TAB_VIEWS[t.id]).map((t) => {
          const on = t.id === active.id
          return (
            <li key={t.id}>
              <Link
                to={appPath(token, t)}
                aria-current={on ? 'page' : undefined}
                className="relative block whitespace-nowrap rounded-full px-5 py-2.5 text-[15px] font-medium tracking-tight"
              >
                {on && (
                  <motion.span
                    layoutId="app-tab"
                    className="absolute inset-0 rounded-full bg-ink"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className={`relative transition-colors duration-200 ${on ? 'text-paper' : 'text-ink/65 hover:text-ink'}`}>{t.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function StatusBar() {
  const { status, market, conn } = useLive()
  const sym = useSymbols()
  const now = useNow(1000)
  const mode = status?.mode ?? null // null until the status arrives: never guessed
  // The status changes only on snapshots and rare events; the streamed tick keeps this current.
  const pulse = agentPulse({ statusAgent: status?.agent, marketAt: market?.at, now })
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[1.75rem] bg-paper/90 px-5 py-4 shadow-[0_24px_60px_-40px_color-mix(in_srgb,var(--color-ink)_45%,transparent)] ring-1 ring-ink/10 backdrop-blur-md md:px-7">
      <ConnBadge conn={conn} />
      <span className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${mode === 'live' ? 'bg-accent/20 text-accent-deep' : 'bg-ink/[0.07] text-ink/80'}`}>
        {mode === 'live' ? 'Live trading · real orders' : mode ? 'Paper trading · no real orders' : 'Checking mode…'}
      </span>
      <span className="caption text-ink/60">
        {sym.token} / {sym.quote} · {site.launchpad} on {site.chain}
      </span>
      {status?.strategy?.active && <span className="caption text-ink/60">Strategy {status.strategy.active}</span>}
      {status && (
        <span className="caption text-ink/60">
          {pulse.alive ? 'Agent running' : 'Agent not responding'}
          {pulse.lastTickAt && ` · last tick ${ago(pulse.lastTickAt, now)}`}
        </span>
      )}
      {(status?.paused || status?.killed) && (
        <span className="ml-auto rounded-full bg-ink px-3 py-1.5 text-[13px] font-medium text-paper">{status.killed ? 'Stopped' : 'Paused'}</span>
      )}
    </div>
  )
}

/** The names an address may use for the agent's token: the site's ticker, and the pool's own symbol and address. */
function knownToken(token, status) {
  const names = [site.ticker, status?.pool?.tokenSymbol, status?.token].filter(Boolean).map((n) => String(n).toLowerCase())
  return names.includes(String(token).toLowerCase())
}

function UnknownToken({ token }) {
  return (
    <Panel title="Token not found" className="mt-6">
      <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink/70">
        {site.name} isn’t running on “{token}”. It runs on {site.ticker} today.
      </p>
      <Link to={appPath(site.ticker)} className="mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-[14px] font-medium text-paper">
        Open {site.ticker}
      </Link>
    </Panel>
  )
}

function AppBody({ tab, token }) {
  const { status } = useLive()
  const View = TAB_VIEWS[tab.id] ?? LiveTab
  // until the status arrives, any name is given the benefit of the doubt
  if (status && !knownToken(token, status)) return <UnknownToken token={token} />
  return (
    <>
      <TabStrip active={TAB_VIEWS[tab.id] ? tab : TABS[0]} token={token} />
      <StatusBar />
      <div className="mt-6">
        <TabErrorBoundary key={tab.id}>
          <View />
        </TabErrorBoundary>
      </div>
    </>
  )
}

function NotConnected() {
  return (
    <Panel title="Not connected" className="mt-6">
      <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink/70">
        The live agent isn’t connected on this deployment: <code className="font-mono text-[13px]">VITE_LIVE_API_URL</code> is not set.
      </p>
    </Panel>
  )
}

/**
 * /app/<token> and /app/<token>/<tab>: the real agent, live, in tabs. Open to
 * everyone; it only reads the agent's public API. /app and the old /app/<tab>
 * move to the same tab under the site's token, e.g. /app → /app/INTELIQ.
 */
export default function InteliqApp({ path }) {
  const parsed = parseAppPath(path)
  const { tab } = parsed
  // the site's ticker in its own spelling: /app/inteliq → /app/INTELIQ
  const canonical = !parsed.token || parsed.token.toLowerCase() === site.ticker.toLowerCase() ? site.ticker : parsed.token
  const token = canonical
  useEffect(() => {
    if (parsed.token !== canonical) navigate(appPath(canonical, tab), { replace: true })
  }, [parsed.token, canonical, tab])
  useEffect(() => {
    document.title = titleFor(tab, token)
  }, [tab, token])
  return (
    <div className="relative min-h-svh pb-24">
      <TopBar />
      <main id="app" className="relative mx-auto max-w-[105rem] px-4 md:px-10 xl:px-16">
        <h1 className="sr-only">{titleFor(tab, token)}</h1>
        {liveEnabled ? (
          <LiveProvider>
            <AppBody tab={tab} token={token} />
          </LiveProvider>
        ) : (
          <NotConnected />
        )}
      </main>
    </div>
  )
}
