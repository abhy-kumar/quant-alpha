import type { DashboardData, ScoreHistoryItem } from '../types'

export type Horizon = 'short' | 'balanced' | 'long'

export const HORIZON_WEIGHTS: Record<Horizon, { label: string; weight: number }[]> = {
  short: [
    { label: 'Quality', weight: 15 },
    { label: 'Value', weight: 10 },
    { label: 'Momentum', weight: 35 },
    { label: 'Trend', weight: 25 },
    { label: 'Stability', weight: 15 },
  ],
  balanced: [
    { label: 'Quality', weight: 25 },
    { label: 'Value', weight: 20 },
    { label: 'Momentum', weight: 25 },
    { label: 'Trend', weight: 15 },
    { label: 'Stability', weight: 15 },
  ],
  long: [
    { label: 'Quality', weight: 35 },
    { label: 'Value', weight: 30 },
    { label: 'Momentum', weight: 15 },
    { label: 'Trend', weight: 5 },
    { label: 'Stability', weight: 15 },
  ],
}

export const HORIZON_LABEL: Record<Horizon, string> = {
  short: 'Short-term',
  balanced: 'Balanced',
  long: 'Long-term',
}

export const HORIZON_MIN_COVERAGE: Record<Horizon, number> = {
  short: 70,
  balanced: 70,
  long: 75,
}

export const scoreField = (horizon: Horizon) =>
  horizon === 'long' ? 'Composite_Score_Long' : horizon === 'balanced' ? 'Composite_Score' : 'Composite_Score_Tech'

export const convictionField = (horizon: Horizon) =>
  horizon === 'long' ? 'Conviction_Long' : horizon === 'balanced' ? 'Conviction' : 'Tactical_Conviction'

export function horizonScore(row: DashboardData, horizon: Horizon): number {
  const value = row[scoreField(horizon)]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function horizonScoreNullable(row: DashboardData, horizon: Horizon): number | null {
  const value = row[scoreField(horizon)]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function horizonConviction(row: DashboardData, horizon: Horizon): string {
  return row[convictionField(horizon)] ?? 'Insufficient data'
}

export function eligibleRanked(rows: DashboardData[], horizon: Horizon): DashboardData[] {
  return rows
    .filter(row => row.Sector !== 'ETF' && row.Ranking_Eligible?.[horizon] === true &&
      ['Buy', 'Strong Buy'].includes(horizonConviction(row, horizon)))
    .sort((a, b) => horizonScore(b, horizon) - horizonScore(a, horizon) || a.Ticker.localeCompare(b.Ticker))
}

export function topRanked(rows: DashboardData[], horizon: Horizon, count = 3): DashboardData[] {
  return eligibleRanked(rows, horizon).slice(0, count)
}

export function horizonHistory(history: ScoreHistoryItem[], version: string | undefined, horizon: Horizon): ScoreHistoryItem[] {
  return history.filter(row => (row.model_version ?? undefined) === version)
    .map(row => ({
      ...row,
      composite: (horizon === 'long' ? row.composite_fund : horizon === 'balanced' ? row.composite : row.composite_tech) ?? NaN,
    }))
    .filter(row => Number.isFinite(row.composite))
}
