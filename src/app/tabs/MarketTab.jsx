import { site } from '../../config/site'
import { useSymbols } from '../LiveContext'
import { usePaged } from '../useResource'
import { Chip, Loaded, LoadMore, Panel, Stats, Table, Td, TxLink, useNow } from '../ui'
import { DASH, fmtAmount, fmtPrice, stamp } from '../lib/format'
import { lastHourSummary } from '../lib/swaps'

/** The market it reacts to: every swap in the pool, by anyone, and the last hour in one line. */
export default function MarketTab() {
  const sym = useSymbols()
  const now = useNow(5000)
  // No stream event carries swaps: check every 15 s while the page is visible.
  const swaps = usePaged('/api/swaps?limit=200', (s) => s.cursor, { everyMs: 15_000 })
  const hour = lastHourSummary(swaps.items, now, swaps.hasMore)
  // Loading, failed with nothing loaded, or nothing recorded: unknown, not zero.
  const known = swaps.status === 'ready'
  const empty = 'No swaps recorded yet.'
  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      <Panel title="The last hour" className="lg:col-span-12">
        <Stats
          className="grid-cols-1 sm:grid-cols-3"
          rows={[
            { k: 'Swaps', v: known ? `${hour.count}${hour.atLeast ? '+' : ''}` : DASH },
            { k: 'Bought', v: known ? `${fmtAmount(hour.boughtQuote)} ${sym.quote} in ${hour.buys} buys` : DASH },
            { k: 'Sold', v: known ? `${fmtAmount(hour.soldQuote)} ${sym.quote} in ${hour.sells} sells` : DASH },
          ]}
        />
      </Panel>
      <Panel title="Every swap in the pool · newest first" aside={<span className="caption text-ink/55">Checks every 15 s</span>} className="lg:col-span-12">
        <Loaded resource={swaps} empty={empty}>
          {() =>
            swaps.items.length === 0 ? (
              <p className="text-[14px] text-ink/55">{empty}</p>
            ) : (
              <>
                <Table
                  caption="Every swap in the pool, newest first"
                  head={[{ label: 'Time' }, { label: 'Side' }, { label: sym.quote }, { label: sym.token }, { label: 'Price after' }, { label: 'Fee' }, { label: 'Trader' }]}
                  minWidth="54rem"
                >
                  {swaps.items.map((s) => (
                    <tr key={s.cursor} className={s.ours ? 'bg-accent/[0.06]' : undefined}>
                      <Td className="tabular-nums text-ink/70">{stamp(s.at)}</Td>
                      <Td>
                        <Chip chip={s.side === 'buy' ? ['Buy', 'bg-ink/10 text-ink/85'] : ['Sell', 'bg-secondary/15 text-secondary']} />
                      </Td>
                      <Td className="tabular-nums">{fmtAmount(s.quote)}</Td>
                      <Td className="tabular-nums">{fmtAmount(s.token)}</Td>
                      <Td className="tabular-nums">{fmtPrice(s.priceAfter)}</Td>
                      <Td className="tabular-nums">{fmtAmount(s.fee)}</Td>
                      <Td className="tabular-nums text-ink/70">
                        {s.trader}
                        {s.ours && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[12px] font-semibold text-ink">{site.name}</span>}
                        {s.txHash && (
                          <span className="ml-2">
                            <TxLink hash={s.txHash} />
                          </span>
                        )}
                      </Td>
                    </tr>
                  ))}
                </Table>
                <LoadMore list={swaps} />
              </>
            )
          }
        </Loaded>
      </Panel>
    </div>
  )
}
