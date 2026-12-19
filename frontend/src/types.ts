export interface DashboardData {
  Ranking_Version?: string
  Ranking_Factors?: Record<string, number>
  Ranking_Coverage?: Record<string, number>
  Ranking_Eligible?: Record<string, boolean>
  Ranking_Percentiles?: Record<string, number | null>
  Ticker: string
  Sector: string
  Industry?: string
  Price: number
  Prev_Close: number
  RSI_Value: number
  MACD_Value: number
  ADX_Value: number
  ST_Signal: string
  Tech_Score: number
  Tech_Score_Raw?: number
  Fund_Score: number
  Research_Score: number
  Composite_Score: number
  Composite_Score_Tech: number
  Composite_Score_Fund: number
  Composite_Score_Mom: number
  Composite_Score_Long: number
  Tactical_Score?: number
  Conviction: string
  Conviction_Long: string
  Tactical_Conviction?: string
  Red_Flags?: string[]
  ATR_Stop?: number
  ATR_Target1?: number
  ATR_Target2?: number
  ATR_Chandelier?: number
  ATR_Risk_Pct?: number
  ATR_Value?: number
  ML_Alpha_Prob?: number
  ML_Method?: string
  ML_Conviction?: string
  Scan_Time: string
  "1d_Chg_%"?: number
  "P/E"?: number
  "Forward_P/E"?: number
  "Debt_to_Equity"?: number
  "ROE_%"?: number
  "ROCE_%"?: number
  "Div_Yield_%"?: number
  "Market_Cap_B"?: number
  "52W_High"?: number
  "52W_Low"?: number
  "All_Time_High"?: number
  "ATH_Source"?: string
  "All_Time_Low"?: number
  "ATL_Source"?: string
  Sig_Price_vs_SMA50?: number
  Sig_Price_vs_SMA200?: number
  Sig_SMA50_vs_SMA200?: number
  Sig_RSI?: number
  Sig_MACD_Cross?: number
  Sig_MACD_Hist?: number
  Sig_Stoch?: number
  Sig_BB?: number
  Sig_CCI?: number
  Sig_Volume?: number
  Sig_ADX?: number
  Sig_Supertrend?: number
  Sig_VPT?: number
  Sig_Ichimoku?: number
  RS_Percentile?: number
  Long_Name?: string
  CEO?: string
  Total_Revenue?: number
  Net_Income?: number
  EBITDA?: number
  News_Sentiment?: number
  Piotroski_F?: number
  Gross_Profit_Score?: number
  Momentum_1M?: number
  Momentum_3M?: number
  Momentum_6M?: number
  Momentum_12M?: number
  Risk_Adj_Mom?: number
  Vol_60D?: number
  Downside_Dev?: number
  Reversion_Signal?: number
  Z_Score_60?: number
  Earnings_Quality?: number
  Value_Score?: number
  Investment_Score?: number
  SUE_Score?: number
  Beta?: number
  Beta_Score?: number
  Alpha_60D?: number
  "Promoter_Holding_%"?: number
  "Promoter_Pledging_%"?: number | null
  /** True when the source page was read; an empty pledging value then means none was flagged. */
  Promoter_Pledge_Checked?: boolean
  Bull_Count?: number
  Bear_Count?: number
  "Total_Return_%"?: number
  "Ann_Vol_%"?: number
  "Vol_vs_Avg_%"?: number
  Sharpe?: number
  "Max_Drawdown_%"?: number
}

export interface MarketData {
  status: string
  last_updated: string
  first_scan_date?: string
  coverage_pct: number
  market_regime_score: number
  nifty_close?: number
  nifty_change_pct?: number
  vix_level?: number
  breadth_pct?: number
  data_health?: DataHealth | null
  market_regime_readings?: number
  market_regime_missing?: string[]
  fii_net?: number | null
  dii_net?: number | null
  pcr?: number | null
  scan_version: string
  factors: string[]
  sector_summary?: Record<string, SectorSummary>
  outcome_accuracy?: Record<string, OutcomeAccuracy>
  data: DashboardData[]
}

export interface SectorSummary {
  avg_composite: number
  avg_tech: number
  avg_fund: number
  avg_research: number
  strong_buys: number
  buys: number
  holds: number
  avoids: number
  count: number
}

export interface OutcomeAccuracy {
  n: number
  win_rate_21d: number | null
  avg_return_21d: number | null
  win_rate_63d: number | null
  avg_return_63d: number | null
}

export interface BacktestHolding {
  from: string    // "YYYY-MM-DD" — start of this holding window
  to: string      // "YYYY-MM-DD" — exclusive end (next scan date)
  tickers: string[]
}

export interface BacktestStats {
  total_return: number
  cagr: number
  volatility: number
  sharpe: number
  max_drawdown: number
  info_ratio: number
  win_rate: number
}

