import { Fragment } from 'react'
import { Link } from '../lib/router'
import { ArrowRight, ArrowUpRight, CheckIcon } from '../components/Icons'
import { slugify } from './content'

/* --------------------------------- inline --------------------------------- */

// **bold**, `code`, [label](href) — nothing else, on purpose.
const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g

function DocLink({ href, children }) {
  const external = /^https?:\/\//.test(href)
  const className = 'font-medium text-ink underline decoration-accent decoration-2 underline-offset-4 hover:decoration-ink'
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
        <ArrowUpRight className="ml-0.5 inline size-3.5 align-baseline" />
      </a>
    )
  }
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  )
}

export function Inline({ text }) {
  return text.split(TOKEN).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`'))
      return (
        <code key={i} className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[0.88em] text-ink">
          {part.slice(1, -1)}
        </code>
      )
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (link) return <DocLink key={i} href={link[2]}>{link[1]}</DocLink>
    return <Fragment key={i}>{part}</Fragment>
  })
}

/** Plain text of an inline string (for search and headings). */
export const plain = (text) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

/* --------------------------------- blocks --------------------------------- */

const HINT = {
  info: { box: 'bg-wash/70 ring-accent/30', bar: 'bg-accent', label: 'Note' },
  success: { box: 'bg-accent/10 ring-accent/30', bar: 'bg-accent-deep', label: 'Good to know' },
  warning: { box: 'bg-secondary/10 ring-secondary/30', bar: 'bg-secondary', label: 'Heads up' },
}

function Block({ block }) {
  if (block.h2) {
    const id = slugify(plain(block.h2))
    return (
      <h2 id={id} data-toc className="group mt-14 scroll-mt-24 text-2xl font-semibold tracking-tight first:mt-0">
        <a href={`#${id}`} className="relative">
          {plain(block.h2)}
          <span aria-hidden className="absolute -left-5 text-ink/25 opacity-0 transition-opacity group-hover:opacity-100">
            #
          </span>
        </a>
      </h2>
    )
  }
  if (block.h3) {
    return (
      <h3 id={slugify(plain(block.h3))} className="mt-9 scroll-mt-24 text-lg font-semibold tracking-tight">
        {plain(block.h3)}
      </h3>
    )
  }
  if (block.p) {
    return (
      <p className="mt-4 leading-[1.75] text-ink/75">
        <Inline text={block.p} />
      </p>
    )
  }
  if (block.list) {
    return (
      <ul className="mt-4 space-y-2.5">
        {block.list.map((item) => (
          <li key={item} className="flex gap-3 leading-[1.7] text-ink/75">
            <span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-accent" />
            <span>
              <Inline text={item} />
            </span>
          </li>
        ))}
      </ul>
    )
  }
  if (block.steps) {
    return (
      <ol className="mt-6 space-y-0">
        {block.steps.map((step, i) => (
          <li key={step.title} className="relative flex gap-5 pb-7 last:pb-0">
            {/* the connecting line between numbers */}
            {i < block.steps.length - 1 && <span aria-hidden className="absolute left-[15px] top-9 bottom-0 w-px bg-ink/12" />}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-mono text-[13px] text-accent">{i + 1}</span>
            <div className="pt-1">
              <p className="font-semibold tracking-tight">{step.title}</p>
              <p className="mt-1 leading-[1.7] text-ink/70">
                <Inline text={step.text} />
              </p>
            </div>
          </li>
        ))}
      </ol>
    )
  }
  if (block.hint) {
    const tone = HINT[block.tone ?? 'info']
    return (
      <aside className={`relative mt-6 overflow-hidden rounded-2xl px-5 py-4 pl-6 ring-1 ${tone.box}`}>
        <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${tone.bar}`} />
        <p className="label text-ink/55">{block.title ?? tone.label}</p>
        <p className="mt-1.5 leading-[1.7] text-ink/80">
          <Inline text={block.hint} />
        </p>
      </aside>
    )
  }
  if (block.table) {
    return (
      <div className="mt-6 overflow-x-auto rounded-2xl ring-1 ring-ink/10" data-lenis-prevent>
        <table className="w-full min-w-[32rem] text-left text-[0.9375rem]">
          <thead className="bg-ink/[0.03]">
            <tr>
              {block.table.head.map((h) => (
                <th key={h} className="px-4 py-3 font-semibold tracking-tight">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.table.rows.map((row) => (
              <tr key={row.join('|')} className="border-t border-ink/8 align-top">
                {row.map((cell, i) => (
                  <td key={i} className={`px-4 py-3 leading-[1.6] ${i === 0 ? 'font-medium text-ink' : 'text-ink/70'}`}>
                    <Inline text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  if (block.cards) {
    return (
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {block.cards.map((card) => (
          <Link
            key={card.title}
            to={card.to}
            className="group rounded-2xl bg-paper p-5 ring-1 ring-ink/10 transition-all duration-300 hover:-translate-y-0.5 hover:ring-ink/30"
          >
            <p className="flex items-center justify-between gap-3 font-semibold tracking-tight">
              {card.title}
              <ArrowRight className="size-4 shrink-0 text-ink/40 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-ink" />
            </p>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink/60">{card.text}</p>
          </Link>
        ))}
      </div>
    )
  }
  if (block.code) return <CodeBlock code={block.code} lang={block.lang} />
  return null
}

function CodeBlock({ code, lang }) {
  const copy = (event) => {
    navigator.clipboard?.writeText(code)
    const button = event.currentTarget
    button.dataset.copied = 'true'
    setTimeout(() => delete button.dataset.copied, 1500)
  }
  return (
    <div className="group mt-6 overflow-hidden rounded-2xl bg-ink text-paper">
      <div className="flex items-center justify-between border-b border-paper/10 px-4 py-2">
        <span className="label text-paper/45">{lang ?? 'code'}</span>
        <button
          type="button"
          onClick={copy}
          className="peer cursor-pointer rounded-md px-2 py-1 text-[12px] text-paper/60 hover:bg-paper/10 hover:text-paper data-[copied]:text-accent"
        >
          <span className="[[data-copied]_&]:hidden">Copy</span>
          <span className="hidden items-center gap-1 [[data-copied]_&]:inline-flex">
            <CheckIcon className="size-3" /> Copied
          </span>
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed" data-lenis-prevent>
        <code>{code}</code>
      </pre>
    </div>
  )
}

export default function Blocks({ blocks }) {
  return blocks.map((block, i) => <Block key={i} block={block} />)
}
