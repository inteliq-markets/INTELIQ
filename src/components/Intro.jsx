import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion } from 'motion/react'
import { site } from '../config/site'
import { lockScroll, unlockScroll } from '../lib/smoothScroll'
import { EASE } from './Reveal'
import { MARK_CYAN } from './Icons'
import { LogoTagline, TITLE_ASPECT, TITLE_LETTERS, TitleSlice } from './Wordmark'

const HOLD_SECONDS = 2

/**
 * Short opening sequence: the two discs of the logo meet, the name rises in
 * the title image (letter by letter),
 * then two curtains lift one after the other. Click or press any key to skip.
 * `onDone` fires as the curtains start to lift.
 */
export default function Intro({ onDone }) {
  const [show, setShow] = useState(true)
  const counterRef = useRef(null)
  const finish = useCallback(() => setShow(false), [])

  // The page stays locked for as long as the intro is up.
  useEffect(() => {
    if (!show) return undefined
    lockScroll()
    return unlockScroll
  }, [show])

  useEffect(() => {
    const timer = setTimeout(finish, HOLD_SECONDS * 1000)
    const counter = animate(0, 100, {
      duration: HOLD_SECONDS - 0.25,
      ease: [0.65, 0, 0.35, 1],
      onUpdate: (v) => {
        if (counterRef.current) counterRef.current.textContent = String(Math.round(v)).padStart(3, '0')
      },
    })
    window.addEventListener('keydown', finish)

    return () => {
      clearTimeout(timer)
      counter.stop()
      window.removeEventListener('keydown', finish)
    }
  }, [finish])

  useEffect(() => {
    if (!show) onDone()
  }, [show, onDone])

  return (
    <AnimatePresence>
      {/* follower curtain — lifts a beat after the lead one */}
      {show && (
        <motion.div
          key="follower"
          aria-hidden
          className="fixed inset-0 z-[80] bg-secondary"
          exit={{ y: '-100%' }}
          transition={{ duration: 0.95, ease: EASE, delay: 0.16 }}
        />
      )}

      {show && (
        <motion.div
          key="lead"
          role="status"
          aria-label={`${site.name} is loading`}
          onClick={finish}
          className="fixed inset-0 z-[81] flex cursor-pointer flex-col overflow-hidden bg-ink text-paper"
          variants={{ exit: { y: '-100%', transition: { duration: 0.95, ease: EASE } } }}
          exit="exit"
        >
          {/* content sinks while the curtain rises */}
          <motion.div
            className="flex flex-1 flex-col items-center justify-center px-5"
            variants={{ exit: { y: '38%', opacity: 0, transition: { duration: 0.8, ease: EASE } } }}
          >
            <div className="relative h-14 w-[5.4rem] md:h-16 md:w-[6.2rem]">
              <motion.span
                className="absolute left-0 top-0 aspect-square h-full rounded-full bg-paper"
                initial={{ x: '-140%', opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.9, ease: EASE }}
              />
              <motion.span
                className="absolute right-0 top-0 aspect-square h-full rounded-full shadow-[0_0_0_5px_var(--color-ink)]"
                style={{ background: MARK_CYAN }}
                initial={{ x: '140%', opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.12 }}
              />
            </div>

            {/* the title image, rising letter by letter */}
            <div aria-hidden className="relative mt-8 w-[min(82vw,36rem)]" style={{ aspectRatio: `${TITLE_ASPECT}` }}>
              {TITLE_LETTERS.map((letter, i) => (
                <span
                  key={letter.from}
                  className="absolute inset-y-0 overflow-hidden"
                  style={{ left: `${letter.from}%`, width: `${letter.to - letter.from}%` }}
                >
                  <motion.span
                    className="absolute inset-0"
                    initial={{ y: '106%' }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.9, ease: EASE, delay: 0.4 + i * 0.06 }}
                  >
                    <TitleSlice letter={letter} tone="light" />
                  </motion.span>
                </span>
              ))}
            </div>

            <motion.p
              className="mt-7 text-[clamp(0.7rem,1.5vw,1.05rem)] text-paper/75"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE, delay: 1 }}
            >
              <LogoTagline />
            </motion.p>
          </motion.div>

          <motion.div
            className="label flex items-center justify-between px-5 pb-6 text-paper/50 md:px-10 md:pb-8"
            variants={{ exit: { opacity: 0, transition: { duration: 0.3 } } }}
          >
            <span>Click to skip</span>
            <span className="tabular-nums text-paper" ref={counterRef}>
              000
            </span>
          </motion.div>

          {/* progress hairline */}
          <motion.span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: HOLD_SECONDS - 0.2, ease: [0.65, 0, 0.35, 1] }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
