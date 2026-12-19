import React, { useMemo } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { Target, Warning, ChartLineUp } from '@phosphor-icons/react'
import { InfoTooltip } from '../common/shared'
import { getRechartsTooltipStyle } from '../../utils/chartThemes'

interface MonteCarloChartProps {
  cagr: number
  volatility: number
  isDark: boolean
}

const SIMULATIONS = 1000
const fmtDelta = (val: number) => {
  const diff = val - 100
  return `${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(1)}%`
}

function seededRandom(initial: number) {
  let seed = initial
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return (seed + 1) / 4294967297
  }
}

export const MonteCarloChart: React.FC<MonteCarloChartProps> = ({ cagr, volatility, isDark }) => {
  const { chartPoints, probLoss } = useMemo(() => {
    // Fixed seed keeps renders pure and scenario comparisons repeatable.
    const random = seededRandom(42)
    const days = 252
    const dt = 1 / 252
    const mu = Number.isFinite(cagr) ? cagr / 100 : 0.1
    const sigma = Number.isFinite(volatility) ? Math.max(0.01, volatility / 100) : 0.18
    const initialValue = 100

    const paths: number[][] = []
    let lossCount = 0
    for (let sim = 0; sim < SIMULATIONS; sim++) {
      const path = [initialValue]
      let current = initialValue
      for (let day = 1; day <= days; day++) {
        const u1 = random() || 1e-10
        const u2 = random() || 1e-10
        const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2)
        const shock = sigma * Math.sqrt(dt) * z
        const drift = (mu - 0.5 * sigma * sigma) * dt
        current = current * Math.exp(drift + shock)
        path.push(current)
      }
      if (current < initialValue) lossCount++
      paths.push(path)
    }

    const points = []
    for (let day = 0; day <= days; day += 5) {
      const dayValues = paths.map(p => p[day]).sort((a, b) => a - b)
      points.push({
        day: `T+${day}d`,
        p5: Number(dayValues[Math.floor(SIMULATIONS * 0.05)].toFixed(1)),
        p50: Number(dayValues[Math.floor(SIMULATIONS * 0.5)].toFixed(1)),
        p95: Number(dayValues[Math.floor(SIMULATIONS * 0.95)].toFixed(1)),
      })
    }
    return { chartPoints: points, probLoss: (lossCount / SIMULATIONS) * 100 }
  }, [cagr, volatility])

  const finalP5 = chartPoints[chartPoints.length - 1]?.p5 ?? 100
  const finalP50 = chartPoints[chartPoints.length - 1]?.p50 ?? 100
  const finalP95 = chartPoints[chartPoints.length - 1]?.p95 ?? 100
  const tooltipStyle = getRechartsTooltipStyle(isDark)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-3)] mb-1">
            <Warning size={14} className="text-[var(--red)]" /> 5th percentile
            <InfoTooltip id="mc.p5" />
          </div>
          <div className="text-base font-semibold font-mono" style={{ color: finalP5 >= 100 ? 'var(--green)' : 'var(--red)' }}>
            {fmtDelta(finalP5)} <span className="text-[12px] text-[var(--text-3)]">({finalP5.toFixed(1)})</span>
          </div>
        </div>

        <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-3)] mb-1">
            <Target size={14} className="text-[var(--brand)]" /> 50th percentile
            <InfoTooltip id="mc.p50" />
          </div>
          <div className="text-base font-semibold font-mono" style={{ color: finalP50 >= 100 ? 'var(--brand)' : 'var(--red)' }}>
            {fmtDelta(finalP50)} <span className="text-[12px] text-[var(--text-3)]">({finalP50.toFixed(1)})</span>
          </div>
        </div>

        <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-3)] mb-1">
            <ChartLineUp size={14} className="text-[var(--green)]" /> 95th percentile
            <InfoTooltip id="mc.p95" />
          </div>
          <div className="text-base font-semibold font-mono" style={{ color: finalP95 >= 100 ? 'var(--green)' : 'var(--red)' }}>
            {fmtDelta(finalP95)} <span className="text-[12px] text-[var(--text-3)]">({finalP95.toFixed(1)})</span>
          </div>
        </div>

        <div className="rounded-[var(--radius)] p-3" style={{ background: 'var(--surface-2)' }}>
          <div className="text-xs text-[var(--text-3)] mb-1">Chance of 1Y loss</div>
          <div className="text-base font-semibold font-mono" style={{ color: probLoss > 35 ? 'var(--red)' : probLoss > 20 ? 'var(--amber)' : 'var(--green)' }}>
            {probLoss.toFixed(1)}%
          </div>
        </div>
      </div>

      <div style={{ width: '100%', height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartPoints} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="p95Grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--green)" stopOpacity={0.22} />
                <stop offset="95%" stopColor="var(--green)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="p50Grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--brand)" stopOpacity={0.26} />
                <stop offset="95%" stopColor="var(--brand)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" />
            <XAxis dataKey="day" stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} minTickGap={30} />
            <YAxis stroke="var(--border)" tick={{ fill: 'var(--text-3)', fontSize: 12 }} domain={['auto', 'auto']} />
            <ReferenceLine y={100} stroke="var(--border-2)" strokeDasharray="4 4" />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload
                return (
                  <div style={tooltipStyle}>
                    <p className="font-semibold mb-1" style={{ color: 'var(--text)' }}>{label}</p>
                    <p style={{ color: 'var(--green)' }}>95th %ile: <strong className="font-mono">{d.p95} ({fmtDelta(d.p95)})</strong></p>
                    <p style={{ color: 'var(--brand)' }}>50th %ile: <strong className="font-mono">{d.p50} ({fmtDelta(d.p50)})</strong></p>
                    <p style={{ color: 'var(--red)' }}>5th %ile: <strong className="font-mono">{d.p5} ({fmtDelta(d.p5)})</strong></p>
                  </div>
                )
              }}
            />
            <Area type="monotone" dataKey="p95" stroke="var(--green)" fill="url(#p95Grad)" strokeWidth={2} name="95th %ile" isAnimationActive={false} />
            <Area type="monotone" dataKey="p50" stroke="var(--brand)" fill="url(#p50Grad)" strokeWidth={2} name="50th %ile" isAnimationActive={false} />
            <Area type="monotone" dataKey="p5" stroke="var(--red)" fill="none" strokeWidth={1.5} strokeDasharray="3 3" name="5th %ile" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
