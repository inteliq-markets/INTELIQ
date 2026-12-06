import {
  DEFAULT_LIMITS,
  DEFAULT_STRATEGY,
  DEPTH_TARGET_BPS,
  classify,
  decide,
  fillText,
  moreCareful,
  stateSettings,
  tradeLinePct,
  waitText,
} from '../lib/agentRules.js'

/**
 * A self-contained simulation of the live INTELIQ agent's loop: no chain, no
 * real funds, no network. It runs the live agent's own rules (src/lib/agentRules.js):
 * the same market states, the same trade line around a moving average, the
 * same sizing and the same risk limits. One `step()` is one simulated minute:
 *
 *   market    other traders swap against a constant-product pool (and the
 *             chosen scenario adds a whale, a sandwich, a liquidity pull…)
 *   flags     sandwiches, round trips, price jumps, concentration, liquidity
 *             changes; a critical flag stops trading while it is in force
 *   classify  the rules read the market; every 10 minutes (and on a new flag)
 *             a stand-in for Claude reads it too, and the more careful read wins
 *   decide    trade only when the price is past the trade line around its
 *             moving average; buy below it, sell above it
 *   guard     the live agent's risk limits, in its order
 *   learn     every fill is scored by where the price went 5 and 30 minutes later
 *
 * The pool, the traders and the stand-in for Claude are made up; the rules are real.
 */

export const SYMBOL = 'NOVA'
export const FEE_PCT = 1 // the simulated pool's swap fee, % each way
export const CAPITAL = 20_000 // the agent's starting capital, half in tokens

const START_PRICE = 0.0042 // USD per token
const START_TVL = 240_000 // USD, both sides of the pool
const FEE = FEE_PCT / 100
const HISTORY = 90 // minutes kept for the chart
const HOUR = 60
const DAY = 1440
const VOL_WINDOW = 15 // minutes of returns behind the volatility figure
const CLAUDE_EVERY = 10 // minutes between Claude's reads
const PROBE_USD = 400 // the probe trade behind the "thin" test
const MIN_TRADE_USD = 10

export const SCENARIOS = {
  calm: { label: 'Calm market', cycles: 0 },
  rush: { label: 'Buy rush', cycles: 12 },
  whale: { label: 'Whale sell-off', cycles: 7 },
  sandwich: { label: 'Sandwich attempt', cycles: 4 },
  pull: { label: 'Liquidity pulled', cycles: 12 },
}

