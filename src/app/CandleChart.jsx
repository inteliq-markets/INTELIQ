import { useId, useLayoutEffect, useRef, useState } from 'react'
import { fmtAmount, fmtPrice } from './lib/format'
import { priceTicks } from './lib/candles'

// The site's palette: teal cyan for up and for buys, a soft rose for down and for sells.
export const UP = '#22b8c2'
export const UP_DEEP = '#158891'
export const DOWN = '#e0697d'

const AXIS = 76 // px, the value labels on the right
const TIME = 26 // px, the time labels underneath
const VOL = 56 // px, the volume bars
const GAP = 14
const TOP = 10
const ROOM = 20 // px kept clear above the highest and below the lowest point, for the markers

const hm = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
const hms = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
const dm = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const full = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

function timeLabel(t, intervalMs) {
  const d = new Date(t)
  if (intervalMs >= 24 * 3600_000) return dm.format(d)
  if (intervalMs < 60_000) return hms.format(d)
  if (d.getHours() === 0 && d.getMinutes() === 0) return dm.format(d)
  return hm.format(d)
}

const isUp = (c) => c.close >= c.open
const changeOf = (c) => (c.open ? (c.close / c.open - 1) * 100 : 0)

/** A smooth curve through the points that never overshoots them (monotone cubic). */
function smoothPath(pts) {
  if (pts.length < 2) return ''
  const n = pts.length
  const dx = []
  const m = []
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(pts[i + 1][0] - pts[i][0])
    m.push((pts[i + 1][1] - pts[i][1]) / (dx[i] || 1))
  }
  const t = [m[0]]
  for (let i = 1; i < n - 1; i += 1) t.push(m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]))
  t.push(m[n - 2])
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < n - 1; i += 1) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const h = dx[i] / 3
    d += ` C${(x0 + h).toFixed(1)},${(y0 + t[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - t[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`
  }
  return d
}

/** The readout above the chart: the hovered candle, or the newest one. */
function Legend({ candle, sym, format, intervalMs }) {
  if (!candle) return <p className="min-h-[1.5rem]" />
  const ch = changeOf(candle)
  const ours = [candle.ourBuys && `bought ×${candle.ourBuys}`, candle.ourSells && `sold ×${candle.ourSells}`].filter(Boolean).join(' · ')
  return (
    <p className="flex min-h-[1.5rem] flex-wrap items-baseline gap-x-4 gap-y-1 text-[12.5px] tabular-nums text-ink/50">
      <span className="font-medium text-ink/80">{full.format(new Date(candle.t))}{intervalMs < 60_000 && `:${String(new Date(candle.t).getSeconds()).padStart(2, '0')}`}</span>
      <span>
        Open <b className="font-medium text-ink">{format(candle.open)}</b>
      </span>
      <span>
        High <b className="font-medium text-ink">{format(candle.high)}</b>
      </span>
      <span>
        Low <b className="font-medium text-ink">{format(candle.low)}</b>
      </span>
      <span>
        Close <b className="font-medium text-ink">{format(candle.close)}</b>
      </span>
      <span className="rounded-full px-2 py-0.5 font-medium" style={{ color: ch >= 0 ? UP_DEEP : DOWN, background: ch >= 0 ? `${UP}1f` : `${DOWN}1c` }}>
        {ch >= 0 ? '+' : '−'}
        {Math.abs(ch).toFixed(2)}%
      </span>
      <span>
        Vol <b className="font-medium text-ink">{fmtAmount(candle.volume)}</b> {sym.quote} · {candle.trades} {candle.trades === 1 ? 'trade' : 'trades'}
      </span>
      {ours && <span className="font-medium text-ink/80">INTELIQ {ours}</span>}
    </p>
  )
}

/** A small round marker for INTELIQ's own trade: B (buy) or S (sell). */
function Marker({ x, y, buy }) {
  return (
    <g className="pointer-events-none">
      <circle cx={x} cy={y} r="7" fill={buy ? UP_DEEP : DOWN} stroke="var(--color-paper)" strokeWidth="2" />
      <text x={x} y={y + 3} textAnchor="middle" fill="#fff" className="text-[8.5px] font-bold">
        {buy ? 'B' : 'S'}
      </text>
    </g>
  )
}

/**
 * The pool's chart, drawn in pixels (so text and shapes never stretch):
 * a smooth line or candles, a value axis, volume underneath, the current
 * value on the axis, and INTELIQ's own buys (B) and sells (S).
 */
