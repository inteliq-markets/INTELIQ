import { useRef, useState } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { site } from '../config/site'
import { useFitText } from '../hooks/useFitText'
import { ArrowRight, ArrowUpRight, GitHubIcon, Mark, XIcon } from '../components/Icons'
import { Link } from '../lib/router'
import Parallax from '../components/Parallax'
import Reveal, { MaskLine } from '../components/Reveal'
import SectionLabel from '../components/SectionLabel'

// X is the only social channel; GitHub is where the code lives.
const socials = [
  { label: 'X (Twitter)', href: site.socials.twitter, Icon: XIcon },
  { label: 'GitHub', href: site.socials.github, Icon: GitHubIcon },
]

function SocialRow({ label, href, Icon }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative flex items-center justify-between overflow-hidden border-b border-paper/15 py-6"
    >
      <span
        aria-hidden
        className="absolute inset-0 origin-bottom scale-y-0 bg-accent transition-transform duration-500 ease-expo group-hover:scale-y-100"
      />
      <span className="relative flex items-center gap-4 text-2xl font-medium tracking-tight transition-all duration-500 ease-expo group-hover:translate-x-4 group-hover:text-ink md:text-3xl">
        <Icon className="size-5 md:size-6" />
        {label}
      </span>
      <ArrowUpRight className="relative size-6 transition-all duration-500 ease-expo group-hover:-translate-x-4 group-hover:rotate-45 group-hover:text-ink" />
    </a>
  )
}

export default function Footer({ index = '05' }) {
  const ref = useRef(null)
  const { boxRef, textRef } = useFitText({ maxHeightRatio: 0.5 })
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const wordY = useTransform(scrollYProgress, [0, 1], ['45%', '0%'])
  const wordOpacity = useTransform(scrollYProgress, [0.3, 1], [0, 1])

  // Animated backdrop: a drifting grid, and a glow that follows the pointer
  // (it idles top-right until a mouse shows up).
  const gx = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 })
  const gy = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 })
  const [tracking, setTracking] = useState(false)
  const onPointerMove = (event) => {
    if (event.pointerType !== 'mouse') return
    const rect = ref.current.getBoundingClientRect()
    gx.set(event.clientX - rect.left)
    gy.set(event.clientY - rect.top)
    setTracking(true)
  }
  const gridY = useTransform(scrollYProgress, [0, 1], [-120, 0])

  return (
    <footer
      ref={ref}
      id="buy"
      onPointerMove={onPointerMove}
      className="relative overflow-hidden bg-ink text-paper"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]">
        <motion.div style={{ y: gridY }} className="absolute -inset-[144px]">
          <div className="bg-grid-light absolute inset-0 animate-grid-drift" />
        </motion.div>
      </div>
      <motion.div
        aria-hidden
        style={tracking ? { x: gx, y: gy } : undefined}
        className={`pointer-events-none absolute size-[46rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-accent)_17%,transparent),transparent)] ${
          tracking ? '-left-[23rem] -top-[23rem]' : '-right-40 -top-40 animate-glow-b'
        }`}
      />

      <div className="relative mx-auto max-w-[105rem] px-5 pt-20 md:px-10 md:pt-32">
        <SectionLabel index={index}>Get started</SectionLabel>

        <div className="mt-10 grid gap-x-10 gap-y-14 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="display text-[clamp(4rem,11vw,11.5rem)]">
              <MaskLine>Stay</MaskLine>
              <MaskLine delay={0.08}>
                <span className="text-accent">liquid.</span>
              </MaskLine>
            </h2>
            <Reveal delay={0.15}>
              <Link to="/app" className="group mt-10 inline-flex items-center gap-2 text-[1rem] font-medium text-paper/80 underline decoration-paper/30 underline-offset-4 hover:text-paper hover:decoration-paper">
                Watch the agent live
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
          </div>

          <Parallax speed={0.45} from={1024} className="lg:col-span-5 lg:pt-6">
            <Reveal delay={0.1}>
              <p className="label opacity-55">Follow along</p>
              <div className="mt-4 border-t border-paper/15">
                {socials.map((social) => (
                  <SocialRow key={social.label} {...social} />
                ))}
              </div>
            </Reveal>
          </Parallax>
        </div>

        <div className="mt-20 flex flex-wrap items-start justify-between gap-6 border-t border-paper/15 pt-6 text-[13px] text-paper/55 md:mt-28">
          <span className="flex items-center gap-2.5 text-paper">
            <Mark dark className="h-4 w-auto" />
            {site.name} · Self-learning market making
          </span>
          <p className="max-w-[62ch] leading-relaxed">
            ${site.ticker} is a crypto token. {site.name}, the agent, is a concept in development — not a
            deployed or audited system, and it does not promise price appreciation. Nothing on this
            page is financial advice. Token prices are volatile and you can lose everything you put
            in — only use money you can afford to lose.
          </p>
          <span>© {new Date().getFullYear()} {site.name}</span>
        </div>
      </div>

      {/* outlined wordmark rising from the bottom edge */}
      <div aria-hidden className="relative mx-auto mt-10 w-full max-w-[105rem] px-5 pb-24 md:px-10 md:pb-28">
        <div ref={boxRef}>
          <motion.span
            ref={textRef}
            style={{ y: wordY, opacity: wordOpacity }}
            className="display text-outline inline-block whitespace-nowrap text-[22vw]"
          >
            {site.name}
          </motion.span>
        </div>
      </div>
    </footer>
  )
}
