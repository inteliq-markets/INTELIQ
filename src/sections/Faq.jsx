import { useId, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { site } from '../config/site'
import { faq } from '../data/faq'
import { Link } from '../lib/router'
import { ArrowRight } from '../components/Icons'
import Reveal, { EASE, MaskLine } from '../components/Reveal'
import SectionBackground from '../components/SectionBackground'
import SectionLabel from '../components/SectionLabel'

/** One question: a button that opens and closes its answer. */
function Item({ item, open, onToggle }) {
  const id = useId()
  return (
    <li className="border-b border-ink/12">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-answer`}
          id={`${id}-question`}
          onClick={onToggle}
          className="group flex w-full cursor-pointer items-center justify-between gap-6 py-6 text-left md:py-7"
        >
          <span className="text-xl font-semibold tracking-tight transition-colors group-hover:text-ink/70 md:text-2xl">{item.q}</span>
          {/* plus that turns into a minus */}
          <span
            aria-hidden
            className={`relative grid size-10 shrink-0 place-items-center rounded-full transition-colors duration-300 ${
              open ? 'bg-ink text-accent' : 'bg-ink/[0.06] group-hover:bg-ink/12'
            }`}
          >
            <span className="absolute h-0.5 w-3.5 rounded-full bg-current" />
            <span className={`absolute h-3.5 w-0.5 rounded-full bg-current transition-transform duration-300 ease-expo ${open ? 'scale-y-0' : ''}`} />
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-answer`}
            role="region"
            aria-labelledby={`${id}-question`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="overflow-hidden"
          >
            <p className="max-w-[68ch] pb-7 pr-16 text-[1rem] leading-relaxed text-ink/70">{item.a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

/** Home page FAQ — the questions live in src/data/faq.js. */
export default function Faq() {
  const [open, setOpen] = useState(() => new Set([0]))
  const toggle = (i) =>
    setOpen((current) => {
      const next = new Set(current)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  return (
    <section id="faq" data-thread-cross="60" className="relative overflow-clip px-5 pb-36 pt-28 md:px-10 md:pb-48 md:pt-40">
      <SectionBackground className="bg-paper" pattern="cross" />
      <div className="relative mx-auto grid max-w-[105rem] gap-x-16 gap-y-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <SectionLabel index="06">FAQ</SectionLabel>
            <h2 className="display mt-8 text-[clamp(3.25rem,7vw,6.5rem)]">
              <MaskLine>Questions,</MaskLine>
              <MaskLine delay={0.08}>
                <span className="text-accent">answered.</span>
              </MaskLine>
            </h2>
            <Reveal className="mt-8 max-w-[36ch] text-[1rem] leading-relaxed text-ink/65">
              <p>
                Something else on your mind? Ask us on{' '}
                <a
                  href={site.socials.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-ink underline decoration-ink/25 underline-offset-4 hover:decoration-ink"
                >
                  X
                </a>{' '}
                — or read exactly what {site.name} will never do.
              </p>
              <Link
                to="/docs/safety"
                className="group mt-5 inline-flex items-center gap-2 font-medium text-ink underline decoration-ink/25 underline-offset-4 hover:decoration-ink"
              >
                The safety rules
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
          </div>
        </div>

        <Reveal delay={0.1} className="lg:col-span-8">
          <ul className="border-t border-ink/12">
            {faq.map((item, i) => (
              <Item key={item.q} item={item} open={open.has(i)} onToggle={() => toggle(i)} />
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  )
}
