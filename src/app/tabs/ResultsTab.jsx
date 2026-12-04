import { useLive, useEventKey, useSymbols } from '../LiveContext'
import { usePaged, useResource } from '../useResource'
import { Chip, Loaded, LoadMore, Panel, Stats, Table, Td, TxLink, toneOf } from '../ui'
import { capitalize, dayLabel, fmtAmount, fmtBps, fmtPrice, humanize, pct, signedAmount, signedNum, stamp } from '../lib/format'
import { OUTCOME, STATE } from '../lib/words'

const TRADE_STATUS = {
  filled: ['Filled', 'bg-accent/20 text-accent-deep'],
  pending: ['Pending', 'bg-ink text-paper'],
  reverted: ['Reverted', 'bg-secondary/15 text-secondary'],
}
const OUTCOME_ORDER = ['paper_filled', 'live_filled', 'paper_reverted', 'live_reverted', 'wait', 'blocked', 'error']
const rank = (k) => (OUTCOME_ORDER.includes(k) ? OUTCOME_ORDER.indexOf(k) : OUTCOME_ORDER.length)

function Empty({ children }) {
  return <p className="max-w-[60ch] text-[14px] leading-relaxed text-ink/55">{children}</p>
}

/** How the agent is doing: totals, daily P&L, the last 30 days, every trade, and funding once it is on. */
export default function ResultsTab() {
  const { status, pnl } = useLive()
  const sym = useSymbols()
  const tradeKey = useEventKey('trade')
  const fundingKey = useEventKey('funding')
  // The portfolio's own mode, else the agent's; null (no mode shown) until one is known.
  const mode = pnl?.mode ?? status?.mode ?? null
  const fundingOn = (status?.switches?.funding?.mode ?? 'off') !== 'off'
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* totals and the daily line on the left, the 30-day measures beside them */}
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
        <TotalsPanel pnl={pnl} sym={sym} mode={mode} />
        <DailyPanel watch={tradeKey} sym={sym} />
      </div>
      <PerformancePanel watch={tradeKey} />
      <TradesPanel watch={tradeKey} sym={sym} />
      {fundingOn && <FundingPanel watch={fundingKey} sym={sym} />}
    </div>
  )
}

function TotalsPanel({ pnl, sym, mode }) {
  const q = sym.quote
  return (
    <Panel title={mode ? `Totals · ${mode === 'live' ? 'live' : 'paper'}` : 'Totals'}>
      {!pnl ? (
        <Empty>No portfolio yet: it appears after the first tick.</Empty>
      ) : (
        <>
          <Stats
            rows={[
              { k: 'Capital', v: `${fmtAmount(pnl.capitalQuote)} ${q}` },
              { k: 'Realised P&L', v: `${signedAmount(pnl.realizedQuote)} ${q}`, tone: toneOf(pnl.realizedQuote) },
              { k: 'Unrealised P&L', v: `${signedAmount(pnl.unrealizedQuote)} ${q}`, tone: toneOf(pnl.unrealizedQuote) },
              { k: 'Fees paid', v: `${fmtAmount(pnl.feesQuote)} ${q}` },
              { k: 'Gas paid', v: `${fmtAmount(pnl.gasHype)} HYPE` },
              { k: 'Today, realised', v: `${signedAmount(pnl.today?.realizedQuote)} ${q}`, tone: toneOf(pnl.today?.realizedQuote) },
              { k: 'Trades today', v: String(pnl.today?.trades ?? 0) },
              { k: 'Peak capital', v: `${fmtAmount(pnl.peakCapitalQuote)} ${q}` },
            ]}
          />
          {mode === 'paper' && <p className="mt-5 text-[13px] leading-relaxed text-ink/55">Paper money: a practice portfolio, priced on the real pool.</p>}
        </>
      )}
    </Panel>
  )
}

