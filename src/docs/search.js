import { pages, slugify } from './content'

// Plain text of an inline string — kept here too so search has no React import.
const plain = (text) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

function blockText(block) {
  if (block.p) return plain(block.p)
  if (block.list) return block.list.map(plain).join(' ')
  if (block.steps) return block.steps.map((s) => `${s.title} ${plain(s.text)}`).join(' ')
  if (block.hint) return plain(block.hint)
  if (block.table) return [...block.table.head, ...block.table.rows.flat()].map(plain).join(' ')
  if (block.cards) return block.cards.map((c) => `${c.title} ${c.text}`).join(' ')
  if (block.code) return block.code
  if (block.h3) return plain(block.h3)
  return ''
}

/**
 * One entry per page, plus one per h2 section, each with the text under it:
 * { slug, anchor, page, title, group, text }
 */
export const index = pages.flatMap((page) => {
  const entries = [{ slug: page.slug, anchor: null, page: page.title, title: page.title, group: page.group, text: page.description }]
  let current = null
  for (const block of page.blocks) {
    if (block.h2) {
      current = { slug: page.slug, anchor: slugify(plain(block.h2)), page: page.title, title: plain(block.h2), group: page.group, text: '' }
      entries.push(current)
    } else {
      const text = blockText(block)
      if (current) current.text += ` ${text}`
      else entries[0].text += ` ${text}`
    }
  }
  return entries
})

/** Best matches for a query: every word must appear; title hits rank first. */
export function search(query, limit = 8) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return index
    .map((entry) => {
      const title = entry.title.toLowerCase()
      const body = `${entry.page} ${entry.text}`.toLowerCase()
      if (!words.every((w) => title.includes(w) || body.includes(w))) return null
      const score = words.reduce((s, w) => s + (title.includes(w) ? 10 : 0) + (title.startsWith(w) ? 5 : 0) + (body.includes(w) ? 1 : 0), 0)
      return { ...entry, score, snippet: snippet(entry.text, words[0]) }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

function snippet(text, word) {
  const clean = text.trim().replace(/\s+/g, ' ')
  const at = clean.toLowerCase().indexOf(word)
  if (at < 0) return clean.slice(0, 110)
  const start = Math.max(0, at - 40)
  return `${start ? '…' : ''}${clean.slice(start, start + 120)}${start + 120 < clean.length ? '…' : ''}`
}
