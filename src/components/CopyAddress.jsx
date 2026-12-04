import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { shortAddress, site } from '../config/site'
import { CheckIcon, CopyIcon } from './Icons'

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Clipboard API is unavailable on insecure origins; fall back.
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

const tones = {
  light: 'border-ink/15 text-ink hover:border-ink/40',
  dark: 'border-paper/20 text-paper hover:border-paper/50',
}

/** Contract address chip. Click to copy. Address comes from src/config/site.js. */
export default function CopyAddress({ tone = 'light', className = '' }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const onCopy = async () => {
    if (!(await copyText(site.contractAddress))) return
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }

  // No address configured yet (VITE_CONTRACT_ADDRESS): say so, copy nothing.
  if (!site.contractAddress) {
    return (
      <span
        className={`inline-flex h-12 max-w-full items-center gap-3 rounded-full border pl-4 pr-5 font-mono text-xs ${tones[tone]} ${className}`}
      >
        <span className="label opacity-55">CA</span>
        <span className="opacity-70">Coming soon</span>
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={`Copy contract address ${site.contractAddress}`}
      className={`group inline-flex h-12 max-w-full cursor-pointer items-center gap-3 rounded-full border pl-4 pr-1.5 font-mono text-xs transition-colors duration-300 ${tones[tone]} ${className}`}
    >
      <span className="label opacity-55">CA</span>
      <span className="relative block overflow-hidden">
        <span
          className={`block truncate transition-all duration-300 ease-expo ${copied ? '-translate-y-full opacity-0' : ''}`}
        >
          <span className="xl:hidden">{shortAddress(site.contractAddress, 10, 8)}</span>
          <span className="hidden xl:inline">{site.contractAddress}</span>
        </span>
        <span
          aria-hidden
          className={`absolute inset-0 flex items-center transition-all duration-300 ease-expo ${copied ? '' : 'translate-y-full opacity-0'}`}
        >
          Copied to clipboard
        </span>
      </span>
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-300 ${
          tone === 'dark' ? 'bg-paper/10 group-hover:bg-paper/20' : 'bg-ink/[0.07] group-hover:bg-ink/15'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={copied ? 'check' : 'copy'}
            initial={{ scale: 0.4, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.4, opacity: 0, rotate: 30 }}
            transition={{ duration: 0.18 }}
          >
            {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
          </motion.span>
        </AnimatePresence>
      </span>
      <span role="status" className="sr-only">
        {copied ? 'Contract address copied' : ''}
      </span>
    </button>
  )
}
