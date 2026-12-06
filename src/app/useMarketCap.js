import { useEffect, useState } from 'react'
import { network } from '../config/site'

// Public endpoints, both open to browsers. Elysium's RPC can be overridden with VITE_RPC_URL.
const RPC = network.rpcUrl || 'https://rpc.elysium.kinetiq.xyz'
const PRICES = 'https://api.hyperliquid.xyz/info'
const TOTAL_SUPPLY = '0x18160ddd' // totalSupply()

async function post(url, body, signal) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal })
  if (!res.ok) throw new Error(`${res.status}`)
  return res.json()
}

/**
 * What the market cap needs: the token's supply (read once from the chain)
 * and the quote token's dollar price (from Hyperliquid, every minute).
 * → { supply, quoteUsd }, each null until known.
 */
export function useMarketCap({ token, tokenDecimals = 18, quoteSymbol }) {
  const [supply, setSupply] = useState(null)
  const [quoteUsd, setQuoteUsd] = useState(null)

  useEffect(() => {
    if (!token) return undefined
    const ctrl = new AbortController()
    post(RPC, { jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: token, data: TOTAL_SUPPLY }, 'latest'] }, ctrl.signal)
      .then((r) => {
        if (r?.result && r.result !== '0x') setSupply(Number(BigInt(r.result)) / 10 ** (tokenDecimals ?? 18))
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [token, tokenDecimals])

  useEffect(() => {
    if (!quoteSymbol) return undefined
    const ctrl = new AbortController()
    const load = () =>
      post(PRICES, { type: 'allMids' }, ctrl.signal)
        .then((mids) => {
          const usd = Number(mids?.[quoteSymbol])
          if (Number.isFinite(usd) && usd > 0) setQuoteUsd(usd)
        })
        .catch(() => {})
    load()
    const id = setInterval(load, 60_000)
    return () => {
      ctrl.abort()
      clearInterval(id)
    }
  }, [quoteSymbol])

  return { supply, quoteUsd }
}
