import ParallaxTransition from '../components/ParallaxTransition'
import SectionDivider from '../components/SectionDivider'
import Thread from '../components/Thread'
import Creators from '../sections/Creators'
import Execution from '../sections/Execution'
import Faq from '../sections/Faq'
import Footer from '../sections/Footer'
import Hero from '../sections/Hero'
import HowItWorks from '../sections/HowItWorks'
import Stats from '../sections/Stats'
import Thesis from '../sections/Thesis'

/** / — the overview. `ready` holds the hero's entrance until the intro is done. */
export default function Home({ ready }) {
  return (
    <>
      <main>
        <Hero ready={ready} />
        <ParallaxTransition />
        {/* `isolate` lets the thread sit behind these sections but above the page background */}
        <div className="relative isolate">
          <Thread />
          <Thesis />
          {/* each divider: the colour above (`from`) gives way to the colour below (`to`) */}
          <SectionDivider from="bg-ink" to="bg-wash" />
          <Stats />
          <SectionDivider from="bg-accent" to="bg-step-1" flip />
          <HowItWorks />
          <SectionDivider from="bg-step-4" to="bg-wash-alt" />
          <Execution />
          <SectionDivider from="bg-wash-alt" to="bg-wash" flip />
          <Creators />
          <SectionDivider from="bg-wash" to="bg-paper" />
          <Faq />
        </div>
      </main>
      <div className="relative isolate">
        <SectionDivider from="bg-paper" to="bg-ink" flip />
      </div>
      <Footer index="07" />
    </>
  )
}