export interface BacktestBundle {
  error?: string
  version?: number
  chart: { date: string; portfolio: number; benchmark: number }[]
  holdings?: BacktestHolding[]
  stats: BacktestStats
}

export interface BacktestResult {
  date: string
  portfolio: number
  benchmark: number
}

export interface ModelPortfolios {
  max_sharpe: Record<string, number>
  min_volatility: Record<string, number>
  risk_parity?: Record<string, number>
}

export interface FactorExposure {
  Value: number
  Momentum: number
  Quality: number
  Low_Volatility: number
}

export interface FactorICMetric {
  factor: string
  ic_current: number | null
  ic_3m_rolling: number | null
  t_stat: number | null
  status: string
}

export interface ScenarioStressTest {
  event_name: string
  period: string
  benchmark_shock_pct: number
  simulated_portfolio_pct: number
  factor_resilience: string
}

export interface FactorStats {
  ic: number | null
  t: number | null
  days: number
  independent_periods: number
  first_half: number | null
  second_half: number | null
}

export interface FactorEvidence {
  id: string
  label: string
  group: string
  in_model: boolean
  meaning: string
  sector_neutral_ic_21?: number | null
  h21: FactorStats | null
  h63: FactorStats | null
  verdict: string
  adds_to_model?: { ic_gain: number | null; t: number | null; both_halves: boolean; passes: boolean }
}

export interface ChallengerSummary {
  label: string
  description: string
  live_ic_21: number | null
  challenger_ic_21: number | null
  ic_gain_full: number | null
  ic_gain_oos: number | null
  t_stat: number | null
  oos_positive: boolean
  live_top20_net: number | null
  challenger_top20_net: number | null
  mean_all_stocks: number | null
}

export interface FactorResearch {
  generated: string
  source: string
  span: { start: string; end: string; sessions: number; years: number }
  universe: { stocks: number; median_eligible: number }
  caveats?: string[]
  factors: FactorEvidence[]
  model?: Record<string, Partial<FactorStats> & {
    horizon: number
    top20?: { periods: number; mean_net_return: number; mean_nifty: number; mean_all_stocks: number; beat_nifty_share: number; positive_share: number; worst_period: number } | null
  }>
  challenger?: ChallengerSummary | null
  regime?: Record<string, { label: string; difference: number | null; t: number | null }>
}

export interface PaperPortfolio {
  version?: string
  rules: string
  inception: string
  through: string
  sessions: number
  return: number
  nifty_return: number
  universe_return?: number
  max_drawdown: number
  nifty_max_drawdown?: number
  universe_max_drawdown?: number
  annualized_vol?: number | null
  win_rate?: number | null
  sector_weights?: Record<string, number>
  last_review: string
  sessions_to_next_review: number
  cash_share: number
  holdings: { ticker: string; sector: string | null; rating_now: string | null; score_now: number | null; entry_date: string; entry_price: number; price: number; return: number; weight?: number }[]
  next_basket: { ratings_from: string; would_add: string[]; would_drop: string[]; tickers: string[] }
  chart: { date: string; portfolio: number; nifty: number; universe?: number; drawdown?: number; nifty_drawdown?: number }[]
}

export interface RatingChange { ticker: string; sector: string; from: string; to: string; steps: number; score: number | null; score_change: number | null }
export interface RatingChanges { date: string; compared_with: string; upgrades: RatingChange[]; downgrades: RatingChange[]; upgrade_count: number; downgrade_count: number }

export interface FundamentalEvidence {
  snapshot_dates: number
  matured_dates: number
  dates_required: number
  enough_history: boolean
  note: string
  inputs: { id: string; label: string; group: string; ic: number | null; dates: number; t: number | null; verdict: string }[]
}

export interface DataHealth {
  status: 'ok' | 'degraded'
  issues: string[]
  scan_time: string | null
  stocks: number
  requested: number | null
  eligible_pct: number | null
  inputs: { id: string; label: string; coverage: number; stocks: number; of: number; change: number | null }[]
  fields: { label: string; coverage: number | null }[]
  market_readings: { available: number | null; of: number; missing: string[] }
  price_check: { date: string; compared: number; mismatched: number; worst: { ticker: string; vendor: number; exchange: number; gap: number }[] } | null
  outliers?: { ticker: string; metric: string; value: number }[]
}

export interface TrackRecordRow {
  label: string
  scan_dates: number
  stocks_per_date: number
  mean_return: number
  nifty: number
  positive_share: number
  beat_nifty_share: number
}

export interface TrackRecordEra {
  version: string
  since: string
  until?: string
  horizons: Record<string, { scan_dates: number; independent_periods?: number; labels: TrackRecordRow[] }>
}