export default function CandleChart({ candles, intervalMs, sym, format = fmtPrice, mode = 'candles' }) {
  const box = useRef(null)
  const gid = useId().replace(/:/g, '')
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return undefined
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const real = candles.filter((c) => !c.empty)
  const { w, h } = size
  const ready = w > AXIS + 40 && h > TIME + VOL + 80 && real.length > 0

  let body = null
  if (ready) {
    const plotW = w - AXIS
    const priceBottom = h - TIME - VOL - GAP
    const volTop = priceBottom + GAP
    const volBottom = h - TIME
    const n = candles.length
    const slot = plotW / n
    const cx = (k) => slot * (k + 0.5)
    const bw = Math.max(2, Math.min(11, slot * 0.6))
    const line = mode === 'line'

    const lows = real.map((c) => (line ? c.close : c.low))
    const highs = real.map((c) => (line ? c.close : c.high))
    let lo = Math.min(...lows)
    let hi = Math.max(...highs)
    if (!(hi > lo)) {
      lo *= 0.995
      hi *= 1.005
    }
    const top = TOP + ROOM
    const bottom = priceBottom - ROOM
    const y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top)
    const span = (hi - lo) / (bottom - top)
    const axisLo = lo - span * (priceBottom - bottom)
    const axisHi = hi + span * (top - TOP)
    const maxVol = Math.max(...real.map((c) => c.volume)) || 1
    const vy = (v) => volBottom - (v / maxVol) * (VOL - 4)

    // labels that would sit under the current-value tag are left out
    const tagY = y(real[real.length - 1].close)
    const ticks = priceTicks(axisLo, axisHi, 5).filter((v) => y(v) > TOP + 8 && y(v) < priceBottom - 8 && Math.abs(y(v) - tagY) > 16)
    const every = Math.max(1, Math.ceil((intervalMs < 60_000 ? 120 : 96) / slot))
    const timeTicks = candles.map((c, k) => k).filter((k) => (n - 1 - k) % every === 0 && cx(k) > 24 && cx(k) < plotW - 24)

    const last = real[real.length - 1]
    const trendUp = last.close >= real[0].open
    const lastColor = line ? (trendUp ? UP_DEEP : DOWN) : isUp(last) ? UP_DEEP : DOWN
    const lastY = y(last.close)

    const pts = candles.map((c, k) => (c.empty ? null : [cx(k), y(c.close)])).filter(Boolean)
    const curve = smoothPath(pts)
    const area = pts.length > 1 ? `${curve} L${pts[pts.length - 1][0].toFixed(1)},${priceBottom} L${pts[0][0].toFixed(1)},${priceBottom} Z` : ''
    const lineColor = trendUp ? UP : DOWN

    const tw = intervalMs < 60_000 ? 72 : 60 // the hovered time's pill
    const hc = hover !== null && !candles[hover]?.empty ? candles[hover] : null

    body = (
      <svg width={w} height={h} className="absolute inset-0 block select-none" role="img" aria-label={`${sym.token} / ${sym.quote}, one ${line ? 'point' : 'candle'} per ${intervalMs < 60_000 ? `${intervalMs / 1000} s` : `${Math.round(intervalMs / 60_000)} min`}, with volume`}>
        <defs>
          <linearGradient id={`fill${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={lineColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* grid: faint horizontal lines only */}
        {ticks.map((v) => (
          <g key={v}>
            <line x1="0" x2={plotW} y1={y(v)} y2={y(v)} stroke="var(--color-ink)" strokeOpacity="0.06" strokeDasharray="1 5" strokeLinecap="round" />
            <text x={plotW + 12} y={y(v) + 4} className="fill-ink/45 text-[11px] tabular-nums">
              {format(v)}
            </text>
          </g>
        ))}
        {timeTicks.map((k) => (
          <text key={candles[k].t} x={cx(k)} y={h - 7} textAnchor="middle" className="fill-ink/45 text-[11px] tabular-nums">
            {timeLabel(candles[k].t, intervalMs)}
          </text>
        ))}

        {/* hover crosshair */}
        {hc && <line x1={cx(hover)} x2={cx(hover)} y1={TOP} y2={volBottom} stroke="var(--color-ink)" strokeOpacity="0.18" strokeDasharray="3 4" />}

        {/* volume */}
        {candles.map((c, k) =>
          c.empty || !c.volume ? null : (
            <rect
              key={`v${c.t}`}
              x={cx(k) - bw / 2}
              y={vy(c.volume)}
              width={bw}
              height={Math.max(2, volBottom - vy(c.volume))}
              rx={Math.min(2.5, bw / 2)}
              fill={isUp(c) ? UP : DOWN}
              fillOpacity={hover === k ? 0.55 : 0.28}
            />
          ),
        )}

        {line ? (
          <g>
            <path d={area} fill={`url(#fill${gid})`} />
            <path d={curve} fill="none" stroke={lineColor} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
          </g>
        ) : (
          /* candles: a period with no trades shows nothing, so the eye follows the trades */
          candles.map((c, k) => {
            if (c.empty || (!c.trades && c.high === c.low)) return null
            const color = isUp(c) ? UP : DOWN
            const bt = y(Math.max(c.open, c.close))
            const bb = y(Math.min(c.open, c.close))
            const bh = Math.max(2, bb - bt)
            return (
              <g key={c.t} opacity={hc && hover !== k ? 0.55 : 1} className="transition-opacity duration-200">
                <line x1={cx(k)} x2={cx(k)} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth="1.25" strokeLinecap="round" />
                <rect x={cx(k) - bw / 2} y={bh === 2 ? bt - 1 : bt} width={bw} height={bh} rx={Math.min(2, bw / 3)} fill={color} />
              </g>
            )
          })
        )}

        {/* INTELIQ's own trades: buys under the candle, sells over it (on the line in line mode) */}
        {candles.map((c, k) => {
          if (c.empty || (!c.ourBuys && !c.ourSells)) return null
          const both = c.ourBuys > 0 && c.ourSells > 0
          if (line) {
            const yy = y(c.close)
            return (
              <g key={`m${c.t}`}>
                {c.ourBuys > 0 && <Marker x={cx(k)} y={both ? yy + 9 : yy} buy />}
                {c.ourSells > 0 && <Marker x={cx(k)} y={both ? yy - 9 : yy} />}
              </g>
            )
          }
          return (
            <g key={`m${c.t}`}>
              {c.ourBuys > 0 && <Marker x={cx(k)} y={y(c.low) + 12} buy />}
              {c.ourSells > 0 && <Marker x={cx(k)} y={y(c.high) - 12} />}
            </g>
          )
        })}

        {/* the current value */}
        <line x1="0" x2={plotW} y1={lastY} y2={lastY} stroke={lastColor} strokeOpacity="0.45" strokeDasharray="1 4" strokeLinecap="round" />
        {line && <circle cx={pts[pts.length - 1][0]} cy={lastY} r="4" fill={lineColor} stroke="var(--color-paper)" strokeWidth="2" />}
        <rect x={plotW + 4} y={lastY - 11} width={AXIS - 6} height="22" rx="11" fill={lastColor} />
        <text x={plotW + 4 + (AXIS - 6) / 2} y={lastY + 4} textAnchor="middle" fill="#fff" className="text-[11px] font-semibold tabular-nums">
          {format(last.close)}
        </text>

        {/* hovered value and time */}
        {hc && (
          <g className="pointer-events-none">
            <rect x={plotW + 4} y={y(hc.close) - 11} width={AXIS - 6} height="22" rx="11" fill="var(--color-ink)" />
            <text x={plotW + 4 + (AXIS - 6) / 2} y={y(hc.close) + 4} textAnchor="middle" fill="#fff" className="text-[11px] font-medium tabular-nums">
              {format(hc.close)}
            </text>
            <rect x={Math.min(Math.max(cx(hover) - tw / 2, 0), plotW - tw)} y={h - 22} width={tw} height="20" rx="10" fill="var(--color-ink)" />
            <text x={Math.min(Math.max(cx(hover), tw / 2), plotW - tw / 2)} y={h - 8} textAnchor="middle" fill="#fff" className="text-[11px] font-medium tabular-nums">
              {timeLabel(hc.t, intervalMs)}
            </text>
          </g>
        )}

        {/* pointer target */}
        <rect
          x="0"
          y="0"
          width={plotW}
          height={volBottom}
          fill="transparent"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            setHover(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - rect.left) / slot))))
          }}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
    )
  }

  const shown = hover !== null && !candles[hover]?.empty ? candles[hover] : real[real.length - 1]
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Legend candle={shown} sym={sym} format={format} intervalMs={intervalMs} />
      {/* the chart fills whatever height the panel has, at least 20rem */}
      <div ref={box} className="relative mt-3 min-h-[20rem] w-full flex-1">
        {body}
      </div>
    </div>
  )
}
