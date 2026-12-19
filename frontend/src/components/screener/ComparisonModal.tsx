import React from 'react'
import { ModalShell } from '../common/ModalShell'
import type { DashboardData } from '../../types'
import { num, scoreColor } from '../common/sharedHelpers'
import { InfoTooltip } from '../common/shared'
import { debtEquityRatio, getBadgeClass } from '../../utils/formatters'
import { X, Minus } from '@phosphor-icons/react'
import { FactorRadarChart } from '../common/FactorRadarChart'

interface ComparisonModalProps {
  isOpen: boolean
  onClose: () => void
  tickers: string[]
  allData: DashboardData[]
  onRemoveTicker: (ticker: string) => void
  onSelectTicker: (ticker: string) => void
}

export const ComparisonModal: React.FC<ComparisonModalProps> = ({
  isOpen,
  onClose,
  tickers,
  allData,
  onRemoveTicker,
  onSelectTicker,
}) => {
  if (!isOpen) return null

  const selectedAssets = tickers
    .map(t => allData.find(d => d.Ticker === t))
    .filter((d): d is DashboardData => d !== undefined)

  const renderMetricRow = (
    label: string,
    getValue: (asset: DashboardData) => React.ReactNode,
    tooltipId?: string,
  ) => (
    <tr style={{ borderBottom: '1px solid var(--border)' }}>
      <td
        className="py-2.5 px-4 text-xs font-medium sticky left-0 z-10"
        style={{ color: 'var(--text-2)', minWidth: 160, background: 'var(--surface)' }}
      >
        {tooltipId ? <InfoTooltip id={tooltipId}>{label}</InfoTooltip> : label}
      </td>
      {selectedAssets.map(asset => (
        <td
          key={asset.Ticker}
          className="py-2.5 px-4 text-sm text-center font-mono font-medium"
          style={{ color: 'var(--text)', minWidth: 140 }}
        >
          {getValue(asset)}
        </td>
      ))}
    </tr>
  )

  const hasFactors = selectedAssets.some(a => a.Ranking_Factors != null)

  return (
    <ModalShell title="Compare stocks" onClose={onClose} className="max-w-5xl overflow-hidden flex flex-col max-h-[90vh]">
      <div
        className="flex items-center justify-between px-6 py-4"
        style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}
      >
        <div>
          <h2 className="typo-h2">Stock Comparison</h2>
          <p className="typo-caption">
            {selectedAssets.length} {selectedAssets.length === 1 ? 'stock' : 'stocks'} selected for comparison
          </p>
        </div>
        <button type="button" onClick={onClose} className="icon-button" aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {selectedAssets.length === 0 ? (
          <div className="py-12 text-center text-sm" style={{ color: 'var(--text-3)' }}>
            No stocks selected for comparison. Select stocks in the Screener tab to compare.
          </div>
        ) : (
          <>
            {selectedAssets.every(asset => asset.Composite_Score != null) && (
              <div className="mb-6 card p-4">
                <div className="text-xs font-semibold mb-2 text-center" style={{ color: 'var(--brand)' }}>
                  Factor Radar
                </div>
                <FactorRadarChart assets={selectedAssets} />
              </div>
            )}

            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-2)' }}>
                  <th
                    className="py-3 px-4 text-xs font-semibold sticky left-0 z-10"
                    style={{ color: 'var(--text-3)', background: 'var(--surface)' }}
                  >
                    Metric
                  </th>
                  {selectedAssets.map(asset => (
                    <th key={asset.Ticker} className="py-3 px-4 text-center min-w-[140px]">
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex items-center justify-between w-full gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTicker(asset.Ticker)
                              onClose()
                            }}
                            className="ticker-link font-semibold text-sm"
                          >
                            {asset.Ticker.replace('.NS', '')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveTicker(asset.Ticker)}
                            className="p-1.5 rounded-full text-[var(--red)] hover:bg-[var(--red-bg)] transition-colors"
                            aria-label={`Remove ${asset.Ticker.replace('.NS', '')} from comparison`}
                          >
                            <Minus size={14} />
                          </button>
                        </div>
                        <span className="text-[12px] truncate max-w-[130px] font-normal" style={{ color: 'var(--text-3)' }}>
                          {asset.Sector}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  <td colSpan={selectedAssets.length + 1} className="py-1.5 px-4 text-[12px] font-semibold" style={{ color: 'var(--brand)' }}>
                    Valuation &amp; Profile
                  </td>
                </tr>
                {renderMetricRow('Price', a => `₹${num(a.Price)}`, 'chart.price')}
                {renderMetricRow(
                  '1D Change',
                  a => {
                    const c = a['1d_Chg_%']
                    if (c == null || !Number.isFinite(Number(c))) return '-'
                    const v = Number(c)
                    return (
                      <span style={{ color: v > 0 ? 'var(--green)' : v < 0 ? 'var(--red)' : 'var(--text-3)' }}>
                        {v >= 0 ? '+' : '−'}{Math.abs(v).toFixed(2)}%
                      </span>
                    )
                  },
                  'chart.1d-change',
                )}
                {renderMetricRow('Market Cap', a => (a.Market_Cap_B != null ? `₹${num(a.Market_Cap_B)}B` : '-'), 'chart.market-cap')}
                {renderMetricRow('P/E', a => (a['P/E'] != null && Number(a['P/E']) < 0 ? 'Loss' : num(a['P/E'])), 'metrics.pe')}
                {renderMetricRow('Forward P/E', a => num(a['Forward_P/E']), 'chart.forward-pe')}
                {renderMetricRow('ROE', a => (a['ROE_%'] != null ? `${Number(a['ROE_%']).toFixed(1)}%` : '-'), 'metrics.roe')}
                {renderMetricRow('ROCE', a => (a['ROCE_%'] != null ? `${Number(a['ROCE_%']).toFixed(1)}%` : '-'), 'metrics.roce')}
                {renderMetricRow('Debt / Equity', a => num(debtEquityRatio(a.Debt_to_Equity), 2), 'metrics.de')}
                {renderMetricRow('Promoter Holding', a => (a['Promoter_Holding_%'] != null ? `${Number(a['Promoter_Holding_%']).toFixed(1)}%` : '-'), 'metrics.promoter')}

                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  <td colSpan={selectedAssets.length + 1} className="py-1.5 px-4 text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>
                    Ratings &amp; Five Pillars
                  </td>
                </tr>
                {renderMetricRow('Balanced Rating', a => a.Conviction ? <span className={`badge ${getBadgeClass(a.Conviction)}`}>{a.Conviction}</span> : '-', 'chart.conviction')}
                {renderMetricRow('Balanced Score', a => <span className={`font-semibold ${scoreColor(a.Composite_Score)}`}>{num(a.Composite_Score)}/10</span>, 'chart.score.composite')}
                {renderMetricRow('Short-term Score', a => <span className={scoreColor(a.Composite_Score_Tech)}>{num(a.Composite_Score_Tech)}/10</span>)}
                {renderMetricRow('Long-term Score', a => <span className={scoreColor(a.Composite_Score_Long)}>{num(a.Composite_Score_Long)}/10</span>)}
                {hasFactors && (
                  <>
                    {renderMetricRow('Quality Pillar', a => num(a.Ranking_Factors?.quality))}
                    {renderMetricRow('Value Pillar', a => num(a.Ranking_Factors?.value))}
                    {renderMetricRow('Momentum Pillar', a => num(a.Ranking_Factors?.momentum))}
                    {renderMetricRow('Trend Pillar', a => num(a.Ranking_Factors?.trend))}
                    {renderMetricRow('Stability Pillar', a => num(a.Ranking_Factors?.stability))}
                    {renderMetricRow('Data Coverage', a => a.Ranking_Coverage?.balanced != null ? `${Math.round(a.Ranking_Coverage.balanced * 100)}%` : '-')}
                    {renderMetricRow('Risk Flags', a => a.Red_Flags?.length ? <span className="badge badge-caution">{a.Red_Flags.length}</span> : 'None')}
                  </>
                )}

                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  <td colSpan={selectedAssets.length + 1} className="py-1.5 px-4 text-[12px] font-semibold" style={{ color: 'var(--amber)' }}>
                    Diagnostics
                  </td>
                </tr>
                {renderMetricRow('Piotroski F-Score', a => `${a.Piotroski_F ?? '-'}/9`, 'chart.piotroski')}
                {renderMetricRow('Gross Profit Score', a => num(a.Gross_Profit_Score), 'chart.gross-profit')}
                {renderMetricRow('Value Score (diag)', a => num(a.Value_Score), 'chart.value-score')}
                {renderMetricRow('Earnings Quality', a => num(a.Earnings_Quality), 'chart.earnings-quality')}
                {renderMetricRow('12M Momentum', a => a.Momentum_12M != null ? `${(a.Momentum_12M * 100).toFixed(1)}%` : '-', 'research.12m-mom')}

                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  <td colSpan={selectedAssets.length + 1} className="py-1.5 px-4 text-[12px] font-semibold" style={{ color: 'var(--green)' }}>
                    Technicals &amp; Risk
                  </td>
                </tr>
                {renderMetricRow('RSI (14)', a => num(a.RSI_Value), 'chart.rsi')}
                {renderMetricRow('ADX (14)', a => num(a.ADX_Value), 'chart.adx')}
                {renderMetricRow('Supertrend', a => a.ST_Signal || '-', 'chart.supertrend')}
                {renderMetricRow('Beta', a => (a.Beta != null ? a.Beta.toFixed(2) : '-'), 'chart.beta')}
                {renderMetricRow('Vol (60D)', a => (a.Vol_60D != null ? `${num(a.Vol_60D)}%` : '-'), 'chart.vol-60d')}
                {renderMetricRow('Sharpe Ratio', a => num(a.Sharpe), 'chart.sharpe')}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div
        className="flex items-center justify-between px-6 py-3 text-xs"
        style={{ borderTop: '1px solid var(--border)', background: 'var(--surface)' }}
      >
        <span style={{ color: 'var(--text-3)' }}>Select a ticker to open its chart</span>
        <button type="button" onClick={onClose} className="btn-primary">
          Close
        </button>
      </div>
    </ModalShell>
  )
}
