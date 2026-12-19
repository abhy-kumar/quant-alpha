import { memo, useMemo, useState } from 'react'
import type { DashboardData } from '../../types'
import { SegmentedControl, GlassCard, GlassCardHeader, GlassCardContent } from '../common/shared'
import { horizonScoreNullable, type Horizon } from '../../utils/ranking'
import { GridFour } from '@phosphor-icons/react'

interface Props {
  sectorMap: Record<string, DashboardData[]>
  onSelect: (ticker: string) => void
  isDark: boolean
  isLoggedIn?: boolean
  horizon?: Horizon
  setHorizon?: (h: Horizon) => void
}

type Metric = 'score' | 'change'

function dayChange(stock: DashboardData): number | null {
  const raw = stock['1d_Chg_%']
  if (raw == null) return null
  const val = Number(raw)
  return Number.isFinite(val) ? val : null
}

function tileStyle(value: number | null, metric: Metric) {
  if (value === null) {
    return {
      backgroundColor: 'var(--surface-2)',
      border: '1px solid var(--border)',
      color: 'var(--text)',
    }
  }
  if (metric === 'change') {
    const token = value > 0 ? '--green' : value < 0 ? '--red' : '--text-3'
    const strength = value === 0 ? 0 : Math.min(22, Math.max(6, Math.round(Math.abs(value) * 4)))
    return {
      backgroundColor: strength ? `color-mix(in srgb, var(${token}) ${strength}%, var(--surface))` : 'var(--surface-2)',
      border: '1px solid var(--border)',
      color: 'var(--text)',
    }
  }
  const token = value >= 7 ? '--green' : value >= 4 ? '--blue' : '--red'
  return {
    backgroundColor: `color-mix(in srgb, var(${token}) 10%, var(--surface))`,
    border: '1px solid var(--border)',
    color: 'var(--text)',
  }
}

