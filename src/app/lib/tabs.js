/**
 * The app's tabs and their addresses: /app/<token> for Live, /app/<token>/<tab>
 * for the rest, e.g. /app/INTELIQ/results. Pure, so `node --test` runs its tests.
 */

export const TABS = [
  { id: 'live', slug: '', label: 'Live' },
  { id: 'results', slug: 'results', label: 'Results' },
  { id: 'learning', slug: 'learning', label: 'Learning' },
  { id: 'safety', slug: 'safety', label: 'Safety' },
  { id: 'market', slug: 'market', label: 'Market' },
]

const bySlug = (slug) => TABS.find((t) => t.slug && t.slug === slug)

/**
 * The token and tab an address under /app names.
 * '/app' and the old '/app/<tab>' name no token (null): the page fills in the default.
 * → { token: string | null, tab }
 */
export function parseAppPath(path) {
  const parts = String(path ?? '')
    .split('/')
    .filter(Boolean)
    .slice(1) // drop 'app'
  if (!parts.length) return { token: null, tab: TABS[0] }
  if (parts.length === 1 && bySlug(parts[0])) return { token: null, tab: bySlug(parts[0]) }
  let token = parts[0]
  try {
    token = decodeURIComponent(token)
  } catch {
    // a malformed escape: keep it as typed
  }
  const tab = parts.length === 2 ? (bySlug(parts[1]) ?? TABS[0]) : TABS[0]
  return { token, tab }
}

/** The address of a token's tab: /app/INTELIQ, /app/INTELIQ/results. */
export const appPath = (token, tab = TABS[0]) => `/app/${encodeURIComponent(token)}${tab.slug ? `/${tab.slug}` : ''}`

export const titleFor = (tab, token) => `${token ? `${token} · ` : ''}${tab.label} — INTELIQ app`
