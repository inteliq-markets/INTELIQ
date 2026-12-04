import { site } from '../config/site'
import { phases } from '../data/roadmap'
import { Link } from '../lib/router'
import { ArrowRight, CheckIcon } from '../components/Icons'
import Reveal, { MaskLine } from '../components/Reveal'
import SectionBackground from '../components/SectionBackground'
import SectionLabel from '../components/SectionLabel'

const BADGE = {
  done: { text: 'Done', className: 'bg-ink text-paper' },
  now: { text: 'We are here', className: 'bg-accent text-ink' },
  next: { text: 'Next', className: 'bg-ink/[0.07] text-ink/65' },
  soon: { text: 'Coming soon', className: 'bg-accent/15 text-accent-deep ring-1 ring-accent/40' },
}

/** Overview section for creators: training on our own token now, a version for other developers coming soon, and the roadmap. */
export default function Creators() {
  return (
    <section id="creators" data-thread-cross="80" className="relative overflow-clip px-5 pb-36 pt-28 md:px-10 md:pb-48 md:pt-40">
      <SectionBackground className="bg-wash" pattern="dots" />
      <div className="relative mx-auto max-w-[105rem]">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <SectionLabel index="05">For creators</SectionLabel>
            <h2 className="display mt-8 text-[clamp(3.25rem,8.5vw,8.5rem)]">
              <MaskLine>For your token,</MaskLine>
              <MaskLine delay={0.08}>
                <span className="text-accent">coming soon.</span>
              </MaskLine>
            </h2>
          </div>
          <Reveal className="max-w-[42ch]">
            <p className="text-[1.0625rem] leading-relaxed text-ink/65">
              Right now {site.name} is training on one token only: our own, on {site.launchpad}. It learns from every
              move it makes there while we keep improving it. The version for other creators and developers comes out
              once it’s ready.
            </p>
            <Link
              to="/app"
              className="group mt-6 inline-flex items-center gap-2 rounded-full bg-ink py-3.5 pl-6 pr-5 text-[1rem] font-medium tracking-tight text-paper transition-colors duration-300 hover:bg-accent hover:text-ink"
            >
              Watch the agent live
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>

        <div className="mt-20 flex items-center gap-4">
          <p className="label text-ink/55">Roadmap</p>
          <span aria-hidden className="h-px flex-1 bg-ink/15" />
        </div>

        <ol className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {phases.map((phase, i) => {
            const badge = BADGE[phase.status] ?? BADGE.next
            const now = phase.status === 'now'
            return (
              <Reveal
                key={phase.n}
                as="li"
                delay={i * 0.08}
                className={`flex flex-col rounded-[1.75rem] p-8 ${now ? 'bg-ink text-paper shadow-[0_30px_70px_-35px_color-mix(in_srgb,var(--color-ink)_70%,transparent)]' : 'bg-paper/80 ring-1 ring-ink/10'}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <span className={`display text-6xl ${now ? 'text-accent' : phase.status === 'done' ? 'text-ink' : 'text-ink/25'}`}>{phase.n}</span>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${badge.className}`}>
                    {phase.status === 'done' && <CheckIcon className="size-3" />}
                    {now && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-ink" />}
                    {badge.text}
                  </span>
                </div>
                <p className="mt-8 text-2xl font-semibold tracking-tight">{phase.title}</p>
                <p className={`mt-3 text-[0.9375rem] leading-relaxed ${now ? 'text-paper/70' : 'text-ink/65'}`}>{phase.body}</p>
              </Reveal>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
