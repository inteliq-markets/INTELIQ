import { motion } from 'motion/react'
import { site } from '../config/site'
import { Link } from '../lib/router'
import Header from '../components/Header'
import { ArrowRight } from '../components/Icons'
import Reveal, { MaskLine } from '../components/Reveal'
import SectionBackground from '../components/SectionBackground'
import SectionDivider from '../components/SectionDivider'
import SectionLabel from '../components/SectionLabel'
import Footer from '../sections/Footer'
import Console from '../sections/agent/Console'
import { liveEnabled } from '../api/live'

const loop = [
  { n: '01', k: 'Observe', v: 'Price, depth, volatility, the hour’s move and suspicious trades, every minute.' },
  { n: '02', k: 'Classify', v: 'Calm, trending, thin, volatile, manipulated or unknown. Claude reads it too; the more careful read wins.' },
  { n: '03', k: 'Decide', v: 'Buy only below the band around its moving average, sell only above it, sized to the pool’s depth.' },
  { n: '04', k: 'Guard', v: 'Ten risk limits: size, impact, volume share, gaps, daily loss, drawdown. One fail blocks it.' },
  { n: '05', k: 'Learn', v: 'Every fill scored by the price 5 and 30 minutes later; better settings need a person’s approval.' },
]

/** /agent — the decision loop, running live against a simulated market. The real agent is at /app. */
export default function Agent() {
  return (
    <>
      <main>
        <motion.section initial="hidden" animate="show" className="relative overflow-clip px-5 pb-24 pt-36 md:px-10 md:pb-32 md:pt-48">
          <SectionBackground className="bg-paper" pattern="dots" />
          <Header />

          <div className="relative mx-auto max-w-[105rem]">
            <div className="flex flex-wrap items-end justify-between gap-10">
              <div>
                <SectionLabel index="01">Agent console</SectionLabel>
                <h1 className="display mt-8 text-[clamp(3.75rem,11vw,11rem)]">
                  <MaskLine>Watch it</MaskLine>
                  <MaskLine delay={0.08}>
                    <span className="text-accent">think.</span>
                  </MaskLine>
                </h1>
              </div>
              <Reveal className="max-w-[44ch]">
                <p className="text-[1.0625rem] leading-relaxed text-ink/70">
                  Below, {site.name}’s own rules run against a simulated liquidity pool: they read the
                  market, decide whether the price has moved far enough to trade, put the trade through the risk
                  limits — and mostly decide to wait.
                  Throw a whale, a sandwich or a liquidity pull at it and see what it does.
                </p>
                {liveEnabled && (
                  <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink/70">
                    This is a simulation on a made-up market.{' '}
                    <Link
                      to="/app"
                      className="group inline-flex items-center gap-1.5 font-medium underline decoration-ink/25 underline-offset-4 hover:decoration-ink"
                    >
                      Watch the real agent
                      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  </p>
                )}
                <Link
                  to="/"
                  className="group mt-6 inline-flex items-center gap-2 text-[0.9375rem] font-medium underline decoration-ink/25 underline-offset-4 hover:decoration-ink"
                >
                  Back to the overview
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              </Reveal>
            </div>

            <ol className="mt-16 grid gap-x-8 gap-y-6 border-t border-ink/15 pt-8 sm:grid-cols-2 lg:grid-cols-5">
              {loop.map((item, i) => (
                <Reveal key={item.n} as="li" delay={i * 0.06}>
                  <p className="label opacity-50">{item.n}</p>
                  <p className="mt-2 text-lg font-semibold tracking-tight">{item.k}</p>
                  <p className="mt-1.5 max-w-[30ch] text-[0.875rem] leading-relaxed text-ink/60">{item.v}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </motion.section>

        <SectionDivider from="bg-paper" to="bg-ink" />
        <Console />
      </main>
      <Footer index="03" />
    </>
  )
}
