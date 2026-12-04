import { MEV_BUFFER, POLICY } from '../lib/execution.js'

/**
 * A self-contained simulation of the INTELIQ decision loop — no chain, no real
 * funds, no network. One `step()` is one cycle:
 *
 *   market   other traders swap against a constant-product pool (and the
 *            chosen scenario adds a whale, a sandwich, a liquidity pull…)
 *   observe  price, depth, volatility, flow imbalance, liquidity change, flags
 *   classify normal · trending · volatile · illiquid · abnormal · unsafe
 *   decide   score each candidate action: edge minus estimated cost
 *   guard    exposure, loss limit, slippage, integrity, simulation
 *   act      execute the approved action against the pool, or don't
 *   learn    log everything; score past fills by how price moved after them
 *
 * All numbers are illustrative. The limits reuse src/lib/execution.js so the
 * console and the overview's execution demo agree.
 */

export const SYMBOL = 'NOVA'

const START_PRICE = 0.0042 // USD per token
const START_TVL = 240_000 // USD, both sides of the pool
const FEE = 0.003 // 30 bps swap fee
export const CAPITAL = 20_000 // agent's starting capital, half in tokens
export const TARGET = 0.5 // inventory target: half the capital in tokens
export const EXPOSURE = [0.25, 0.75] // allowed inventory share
export const LOSS_LIMIT = -0.1 // drawdown that pauses the agent for review
const HISTORY = 90 // cycles kept for the chart
const MARKOUT_CYCLES = 5 // fills are scored this many cycles later

export const SCENARIOS = {
  calm: { label: 'Calm market', cycles: 0 },
  rush: { label: 'Buy rush', cycles: 10 },
  whale: { label: 'Whale sell-off', cycles: 7 },
  sandwich: { label: 'Sandwich attempt', cycles: 4 },
  pull: { label: 'Liquidity pulled', cycles: 12 },
}

const REGIME_SPREAD = { normal: 0, trending: 0.3, volatile: 0.6, illiquid: 0.6, abnormal: 1.2, unsafe: 0 }
const REGIME_SIZE = { normal: 1, trending: 0.7, volatile: 0.5, illiquid: 0.4, abnormal: 0.3, unsafe: 0 }
const RISKY = new Set(['volatile', 'illiquid', 'abnormal'])
const MARGIN = Number(globalThis.SIM_MARGIN ?? 0) // share of the half-spread an action must clear
const ADVERSE = Number(globalThis.SIM_ADVERSE ?? 2.5) // % of edge given up per unit of one-sided flow
const REVERSION_CAP = 2 // the most of a gap to fair value (%) the agent ever counts on getting back

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)
const compactUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 })
const fmtUsd = (v) => (Math.abs(v) >= 1000 ? compactUsd.format(v) : `$${Math.round(v)}`)
const fmtPct = (v, digits = 2) => `${v.toFixed(digits)}%`

