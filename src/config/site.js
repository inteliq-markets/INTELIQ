/**
 * Site-wide settings. Every value can be set from the environment (a .env
 * file locally, or Netlify → Site settings → Environment variables), so going
 * live needs no code changes. The values after `||` are only fallbacks.
 * See .env.example for the full list.
 */
const env = import.meta.env

const number = (value, fallback) => {
  const n = Number(value)
  return Number.isFinite(n) && value !== '' && value !== undefined ? n : fallback
}

export const site = {
  name: 'INTELIQ',
  tagline: 'A Self-Learning Intelligence for Smarter Market Making',
  ticker: env.VITE_TICKER || 'INTELIQ',
  chain: 'Elysium',
  launchpad: 'Montra',

  // $INTELIQ contract address (CA). Empty until the token is live: the address
  // chip then says "Coming soon" instead of showing a fake address.
  contractAddress: env.VITE_CONTRACT_ADDRESS || '',

  // Where to buy the token. Not linked anywhere at the moment (the buy buttons
  // were removed); kept so they can come back without hunting for the URL.
  buyUrl: env.VITE_BUY_URL || 'https://www.ponsfamily.com/launchpad',

  // Montra launchpad home — used where creators are sent to launch a token.
  launchpadUrl: env.VITE_LAUNCHPAD_URL || '',

  socials: {
    twitter: env.VITE_TWITTER_URL || 'https://x.com/',
    // The app's GitHub (repository or organisation).
    github: env.VITE_GITHUB_URL || 'https://github.com/IntelIQ-Team/INTELIQ',
  },
}

/**
 * The Elysium network, as the wallet needs it (EIP-3085 / EIP-1193 style).
 * When `id` is set, the app asks the wallet to switch to — or add — this
 * network before signing anything.
 */
export const network = {
  id: number(env.VITE_CHAIN_ID, null),
  name: env.VITE_CHAIN_NAME || 'Elysium',
  rpcUrl: env.VITE_RPC_URL || '',
  explorerUrl: (env.VITE_EXPLORER_URL || '').replace(/\/$/, ''),
  currency: {
    name: env.VITE_NATIVE_NAME || 'Elysium',
    symbol: env.VITE_NATIVE_SYMBOL || 'ELY',
    decimals: number(env.VITE_NATIVE_DECIMALS, 18),
  },
}

/** Link to a transaction on the block explorer, or null when none is configured. */
export function txUrl(hash) {
  return network.explorerUrl && hash ? `${network.explorerUrl}/tx/${hash}` : null
}

/** 0x1234…abcd */
export function shortAddress(address, lead = 6, tail = 4) {
  if (!address || address.length <= lead + tail + 1) return address
  return `${address.slice(0, lead)}…${address.slice(-tail)}`
}
