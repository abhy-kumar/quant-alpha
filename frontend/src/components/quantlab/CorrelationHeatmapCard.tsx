import React, { useMemo } from 'react'
import { GridFour } from '@phosphor-icons/react'
import { GlassCard, GlassCardHeader, GlassCardContent, GlassCardFooter } from '../common/shared'

interface CorrelationHeatmapCardProps {
  correlationMatrix: {
    labels: string[]
    tickers?: string[]
    matrix: number[][]
  }
  isDark: boolean
  onSelectTicker: (ticker: string) => void
}

const toTicker = (label: string, explicit?: string) => explicit || (label.includes('.') || label.startsWith('^') ? label : `${label}.NS`)

export const CorrelationHeatmapCard: React.FC<CorrelationHeatmapCardProps> = ({
  correlationMatrix,
  onSelectTicker,
}) => {
  const avgCorr = useMemo(() => {
    const m = correlationMatrix?.matrix ?? []
    let sum = 0
    let count = 0
    for (let i = 0; i < m.length; i++) {
      for (let j = i + 1; j < m[i].length; j++) {
        sum += m[i][j]
        count++
      }
    }
    return count > 0 ? sum / count : null
  }, [correlationMatrix])

  if (!correlationMatrix?.matrix?.length) return null

  return (
    <GlassCard>
      <GlassCardHeader
        icon={GridFour}
        iconColor="var(--amber)"
        title="Pairwise Correlation Matrix"
        tooltipId="quant.correlation"
        badge={avgCorr != null ? (
          <span className="badge badge-neutral font-mono">
            Avg {avgCorr.toFixed(2)}
          </span>
        ) : undefined}
      />
      <GlassCardContent className="p-4 overflow-x-auto scrollbar-none">
        <table className="w-full text-center" style={{ borderCollapse: 'separate', borderSpacing: 2 }}>
          <thead>
            <tr>
              <th className="p-1 text-[12px]" style={{ color: 'var(--text-3)' }}></th>
              {correlationMatrix.labels.map((lbl, idx) => {
                const target = toTicker(lbl, correlationMatrix.tickers?.[idx])
                return (
                  <th key={lbl} className="p-1 text-[12px] font-mono whitespace-nowrap" style={{ color: 'var(--text-2)' }}>
                    <button type="button" className="ticker-link" onClick={() => onSelectTicker(target)} aria-label={`View ${lbl} chart`}>
                      {lbl}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {correlationMatrix.matrix.map((row, i) => {
              const lbl = correlationMatrix.labels[i]
              const target = toTicker(lbl, correlationMatrix.tickers?.[i])
              return (
                <tr key={lbl}>
                  <td className="p-1 text-[12px] font-mono text-left whitespace-nowrap" style={{ color: 'var(--text-2)' }}>
                    <button type="button" onClick={() => onSelectTicker(target)} className="ticker-link" title={`View ${lbl} chart`}>
                      {lbl}
                    </button>
                  </td>
                  {row.map((val, j) => {
                    const token = val >= 0 ? '--green' : '--red'
                    const bg = i === j ? 'var(--surface-2)' : `color-mix(in srgb, var(${token}) ${Math.round(Math.abs(val) * 20)}%, var(--surface))`
                    const color = i === j ? 'var(--text-3)' : 'var(--text)'
                    return (
                      <td key={j} className="p-1 text-[12px] text-center rounded-sm font-mono" style={{ backgroundColor: bg, color }}>
                        {val.toFixed(2)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </GlassCardContent>
      {avgCorr != null && (
        <GlassCardFooter>
          Average off-diagonal 63-day return correlation: {avgCorr.toFixed(2)} ({avgCorr < 0.35 ? 'well diversified' : avgCorr < 0.6 ? 'moderate overlap' : 'highly correlated'}).
        </GlassCardFooter>
      )}
    </GlassCard>
  )
}
