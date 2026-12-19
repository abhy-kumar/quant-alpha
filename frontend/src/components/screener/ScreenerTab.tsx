import { debtEquityRatio } from '../../utils/formatters'
import { horizonHistory, HORIZON_WEIGHTS, HORIZON_MIN_COVERAGE, scoreField, convictionField, type Horizon } from '../../utils/ranking'
import { explainRating } from '../../utils/explain'
import { ModalShell } from '../common/ModalShell'
import React, { useState, useMemo, useDeferredValue, useEffect, memo } from 'react'
import type { DashboardData, ScoreHistoryItem } from '../../types'
import { num, colorCode, scoreColor, getSignalLabel, getBadgeClass } from '../common/sharedHelpers'
import { SortHeader, MiniSparkline, InfoTooltip, SegmentedControl } from '../common/shared'
import { Info, Funnel, X, Star, Scales, DownloadSimple, CaretLeft, CaretRight, CaretDoubleLeft, CaretDoubleRight } from '@phosphor-icons/react'
import { ComparisonModal } from './ComparisonModal'
import { InvestmentThesisModal } from '../common/InvestmentThesisModal'
import { PositionSizerModal } from '../common/PositionSizerModal'
import { FactorRadarModal } from '../common/FactorRadarModal'
import { EquityFactsheetModal } from '../common/EquityFactsheetModal'
import { exportToCSV } from '../../utils/exportUtils'
import { Lightning, Calculator, ChartLine, FileText } from '@phosphor-icons/react'

interface Props {
  data: DashboardData[]
  onSelect: (ticker: string) => void
  watchlist: string[]
  toggleWatchlist: (ticker: string) => void
  scoreHistory: Record<string, ScoreHistoryItem[]>
  flashTickers?: Record<string, 'up'|'down'>
  horizon?: Horizon
  setHorizon?: (h: Horizon) => void
  isLoggedIn?: boolean
  onRequestSignIn?: () => void
}

const SIGNAL_TOTAL = 9
const CONVICTION_OPTIONS = ['Strong Buy', 'Buy', 'Hold', 'Caution', 'Avoid', 'Insufficient data']

function isFiniteNum(v: unknown): v is number {
  return v != null && v !== '' && Number.isFinite(Number(v))
}

interface RowProps {
  row: DashboardData
  isExpanded: boolean
  flashColor: 'up' | 'down' | null
  isChecked: boolean
  isWatched: boolean
  isLoggedIn: boolean
  horizonMode: Horizon
  scoreCol: ReturnType<typeof scoreField>
  convCol: ReturnType<typeof convictionField>
  scoreHistory: Record<string, ScoreHistoryItem[]>
  onToggleExpand: (ticker: string) => void
  onSelect: (ticker: string) => void
  onToggleCompare: (ticker: string) => void
  onToggleWatchlist: (ticker: string) => void
  onThesis: (row: DashboardData) => void
  onSizer: (row: DashboardData) => void
  onRadar: (row: DashboardData) => void
  onFactsheet: (row: DashboardData) => void
}