function DailyBars({ days }) {
  const W = 640
  const H = 160
  const mid = H / 2
  const max = Math.max(...days.map((d) => Math.abs(Number(d.pnlQuote) || 0))) || 1
  const step = W / days.length
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Profit or loss per day, oldest on the left" className="mb-5 h-40 w-full">
      <line x1="0" x2={W} y1={mid} y2={mid} stroke="var(--color-ink)" strokeOpacity="0.2" vectorEffect="non-scaling-stroke" />
      {days.map((d, i) => {
        const v = Number(d.pnlQuote) || 0
        const h = Math.max((Math.abs(v) / max) * (mid - 6), 1)
        return (
          <rect key={d.day} x={i * step + step * 0.15} width={step * 0.7} y={v >= 0 ? mid - h : mid} height={h} fill={v >= 0 ? 'var(--color-accent)' : 'var(--color-secondary)'}>
            <title>{`${d.day}: ${signedAmount(v)}`}</title>
          </rect>
        )
      })}
    </svg>
  )
}

function DailyPanel({ watch, sym }) {
  // Its rows change only when a UTC day ends: a trade reloads it at most every 10 min.
  const daily = useResource('/api/pnl/daily?limit=30', { watch, minGapMs: 10 * 60_000 })
  const empty = 'No full day yet: a day appears here once it ends at 00:00 UTC. Today so far is in the totals above.'
  return (
    <Panel title="Daily P&L · UTC days" className="flex-1">
      <Loaded resource={daily} empty={empty}>
        {() => {
          const days = daily.data?.items ?? []
          if (days.length === 0) return <Empty>{empty}</Empty>
          return (
            <>
              <DailyBars days={[...days].reverse()} />
              <Table
                caption="Profit or loss per UTC day, newest first"
                head={[{ label: 'Day' }, { label: 'Start' }, { label: 'End' }, { label: 'P&L' }, { label: 'Trades' }, { label: 'Fees' }]}
                minWidth="32rem"
              >
                {days.map((d) => (
                  <tr key={d.day}>
                    <Td className="tabular-nums text-ink/70">{dayLabel(d.day)}</Td>
                    <Td className="tabular-nums">{fmtAmount(d.startCapitalQuote)}</Td>
                    <Td className="tabular-nums">{fmtAmount(d.endCapitalQuote)}</Td>
                    <Td className={`tabular-nums ${toneOf(d.pnlQuote)}`}>
                      {signedAmount(d.pnlQuote)} {sym.quote}
                    </Td>
                    <Td className="tabular-nums">{d.trades ?? 0}</Td>
                    <Td className="tabular-nums">{fmtAmount(d.feesQuote)}</Td>
                  </tr>
                ))}
              </Table>
            </>
          )
        }}
      </Loaded>
    </Panel>
  )
}

