import { memo, useMemo, useState } from 'react'
import { horizonScore, horizonConviction, HORIZON_LABEL, type Horizon } from '../../utils/ranking'
import { debtEquityRatio, getBadgeClass } from '../../utils/formatters'
import { explainRating } from '../../utils/explain'
import type { DashboardData } from '../../types'
import { HoldingsCard } from './HoldingsCard'
import { scoreBar } from '../common/sharedHelpers'
import { SegmentedControl, GlassCard, GlassCardHeader, GlassCardContent } from '../common/shared'

const SIGNAL_TOTAL = 9

function ConvictionDots({ conviction }: { conviction: string }) {
  const levels: Record<string, number> = { 'Strong Buy': 5, 'Buy': 4, 'Hold': 3, 'Caution': 2, 'Avoid': 1 }
  const level = levels[conviction] ?? 3
  const colorClass = level <= 2 ? 'avoid' : level === 3 ? 'caution' : ''
  return (
    <div className="conviction-dots">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={`dot ${i <= level ? `filled ${colorClass}` : ''}`} />
      ))}
      <span style={{ fontSize: 12, color: 'var(--text-3)', marginLeft: 3 }}>{conviction}</span>
    </div>
  )
}

interface Props {
  topPicks: DashboardData[]
  rankedPicks?: DashboardData[]
  allStocks: DashboardData[]
  basket?: string[]
  horizon: Horizon
  setHorizon: (h: Horizon) => void
  onSelect: (t: string) => void
}

function Metric({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[12px] tracking-normal" style={{ color: 'var(--text-3)' }}>{label}</span>
      <span className="typo-num" style={{ color: color || 'var(--text)' }}>{value}</span>
    </div>
  )
}

function SignalBadge({ label, bullish }: { label: string; bullish: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[12px] font-medium rounded-full"
      style={{
        background: bullish ? 'var(--green-bg)' : 'var(--red-bg)',
        color: bullish ? 'var(--green)' : 'var(--red)',
        border: '1px solid var(--border)',
      }}
    >
      {bullish ? '↑' : '↓'} {label}
    </span>
  )
}

function ScoreRadar({ s }: { s: DashboardData }) {
  const axes = Object.entries(s.Ranking_Factors ?? {})
    .filter(([, value]) => typeof value === 'number' && Number.isFinite(value))
    .map(([label, value]) => ({
      label: label.charAt(0).toUpperCase() + label.slice(1),
      value,
      raw: value.toFixed(1),
    }))
  if (!axes.length) return null

  const cx = 100, cy = 100, r = 64, n = axes.length
  const toXY = (i: number, val: number) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2
    const dist = (Math.max(0, Math.min(10, val)) / 10) * r
    return { x: cx + dist * Math.cos(angle), y: cy + dist * Math.sin(angle) }
  }

  const gridLevels = [2, 4, 6, 8, 10]
  const dataPoints = axes.map((a, i) => toXY(i, a.value))
  const dataPath = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ') + 'Z'

  return (
    <div style={{ width: '100%', height: 200 }}>
      <svg viewBox="0 0 200 200" width="100%" height="100%" role="img" aria-label={`Factor profile for ${s.Ticker.replace('.NS', '')}`}>
        {gridLevels.map(level => {
          const pts = Array.from({ length: n }, (_, i) => toXY(i, level))
          const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ') + 'Z'
          return <path key={level} d={d} fill="none" stroke="var(--border)" strokeWidth={0.6} />
        })}
        {axes.map((_, i) => {
          const end = toXY(i, 10)
          return <line key={i} x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="var(--border)" strokeWidth={0.6} />
        })}
        <path d={dataPath} fill="var(--brand)" fillOpacity={0.16} stroke="var(--brand)" strokeWidth={1.6} />
        {dataPoints.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={2.8} fill="var(--brand)" />
        ))}
        {axes.map((a, i) => {
          const lbl = toXY(i, 12.6)
          return (
            <text key={i} x={lbl.x} y={lbl.y} textAnchor="middle" dominantBaseline="middle"
              fontSize={9.5} fill="var(--text-3)" fontWeight={500} fontFamily="var(--font-ui)">
              {a.label} {a.raw}
            </text>
          )
        })}
      </svg>
    </div>
  )
}

