/**
 * Example pools for the execution demo — hard-coded, no API.
 * Everything here is illustrative: the symbols, addresses and numbers are
 * made up. Replace this list (or swap it for a fetch) when there is real data.
 *
 * tvl:        total liquidity in the pool, USD (half of it is the quote side)
 * feeBps:     swap fee, basis points
 * volatility: 0–100, how hard the price has been swinging
 * dPct:       how far the price is from its moving average, %
 * state:      the market state the live agent's rules would give it (src/lib/agentRules.js)
 */
import { stateLabel } from '../lib/agentRules.js'

export const pools = [
  {
    id: 'nova',
    symbol: 'NOVA',
    address: '0x4e7a1c93b2d8f05e6a3c9b7d2f1e4a8c5b6d0e21',
    tvl: 420_000,
    feeBps: 30,
    volatility: 22,
    dPct: -1.6,
    state: 'calm',
    note: 'Deep, two-sided flow. The price has dipped below its average.',
  },
  {
    id: 'kiln',
    symbol: 'KILN',
    address: '0x91c4e7b2a8f03d5c6e1b9a47d2f8c3e05a7b4d10',
    tvl: 210_000,
    feeBps: 30,
    volatility: 30,
    dPct: 0.4,
    state: 'calm',
    note: 'Steady pool, price close to its average.',
  },
  {
    id: 'tide',
    symbol: 'TIDE',
    address: '0xb05e1d93c7a2f48e6b0d5c9a31e7f2846cd09a13',
    tvl: 150_000,
    feeBps: 30,
    volatility: 46,
    dPct: 2.4,
    state: 'trending_up',
    note: 'Price rising on steady buying, now well above its average.',
  },
  {
    id: 'fern',
    symbol: 'FERN',
    address: '0x42d8a6f1e9c3b75042ad6e8f1c9b3d7e5a20f6b8',
    tvl: 96_000,
    feeBps: 100,
    volatility: 52,
    dPct: -5.2,
    state: 'trending_down',
    note: 'Sustained selling on a higher fee tier. It does not catch a falling price.',
  },
  {
    id: 'orbit',
    symbol: 'ORBIT',
    address: '0xe6a13b9d4c7f20e58a1b6d3c9f04e7a2b5d81c47',
    tvl: 46_000,
    feeBps: 30,
    volatility: 84,
    dPct: -3.1,
    state: 'volatile',
    note: 'Large, fast swings in both directions.',
  },
  {
    id: 'halo',
    symbol: 'HALO',
    address: '0x8c20f5a7d1e94b36c08e2a5f7d1b9c4e36a0d792',
    tvl: 64_000,
    feeBps: 30,
    volatility: 63,
    dPct: 1.2,
    state: 'manipulated',
    note: 'Rapid buy-then-sell pattern from a few wallets — a risk signal, not proof.',
  },
  {
    id: 'moth',
    symbol: 'MOTH',
    address: '0x3f7b0c5e9a2d8146f3b7c0e5a9d2861f4c7e0b35',
    tvl: 14_000,
    feeBps: 30,
    volatility: 57,
    dPct: 2.0,
    state: 'thin',
    note: 'Shallow reserves. Even small trades move the price.',
  },
  {
    id: 'dusk',
    symbol: 'DUSK',
    address: '0xd1946e2a8b5c03f7d19a4e6b2c8f50a3e7d6b9f4',
    tvl: 9_000,
    feeBps: 30,
    volatility: 92,
    dPct: -8.0,
    state: 'unknown',
    note: 'Liquidity was pulled in the last hour; too little settled data to judge.',
  },
]

/** Case-insensitive match on symbol, address or market state. Empty query = everything. */
export function searchPools(query) {
  const q = query.trim().toLowerCase().replace(/^\$/, '')
  if (!q) return pools
  return pools.filter(
    (pool) =>
      pool.symbol.toLowerCase().includes(q) ||
      pool.address.toLowerCase().includes(q) ||
      stateLabel(pool.state).toLowerCase().startsWith(q),
  )
}