/** Market flags, as the live agent names them. A critical one stops trading until it expires. */
export const FLAGS = {
  sandwich: { label: 'Sandwich: a trade was boxed in by another trader in one block', severity: 'critical', cycles: 15 },
  round_trip: { label: 'Round trip: one trader bought and sold within a minute', severity: 'warning', cycles: 15 },
  price_jump: { label: 'Price jump: 8% or more within a minute', severity: 'warning', cycles: 10 },
  concentration: { label: 'Concentration: one trader made half the hour’s volume', severity: 'warning', cycles: 20 },
  liquidity_change: { label: 'Liquidity changed by a quarter with the price unmoved', severity: 'critical', cycles: 12 },
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)
const sum = (values) => values.reduce((a, b) => a + b, 0)
const compactUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 })
const fmtUsd = (v) => (Math.abs(v) >= 1000 ? compactUsd.format(v) : `$${Math.round(v)}`)
const fmtSigned = (v, digits = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}%`

function seeded(seed) {
  let state = seed >>> 0 || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

export class AgentSim {
  constructor(seed = 7, rules = {}) {
    this.configure(rules)
    this.reset(seed)
  }

  /** Use the live agent's current strategy and limits (from useLiveRules). Takes effect from the next minute. */
  configure({ strategy = DEFAULT_STRATEGY, limits = DEFAULT_LIMITS, version = 'v1.0', live = false } = {}) {
    this.live = live
    this.strategy = strategy
    this.limits = limits
    this.version = version
    this.alpha = 1 - 0.5 ** (1 / Math.max(1, strategy.refHalflifeMin))
  }

  reset(seed = 7) {
    this.random = seeded(seed)
    const y = START_TVL / 2
    this.pool = { x: y / START_PRICE, y }
    this.agent = { cash: CAPITAL / 2, tokens: CAPITAL / 2 / START_PRICE }
    this.cycle = 0
    this.ref = START_PRICE
    this.prices = [START_PRICE] // one per minute, for the volatility and trend tests
    this.history = [{ cycle: 0, price: START_PRICE, ref: START_PRICE, line: null }]
    this.flow = [] // signed outside volume per minute
    this.poolVol = [] // gross outside volume per minute
    this.flags = []
    this.flagRaised = false
    this.claude = null
    this.tape = []
    this.tapeId = 0
    this.scenario = { kind: 'calm', left: 0 }
    // Warm up so the chart starts full and the tests have an hour of data.
    this.fresh()
    for (let i = 0; i < HOUR + 30; i += 1) this.step()
    // The visitor's session starts here: fresh capital, nothing logged yet.
    this.startPrice = this.price()
    this.agent = { cash: CAPITAL / 2, tokens: CAPITAL / 2 / this.startPrice }
    this.fresh()
    this.tape = this.tape.filter((entry) => !entry.own)
    // The first minute of the session, so the console always has a decision to show.
    this.step()
  }

  /** Clear the agent's own record. */
  fresh() {
    this.own = [] // its trades: { cycle, side, usd, impact }
    this.fills = []
    this.log = []
    this.paused = null // null, or why: 'operator' | 'daily-loss' | 'drawdown'
    this.peak = this.equity()
    this.dayStart = this.equity()
    this.day = Math.floor(this.cycle / DAY)
    this.stats = { filled: 0, blocked: 0, waited: 0, stoodDown: 0, volume: 0, claudeReads: 0, claudeCareful: 0 }
    this.last = null
  }

  /* --------------------------------- pool -------------------------------- */

  price() {
    return this.pool.y / this.pool.x
  }
  tvl() {
    return this.pool.y * 2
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
    let next
    let tokens
    let out
    if (side === 'buy') {
      const newY = y + usd * (1 - FEE)
      tokens = x - (x * y) / newY
      next = { x: x - tokens, y: y + usd }
      out = usd
    } else {
      tokens = usd / spot
      const newX = x + tokens * (1 - FEE)
      out = y - (x * y) / newX
      next = { x: x + tokens, y: y - out }
    }
    const moveBps = Math.abs(next.y / next.x / spot - 1) * 10_000
    return { tokens, usd: out, avg: out / tokens, moveBps, pool: next }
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

  raise(type) {
    const def = FLAGS[type]
    this.flags = this.flags.filter((f) => f.type !== type)
    this.flags.push({ type, label: def.label, severity: def.severity, until: this.cycle + def.cycles })
    this.flagRaised = true
  }

  /** Other traders for one minute. Returns { signed, gross } outside volume. */
  marketFlow() {
    const { kind, left } = this.scenario
    const r = this.random
    const reserve = this.pool.y
    let signed = 0
    let gross = 0
    const trade = (side, usd, extra = {}) => {
      const result = this.swap(side, usd)
      this.record({ who: extra.who ?? this.wallet(), side, usd, ...extra })
      signed += side === 'buy' ? usd : -usd
      gross += usd
      return result
    }

    // Ordinary traders, nudged back toward the long-run price so a calm market doesn't wander off.
    const lean = clamp((START_PRICE / this.price() - 1) * 1.5, -0.2, 0.2)
    let buyOdds = 0.5 + lean
    let sizeScale = 1
    if (kind === 'rush') {
      buyOdds = 0.88
      sizeScale = 2.2
    }
    if (kind === 'whale') buyOdds = 0.3

    if (kind === 'whale' && left === SCENARIOS.whale.cycles) {
      trade('sell', reserve * 0.11, { who: '0xw4a…1e0', flag: 'Large single sell' })
      this.raise('concentration')
    }
    if (kind === 'pull' && left === SCENARIOS.pull.cycles) {
      const removed = this.tvl() * 0.65
      this.scaleLiquidity(0.35)
      this.record({ who: 'LP', side: 'lp-out', usd: removed, flag: 'Liquidity removed' })
      this.raise('liquidity_change')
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
      trade(side, usd)
    }

    if (kind === 'sandwich') {
      // Front-run, victim, back-run: the same wallet on both sides of someone else's buy.
      const bot = '0x5bd…77a'
      const size = reserve * 0.012
      trade('buy', size, { who: bot, flag: 'Front-run' })
      trade('buy', 300 + r() * 500)
      trade('sell', size, { who: bot, flag: 'Back-run' })
      this.raise('sandwich')
      this.raise('round_trip')
    }

    if (left > 0) {
      this.scenario.left -= 1
      if (this.scenario.left === 0) this.scenario.kind = 'calm'
    }
    return { signed, gross }
  }

  /* -------------------------------- observe ------------------------------ */

  observe() {
    const recent = this.prices.slice(-(VOL_WINDOW + 1))
    const returns = recent.slice(1).map((p, i) => Math.log(p / recent[i]))
    const avg = mean(returns)
    const volatility = Math.sqrt(mean(returns.map((v) => (v - avg) ** 2)))
    const hourAgo = this.prices[Math.max(0, this.prices.length - 1 - HOUR)]
    const flow = this.flow.slice(-12)
    const grossFlow = sum(flow.map(Math.abs))
    return {
      price: this.price(),
      tvl: this.tvl(),
      volatility, // per minute
      changePct: (this.price() / hourAgo - 1) * 100,
      impactBps: this.quote('buy', PROBE_USD).moveBps,
      imbalance: grossFlow ? sum(flow) / grossFlow : 0,
      enoughData: this.prices.length > VOL_WINDOW,
      stale: false,
    }
  }

  /**
   * A stand-in for Claude's read: simple, fixed judgement over the same data,
   * so the demo can show what the read does. No model is called.
   */
  readMarket(m, rules) {
    const active = new Set(this.flags.map((f) => f.type))
    const move = `The price is ${fmtSigned(m.changePct)} over the last hour.`
    let state = rules.state
    let reasons
    let confidence = 0.75
    if (active.has('sandwich') || active.has('round_trip')) {
      state = 'manipulated'
      reasons = ['One wallet bought just before and sold just after another trade: sandwich-shaped.', move]
      confidence = 0.8
    } else if (active.has('concentration') || active.has('price_jump')) {
      state = 'volatile'
      reasons = ['One wallet made most of the last hour’s volume, and the price jumped with it.', move]
      confidence = 0.7
    } else if (rules.state === 'calm' && m.volatility >= this.strategy.volHigh * 0.6) {
      state = 'volatile'
      reasons = [`Swings are building: ${(m.volatility * 100).toFixed(2)}% a minute, close to the volatile line.`, move]
      confidence = 0.6
    } else {
      reasons = [`Agrees with the rules: ${rules.reason.charAt(0).toLowerCase()}${rules.reason.slice(1)}`, move]
    }
    return { cycle: this.cycle, state, reasons, confidence }
  }

  /* --------------------------------- decide ------------------------------ */

  /** How much it would trade: sized to the pool's depth, scaled by the state, steered toward its target share. */
  size(side, state) {
    const settings = stateSettings(this.strategy, state)
    const price = this.price()
    const share = this.inventoryShare(price)
    const target = this.strategy.targetTokenPct / 100
    const steer = clamp(1 + (side === 'buy' ? target - share : share - target) * 2, 0.5, 1.5)
    const depth = this.pool.y * (Math.sqrt(1 + DEPTH_TARGET_BPS / 10_000) - 1)
    let usd = depth * settings.sizeMult * this.strategy.sizeScale * steer
    usd = Math.min(usd, (this.equity(price) * this.limits.maxTradePct) / 100)
    usd = Math.min(usd, side === 'buy' ? this.agent.cash : this.agent.tokens * price)
    return usd
  }

  /* --------------------------------- guard ------------------------------- */

  /** The live agent's risk checks, in its order. The first failure blocks the trade. */
  guard(side, usd, q) {
    const L = this.limits
    const now = this.cycle
    const price = this.price()
    const equity = this.equity(price)
    const hour = this.own.filter((t) => t.cycle > now - HOUR)
    const hourMove = sum(hour.map((t) => t.impact)) + q.moveBps
    const poolHour = sum(this.poolVol.slice(-HOUR))
    const share = ((sum(hour.map((t) => t.usd)) + usd) / (poolHour + usd)) * 100
    const day = this.own.filter((t) => t.cycle > now - DAY)
    const netBuy = sum(day.map((t) => (t.side === 'buy' ? t.usd : -t.usd))) + (side === 'buy' ? usd : 0)
    const netCap = (CAPITAL * L.maxNetBuyPct24h) / 100
    const opposite = [...this.own].reverse().find((t) => t.side !== side)
    const sinceOpposite = opposite ? now - opposite.cycle : Infinity
    const lastTrade = this.own[this.own.length - 1]
    const sinceLast = lastTrade ? now - lastTrade.cycle : Infinity
    const dayPnl = (equity / this.dayStart - 1) * 100
    const fromPeak = (equity / this.peak - 1) * 100
    const cap = (equity * L.maxTradePct) / 100
    const mins = (s) => Math.round(s / 60)

    const checks = [
      { name: 'Trade size', pass: usd <= cap + 1e-9, detail: `${fmtUsd(usd)} of ${fmtUsd(cap)} allowed (${L.maxTradePct}% of capital)` },
      { name: 'Price impact', pass: q.moveBps <= L.maxImpactBps, detail: `Moves the price ${Math.round(q.moveBps)} bps (limit ${L.maxImpactBps})` },
      { name: 'Hourly price move', pass: hourMove <= L.maxWindowMoveBps, detail: `Its trades this hour: ${Math.round(hourMove)} bps (limit ${L.maxWindowMoveBps})` },
      { name: 'Volume share', pass: share <= L.maxVolumeSharePct, detail: `${share.toFixed(0)}% of the hour’s volume (limit ${L.maxVolumeSharePct}%)` },
      {
        name: 'Net buying',
        pass: side !== 'buy' || netBuy <= netCap,
        detail: side === 'buy' ? `Net bought ${fmtUsd(Math.max(0, netBuy))} in 24 h (limit ${fmtUsd(netCap)})` : 'A sell: nothing to check',
      },
      {
        name: 'Buy–sell gap',
        pass: sinceOpposite >= mins(L.oppositeSideGapSec),
        detail: Number.isFinite(sinceOpposite) ? `Last ${opposite.side} ${sinceOpposite} min ago (needs ${mins(L.oppositeSideGapSec)})` : `No ${side === 'buy' ? 'sell' : 'buy'} yet`,
      },
      {
        name: 'Trade gap',
        pass: sinceLast >= mins(L.minTradeGapSec),
        detail: Number.isFinite(sinceLast) ? `Last trade ${sinceLast} min ago (needs ${mins(L.minTradeGapSec)})` : 'No trade yet',
      },
      { name: 'Trades per hour', pass: hour.length < L.maxTradesPerHour, detail: `${hour.length} this hour (limit ${L.maxTradesPerHour})` },
      { name: 'Daily loss', pass: dayPnl > -L.maxDailyLossPct, detail: `Today ${fmtSigned(dayPnl)} (limit −${L.maxDailyLossPct}%)` },
      { name: 'Drawdown', pass: fromPeak > -L.maxDrawdownPct, detail: `${fmtSigned(fromPeak)} from its peak (limit −${L.maxDrawdownPct}%)` },
    ]
    let failed = false
    for (const check of checks) {
      if (failed) check.skipped = true
      else if (!check.pass) failed = true
    }
    return checks
  }

  /* ---------------------------------- act -------------------------------- */

  execute(side, usd) {
    const result = this.swap(side, usd)
    if (side === 'buy') {
      this.agent.cash -= usd
      this.agent.tokens += result.tokens
    } else {
      this.agent.tokens -= result.tokens
      this.agent.cash += result.usd
    }
    this.own.push({ cycle: this.cycle, side, usd, impact: result.moveBps })
    this.own = this.own.filter((t) => t.cycle > this.cycle - DAY)
    this.stats.filled += 1
    this.stats.volume += usd
    this.fills.push({ cycle: this.cycle, side, price: result.avg, usd, m5: null, m30: null })
    this.record({ who: 'INTELIQ', side, usd, own: true })
  }

  /* --------------------------------- learn ------------------------------- */

  /** Where the price went after each fill, from the agent's side: below zero means it was picked off. */
  scoreFills(price) {
    const markout = (fill) => (fill.side === 'buy' ? price / fill.price - 1 : fill.price / price - 1) * 100
    for (const fill of this.fills) {
      const age = this.cycle - fill.cycle
      if (fill.m5 === null && age >= 5) fill.m5 = markout(fill)
      if (fill.m30 === null && age >= 30) fill.m30 = markout(fill)
    }
    this.fills = this.fills.slice(-200)
  }

  /* --------------------------------- cycle ------------------------------- */

  /** Advance one simulated minute. */
  step() {
    this.cycle += 1
    const before = this.price()
    const { signed, gross } = this.marketFlow()
    this.flow = [...this.flow, signed].slice(-30)
    this.poolVol = [...this.poolVol, gross].slice(-HOUR)

    const price = this.price()
    if (Math.abs(price / before - 1) >= 0.08) this.raise('price_jump')
    this.flags = this.flags.filter((f) => f.until > this.cycle)
    this.prices = [...this.prices, price].slice(-(HOUR + 1))
    this.ref += (price - this.ref) * this.alpha

    // The day rolls over at "00:00": a daily-loss pause ends.
    const day = Math.floor(this.cycle / DAY)
    if (day !== this.day) {
      this.day = day
      this.dayStart = this.equity()
      if (this.paused === 'daily-loss') this.paused = null
    }
    this.peak = Math.max(this.peak, this.equity())

    const market = this.observe()
    const rules = classify(market, this.strategy)
    if (this.cycle % CLAUDE_EVERY === 0 || this.flagRaised || !this.claude) {
      this.claude = this.readMarket(market, rules)
      this.flagRaised = false
      this.stats.claudeReads += 1
      if (moreCareful(rules.state, this.claude.state) !== rules.state) this.stats.claudeCareful += 1
    }
    const state = moreCareful(rules.state, this.claude.state)
    const source = state === rules.state ? 'rules' : 'claude'
    const d = (price / this.ref - 1) * 100
    const t = tradeLinePct(this.strategy, FEE_PCT, state)
    const critical = this.flags.find((f) => f.severity === 'critical')

    let outcome
    let reason
    let proposal = null
    let checks = []

    if (this.paused) {
      outcome = 'Paused'
      reason = {
        operator: 'Paused by the operator.',
        'daily-loss': 'Daily loss limit hit: paused until the day ends.',
        drawdown: 'Drawdown limit hit: stopped until the operator resumes it.',
      }[this.paused]
    } else if (critical) {
      outcome = 'Stood down'
      reason = `${critical.label}. Critical: it stops trading for ${critical.until - this.cycle} more min.`
      this.stats.stoodDown += 1
    } else {
      const call = decide(this.strategy, FEE_PCT, state, d)
      if (!call.action) {
        outcome = t === null ? 'Stood down' : 'Waited'
        reason = waitText(call.wait, d, call.t)
        if (t === null) this.stats.stoodDown += 1
        else this.stats.waited += 1
      } else {
        const usd = this.size(call.action, state)
        if (usd < MIN_TRADE_USD) {
          outcome = 'Waited'
          reason = waitText(call.action === 'buy' ? 'no_capital' : 'no_tokens')
          this.stats.waited += 1
        } else {
          const q = this.quote(call.action, usd)
          proposal = { side: call.action, usd, impactBps: q.moveBps }
          checks = this.guard(call.action, usd, q)
          const failed = checks.find((c) => !c.pass && !c.skipped)
          if (failed) {
            outcome = 'Blocked'
            reason = `Risk check “${failed.name.toLowerCase()}”: ${failed.detail}.`
            this.stats.blocked += 1
            if (failed.name === 'Daily loss') this.paused = 'daily-loss'
            if (failed.name === 'Drawdown') this.paused = 'drawdown'
          } else {
            this.execute(call.action, usd)
            outcome = 'Filled'
            reason = fillText(d, t)
          }
        }
      }
    }

    const now = this.price()
    this.scoreFills(now)
    this.history = [...this.history, { cycle: this.cycle, price: now, ref: this.ref, line: t }].slice(-HISTORY)

    const settings = stateSettings(this.strategy, state)
    this.last = {
      cycle: this.cycle,
      market,
      rules,
      claude: this.claude,
      state,
      source,
      d,
      t,
      settings,
      proposal,
      checks,
      outcome,
      reason,
    }
    const action = proposal ? `${proposal.side === 'buy' ? 'Buy' : 'Sell'} ${fmtUsd(proposal.usd)}` : '—'
    this.log.unshift({ cycle: this.cycle, state, action, outcome, reason })
    this.log.length = Math.min(this.log.length, 60)
  }

  /* -------------------------------- controls ----------------------------- */

  setScenario(kind) {
    this.scenario = { kind, left: SCENARIOS[kind].cycles }
  }

  pause() {
    if (!this.paused) this.paused = 'operator'
  }

  resume() {
    this.paused = null
    // A person signed off: the loss limits count from here.
    this.peak = this.equity()
    this.dayStart = this.equity()
  }

  /** A plain copy of everything the console draws. */
  snapshot() {
    const price = this.price()
    const m5 = this.fills.filter((f) => f.m5 !== null)
    const m30 = this.fills.filter((f) => f.m30 !== null)
    const equity = this.equity(price)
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
      flags: this.flags.map((f) => ({ ...f, left: f.until - this.cycle })),
      scenario: { ...this.scenario },
      paused: this.paused,
      rules: { strategy: this.strategy, limits: this.limits, version: this.version, live: this.live, feePct: FEE_PCT },
      position: {
        cash: this.agent.cash,
        tokens: this.agent.tokens,
        equity,
        pnl: equity - CAPITAL,
        share: this.inventoryShare(price),
        target: this.strategy.targetTokenPct / 100,
        fromPeak: equity / this.peak - 1,
        today: equity / this.dayStart - 1,
      },
      learning: {
        ...this.stats,
        decisions: this.stats.filled + this.stats.blocked + this.stats.waited + this.stats.stoodDown,
        m5: m5.length ? mean(m5.map((f) => f.m5)) : null,
        m30: m30.length ? mean(m30.map((f) => f.m30)) : null,
        scored: m5.length,
      },
    }
  }
}
