import React, { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Briefcase, Trash, DownloadSimple } from '@phosphor-icons/react'
import type { DashboardData } from '../../types'
import { GlassCard, GlassCardHeader, GlassCardContent, GlassCardFooter } from '../common/shared'
import { getBadgeClass } from '../../utils/formatters'
import { useHoldings } from '../../hooks/useHoldings'
import { exportToCSV } from '../../utils/exportUtils'

const percent = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value * 100).toFixed(1)}%`
const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const WARN = new Set(['Caution', 'Avoid'])

interface Props { data: DashboardData[]; basket?: string[]; onSelect: (ticker: string) => void }

export const HoldingsCard: React.FC<Props> = ({ data, basket, onSelect }) => {
  const { holdings, add, remove } = useHoldings()
  const [form, setForm] = useState({ ticker: '', date: todayIST(), price: '', quantity: '' })
  const [error, setError] = useState('')
  const [nifty, setNifty] = useState<{ time: number; close: number }[]>([])
  const byTicker = useMemo(() => new Map(data.map(row => [row.Ticker, row])), [data])
  const inBasket = useMemo(() => new Set(basket ?? []), [basket])

  const needNifty = holdings.length > 0
  useEffect(() => {
    if (!needNifty) return
    const controller = new AbortController()
    axios.get('/api/chart', { params: { ticker: '^NSEI', period: '2y', interval: '1d' }, signal: controller.signal })
      .then(response => setNifty((Array.isArray(response.data?.data) ? response.data.data : [])
        .map((bar: { time: number | string; close: number }) => ({ time: typeof bar.time === 'number' ? bar.time * 1000 : Date.parse(String(bar.time)), close: Number(bar.close) }))
        .filter((bar: { time: number; close: number }) => Number.isFinite(bar.time) && bar.close > 0)))
      .catch(() => setNifty([]))
    return () => controller.abort()
  }, [needNifty])

  const niftySince = (date: string) => {
    if (nifty.length < 2) return null
    const start = nifty.find(bar => bar.time >= Date.parse(date))
    return start ? nifty[nifty.length - 1].close / start.close - 1 : null
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const raw = form.ticker.trim().toUpperCase()
    const symbol = raw.replace(/\.(NS|BO)$/, '')
    const ticker = raw.endsWith('.BO') ? `${symbol}.BO` : `${symbol}.NS`
    const price = Number(form.price)
    const quantity = form.quantity.trim() ? Number(form.quantity) : null
    if (!byTicker.has(ticker)) return setError(`${symbol || 'That symbol'} is not one of the tracked stocks.`)
    if (!(price > 0)) return setError('Enter the price you paid per share.')
    if (quantity !== null && !(quantity > 0)) return setError('Quantity must be more than zero, or left empty.')
    if (!form.date || form.date > todayIST()) return setError('The purchase date cannot be in the future.')
    add({ ticker, date: form.date, price, quantity })
    setForm({ ticker: '', date: form.date, price: '', quantity: '' })
    setError('')
  }

  const rows = holdings.map(holding => {
    const stock = byTicker.get(holding.ticker)
    const now = stock && Number(stock.Price) > 0 ? Number(stock.Price) : null
    const gain = now ? now / holding.price - 1 : null
    const market = niftySince(holding.date)
    const excess = gain != null && market != null ? gain - market : null
    return { holding, stock, now, gain, market, excess }
  })

  const invested = rows.reduce((sum, row) => sum + (row.holding.quantity ?? 0) * row.holding.price, 0)
  const worth = rows.reduce((sum, row) => sum + (row.holding.quantity ?? 0) * (row.now ?? row.holding.price), 0)
  const flagged = rows.filter(row => row.stock && WARN.has(row.stock.Conviction ?? '')).length
  const basketMatches = basket ? rows.filter(row => inBasket.has(row.holding.ticker)).length : 0

  const sectorBreakdown = (() => {
    const totals = new Map<string, number>()
    for (const row of rows) {
      const value = row.holding.quantity != null ? row.holding.quantity * (row.now ?? row.holding.price) : 1
      const sec = row.stock?.Sector || 'Unknown'
      totals.set(sec, (totals.get(sec) ?? 0) + value)
    }
    const total = [...totals.values()].reduce((a, b) => a + b, 0)
    if (!total) return []
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([sector, val]) => ({ sector, pct: (val / total) * 100 }))
  })()

  const subtitle = rows.length
    ? `${rows.length} ${rows.length === 1 ? 'position' : 'positions'}${invested > 0 ? `, ${percent(worth / invested - 1)} overall` : ''}${flagged ? `, ${flagged} rated Caution or Avoid` : ''}`
    : 'Track what you own against the current ratings'

  const handleExport = () => {
    exportToCSV(
      `QuantAlpha_Holdings_${todayIST()}.csv`,
      rows.map(r => ({
        Ticker: r.holding.ticker,
        Bought_Date: r.holding.date,
        Price_Paid: r.holding.price,
        Quantity: r.holding.quantity ?? '',
        Current_Price: r.now ?? '',
        Return_Pct: r.gain != null ? (r.gain * 100).toFixed(2) : '',
        NIFTY_Pct: r.market != null ? (r.market * 100).toFixed(2) : '',
        Excess_Pct: r.excess != null ? (r.excess * 100).toFixed(2) : '',
        Rating_Now: r.stock?.Conviction ?? '',
        In_Model_Basket: basket ? (inBasket.has(r.holding.ticker) ? 'Yes' : 'No') : '',
      })),
    )
  }

  return (
    <GlassCard>
      <GlassCardHeader
        icon={Briefcase}
        title="My Holdings"
        tooltipId="signals.holdings"
        subtitle={subtitle}
        action={rows.length > 0 ? (
          <button type="button" className="btn-glass" onClick={handleExport}>
            <DownloadSimple size={14} /> Export CSV
          </button>
        ) : undefined}
      />
      <GlassCardContent className="p-5 space-y-4">
        <form onSubmit={submit} className="grid grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] gap-2 items-end">
          <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--text-3)' }}>Stock
            <input className="input" list="holding-symbols" placeholder="e.g. TCS" value={form.ticker} autoComplete="off"
              onChange={event => setForm({ ...form, ticker: event.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--text-3)' }}>Bought on
            <input className="input" type="date" max={todayIST()} value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--text-3)' }}>Price paid
            <input className="input" type="number" inputMode="decimal" min="0" step="any" placeholder="₹ per share" value={form.price}
              onChange={event => setForm({ ...form, price: event.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--text-3)' }}>Quantity (optional)
            <input className="input" type="number" inputMode="decimal" min="0" step="any" value={form.quantity}
              onChange={event => setForm({ ...form, quantity: event.target.value })} />
          </label>
          <button type="submit" className="btn-primary col-span-2 md:col-span-1">Add</button>
          <datalist id="holding-symbols">
            {data.filter(row => row.Sector !== 'ETF').map(row => <option key={row.Ticker} value={row.Ticker.replace('.NS', '')}>{row.Long_Name}</option>)}
          </datalist>
        </form>
        {error && <p role="alert" className="text-[13px]" style={{ color: 'var(--red)' }}>{error}</p>}

        {rows.length > 0 && invested > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
              <div className="typo-caption">Invested</div>
              <div className="typo-h3 font-mono mt-0.5">₹{Math.round(invested).toLocaleString('en-IN')}</div>
            </div>
            <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
              <div className="typo-caption">Current value</div>
              <div className="typo-h3 font-mono mt-0.5">₹{Math.round(worth).toLocaleString('en-IN')}</div>
            </div>
            <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
              <div className="typo-caption">Unrealised P&amp;L</div>
              <div className="typo-h3 font-mono mt-0.5" style={{ color: worth >= invested ? 'var(--green)' : 'var(--red)' }}>
                {worth >= invested ? '+' : '−'}₹{Math.abs(Math.round(worth - invested)).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
              <div className="typo-caption">Basket overlap</div>
              <div className="typo-h3 font-mono mt-0.5">{basket ? `${basketMatches} of ${rows.length}` : 'N/A'}</div>
            </div>
          </div>
        )}

        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th className="pb-2 text-left">Stock</th>
                  <th className="pb-2 px-2 text-left hidden sm:table-cell">Bought</th>
                  <th className="pb-2 px-2 text-right">Return</th>
                  <th className="pb-2 px-2 text-right hidden sm:table-cell">NIFTY since</th>
                  <th className="pb-2 px-2 text-right hidden md:table-cell">Excess</th>
                  <th className="pb-2 px-2 text-left">Rating now</th>
                  {basket && <th className="pb-2 px-2 text-left hidden md:table-cell">In basket</th>}
                  <th className="pb-2 w-10"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ holding, stock, now, gain, market, excess }) => (
                  <tr key={holding.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="py-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button type="button" className="ticker-link font-semibold" onClick={() => onSelect(holding.ticker)}>{holding.ticker.replace('.NS', '')}</button>
                        {stock?.Red_Flags && stock.Red_Flags.length > 0 && (
                          <span className="badge badge-caution" title={stock.Red_Flags.join('; ')}>Flagged</span>
                        )}
                      </div>
                      <div className="typo-caption">{now ? `₹${now.toLocaleString('en-IN')}` : 'No current price'}</div>
                    </td>
                    <td className="py-2 px-2 hidden sm:table-cell" style={{ color: 'var(--text-2)' }}>
                      {holding.date}<div className="typo-caption">₹{holding.price.toLocaleString('en-IN')}{holding.quantity ? ` x ${holding.quantity}` : ''}</div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-medium" style={{ color: gain == null ? 'var(--text-3)' : gain >= 0 ? 'var(--green)' : 'var(--red)' }}>{gain == null ? 'N/A' : percent(gain)}</td>
                    <td className="py-2 px-2 text-right font-mono hidden sm:table-cell" style={{ color: 'var(--text-2)' }}>{market == null ? 'N/A' : percent(market)}</td>
                    <td className="py-2 px-2 text-right font-mono hidden md:table-cell" style={{ color: excess == null ? 'var(--text-3)' : excess >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {excess == null ? 'N/A' : `${excess >= 0 ? '+' : '−'}${Math.abs(excess * 100).toFixed(1)} pts`}
                    </td>
                    <td className="py-2 px-2">{stock ? <span className={`badge ${getBadgeClass(stock.Conviction)}`}>{stock.Conviction ?? 'Not rated'}</span> : <span style={{ color: 'var(--text-3)' }}>Not tracked</span>}</td>
                    {basket && <td className="py-2 px-2 hidden md:table-cell" style={{ color: inBasket.has(holding.ticker) ? 'var(--green)' : 'var(--text-2)' }}>{inBasket.has(holding.ticker) ? 'Yes' : 'No'}</td>}
                    <td className="py-2 text-right">
                      <button type="button" className="icon-button" aria-label={`Remove ${holding.ticker.replace('.NS', '')}`} onClick={() => remove(holding.id)}><Trash size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {sectorBreakdown.length > 1 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]" style={{ color: 'var(--text-3)' }}>
            <span className="font-medium" style={{ color: 'var(--text-2)' }}>Sector mix</span>
            {sectorBreakdown.slice(0, 6).map(item => (
              <span key={item.sector}>
                {item.sector} <span className="font-mono">{item.pct.toFixed(0)}%</span>
              </span>
            ))}
          </div>
        )}
      </GlassCardContent>
      <GlassCardFooter>
        Saved in this browser only and never sent anywhere. Returns are price changes since your purchase price, before costs and dividends. A rating describes the stock today; it is not an instruction to sell.
      </GlassCardFooter>
    </GlassCard>
  )
}
