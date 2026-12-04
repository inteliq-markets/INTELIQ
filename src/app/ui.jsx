import { Component, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { EASE } from '../components/Reveal'
import { txUrl } from '../config/site'
import { clamp, toNum } from './lib/format'

/**
 * A titled title: "Market · KNTQ / MONTRA on Montra" reads as the name ("Market")
 * and, quieter beside it, the rest. Only how it looks changes, never the words.
 */
function PanelTitle({ title }) {
  if (typeof title !== 'string' || !title.includes(' · ')) return title
  const [head, ...rest] = title.split(' · ')
  return (
    <>
      {head}
      <span className="font-medium text-ink/45"> · {rest.join(' · ')}</span>
    </>
  )
}

/** A card on the app page: the same card as the rest of the site. */
export function Panel({ title, aside, className = '', children }) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-[1.75rem] bg-paper/90 p-6 shadow-[0_24px_60px_-40px_color-mix(in_srgb,var(--color-ink)_45%,transparent)] ring-1 ring-ink/10 backdrop-blur-md md:p-8 ${className}`}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 className="text-[20px] font-semibold tracking-tight">
          <PanelTitle title={title} />
        </h2>
        {aside}
      </header>
      <div className="mt-6 flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  )
}

export function Chip({ chip }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-medium tabular-nums ${chip[1]}`}>
      {chip[0]}
    </span>
  )
}

export function Meter({ value, tone = 'bg-ink' }) {
  return (
    <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
      <motion.span
        className={`absolute inset-y-0 left-0 rounded-full ${tone}`}
        initial={false}
        animate={{ width: `${clamp(value * 100, 0, 100)}%` }}
        transition={{ duration: 0.6, ease: EASE }}
      />
    </span>
  )
}

/** The current time, refreshed every `ms`: for "x s ago" clocks. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

const CONN = {
  connecting: { text: 'Connecting…', dot: 'bg-ink/50' },
  live: { text: 'Live', dot: 'bg-accent', ping: true },
  polling: { text: 'Updating every 10 s', dot: 'bg-ink' },
  paused: { text: 'Paused while the tab is hidden', dot: 'bg-ink/50' },
  error: { text: 'Can’t reach the agent · retrying', dot: 'bg-secondary' },
}

export function ConnBadge({ conn }) {
  const c = CONN[conn] ?? CONN.connecting
  return (
    <span className="caption flex items-center gap-2.5" role="status">
      <span className="relative grid size-2 place-items-center">
        {c.ping && <span className="absolute size-2 animate-ping-slow rounded-full bg-accent" />}
        <span className={`size-1.5 rounded-full ${c.dot}`} />
      </span>
      {c.text}
    </span>
  )
}

/** Accent for a gain, grey-cyan for a loss, nothing for no number. */
export function toneOf(v) {
  const n = toNum(v)
  if (!Number.isFinite(n)) return ''
  return n >= 0 ? 'text-accent-deep' : 'text-secondary'
}

/** A grid of figures: rows [{ k, v, tone? }] */
export function Stats({ rows, className = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' }) {
  return (
    <dl className={`grid gap-x-6 gap-y-4 ${className}`}>
      {rows.map((r) => (
        <div key={r.k} className="min-w-0">
          <dt className="caption text-ink/55">{r.k}</dt>
          <dd className={`mt-1.5 text-[18px] font-semibold tracking-tight tabular-nums ${r.tone ?? ''}`}>{r.v}</dd>
        </div>
      ))}
    </dl>
  )
}

function RetryLine({ error, retryInMs, onRetry, stale = false }) {
  const what = error?.kind === 'rate' ? 'Busy' : stale ? 'Couldn’t refresh' : 'Couldn’t load'
  return (
    <p role="status" className="mt-3 flex flex-wrap items-center gap-3 text-[13px] text-ink/60">
      <span>
        {what}: retrying in {Math.max(1, Math.round((retryInMs ?? 0) / 1000))} s.
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer rounded-full px-3 py-1 text-[13px] font-medium text-ink/80 ring-1 ring-ink/20 transition-colors hover:text-ink hover:ring-ink/50"
      >
        Retry now
      </button>
    </p>
  )
}

/**
 * A block's data, or what to say instead: loading, nothing yet (`empty`), or an error and when it
 * retries. `children` is a function, called only once there is data.
 */
export function Loaded({ resource, empty, children }) {
  const { status, error, retryInMs, reload } = resource
  if (status === 'loading') return <p className="text-[14px] text-ink/55">Loading…</p>
  if (status === 'empty') return <p className="max-w-[60ch] text-[14px] leading-relaxed text-ink/55">{empty}</p>
  if (status === 'error') return <RetryLine error={error} retryInMs={retryInMs} onRetry={reload} />
  return (
    <>
      {children()}
      {error && <RetryLine error={error} retryInMs={retryInMs} onRetry={reload} stale />}
    </>
  )
}

/** "Load more" under a paged list (usePaged). */
export function LoadMore({ list }) {
  if (!list.hasMore) return null
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={list.loadingMore}
        onClick={list.loadMore}
        className="cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium ring-1 ring-ink/20 transition-colors hover:ring-ink/50 disabled:cursor-wait disabled:opacity-60"
      >
        {list.loadingMore ? 'Loading…' : 'Load more'}
      </button>
      {list.moreError && (
        <span role="status" className="text-[13px] text-ink/55">
          Couldn’t load more. Try again.
        </span>
      )}
    </div>
  )
}

/** A table that scrolls sideways on narrow screens. head: [{ label, className? }] */
export function Table({ caption, head, minWidth = '44rem', children }) {
  return (
    <div className="-mx-2 overflow-x-auto px-2 [scrollbar-width:thin]">
      <table className="w-full text-left text-[14px]" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-ink/55">
            {head.map((h) => (
              <th key={h.label} scope="col" className={`caption pb-3 pr-4 ${h.className ?? ''}`}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function Td({ className = '', children }) {
  return <td className={`border-t border-ink/8 py-3 pr-4 align-top ${className}`}>{children}</td>
}

/** A link to a transaction on the block explorer; nothing when VITE_EXPLORER_URL is not set. */
export function TxLink({ hash, children = 'View' }) {
  const url = txUrl(hash)
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="underline decoration-ink/30 underline-offset-2 hover:decoration-ink">
      {children}
    </a>
  )
}

export function YesNo({ value }) {
  return <span className={value ? 'text-ink' : 'text-secondary'}>{value ? 'Yes' : 'No'}</span>
}

/**
 * Catches an error while a tab renders (one malformed API item, say), so it can't blank the whole
 * page: the tab says so and offers a reload. Key it by the tab, so switching tabs starts afresh.
 */
export class TabErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Panel title="Something went wrong">
        <p role="alert" className="max-w-[60ch] text-[15px] leading-relaxed text-ink/70">
          This part of the app hit an error and stopped. The other tabs still work; reloading the page usually fixes it.
        </p>
        <div className="mt-5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium ring-1 ring-ink/20 transition-colors hover:ring-ink/50"
          >
            Reload
          </button>
        </div>
      </Panel>
    )
  }
}
