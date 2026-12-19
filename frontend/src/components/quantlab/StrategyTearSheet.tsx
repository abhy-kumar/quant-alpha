/**
 * StrategyTearSheet.tsx
 * Quantitative performance tear sheet for the strategy builder sandbox.
 */

import React, { useState } from 'react'
import type { StrategyBacktestResult } from '../../types'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine, BarChart, Bar, Cell, AreaChart, Area } from 'recharts'
import { TrendUp, DownloadSimple, ClockCounterClockwise, Lightning, Crosshair } from '@phosphor-icons/react'
import { GlassCard, GlassCardHeader, GlassCardContent, SegmentedControl } from '../common/shared'
import { getRechartsTooltipStyle } from '../../utils/chartThemes'
import { exportToCSV } from '../../utils/exportUtils'

interface Props {
  result: StrategyBacktestResult
  isDark: boolean
  onSelectTicker: (ticker: string) => void
}

const fmtSignedPct = (val: number, digits = 2) => `${val >= 0 ? '+' : '−'}${Math.abs(val).toFixed(digits)}%`

export const StrategyTearSheet: React.FC<Props> = ({ result, isDark, onSelectTicker }) => {
  const { stats, chart, monthlyReturns, alphaDecay, trades, config } = result
  const [chartMode, setChartMode] = useState<'equity' | 'drawdown'>('equity')

  const handleExportTrades = () => {
    exportToCSV(`strategy_trades_${config.name.toLowerCase().replace(/\s+/g, '_')}.csv`, trades)
  }

  const tooltipStyle = getRechartsTooltipStyle(isDark)
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  if (chart.length === 0) {
    return (
      <GlassCard>
        <GlassCardContent className="p-8 text-center space-y-2">
          <p className="typo-h3">Performance unavailable</p>
          <p className="typo-body">{result.message || 'Recorded price and factor history is required to simulate this strategy.'}</p>
        </GlassCardContent>
      </GlassCard>
    )
  }

  return (
    <div className="space-y-5">
      {result.message && <p className="typo-caption">{result.message}</p>}

      {/* KPI Stats Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'CAGR', val: fmtSignedPct(stats.cagr), color: stats.cagr >= 15 ? 'var(--green)' : stats.cagr >= 0 ? 'var(--brand)' : 'var(--red)', sub: `Bench: ${fmtSignedPct(stats.benchmarkCagr)}` },
          { label: 'Sharpe Ratio', val: stats.sharpeRatio.toFixed(2), color: stats.sharpeRatio >= 1.0 ? 'var(--green)' : stats.sharpeRatio >= 0.5 ? 'var(--brand)' : 'var(--red)', sub: 'Rf = 6.5%' },
          { label: 'Sortino Ratio', val: stats.sortinoRatio.toFixed(2), color: stats.sortinoRatio >= 1.2 ? 'var(--green)' : 'var(--brand)', sub: 'Downside risk' },
          { label: 'Max Drawdown', val: `−${Math.abs(stats.maxDrawdown).toFixed(2)}%`, color: stats.maxDrawdown <= 15 ? 'var(--green)' : stats.maxDrawdown <= 25 ? 'var(--amber)' : 'var(--red)', sub: 'Peak-to-trough' },
          { label: 'Win Rate', val: `${stats.winRate}%`, color: stats.winRate >= 60 ? 'var(--green)' : 'var(--text)', sub: `${stats.totalTrades} trades` },
          { label: 'Profit Factor', val: `${stats.profitFactor.toFixed(2)}x`, color: stats.profitFactor >= 1.5 ? 'var(--green)' : 'var(--text)', sub: 'Gross W/L' },
          { label: 'Jensen Alpha', val: fmtSignedPct(stats.alpha), color: stats.alpha > 0 ? 'var(--green)' : stats.alpha < 0 ? 'var(--red)' : 'var(--text-2)', sub: `Beta: ${stats.beta}` },
          { label: 'Ann. Volatility', val: `${stats.annualVol}%`, color: 'var(--text-2)', sub: 'Daily std dev' },
        ].map(item => (
          <div key={item.label} className="p-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] space-y-1">
            <p className="typo-caption">{item.label}</p>
            <p className="text-base font-semibold font-mono" style={{ color: item.color }}>{item.val}</p>
            <p className="typo-caption">{item.sub}</p>
          </div>
        ))}
      </div>

      {/* Main Chart */}
      <GlassCard>
        <GlassCardHeader
          icon={TrendUp}
          iconColor="var(--green)"
          title="Simulated Strategy Growth & Benchmark Comparison"
          action={
            <SegmentedControl
              label="Chart display mode"
              options={[
                { key: 'equity', label: 'Equity curve' },
                { key: 'drawdown', label: 'Drawdown %' },
              ]}
              value={chartMode}
              onChange={v => setChartMode(v as 'equity' | 'drawdown')}
            />
          }
        />
        <GlassCardContent className="p-5" style={{ height: 320 }}>
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'equity' ? (
              <LineChart data={chart} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)' }} tickMargin={8} minTickGap={30} />
                <YAxis stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)' }} domain={['auto', 'auto']} tickFormatter={v => typeof v === 'number' ? v.toFixed(0) : v} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend verticalAlign="top" height={28} align="right" wrapperStyle={{ fontSize: 12, color: 'var(--text-3)' }} />
                <ReferenceLine y={100} stroke="var(--border)" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="portfolio" name={`${config.name} (Rebased)`} stroke="var(--green)" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
                <Line type="monotone" dataKey="benchmark" name="NIFTY 50 Benchmark" stroke="var(--text-3)" strokeWidth={1.5} dot={false} strokeDasharray="4 4" isAnimationActive={false} />
              </LineChart>
            ) : (
              <AreaChart data={chart} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)' }} tickMargin={8} minTickGap={30} />
                <YAxis stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)' }} domain={['auto', 0]} tickFormatter={v => `${v}%`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => `${Number(val).toFixed(2)}%`} />
                <Legend verticalAlign="top" height={28} align="right" wrapperStyle={{ fontSize: 12, color: 'var(--text-3)' }} />
                <Area type="monotone" dataKey="drawdown" name="Strategy Drawdown" stroke="var(--red)" fill="var(--red-bg)" strokeWidth={1.5} isAnimationActive={false} />
                <Area type="monotone" dataKey="benchmarkDrawdown" name="NIFTY 50 Drawdown" stroke="var(--text-3)" fill="var(--surface-2)" strokeWidth={1} strokeDasharray="3 3" isAnimationActive={false} />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </GlassCardContent>
      </GlassCard>

      {/* Monthly Returns + Alpha Decay */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <GlassCard className="lg:col-span-2">
          <GlassCardHeader
            icon={ClockCounterClockwise}
            iconColor="var(--brand)"
            title="Monthly Returns Matrix"
            badge={<span className="badge badge-buy">Walk-Forward</span>}
          />
          <GlassCardContent className="p-4 overflow-x-auto scrollbar-none">
            <table className="w-full text-[12px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 px-2 text-left font-medium" style={{ color: 'var(--text-3)' }}>Year</th>
                  {MONTHS.map(m => (
                    <th key={m} className="py-2 px-1 text-center font-medium" style={{ color: 'var(--text-3)', width: 42 }}>{m}</th>
                  ))}
                  <th className="py-2 px-2 text-right font-semibold" style={{ color: 'var(--text)' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {monthlyReturns.map(row => (
                  <tr key={row.year} className="border-b border-[var(--border)]">
                    <td className="py-2 px-2 font-mono font-medium" style={{ color: 'var(--text)' }}>{row.year}</td>
                    {row.months.map((val, idx) => {
                      if (val === null) return <td key={idx} className="py-2 px-1 text-center text-[var(--text-3)]">-</td>
                      const bg = val === 0 ? 'transparent' : `color-mix(in srgb, var(${val > 0 ? '--green' : '--red'}) ${Math.min(18, Math.abs(val) * 2)}%, var(--surface))`
                      return (
                        <td key={idx} className="py-2 px-1 text-center font-mono font-medium rounded-sm" style={{ backgroundColor: bg, color: 'var(--text)' }}>
                          {fmtSignedPct(val, 1)}
                        </td>
                      )
                    })}
                    <td className="py-2 px-2 text-right font-mono font-semibold" style={{ color: row.total >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {fmtSignedPct(row.total, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader
            icon={Lightning}
            iconColor="var(--amber)"
            title="Alpha Decay by Horizon"
            badge={<span className="badge badge-buy">Excess Return</span>}
          />
          <GlassCardContent className="p-4 space-y-4">
            <div style={{ height: 160 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={alphaDecay} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} />
                  <YAxis stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} tickFormatter={v => `${v}%`} />
                  <ReferenceLine y={0} stroke="var(--border-2)" />
                  <Tooltip contentStyle={tooltipStyle} formatter={val => [`${fmtSignedPct(Number(val))} vs NIFTY`, 'Excess return']} />
                  <Bar dataKey="excessReturnPct" name="Alpha vs NIFTY" radius={[4, 4, 0, 0]} barSize={24} isAnimationActive={false}>
                    {alphaDecay.map((item, idx) => (
                      <Cell key={idx} fill={item.excessReturnPct >= 0 ? 'var(--green)' : 'var(--red)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              {alphaDecay.map(item => (
                <div key={item.label} className="flex justify-between items-center text-xs">
                  <span style={{ color: 'var(--text-2)' }}>{item.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold" style={{ color: item.excessReturnPct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {fmtSignedPct(item.excessReturnPct)}
                    </span>
                    <span className="text-[12px] text-[var(--text-3)] font-mono">({item.winRatePct}% win)</span>
                  </div>
                </div>
              ))}
            </div>
          </GlassCardContent>
        </GlassCard>
      </div>

      {/* Trade Log */}
      <GlassCard>
        <GlassCardHeader
          icon={Crosshair}
          iconColor="var(--brand)"
          title="Simulated Rebalancing Trade Log"
          action={
            <button type="button" onClick={handleExportTrades} className="btn-secondary">
              <DownloadSimple size={14} /> Export CSV
            </button>
          }
        />
        <GlassCardContent className="p-4 overflow-x-auto scrollbar-none max-h-80">
          <table className="w-full text-xs" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 pr-4 text-left font-medium" style={{ color: 'var(--text-3)' }}>Asset</th>
                <th className="py-2 pr-4 text-left font-medium" style={{ color: 'var(--text-3)' }}>Entry Date</th>
                <th className="py-2 pr-4 text-left font-medium" style={{ color: 'var(--text-3)' }}>Exit Date</th>
                <th className="py-2 pr-4 text-right font-medium" style={{ color: 'var(--text-3)' }}>Entry Price</th>
                <th className="py-2 pr-4 text-right font-medium" style={{ color: 'var(--text-3)' }}>Exit Price</th>
                <th className="py-2 pr-4 text-right font-medium" style={{ color: 'var(--text-3)' }}>Return</th>
                <th className="py-2 pr-4 text-right font-medium" style={{ color: 'var(--text-3)' }}>Hold (Days)</th>
                <th className="py-2 text-right font-medium" style={{ color: 'var(--text-3)' }}>Exit Trigger</th>
              </tr>
            </thead>
            <tbody>
              {trades.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-xs text-[var(--text-3)]">
                    No simulated trades generated for the selected parameters.
                  </td>
                </tr>
              ) : (
                trades.map((t, idx) => (
                  <tr key={idx} className="border-b border-[var(--border)]">
                    <td className="py-2.5 pr-4 font-semibold">
                      <button type="button" onClick={() => onSelectTicker(t.ticker)} className="ticker-link" title={`View ${t.ticker.replace('.NS', '')}`}>
                        {t.ticker.replace('.NS', '')}
                      </button>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[12px]" style={{ color: 'var(--text-3)' }}>{t.entryDate}</td>
                    <td className="py-2.5 pr-4 font-mono text-[12px]" style={{ color: 'var(--text-3)' }}>{t.exitDate}</td>
                    <td className="py-2.5 pr-4 text-right font-mono" style={{ color: 'var(--text-2)' }}>₹{t.entryPrice.toFixed(2)}</td>
                    <td className="py-2.5 pr-4 text-right font-mono" style={{ color: 'var(--text)' }}>₹{t.exitPrice.toFixed(2)}</td>
                    <td className="py-2.5 pr-4 text-right font-mono font-semibold" style={{ color: t.returnPct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {fmtSignedPct(t.returnPct)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-[12px]" style={{ color: 'var(--text-3)' }}>{t.holdingDays}d</td>
                    <td className="py-2.5 text-right font-medium text-[12px]">
                      <span
                        className="badge"
                        style={{
                          background: t.exitReason === 'Take-Profit' ? 'var(--green-bg)' : t.exitReason === 'Stop-Loss' ? 'var(--red-bg)' : 'var(--brand-soft)',
                          color: t.exitReason === 'Take-Profit' ? 'var(--green)' : t.exitReason === 'Stop-Loss' ? 'var(--red)' : 'var(--brand)',
                        }}
                      >
                        {t.exitReason}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </GlassCardContent>
      </GlassCard>
    </div>
  )
}
