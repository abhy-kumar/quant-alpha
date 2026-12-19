import React, { useMemo } from 'react'
import { Target } from '@phosphor-icons/react'
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, ReferenceDot, Legend } from 'recharts'
import { GlassCard, GlassCardHeader, GlassCardContent, GlassCardFooter } from '../common/shared'
import { getRechartsTooltipStyle } from '../../utils/chartThemes'

interface EfficientFrontierPoint {
  volatility: number
  return: number
  sharpe: number
}

interface EfficientFrontierCardProps {
  points: EfficientFrontierPoint[]
  isDark: boolean
}

export const EfficientFrontierCard: React.FC<EfficientFrontierCardProps> = ({ points, isDark }) => {
  const tooltipStyle = getRechartsTooltipStyle(isDark)

  const { maxSharpe, minVol } = useMemo(() => {
    if (!points.length) return { maxSharpe: null, minVol: null }
    let ms = points[0]
    let mv = points[0]
    for (const pt of points) {
      if (pt.sharpe > ms.sharpe) ms = pt
      if (pt.volatility < mv.volatility) mv = pt
    }
    return { maxSharpe: ms, minVol: mv }
  }, [points])

  const fmtPct = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%`

  return (
    <GlassCard>
      <GlassCardHeader
        icon={Target}
        title="Efficient Frontier"
        badge={<span className="badge badge-buy">Mean-Variance</span>}
      />
      <GlassCardContent className="p-5 space-y-3">
        {maxSharpe && minVol && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[12px]" style={{ color: 'var(--text-2)' }}>
            <span>
              <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: 'var(--green)' }} />
              Max Sharpe <span className="font-mono font-semibold">{maxSharpe.sharpe.toFixed(2)}</span> ({fmtPct(maxSharpe.return)} ret, {maxSharpe.volatility.toFixed(1)}% vol)
            </span>
            <span>
              <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: 'var(--chart-orange)' }} />
              Min Vol <span className="font-mono font-semibold">{minVol.volatility.toFixed(1)}%</span> ({fmtPct(minVol.return)} ret)
            </span>
          </div>
        )}
        <div style={{ height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" />
              <XAxis type="number" dataKey="volatility" name="Ann. Volatility" unit="%" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} />
              <YAxis type="number" dataKey="return" name="Expected Return" unit="%" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} />
              <ZAxis type="number" dataKey="sharpe" range={[40, 120]} name="Sharpe Ratio" />
              <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-3)' }} />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0].payload as EfficientFrontierPoint
                  return (
                    <div style={{ ...tooltipStyle, minWidth: 160 }}>
                      <p className="font-semibold text-xs mb-1" style={{ color: 'var(--brand)' }}>Frontier Portfolio</p>
                      <p className="text-[12px]" style={{ color: 'var(--text)' }}>Volatility: <strong className="font-mono">{d.volatility.toFixed(2)}%</strong></p>
                      <p className="text-[12px]" style={{ color: d.return >= 0 ? 'var(--green)' : 'var(--red)' }}>Return: <strong className="font-mono">{fmtPct(d.return)}</strong></p>
                      <p className="text-[12px]" style={{ color: 'var(--brand)' }}>Sharpe: <strong className="font-mono">{d.sharpe.toFixed(2)}</strong></p>
                    </div>
                  )
                }}
              />
              <Scatter name="Frontier Portfolios" data={points} fill="var(--brand)" />
              {minVol && <ReferenceDot x={minVol.volatility} y={minVol.return} r={7} fill="var(--chart-orange)" stroke="var(--surface)" strokeWidth={2} />}
              {maxSharpe && <ReferenceDot x={maxSharpe.volatility} y={maxSharpe.return} r={7} fill="var(--green)" stroke="var(--surface)" strokeWidth={2} />}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </GlassCardContent>
      <GlassCardFooter className="px-5 pb-4 text-[12px] text-center text-[var(--text-3)] border-none">
        Estimated from recorded daily returns and covariance of the current top picks. Historical estimates may change.
      </GlassCardFooter>
    </GlassCard>
  )
}
