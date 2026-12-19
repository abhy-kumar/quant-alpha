import React from 'react'
import { BookOpen } from '@phosphor-icons/react'
import type { FactorICMetric } from '../../types'
import { GlassCard, GlassCardHeader, GlassCardContent, GlassCardFooter } from '../common/shared'

interface FactorICMonitorCardProps {
  factorIcs: (FactorICMetric & { sample_dates?: number })[]
}

export const FactorICMonitorCard: React.FC<FactorICMonitorCardProps> = ({ factorIcs }) => {
  if (!factorIcs || factorIcs.length === 0) return null
  const scale = Math.max(0.15, ...factorIcs.map(f => Math.abs(f.ic_3m_rolling ?? f.ic_current ?? 0)))

  return (
    <GlassCard>
      <GlassCardHeader
        icon={BookOpen}
        iconColor="var(--brand)"
        title="Factor IC Efficacy Monitor"
        badge={<span className="badge badge-buy">Rolling 3M</span>}
      />
      <GlassCardContent className="p-5 space-y-3.5">
        {factorIcs.map(f => {
          const ic = f.ic_3m_rolling ?? null
          const width = ic != null ? Math.min(50, (Math.abs(ic) / scale) * 50) : 0
          const positive = (ic ?? 0) >= 0
          return (
            <div key={f.factor} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium truncate" style={{ color: 'var(--text)' }}>{f.factor}</span>
                <span className="font-mono text-[12px] shrink-0" style={{ color: ic == null ? 'var(--text-3)' : positive ? 'var(--green)' : 'var(--red)' }}>
                  {ic == null ? 'N/A' : `${positive ? '+' : '−'}${Math.abs(ic).toFixed(3)}`}
                  {f.t_stat != null ? ` (t=${f.t_stat.toFixed(1)})` : ''}
                </span>
              </div>
              <div className="relative h-1.5 rounded-full w-full" style={{ background: 'var(--border)' }} aria-hidden="true">
                {ic != null && (
                  <div
                    className="absolute top-0 bottom-0 rounded-full"
                    style={{
                      left: positive ? '50%' : `${50 - width}%`,
                      width: `${width}%`,
                      background: positive ? 'var(--green)' : 'var(--red)',
                    }}
                  />
                )}
                <div className="absolute top-[-2px] bottom-[-2px] left-1/2 w-px" style={{ background: 'var(--border-2)' }} />
              </div>
              <div className="flex justify-between text-[12px]" style={{ color: 'var(--text-3)' }}>
                <span>{f.ic_current != null ? `Latest: ${f.ic_current >= 0 ? '+' : '−'}${Math.abs(f.ic_current).toFixed(3)}` : 'No current reading'}</span>
                {f.sample_dates != null && <span>{f.sample_dates} dates</span>}
              </div>
            </div>
          )
        })}
      </GlassCardContent>
      <GlassCardFooter className="typo-caption text-center px-4 pb-4 text-[var(--text-3)] border-none">
        Mean 3-month Spearman rank IC vs next 21-session returns. Bars diverge around zero. IC alone does not prove significance.
      </GlassCardFooter>
    </GlassCard>
  )
}
