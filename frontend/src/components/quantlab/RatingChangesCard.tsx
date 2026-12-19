import React, { useState } from 'react'
import { ArrowsDownUp } from '@phosphor-icons/react'
import type { RatingChanges, RatingChange } from '../../types'
import { GlassCard, GlassCardHeader, GlassCardContent } from '../common/shared'
import { getBadgeClass } from '../../utils/formatters'

function List({ title, items, total, showAll, onSelect }: { title: string; items: RatingChange[]; total: number; showAll: boolean; onSelect: (ticker: string) => void }) {
  const shown = showAll ? items : items.slice(0, 10)
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <h4 className="typo-h3">{title}</h4>
        <span className="typo-caption font-mono">{total}</span>
      </div>
      {items.length === 0 ? <p className="typo-caption">None.</p> : (
        <ul className="space-y-1.5">
          {shown.map(item => (
            <li key={item.ticker} className="flex items-center justify-between gap-2 text-[13px]">
              <div className="min-w-0 flex items-center gap-2">
                <button type="button" className="ticker-link font-semibold shrink-0" onClick={() => onSelect(item.ticker)}>{item.ticker.replace('.NS', '')}</button>
                {item.score_change != null && Number.isFinite(item.score_change) && (
                  <span className="font-mono text-[12px] shrink-0" style={{ color: item.score_change >= 0 ? 'var(--green)' : 'var(--red)' }}>
                    {item.score_change >= 0 ? '+' : '−'}{Math.abs(item.score_change).toFixed(2)}
                  </span>
                )}
              </div>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span style={{ color: 'var(--text-3)' }}>{item.from}</span>
                <span aria-hidden="true" style={{ color: 'var(--text-3)' }}>→</span>
                <span className={`badge ${getBadgeClass(item.to)}`}>{item.to}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {!showAll && total > 10 && <p className="typo-caption mt-2">and {total - 10} more</p>}
    </div>
  )
}

export const RatingChangesCard: React.FC<{ changes?: RatingChanges | null; onSelect: (ticker: string) => void }> = ({ changes, onSelect }) => {
  const [showAll, setShowAll] = useState(false)
  if (!changes) return null
  const hasMore = changes.upgrade_count > 10 || changes.downgrade_count > 10
  return (
    <GlassCard>
      <GlassCardHeader
        icon={ArrowsDownUp}
        title="Rating Changes"
        tooltipId="quant.changes"
        subtitle={`${changes.date} compared with ${changes.compared_with}`}
        action={hasMore ? (
          <button type="button" className="btn-secondary" aria-expanded={showAll} onClick={() => setShowAll(v => !v)}>
            {showAll ? 'Show top 10' : 'Show all'}
          </button>
        ) : undefined}
      />
      <GlassCardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
        <List title="Upgrades" items={changes.upgrades} total={changes.upgrade_count} showAll={showAll} onSelect={onSelect} />
        <List title="Downgrades" items={changes.downgrades} total={changes.downgrade_count} showAll={showAll} onSelect={onSelect} />
      </GlassCardContent>
    </GlassCard>
  )
}