function seeded(seed) {
  let state = seed >>> 0 || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

export class AgentSim {
  constructor(seed = 7) {
    this.reset(seed)
  }

  reset(seed = 7) {
    this.random = seeded(seed)
    const y = START_TVL / 2
    this.pool = { x: y / START_PRICE, y }
    this.agent = { cash: CAPITAL / 2, tokens: CAPITAL / 2 / START_PRICE }
    this.baseline = CAPITAL // equity the drawdown is measured from (reset on resume)
    this.cycle = 0
    this.fair = START_PRICE
    this.history = [{ cycle: 0, price: START_PRICE, fair: START_PRICE, half: 0.4 }]
    this.depths = [this.depth()]
    this.flow = [] // signed external volume per cycle
    this.tape = [] // newest first: other traders, liquidity events and the agent's own fills
    this.fills = []
    this.log = []
    this.flaggedAt = -Infinity // last cycle a sandwich-shaped pattern was seen
    this.scenario = { kind: 'calm', left: 0 }
    this.paused = null // null, or why: 'operator' | 'loss-limit'
    this.stats = { fills: 0, rejected: 0, waited: 0, costUsd: 0, volume: 0 }
    this.tapeId = 0
    this.last = null
    // Warm up so the chart starts full and the volatility estimate has data.
    for (let i = 0; i < HISTORY; i += 1) this.step()
    // The visitor's session starts here: fresh capital, nothing logged yet.
    this.startPrice = this.price()
    this.agent = { cash: CAPITAL / 2, tokens: CAPITAL / 2 / this.startPrice }
    this.baseline = CAPITAL
    this.log = []
    this.stats = { fills: 0, rejected: 0, waited: 0, costUsd: 0, volume: 0 }
    this.fills = []
    this.tape = this.tape.filter((entry) => !entry.own)
  }

  /* --------------------------------- pool -------------------------------- */

  price() {
    return this.pool.y / this.pool.x
  }
  tvl() {
    return this.pool.y * 2
  }
  /** Liquidity depth √(x·y) — unchanged by swaps, so it only moves when liquidity is added or pulled. */
  depth() {
    return Math.sqrt(this.pool.x * this.pool.y)
  }
  equity(price = this.price()) {
    return this.agent.cash + this.agent.tokens * price
  }
  inventoryShare(price = this.price()) {
    return (this.agent.tokens * price) / this.equity(price)
  }

  /** What a swap would do, without doing it. `usd` is the quote value at the current price. */
  quote(side, usd) {
    const { x, y } = this.pool
    const spot = y / x
    if (side === 'buy') {
      const newY = y + usd * (1 - FEE)
      const tokens = x - (x * y) / newY
      return { tokens, usd, avg: usd / tokens, cost: (usd / tokens / spot - 1) * 100, pool: { x: x - tokens, y: y + usd } }
    }
    const tokens = usd / spot
    const newX = x + tokens * (1 - FEE)
    const out = y - (x * y) / newX
    return { tokens, usd: out, avg: out / tokens, cost: (1 - out / tokens / spot) * 100, pool: { x: x + tokens, y: y - out } }
  }

  swap(side, usd) {
    const result = this.quote(side, usd)
    this.pool = result.pool
    return result
  }

  scaleLiquidity(factor) {
    this.pool = { x: this.pool.x * factor, y: this.pool.y * factor }
  }

  /* -------------------------------- market ------------------------------- */

  wallet() {
    const hex = () => Math.floor(this.random() * 16).toString(16)
    return `0x${Array.from({ length: 3 }, hex).join('')}…${Array.from({ length: 3 }, hex).join('')}`
  }

  record(entry) {
    this.tape.unshift({ id: (this.tapeId += 1), cycle: this.cycle, ...entry })
    this.tape.length = Math.min(this.tape.length, 14)
  }

  external(side, usd, extra = {}) {
    const result = this.swap(side, usd)
    this.record({ who: extra.who ?? this.wallet(), side, usd, ...extra })
    return side === 'buy' ? usd : -usd
  }

  /** Other traders for one cycle. Returns the signed volume. */
  marketFlow() {
    const { kind, left } = this.scenario
    const r = this.random
    const reserve = this.pool.y
    let signed = 0

    // Ordinary traders, nudged back toward the long-run price so a calm market doesn't wander off.
    const lean = clamp((START_PRICE / this.price() - 1) * 1.5, -0.2, 0.2)
    let buyOdds = 0.5 + lean
    let sizeScale = 1
    if (kind === 'rush') {
      buyOdds = 0.86
      sizeScale = 1.8
    }
    if (kind === 'whale') buyOdds = 0.3

    if (kind === 'whale' && left === SCENARIOS.whale.cycles) {
      signed += this.external('sell', reserve * 0.11, { who: '0xw4a…1e0', flag: 'Large single sell' })
    }
    if (kind === 'pull' && left === SCENARIOS.pull.cycles) {
      const removed = this.tvl() * 0.65
      this.scaleLiquidity(0.35)
      this.record({ who: 'LP', side: 'lp-out', usd: removed, flag: 'Liquidity removed' })
    }
    if (kind === 'calm' && this.tvl() < START_TVL * 0.9) {
      // Liquidity providers drift back once things settle.
      const before = this.tvl()
      this.scaleLiquidity(Math.min(1.12, (START_TVL * 0.95) / before))
      this.record({ who: 'LP', side: 'lp-in', usd: this.tvl() - before })
    }

    const trades = 1 + Math.floor(r() * 3)
    for (let i = 0; i < trades; i += 1) {
      const side = r() < buyOdds ? 'buy' : 'sell'
      const usd = (40 + r() ** 2 * 900) * sizeScale * Math.min(1, this.tvl() / START_TVL + 0.35)
      signed += this.external(side, usd)
    }

    if (kind === 'sandwich') {
      // Front-run, victim, back-run — the same wallet on both sides of someone else's buy.
      const bot = '0x5bd…77a'
      const size = reserve * 0.012
      signed += this.external('buy', size, { who: bot, flag: 'Front-run' })
      signed += this.external('buy', 300 + r() * 500)
      signed += this.external('sell', size, { who: bot, flag: 'Back-run' })
      this.flaggedAt = this.cycle
    }

    if (left > 0) {
      this.scenario.left -= 1
      if (this.scenario.left === 0) this.scenario.kind = 'calm'
    }
    return signed
  }

  /* -------------------------------- observe ------------------------------ */

  observe() {
    const prices = this.history.slice(-20).map((h) => h.price)
    const returns = prices.slice(1).map((p, i) => Math.log(p / prices[i]))
    const avg = mean(returns)
    const volatility = Math.sqrt(mean(returns.map((v) => (v - avg) ** 2))) * 100

    const recent = this.flow.slice(-12)
    const gross = recent.reduce((a, b) => a + Math.abs(b), 0)
    const imbalance = gross ? recent.reduce((a, b) => a + b, 0) / gross : 0

    const peak = Math.max(...this.depths.slice(-10))
    const liquidityDrop = Math.max(0, 1 - this.depth() / peak)

    return {
      price: this.price(),
      tvl: this.tvl(),
      volatility,
      imbalance,
      liquidityDrop,
      sandwich: this.cycle - this.flaggedAt <= 3,
    }
  }

  classify(m) {
    if (m.liquidityDrop > 0.35) {
      return {
        regime: 'unsafe',
        note: `Liquidity fell ${fmtPct(m.liquidityDrop * 100, 0)} in the last few cycles. Circuit breaker: no new actions until the pool stabilises.`,
      }
    }
    if (m.sandwich) {
      return {
        regime: 'abnormal',
        note: 'One wallet bought and sold around someone else’s trade — sandwich-shaped. A risk signal, not proof: spreads widen and size drops.',
      }
    }
    if (m.tvl < 130_000) {
      return {
        regime: 'illiquid',
        note: `Only ${fmtUsd(m.tvl)} in the pool. Small trades move the price, so size is capped hard.`,
      }
    }
    if (m.volatility > 1.4) {
      return {
        regime: 'volatile',
        note: `Price is swinging ${fmtPct(m.volatility)} per cycle. Wider spreads, smaller sizes, more waiting.`,
      }
    }
    if (Math.abs(m.imbalance) > 0.6) {
      const buyers = m.imbalance > 0
      return {
        regime: 'trending',
        note: `${buyers ? 'Buyers' : 'Sellers'} are ${fmtPct(((1 + Math.abs(m.imbalance)) / 2) * 100, 0)} of recent volume. The agent won’t chase the move.`,
      }
    }
    return {
      regime: 'normal',
      note: `Two-sided flow, ${fmtPct(m.volatility)} volatility, ${fmtUsd(m.tvl)} of depth. Conditions support tight quotes.`,
    }
  }

  /* -------------------------------- decide ------------------------------- */

  candidates(m, regime) {
    const share = this.inventoryShare()
    const half = (0.8 + m.volatility * 0.8 + REGIME_SPREAD[regime]) / 2 // % either side of fair
    const clip = Math.min(400, this.pool.y * 0.0018) * REGIME_SIZE[regime]
    // How far price sits from fair value (+ = above), and how much of that gap
    // the agent expects back: capped, and trusted less the wilder the market —
    // after a crash, "20% under the average" is not a 20% bargain.
    const gap = ((m.price - this.fair) / m.price) * 100
    const deviation = clamp(gap, -REVERSION_CAP, REVERSION_CAP) / (1 + m.volatility / 4)
    const mev = m.sandwich ? MEV_BUFFER : 0

    const build = (action, side, usd, edge, why) => {
      if (!usd) return { action, side, usd: 0, cost: 0, edge: 0, score: -Infinity, why: 'No size available' }
      const cost = this.quote(side, usd).cost + mev
      return { action, side, usd, cost, edge, score: edge - cost, why }
    }

    // Buying the dip / selling into strength is how liquidity gets provided on
    // an AMM: trade back against moves away from fair value. One-sided flow
    // makes that riskier (adverse selection), so it is charged against the edge.
    const against = (side) => (side === 'buy' ? Math.max(0, -m.imbalance) : Math.max(0, m.imbalance)) * ADVERSE
    const pull = (side) => (side === 'buy' ? Math.max(0, TARGET - share) : Math.max(0, share - TARGET)) * 4

    const list = [
      build('Buy', 'buy', clip, -deviation - half * MARGIN + pull('buy') - against('buy'), 'Price under fair value'),
      build('Sell', 'sell', clip, deviation - half * MARGIN + pull('sell') - against('sell'), 'Price over fair value'),
    ]
    if (RISKY.has(regime) && share > TARGET) {
      list.push(build('Reduce', 'sell', clip * 2, (share - TARGET) * 8 + 0.4, 'Cut exposure while risk is high'))
    }
    list.push({ action: 'Wait', side: null, usd: 0, cost: 0, edge: 0, score: 0, why: 'Do nothing this cycle' })

    if (regime === 'unsafe') {
      list.forEach((c) => {
        if (c.action !== 'Wait') {
          c.score = -Infinity
          c.why = 'Blocked by circuit breaker'
        }
      })
    }
    return { list, half }
  }

  /* --------------------------------- guard ------------------------------- */

  guard(choice, regime) {
    const price = this.price()
    const after = this.quote(choice.side, choice.usd)
    const tokens = this.agent.tokens + (choice.side === 'buy' ? after.tokens : -after.tokens)
    const cash = this.agent.cash + (choice.side === 'buy' ? -choice.usd : after.usd)
    const share = (tokens * price) / (cash + tokens * price)
    const drawdown = this.equity() / this.baseline - 1
    const limit = POLICY[regime].execute

    const checks = [
      {
        name: 'Exposure',
        pass: share >= EXPOSURE[0] && share <= EXPOSURE[1],
        detail: `Inventory ${fmtPct(this.inventoryShare() * 100, 0)} → ${fmtPct(share * 100, 0)} (limit ${EXPOSURE[0] * 100}–${EXPOSURE[1] * 100}%)`,
      },
      {
        name: 'Loss limit',
        pass: drawdown > LOSS_LIMIT,
        detail: `Drawdown ${fmtPct(drawdown * 100, 1)} (limit ${fmtPct(LOSS_LIMIT * 100, 0)})`,
      },
      {
        name: 'Slippage',
        pass: choice.cost <= limit,
        detail: `Est. cost ${fmtPct(choice.cost)} (limit ${fmtPct(limit)} in a ${regime} pool)`,
      },
      {
        name: 'Integrity',
        pass: true,
        detail: 'External counterparty · no self-trade · no layering',
      },
      {
        name: 'Simulation',
        pass: this.random() > 0.04,
        detail: 'Dry run against current pool state',
      },
    ]
    let failed = false
    for (const check of checks) {
      if (failed) check.skipped = true
      else if (!check.pass) {
        failed = true
        if (check.name === 'Simulation') check.detail = 'Pool state changed before submit — dry run reverted'
      }
    }
    return checks
  }

  /* ---------------------------------- act -------------------------------- */

  execute(choice) {
    const result = this.swap(choice.side, choice.usd)
    if (choice.side === 'buy') {
      this.agent.cash -= choice.usd
      this.agent.tokens += result.tokens
    } else {
      this.agent.tokens -= result.tokens
      this.agent.cash += result.usd
    }
    this.stats.fills += 1
    this.stats.volume += choice.usd
    this.stats.costUsd += (choice.cost / 100) * choice.usd
    this.fills.push({ cycle: this.cycle, side: choice.side, price: result.avg, usd: choice.usd, markout: null })
    this.record({ who: 'INTELIQ', side: choice.side, usd: choice.usd, own: true })
  }

  /* --------------------------------- learn ------------------------------- */

  scoreFills(price) {
    for (const fill of this.fills) {
      if (fill.markout === null && this.cycle - fill.cycle >= MARKOUT_CYCLES) {
        // How price moved after the fill, from our side: negative = adverse selection.
        fill.markout = (fill.side === 'buy' ? price / fill.price - 1 : fill.price / price - 1) * 100
      }
    }
    this.fills = this.fills.slice(-200)
  }

  /* --------------------------------- cycle ------------------------------- */

  /** Advance one cycle. */
  step() {
    this.cycle += 1
    this.flow.push(this.marketFlow())
    this.flow = this.flow.slice(-30)
    this.depths.push(this.depth())
    this.depths = this.depths.slice(-30)

    const price = this.price()
    this.fair += (price - this.fair) * 0.12
    const market = this.observe()
    const { regime, note } = this.classify(market)
    const { list, half } = this.candidates(market, regime)
    const best = list.reduce((a, b) => (b.score > a.score ? b : a))

    let outcome
    let reason
    let checks = []

    if (this.paused) {
      outcome = 'Paused'
      reason = this.paused === 'loss-limit' ? 'Loss limit hit — waiting for a human to review and resume' : 'Paused by operator'
    } else if (best.action === 'Wait') {
      outcome = regime === 'unsafe' ? 'Stood down' : 'Waited'
      reason = regime === 'unsafe' ? 'Circuit breaker holding all actions' : `No action beats waiting (band ±${fmtPct(half)})`
      this.stats.waited += 1
    } else {
      checks = this.guard(best, regime)
      const failed = checks.find((c) => !c.pass && !c.skipped)
      if (failed) {
        outcome = 'Rejected'
        reason = `${failed.name}: ${failed.detail}`
        this.stats.rejected += 1
        if (failed.name === 'Loss limit') this.paused = 'loss-limit'
      } else {
        this.execute(best)
        outcome = 'Executed'
        reason = `Edge ${fmtPct(best.edge)} vs cost ${fmtPct(best.cost)}`
      }
    }

    const now = this.price()
    this.scoreFills(now)
    this.history.push({ cycle: this.cycle, price: now, fair: this.fair, half })
    this.history = this.history.slice(-HISTORY)

    this.last = { cycle: this.cycle, market, regime, note, candidates: list, choice: best, checks, outcome, reason, half }
    this.log.unshift({ cycle: this.cycle, regime, action: best.action === 'Wait' ? 'Wait' : `${best.action} ${fmtUsd(best.usd)}`, outcome, reason })
    this.log.length = Math.min(this.log.length, 60)
  }

  /* -------------------------------- controls ----------------------------- */

  setScenario(kind) {
    this.scenario = { kind, left: SCENARIOS[kind].cycles }
    if (kind === 'calm') this.flaggedAt = -Infinity
  }

  pause() {
    if (!this.paused) this.paused = 'operator'
  }

  resume() {
    this.paused = null
    this.baseline = this.equity() // a human signed off: measure drawdown from here
  }

  /** A plain copy of everything the console draws. */
  snapshot() {
    const price = this.price()
    const scored = this.fills.filter((f) => f.markout !== null)
    return {
      cycle: this.cycle,
      symbol: SYMBOL,
      price,
      startPrice: this.startPrice,
      tvl: this.tvl(),
      history: this.history.slice(),
      fills: this.fills.filter((f) => f.cycle > this.cycle - HISTORY).map((f) => ({ ...f })),
      tape: this.tape.slice(),
      log: this.log.slice(),
      last: this.last,
      scenario: { ...this.scenario },
      paused: this.paused,
      position: {
        cash: this.agent.cash,
        tokens: this.agent.tokens,
        equity: this.equity(price),
        pnl: this.equity(price) - CAPITAL,
        share: this.inventoryShare(price),
        drawdown: this.equity(price) / this.baseline - 1,
      },
      learning: {
        cycles: this.log.length,
        ...this.stats,
        avgCost: this.stats.volume ? (this.stats.costUsd / this.stats.volume) * 100 : 0,
        markout: scored.length ? mean(scored.map((f) => f.markout)) : null,
        scored: scored.length,
      },
    }
  }
}
