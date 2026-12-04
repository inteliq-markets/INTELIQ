import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import { site } from '../config/site'
import { useMediaQuery } from '../hooks/useMediaQuery'
import Coin from '../components/Coin'
import Parallax from '../components/Parallax'
import Reveal from '../components/Reveal'
import SectionBackground from '../components/SectionBackground'
import SectionLabel from '../components/SectionLabel'

const statement = `${site.name} is an autonomous market maker that keeps learning from the market — liquidity, price movements, buying and selling pressure, every trade it makes. It doesn’t just make markets. It learns how to make them better.`

function Word({ children, progress, range }) {
  const opacity = useTransform(progress, range, [0.14, 1])
  return (
    <motion.span style={{ opacity }} className="inline-block whitespace-pre">
      {children}{' '}
    </motion.span>
  )
}

const notes = [
  { k: 'Not fixed rules', v: 'Traditional market-making bots run one fixed strategy. It adapts as market conditions change.' },
  { k: 'Learns from every execution', v: 'Each trade is recorded and scored by what happened next, so its decisions improve over time.' },
  { k: 'Healthier liquidity', v: 'It aims for steadier, deeper markets while managing risk — never wash volume, never price pushing.' },
]

/** Statement that inks itself in, word by word, as the reader scrolls. */
export default function Thesis() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.55'] })
  const { scrollYProgress: drift } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  // The coin drifts further on wide screens, where it has a column to itself.
  const wide = useMediaQuery('(min-width: 1024px)')
  const coinY = useTransform(drift, [0, 1], wide ? [150, -230] : [30, -30])
  const ringY = useTransform(drift, [0, 1], [-120, 220])
  const ringScale = useTransform(drift, [0, 1], [1.2, 0.8])
  const dotY = useTransform(drift, [0, 1], [320, -420])

  const words = statement.split(' ')

  return (
    <section
      id="thesis"
      data-thread-tone="dark"
      className="relative overflow-clip px-5 pb-36 pt-32 text-paper md:px-10 md:pb-56 md:pt-48"
    >
      <SectionBackground className="bg-ink" pattern="grid" tone="dark" fadeTop glow="color-mix(in srgb, var(--color-accent) 10%, transparent)" />

      {/* parallax shapes */}
      <motion.div
        aria-hidden
        style={{ y: ringY, scale: ringScale }}
        className="absolute -right-24 top-48 size-72 rounded-full border border-paper/30 md:-right-4 md:size-96"
      />
      {/* the fastest layer: a small dot that overtakes everything */}
      <motion.div
        aria-hidden
        style={{ y: dotY }}
        className="absolute right-[12%] top-1/2 size-5 rounded-full bg-paper md:right-[22%] md:size-7"
      />

      {/* --coin is the coin's diameter; the statement leaves that much room beside it */}
      <div className="relative mx-auto max-w-[105rem] [--coin:13rem] md:[--coin:16rem] lg:[--coin:16rem] xl:[--coin:19rem] 2xl:[--coin:22rem]">
        <SectionLabel index="01">The thesis</SectionLabel>

        <p
          ref={ref}
          className="mt-10 max-w-[22ch] text-[clamp(2rem,5.4vw,5.5rem)] font-medium leading-[1.02] tracking-[-0.04em] md:mt-14 lg:max-w-[min(22ch,calc(100%-var(--coin)-3.5rem))]"
        >
          <span className="sr-only">{statement}</span>
          <span aria-hidden>
            {words.map((word, i) => (
              <Word
                key={`${word}-${i}`}
                progress={scrollYProgress}
                range={[i / words.length, Math.min(1, (i + 3) / words.length)]}
              >
                {word}
              </Word>
            ))}
          </span>
        </p>

        {/* The coin: spins as the page scrolls. Beside the statement on wide
            screens, under it on narrow ones. */}
        <motion.div
          style={{ y: coinY }}
          className="mt-16 flex justify-center lg:absolute lg:right-0 lg:top-28 lg:mt-0"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.3, rotate: -50 }}
            whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ type: 'spring', stiffness: 80, damping: 13 }}
          >
            <Coin />
          </motion.div>
        </motion.div>

        <dl className="mt-20 grid gap-x-10 gap-y-8 border-t border-paper/15 pt-8 md:mt-28 md:grid-cols-3">
          {/* each note runs at its own speed, so the row staggers as it passes */}
          {notes.map((note, i) => (
            <Parallax key={note.k} speed={0.12 + i * 0.3} from={768}>
              <Reveal delay={i * 0.08}>
                <dt className="text-lg font-semibold tracking-tight">{note.k}</dt>
                <dd className="mt-2 max-w-[34ch] text-[0.9375rem] leading-relaxed text-paper/60">{note.v}</dd>
              </Reveal>
            </Parallax>
          ))}
        </dl>
      </div>
    </section>
  )
}
