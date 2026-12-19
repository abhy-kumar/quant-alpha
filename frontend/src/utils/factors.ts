import type { DashboardData } from '../types'

export interface FactorDimension {
  key: string
  label: string
  score: number
  rawDesc: string
  academicRef: string
}

const fmtPct = (v: number | null | undefined, isFraction = true, digits = 1) =>
  v == null || !Number.isFinite(v) ? null : `${(isFraction ? v * 100 : v).toFixed(digits)}%`

function v3MetricSummary(key: string, asset: DashboardData, score: number): string {
  const parts: string[] = []
  if (key === 'quality') {
    const roe = fmtPct(asset['ROE_%'], false)
    const roce = fmtPct(asset['ROCE_%'], false)
    if (roe) parts.push(`ROE ${roe}`)
    if (roce) parts.push(`ROCE ${roce}`)
  } else if (key === 'value') {
    const pe = asset['P/E']
    if (pe != null && Number.isFinite(pe) && pe > 0) parts.push(`P/E ${pe.toFixed(1)}x`)
    if (asset['Div_Yield_%'] != null && Number.isFinite(asset['Div_Yield_%']) && asset['Div_Yield_%'] > 0) {
      parts.push(`Div ${asset['Div_Yield_%'].toFixed(1)}%`)
    }
  } else if (key === 'momentum') {
    const m6 = fmtPct(asset.Momentum_6M, true)
    const m12 = fmtPct(asset.Momentum_12M, true)
    if (m12) parts.push(`12M ${m12}`)
    if (m6) parts.push(`6M ${m6}`)
  } else if (key === 'trend') {
    if (asset.Sig_Price_vs_SMA50 != null) parts.push(`SMA50 ${asset.Sig_Price_vs_SMA50 === 1 ? 'above' : 'below'}`)
    if (asset.Sig_Price_vs_SMA200 != null) parts.push(`SMA200 ${asset.Sig_Price_vs_SMA200 === 1 ? 'above' : 'below'}`)
  } else if (key === 'stability') {
    const vol = fmtPct(asset.Vol_60D, false)
    if (vol) parts.push(`Vol ${vol}`)
    if (asset.Downside_Dev != null && Number.isFinite(asset.Downside_Dev)) parts.push(`DD ${asset.Downside_Dev.toFixed(1)}%`)
  }
  return parts.length ? parts.join('  ') : `${score.toFixed(1)}/10`
}

export function extractFactorDimensions(asset: DashboardData): FactorDimension[] {
  if (asset.Ranking_Factors) {
    const descriptions: Record<string, string> = {
      quality: 'Profitability and financial strength, compared with accounting peers',
      value: 'Earnings, book value and cash flow relative to current price',
      momentum: 'Six and twelve month returns, excluding the latest month',
      trend: 'Price relative to the 50 and 200 session averages',
      stability: 'Recent volatility and downside variation',
    }
    return Object.entries(asset.Ranking_Factors).map(([key, score]) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      score,
      rawDesc: v3MetricSummary(key, asset, score),
      academicRef: descriptions[key] || '',
    }))
  }
  const piotroskiScore = asset.Piotroski_F != null ? (asset.Piotroski_F / 9) * 10 : 5.0
  const momentumScore = asset.RS_Percentile != null
    ? asset.RS_Percentile / 10
    : asset.Momentum_12M != null
      ? Math.max(0, Math.min(10, (asset.Momentum_12M + 0.25) * 10))
      : 5.0
  const valueScore = asset.Value_Score != null ? Number(asset.Value_Score) : 5.0
  const grossProfitScore = asset.Gross_Profit_Score != null ? Number(asset.Gross_Profit_Score) : 5.0
  const earningsQuality = asset.Earnings_Quality != null ? Number(asset.Earnings_Quality) : 5.0
  const investmentScore = asset.Investment_Score != null ? Number(asset.Investment_Score) : 5.0
  const sueScore = asset.SUE_Score != null ? Number(asset.SUE_Score) : 5.0

  const lowVolScore = asset.Vol_60D != null
    ? Math.max(0.5, Math.min(9.5, 10 - (asset.Vol_60D - 12) * 0.25))
    : 5.0
  const betaScore = asset.Beta != null
    ? Math.max(0.5, Math.min(9.5, (2.0 - asset.Beta) * 5))
    : 5.0
  const reversionScore = asset.Z_Score_60 != null
    ? Math.max(0.5, Math.min(9.5, 5 + asset.Z_Score_60 * 1.5))
    : asset.Reversion_Signal != null
      ? (asset.Reversion_Signal > 0 ? 7.5 : 3.5)
      : 5.0

  return [
    { key: 'piotroski', label: 'Piotroski', score: piotroskiScore, rawDesc: `${asset.Piotroski_F ?? '-'}/9 F-Score`, academicRef: 'Piotroski (2000)' },
    { key: 'momentum', label: 'Momentum', score: momentumScore, rawDesc: asset.Momentum_12M != null ? `${(asset.Momentum_12M * 100).toFixed(1)}% (12M)` : 'Neutral', academicRef: 'Jegadeesh & Titman (1993)' },
    { key: 'value', label: 'Value', score: valueScore, rawDesc: `${valueScore.toFixed(1)}/10 Composite`, academicRef: 'Fama & French (1992)' },
    { key: 'profitability', label: 'Profitability', score: grossProfitScore, rawDesc: `${grossProfitScore.toFixed(1)}/10 GP/A`, academicRef: 'Novy-Marx (2013)' },
    { key: 'quality', label: 'Earnings Qual', score: earningsQuality, rawDesc: `${earningsQuality.toFixed(1)}/10 Accruals`, academicRef: 'Sloan (1996)' },
    { key: 'investment', label: 'Investment', score: investmentScore, rawDesc: `${investmentScore.toFixed(1)}/10 CapEx`, academicRef: 'Titman et al. (2004)' },
    { key: 'sue', label: 'SUE / Surpr', score: sueScore, rawDesc: `${sueScore.toFixed(1)}/10 Earnings Shock`, academicRef: 'Bernard & Thomas (1989)' },
    { key: 'lowvol', label: 'Low Vol', score: lowVolScore, rawDesc: asset.Vol_60D != null ? `${asset.Vol_60D.toFixed(1)}% Vol` : '-', academicRef: 'Baker et al. (2011)' },
    { key: 'bab', label: 'BAB (Beta)', score: betaScore, rawDesc: asset.Beta != null ? `${asset.Beta.toFixed(2)} beta` : '-', academicRef: 'Frazzini & Pedersen (2014)' },
    { key: 'reversion', label: 'Reversion', score: reversionScore, rawDesc: asset.Z_Score_60 != null ? `Z: ${asset.Z_Score_60.toFixed(2)}` : '-', academicRef: 'De Bondt & Thaler (1985)' },
  ]
}