function HeatmapTab({ sectorMap, onSelect, isLoggedIn = false, horizon = 'balanced', setHorizon }: Props) {
  const [sortMode, setSortMode] = useState('value')
  const [requestedMetric, setMetric] = useState<Metric>('score')

  const hasScores = useMemo(
    () => Object.values(sectorMap).some(stocks => stocks.some(s => horizonScoreNullable(s, horizon) !== null)),
    [sectorMap, horizon],
  )
  const metric: Metric = requestedMetric === 'score' && !hasScores && !isLoggedIn ? 'change' : requestedMetric

  const readValue = (stock: DashboardData) => metric === 'change' ? dayChange(stock) : horizonScoreNullable(stock, horizon)

  const sectorStats = useMemo(() => {
    return Object.fromEntries(Object.entries(sectorMap).map(([sector, stocks]) => {
      const vals = stocks.map(s => (metric === 'change' ? dayChange(s) : horizonScoreNullable(s, horizon))).filter((v): v is number => v !== null)
      const avg = vals.length ? vals.reduce((sum, v) => sum + v, 0) / vals.length : null
      const gainers = stocks.filter(s => (dayChange(s) ?? 0) > 0).length
      const decliners = stocks.filter(s => (dayChange(s) ?? 0) < 0).length
      return [sector, { avg, gainers, decliners, count: stocks.length }]
    }))
  }, [sectorMap, metric, horizon])

  const sectors = Object.keys(sectorMap).sort((a, b) =>
    sortMode === 'value'
      ? (sectorStats[b]?.avg ?? -Infinity) - (sectorStats[a]?.avg ?? -Infinity) || a.localeCompare(b)
      : a.localeCompare(b),
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3 text-xs text-[var(--text-3)]">
        <div className="flex flex-wrap items-center gap-3" aria-label="Heatmap metric and legend">
          <SegmentedControl
            label="Heatmap metric"
            options={[
              { key: 'score', label: 'Score' },
              { key: 'change', label: '1D change' },
            ]}
            value={metric}
            onChange={v => setMetric(v as Metric)}
          />
          {metric === 'score' && hasScores && setHorizon && (
            <SegmentedControl
              label="Score horizon"
              options={[
                { key: 'short', label: 'Short' },
                { key: 'balanced', label: 'Balanced' },
                { key: 'long', label: 'Long' },
              ]}
              value={horizon}
              onChange={v => setHorizon(v as Horizon)}
            />
          )}
          <div className="flex flex-wrap items-center gap-3">
            {metric === 'change' ? (
              <>
                {[[-3, 'Down'], [0, 'Flat'], [3, 'Up']].map(([value, label]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="w-3 h-3 rounded-sm" style={tileStyle(Number(value), 'change')} />
                    {label}
                  </span>
                ))}
              </>
            ) : hasScores ? (
              <>
                {[[3, 'Low: below 4'], [5, 'Mid: 4 to 7'], [8, 'High: 7+']].map(([value, label]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="w-3 h-3 rounded-sm" style={tileStyle(Number(value), 'score')} />
                    {label}
                  </span>
                ))}
              </>
            ) : (
              <span>Sign in to view research scores. Unavailable scores are marked N/A.</span>
            )}
          </div>
        </div>
        <SegmentedControl
          label="Sort sectors"
          options={[
            { key: 'value', label: metric === 'change' ? 'By 1D avg' : 'By score' },
            { key: 'alpha', label: 'A to Z' },
          ]}
          value={sortMode}
          onChange={setSortMode}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {sectors.map(sector => {
          const stats = sectorStats[sector]
          const stocks = [...sectorMap[sector]].sort((a, b) => {
            const av = readValue(a)
            const bv = readValue(b)
            if (av === null && bv === null) return a.Ticker.localeCompare(b.Ticker)
            if (av === null) return 1
            if (bv === null) return -1
            return bv - av || a.Ticker.localeCompare(b.Ticker)
          })
          const badgeText = stats.avg === null
            ? 'N/A'
            : metric === 'change'
              ? `${stats.avg >= 0 ? '+' : '−'}${Math.abs(stats.avg).toFixed(2)}%`
              : `${stats.avg.toFixed(1)} / 10`
          const badgeColor = metric === 'change' && stats.avg !== null
            ? (stats.avg > 0 ? 'var(--green)' : stats.avg < 0 ? 'var(--red)' : 'var(--text-2)')
            : 'var(--text-2)'
          return (
            <GlassCard key={sector}>
              <GlassCardHeader
                icon={GridFour}
                title={sector}
                subtitle={`${stats.count} ${stats.count === 1 ? 'stock' : 'stocks'}  ${stats.gainers} up  ${stats.decliners} down`}
                badge={<span className="typo-num-sm font-semibold" style={{ color: badgeColor }}>{badgeText}</span>}
              />
              <GlassCardContent className="p-4">
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, Math.ceil(Math.sqrt(stocks.length))))}, minmax(0, 1fr))` }}>
                  {stocks.map(stock => {
                    const value = readValue(stock)
                    const ticker = stock.Ticker.replace('.NS', '')
                    const formatted = value === null
                      ? 'N/A'
                      : metric === 'change'
                        ? `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(1)}%`
                        : value.toFixed(1)
                    return (
                      <button
                        type="button"
                        key={stock.Ticker}
                        onClick={() => onSelect(stock.Ticker)}
                        aria-label={`${ticker}, ${value === null ? 'unavailable' : formatted}. View chart`}
                        className="heatmap-tile flex flex-col items-center justify-center px-1 py-3 rounded-lg min-w-0"
                        style={tileStyle(value, metric)}
                      >
                        <span className="w-full truncate text-xs font-semibold">{ticker}</span>
                        <span className="typo-num-sm mt-1">{formatted}</span>
                      </button>
                    )
                  })}
                </div>
              </GlassCardContent>
            </GlassCard>
          )
        })}
      </div>
    </div>
  )
}

export default memo(HeatmapTab)