function PerformancePanel({ watch }) {
  // The server keeps this answer for 60 s, so asking more often gains nothing.
  const perf = useResource('/api/performance', { watch, minGapMs: 60_000 })
  return (
    <Panel title={`The last ${perf.data?.windowDays ?? 30} days`} className="lg:col-span-5">
      <Loaded resource={perf} empty="Nothing measured yet.">
        {() => {
          const p = perf.data
          const m = p.markouts ?? {}
          const outcomes = Object.entries(p.outcomes ?? {}).sort(([a], [b]) => rank(a) - rank(b))
          const blocked = Object.entries(p.blockedBy ?? {})
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
          const byState = Object.entries(p.pnlByState ?? {}).flatMap(([state, sides]) => Object.entries(sides ?? {}).map(([side, r]) => ({ state, side, ...r })))
          return (
            <>
              <Stats
                className="grid-cols-2"
                rows={[
                  { k: 'Fills', v: String(p.fills ?? 0) },
                  { k: 'Average cost', v: fmtBps(p.costBps) },
                  { k: 'Moved against it in 5 min', v: pct(p.adverse?.share, 0) },
                  { k: 'Price after 1 / 5 / 30 min', v: `${signedNum(m.m1)} / ${signedNum(m.m5)} / ${signedNum(m.m30)} bps` },
                ]}
              />
              <p className="mt-3 text-[13px] leading-relaxed text-ink/55">
                Price after: how far the pool moved after its fills, in bps, positive when it moved in its favour. The learner measures it once a day.
              </p>
              <h3 className="caption mt-6 text-ink/55">Decisions</h3>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {outcomes.length === 0 && <li className="text-ink/55">None in this window.</li>}
                {outcomes.map(([k, n]) => (
                  <li key={k} className="flex justify-between gap-4 border-b border-ink/8 pb-1.5">
                    <span className="text-ink/70">{OUTCOME[k]?.[0] ?? capitalize(humanize(k))}</span>
                    <span className="tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
              {blocked.length > 0 && (
                <>
                  <h3 className="caption mt-6 text-ink/55">What blocked trades</h3>
                  <ul className="mt-2 space-y-1.5 text-[13px]">
                    {blocked.map(([k, n]) => (
                      <li key={k} className="flex justify-between gap-4 border-b border-ink/8 pb-1.5">
                        <span className="text-ink/70">{capitalize(humanize(k))}</span>
                        <span className="tabular-nums">{n}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {byState.length > 0 && (
                <div className="mt-6">
                  <h3 className="caption mb-2 text-ink/55">By market state</h3>
                  <Table
                    caption="Fills by market state and side"
                    head={[{ label: 'State' }, { label: 'Side' }, { label: 'Fills' }, { label: 'Volume' }, { label: 'Edge' }, { label: '30 min later' }]}
                    minWidth="30rem"
                  >
                    {byState.map((r) => (
                      <tr key={`${r.state}:${r.side}`}>
                        <Td>{STATE[r.state]?.label ?? humanize(r.state)}</Td>
                        <Td>{capitalize(r.side)}</Td>
                        <Td className="tabular-nums">{r.n}</Td>
                        <Td className="tabular-nums">{fmtAmount(r.volumeQuote)}</Td>
                        <Td className={`tabular-nums ${toneOf(r.edgeQuote)}`}>{signedAmount(r.edgeQuote)}</Td>
                        <Td className={`tabular-nums ${toneOf(r.m30Quote)}`}>{signedAmount(r.m30Quote)}</Td>
                      </tr>
                    ))}
                  </Table>
                </div>
              )}
            </>
          )
        }}
      </Loaded>
    </Panel>
  )
}

function TradeRow({ t, sym }) {
  const buy = t.side === 'buy'
  const [label, tone] = TRADE_STATUS[t.status] ?? [capitalize(String(t.status ?? '')), 'bg-ink/10 text-ink/75']
  const m = t.markouts
  return (
    <tr>
      <Td className="tabular-nums text-ink/70">{stamp(t.at)}</Td>
      <Td className="font-medium">{buy ? 'Buy' : 'Sell'}</Td>
      <Td className="tabular-nums">
        {fmtAmount(t.amountIn)} {buy ? sym.quote : sym.token}
      </Td>
      <Td className="tabular-nums">
        {fmtAmount(t.amountOut)} {buy ? sym.token : sym.quote}
      </Td>
      <Td className="tabular-nums">{fmtPrice(t.price)}</Td>
      <Td className="tabular-nums">{fmtAmount(t.fee)}</Td>
      <Td className="tabular-nums">{fmtBps(t.impactBps)}</Td>
      <Td className="tabular-nums">{fmtBps(t.slippageBps)}</Td>
      <Td className="tabular-nums">{m ? `${signedNum(m.m1)} / ${signedNum(m.m5)} / ${signedNum(m.m30)} bps` : 'not measured yet'}</Td>
      <Td className="tabular-nums text-ink/70">{t.versionId ?? '—'}</Td>
      <Td>
        <Chip chip={[`${label}${t.mode === 'paper' ? ' · paper' : ''}`, tone]} />
        {t.stuck && <span className="mt-1 block text-[12px] text-secondary">Stuck: {t.error}</span>}
        {t.settledBy === 'operator' && <span className="mt-1 block text-[12px] text-ink/55">Settled by the operator</span>}
        {t.txHash && (
          <span className="mt-1 block text-[12px]">
            <TxLink hash={t.txHash} />
          </span>
        )}
      </Td>
    </tr>
  )
}

function TradesPanel({ watch, sym }) {
  const trades = usePaged('/api/trades?limit=50', (t) => t.id, { watch })
  const empty = 'No trades yet: it trades when the price moves past its threshold.'
  return (
    <Panel title={['Trades', trades.data?.mode, 'newest first'].filter(Boolean).join(' · ')} className="lg:col-span-12">
      <Loaded resource={trades} empty={empty}>
        {() =>
          trades.items.length === 0 ? (
            <Empty>{empty}</Empty>
          ) : (
            <>
              <Table
                caption="The agent’s trades, newest first"
                head={[
                  { label: 'Time' },
                  { label: 'Side' },
                  { label: 'Paid' },
                  { label: 'Received' },
                  { label: 'Price' },
                  { label: 'Fee' },
                  { label: 'Impact' },
                  { label: 'Slippage' },
                  { label: 'After 1 / 5 / 30 min' },
                  { label: 'Version' },
                  { label: 'Status' },
                ]}
                minWidth="72rem"
              >
                {trades.items.map((t) => (
                  <TradeRow key={t.id} t={t} sym={sym} />
                ))}
              </Table>
              <LoadMore list={trades} />
            </>
          )
        }
      </Loaded>
    </Panel>
  )
}

function FundingPanel({ watch, sym }) {
  // While polling, every snapshot moves `watch`: at most once a minute is plenty for an hourly cycle.
  const cycles = usePaged('/api/funding?limit=20', (f) => f.id, { watch, minGapMs: 60_000 })
  const empty = 'No funding cycle yet: one runs every hour by default once funding is on.'
  return (
    <Panel title="Funding · creator fees into the trading wallet" className="lg:col-span-12">
      <Loaded resource={cycles} empty={empty}>
        {() =>
          cycles.items.length === 0 ? (
            <Empty>{empty}</Empty>
          ) : (
            <>
              <Table
                caption="Funding cycles, newest first"
                head={[{ label: 'Time' }, { label: 'Mode' }, { label: 'Status' }, { label: 'Claimed' }, { label: 'To trading' }, { label: 'To owner' }, { label: 'Steps' }]}
                minWidth="56rem"
              >
                {cycles.items.map((f) => (
                  <tr key={f.id}>
                    <Td className="tabular-nums text-ink/70">{stamp(f.at)}</Td>
                    <Td>{capitalize(f.mode)}</Td>
                    <Td>
                      {capitalize(f.status)}
                      {f.error && <span className="mt-1 block text-[12px] text-secondary">{f.error}</span>}
                    </Td>
                    <Td className="tabular-nums">
                      {fmtAmount(f.claimed)} {sym.quote}
                    </Td>
                    <Td className="tabular-nums">
                      {fmtAmount(f.toTrading)} {sym.quote}
                    </Td>
                    <Td className="tabular-nums">
                      {fmtAmount(f.toOwner)} {sym.quote}
                    </Td>
                    <Td>
                      <ul className="space-y-1">
                        {(f.steps ?? []).map((s, i) => (
                          <li key={`${s.name}-${i}`}>
                            {humanize(s.name)}: {s.status} {s.hash && <TxLink hash={s.hash} />}
                          </li>
                        ))}
                      </ul>
                    </Td>
                  </tr>
                ))}
              </Table>
              <LoadMore list={cycles} />
            </>
          )
        }
      </Loaded>
    </Panel>
  )
}
