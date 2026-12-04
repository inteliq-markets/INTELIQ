/**
 * Illustrative pre-trade check on a constant-product (x·y = k) pool — the same
 * shape of reasoning the agent uses, with made-up limits. Not a pricing engine.
 *
 * Limits are total estimated cost in %: at or under `execute` the trade goes
 * through as one fill, at or under `split` it is broken up, above that the
 * agent waits. Riskier regimes get tighter limits.
 */
export const POLICY = {
  normal: { execute: 1, split: 3 },
  trending: { execute: 0.8, split: 2.5 },
  volatile: { execute: 0.6, split: 2 },
  illiquid: { execute: 1, split: 3 },
  abnormal: { execute: 0.4, split: 1.2 },
}
export const MEV_BUFFER = 0.4 // % set aside when sandwich risk is flagged
const MAX_CHUNKS = 4

export const pct = (v) => `${v >= 10 ? v.toFixed(1) : v.toFixed(2)}%`

export function assess(pool, side, size) {
  // Trade size relative to the quote-side reserve (half the pool's liquidity).
  const d = size / (pool.tvl / 2)
  // Constant product: a buy overpays the spot price by d, a sell undershoots it by d / (1 + d).
  const impact = (side === 'buy' ? d : d / (1 + d)) * 100
  const fee = pool.feeBps / 100
  const mev = pool.mev ? MEV_BUFFER : 0
  const total = impact + fee + mev
  const cost = { impact, fee, mev, total }

  if (pool.regime === 'unsafe') {
    return { d, cost, verdict: 'Stand down', tone: 'stop', reason: pool.note }
  }
  const limit = POLICY[pool.regime]
  if (total <= limit.execute) {
    return {
      d,
      cost,
      verdict: 'Execute',
      tone: 'go',
      reason: `Estimated cost ${pct(total)} is inside the ${pct(limit.execute)} limit. Simulate, then submit.`,
    }
  }
  if (total <= limit.split) {
    const chunks = Math.min(MAX_CHUNKS, Math.ceil(total / limit.execute))
    return {
      d,
      cost,
      verdict: `Split ×${chunks}`,
      tone: 'adjust',
      reason: `One fill would cost ${pct(total)}. ${chunks} smaller fills, spaced out, let the pool recover in between.`,
    }
  }
  return {
    d,
    cost,
    verdict: 'Wait',
    tone: 'stop',
    reason: `Estimated cost ${pct(total)} is over the ${pct(limit.split)} ceiling for a ${pool.regime} pool. Waiting for depth — or a smaller size.`,
  }
}
