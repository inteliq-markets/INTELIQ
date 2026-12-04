/**
 * The newest-first lists the agent's API pages as { items, next }: pass `next`
 * back as `before` for the next older page; `next` is null on the last one.
 * Pure, so `node --test` runs its tests.
 */

export const PAGED_INITIAL = { items: [], next: null, started: false }

/**
 * A fresh newest page over the items shown. An item in both is replaced by the
 * page's copy (a pending trade settles). When the page does not reach the
 * items shown and older items exist beyond it (`full`), more arrived than one
 * page holds: the page replaces the list, so the list never has a hole.
 * `reset` says so.
 */
export function prependPage(existing, page, keyOf, full) {
  const keys = new Set(page.map(keyOf))
  const overlaps = existing.some((item) => keys.has(keyOf(item)))
  if (existing.length > 0 && !overlaps && full) return { items: page, reset: true }
  return { items: [...page, ...existing.filter((item) => !keys.has(keyOf(item)))], reset: false }
}

/** An older page after the items shown; an item already shown keeps its copy. */
export function appendPage(existing, page, keyOf) {
  const keys = new Set(existing.map(keyOf))
  return [...existing, ...page.filter((item) => !keys.has(keyOf(item)))]
}

/**
 * A paged list: { items, next, started }.
 *   { type: 'first', page: { items, next }, keyOf }   the newest page, again and again
 *   { type: 'more',  page: { items, next }, keyOf }   the next older page
 */
export function pagedReducer(state, action) {
  const items = action.page?.items ?? []
  const next = action.page?.next ?? null
  switch (action.type) {
    case 'first': {
      if (!state.started || state.items.length === 0) return { items, next, started: true }
      const merged = prependPage(state.items, items, action.keyOf, next !== null)
      return { items: merged.items, next: merged.reset ? next : state.next, started: true }
    }
    case 'more':
      return { items: appendPage(state.items, items, action.keyOf), next, started: true }
    default:
      return state
  }
}
