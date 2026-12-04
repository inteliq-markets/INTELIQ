import { motion } from 'motion/react'
import Header from './Header'
import Reveal, { MaskLine } from './Reveal'
import SectionBackground from './SectionBackground'
import SectionLabel from './SectionLabel'

/**
 * The opening section of an inner page: header, label, a two-line title
 * (the second line in the accent colour) and an intro beside it.
 */
export default function PageHero({ index = '01', label, title, accent, children, after }) {
  return (
    <motion.section initial="hidden" animate="show" className="relative overflow-clip px-5 pb-20 pt-36 md:px-10 md:pb-28 md:pt-48">
      <SectionBackground className="bg-paper" pattern="dots" />
      <Header />
      <div className="relative mx-auto max-w-[105rem]">
        <div className="flex flex-wrap items-end justify-between gap-10">
          <div>
            <SectionLabel index={index}>{label}</SectionLabel>
            <h1 className="display mt-8 text-[clamp(3.5rem,10vw,10rem)]">
              <MaskLine>{title}</MaskLine>
              <MaskLine delay={0.08}>
                <span className="text-accent">{accent}</span>
              </MaskLine>
            </h1>
          </div>
          <Reveal className="max-w-[46ch] text-[1.0625rem] leading-relaxed text-ink/70">{children}</Reveal>
        </div>
        {after}
      </div>
    </motion.section>
  )
}
