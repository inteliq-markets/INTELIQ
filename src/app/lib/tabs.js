/** The app's tabs and their addresses. Pure, so `node --test` runs its tests. */

export const TABS = [
  { id: 'live', path: '/app', label: 'Live' },
  { id: 'results', path: '/app/results', label: 'Results' },
  { id: 'learning', path: '/app/learning', label: 'Learning' },
  { id: 'safety', path: '/app/safety', label: 'Safety' },
  { id: 'market', path: '/app/market', label: 'Market' },
]

/** The tab for a path under /app; any other path is Live. */
export function tabFor(path) {
  const clean = String(path ?? '').replace(/(.)\/+$/, '$1')
  return TABS.find((t) => t.path === clean) ?? TABS[0]
}

export const titleFor = (tab) => `${tab.label} — INTELIQ app`
