import React, { useMemo, useState } from 'react'
import { ChartLineUp } from '@phosphor-icons/react'
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import type { PaperPortfolio } from '../../types'
import { GlassCard, GlassCardHeader, GlassCardContent, GlassCardFooter, SegmentedControl } from '../common/shared'
import { getBadgeClass } from '../../utils/formatters'
import { getRechartsTooltipStyle } from '../../utils/chartThemes'

const percent = (value: number, digits = 1) => `${value >= 0 ? '+' : '−'}${Math.abs(value * 100).toFixed(digits)}%`
const short = (ticker: string) => ticker.replace('.NS', '')

interface Props { portfolio?: PaperPortfolio | null; isDark: boolean; onSelect: (ticker: string) => void }

export const PaperPortfolioCard: React.FC<Props> = ({ portfolio, isDark, onSelect }) => {
  const [showAll, setShowAll] = useState(false)
  const [chartMode, setChartMode] = useState<'equity' | 'spread' | 'universe'>('equity')
  const hasUniverse = Boolean(portfolio?.chart?.some(pt => pt.universe != null))

  const chartData = useMemo(() => {
    if (!portfolio?.chart?.length) return []
    return portfolio.chart.map(pt => ({
      ...pt,
      portfolio_pct: Number((pt.portfolio - 100).toFixed(2)),
      nifty_pct: Number((pt.nifty - 100).toFixed(2)),
      spread_pts: Number((pt.portfolio - pt.nifty).toFixed(2)),
      universe_spread_pts: pt.universe != null ? Number((pt.portfolio - pt.universe).toFixed(2)) : null,
    }))
  }, [portfolio])

  const sectorWeights = useMemo(() => {
    if (!portfolio) return []
    if (portfolio.sector_weights && Object.keys(portfolio.sector_weights).length) {
      return Object.entries(portfolio.sector_weights).map(([sector, weight]) => ({ sector, pct: weight * 100 }))
    }
    const counts = new Map<string, number>()
    for (const h of portfolio.holdings) {
      const s = h.sector || 'Unknown'
      counts.set(s, (counts.get(s) ?? 0) + 1)
    }
    const total = Math.max(1, portfolio.holdings.length)
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([sector, c]) => ({ sector, pct: (c / total) * 100 }))
  }, [portfolio])

  if (!portfolio) return null
  const gap = portfolio.return - portfolio.nifty_return
  const univGap = portfolio.universe_return != null ? portfolio.return - portfolio.universe_return : null
  const holdings = showAll ? portfolio.holdings : portfolio.holdings.slice(0, 8)
  const next = portfolio.next_basket
  const cashShare = Math.abs(portfolio.cash_share) < 1e-4 ? 0 : portfolio.cash_share
  const winners = portfolio.holdings.filter(h => h.return > 0).length
  const winRate = portfolio.win_rate != null ? portfolio.win_rate : (portfolio.holdings.length ? winners / portfolio.holdings.length : null)

  const tiles: [string, string, string, string?][] = [
    ['Paper portfolio', percent(portfolio.return), `since ${portfolio.inception}`, portfolio.return >= 0 ? 'var(--green)' : 'var(--red)'],
    ['NIFTY 50', percent(portfolio.nifty_return), portfolio.universe_return != null ? `EW universe ${percent(portfolio.universe_return)}` : 'same period'],
    ['Against NIFTY', `${gap >= 0 ? '+' : '−'}${Math.abs(gap * 100).toFixed(1)} pts`, univGap != null ? `vs EW ${univGap >= 0 ? '+' : '−'}${Math.abs(univGap * 100).toFixed(1)} pts` : (gap >= 0 ? 'ahead' : 'behind'), gap >= 0 ? 'var(--green)' : 'var(--red)'],
    ['Max drawdown', percent(portfolio.max_drawdown), winRate != null ? `${Math.round(winRate * 100)}% winning held` : `${portfolio.sessions} sessions`, 'var(--red)'],
    ['Next review', portfolio.sessions_to_next_review === 0 ? 'Due' : `${portfolio.sessions_to_next_review} sessions`, `last on ${portfolio.last_review}`],
    ['Cash share', `${(cashShare * 100).toFixed(0)}%`, `${portfolio.holdings.length} stocks held`],
  ]

  const chartOptions = [
    { key: 'equity', label: 'Value' },
    { key: 'spread', label: 'vs NIFTY' },
    ...(hasUniverse ? [{ key: 'universe', label: 'vs Universe' }] : []),
  ]

  return (
    <GlassCard>
      <GlassCardHeader
        icon={ChartLineUp}
        title="Model Basket"
        tooltipId="quant.basket"
        subtitle={`${portfolio.version ? `${portfolio.version}  ` : ''}${portfolio.holdings.length} stocks held on paper  ${portfolio.sessions} sessions of history`}
        action={
          <SegmentedControl
            label="Basket chart view"
            options={chartOptions}
            value={chartMode}
            onChange={v => setChartMode(v as 'equity' | 'spread' | 'universe')}
          />
        }
      />
      <GlassCardContent className="p-5 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {tiles.map(([label, value, note, color]) => (
            <div key={label} className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
              <div className="typo-caption">{label}</div>
              <div className="typo-h3 font-mono mt-0.5" style={color ? { color } : undefined}>{value}</div>
              <div className="typo-caption mt-0.5">{note}</div>
            </div>
          ))}
        </div>

        <div style={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'equity' ? (
              <LineChart data={chartData} margin={{ top: 5, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} tickMargin={8} minTickGap={40} />
                <YAxis stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} domain={['auto', 'auto']} tickFormatter={value => Number(value).toFixed(0)} />
                <Tooltip
                  contentStyle={getRechartsTooltipStyle(isDark)}
                  formatter={(value, name) => {
                    const n = Number(value)
                    const delta = n - 100
                    return [`${n.toFixed(1)} (${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)}%)`, name]
                  }}
                />
                <ReferenceLine y={100} stroke="var(--border-2)" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="portfolio" name="Model basket" stroke="var(--brand)" strokeWidth={2} dot={false} isAnimationActive={false} />
                {hasUniverse && <Line type="monotone" dataKey="universe" name="EW universe" stroke="var(--chart-teal)" strokeWidth={1.5} strokeDasharray="3 3" dot={false} isAnimationActive={false} />}
                <Line type="monotone" dataKey="nifty" name="NIFTY 50" stroke="var(--text-3)" strokeWidth={1.5} strokeDasharray="5 5" dot={false} isAnimationActive={false} />
              </LineChart>
            ) : (
              <AreaChart data={chartData} margin={{ top: 5, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} tickMargin={8} minTickGap={40} />
                <YAxis stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} tickFormatter={value => `${Number(value) >= 0 ? '+' : ''}${Number(value).toFixed(0)}`} />
                <Tooltip
                  contentStyle={getRechartsTooltipStyle(isDark)}
                  formatter={(value) => {
                    const n = Number(value)
                    const label = chartMode === 'universe' ? 'Basket minus EW universe' : 'Basket minus NIFTY'
                    return [`${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)} pts`, label]
                  }}
                />
                <ReferenceLine y={0} stroke="var(--border-2)" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey={chartMode === 'universe' ? 'universe_spread_pts' : 'spread_pts'}
                  name={chartMode === 'universe' ? 'Spread vs EW universe' : 'Spread vs NIFTY'}
                  stroke={chartMode === 'universe' ? 'var(--chart-teal)' : 'var(--brand)'}
                  fill={chartMode === 'universe' ? 'var(--chart-teal-soft, var(--brand-soft))' : 'var(--brand-soft)'}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {sectorWeights.length > 0 && (
          <div className="space-y-1.5">
            <div className="typo-caption font-medium" style={{ color: 'var(--text-2)' }}>Sector concentration</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px]" style={{ color: 'var(--text-2)' }}>
              {sectorWeights.slice(0, 8).map(item => (
                <span key={item.sector}>
                  {item.sector} <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{item.pct.toFixed(0)}%</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th className="pb-2 text-left">Held now</th>
                <th className="pb-2 px-2 text-left hidden sm:table-cell">Sector</th>
                <th className="pb-2 px-2 text-left hidden md:table-cell">Bought</th>
                <th className="pb-2 px-2 text-right hidden lg:table-cell">Entry / Now</th>
                <th className="pb-2 px-2 text-right">Since bought</th>
                <th className="pb-2 px-2 text-right hidden sm:table-cell">Score</th>
                <th className="pb-2 pl-2 text-right">Rating now</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map(holding => (
                <tr key={holding.ticker} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td className="py-1.5"><button type="button" className="ticker-link font-semibold" onClick={() => onSelect(holding.ticker)}>{short(holding.ticker)}</button></td>
                  <td className="py-1.5 px-2 hidden sm:table-cell" style={{ color: 'var(--text-2)' }}>{holding.sector ?? 'N/A'}</td>
                  <td className="py-1.5 px-2 hidden md:table-cell font-mono" style={{ color: 'var(--text-3)' }}>{holding.entry_date}</td>
                  <td className="py-1.5 px-2 hidden lg:table-cell text-right font-mono" style={{ color: 'var(--text-2)' }}>
                    ₹{holding.entry_price.toFixed(0)} / ₹{holding.price.toFixed(0)}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono font-medium" style={{ color: holding.return >= 0 ? 'var(--green)' : 'var(--red)' }}>{percent(holding.return)}</td>
                  <td className="py-1.5 px-2 text-right font-mono hidden sm:table-cell" style={{ color: 'var(--text-2)' }}>
                    {holding.score_now != null ? holding.score_now.toFixed(1) : 'N/A'}
                  </td>
                  <td className="py-1.5 pl-2 text-right">{holding.rating_now ? <span className={`badge ${getBadgeClass(holding.rating_now)}`}>{holding.rating_now}</span> : 'N/A'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="typo-caption max-w-[64ch]">
            {next.would_add.length || next.would_drop.length
              ? `If reviewed on today's ratings it would add ${next.would_add.map(short).join(', ') || 'nothing'} and drop ${next.would_drop.map(short).join(', ') || 'nothing'}.`
              : "Today's ratings would leave the basket unchanged."}
          </p>
          {portfolio.holdings.length > 8 && (
            <button type="button" className="btn-secondary" aria-expanded={showAll} onClick={() => setShowAll(value => !value)}>
              {showAll ? 'Show fewer' : `Show all ${portfolio.holdings.length}`}
            </button>
          )}
        </div>
      </GlassCardContent>
      <GlassCardFooter>
        {portfolio.rules} Deepest fall so far {percent(portfolio.max_drawdown)}. This follows the ratings as published, so it is a record, not a backtest. A few weeks of results say little either way.
      </GlassCardFooter>
    </GlassCard>
  )
}
