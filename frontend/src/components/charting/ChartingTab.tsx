import { debtEquityRatio, getBadgeClass } from '../../utils/formatters'
import { horizonHistory, horizonConviction, horizonScoreNullable, HORIZON_WEIGHTS, HORIZON_LABEL, type Horizon } from '../../utils/ranking'
import { explainRating } from '../../utils/explain'
import { useState, useRef, useEffect, useMemo, useId, memo } from 'react'
import type { DashboardData, ChartCandle, ScoreHistoryItem } from '../../types'
import { num, colorCode, scoreColor, scoreBar } from '../common/sharedHelpers'
import { SegmentedControl, InfoTooltip, GlassCard, GlassCardHeader, GlassCardContent } from '../common/shared'
import {
  ComposedChart, Line, Bar, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell, ReferenceLine
} from 'recharts'
import { TradingViewChart } from './TradingViewChart'
import { InvestmentThesisModal } from '../common/InvestmentThesisModal'
import { PositionSizerModal } from '../common/PositionSizerModal'
import { FactorRadarModal } from '../common/FactorRadarModal'
import { EquityFactsheetModal } from '../common/EquityFactsheetModal'
import { MagnifyingGlass, Lightning, Calculator, User, TrendUp, BookOpen, ChartBar, ShieldCheck, Scales, ChartLine, FileText } from '@phosphor-icons/react'


interface Props {
  data: DashboardData[]
  selectedTicker: string
  setSelectedTicker: (t: string) => void
  chartData: ChartCandle[]
  chartLoading: boolean
  chartPeriod: string
  setChartPeriod: (p: string) => void
  chartInterval: string
  setChartInterval: (i: string) => void
  isDark: boolean
  peerGroup: DashboardData[]
  selectedAsset: DashboardData | null
  scoreHistory: Record<string, ScoreHistoryItem[]>
  horizon: Horizon
  setHorizon?: (h: Horizon) => void
  isLoggedIn?: boolean
  onRequestSignIn?: () => void
}

const SIGNAL_TOTAL = 9

