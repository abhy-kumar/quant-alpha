import { formatNum, colorCode, scoreColor, getBadgeClass } from '../../utils/formatters'
import { InfoTooltip } from './shared'

export { formatNum, colorCode, scoreColor, getBadgeClass }
export const num = formatNum

export const scoreBar = (label: string, value: number, min: number = 0, max: number = 10, color?: string, tooltipId?: string) => {
  const range = max - min
  const normalized = range > 0 ? ((value - min) / range) * 100 : 0
  const pct = Math.max(0, Math.min(normalized, 100))
  const barColor = color || (pct >= 70 ? 'var(--green)' : pct >= 40 ? 'var(--brand)' : 'var(--red)')
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs w-20 shrink-0" style={{ color: 'var(--text-2)' }}>
        {tooltipId ? <InfoTooltip id={tooltipId}>{label}</InfoTooltip> : label}
      </span>
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: barColor, transition: 'width 500ms var(--ease-out)' }} />
      </div>
      <span className="font-mono text-[12px] w-7 text-right shrink-0" style={{ color: 'var(--text)' }}>
        {value.toFixed(1)}
      </span>
    </div>
  )
}

export const getSignalLabel = (v: unknown) => {
  if (v === 1) return <span className="text-[var(--green)] font-medium text-xs">Bullish</span>
  if (v === -1) return <span className="text-[var(--red)] font-medium text-xs">Bearish</span>
  return <span className="text-[var(--text-3)] text-xs">Neutral</span>
}
