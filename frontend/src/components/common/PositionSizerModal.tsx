import React, { useState } from 'react'
import { ModalShell } from './ModalShell'
import type { DashboardData } from '../../types'
import { formatNum as num } from '../../utils/formatters'
import { SegmentedControl } from '../common/shared'
import { X, Calculator, WarningOctagon } from '@phosphor-icons/react'

interface PositionSizerModalProps {
  asset: DashboardData | null
  isOpen: boolean
  onClose: () => void
}

export const PositionSizerModal: React.FC<PositionSizerModalProps> = (props) => {
  if (!props.isOpen || !props.asset) return null
  return <PositionSizerModalContent {...props} asset={props.asset} key={props.asset.Ticker} />
}

const PositionSizerModalContent: React.FC<Omit<PositionSizerModalProps, 'asset'> & { asset: DashboardData }> = ({ asset, onClose }) => {
  const ticker = asset.Ticker.replace('.NS', '')
  const price = Math.max(0.01, Number(asset.Price) || 100)
  const atr = Number(asset.ATR_Value) || price * 0.025
  const atrStopPct = asset.ATR_Risk_Pct != null && asset.ATR_Risk_Pct > 0
    ? Number(asset.ATR_Risk_Pct.toFixed(2))
    : Number((((2.0 * atr) / price) * 100).toFixed(2))

  const [mode, setMode] = useState<'atr' | 'manual'>('atr')
  const [accountCapital, setAccountCapital] = useState<number>(1000000)
  const [maxRiskPct, setMaxRiskPct] = useState<number>(1.5)
  const [manualStopPct, setManualStopPct] = useState<number>(atrStopPct)
  const [rewardRatio, setRewardRatio] = useState<number>(2.5)

  const effectiveStopPct = mode === 'atr' ? atrStopPct : Math.max(0.5, Math.min(50, manualStopPct))
  const safeCapital = Math.max(1000, Number.isFinite(accountCapital) ? accountCapital : 1000)
  const safeRiskPct = Math.max(0.1, Math.min(10, Number.isFinite(maxRiskPct) ? maxRiskPct : 1.5))
  const safeReward = Math.max(1, Math.min(10, Number.isFinite(rewardRatio) ? rewardRatio : 2.5))

  const maxRiskAmount = (safeCapital * safeRiskPct) / 100
  const stopLossPrice = mode === 'atr' && asset.ATR_Stop && asset.ATR_Stop < price
    ? asset.ATR_Stop
    : Math.max(0.01, price * (1 - effectiveStopPct / 100))
  const riskPerShare = Math.max(0.01, price - stopLossPrice)
  const target1Price = mode === 'atr' && asset.ATR_Target1 && asset.ATR_Target1 > price
    ? asset.ATR_Target1
    : price + riskPerShare * 1.25
  // Runner target always respects the user's Risk/Reward input in both modes.
  const target2Price = price + riskPerShare * safeReward
  const chandelierPrice = asset.ATR_Chandelier && asset.ATR_Chandelier > 0 ? asset.ATR_Chandelier : Math.max(0.01, price - 3.0 * atr)

  const recommendedShares = Math.floor(maxRiskAmount / riskPerShare)
  const actualRiskAmount = recommendedShares * riskPerShare
  const totalPositionValue = recommendedShares * price
  const positionPctOfAccount = (totalPositionValue / safeCapital) * 100
  const isConcentrated = positionPctOfAccount > 25
  const totalExpectedProfit = recommendedShares * 0.5 * (target1Price - price) + recommendedShares * 0.5 * (target2Price - price)
  const redFlags = asset.Red_Flags || []

  return (
    <ModalShell title="Position size" onClose={onClose} className="max-w-3xl p-5 sm:p-6">
      <div className="flex items-center justify-between pb-4 mb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>
            <Calculator size={22} weight="regular" />
          </div>
          <div>
            <h3 className="typo-h2">Position size</h3>
            <p className="typo-caption">
              {ticker}, price ₹{num(price)}, ATR(14) ₹{num(atr)}
            </p>
          </div>
        </div>
        <button type="button" aria-label="Close dialog" onClick={onClose} className="icon-button">
          <X size={20} />
        </button>
      </div>

      {redFlags.length > 0 && (
        <div className="mb-4 p-3 rounded-xl flex items-start gap-2.5 text-xs" style={{ background: 'var(--amber-bg)', border: '1px solid var(--border)', color: 'var(--amber)' }}>
          <WarningOctagon size={20} className="shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Ranking risk flags ({redFlags.length})</div>
            <ul className="list-disc list-inside mt-1 space-y-0.5">
              {redFlags.map((flag, idx) => <li key={idx}>{flag}</li>)}
            </ul>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <span className="typo-caption font-medium" style={{ color: 'var(--text-2)' }}>
          Stop-loss calculation mode
        </span>
        <SegmentedControl
          label="Stop-loss mode"
          options={[
            { key: 'atr', label: 'ATR-14 (auto)' },
            { key: 'manual', label: 'Manual %' },
          ]}
          value={mode}
          onChange={v => setMode(v as 'atr' | 'manual')}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <label className="block">
          <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-2)' }}>
            Total Portfolio Capital (₹)
          </span>
          <input
            type="number"
            min="1000"
            step="1000"
            aria-label="Total portfolio capital in rupees"
            value={accountCapital}
            onChange={e => setAccountCapital(Number(e.target.value))}
            className="glass-input w-full font-mono text-xs"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-2)' }}>
            Max Capital Risk per Trade (%)
          </span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            max="10"
            aria-label="Maximum capital risk per trade in percent"
            value={maxRiskPct}
            onChange={e => setMaxRiskPct(Number(e.target.value))}
            className="glass-input w-full font-mono text-xs"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-2)' }}>
            Stop-Loss Distance ({mode === 'atr' ? '2.0 x ATR' : '%'})
          </span>
          <input
            type="number"
            step="0.1"
            min="0.5"
            max="50"
            disabled={mode === 'atr'}
            aria-label="Stop loss distance in percent"
            value={effectiveStopPct}
            onChange={e => setManualStopPct(Number(e.target.value))}
            className="glass-input w-full font-mono text-xs disabled:opacity-60"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--text-2)' }}>
            Target Runner Risk/Reward (1 : X)
          </span>
          <input
            type="number"
            step="0.1"
            min="1"
            max="10"
            aria-label="Target risk reward ratio"
            value={rewardRatio}
            onChange={e => setRewardRatio(Number(e.target.value))}
            className="glass-input w-full font-mono text-xs"
          />
        </label>
      </div>

      {isConcentrated && (
        <div className="mb-4 px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--amber-bg)', color: 'var(--amber)' }}>
          Allocation exceeds 25% of portfolio capital ({positionPctOfAccount.toFixed(1)}%). Consider lowering risk per trade or capping position size.
        </div>
      )}

      <div className="card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold" style={{ color: 'var(--brand)' }}>Sized Position Output</span>
          <span className="font-mono" style={{ color: 'var(--text-2)' }}>
            Actual risk: ₹{num(actualRiskAmount, 0)} (budget ₹{num(maxRiskAmount, 0)})  Est. blended gain: +₹{num(totalExpectedProfit, 0)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-[var(--radius)]" style={{ background: 'var(--surface-2)' }}>
            <span className="typo-caption font-semibold">Calculated Shares</span>
            <div className="text-xl font-semibold font-mono text-[var(--brand)] mt-1">
              {recommendedShares.toLocaleString('en-IN')} <span className="text-xs font-normal" style={{ color: 'var(--text-3)' }}>shares</span>
            </div>
          </div>

          <div className="p-3 rounded-[var(--radius)]" style={{ background: 'var(--surface-2)' }}>
            <span className="typo-caption font-semibold">Total Allocation</span>
            <div className="text-xl font-semibold font-mono mt-1" style={{ color: isConcentrated ? 'var(--amber)' : 'var(--text)' }}>
              ₹{Math.round(totalPositionValue).toLocaleString('en-IN')} <span className="text-xs font-normal" style={{ color: 'var(--text-3)' }}>({positionPctOfAccount.toFixed(1)}%)</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-3" style={{ borderTop: '1px solid var(--border)' }}>
          <div>
            <span className="typo-caption block">Stop-Loss ({mode === 'atr' ? '2x ATR' : `${effectiveStopPct.toFixed(1)}%`})</span>
            <div className="font-mono font-semibold text-[var(--red)] text-sm">₹{num(stopLossPrice)}</div>
            <span className="typo-caption">−{(((price - stopLossPrice) / price) * 100).toFixed(1)}%</span>
          </div>
          <div>
            <span className="typo-caption block">Target 1 (50% trim)</span>
            <div className="font-mono font-semibold text-[var(--green)] text-sm">₹{num(target1Price)}</div>
            <span className="typo-caption">+{(((target1Price - price) / price) * 100).toFixed(1)}%</span>
          </div>
          <div>
            <span className="typo-caption block">Target 2 (1:{safeReward.toFixed(1)})</span>
            <div className="font-mono font-semibold text-[var(--green)] text-sm">₹{num(target2Price)}</div>
            <span className="typo-caption">+{(((target2Price - price) / price) * 100).toFixed(1)}%</span>
          </div>
          <div>
            <span className="typo-caption block">Chandelier Trail</span>
            <div className="font-mono font-semibold text-[var(--amber)] text-sm">₹{num(chandelierPrice)}</div>
            <span className="typo-caption">3x ATR trail</span>
          </div>
        </div>
      </div>
    </ModalShell>
  )
}