export interface TrackRecord {
  prices_through?: string
  current?: TrackRecordEra
  previous?: TrackRecordEra
}

export interface QuantData {
  efficient_frontier?: { volatility: number; return: number; sharpe: number }[]
  last_updated: string
  model_portfolios: {
    max_sharpe: Record<string, number>
    min_volatility: Record<string, number>
    risk_parity?: Record<string, number>
  }
  factor_exposures: {
    Value: number
    Momentum: number
    Quality: number
    Low_Volatility: number
  }
  factor_ic_monitor?: FactorICMetric[]
  scenario_stress_tests?: ScenarioStressTest[]
  market_regime?: {
    score: number
    scale?: [number, number]
    nifty_trend: string
    vix: number | null
    breadth: number | null
  }
  track_record?: TrackRecord | null
  portfolio?: PaperPortfolio | null
  rating_changes?: RatingChanges | null
  fundamental_evidence?: FundamentalEvidence | null
  factor_research?: FactorResearch | null
  sector_allocation?: Record<string, number>
  correlation_matrix?: {
    labels: string[]
    tickers?: string[]
    matrix: number[][]
  }
  // Legacy (factor_history-based, only ~25 data points)
  backtest: BacktestBundle
  backtest_long?: BacktestBundle
  // Walk-forward OHLCV-based backtests (full 2-year history)
  backtest_short_1y?: BacktestBundle
  backtest_short_6m?: BacktestBundle
  backtest_long_1y?:  BacktestBundle
  backtest_long_6m?:  BacktestBundle
}

// ---------------------------------------------------------------------------
// Custom on-demand backtest cache types
// ---------------------------------------------------------------------------

export interface BacktestRunMeta {
  slug: string          // "{model}-{horizon}-{as_of_date}" — also the filename key
  as_of_date: string   // "YYYY-MM-DD"
  model: 'short' | 'long'
  horizon: '1y' | '6m'
  created_at: string   // "YYYY-MM-DD HH:MM:SS"
  data_start: string
  data_end: string
  n_chart_pts: number
  stats: BacktestStats
}

export interface BacktestRunFull extends BacktestRunMeta {
  chart: { date: string; portfolio: number; benchmark: number }[]
  holdings: { from: string; to: string; tickers: string[] }[]
}

export interface BacktestRunIndex {
  runs: BacktestRunMeta[]
  exported_at: string
}

export interface ChartCandle {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  [key: string]: number | string | undefined
}

export interface ScoreHistoryItem {
  date: string
  model_version?: string | null
  composite: number
  composite_tech?: number
  composite_fund?: number
  tech: number
  fund: number
  research: number
}

// ---------------------------------------------------------------------------
// Interactive Strategy Builder & Backtest Sandbox types
// ---------------------------------------------------------------------------

export interface StrategyRuleConfig {
  name: string
  description?: string
  minPiotroski: number
  minRoe: number
  maxDebtEquity: number
  maxPe: number
  minMomentumRank: number
  minRsi: number
  maxRsi: number
  requireTrend50Sma: boolean
  requireVptSurge: boolean
  topN: number
  rebalanceDays: number
  weightingScheme: 'equal' | 'volatility_parity' | 'score_weighted'
  stopLossAtr: number // 0 for none, or 1.5, 2.0, 2.5, 3.0
  takeProfitPct: number // 0 for none, or 15, 25, 50
}

export interface StrategyTradeRecord {
  ticker: string
  entryDate: string
  exitDate: string
  entryPrice: number
  exitPrice: number
  returnPct: number
  holdingDays: number
  exitReason: 'Rebalance' | 'Stop-Loss' | 'Take-Profit' | 'End of Test'
}

export interface StrategyBacktestStats {
  totalReturn: number
  cagr: number
  annualVol: number
  sharpeRatio: number
  sortinoRatio: number
  calmarRatio: number
  maxDrawdown: number
  winRate: number
  profitFactor: number
  totalTrades: number
  avgTradeReturn: number
  benchmarkReturn: number
  benchmarkCagr: number
  alpha: number
  beta: number
}

export interface StrategyBacktestResult {
  message?: string
  config: StrategyRuleConfig
  chart: {
    date: string
    portfolio: number
    benchmark: number
    drawdown: number
    benchmarkDrawdown: number
  }[]
  stats: StrategyBacktestStats
  monthlyReturns: {
    year: number
    months: (number | null)[]
    total: number
  }[]
  alphaDecay: {
    horizonDays: number
    label: string
    excessReturnPct: number
    winRatePct: number
  }[]
  trades: StrategyTradeRecord[]
}

export interface StrategyHistory {
  dates: string[]
  benchmark: number[]
  prices: Record<string, Record<string, number>>
  factors: Record<string, DashboardData[]>
}
