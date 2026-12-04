/**
 * Example pools for the execution demo — hard-coded, no API.
 * Everything here is illustrative: the symbols, addresses and numbers are
 * made up. Replace this list (or swap it for a fetch) when there is real data.
 *
 * tvl:        total liquidity in the pool, USD (half of it is the quote side)
 * feeBps:     swap fee, basis points
 * volatility: 0–100, how hard the price has been swinging
 * top10:      share of supply held by the ten largest wallets, %
 * mev:        sandwich-shaped or buy-then-sell activity spotted nearby
 * regime:     how the agent classifies the market right now (see REGIMES)
 */
export const REGIMES = ['normal', 'trending', 'volatile', 'illiquid', 'abnormal', 'unsafe']

export const pools = [
  {
    id: 'nova',
    symbol: 'NOVA',
    address: '0x4e7a1c93b2d8f05e6a3c9b7d2f1e4a8c5b6d0e21',
    tvl: 420_000,
    feeBps: 30,
    volatility: 22,
    top10: 18,
    mev: false,
    regime: 'normal',
    note: 'Deep, two-sided flow. Quotes can stay tight.',
  },
  {
    id: 'kiln',
    symbol: 'KILN',
    address: '0x91c4e7b2a8f03d5c6e1b9a47d2f8c3e05a7b4d10',
    tvl: 210_000,
    feeBps: 30,
    volatility: 30,
    top10: 24,
    mev: false,
    regime: 'normal',
    note: 'Steady pool with balanced buying and selling.',
  },
  {
    id: 'tide',
    symbol: 'TIDE',
    address: '0xb05e1d93c7a2f48e6b0d5c9a31e7f2846cd09a13',
    tvl: 150_000,
    feeBps: 30,
    volatility: 46,
    top10: 29,
    mev: false,
    regime: 'trending',
    note: 'Price drifting up on steady buying. The agent does not chase it.',
  },
  {
    id: 'fern',
    symbol: 'FERN',
    address: '0x42d8a6f1e9c3b75042ad6e8f1c9b3d7e5a20f6b8',
    tvl: 96_000,
    feeBps: 100,
    volatility: 52,
    top10: 33,
    mev: false,
    regime: 'trending',
    note: 'Higher fee tier and persistent one-sided flow.',
  },
  {
    id: 'orbit',
    symbol: 'ORBIT',
    address: '0xe6a13b9d4c7f20e58a1b6d3c9f04e7a2b5d81c47',
    tvl: 46_000,
    feeBps: 30,
    volatility: 84,
    top10: 41,
    mev: true,
    regime: 'volatile',
    note: 'Large swings and sandwich-shaped transactions nearby.',
  },
  {
    id: 'halo',
    symbol: 'HALO',
    address: '0x8c20f5a7d1e94b36c08e2a5f7d1b9c4e36a0d792',
    tvl: 64_000,
    feeBps: 30,
    volatility: 63,
    top10: 71,
    mev: true,
    regime: 'abnormal',
    note: 'Rapid buy-then-sell pattern from a few wallets — a risk signal, not proof.',
  },
  {
    id: 'moth',
    symbol: 'MOTH',
    address: '0x3f7b0c5e9a2d8146f3b7c0e5a9d2861f4c7e0b35',
    tvl: 14_000,
    feeBps: 30,
    volatility: 57,
    top10: 62,
    mev: false,
    regime: 'illiquid',
    note: 'Shallow reserves. Even small sizes move the price.',
  },
  {
    id: 'dusk',
    symbol: 'DUSK',
    address: '0xd1946e2a8b5c03f7d19a4e6b2c8f50a3e7d6b9f4',
    tvl: 9_000,
    feeBps: 30,
    volatility: 92,
    top10: 88,
    mev: false,
    regime: 'unsafe',
    note: 'Liquidity was pulled in the last hour. The circuit breaker is holding every action.',
  },
]

/** Case-insensitive match on symbol, address or regime. Empty query = everything. */
export function searchPools(query) {
  const q = query.trim().toLowerCase().replace(/^\$/, '')
  if (!q) return pools
  return pools.filter(
    (pool) =>
      pool.symbol.toLowerCase().includes(q) ||
      pool.address.toLowerCase().includes(q) ||
      pool.regime.startsWith(q),
  )
}