function SignalsTabInner({ topPicks, rankedPicks, allStocks, basket, horizon, setHorizon, onSelect }: Props) {
  const [showAllQueue, setShowAllQueue] = useState(false)
  const queue = rankedPicks ?? topPicks
  const strongBuyCount = useMemo(
    () => queue.filter(row => horizonConviction(row, horizon) === 'Strong Buy').length,
    [queue, horizon],
  )
  const avgScore = useMemo(() => {
    if (!topPicks.length) return 0
    return topPicks.reduce((sum, row) => sum + horizonScore(row, horizon), 0) / topPicks.length
  }, [topPicks, horizon])
  const avgMomentum = useMemo(() => {
    const vals = topPicks
      .map(p => p.Momentum_12M)
      .filter((v): v is number => v != null && Number.isFinite(v))
      .map(v => v * 100)
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
  }, [topPicks])
  const avgVol = useMemo(() => {
    const vals = topPicks
      .map(p => p.Vol_60D)
      .filter((v): v is number => v != null && Number.isFinite(v))
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
  }, [topPicks])
  const sectorSpread = useMemo(() => new Set(queue.map(s => s.Sector || 'Unknown')).size, [queue])

  return (
    <div className="space-y-5">
      {/* Controls + Summary row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SegmentedControl
          label="Investment horizon"
          options={[
            { key: 'short', label: 'Short-term' },
            { key: 'balanced', label: 'Balanced' },
            { key: 'long', label: 'Long-term' },
          ]}
          value={horizon}
          onChange={h => setHorizon(h as Horizon)}
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px]" style={{ color: 'var(--text-3)' }}>
          <span>Top 3 avg <span className="font-mono font-semibold" style={{ color: avgScore >= 7 ? 'var(--green)' : 'var(--text)' }}>{avgScore.toFixed(1)}</span></span>
          <span>Buy or Strong Buy <span className="font-mono font-semibold" style={{ color: 'var(--green)' }}>{queue.length}</span></span>
          <span>Strong Buy <span className="font-mono font-semibold" style={{ color: 'var(--green)' }}>{strongBuyCount}</span></span>
          <span>Sectors <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{sectorSpread}</span></span>
          {avgMomentum != null && (
            <span className="hidden sm:inline">Avg 12M mom <span className="font-mono font-semibold" style={{ color: avgMomentum >= 0 ? 'var(--green)' : 'var(--red)' }}>{avgMomentum >= 0 ? '+' : '−'}{Math.abs(avgMomentum).toFixed(1)}%</span></span>
          )}
          {avgVol != null && (
            <span className="hidden sm:inline">Avg vol <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{avgVol.toFixed(1)}%</span></span>
          )}
        </div>
      </div>

      {!topPicks.length && (
        <div className="card p-6 text-[14px]" style={{ color: 'var(--text-2)' }}>
          No stocks currently meet the data coverage and recommendation requirements for this horizon.
        </div>
      )}

      {/* Top 3 cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {topPicks.map((s, i) => {
          const change = s['1d_Chg_%'] != null && Number.isFinite(Number(s['1d_Chg_%'])) ? Number(s['1d_Chg_%']) : null
          const price = Number(s.Price) || 0
          const composite = horizonScore(s, horizon)
          const rsi = s.RSI_Value != null && Number.isFinite(Number(s.RSI_Value)) ? Number(s.RSI_Value) : null
          const pe = s['P/E'] != null && Number.isFinite(Number(s['P/E'])) ? Number(s['P/E']) : null
          const mcap = s.Market_Cap_B != null && Number.isFinite(Number(s.Market_Cap_B)) ? Number(s.Market_Cap_B) : null
          const roe = s['ROE_%'] != null && Number.isFinite(Number(s['ROE_%'])) ? Number(s['ROE_%']) : null
          const high52 = s['52W_High'] != null && Number.isFinite(Number(s['52W_High'])) && Number(s['52W_High']) > 0 ? Number(s['52W_High']) : null
          const stSignal = s.ST_Signal || ''
          const macdVal = s.MACD_Value != null && Number.isFinite(Number(s.MACD_Value)) ? Number(s.MACD_Value) : null
          const momentum = s.Momentum_12M != null && Number.isFinite(Number(s.Momentum_12M)) ? Number(s.Momentum_12M) : null
          const debtEq = debtEquityRatio(s.Debt_to_Equity)
          const sharpe = s.Sharpe != null && Number.isFinite(Number(s.Sharpe)) ? Number(s.Sharpe) : null
          const bullCount = s.Bull_Count ?? null
          const bearCount = s.Bear_Count ?? null
          const neutralCount = bullCount != null && bearCount != null ? Math.max(0, SIGNAL_TOTAL - bullCount - bearCount) : null
          const priceVsHigh = high52 ? Math.max(0, Math.min(100, (price / high52) * 100)) : null
          const why = explainRating(s, horizon)

          return (
            <GlassCard key={s.Ticker} hover onClick={() => onSelect(s.Ticker)} className="cursor-pointer">
              <GlassCardHeader
                title={s.Ticker.replace('.NS', '')}
                subtitle={`Rank ${i + 1}, ${s.Sector || 'Equities'}`}
                badge={<ConvictionDots conviction={horizonConviction(s, horizon)} />}
              />
              <GlassCardContent className="p-4">
                <div className="flex items-baseline justify-between mb-3 gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono" style={{ fontSize: 22, lineHeight: 1, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text)' }}>
                      ₹{price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    {change != null && (
                      <span className="font-mono" style={{ fontSize: 13, fontWeight: 600, color: change >= 0 ? 'var(--green)' : 'var(--red)' }}>
                        {change >= 0 ? '▲' : '▼'} {change >= 0 ? '+' : '−'}{Math.abs(change).toFixed(2)}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1.5 shrink-0">
                    <span className="font-mono" style={{
                      fontSize: 20, lineHeight: 1, fontWeight: 700, letterSpacing: '-0.02em',
                      color: composite >= 7 ? 'var(--green)' : composite >= 4 ? 'var(--brand)' : 'var(--red)',
                    }}>
                      {composite.toFixed(1)}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{HORIZON_LABEL[horizon]}</span>
                  </div>
                </div>

                {why && (
                  <p className="text-[12px] mb-3 rounded-[var(--radius)] p-2.5 leading-relaxed" style={{ background: 'var(--surface-2)', color: 'var(--text-2)' }}>
                    {why.headline}
                    {why.points[0] ? ` ${why.points[0]}` : ''}
                  </p>
                )}

                <div className="mb-3 space-y-1.5">
                  {Object.entries(s.Ranking_Factors ?? {}).map(([name, value]) => (
                    <div key={name}>{scoreBar(name.charAt(0).toUpperCase() + name.slice(1), value, 0, 10)}</div>
                  ))}
                  <p className="text-[12px]" style={{ color: 'var(--text-3)' }}>
                    Data coverage {Math.round((s.Ranking_Coverage?.[horizon] ?? 0) * 100)}%
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-x-2 gap-y-1.5 mb-3">
                  <Metric label="P/E" value={pe !== null ? (pe < 0 ? 'Loss' : pe.toFixed(1)) : '-'} />
                  <Metric label="Mkt Cap" value={mcap !== null ? `₹${mcap.toLocaleString('en-IN')}B` : '-'} />
                  <Metric label="ROE" value={roe !== null ? `${roe.toFixed(1)}%` : '-'} />
                  <Metric label="ROCE" value={s['ROCE_%'] != null ? `${Number(s['ROCE_%']).toFixed(1)}%` : '-'} />
                  <Metric label="Div Yld" value={s['Div_Yield_%'] != null ? `${Number(s['Div_Yield_%']).toFixed(2)}%` : '-'} />
                  <Metric
                    label="Promoter"
                    value={s['Promoter_Holding_%'] != null ? `${Number(s['Promoter_Holding_%']).toFixed(1)}%` : '-'}
                    color={s['Promoter_Pledging_%'] != null && Number(s['Promoter_Pledging_%']) > 20 ? 'var(--red)' : 'var(--text)'}
                  />
                  <Metric label="D/E" value={debtEq !== null ? debtEq.toFixed(2) : '-'} />
                  <Metric
                    label="Sharpe"
                    value={sharpe !== null ? sharpe.toFixed(2) : '-'}
                    color={sharpe !== null ? (sharpe > 1 ? 'var(--green)' : sharpe < 0 ? 'var(--red)' : 'var(--text)') : 'var(--text)'}
                  />
                  <Metric
                    label="Beta"
                    value={s.Beta != null ? Number(s.Beta).toFixed(2) : '-'}
                    color={s.Beta != null ? (Number(s.Beta) < 0.8 ? 'var(--green)' : Number(s.Beta) > 1.2 ? 'var(--red)' : 'var(--text)') : 'var(--text)'}
                  />
                </div>

                <div className="flex items-center gap-3 mb-2.5 text-[12px]">
                  {bullCount !== null && (
                    <div className="flex items-center gap-1 shrink-0" style={{ minWidth: 90 }}>
                      <span style={{ color: 'var(--text-3)' }}>Bull</span>
                      <span className="font-mono font-medium" style={{ color: 'var(--green)' }}>{bullCount}</span>
                      <span style={{ color: 'var(--text-3)' }}>/</span>
                      <span className="font-mono font-medium" style={{ color: 'var(--text-2)' }}>{neutralCount ?? '-'}</span>
                      <span style={{ color: 'var(--text-3)' }}>/</span>
                      <span className="font-mono font-medium" style={{ color: 'var(--red)' }}>{bearCount ?? '-'}</span>
                    </div>
                  )}
                  {priceVsHigh !== null && (
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between mb-0.5" style={{ color: 'var(--text-3)' }}>
                        <span>52W high</span>
                        <span className="font-mono" style={{ color: priceVsHigh > 90 ? 'var(--green)' : 'var(--text)' }}>{priceVsHigh.toFixed(0)}%</span>
                      </div>
                      <div className="relative h-1.5 rounded-full" style={{ background: 'var(--border)' }}>
                        <div className="absolute h-1.5 rounded-full" style={{ left: 0, width: `${priceVsHigh}%`, background: priceVsHigh > 90 ? 'var(--green)' : priceVsHigh > 50 ? 'var(--brand)' : 'var(--amber)' }} />
                        <div className="absolute rounded-full border-[1.5px] border-[var(--surface)] shadow-sm" style={{ left: `${priceVsHigh}%`, top: '50%', width: 10, height: 10, transform: 'translate(-50%,-50%)', background: 'var(--text)' }} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {rsi !== null && rsi > 0 && <SignalBadge label={`RSI(14) ${rsi.toFixed(0)}`} bullish={rsi < 70} />}
                  {stSignal && <SignalBadge label={stSignal} bullish={stSignal === 'Bullish' || stSignal === 'Buy' || stSignal === 'Long'} />}
                  {macdVal !== null && macdVal > 0 && <SignalBadge label="MACD +" bullish={true} />}
                  {macdVal !== null && macdVal < 0 && <SignalBadge label="MACD −" bullish={false} />}
                  {momentum !== null && momentum > 0.1 && <SignalBadge label="Mom +" bullish={true} />}
                  {momentum !== null && momentum < -0.1 && <SignalBadge label="Mom −" bullish={false} />}
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                  <ScoreRadar s={s} />
                </div>
              </GlassCardContent>
            </GlassCard>
          )
        })}
      </div>

      {/* Full ranked Buy / Strong Buy table */}
      {queue.length > 3 && (
        <GlassCard>
          <GlassCardHeader
            title={`All ${HORIZON_LABEL[horizon]} Buy and Strong Buy signals`}
            subtitle={`${queue.length} eligible stocks across ${sectorSpread} sectors`}
            action={
              <button
                type="button"
                className="btn-secondary"
                aria-expanded={showAllQueue}
                onClick={() => setShowAllQueue(v => !v)}
              >
                {showAllQueue ? 'Hide list' : `Show all ${queue.length}`}
              </button>
            }
          />
          {showAllQueue && (
            <GlassCardContent className="p-5 overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th className="pb-2 text-left">Rank</th>
                    <th className="pb-2 px-2 text-left">Stock</th>
                    <th className="pb-2 px-2 text-left hidden sm:table-cell">Sector</th>
                    <th className="pb-2 px-2 text-right">Price</th>
                    <th className="pb-2 px-2 text-right">1D</th>
                    <th className="pb-2 px-2 text-right">Score</th>
                    <th className="pb-2 px-2 text-right hidden md:table-cell">Coverage</th>
                    <th className="pb-2 pl-2 text-right">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.map((row, idx) => {
                    const chg = row['1d_Chg_%'] != null && Number.isFinite(Number(row['1d_Chg_%'])) ? Number(row['1d_Chg_%']) : null
                    const score = horizonScore(row, horizon)
                    const cov = row.Ranking_Coverage?.[horizon]
                    return (
                      <tr key={row.Ticker} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="py-2 font-mono" style={{ color: 'var(--text-3)' }}>{idx + 1}</td>
                        <td className="py-2 px-2">
                          <button type="button" className="ticker-link font-semibold" onClick={() => onSelect(row.Ticker)}>
                            {row.Ticker.replace('.NS', '')}
                          </button>
                        </td>
                        <td className="py-2 px-2 hidden sm:table-cell" style={{ color: 'var(--text-2)' }}>{row.Sector || 'Unknown'}</td>
                        <td className="py-2 px-2 text-right font-mono">₹{Number(row.Price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="py-2 px-2 text-right font-mono" style={{ color: chg == null ? 'var(--text-3)' : chg >= 0 ? 'var(--green)' : 'var(--red)' }}>
                          {chg == null ? '-' : `${chg >= 0 ? '+' : '−'}${Math.abs(chg).toFixed(2)}%`}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-semibold" style={{ color: score >= 7 ? 'var(--green)' : 'var(--brand)' }}>{score.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right font-mono hidden md:table-cell" style={{ color: 'var(--text-2)' }}>{cov != null ? `${Math.round(cov * 100)}%` : 'N/A'}</td>
                        <td className="py-2 pl-2 text-right">
                          <span className={`badge ${getBadgeClass(horizonConviction(row, horizon))}`}>{horizonConviction(row, horizon)}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </GlassCardContent>
          )}
        </GlassCard>
      )}

      <HoldingsCard data={allStocks} basket={basket} onSelect={onSelect} />
    </div>
  )
}

export default memo(SignalsTabInner)