function StockSearch({ data, selectedTicker, onSelect }: { data: DashboardData[]; selectedTicker: string; onSelect: (t: string) => void }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const resultsId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    if (!query) return []
    const q = query.toUpperCase()
    return data.filter(d =>
      d.Ticker.replace('.NS', '').includes(q) || (d.Long_Name || '').toUpperCase().includes(q) || (d.Sector || '').toUpperCase().includes(q)
    ).slice(0, 20)
  }, [data, query])


  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen(true)
        setTimeout(() => inputRef.current?.focus(), 50)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  return (
    <div className="relative" ref={containerRef}>
      <div className="flex items-center gap-3 px-3 py-2.5 card" style={{ borderRadius: 'var(--radius-lg)' }}>
        <MagnifyingGlass size={15} weight="regular" style={{ color: 'var(--text-3)' }} />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search stocks"
          aria-autocomplete="list"
          aria-expanded={Boolean(open && query)}
          aria-controls={open && query ? resultsId : undefined}
          aria-activedescendant={open && query && filtered[activeIndex] ? `${resultsId}-${activeIndex}` : undefined}
          onKeyDown={event => {
            if (event.key === 'Escape') { event.preventDefault(); setOpen(false) }
            if (!open || !filtered.length) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              setActiveIndex(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length)
            }
            if (event.key === 'Enter' && filtered[activeIndex]) {
              event.preventDefault(); onSelect(filtered[activeIndex].Ticker); setOpen(false); setQuery('')
            }
          }}
          value={open ? query : selectedTicker.replace('.NS', '')}
          onFocus={() => { setOpen(true); setQuery('') }}
          onChange={e => { setQuery(e.target.value); setActiveIndex(0) }}
          placeholder="Search by symbol or company name"
          className="bg-transparent text-sm outline-none w-full"
          style={{ color: 'var(--text)' }}
        />
        <kbd className="text-[12px] px-1.5 py-0.5 hidden sm:block rounded-full" style={{ color: 'var(--text-3)', background: 'var(--glass-bg-subtle)', border: '1px solid var(--glass-border)' }}>{navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+'}K</kbd>
      </div>
      {open && query && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 glass-strong rounded-xl shadow-2xl overflow-hidden">
          {/* Scrollable content */}
          <div id={resultsId} role="listbox" aria-label="Stocks" className="max-h-60 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs text-center" style={{ color: 'var(--text-3)' }}>No results</div>
            ) : filtered.map((d, index) => (
            <button
              key={d.Ticker}
              id={`${resultsId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              tabIndex={-1}
              onClick={() => { onSelect(d.Ticker); setOpen(false); setQuery('') }}
              className="w-full text-left px-3 py-2 text-sm flex items-center justify-between transition-colors"
              style={{
                background: index === activeIndex ? 'var(--brand-soft)' : 'transparent',
                color: 'var(--text)',
              }}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <span className="min-w-0 flex-1 pr-2">
                <span className="font-medium block truncate">{d.Ticker.replace('.NS', '')}</span>
                <span className="text-[12px] block truncate" style={{ color: 'var(--text-3)' }}>{d.Long_Name || d.Sector}</span>
              </span>
              <span className="text-right font-mono shrink-0">
                <span className="text-[12px] block" style={{ color: 'var(--text)' }}>₹{num(d.Price)}</span>
                {d['1d_Chg_%'] != null && Number.isFinite(Number(d['1d_Chg_%'])) && (
                  <span className="text-[12px] block" style={{ color: Number(d['1d_Chg_%']) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                    {Number(d['1d_Chg_%']) >= 0 ? '+' : '−'}{Math.abs(Number(d['1d_Chg_%'])).toFixed(2)}%
                  </span>
                )}
              </span>
            </button>
          ))}
          </div>
        </div>
      )}
    </div>
  )
}

const ChartTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ name?: string; value?: number | string; color?: string }>
  label?: string | number
}) => {
  if (!active || !payload?.length) return null
  return (
    <div className="tooltip-content" style={{
      borderRadius: 'var(--radius-lg)', padding: '8px 12px',
      fontSize: 12, minWidth: 120,
    }}>
      <p style={{ color: 'var(--text-3)', marginBottom: 4, fontWeight: 500 }}>{label}</p>
      {payload.map((p) => (
        <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ color: p.color || 'var(--text-2)' }}>{p.name}</span>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, color: 'var(--text)' }}>
            {typeof p.value === 'number' ? p.value.toFixed(2) : p.value}
          </span>
        </div>
      ))}
    </div>
  )
}

const Panel = ({ title, children }: { title: React.ReactNode; children: React.ReactNode }) => (
  <div className="overflow-hidden card" style={{ borderRadius: 'var(--radius-lg)' }}>
    <div className="px-4 py-3 text-xs font-medium" style={{ borderBottom: '1px solid var(--glass-border)', color: 'var(--text-2)' }}>
      {title}
    </div>
    {children}
  </div>
)

const InfoBlock = ({ label, value, accent, tooltipId }: { label: string; value: React.ReactNode; accent?: string; tooltipId?: string }) => (
  <div className="flex flex-col gap-0.5">
    <div className="typo-caption text-[12px] font-medium tracking-tight" style={{ color: 'var(--text-3)' }}>
      {tooltipId ? <InfoTooltip id={tooltipId}>{label}</InfoTooltip> : label}
    </div>
    <div className="typo-num text-[12px] font-semibold tracking-tight" style={{ color: accent || 'var(--text)' }}>{value}</div>
  </div>
)

function ChartingTabInner({
  data, selectedTicker, setSelectedTicker, chartData, chartLoading,
  chartPeriod, setChartPeriod, chartInterval, setChartInterval,
  isDark, peerGroup, selectedAsset, scoreHistory, horizon, setHorizon, isLoggedIn = true, onRequestSignIn
}: Props) {
  const rawTickerScores = scoreHistory[selectedTicker] || []
  const tickerScores = horizonHistory(rawTickerScores, selectedAsset?.Ranking_Version, horizon)
  const price = Number(selectedAsset?.Price) || 0
  const ath = selectedAsset?.All_Time_High ? Number(selectedAsset.All_Time_High) : null
  const ratingExplanation = useMemo(
    () => (selectedAsset && isLoggedIn ? explainRating(selectedAsset, horizon) : null),
    [selectedAsset, isLoggedIn, horizon],
  )
  const chg1d = selectedAsset?.['1d_Chg_%'] != null && Number.isFinite(Number(selectedAsset['1d_Chg_%'])) ? Number(selectedAsset['1d_Chg_%']) : null
  const chg1dText = chg1d != null ? `${chg1d >= 0 ? '+' : '−'}${Math.abs(chg1d).toFixed(2)}%` : '-'
  const chg1dColor = chg1d == null ? undefined : chg1d > 0 ? 'var(--green)' : chg1d < 0 ? 'var(--red)' : undefined
  const divYieldText = selectedAsset?.['Div_Yield_%'] != null && Number.isFinite(Number(selectedAsset['Div_Yield_%'])) ? `${num(selectedAsset['Div_Yield_%'], 2)}%` : '-'
  const neutralCount = selectedAsset?.Bull_Count != null && selectedAsset?.Bear_Count != null
    ? Math.max(0, SIGNAL_TOTAL - selectedAsset.Bull_Count - selectedAsset.Bear_Count)
    : '-'

  const [mobilePanelTab, setMobilePanelTab] = useState<'profile'|'tech'|'research'|'mom'|'fund'|'risk'>('profile')
  const [chartEngine, setChartEngine] = useState<'tradingview' | 'classic'>('tradingview')
  const [isThesisOpen, setIsThesisOpen] = useState(false)
  const [isSizerOpen, setIsSizerOpen] = useState(false)
  const [isRadarOpen, setIsRadarOpen] = useState(false)
  const [isFactsheetOpen, setIsFactsheetOpen] = useState(false)

  const tvChartData = useMemo(() => {
    return chartData.map((d) => ({
      time: String(d.time ?? d.date),
      open: typeof d.open === 'number' ? d.open : null,
      high: typeof d.high === 'number' ? d.high : null,
      low: typeof d.low === 'number' ? d.low : null,
      close: typeof d.close === 'number' ? d.close : null,
      volume: typeof d.volume === 'number' ? d.volume : null,
      sma50: typeof d.sma50 === 'number' ? d.sma50 : null,
      sma200: typeof d.sma200 === 'number' ? d.sma200 : null,
      rsi: typeof d.rsi === 'number' ? d.rsi : null,
      macd: typeof d.macd === 'number' ? d.macd : null,
      macd_signal: typeof d.macd_signal === 'number' ? d.macd_signal : null,
      macd_hist: typeof d.macd_hist === 'number' ? d.macd_hist : null,
      bb_upper: typeof d.bb_upper === 'number' ? d.bb_upper : null,
      bb_lower: typeof d.bb_lower === 'number' ? d.bb_lower : null,
      bb_mid: typeof d.bb_mid === 'number' ? d.bb_mid : null,
      bb_pctb: typeof d.bb_pctb === 'number' ? d.bb_pctb : null,
      supertrend: typeof d.supertrend === 'number' ? d.supertrend : null,
      supertrend_dir: typeof d.supertrend_dir === 'number' ? d.supertrend_dir : null,
    }))
  }, [chartData])

  return (
    <>
    <div className="space-y-5">
      {/* On mobile: search + panel tabs on top, then charts, then peer comparison */}
      {/* On xl+: true two-column layout */}
      <div className="flex flex-col xl:flex-row gap-6 xl:gap-8">
      {/* Left: Controls & Info */}
      <div className="w-full xl:w-72 flex flex-col gap-3 shrink-0">
        <StockSearch data={data} selectedTicker={selectedTicker} onSelect={setSelectedTicker} />

        {/* Quick Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => isLoggedIn ? setIsThesisOpen(true) : onRequestSignIn?.()}
            className="btn-glass text-xs py-1.5 px-3 w-full rounded-xl flex items-center justify-center gap-1.5"
            title="Investment thesis"
          >
            <Lightning size={13} weight="regular" className="text-[var(--brand)]" /> Thesis
          </button>
          <button
            onClick={() => setIsSizerOpen(true)}
            className="btn-glass text-xs py-1.5 px-3 w-full rounded-xl flex items-center justify-center gap-1.5"
            title="Calculate Risk & Position Size"
          >
            <Calculator size={13} weight="regular" className="text-[var(--brand)]" /> Sizer
          </button>
          <button
            onClick={() => isLoggedIn ? setIsRadarOpen(true) : onRequestSignIn?.()}
            className="btn-glass text-xs py-1.5 px-3 w-full rounded-xl flex items-center justify-center gap-1.5"
            title="10-Factor Radar Polygon Chart"
          >
            <ChartLine size={13} weight="regular" className="text-[var(--brand)]" /> Radar
          </button>
          <button
            onClick={() => isLoggedIn ? setIsFactsheetOpen(true) : onRequestSignIn?.()}
            className="btn-glass text-xs py-1.5 px-3 w-full rounded-xl flex items-center justify-center gap-1.5 font-medium"
            title="1-Page Printable Equity Research Factsheet"
          >
            <FileText size={13} weight="regular" className="text-[var(--brand)]" /> Factsheet
          </button>
        </div>

        {!isLoggedIn && <p className="typo-caption">Sign in for thesis, radar, and factsheet research.</p>}

        {/* Mobile: horizontal tab strip to switch between info panels */}
        <div className="xl:hidden">
          <div className="flex gap-1 overflow-x-auto scrollbar-none p-1 rounded-xl glass-subtle" style={{ border: '1px solid var(--glass-border)' }}>
            {([
              { id: 'profile',  label: 'Profile' },
              { id: 'tech',     label: 'Technical' },
              { id: 'research', label: 'Research' },
              { id: 'mom',      label: 'Momentum' },
              { id: 'fund',     label: 'Fundamentals' },
              { id: 'risk',     label: 'Risk' },
            ] as const).map(tab => (
              <button
                key={tab.id}
                aria-pressed={mobilePanelTab === tab.id}
                onClick={() => setMobilePanelTab(tab.id)}
                className="shrink-0 px-3 py-2 min-h-[44px] text-[12px] font-medium rounded-lg transition-all duration-200"
                style={{
                  background: mobilePanelTab === tab.id ? 'var(--glass-bg-strong)' : 'transparent',
                  color: mobilePanelTab === tab.id ? 'var(--text)' : 'var(--text-3)',
                  border: mobilePanelTab === tab.id ? '1px solid var(--glass-border-strong)' : '1px solid transparent',
                  boxShadow: mobilePanelTab === tab.id ? '0 1px 3px rgba(0,0,0,0.08), var(--glass-highlight)' : 'none',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Mobile: single active panel */}
          <div className="mt-2">
            {mobilePanelTab === 'profile' && (
              <div className="card p-4" style={{ borderRadius: 'var(--radius-lg)' }}>
                <div className="text-sm font-semibold mb-3" style={{ color: 'var(--text)' }}>
                  {selectedAsset?.Long_Name?.replace(' Limited', ' Ltd').replace(' Industries', ' Ind.') || '-'}
                </div>
                <div className="grid grid-cols-3 gap-y-3 gap-x-3 text-sm">
                  <InfoBlock label="Price" value={`₹${num(selectedAsset?.Price)}`} tooltipId="chart.price" />
                  <InfoBlock
                    label="1D"
                    value={chg1dText}
                    accent={chg1dColor}
                    tooltipId="chart.1d-change"
                  />
                  <InfoBlock label="Mkt Cap" value={selectedAsset?.Market_Cap_B ? `₹${num(selectedAsset?.Market_Cap_B)}B` : '-'} tooltipId="chart.market-cap" />
                  <InfoBlock label="Revenue" value={selectedAsset?.Total_Revenue ? `₹${num(selectedAsset?.Total_Revenue)}B` : '-'} tooltipId="chart.revenue" />
                  <InfoBlock label="Profit" value={selectedAsset?.Net_Income ? `₹${num(selectedAsset?.Net_Income)}B` : '-'} tooltipId="chart.profit" />
                  <InfoBlock label="EBITDA" value={selectedAsset?.EBITDA ? `₹${num(selectedAsset?.EBITDA)}B` : '-'} tooltipId="chart.ebitda" />
                  <InfoBlock label="52W High" value={selectedAsset?.["52W_High"] ? `₹${num(selectedAsset?.["52W_High"])}` : '-'} tooltipId="chart.52w-high" />
                  <InfoBlock label="52W Low" value={selectedAsset?.["52W_Low"] ? `₹${num(selectedAsset?.["52W_Low"])}` : '-'} tooltipId="chart.52w-low" />
                  {ath && price > 0 && (
                    <InfoBlock label="vs ATH" value={`${(((price / ath) - 1) * 100).toFixed(1)}%`} accent={(price / ath) > 0.95 ? 'var(--green)' : 'var(--amber)'} tooltipId="chart.vs-ath" />
                  )}
                </div>
              </div>
            )}
            {mobilePanelTab === 'tech' && (
              <div className="card p-4" style={{ borderRadius: 'var(--radius-lg)' }}>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <InfoBlock label="Tech Score" value={num(selectedAsset?.Tech_Score)} accent={scoreColor(selectedAsset?.Tech_Score)} tooltipId="chart.tech-score" />
                  {isLoggedIn && <InfoBlock label="Conviction" value={selectedAsset?.Conviction || '-'} tooltipId="chart.conviction" />}
                  <InfoBlock label="RSI(14)" value={num(selectedAsset?.RSI_Value)} tooltipId="chart.rsi" />
                  <InfoBlock label="ADX(14)" value={num(selectedAsset?.ADX_Value)} tooltipId="chart.adx" />
                  <InfoBlock label="MACD" value={num(selectedAsset?.MACD_Value)} tooltipId="chart.macd" />
                  <InfoBlock label="Supertrend" value={selectedAsset?.ST_Signal || '-'} tooltipId="chart.supertrend" />
                  <div className="col-span-3">
                    <div className="text-[12px] mb-0.5" style={{ color: 'var(--text-3)' }}><InfoTooltip id="footer.bull-bear">Bull / Neutral / Bear</InfoTooltip></div>
                    <span style={{color:'var(--green)'}}>{selectedAsset?.Bull_Count ?? '-'}</span>
                    <span className="mx-1" style={{color:'var(--text-3)'}}>/</span>
                    <span style={{color:'var(--text-2)'}}>{neutralCount}</span>
                    <span className="mx-1" style={{color:'var(--text-3)'}}>/</span>
                    <span style={{color:'var(--red)'}}>{selectedAsset?.Bear_Count ?? '-'}</span>
                  </div>
                </div>
              </div>
            )}
            {mobilePanelTab === 'research' && (
              <div className="card p-4" style={{ borderRadius: 'var(--radius-lg)' }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Research</span>
                  <span className="text-sm font-medium" style={{ color: Number(selectedAsset?.Research_Score) >= 7 ? 'var(--green)' : Number(selectedAsset?.Research_Score) < 4 ? 'var(--red)' : 'var(--text)' }}>
                    {num(selectedAsset?.Research_Score)}/10
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <InfoBlock label="Piotroski" value={`${selectedAsset?.Piotroski_F ?? '-'}/9`} accent={Number(selectedAsset?.Piotroski_F) >= 7 ? 'var(--green)' : Number(selectedAsset?.Piotroski_F) <= 3 ? 'var(--red)' : undefined} tooltipId="chart.piotroski" />
                  <InfoBlock label="Gross Profit" value={num(selectedAsset?.Gross_Profit_Score)} tooltipId="chart.gross-profit" />
                  <InfoBlock label="Earnings Q" value={num(selectedAsset?.Earnings_Quality)} tooltipId="chart.earnings-quality" />
                  <InfoBlock label="Z-Score" value={num(selectedAsset?.Z_Score_60)} accent={Number(selectedAsset?.Z_Score_60) > 2 ? 'var(--red)' : Number(selectedAsset?.Z_Score_60) < -2 ? 'var(--green)' : undefined} tooltipId="chart.z-score" />
                  <InfoBlock label="Value" value={num(selectedAsset?.Value_Score)} accent={Number(selectedAsset?.Value_Score) >= 7 ? 'var(--green)' : Number(selectedAsset?.Value_Score) < 4 ? 'var(--red)' : undefined} tooltipId="chart.value-score" />
                  <InfoBlock label="Investment" value={num(selectedAsset?.Investment_Score)} tooltipId="chart.investment" />
                  <InfoBlock label="SUE" value={num(selectedAsset?.SUE_Score)} tooltipId="chart.sue" />
                  <InfoBlock label="Beta" value={selectedAsset?.Beta != null ? selectedAsset.Beta.toFixed(2) : '-'} accent={selectedAsset?.Beta != null && selectedAsset.Beta < 0.8 ? 'var(--green)' : selectedAsset?.Beta != null && selectedAsset.Beta > 1.2 ? 'var(--red)' : undefined} tooltipId="chart.beta" />
                </div>
              </div>
            )}
            {mobilePanelTab === 'mom' && (
              <div className="card p-4" style={{ borderRadius: 'var(--radius-lg)' }}>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <InfoBlock label="1M" value={selectedAsset?.Momentum_1M != null ? `${(selectedAsset.Momentum_1M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_1M)} tooltipId="chart.mom-1m" />
                  <InfoBlock label="3M" value={selectedAsset?.Momentum_3M != null ? `${(selectedAsset.Momentum_3M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_3M)} tooltipId="chart.mom-3m" />
                  <InfoBlock label="6M" value={selectedAsset?.Momentum_6M != null ? `${(selectedAsset.Momentum_6M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_6M)} tooltipId="chart.mom-6m" />
                  <InfoBlock label="12M" value={selectedAsset?.Momentum_12M != null ? `${(selectedAsset.Momentum_12M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_12M)} tooltipId="chart.mom-12m" />
                  <InfoBlock label="Risk-Adj" value={num(selectedAsset?.Risk_Adj_Mom)} accent={colorCode(selectedAsset?.Risk_Adj_Mom)} tooltipId="chart.risk-adj-mom" />
                  <InfoBlock label="Alpha 60D" value={selectedAsset?.Alpha_60D != null ? `${selectedAsset.Alpha_60D.toFixed(1)}%` : '-'} accent={selectedAsset?.Alpha_60D != null && selectedAsset.Alpha_60D > 0 ? 'var(--green)' : selectedAsset?.Alpha_60D != null && selectedAsset.Alpha_60D < 0 ? 'var(--red)' : undefined} tooltipId="chart.alpha-60d" />
                </div>
              </div>
            )}
            {mobilePanelTab === 'fund' && (
              <div className="card p-4" style={{ borderRadius: 'var(--radius-lg)' }}>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <InfoBlock label="Fund Score" value={num(selectedAsset?.Fund_Score)} accent={Number(selectedAsset?.Fund_Score) >= 5 ? 'var(--green)' : undefined} tooltipId="chart.fund-score" />
                  <InfoBlock label="Forward P/E" value={num(selectedAsset?.['Forward_P/E'])} tooltipId="chart.forward-pe" />
                  <InfoBlock label="D/E" value={num(debtEquityRatio(selectedAsset?.Debt_to_Equity), 2)} tooltipId="chart.de" />
                  <InfoBlock label="ROE" value={`${num(selectedAsset?.['ROE_%'])}%`} tooltipId="chart.roe" />
                  <InfoBlock label="ROCE" value={`${num(selectedAsset?.['ROCE_%'])}%`} tooltipId="chart.roce" />
                  <InfoBlock label="Promoter" value={`${num(selectedAsset?.['Promoter_Holding_%'])}%`} tooltipId="chart.promoter" />
                </div>
              </div>
            )}
            {mobilePanelTab === 'risk' && (
              <div className="card p-4" style={{ borderRadius: 'var(--radius-lg)' }}>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <InfoBlock label="Vol (60D)" value={`${num(selectedAsset?.Vol_60D)}%`} accent={Number(selectedAsset?.Vol_60D) < 25 ? 'var(--green)' : Number(selectedAsset?.Vol_60D) > 40 ? 'var(--red)' : undefined} tooltipId="chart.vol-60d" />
                  <InfoBlock label="Sharpe" value={num(selectedAsset?.Sharpe)} accent={colorCode(selectedAsset?.Sharpe)} tooltipId="chart.sharpe" />
                  <InfoBlock label="Max DD" value={`${num(selectedAsset?.['Max_Drawdown_%'])}%`} accent="var(--red)" tooltipId="chart.max-dd" />
                  <InfoBlock label="Total Return" value={`${num(selectedAsset?.['Total_Return_%'])}%`} accent={colorCode(selectedAsset?.['Total_Return_%'])} tooltipId="chart.total-return" />
                  <InfoBlock label="Beta" value={selectedAsset?.Beta != null ? selectedAsset.Beta.toFixed(2) : '-'} accent={selectedAsset?.Beta != null && selectedAsset.Beta < 0.8 ? 'var(--green)' : selectedAsset?.Beta != null && selectedAsset.Beta > 1.2 ? 'var(--red)' : undefined} tooltipId="chart.beta" />
                  <InfoBlock label="Alpha (60D)" value={selectedAsset?.Alpha_60D != null ? `${selectedAsset.Alpha_60D.toFixed(1)}%` : '-'} accent={selectedAsset?.Alpha_60D != null && selectedAsset.Alpha_60D > 0 ? 'var(--green)' : selectedAsset?.Alpha_60D != null && selectedAsset.Alpha_60D < 0 ? 'var(--red)' : undefined} tooltipId="chart.alpha-60d" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop: all panels stacked (xl+) */}

        <GlassCard className="xl:block hidden">
          <GlassCardHeader
            icon={User}
            title="Company Profile"
            subtitle={selectedAsset?.Long_Name?.replace(' Limited', ' Ltd').replace(' Industries', ' Ind.') || '-'}
          />
          <GlassCardContent className="p-4">
            <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
              <InfoBlock label="Price" value={`₹${num(selectedAsset?.Price)}`} tooltipId="chart.price" />
              <InfoBlock
                label="1D Change"
                value={chg1dText}
                accent={chg1dColor}
                tooltipId="chart.1d-change"
              />
              <InfoBlock label="CEO" value={selectedAsset?.CEO || '-'} tooltipId="chart.ceo" />
              <InfoBlock label="Market Cap" value={selectedAsset?.Market_Cap_B ? `₹${num(selectedAsset?.Market_Cap_B)}B` : '-'} tooltipId="chart.market-cap" />
              <InfoBlock label="Revenue" value={selectedAsset?.Total_Revenue ? `₹${num(selectedAsset?.Total_Revenue)}B` : '-'} tooltipId="chart.revenue" />
              <InfoBlock label="Profit" value={selectedAsset?.Net_Income ? `₹${num(selectedAsset?.Net_Income)}B` : '-'} tooltipId="chart.profit" />
              <InfoBlock label="EBITDA" value={selectedAsset?.EBITDA ? `₹${num(selectedAsset?.EBITDA)}B` : '-'} tooltipId="chart.ebitda" />
              <InfoBlock label="Div Yield" value={divYieldText} tooltipId="chart.div-yield" />
              <InfoBlock label="52W High" value={selectedAsset?.["52W_High"] ? `₹${num(selectedAsset?.["52W_High"])}` : '-'} tooltipId="chart.52w-high" />
              <InfoBlock label="52W Low" value={selectedAsset?.["52W_Low"] ? `₹${num(selectedAsset?.["52W_Low"])}` : '-'} tooltipId="chart.52w-low" />
              {ath && price > 0 && (
                <InfoBlock label="vs ATH" value={`${(((price / ath) - 1) * 100).toFixed(1)}%`} accent={(price / ath) > 0.95 ? 'var(--green)' : 'var(--amber)'} tooltipId="chart.vs-ath" />
              )}
              <InfoBlock label="ATH" value={ath ? `₹${num(ath)}` : '-'} tooltipId="chart.ath" />
              <InfoBlock label="ATL" value={selectedAsset?.All_Time_Low ? `₹${num(selectedAsset?.All_Time_Low)}` : '-'} tooltipId="chart.atl" />
            </div>
          </GlassCardContent>
        </GlassCard>

        {/* Desktop: Technicals */}
        <GlassCard className="xl:block hidden">
          <GlassCardHeader icon={TrendUp} title="Technical Analysis" />
          <GlassCardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoBlock label="Tech Score" value={num(selectedAsset?.Tech_Score)} accent={scoreColor(selectedAsset?.Tech_Score)} tooltipId="chart.tech-score" />
              {isLoggedIn && <InfoBlock label="Conviction" value={selectedAsset?.Conviction || '-'} tooltipId="chart.conviction" />}
              <InfoBlock label="RSI(14)" value={num(selectedAsset?.RSI_Value)} tooltipId="chart.rsi" />
              <InfoBlock label="ADX(14)" value={num(selectedAsset?.ADX_Value)} tooltipId="chart.adx" />
              <InfoBlock label="MACD" value={num(selectedAsset?.MACD_Value)} tooltipId="chart.macd" />
              <InfoBlock label="Supertrend" value={selectedAsset?.ST_Signal || '-'} tooltipId="chart.supertrend" />
              <div className="col-span-2">
                <div className="text-[12px] mb-0.5" style={{ color: 'var(--text-3)' }}><InfoTooltip id="footer.bull-bear">Bull / Neutral / Bear</InfoTooltip></div>
                <span style={{color:'var(--green)'}}>{selectedAsset?.Bull_Count ?? '-'}</span>
                <span className="mx-1" style={{color:'var(--text-3)'}}>/</span>
                <span style={{color:'var(--text-2)'}}>{neutralCount}</span>
                <span className="mx-1" style={{color:'var(--text-3)'}}>/</span>
                <span style={{color:'var(--red)'}}>{selectedAsset?.Bear_Count ?? '-'}</span>
              </div>
            </div>
          </GlassCardContent>
        </GlassCard>

        {/* Desktop: Research */}
        <GlassCard className="xl:block hidden">
          <GlassCardHeader
            icon={BookOpen}
            title="Quantitative Factor Profile"
            badge={
              <span className="text-sm font-medium" style={{ color: Number(selectedAsset?.Research_Score) >= 7 ? 'var(--green)' : Number(selectedAsset?.Research_Score) < 4 ? 'var(--red)' : 'var(--text)' }}>
                {num(selectedAsset?.Research_Score)}/10
              </span>
            }
          />
          <GlassCardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoBlock label="Piotroski" value={`${selectedAsset?.Piotroski_F ?? '-'}/9`} accent={Number(selectedAsset?.Piotroski_F) >= 7 ? 'var(--green)' : Number(selectedAsset?.Piotroski_F) <= 3 ? 'var(--red)' : undefined} tooltipId="chart.piotroski" />
              <InfoBlock label="Gross Profit" value={num(selectedAsset?.Gross_Profit_Score)} tooltipId="chart.gross-profit" />
              <InfoBlock label="Earnings Quality" value={num(selectedAsset?.Earnings_Quality)} tooltipId="chart.earnings-quality" />
              <InfoBlock label="Z-Score" value={num(selectedAsset?.Z_Score_60)} accent={Number(selectedAsset?.Z_Score_60) > 2 ? 'var(--red)' : Number(selectedAsset?.Z_Score_60) < -2 ? 'var(--green)' : undefined} tooltipId="chart.z-score" />
              <InfoBlock label="Value Score" value={num(selectedAsset?.Value_Score)} accent={Number(selectedAsset?.Value_Score) >= 7 ? 'var(--green)' : Number(selectedAsset?.Value_Score) < 4 ? 'var(--red)' : undefined} tooltipId="chart.value-score" />
              <InfoBlock label="Investment" value={num(selectedAsset?.Investment_Score)} tooltipId="chart.investment" />
              <InfoBlock label="SUE" value={num(selectedAsset?.SUE_Score)} tooltipId="chart.sue" />
              <InfoBlock label="Beta" value={selectedAsset?.Beta != null ? selectedAsset.Beta.toFixed(2) : '-'} accent={selectedAsset?.Beta != null && selectedAsset.Beta < 0.8 ? 'var(--green)' : selectedAsset?.Beta != null && selectedAsset.Beta > 1.2 ? 'var(--red)' : undefined} tooltipId="chart.beta" />
            </div>
          </GlassCardContent>
        </GlassCard>

        {/* Desktop: Momentum */}
        <GlassCard className="xl:block hidden">
          <GlassCardHeader icon={ChartBar} title="Momentum Breakdown" />
          <GlassCardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoBlock label="1 Month" value={selectedAsset?.Momentum_1M != null ? `${(selectedAsset.Momentum_1M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_1M)} tooltipId="chart.mom-1m" />
              <InfoBlock label="3 Month" value={selectedAsset?.Momentum_3M != null ? `${(selectedAsset.Momentum_3M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_3M)} tooltipId="chart.mom-3m" />
              <InfoBlock label="6 Month" value={selectedAsset?.Momentum_6M != null ? `${(selectedAsset.Momentum_6M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_6M)} tooltipId="chart.mom-6m" />
              <InfoBlock label="12 Month" value={selectedAsset?.Momentum_12M != null ? `${(selectedAsset.Momentum_12M * 100).toFixed(2)}%` : '-'} accent={colorCode(selectedAsset?.Momentum_12M)} tooltipId="chart.mom-12m" />
              <div className="col-span-2 pt-2" style={{ borderTop: '1px solid var(--glass-border)' }}>
                <InfoBlock label="Risk-Adjusted" value={num(selectedAsset?.Risk_Adj_Mom)} accent={colorCode(selectedAsset?.Risk_Adj_Mom)} tooltipId="chart.risk-adj-mom" />
              </div>
            </div>
          </GlassCardContent>
        </GlassCard>

        {/* Desktop: Fundamentals */}
        <GlassCard className="xl:block hidden">
          <GlassCardHeader icon={Scales} title="Fundamentals" />
          <GlassCardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoBlock label="Fund Score" value={num(selectedAsset?.Fund_Score)} accent={Number(selectedAsset?.Fund_Score) >= 5 ? 'var(--green)' : undefined} tooltipId="chart.fund-score" />
              <InfoBlock label="Forward P/E" value={num(selectedAsset?.['Forward_P/E'])} tooltipId="chart.forward-pe" />
              <InfoBlock label="D/E" value={num(debtEquityRatio(selectedAsset?.Debt_to_Equity), 2)} tooltipId="chart.de" />
              <InfoBlock label="ROE" value={`${num(selectedAsset?.['ROE_%'])}%`} tooltipId="chart.roe" />
              <InfoBlock label="ROCE" value={`${num(selectedAsset?.['ROCE_%'])}%`} tooltipId="chart.roce" />
              <InfoBlock label="Promoter" value={`${num(selectedAsset?.['Promoter_Holding_%'])}%`} tooltipId="chart.promoter" />
            </div>
          </GlassCardContent>
        </GlassCard>

        {/* Desktop: Risk */}
        <GlassCard className="xl:block hidden">
          <GlassCardHeader icon={ShieldCheck} title="Risk Metrics" />
          <GlassCardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoBlock label="Volatility (60D)" value={`${num(selectedAsset?.Vol_60D)}%`} accent={Number(selectedAsset?.Vol_60D) < 25 ? 'var(--green)' : Number(selectedAsset?.Vol_60D) > 40 ? 'var(--red)' : undefined} tooltipId="chart.vol-60d" />
              <InfoBlock label="Sharpe" value={num(selectedAsset?.Sharpe)} accent={colorCode(selectedAsset?.Sharpe)} tooltipId="chart.sharpe" />
              <InfoBlock label="Max Drawdown" value={`${num(selectedAsset?.['Max_Drawdown_%'])}%`} accent="var(--red)" tooltipId="chart.max-dd" />
              <InfoBlock label="Total Return" value={`${num(selectedAsset?.['Total_Return_%'])}%`} accent={colorCode(selectedAsset?.['Total_Return_%'])} tooltipId="chart.total-return" />
              <InfoBlock label="Beta" value={selectedAsset?.Beta != null ? selectedAsset.Beta.toFixed(2) : '-'} accent={selectedAsset?.Beta != null && selectedAsset.Beta < 0.8 ? 'var(--green)' : selectedAsset?.Beta != null && selectedAsset.Beta > 1.2 ? 'var(--red)' : undefined} tooltipId="chart.beta" />
              <InfoBlock label="Alpha (60D)" value={selectedAsset?.Alpha_60D != null ? `${selectedAsset.Alpha_60D.toFixed(1)}%` : '-'} accent={selectedAsset?.Alpha_60D != null && selectedAsset.Alpha_60D > 0 ? 'var(--green)' : selectedAsset?.Alpha_60D != null && selectedAsset.Alpha_60D < 0 ? 'var(--red)' : undefined} tooltipId="chart.alpha-60d" />
            </div>
          </GlassCardContent>
        </GlassCard>
      </div>

      {/* Right: Charts */}
      <div className="w-full xl:flex-1 flex flex-col gap-5 min-w-0">
        {/* Period + Interval + Engine controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              options={['1w', '1mo', '3mo', '6mo', '1y', '2y', '5y'].map(p => ({
                key: p,
                label: p.replace('mo', 'M').replace('y', 'Y').replace('w', 'W'),
              }))}
              value={chartPeriod}
              onChange={setChartPeriod}
            />
            <SegmentedControl
              options={[
                { key: '1d', label: 'Daily' },
                { key: '1wk', label: 'Weekly' },
              ]}
              value={chartInterval}
              onChange={setChartInterval}
            />
          </div>

          <SegmentedControl
            options={[
              { key: 'tradingview', label: 'TradingView Engine' },
              { key: 'classic', label: 'Classic View' },
            ]}
            value={chartEngine}
            onChange={(v) => setChartEngine(v as 'tradingview' | 'classic')}
          />
        </div>

        {/* Main chart rendering */}
        {chartLoading ? (
          <div className="flex items-center justify-center h-96 card rounded-xl text-sm animate-pulse" style={{ color: 'var(--text-3)' }}>
            Loading chart data for {selectedTicker}…
          </div>
        ) : chartEngine === 'tradingview' ? (
          chartData.length > 0 ? (
            <TradingViewChart data={tvChartData} ticker={selectedTicker} isDark={isDark} height={460} />
          ) : (
            <div className="flex items-center justify-center h-96 card rounded-xl text-sm" style={{ color: 'var(--text-3)' }}>
              No chart data available for {selectedTicker}
            </div>
          )
        ) : (
          <>
            {/* Classic Recharts View */}
            <Panel title={<InfoTooltip id="chart.panel.price">{`${selectedTicker.replace('.NS', '')}: Price and moving averages (SMA 50 / 200 / Supertrend)`}</InfoTooltip>}>
              <div className="chart-main" role="img" aria-label={`${selectedTicker} price chart`}>
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData}>
                      <defs>
                        <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--brand)" stopOpacity={isDark ? 0.25 : 0.08}/>
                          <stop offset="95%" stopColor="var(--brand)" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="time" stroke="var(--border)" tick={{fill:'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)'}} tickMargin={10} minTickGap={30} />
                      <YAxis yAxisId="price" domain={['auto', 'auto']} stroke="var(--border)" tick={{fill:'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)'}} width={55} />
                      <YAxis yAxisId="volume" orientation="right" domain={[0, dataMax => dataMax * 4]} hide={true} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend verticalAlign="top" height={30} align="right" wrapperStyle={{fontFamily: 'var(--font-ui)', fontSize: '12px', color: 'var(--text-3)'}}/>
                      <Bar yAxisId="volume" name="Volume" dataKey="volume" fill="var(--border)" maxBarSize={6} />
                      <Area yAxisId="price" type="monotone" name="Close" dataKey="close" stroke="var(--text)" strokeWidth={2} fillOpacity={1} fill="url(#colorPrice)" />
                      <Line yAxisId="price" type="monotone" name="SMA 50" dataKey="sma50" stroke="var(--chart-blue)" strokeWidth={1} dot={false} />
                      <Line yAxisId="price" type="monotone" name="SMA 200" dataKey="sma200" stroke="var(--chart-orange)" strokeWidth={1} dot={false} strokeDasharray="5 5" />
                      <Line yAxisId="price" type="monotone" name="Supertrend" dataKey="supertrend" stroke="var(--chart-teal)" strokeWidth={1.5} dot={false} strokeDasharray="2 2" />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-sm" style={{ color: 'var(--text-3)' }}>No chart data for {selectedTicker}</div>
                )}
              </div>
            </Panel>

            {/* RSI with reference lines */}
            <Panel title={<InfoTooltip id="chart.panel.rsi">RSI (14): 30 oversold / 70 overbought</InfoTooltip>}>
              <div className="chart-sub" role="img" aria-label={`${selectedTicker} RSI chart`}>
                {chartData.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData}>
                      <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="time" hide={true} />
                      <YAxis domain={[0, 100]} ticks={[30, 50, 70]} stroke="var(--border)" tick={{fill:'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)'}} width={50} />
                      <Tooltip content={<ChartTooltip />} />
                      <ReferenceLine y={70} stroke="var(--red)" strokeDasharray="3 3" strokeOpacity={0.5}
                        label={{ value: '70', fontSize: 12, fill: 'var(--red)', position: 'right' }}/>
                      <ReferenceLine y={30} stroke="var(--green)" strokeDasharray="3 3" strokeOpacity={0.5}
                        label={{ value: '30', fontSize: 12, fill: 'var(--green)', position: 'right' }}/>
                      <ReferenceLine y={50} stroke="var(--border-2)" strokeDasharray="2 4" strokeOpacity={0.4}/>
                      <Line type="monotone" dataKey="rsi" name="RSI" stroke="var(--chart-purple)" strokeWidth={1.5} dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Panel>

            {/* MACD with zero line */}
            <Panel title={<InfoTooltip id="chart.panel.macd">MACD (12, 26, 9): Histogram and signal</InfoTooltip>}>
              <div className="chart-sub" role="img" aria-label={`${selectedTicker} MACD chart`}>
                {chartData.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData}>
                      <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="time" hide={true} />
                      <YAxis stroke="var(--border)" tick={{fill:'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)'}} width={50} />
                      <Tooltip content={<ChartTooltip />} />
                      <ReferenceLine y={0} stroke="var(--text-3)" strokeOpacity={0.4} strokeWidth={1}/>
                      <Bar dataKey="macd_hist" name="Histogram" maxBarSize={4}>
                        {chartData.map((entry, index) => (
                          <Cell
                            key={`macd-${index}`}
                            fill={Number(entry.macd_hist ?? 0) >= 0
                              ? 'var(--green)'
                              : 'var(--red)'
                            }
                            fillOpacity={0.6}
                          />
                        ))}
                      </Bar>
                      <Line type="monotone" dataKey="macd" name="MACD" stroke="var(--blue)" strokeWidth={1.5} dot={false} />
                      <Line type="monotone" dataKey="macd_signal" name="Signal" stroke="var(--chart-orange)" strokeWidth={1} dot={false} strokeDasharray="3 3" />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Panel>
          </>
        )}

        {/* Score History */}
        {tickerScores.length > 1 && (
          <Panel title={<InfoTooltip id="chart.panel.score-history">{`Composite Score History - ${tickerScores.length} scans`}</InfoTooltip>}>
            <div className="chart-score">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={tickerScores}>
                  <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="date" stroke="var(--border)" tick={{fill:'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)'}} tickMargin={8} minTickGap={20} />
                  <YAxis domain={[0, 10]} stroke="var(--border)" tick={{fill:'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-ui)'}} width={35} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend verticalAlign="top" height={24} align="right" wrapperStyle={{fontFamily: 'var(--font-ui)', fontSize: '12px', color: 'var(--text-3)'}}/>
                  <Line type="monotone" name="Composite" dataKey="composite" stroke="var(--brand)" strokeWidth={2} dot={{r: 2, fill: 'var(--brand)'}} />
                  <Line type="monotone" name="Tech" dataKey="tech" stroke="var(--blue)" strokeWidth={1} dot={false} strokeDasharray="4 2" />
                  <Line type="monotone" name="Fund" dataKey="fund" stroke="var(--green)" strokeWidth={1} dot={false} strokeDasharray="4 2" />
                  <Line type="monotone" name="Research" dataKey="research" stroke="var(--amber)" strokeWidth={1} dot={false} strokeDasharray="4 2" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        )}

        {/* Why This Rating + Five-Pillar Breakdown */}
        {selectedAsset && isLoggedIn && (
        <GlassCard>
          <GlassCardHeader
            icon={Lightning}
            title="Why this rating"
            subtitle={ratingExplanation ? ratingExplanation.headline : `${HORIZON_LABEL[horizon]} ranking model`}
            badge={
              <span className={`badge ${getBadgeClass(horizonConviction(selectedAsset, horizon))}`}>
                {horizonConviction(selectedAsset, horizon)}
              </span>
            }
            action={setHorizon ? (
              <SegmentedControl
                label="Rating horizon"
                options={[
                  { key: 'short', label: 'Short' },
                  { key: 'balanced', label: 'Balanced' },
                  { key: 'long', label: 'Long' },
                ]}
                value={horizon}
                onChange={v => setHorizon(v as Horizon)}
              />
            ) : undefined}
          />
          <GlassCardContent className="p-5 space-y-4">
            {ratingExplanation && ratingExplanation.points.length > 0 && (
              <ul className="space-y-1.5 text-[13px] list-disc pl-5" style={{ color: 'var(--text-2)' }}>
                {ratingExplanation.points.map(point => <li key={point}>{point}</li>)}
              </ul>
            )}

            {selectedAsset.Ranking_Factors && (
              <div className="space-y-2.5 pt-2" style={{ borderTop: ratingExplanation?.points.length ? '1px solid var(--border)' : undefined }}>
                <div className="flex items-center justify-between text-[12px]" style={{ color: 'var(--text-3)' }}>
                  <span className="font-semibold" style={{ color: 'var(--text-2)' }}>{HORIZON_LABEL[horizon]} score pillars</span>
                  <span className="font-mono">
                    {horizonScoreNullable(selectedAsset, horizon)?.toFixed(1) ?? 'N/A'}/10
                    {selectedAsset.Ranking_Coverage?.[horizon] != null ? `  ${Math.round(selectedAsset.Ranking_Coverage[horizon] * 100)}% coverage` : ''}
                  </span>
                </div>
                {HORIZON_WEIGHTS[horizon].map(({ label, weight }) => {
                  const key = label.toLowerCase()
                  const val = selectedAsset.Ranking_Factors?.[key]
                  return typeof val === 'number' && Number.isFinite(val)
                    ? <div key={key}>{scoreBar(`${label} (${weight}%)`, val, 0, 10)}</div>
                    : null
                })}
              </div>
            )}

            <div className="pt-3 space-y-2" style={{ borderTop: '1px solid var(--border)' }}>
              <span className="block typo-caption font-semibold" style={{ color: 'var(--text-2)' }}>Additional diagnostics</span>
              {scoreBar('Piotroski', selectedAsset.Piotroski_F ?? 0, 0, 9, undefined, 'chart.score.piotroski')}
              {scoreBar('Gross Profit', selectedAsset.Gross_Profit_Score ?? 0, 0, 10, undefined, 'chart.score.gross-profit')}
              {scoreBar('Earnings Q', selectedAsset.Earnings_Quality ?? 0, 0, 10, undefined, 'chart.score.earnings-quality')}
              {scoreBar('Value (diag)', selectedAsset.Value_Score ?? 0, 0, 10, undefined, 'chart.score.value')}
              {scoreBar('Investment', selectedAsset.Investment_Score ?? 0, 0, 10, undefined, 'chart.score.investment')}
              {scoreBar('SUE', selectedAsset.SUE_Score ?? 0, 0, 10, undefined, 'chart.score.sue')}
              {scoreBar('Volatility', selectedAsset.Vol_60D ?? 0, 0, 60, undefined, 'chart.score.volatility')}
            </div>
          </GlassCardContent>
        </GlassCard>
        )}

        {/* Peer Comparison */}
  <div className="overflow-hidden card" style={{ borderRadius: 'var(--radius-xl)' }}>
          <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Sector Peer Comparison</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>Comparing {selectedAsset?.Sector} by market cap</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <th className="py-3 px-4 text-xs font-medium" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.ticker">Ticker</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden sm:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.mkt-cap">Mkt Cap</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.score">Score</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden md:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.tech">Tech</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden lg:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.fund">Fund</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden lg:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.research">Research</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden xl:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.pe">P/E</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden xl:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.fscore">F-Score</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden xl:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.value">Value</InfoTooltip></th>
                  <th className="py-3 px-4 text-xs font-medium text-right hidden xl:table-cell" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.beta">Beta</InfoTooltip></th>
                  {isLoggedIn && <th className="py-3 px-4 text-xs font-medium text-right" style={{ color: 'var(--text-2)' }}><InfoTooltip id="chart.peer.conv">Conv</InfoTooltip></th>}
                </tr>
              </thead>
              <tbody>
                {peerGroup.length > 0 ? peerGroup.map((row, i) => (
                  <tr
                    key={i}
                    onClick={() => setSelectedTicker(row.Ticker)}
                    className="transition-colors"
                    style={{
                      borderBottom: '1px solid var(--glass-border)',
                      background: row.Ticker === selectedTicker ? 'var(--brand-soft)' : 'transparent',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={e => { if (row.Ticker !== selectedTicker) e.currentTarget.style.background = 'var(--glass-bg-subtle)' }}
                    onMouseLeave={e => { if (row.Ticker !== selectedTicker) e.currentTarget.style.background = 'transparent' }}
                  >
                    <td className="py-3 px-4 text-sm font-medium">
                      <button type="button" className="ticker-link font-semibold" onClick={e => { e.stopPropagation(); setSelectedTicker(row.Ticker) }}>
                        {row.Ticker.replace('.NS', '')}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right text-sm hidden sm:table-cell" style={{ color: 'var(--text-2)' }}>{num(row.Market_Cap_B)}B</td>
                    <td className={`py-3 px-4 text-right text-sm font-medium ${scoreColor(horizonScoreNullable(row, horizon))}`}>{num(horizonScoreNullable(row, horizon))}</td>
                    <td className={`py-3 px-4 text-right text-sm font-medium hidden md:table-cell ${scoreColor(row.Tech_Score)}`}>{num(row.Tech_Score)}</td>
                    <td className={`py-3 px-4 text-right text-sm font-medium hidden lg:table-cell`}>{num(row.Fund_Score)}</td>
                    <td className={`py-3 px-4 text-right text-sm font-medium hidden lg:table-cell`}>{num(row.Research_Score)}</td>
                    <td className="py-3 px-4 text-right text-sm hidden xl:table-cell" style={{ color: 'var(--text-2)' }}>{num(row['P/E'])}</td>
                    <td className={`py-3 px-4 text-right text-sm font-medium hidden xl:table-cell`}>{row.Piotroski_F ?? '-'}</td>
                    <td className={`py-3 px-4 text-right text-sm font-medium hidden xl:table-cell ${Number(row.Value_Score) >= 7 ? 'text-[var(--green)]' : Number(row.Value_Score) < 4 ? 'text-[var(--red)]' : ''}`}>{num(row.Value_Score)}</td>
                    <td className={`py-3 px-4 text-right text-sm font-medium hidden xl:table-cell ${row.Beta != null && row.Beta < 0.8 ? 'text-[var(--green)]' : row.Beta != null && row.Beta > 1.2 ? 'text-[var(--red)]' : ''}`}>{row.Beta != null ? row.Beta.toFixed(2) : '-'}</td>
                    {isLoggedIn && <td className="py-3 px-4 text-right text-sm font-medium"><span className={`badge ${getBadgeClass(horizonConviction(row, horizon))}`}>{horizonConviction(row, horizon)}</span></td>}
                  </tr>
                )) : (
                  <tr><td colSpan={isLoggedIn ? 11 : 10} className="py-4 text-center text-sm" style={{ color: 'var(--text-3)' }}>No peers in {selectedAsset?.Sector}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
    </div>

    {/* Investment Thesis & Position Sizer Modals */}
    <InvestmentThesisModal
      asset={selectedAsset}
      isOpen={isThesisOpen}
      onClose={() => setIsThesisOpen(false)}
      peerGroup={peerGroup}
    />

    <PositionSizerModal
      asset={selectedAsset}
      isOpen={isSizerOpen}
      onClose={() => setIsSizerOpen(false)}
    />

    <FactorRadarModal
      asset={selectedAsset}
      isOpen={isRadarOpen}
      onClose={() => setIsRadarOpen(false)}
      peerGroup={peerGroup}
    />

    <EquityFactsheetModal
      asset={selectedAsset}
      isOpen={isFactsheetOpen}
      onClose={() => setIsFactsheetOpen(false)}
      peerGroup={peerGroup}
    />
    </>
  )
}

export default memo(ChartingTabInner)