const ScreenerRow = memo(function ScreenerRow({
  row, isExpanded, flashColor, isChecked, isWatched,
  isLoggedIn, horizonMode, scoreCol, convCol, scoreHistory,
  onToggleExpand, onSelect, onToggleCompare, onToggleWatchlist,
  onThesis, onSizer, onRadar, onFactsheet,
}: RowProps) {
  const rowExplanation = isExpanded && isLoggedIn ? explainRating(row, horizonMode) : null
  const neutralCount = row.Bull_Count != null && row.Bear_Count != null ? Math.max(0, SIGNAL_TOTAL - row.Bull_Count - row.Bear_Count) : '-'
  return (
    <React.Fragment>
      <tr
        className="transition-colors"
        style={{
          borderBottom: '1px solid var(--glass-border)',
          background: isExpanded ? 'var(--glass-bg-subtle)' : flashColor === 'up' ? 'var(--green-bg)' : flashColor === 'down' ? 'var(--red-bg)' : 'transparent',
          cursor: 'pointer',
          transition: 'background var(--dur-fast)',
        }}
        onMouseEnter={e => { if (!isExpanded && !flashColor) e.currentTarget.style.background = 'var(--glass-bg-subtle)' }}
        onMouseLeave={e => { if (isExpanded) e.currentTarget.style.background = 'var(--glass-bg-subtle)' ; else if (!flashColor) e.currentTarget.style.background = 'transparent' }}
      >
        <td className="py-2 px-1 text-center" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={isChecked}
            onChange={() => onToggleCompare(row.Ticker)}
            className="accent-brand rounded cursor-pointer"
            aria-label={`Compare ${row.Ticker.replace('.NS', '')}`} title="Compare stock"
          />
        </td>
        <td className="py-2 px-2 font-medium cursor-pointer transition-colors glass-subtle" style={{ color: 'var(--text)', position:'sticky', left:0, zIndex:1 }} onClick={() => onSelect(row.Ticker)}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--brand)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text)')}
        >
          <div className="flex items-center gap-1.5">
            <button className="ticker-link" onClick={event => { event.stopPropagation(); onSelect(row.Ticker) }}>{row.Ticker.replace('.NS', '')}</button>
            {row.Red_Flags && row.Red_Flags.length > 0 && (
              <span className="inline-flex items-center text-[12px] px-1 py-0.5 rounded bg-[var(--amber-bg)] text-[var(--amber)] font-normal border border-[var(--border)]" title={`Forensic Flags: ${row.Red_Flags.join('; ')}`}>
                Flagged ({row.Red_Flags.length})
              </span>
            )}
          </div>
        </td>
        <td className="py-2 px-2 hidden md:table-cell" style={{ color: 'var(--text-2)' }}>{row.Sector || '-'}</td>
        <td className="py-2 px-2 text-right font-mono" style={{ color: 'var(--text)' }}>{num(row.Price)}</td>
        <td className={`py-2 px-2 text-right font-medium font-mono ${colorCode(row['1d_Chg_%'])}`}>
          {row['1d_Chg_%'] != null ? `${row['1d_Chg_%'] > 0 ? '+' : ''}${row['1d_Chg_%'].toFixed(2)}%` : '-'}
        </td>
        {isLoggedIn && <td className={`py-2 px-2 text-right font-medium font-mono ${scoreColor(row[scoreCol])}`}>{num(row[scoreCol])}</td>}
        <td className="py-2 px-2 text-center">
          <MiniSparkline values={horizonHistory(scoreHistory[row.Ticker] || [], row.Ranking_Version, horizonMode).slice(-10).map(s => s.composite)} ticker={row.Ticker} />
        </td>
        <td className={`py-2 px-2 text-right font-medium font-mono hidden md:table-cell ${scoreColor(row.Tech_Score)}`}>{num(row.Tech_Score)}</td>
        <td className={`py-2 px-2 text-right font-medium font-mono hidden lg:table-cell`}>{num(row.Fund_Score)}</td>
        <td className={`py-2 px-2 text-right font-medium font-mono hidden lg:table-cell`}>{num(row.Research_Score)}</td>
        <td className="py-2 px-2 text-right font-medium hidden lg:table-cell">
          <span className="font-mono">{row.Piotroski_F ?? '-'}</span><span className="text-[12px] text-[var(--text-3)]">/9</span>
        </td>
        <td className="py-2 px-2 text-right font-medium font-mono hidden xl:table-cell">{row.Momentum_12M != null ? `${(row.Momentum_12M * 100).toFixed(1)}%` : '-'}</td>
        <td className="py-2 px-2 text-right font-medium font-mono hidden xl:table-cell">{num(row.Value_Score)}</td>
        <td className="py-2 px-2 text-right font-medium font-mono hidden xl:table-cell">{row.Beta != null ? row.Beta.toFixed(2) : '-'}</td>
        <td className="py-2 px-2 text-right font-mono hidden xl:table-cell" style={{ color: 'var(--text-2)' }}>{num(row['P/E'])}</td>
        {isLoggedIn && (
        <td className="py-2 px-2 font-medium whitespace-nowrap">
          <span className={`badge ${getBadgeClass(row[convCol])}`}>
            {row[convCol] || '-'}
          </span>
        </td>
        )}
        <td className="py-2 px-2">
          <div className="flex items-center gap-1">
            <button aria-label={`${isWatched ? 'Remove' : 'Add'} ${row.Ticker.replace('.NS', '')} ${isWatched ? 'from' : 'to'} watchlist`} aria-pressed={isWatched} onClick={(e) => { e.stopPropagation(); onToggleWatchlist(row.Ticker) }}
              onMouseDown={e => (e.currentTarget.style.transform = 'scale(0.75)')}
              onMouseUp={e => (e.currentTarget.style.transform = 'scale(1)')}
              style={{ transition: 'transform var(--dur-fast) var(--ease-out)', border: 'none', background: 'none', cursor: 'pointer', color: isWatched ? 'var(--amber)' : 'var(--text-3)' }}>
              <Star size={12} weight="fill" color={isWatched ? 'var(--amber)' : 'var(--text-3)'} style={{ transition: 'color var(--dur-base)' }}/>
            </button>
            <button aria-label={`Details for ${row.Ticker.replace('.NS', '')}`} aria-expanded={isExpanded} onClick={() => onToggleExpand(row.Ticker)} className="transition-colors" style={{ color: 'var(--text-3)' }}>
              <Info size={14} weight="regular" />
            </button>
          </div>
        </td>
      </tr>
      <tr>
        <td colSpan={isLoggedIn ? 17 : 15} style={{ padding: 0, border: 'none' }}>
          <div style={{
            maxHeight: isExpanded ? 920 : 0,
            overflow: 'hidden',
            transition: 'max-height var(--dur-slow) var(--ease-out)',
          }}>
            <div className="p-6" style={{ background: 'var(--surface)', borderBottom: '1px solid var(--glass-border)' }}>
              {rowExplanation && (
                <div className="mb-4 p-3 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text-2)' }}>
                  <span className="font-semibold" style={{ color: 'var(--text)' }}>{rowExplanation.headline}</span>
                  {rowExplanation.points.length > 0 && (
                    <span className="ml-1">{rowExplanation.points.join(' ')}</span>
                  )}
                </div>
              )}
              {/* Forensic Red Flags Alert */}
              {row.Red_Flags && row.Red_Flags.length > 0 && (
                <div className="mb-4 p-2.5 rounded-xl bg-[var(--amber-bg)] border border-[var(--border)] text-xs text-[var(--amber)] flex items-center gap-2">
                  <span className="font-semibold">Forensic Flags:</span>
                  <span className="text-[var(--amber)]">{row.Red_Flags.join('; ')}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div>
                  <h4 className="section-label mb-3" style={{ color: 'var(--brand)' }}>Technical Indicators</h4>
                  <div className="space-y-1.5 text-[12px]">
                    {[
                      ['Price vs SMA50', row.Sig_Price_vs_SMA50, 'sig.price-sma50'], ['Price vs SMA200', row.Sig_Price_vs_SMA200, 'sig.price-sma200'],
                      ['SMA50 vs SMA200', row.Sig_SMA50_vs_SMA200, 'sig.sma-cross'], ['RSI', row.Sig_RSI, 'sig.rsi'],
                      ['MACD Cross', row.Sig_MACD_Cross, 'sig.macd-cross'], ['MACD Hist', row.Sig_MACD_Hist, 'sig.macd-hist'],
                      ['Stochastic', row.Sig_Stoch, 'sig.stoch'], ['Bollinger Bands', row.Sig_BB, 'sig.bb'],
                      ['CCI', row.Sig_CCI, 'sig.cci'], ['Volume Spike', row.Sig_Volume, 'sig.vol-spike'],
                      ['ADX Trend', row.Sig_ADX, 'sig.adx'], ['Supertrend', row.Sig_Supertrend, 'sig.supertrend'],
                      ['Vol Price Trend', row.Sig_VPT, 'sig.vpt'], ['Ichimoku Cloud', row.Sig_Ichimoku, 'sig.ichimoku'],
                    ].map(([label, val, tooltipId]) => (
                      <div key={label as string} className="flex items-center justify-between py-0.5">
                        <span style={{ color: 'var(--text-2)' }}><InfoTooltip id={tooltipId as string}>{label as string}</InfoTooltip></span>
                        {getSignalLabel(val)}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="section-label mb-3" style={{ color: 'var(--brand)' }}>Research diagnostics</h4>
                  <div className="space-y-1.5 text-[12px]">
                    {[
                      ['Piotroski F-Score', `${row.Piotroski_F ?? '-'}/9`, 'research.piotroski'],
                      ['Gross Profitability', `${num(row.Gross_Profit_Score)}/10`, 'research.gross-profit'],
                      ['Earnings Quality', `${num(row.Earnings_Quality)}/10`, 'research.earnings-quality'],
                      ['Value Factor', `${num(row.Value_Score)}/10`, 'research.value'],
                      ['Investment Factor', `${num(row.Investment_Score)}/10`, 'research.investment'],
                      ['SUE / Earnings Mom', `${num(row.SUE_Score)}/10`, 'research.sue'],
                      ['Low Volatility', row.Vol_60D != null ? `${row.Vol_60D.toFixed(1)}%` : '-', 'research.low-vol'],
                      ['Betting Against Beta', row.Beta != null ? `${row.Beta.toFixed(2)} β` : '-', 'research.bab'],
                      ['Alpha (60D)', row.Alpha_60D != null ? `${row.Alpha_60D.toFixed(1)}%` : '-', 'research.alpha-60d'],
                      ['12M Momentum', row.Momentum_12M != null ? `${(row.Momentum_12M * 100).toFixed(1)}%` : '-', 'research.12m-mom'],
                      ['Risk-Adj Mom', num(row.Risk_Adj_Mom), 'research.risk-adj-mom'],
                      ['Z-Score (60D)', num(row.Z_Score_60), 'research.z-score-60d'],
                    ].map(([label, val, tooltipId]) => (
                      <div key={label as string} className="flex items-center justify-between py-0.5">
                        <span style={{ color: 'var(--text-2)' }}><InfoTooltip id={tooltipId as string}>{label as string}</InfoTooltip></span>
                        <span className="font-mono" style={{color:'var(--text)'}}>{val as React.ReactNode}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="section-label mb-3" style={{ color: 'var(--brand)' }}>Key Ratios & Trade Plan</h4>
                  <div className="space-y-1.5 text-[12px]">
                    {[
                      ['P/E', row['P/E'] != null && Number(row['P/E']) < 0 ? 'Loss' : num(row['P/E']), 'metrics.pe'],
                      ['Forward P/E', num(row['Forward_P/E']), 'metrics.forward-pe'],
                      ['ROE', row['ROE_%'] != null ? `${row['ROE_%'].toFixed(1)}%` : '-', 'metrics.roe'],
                      ['ROCE', row['ROCE_%'] != null ? `${row['ROCE_%'].toFixed(1)}%` : '-', 'metrics.roce'],
                      ['D/E', num(debtEquityRatio(row.Debt_to_Equity), 2), 'metrics.de'],
                      ['ATR Stop (2×ATR)', row.ATR_Stop ? `₹${num(row.ATR_Stop)}` : '-', 'metrics.atr-stop'],
                      ['ATR Target 1', row.ATR_Target1 ? `₹${num(row.ATR_Target1)}` : '-', 'metrics.atr-t1'],
                      ['ATR Target 2', row.ATR_Target2 ? `₹${num(row.ATR_Target2)}` : '-', 'metrics.atr-t2'],
                      ['Chandelier Exit', row.ATR_Chandelier ? `₹${num(row.ATR_Chandelier)}` : '-', 'metrics.chandelier'],
                      ['Sharpe', num(row.Sharpe), 'metrics.sharpe'],
                    ].map(([label, val, tooltipId]) => (
                      <div key={label as string} className="flex items-center justify-between py-0.5">
                        <span style={{ color: 'var(--text-2)' }}><InfoTooltip id={tooltipId as string}>{label as string}</InfoTooltip></span>
                        <span className="font-mono" style={{color:'var(--text)'}}>{val as React.ReactNode}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 flex flex-wrap items-center justify-between gap-4 text-xs" style={{ borderTop: '1px solid var(--glass-border)' }}>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span style={{ color: 'var(--text-3)' }}><InfoTooltip id="footer.bull-bear">Bull</InfoTooltip></span>
                    <span className="font-medium font-mono" style={{color:'var(--green)'}}>{row.Bull_Count ?? '-'}</span>
                    <span style={{ color: 'var(--text-3)' }}>/</span>
                    <span style={{ color: 'var(--text-3)' }}>Neutral</span>
                    <span className="font-medium font-mono" style={{color:'var(--text-2)'}}>{neutralCount}</span>
                    <span style={{ color: 'var(--text-3)' }}>/</span>
                    <span style={{ color: 'var(--text-3)' }}>Bear</span>
                    <span className="font-medium font-mono" style={{color:'var(--red)'}}>{row.Bear_Count ?? '-'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span style={{ color: 'var(--text-3)' }}><InfoTooltip id="footer.rs-percentile">RS Percentile</InfoTooltip></span>
                    <span className="font-medium font-mono" style={{color:'var(--text)'}}>{num(row.RS_Percentile)}%</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={(e) => { e.stopPropagation(); onThesis(row) }} className="btn-glass text-xs py-1 px-3 rounded-full" title="Investment thesis">
                    <Lightning size={13} weight="regular" className="text-[var(--brand)]" /> Thesis
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); onSizer(row) }} className="btn-glass text-xs py-1 px-3 rounded-full" title="Calculate Risk & Position Size">
                    <Calculator size={13} weight="regular" className="text-[var(--brand)]" /> Sizer
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); onRadar(row) }} className="btn-glass text-xs py-1 px-3 rounded-full" title="10-Factor Radar Polygon Chart">
                    <ChartLine size={13} weight="regular" className="text-[var(--brand)]" /> Radar
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); onFactsheet(row) }} className="btn-glass text-xs py-1 px-3 rounded-full font-medium" title="1-Page Printable Equity Research Factsheet">
                    <FileText size={13} weight="regular" className="text-[var(--brand)]" /> Factsheet
                  </button>
                </div>
              </div>
            </div>
          </div>
        </td>
      </tr>
    </React.Fragment>
  )
})

export default function ScreenerTab({ data, onSelect, watchlist, toggleWatchlist, scoreHistory, flashTickers = {}, horizon, setHorizon, isLoggedIn = true, onRequestSignIn }: Props) {
  const [expandedRow, setExpandedRow] = useState<string | null>(null)
  const [localHorizon, setLocalHorizon] = useState<Horizon>('balanced')
  const horizonMode: Horizon = horizon ?? localHorizon
  const changeHorizon = (next: Horizon) => {
    if (setHorizon) setHorizon(next)
    else setLocalHorizon(next)
    if (isLoggedIn) {
      setSortKey(scoreField(next))
      setSortDir('desc')
    }
    setCurrentPage(1)
  }
  const [sortKey, setSortKey] = useState<string>(() => isLoggedIn ? scoreField(horizon ?? 'balanced') : 'Ticker')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(() => isLoggedIn ? 'desc' : 'asc')
  const [showFilters, setShowFilters] = useState(false)
  const [watchlistOnly, setWatchlistOnly] = useState(false)
  const [hideFlagged, setHideFlagged] = useState(false)
  const [eligibleOnly, setEligibleOnly] = useState(false)
  const [isCompact, setIsCompact] = useState(() => window.matchMedia('(max-width: 639px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)')
    const update = (event: MediaQueryListEvent) => setIsCompact(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const [searchQuery, setSearchQuery] = useState('')
  const deferredSearch = useDeferredValue(searchQuery)
  const [compareTickers, setCompareTickers] = useState<string[]>([])
  const [isCompareOpen, setIsCompareOpen] = useState(false)
  const [thesisAsset, setThesisAsset] = useState<DashboardData | null>(null)
  const [sizerAsset, setSizerAsset] = useState<DashboardData | null>(null)
  const [radarAsset, setRadarAsset] = useState<DashboardData | null>(null)
  const [factsheetAsset, setFactsheetAsset] = useState<DashboardData | null>(null)

  const scoreCol = scoreField(horizonMode)
  const convCol = convictionField(horizonMode)
  const effectiveSortKey = !isLoggedIn && (sortKey === scoreCol || sortKey === convCol) ? 'Ticker' : sortKey
  const effectiveSortDir = !isLoggedIn && (sortKey === scoreCol || sortKey === convCol) ? 'asc' : sortDir

  const [minComposite, setMinComposite] = useState(0)
  const [minPiotroski, setMinPiotroski] = useState(0)
  const [minValue, setMinValue] = useState(0)
  const [maxBeta, setMaxBeta] = useState(3)
  const [selectedSectors, setSelectedSectors] = useState<string[]>([])
  const [selectedConvictions, setSelectedConvictions] = useState<string[]>([])
  const [minMarketCap, setMinMarketCap] = useState(0)
  const [maxDE, setMaxDE] = useState(999)
  const [minROE, setMinROE] = useState(0)
  const [maxPE, setMaxPE] = useState(999)
  const [minRSI, setMinRSI] = useState(0)
  const [maxRSI, setMaxRSI] = useState(100)

  const [pageSize, setPageSize] = useState<number>(50)
  const [currentPage, setCurrentPage] = useState<number>(1)

  // Defensive deduplication of data
  const uniqueData = useMemo(() => {
    const seen = new Set<string>()
    const deduped: DashboardData[] = []
    for (const d of data) {
      const sym = d.Ticker ? String(d.Ticker).toUpperCase() : ''
      if (sym && !seen.has(sym)) {
        seen.add(sym)
        deduped.push(d.Ticker === sym ? d : { ...d, Ticker: sym })
      }
    }
    return deduped
  }, [data])

  const availableSectors = useMemo(() => {
    const set = new Set<string>()
    uniqueData.forEach(d => { if (d.Sector && d.Sector !== 'Unknown' && d.Sector !== 'ETF') set.add(d.Sector) })
    return Array.from(set).sort()
  }, [uniqueData])

  const handleSort = (key: string) => {
    if (effectiveSortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else {
      setSortKey(key)
      setSortDir(key === 'Ticker' || key === 'Sector' ? 'asc' : 'desc')
    }
  }

  const filteredData = useMemo(() => {
    const stringFields = new Set(['Ticker', 'Sector', 'Conviction', 'Conviction_Long', 'Tactical_Conviction', 'Industry', 'Long_Name', 'ST_Signal'])
    const watchSet = new Set(watchlist)
    const arr = uniqueData.filter(d => {
      if (watchlistOnly && !watchSet.has(d.Ticker)) return false
      if (hideFlagged && d.Red_Flags && d.Red_Flags.length > 0) return false
      if (eligibleOnly && d.Ranking_Eligible?.[horizonMode] !== true) return false
      if (deferredSearch) {
        const q = deferredSearch.toUpperCase()
        if (!d.Ticker.replace('.NS', '').includes(q) && !(d.Long_Name || '').toUpperCase().includes(q) && !(d.Sector || '').toUpperCase().includes(q)) return false
      }
      if (minComposite > 0 && (!isFiniteNum(d[scoreCol as keyof DashboardData]) || Number(d[scoreCol as keyof DashboardData]) < minComposite)) return false
      if (minPiotroski > 0 && (!isFiniteNum(d.Piotroski_F) || Number(d.Piotroski_F) < minPiotroski)) return false
      if (minValue > 0 && (!isFiniteNum(d.Value_Score) || Number(d.Value_Score) < minValue)) return false
      if (maxBeta < 3 && (!isFiniteNum(d.Beta) || Number(d.Beta) > maxBeta)) return false
      if (selectedSectors.length > 0 && !selectedSectors.includes(d.Sector)) return false
      if (selectedConvictions.length > 0 && !selectedConvictions.includes(String((d as unknown as Record<string, unknown>)[convCol] ?? ''))) return false
      if (minMarketCap > 0 && (!isFiniteNum(d.Market_Cap_B) || Number(d.Market_Cap_B) < minMarketCap)) return false
      if (maxDE < 999 && (debtEquityRatio(d.Debt_to_Equity) ?? Infinity) > maxDE) return false
      if (minROE > 0 && (!isFiniteNum(d['ROE_%']) || Number(d['ROE_%']) < minROE)) return false
      if (maxPE < 999 && (!isFiniteNum(d['P/E']) || Number(d['P/E']) > maxPE || Number(d['P/E']) <= 0)) return false
      if (minRSI > 0 && (!isFiniteNum(d.RSI_Value) || Number(d.RSI_Value) < minRSI)) return false
      if (maxRSI < 100 && (!isFiniteNum(d.RSI_Value) || Number(d.RSI_Value) > maxRSI)) return false
      return true
    })
    arr.sort((a, b) => {
      const av = (a as unknown as Record<string, unknown>)[effectiveSortKey]
      const bv = (b as unknown as Record<string, unknown>)[effectiveSortKey]
      if (stringFields.has(effectiveSortKey)) {
        return effectiveSortDir === 'asc'
          ? String(av || '').localeCompare(String(bv || ''))
          : String(bv || '').localeCompare(String(av || ''))
      }
      const aOk = isFiniteNum(av)
      const bOk = isFiniteNum(bv)
      if (!aOk && !bOk) return a.Ticker.localeCompare(b.Ticker)
      if (!aOk) return 1
      if (!bOk) return -1
      return (effectiveSortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av)) || a.Ticker.localeCompare(b.Ticker)
    })
    return arr
  }, [uniqueData, watchlist, watchlistOnly, hideFlagged, eligibleOnly, horizonMode, effectiveSortKey, effectiveSortDir, minComposite, minPiotroski, selectedSectors, selectedConvictions, minMarketCap, maxDE, minROE, maxPE, minRSI, maxRSI, deferredSearch, minValue, maxBeta, scoreCol, convCol])

  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize))
  const validCurrentPage = Math.min(currentPage, totalPages)
  const paginatedData = useMemo(() => {
    if (pageSize >= 9999) return filteredData
    const start = (validCurrentPage - 1) * pageSize
    return filteredData.slice(start, start + pageSize)
  }, [filteredData, validCurrentPage, pageSize])

  const activeFilterCount = [
    minComposite > 0, minPiotroski > 0, minValue > 0, maxBeta < 3,
    selectedSectors.length > 0, selectedConvictions.length > 0, minMarketCap > 0,
    maxDE < 999, minROE > 0, maxPE < 999, minRSI > 0, maxRSI < 100,
    searchQuery.length > 0, watchlistOnly, hideFlagged, eligibleOnly,
  ].filter(Boolean).length

  const [activePreset, setActivePreset] = useState<string | null>(null)

  const applyPreset = (presetKey: string) => {
    if (activePreset === presetKey) {
      clearFilters()
      return
    }
    setMinComposite(0); setMinPiotroski(0); setMinValue(0); setMaxBeta(3)
    setSelectedSectors([]); setSelectedConvictions([]); setMinMarketCap(0); setMaxDE(999)
    setMinROE(0); setMaxPE(999); setMinRSI(0); setMaxRSI(100); setHideFlagged(false); setEligibleOnly(false)
    setActivePreset(presetKey)
    setCurrentPage(1)
    if (presetKey === 'buffett') {
      setMinComposite(6.5); setMinPiotroski(7); setMinROE(20); setMaxDE(0.6); setMaxPE(40); setHideFlagged(true)
    } else if (presetKey === 'minervini') {
      setMinComposite(6.0); setMinPiotroski(5); setMinROE(10); setMaxPE(60); setMaxBeta(2.5); setMinRSI(55)
    } else if (presetKey === 'pead') {
      setMinComposite(6.5); setMinPiotroski(6); setMinROE(15); setMaxDE(1.5); setMaxPE(35); setMinValue(5.0)
    } else if (presetKey === 'defensive') {
      setMinComposite(5.5); setMinPiotroski(6); setMinROE(12); setMaxDE(0.5); setMaxPE(30); setMaxBeta(0.8); setHideFlagged(true)
    } else if (presetKey === 'value') {
      setMinComposite(6.0); setMinPiotroski(6); setMinROE(12); setMaxDE(0.5); setMaxPE(20); setMinValue(7.0)
    }
  }

  const clearFilters = () => {
    setMinComposite(0); setMinPiotroski(0); setMinValue(0); setMaxBeta(3)
    setSelectedSectors([]); setSelectedConvictions([]); setMinMarketCap(0); setMaxDE(999)
    setMinROE(0); setMaxPE(999); setMinRSI(0); setMaxRSI(100); setSearchQuery('')
    setWatchlistOnly(false); setHideFlagged(false); setEligibleOnly(false)
    setActivePreset(null); setCurrentPage(1)
  }

  const peersFor = (asset: DashboardData | null) => {
    if (!asset || !asset.Sector || asset.Sector === 'Unknown') return []
    return [
      asset,
      ...data
        .filter(d => d.Sector === asset.Sector && d.Ticker !== asset.Ticker)
        .sort((a, b) => Number(b.Market_Cap_B || 0) - Number(a.Market_Cap_B || 0))
        .slice(0, 5),
    ]
  }

  const toggleSector = (s: string) => setSelectedSectors(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])
  const toggleConviction = (c: string) => setSelectedConvictions(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c])

  return (
    <div className="space-y-4">
      {/* Algorithm Info + Horizon Toggle */}
      <div className="card p-4" style={{ borderRadius: 'var(--radius-lg)' }}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="section-label" style={{ color: 'var(--brand)' }}>Scoring Model</span>
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              label="Scoring horizon"
              options={[
                { key: 'short', label: 'Short-term' },
                { key: 'balanced', label: 'Balanced' },
                { key: 'long', label: 'Long-term' },
              ]}
              value={horizonMode}
              onChange={(v) => changeHorizon(v as Horizon)}
            />
            <span className="text-xs hidden md:inline" style={{ color: 'var(--text-3)' }}>Quality, value, momentum, trend and stability</span>
          </div>
        </div>
        <div className="grid grid-cols-5 gap-3 text-center">
          {HORIZON_WEIGHTS[horizonMode].map(({ label, weight }) => (
            <div key={label} className="flex flex-col items-center">
              <span className="text-sm font-mono font-medium" style={{ color: 'var(--brand)' }}>{weight}%</span>
              <span className="text-[12px] mt-0.5" style={{ color: 'var(--text-3)' }}>{label}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 pt-2 flex flex-wrap gap-3 text-[12px]" style={{ borderTop: '1px solid var(--glass-border)', color: 'var(--text-3)' }}>
          <span>Recommendations require at least {HORIZON_MIN_COVERAGE[horizonMode]}% data coverage.</span>
        </div>
      </div>

      {/* Search + Filter bar */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-[200px]">
          <input aria-label="Search screener" type="search" placeholder="Search by symbol or company name" value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="glass-input w-full sm:w-[220px]"
          />
          <span className="text-[12px] sm:text-[12px] hidden xs:inline" style={{color:'var(--text-3)'}}>Displaying {filteredData.length} of {data.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={watchlistOnly}
            onClick={() => { setWatchlistOnly(v => !v); setCurrentPage(1) }}
            className="btn-glass text-xs"
            style={watchlistOnly ? { background: 'var(--brand-soft)', borderColor: 'var(--brand)', color: 'var(--brand)' } : undefined}
          >
            <Star size={14} weight={watchlistOnly ? 'fill' : 'regular'} />
            <span className="hidden sm:inline">Watchlist</span>
            {watchlist.length > 0 && <span className="font-mono">{watchlist.length}</span>}
          </button>
          <button
            onClick={() => {
              const exportData = filteredData.map(d => ({
                Ticker: d.Ticker,
                Company: d.Long_Name || d.Ticker,
                Sector: d.Sector,
                Horizon: horizonMode,
                Score: d[scoreCol as keyof DashboardData],
                Conviction: d[convCol as keyof DashboardData],
                Price: d.Price,
                Change_Pct: d["1d_Chg_%"],
                Tech_Score: d.Tech_Score,
                Fund_Score: d.Fund_Score,
                Research_Score: d.Research_Score,
                Piotroski_F: d.Piotroski_F,
                Gross_Profit_Score: d.Gross_Profit_Score,
                Earnings_Quality: d.Earnings_Quality,
                Value_Score: d.Value_Score,
                PE: d["P/E"],
                ROE_Pct: d["ROE_%"],
                ROCE_Pct: d["ROCE_%"],
                Debt_to_Equity: d.Debt_to_Equity,
                RSI: d.RSI_Value,
                Momentum_12M: d.Momentum_12M,
                Beta: d.Beta,
                Volume_Signal: d.Sig_Volume,
              }))
              exportToCSV(`QuantAlpha_Screener_${horizonMode}_${new Date().toISOString().slice(0, 10)}.csv`, exportData)
            }}
            className="btn-glass text-xs py-1.5 px-3.5 rounded-full"
            title="Export filtered securities to CSV"
          >
            <DownloadSimple size={14} weight="regular" /> <span className="hidden sm:inline">Export CSV</span>
          </button>
          <button
            aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-1.5 sm:gap-2 px-3.5 py-1.5 text-[12px] sm:text-[13px] font-medium rounded-full transition-all duration-200"
            style={{
              background: showFilters ? 'var(--accent-fill)' : 'var(--surface-2)',
              color: showFilters ? 'var(--on-accent)' : 'var(--text-2)',
              border: `1px solid ${showFilters ? 'var(--brand)' : 'var(--glass-border)'}`,
              boxShadow: showFilters ? '0 4px 12px rgba(110, 168, 254, 0.3)' : 'var(--glass-shadow)',
            }}
          >
            <Funnel size={14} weight="regular" /> Filters
            {activeFilterCount > 0 && (
              <span style={{ minWidth: 18, height: 18, borderRadius: 9, background: showFilters ? 'rgba(255,255,255,0.2)' : 'var(--accent-fill)',
                color: showFilters ? 'white' : 'white', fontSize: 12, fontWeight: 700,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Desktop Filters inline panel */}
      <div className="hidden sm:block filter-panel" data-open={showFilters ? 'true' : 'false'}>
        <div className="p-5 card" style={{ borderRadius: 'var(--radius-xl)' }}>
          <div className="flex items-center justify-between mb-3">
            <span className="section-label" style={{ color: 'var(--brand)' }}>Filters</span>
            {activeFilterCount > 0 && (
              <button onClick={clearFilters} className="flex items-center gap-1 text-xs transition-colors hover:opacity-80" style={{ color: 'var(--text-3)' }}>
                <X size={12} weight="regular" /> Clear all
              </button>
            )}
          </div>

          {/* Strategy Presets */}
          <div className="mb-4 pb-3" style={{ borderBottom: '1px solid var(--glass-border)' }}>
            <span className="text-[12px]  font-semibold tracking-normal block mb-2" style={{ color: 'var(--text-3)' }}>
              1-Click Strategy Presets
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'buffett', label: 'Buffett-Munger Quality', desc: 'ROE > 20%, F-Score >= 7, Low Debt' },
                { id: 'minervini', label: 'Minervini Stage 2', desc: 'RSI > 55, High Momentum Stage 2' },
                { id: 'pead', label: 'Quality & Value', desc: 'ROE > 15%, F-Score >= 6, P/E <= 35, Value >= 5' },
                { id: 'defensive', label: 'Defensive Low-Beta', desc: 'Beta < 0.8, High quality & safety' },
                { id: 'value', label: 'Deep Value Moats', desc: 'P/E < 20, High Value Score & ROCE' },
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className={`px-3 py-1 text-xs rounded-full transition-all ${
                    activePreset === p.id
                      ? 'bg-[var(--brand)] text-white font-medium shadow-sm'
                      : 'bg-[var(--surface-2)] text-[var(--text-2)] hover:text-[var(--text)] border border-[var(--border)]'
                  }`}
                  title={p.desc}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min composite: {minComposite.toFixed(1)}</label>
              <input aria-label="Minimum composite score" type="range" min="0" max="10" step="0.5" value={minComposite} onChange={e => setMinComposite(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min Piotroski: {minPiotroski}</label>
              <input aria-label="Minimum Piotroski score" type="range" min="0" max="9" step="1" value={minPiotroski} onChange={e => setMinPiotroski(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min market cap: ₹{minMarketCap >= 1000 ? `${(minMarketCap/1000).toFixed(1)}T` : `${minMarketCap}B`}</label>
              <input aria-label="Minimum market capitalization" type="range" min="0" max="500" step="5" value={minMarketCap} onChange={e => setMinMarketCap(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max D/E: {maxDE >= 999 ? 'Any' : maxDE}</label>
              <input aria-label="Maximum debt to equity" type="range" min="0" max="10" step="0.5" value={maxDE >= 999 ? 10 : maxDE} onChange={e => setMaxDE(Number(e.target.value) >= 10 ? 999 : Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min Value Score: {minValue.toFixed(1)}</label>
              <input aria-label="Minimum value score" type="range" min="0" max="10" step="0.5" value={minValue} onChange={e => setMinValue(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max Beta: {maxBeta >= 3 ? 'Any' : maxBeta.toFixed(1)}</label>
              <input aria-label="Maximum beta" type="range" min="0" max="3" step="0.1" value={maxBeta} onChange={e => setMaxBeta(Number(e.target.value) >= 2.9 ? 3 : Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min ROE: {minROE > 0 ? `${minROE}%` : 'Any'}</label>
              <input aria-label="Minimum return on equity" type="range" min="0" max="35" step="5" value={minROE} onChange={e => setMinROE(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max P/E: {maxPE >= 999 ? 'Any' : maxPE}</label>
              <input aria-label="Maximum price to earnings" type="range" min="10" max="100" step="5" value={maxPE >= 999 ? 100 : maxPE} onChange={e => setMaxPE(Number(e.target.value) >= 100 ? 999 : Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min RSI(14): {minRSI > 0 ? minRSI : 'Any'}</label>
              <input aria-label="Minimum RSI" type="range" min="0" max="70" step="5" value={minRSI} onChange={e => setMinRSI(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max RSI(14): {maxRSI < 100 ? maxRSI : 'Any'}</label>
              <input aria-label="Maximum RSI" type="range" min="30" max="100" step="5" value={maxRSI} onChange={e => setMaxRSI(Number(e.target.value))} className="w-full" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs mb-2 block" style={{ color: 'var(--text-2)' }}>Sectors</label>
              <div className="flex flex-wrap gap-1.5">
                {availableSectors.map(s => (
                  <button key={s} aria-pressed={selectedSectors.includes(s)} onClick={() => toggleSector(s)} className="px-3 py-1 text-[12px] font-medium rounded-full transition-all duration-200" style={selectedSectors.includes(s) ? {
                    background: 'var(--accent-fill)', color: 'var(--on-accent)',
                    border: '1px solid var(--brand)',
                    boxShadow: 'none',
                  } : {
                    background: 'var(--glass-bg-subtle)', color: 'var(--text-2)',
                    border: '1px solid var(--glass-border)',
                  }}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            {isLoggedIn && (
            <div className="sm:col-span-2">
              <label className="text-xs mb-2 block" style={{ color: 'var(--text-2)' }}>Conviction</label>
              <div className="flex flex-wrap gap-1.5">
                {CONVICTION_OPTIONS.map(c => (
                  <button key={c} aria-pressed={selectedConvictions.includes(c)} onClick={() => toggleConviction(c)} className="px-3 py-1 text-[12px] font-medium rounded-full transition-all duration-200" style={selectedConvictions.includes(c) ? {
                    background: 'var(--accent-fill)', color: 'var(--on-accent)',
                    border: '1px solid var(--brand)',
                    boxShadow: 'none',
                  } : {
                    background: 'var(--glass-bg-subtle)', color: 'var(--text-2)',
                    border: '1px solid var(--glass-border)',
                  }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            )}
            {isLoggedIn && (
            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap gap-5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-2)' }}>
                <input type="checkbox" checked={hideFlagged} onChange={e => { setHideFlagged(e.target.checked); setCurrentPage(1) }} />
                Hide stocks with risk flags
              </label>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-2)' }}>
                <input type="checkbox" checked={eligibleOnly} onChange={e => { setEligibleOnly(e.target.checked); setCurrentPage(1) }} />
                Eligible for rating only
              </label>
            </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Slide-Up Filter Drawer */}
      {showFilters && isCompact && (
        <ModalShell title="Filters" onClose={() => setShowFilters(false)} className="max-w-md p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="section-label" style={{ color: 'var(--brand)' }}>Filter Securities</span>
                {activeFilterCount > 0 && (
                  <span className="text-[12px] font-mono font-medium px-2 py-0.5 rounded-full" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>
                    {activeFilterCount} active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {activeFilterCount > 0 && (
                  <button onClick={clearFilters} className="text-xs transition-colors" style={{ color: 'var(--text-3)' }}>Clear</button>
                )}
                <button onClick={() => setShowFilters(false)} className="icon-button" aria-label="Close filters">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min composite score: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{minComposite.toFixed(1)}</span></label>
                <input aria-label="Minimum composite score" type="range" min="0" max="10" step="0.5" value={minComposite} onChange={e => setMinComposite(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min Piotroski score: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{minPiotroski}</span></label>
                <input aria-label="Minimum Piotroski score" type="range" min="0" max="9" step="1" value={minPiotroski} onChange={e => setMinPiotroski(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min Market Cap: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>₹{minMarketCap >= 1000 ? `${(minMarketCap/1000).toFixed(1)}T` : `${minMarketCap}B`}</span></label>
                <input aria-label="Minimum market capitalization" type="range" min="0" max="500" step="5" value={minMarketCap} onChange={e => setMinMarketCap(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max Debt-to-Equity: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{maxDE >= 999 ? 'Any' : maxDE}</span></label>
                <input aria-label="Maximum debt to equity" type="range" min="0" max="10" step="0.5" value={maxDE >= 999 ? 10 : maxDE} onChange={e => setMaxDE(Number(e.target.value) >= 10 ? 999 : Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min Value Score: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{minValue.toFixed(1)}</span></label>
                <input aria-label="Minimum value score" type="range" min="0" max="10" step="0.5" value={minValue} onChange={e => setMinValue(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max Beta: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{maxBeta >= 3 ? 'Any' : maxBeta.toFixed(1)}</span></label>
                <input aria-label="Maximum beta" type="range" min="0" max="3" step="0.1" value={maxBeta} onChange={e => setMaxBeta(Number(e.target.value) >= 2.9 ? 3 : Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min ROE: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{minROE > 0 ? `${minROE}%` : 'Any'}</span></label>
                <input aria-label="Minimum return on equity" type="range" min="0" max="35" step="5" value={minROE} onChange={e => setMinROE(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max P/E: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{maxPE >= 999 ? 'Any' : maxPE}</span></label>
                <input aria-label="Maximum price to earnings" type="range" min="10" max="100" step="5" value={maxPE >= 999 ? 100 : maxPE} onChange={e => setMaxPE(Number(e.target.value) >= 100 ? 999 : Number(e.target.value))} className="w-full" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Min RSI: {minRSI > 0 ? minRSI : 'Any'}</label>
                  <input aria-label="Minimum RSI" type="range" min="0" max="70" step="5" value={minRSI} onChange={e => setMinRSI(Number(e.target.value))} className="w-full" />
                </div>
                <div>
                  <label className="text-xs mb-1.5 block" style={{ color: 'var(--text-2)' }}>Max RSI: {maxRSI < 100 ? maxRSI : 'Any'}</label>
                  <input aria-label="Maximum RSI" type="range" min="30" max="100" step="5" value={maxRSI} onChange={e => setMaxRSI(Number(e.target.value))} className="w-full" />
                </div>
              </div>
              {isLoggedIn && (
                <div className="flex flex-col gap-2">
                  <label className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                    <input type="checkbox" checked={hideFlagged} onChange={e => setHideFlagged(e.target.checked)} />
                    Hide stocks with risk flags
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                    <input type="checkbox" checked={eligibleOnly} onChange={e => setEligibleOnly(e.target.checked)} />
                    Eligible for rating only
                  </label>
                </div>
              )}

              <div>
                <label className="text-xs mb-2 block font-medium" style={{ color: 'var(--text-2)' }}>Sectors</label>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {availableSectors.map(s => (
                    <button key={s} aria-pressed={selectedSectors.includes(s)} onClick={() => toggleSector(s)} className="px-2.5 py-1 text-[12px] font-medium rounded-full transition-all" style={selectedSectors.includes(s) ? {
                      background: 'var(--accent-fill)', color: 'var(--on-accent)', border: '1px solid var(--brand)',
                    } : {
                      background: 'var(--glass-bg-subtle)', color: 'var(--text-2)', border: '1px solid var(--glass-border)',
                    }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {isLoggedIn && (
              <div>
                <label className="text-xs mb-2 block font-medium" style={{ color: 'var(--text-2)' }}>Conviction</label>
                <div className="flex flex-wrap gap-1.5">
                  {CONVICTION_OPTIONS.map(c => (
                    <button key={c} aria-pressed={selectedConvictions.includes(c)} onClick={() => toggleConviction(c)} className="px-2.5 py-1 text-[12px] font-medium rounded-full transition-all" style={selectedConvictions.includes(c) ? {
                      background: 'var(--accent-fill)', color: 'var(--on-accent)', border: '1px solid var(--brand)',
                    } : {
                      background: 'var(--glass-bg-subtle)', color: 'var(--text-2)', border: '1px solid var(--glass-border)',
                    }}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              )}

              <div className="pt-3">
                <button
                  onClick={() => setShowFilters(false)}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold"
                  style={{ background: 'var(--accent-fill)', color: 'var(--on-accent)', boxShadow: 'none' }}
                >
                  Apply Filters ({filteredData.length} stocks)
                </button>
              </div>
            </div>
        </ModalShell>
      )}

      {/* Desktop table */}
      <div className="overflow-hidden hidden sm:block card" style={{ borderRadius: 'var(--radius-xl)' }}>
        {filteredData.length === 0 ? (
          <div style={{ textAlign:'center', padding:'48px 0' }}>
            <p style={{ color:'var(--text-2)', marginBottom:8 }}>No stocks match your filters.</p>
            <p style={{ color:'var(--text-3)', fontSize:12 }}>Try removing some filters or lowering the minimum score.</p>
          </div>
        ) : (
        <div className="overflow-x-auto">
        <table className="w-full text-left text-xs" style={{borderCollapse:'collapse'}}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
              <th className="py-2 px-2 text-center w-8" style={{ color: 'var(--text-3)' }}>
                <span title="Select up to 4 stocks to compare"><Scales size={14} /></span>
              </th>
              <SortHeader field="Ticker" className="sticky left-0 z-10 bg-[var(--surface-2)]" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}>Ticker</SortHeader>
              <SortHeader field="Sector" className="hidden md:table-cell" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.sector">Sector</InfoTooltip></SortHeader>
              <SortHeader field="Price" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.price">Price</InfoTooltip></SortHeader>
              <SortHeader field="1d_Chg_%" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.1d">1D</InfoTooltip></SortHeader>
              {isLoggedIn && <SortHeader field={scoreCol} align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.score">{horizonMode === 'long' ? 'Long Score' : horizonMode === 'balanced' ? 'Balanced' : 'Short Score'}</InfoTooltip></SortHeader>}
              <th className="py-2 px-2 typo-table-head text-center"><InfoTooltip id="screener.trend">Trend</InfoTooltip></th>
              <SortHeader field="Tech_Score" className="hidden md:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.tech">Tech</InfoTooltip></SortHeader>
              <SortHeader field="Fund_Score" className="hidden lg:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.fund">Fund</InfoTooltip></SortHeader>
              <SortHeader field="Research_Score" className="hidden lg:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.research">Research</InfoTooltip></SortHeader>
              <SortHeader field="Piotroski_F" className="hidden lg:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.fscore">F-Score</InfoTooltip></SortHeader>
              <SortHeader field="Momentum_12M" className="hidden xl:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.12m-mom">12M Mom</InfoTooltip></SortHeader>
              <SortHeader field="Value_Score" className="hidden xl:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.value">Value</InfoTooltip></SortHeader>
              <SortHeader field="Beta" className="hidden xl:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.beta">Beta</InfoTooltip></SortHeader>
              <SortHeader field="P/E" className="hidden xl:table-cell" align="right" sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.pe">P/E</InfoTooltip></SortHeader>
              {isLoggedIn && <SortHeader field={convCol} sortKey={effectiveSortKey} sortDir={effectiveSortDir} onSort={handleSort}><InfoTooltip id="screener.conv">{horizonMode === 'long' ? 'L-Conv' : horizonMode === 'balanced' ? 'Rating' : 'S-Conv'}</InfoTooltip></SortHeader>}
              <th className="py-2 px-2"></th>
            </tr>
          </thead>
          <tbody>
            {paginatedData.map((row) => (
              <ScreenerRow
                key={row.Ticker}
                row={row}
                isExpanded={expandedRow === row.Ticker}
                flashColor={flashTickers[row.Ticker] ?? null}
                isChecked={compareTickers.includes(row.Ticker)}
                isWatched={watchlist.includes(row.Ticker)}
                isLoggedIn={isLoggedIn}
                horizonMode={horizonMode}
                scoreCol={scoreCol}
                convCol={convCol}
                scoreHistory={scoreHistory}
                onToggleExpand={(ticker) => setExpandedRow(expandedRow === ticker ? null : ticker)}
                onSelect={onSelect}
                onToggleCompare={(ticker) => setCompareTickers(prev => prev.includes(ticker) ? prev.filter(t => t !== ticker) : prev.length < 4 ? [...prev, ticker] : prev)}
                onToggleWatchlist={toggleWatchlist}
                onThesis={row => isLoggedIn ? setThesisAsset(row) : onRequestSignIn?.()}
                onSizer={setSizerAsset}
                onRadar={row => isLoggedIn ? setRadarAsset(row) : onRequestSignIn?.()}
                onFactsheet={row => isLoggedIn ? setFactsheetAsset(row) : onRequestSignIn?.()}
              />
            ))}
          </tbody>
        </table>
        </div>
        )}
      </div>

      {/* Mobile card view */}
      <div className="sm:hidden space-y-2">
        {paginatedData.map((row) => (
          <div key={row.Ticker} className="card" style={{
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            background: expandedRow === row.Ticker
              ? 'var(--glass-bg-strong)'
              : flashTickers[row.Ticker] === 'up' ? 'var(--green-bg)'
              : flashTickers[row.Ticker] === 'down' ? 'var(--red-bg)'
              : undefined,
            boxShadow: expandedRow === row.Ticker ? 'var(--glass-shadow-lg)' : undefined,
          }}>
            {/* Conviction accent line - top, not left */}
            {expandedRow === row.Ticker && (
              <div style={{ height: 2, background: 'linear-gradient(90deg, var(--brand), transparent)', borderRadius: '2px 2px 0 0' }} />
            )}

            {/* Main card content */}
            <div className="px-3 py-2.5">
              {/* Row 1: Ticker, Score, Conviction, Watch */}
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <button onClick={() => onSelect(row.Ticker)} className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    {row.Ticker.replace('.NS', '')}
                  </button>
                  {isLoggedIn && (
                  <span className={`badge ${getBadgeClass(row[convCol])}`}>
                    {row[convCol] || '-'}
                  </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {isLoggedIn && <span className={`text-sm font-mono font-medium ${scoreColor(row[scoreCol])}`}>{num(row[scoreCol])}</span>}
                  <button aria-label={`${watchlist.includes(row.Ticker) ? 'Remove' : 'Add'} ${row.Ticker.replace('.NS', '')} ${watchlist.includes(row.Ticker) ? 'from' : 'to'} watchlist`} aria-pressed={watchlist.includes(row.Ticker)} onClick={() => toggleWatchlist(row.Ticker)}
                    onMouseDown={e => (e.currentTarget.style.transform = 'scale(0.75)')}
                    onMouseUp={e => (e.currentTarget.style.transform = 'scale(1)')}
                    style={{ transition: 'transform var(--dur-fast) var(--ease-out)', border: 'none', background: 'none', cursor: 'pointer', color: watchlist.includes(row.Ticker) ? 'var(--amber)' : 'var(--text-3)' }}>
                    <Star size={13} weight="fill" color={watchlist.includes(row.Ticker) ? 'var(--amber)' : 'var(--text-3)'} />
                  </button>
                </div>
              </div>

              {/* Row 2: Price, 1D, Sector */}
              <div className="flex items-center gap-3 mb-1.5 text-[12px]">
                <span className="font-mono font-medium" style={{ color: 'var(--text)' }}>{num(row.Price)}</span>
                <span className={`font-mono font-medium ${colorCode(row['1d_Chg_%'])}`}>
                  {row['1d_Chg_%'] != null ? `${row['1d_Chg_%'] > 0 ? '+' : ''}${row['1d_Chg_%'].toFixed(2)}%` : '-'}
                </span>
                <span className="hidden xs:inline" style={{ color: 'var(--text-3)' }}>{row.Sector || '-'}</span>
                <MiniSparkline values={horizonHistory(scoreHistory[row.Ticker] || [], row.Ranking_Version, horizonMode).slice(-10).map(s => s.composite)} width={48} height={16} ticker={row.Ticker} />
              </div>

              {/* Row 3: Tech, Fund, Research, F-Score, Value + expand */}
              <div className="flex items-center gap-3 text-[12px]" style={{ color: 'var(--text-3)' }}>
                <span><InfoTooltip id="screener.tech">T</InfoTooltip> <span className={`font-mono font-medium ${scoreColor(row.Tech_Score)}`}>{num(row.Tech_Score)}</span></span>
                <span><InfoTooltip id="screener.fund">F</InfoTooltip> <span className="font-mono font-medium">{num(row.Fund_Score)}</span></span>
                <span><InfoTooltip id="screener.research">R</InfoTooltip> <span className="font-mono font-medium">{num(row.Research_Score)}</span></span>
                <span><InfoTooltip id="screener.fscore">P</InfoTooltip> <span className="font-mono font-medium">{row.Piotroski_F ?? '-'}/9</span></span>
                {row.Value_Score != null && <span><InfoTooltip id="screener.value">V</InfoTooltip> <span className="font-mono font-medium">{num(row.Value_Score)}</span></span>}
                <span className="ml-auto">
                  <button
                    onClick={() => setExpandedRow(expandedRow === row.Ticker ? null : row.Ticker)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full transition-colors text-[12px] font-medium"
                    style={{
                      color: expandedRow === row.Ticker ? 'var(--brand)' : 'var(--text-3)',
                      background: expandedRow === row.Ticker ? 'var(--brand-soft)' : 'transparent',
                    }}>
                    <Info size={12} weight="regular" />
                    {expandedRow === row.Ticker ? 'Close' : 'Details'}
                  </button>
                </span>
              </div>
            </div>

            {/* Expanded info - slides in below */}
            <div style={{
              maxHeight: expandedRow === row.Ticker ? 700 : 0,
              overflow: 'hidden',
              transition: 'max-height var(--dur-slow) var(--ease-out)',
            }}>
              {expandedRow === row.Ticker && (
                <div style={{ borderTop: '1px solid var(--glass-border)' }}>
                  {/* Metrics grid */}
                  <div className="px-3 py-2.5 grid grid-cols-3 gap-x-3 gap-y-2.5 text-[12px]">
                    {[
                      ['P/E', row['P/E'] != null && Number(row['P/E']) < 0 ? 'Loss' : num(row['P/E']), 'metrics.pe'],
                      ['ROE', row['ROE_%'] != null ? `${row['ROE_%'].toFixed(1)}%` : '-', 'metrics.roe'],
                      ['ROCE', row['ROCE_%'] != null ? `${row['ROCE_%'].toFixed(1)}%` : '-', 'metrics.roce'],
                      ['D/E', num(debtEquityRatio(row.Debt_to_Equity), 2), 'metrics.de'],
                      ['Mkt Cap', row.Market_Cap_B != null ? `₹${row.Market_Cap_B.toLocaleString('en-IN')}B` : '-', 'metrics.mkt-cap'],
                      ['Promoter', row['Promoter_Holding_%'] != null ? `${row['Promoter_Holding_%'].toFixed(1)}%` : '-', 'metrics.promoter'],
                    ].map(([label, val, tooltipId]) => (
                      <div key={label as string} className="flex flex-col gap-0.5">
                        <span className="text-[12px]  tracking-normal" style={{ color: 'var(--text-3)' }}>
                          <InfoTooltip id={tooltipId as string}>{label as string}</InfoTooltip>
                        </span>
                        <span className="font-mono font-medium text-[12px]" style={{ color: 'var(--text)' }}>{val as React.ReactNode}</span>
                      </div>
                    ))}
                  </div>

                  {/* Signals */}
                  <div className="px-3 pb-2 pt-1" style={{ borderTop: '1px solid var(--glass-border)' }}>
                    <p className="text-[12px]  tracking-normal mb-2" style={{ color: 'var(--text-3)' }}>Technical Signals</p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['SMA50', row.Sig_Price_vs_SMA50, 'sig.price-sma50'],
                        ['SMA200', row.Sig_Price_vs_SMA200, 'sig.price-sma200'],
                        ['GC/DC', row.Sig_SMA50_vs_SMA200, 'sig.sma-cross'],
                        ['RSI', row.Sig_RSI, 'sig.rsi'],
                        ['MACD', row.Sig_MACD_Cross, 'sig.macd-cross'],
                        ['ST', row.Sig_Supertrend, 'sig.supertrend'],
                        ['BB', row.Sig_BB, 'sig.bb'],
                        ['ADX', row.Sig_ADX, 'sig.adx'],
                      ].map(([label, val, tooltipId]) => {
                        const bullish = val === 1
                        const bearish = val === -1
                        return (
                          <span
                            key={label as string}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-medium"
                            style={{
                              background: bullish ? 'var(--green-bg)' : bearish ? 'var(--red-bg)' : 'var(--glass-bg-subtle)',
                              color: bullish ? 'var(--green)' : bearish ? 'var(--red)' : 'var(--text-3)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            <InfoTooltip id={tooltipId as string}>{label as string}</InfoTooltip>
                            <span>{bullish ? '↑' : bearish ? '↓' : '-'}</span>
                          </span>
                        )
                      })}
                    </div>
                  </div>

                  {/* Factor scores - compact horizontal bars */}
                  <div className="px-3 pb-3 pt-1" style={{ borderTop: '1px solid var(--glass-border)' }}>
                    <p className="text-[12px]  tracking-normal mb-2" style={{ color: 'var(--text-3)' }}>Factor Scores</p>
                    <div className="space-y-1.5">
                      {[
                        ['Value', row.Value_Score],
                        ['Investment', row.Investment_Score],
                        ['SUE', row.SUE_Score],
                        ['Gross Profit', row.Gross_Profit_Score],
                        ['Earnings Q', row.Earnings_Quality],
                      ].map(([label, val]) => {
                        const v = Number(val) || 0
                        const pct = Math.min(100, (v / 10) * 100)
                        return (
                          <div key={label as string} className="flex items-center gap-2">
                            <span className="text-[12px] w-20 shrink-0" style={{ color: 'var(--text-3)' }}>{label as string}</span>
                            <div className="flex-1 h-1 rounded-full" style={{ background: 'var(--glass-border)' }}>
                              <div
                                className="h-1 rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  background: v >= 7 ? 'var(--green)' : v >= 5 ? 'var(--brand)' : v >= 3 ? 'var(--amber)' : 'var(--red)',
                                  transition: 'width 400ms var(--ease-out)',
                                }}
                              />
                            </div>
                            <span className="font-mono text-[12px] w-5 text-right" style={{ color: 'var(--text-2)' }}>{num(val)}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Mobile Actions */}
                  <div className="px-3 py-2.5 flex items-center gap-1.5 flex-wrap border-t border-[var(--glass-border)]">
                    <button onClick={(e) => { e.stopPropagation(); if (isLoggedIn) setThesisAsset(row); else onRequestSignIn?.() }} className="btn-glass text-[12px] py-1 px-2.5 rounded-full flex items-center gap-1">
                      <Lightning size={12} weight="regular" className="text-[var(--brand)]" /> Thesis
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); setSizerAsset(row) }} className="btn-glass text-[12px] py-1 px-2.5 rounded-full flex items-center gap-1">
                      <Calculator size={12} weight="regular" className="text-[var(--brand)]" /> Sizer
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); if (isLoggedIn) setRadarAsset(row); else onRequestSignIn?.() }} className="btn-glass text-[12px] py-1 px-2.5 rounded-full flex items-center gap-1">
                      <ChartLine size={12} weight="regular" className="text-[var(--brand)]" /> Radar
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); if (isLoggedIn) setFactsheetAsset(row); else onRequestSignIn?.() }} className="btn-glass text-[12px] py-1 px-2.5 rounded-full flex items-center gap-1">
                      <FileText size={12} weight="regular" className="text-[var(--brand)]" /> Factsheet
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {filteredData.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 card text-xs" style={{ borderRadius: 'var(--radius-xl)' }}>
          <div className="flex items-center gap-2" style={{ color: 'var(--text-3)' }}>
            <span>
              Showing <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{Math.min((validCurrentPage - 1) * pageSize + 1, filteredData.length)}</span> to <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{Math.min(validCurrentPage * pageSize, filteredData.length)}</span> of <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{filteredData.length}</span> stocks
            </span>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            {/* Page Size Selector */}
            <div className="flex items-center gap-1.5">
              <span style={{ color: 'var(--text-3)' }}>Per page:</span>
              <div className="flex items-center gap-1">
                {[25, 50, 100, 9999].map((size) => (
                  <button
                    key={size}
                    onClick={() => { setPageSize(size); setCurrentPage(1) }}
                    className="px-2.5 py-1 rounded-full transition-colors text-[12px] font-medium"
                    style={{
                      background: pageSize === size ? 'var(--accent-fill)' : 'var(--surface-2)',
                      color: pageSize === size ? 'var(--on-accent)' : 'var(--text-2)',
                      border: `1px solid ${pageSize === size ? 'var(--brand)' : 'var(--glass-border)'}`,
                    }}
                  >
                    {size === 9999 ? 'All' : size}
                  </button>
                ))}
              </div>
            </div>

            {/* Page Navigation */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={validCurrentPage === 1}
                  className="icon-button"
                  aria-label="First page"
                  title="First Page"
                >
                  <CaretDoubleLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={validCurrentPage === 1}
                  className="icon-button"
                  aria-label="Previous page"
                  title="Previous Page"
                >
                  <CaretLeft size={14} />
                </button>
                <span className="px-2 font-medium" style={{ color: 'var(--text-2)' }}>
                  Page <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{validCurrentPage}</span> of <span className="font-mono font-semibold">{totalPages}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={validCurrentPage === totalPages}
                  className="icon-button"
                  aria-label="Next page"
                  title="Next Page"
                >
                  <CaretRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={validCurrentPage === totalPages}
                  className="icon-button"
                  aria-label="Last page"
                  title="Last Page"
                >
                  <CaretDoubleRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Stock Comparison Toolbar */}
      {compareTickers.length > 0 && (
        <div
          className="comparison-toolbar fixed bottom-6 right-6 z-40 flex items-center gap-3 px-4 py-3 rounded-2xl glass-strong shadow-2xl animate-fade-in"
          style={{
            background: 'var(--surface-3)',
            color: 'var(--text)',
            border: '1px solid var(--border-2)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
          }}
        >
          <div className="flex items-center gap-2">
            <Scales size={18} style={{ color: 'var(--brand)' }} />
            <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
              {compareTickers.length} of 4 stocks selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCompareOpen(true)}
              className="px-3 py-1.5 rounded-xl font-semibold text-xs transition-all shadow-md"
              style={{
                background: 'var(--accent-fill)',
                color: 'var(--on-accent)',
              }}
            >
              Compare Selected
            </button>
            <button
              type="button"
              onClick={() => setCompareTickers([])}
              className="icon-button"
              aria-label="Clear comparison selection"
              title="Clear selection"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Multi-Stock Comparison Matrix Modal */}
      <ComparisonModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        tickers={compareTickers}
        allData={data}
        onRemoveTicker={(t) => setCompareTickers((prev) => prev.filter((x) => x !== t))}
        onSelectTicker={onSelect}
      />

      {/* 1-Click Institutional Investment Thesis Modal */}
      <InvestmentThesisModal
        asset={thesisAsset}
        isOpen={thesisAsset !== null}
        onClose={() => setThesisAsset(null)}
        peerGroup={peersFor(thesisAsset)}
      />

      {/* Position Sizer & Risk Management Calculator Modal */}
      <PositionSizerModal
        asset={sizerAsset}
        isOpen={sizerAsset !== null}
        onClose={() => setSizerAsset(null)}
      />

      {/* 10-Factor Radar / Spider Chart Modal */}
      <FactorRadarModal
        asset={radarAsset}
        isOpen={radarAsset !== null}
        onClose={() => setRadarAsset(null)}
        peerGroup={peersFor(radarAsset)}
      />

      {/* 1-Click Institutional Equity Factsheet PDF Modal */}
      <EquityFactsheetModal
        asset={factsheetAsset}
        isOpen={factsheetAsset !== null}
        onClose={() => setFactsheetAsset(null)}
        peerGroup={peersFor(factsheetAsset)}
      />
    </div>
  )
}
