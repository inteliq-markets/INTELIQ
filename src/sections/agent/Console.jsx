import { useId, useRef } from 'react'
import { motion, useInView } from 'motion/react'
import { useAgentSim } from '../../hooks/useAgentSim'
import { SCENARIOS } from '../../sim/agentSim.js'
import { EASE } from '../../components/Reveal'
import SectionBackground from '../../components/SectionBackground'
import SectionLabel from '../../components/SectionLabel'
import { DecisionPanel, LearningPanel, LogPanel, MarketPanel, PositionPanel, StatePanel, TapePanel } from './panels'

const SPEEDS = [
  { value: 0, label: '❚❚', name: 'Stop the clock' },
  { value: 1, label: '1×', name: 'Normal speed' },
  { value: 3, label: '3×', name: 'Three times speed' },
]

function Status({ paused, speed }) {
  const text =
    {
      operator: 'Paused by operator',
      'daily-loss': 'Paused · daily loss limit',
      drawdown: 'Stopped · drawdown limit',
    }[paused] ?? (speed ? 'Agent running' : 'Clock stopped')
  const live = !paused && speed
  return (
    <span className="label flex items-center gap-2.5" role="status">
      <span className="relative grid size-2 place-items-center">
        {live && <span className="absolute size-2 animate-ping-slow rounded-full bg-accent" />}
        <span className={`size-1.5 rounded-full ${paused ? 'bg-secondary-light' : live ? 'bg-accent' : 'bg-paper/50'}`} />
      </span>
      {text}
    </span>
  )
}

function Clock({ speed, onChange }) {
  const id = useId()
  return (
    <div role="group" aria-label="Simulation clock" className="flex rounded-full bg-paper/8 p-1">
      {SPEEDS.map((option) => {
        const selected = option.value === speed
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-label={option.name}
            title={option.name}
            onClick={() => onChange(option.value)}
            className="relative cursor-pointer rounded-full px-3.5 py-2 font-mono text-xs"
          >
            {selected && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-full bg-paper"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className={`relative ${selected ? 'text-ink' : 'text-paper/65'}`}>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function ScenarioButton({ kind, scenario, onClick }) {
  const active = scenario.kind === kind
  const total = SCENARIOS[kind].cycles
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative cursor-pointer overflow-hidden rounded-full px-4 py-2.5 text-[13px] font-medium tracking-tight ring-1 transition-colors duration-300 ${
        active ? 'bg-paper text-ink ring-paper' : 'text-paper/75 ring-paper/15 hover:text-paper hover:ring-paper/40'
      }`}
    >
      {SCENARIOS[kind].label}
      {/* how much of the scenario is left */}
      {active && total > 0 && (
        <motion.span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent"
          initial={false}
          animate={{ scaleX: scenario.left / total }}
          transition={{ duration: 0.5, ease: EASE }}
        />
      )}
    </button>
  )
}

/**
 * The agent console: a simulated pool, other traders, and the INTELIQ decision
 * loop running against them. The simulation lives in src/sim/agentSim.js.
 */
export default function Console({ index = '02' }) {
  const ref = useRef(null)
  const inView = useInView(ref, { margin: '0px 0px -20% 0px' })
  const sim = useAgentSim({ active: inView })
  const { snapshot, speed } = sim
  const paused = Boolean(snapshot.paused)

  return (
    <section
      ref={ref}
      id="console"
      data-thread-tone="dark"
      className="relative overflow-clip bg-ink px-4 pb-32 pt-20 text-paper md:px-10 md:pb-40 md:pt-28 xl:px-16"
    >
      <SectionBackground className="bg-ink" pattern="grid" tone="dark" glow="color-mix(in srgb, var(--color-accent) 8%, transparent)" />

      <div className="relative mx-auto max-w-[105rem]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionLabel index={index}>Console</SectionLabel>
          <p className="label text-paper/45">Simulated market · the live agent’s rules · no real funds</p>
        </div>

        {/* controls */}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[1.75rem] bg-paper/[0.035] p-4 ring-1 ring-paper/10 md:p-5">
          <div className="flex items-center gap-4">
            <Status paused={snapshot.paused} speed={speed} />
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Market scenario">
            <span className="label mr-1 text-paper/45">Throw at it</span>
            {Object.keys(SCENARIOS).map((kind) => (
              <ScenarioButton key={kind} kind={kind} scenario={snapshot.scenario} onClick={() => sim.setScenario(kind)} />
            ))}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Clock speed={speed} onChange={sim.setSpeed} />
            {!speed && (
              <button
                type="button"
                onClick={sim.step}
                className="cursor-pointer rounded-full px-4 py-2.5 text-[13px] font-medium ring-1 ring-paper/20 hover:ring-paper/50"
              >
                Step one minute
              </button>
            )}
            <button
              type="button"
              onClick={sim.reset}
              className="cursor-pointer rounded-full px-4 py-2.5 text-[13px] font-medium text-paper/75 ring-1 ring-paper/15 hover:text-paper hover:ring-paper/40"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={paused ? sim.resume : sim.pause}
              className={`flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold tracking-tight transition-colors duration-300 ${
                paused ? 'bg-accent text-ink hover:bg-paper' : 'bg-paper text-ink hover:bg-secondary-light'
              }`}
            >
              <span aria-hidden className={`size-2.5 ${paused ? 'rounded-full bg-ink' : 'rounded-[2px] bg-ink'}`} />
              {paused ? 'Resume agent' : 'Emergency pause'}
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <MarketPanel snapshot={snapshot} />
          <StatePanel snapshot={snapshot} />
          <DecisionPanel snapshot={snapshot} />
          <PositionPanel snapshot={snapshot} />
          <TapePanel snapshot={snapshot} />
          <LogPanel snapshot={snapshot} />
          <LearningPanel snapshot={snapshot} />
        </div>

        <p className="mt-8 max-w-[90ch] text-[13px] leading-relaxed text-paper/45">
          The pool, the other traders and the stand-in for Claude’s read are made up, and one step is one
          simulated minute. The rules are the live agent’s own: its market states, its trade line, its sizing and
          its risk limits{snapshot.rules.live ? ', loaded from the live agent just now' : ''}. It shows how INTELIQ
          decides, not how a live deployment performs.
        </p>
      </div>
    </section>
  )
}
