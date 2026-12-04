import { site } from '../config/site'
import { ArrowUpRight } from './Icons'
import Magnetic from './Magnetic'

const tones = {
  // on paper
  ink: {
    shell: 'bg-ink text-paper',
    sweep: 'bg-accent',
    hoverText: 'group-hover:text-ink',
    puck: 'bg-accent text-ink group-hover:bg-ink group-hover:text-accent',
  },
  // on ink
  accent: {
    shell: 'bg-accent text-ink',
    sweep: 'bg-paper',
    hoverText: '',
    puck: 'bg-ink text-accent',
  },
}

const sizes = {
  md: { shell: 'h-12 pl-5 pr-1.5 text-[0.9375rem]', puck: 'size-9', icon: 'size-4' },
  lg: { shell: 'h-16 pl-8 pr-2 text-lg', puck: 'size-12', icon: 'size-5' },
}

/** The one buy link. Target and ticker come from src/config/site.js. */
export default function BuyButton({ tone = 'ink', size = 'md', className = '' }) {
  const t = tones[tone]
  const s = sizes[size]

  return (
    <Magnetic className={className}>
      <a
        href={site.buyUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`group relative inline-flex items-center gap-4 overflow-hidden rounded-full font-medium tracking-tight ${t.shell} ${s.shell}`}
      >
        <span
          aria-hidden
          className={`absolute inset-0 origin-bottom scale-y-0 rounded-full transition-transform duration-500 ease-expo group-hover:scale-y-100 ${t.sweep}`}
        />
        <span className={`relative transition-colors duration-300 ${t.hoverText}`}>
          Buy ${site.ticker}
        </span>
        <span
          className={`relative grid place-items-center overflow-hidden rounded-full transition-colors duration-300 ${t.puck} ${s.puck}`}
        >
          <ArrowUpRight
            className={`${s.icon} transition-transform duration-500 ease-expo group-hover:translate-x-[160%] group-hover:-translate-y-[160%]`}
          />
          <ArrowUpRight
            className={`${s.icon} absolute -translate-x-[160%] translate-y-[160%] transition-transform duration-500 ease-expo group-hover:translate-x-0 group-hover:translate-y-0`}
          />
        </span>
      </a>
    </Magnetic>
  )
}
