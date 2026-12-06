import { useSyncExternalStore } from 'react'

/**
 * A tiny path router — the site has only a handful of pages, so no library.
 *
 *   usePath()      the current path, e.g. '/' or '/agent'
 *   navigate(to)   go to a path without reloading ({ replace: true } keeps Back as it was)
 *   <Link to>      an <a> that navigates in place (new-tab clicks still work)
 *
 * Hosting: every path must serve index.html (an SPA fallback / rewrite).
 * `npm run dev` and `npm run preview` already do this.
 */

const listeners = new Set()
const notify = () => listeners.forEach((listener) => listener())

function subscribe(listener) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

// '/agent/' and '/agent' are the same page.
const current = () => window.location.pathname.replace(/(.)\/+$/, '$1') || '/'

export function usePath() {
  return useSyncExternalStore(subscribe, current, () => '/')
}

export function navigate(to, { replace = false } = {}) {
  if (to === current()) return
  // replace: fix up the address without adding a step to Back
  window.history[replace ? 'replaceState' : 'pushState'](null, '', to)
  notify()
}

export function Link({ to, onClick, ...props }) {
  return (
    <a
      href={to}
      onClick={(event) => {
        onClick?.(event)
        const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
        if (event.defaultPrevented || event.button !== 0 || modified) return
        event.preventDefault()
        navigate(to)
      }}
      {...props}
    />
  )
}
