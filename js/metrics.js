/* QuantLab Prime — Pure Analytics, Windowing, Regime & Decision-Score Engine
 * Zero DOM dependencies: shared directly by the browser UI and Node unit tests.
 */

export const PALETTE = {
  composite_holdings: "#0F3D5E",
  dual_momentum: "#D97706",
  momentum_12_1: "#1D6F9A",
  qvm_multifactor: "#0E8A7D",
  shareholder_yield: "#059669",
  ridge_factor_model: "#4338CA",
  sector_neutral_low_beta: "#0284C7",
  risk_adj_momentum: "#14B8A6",
  min_variance: "#2E7D32",
  inv_vol_risk_parity: "#64748B",
  mean_reversion: "#C2410C",
  equal_weight_universe: "#94A3B8",
  alpha_flagship_composite: "#B91C1C",
  george_hwang_52wk: "#9333EA",
  novy_marx_gp_rd: "#15803D",
  pead_8k_acceleration: "#DB2777",
  clenow_regression_trend: "#EA580C",
  minervini_stage2_vcp: "#A16207",
  macro_sector_leaders: "#0369A1",
  leveraged_factor_breadth: "#E11D48",
  leveraged_laggard_reversal: "#9F1239",
  leveraged_etf_conservative: "#F43F5E",
  leveraged_dual_regime_soxl_tqqq: "#BE185D",
  leveraged_vix_hysteresis_3x: "#EC4899",
  multi_taa_defensive: "#0D9488",
  core_sy_taa_overlay: "#047857",
  hybrid_sy_leveraged_alpha: "#1E3A8A",
  return_stacked_quality_2x: "#0F766E",
  hybrid_compounder_3x_rotation: "#1D4ED8",
  hybrid_compounder_3x_cash0: "#475569",
  hybrid_compounder_3x_garch: "#0891B2",
  hybrid_compounder_3x_garch_cash0: "#0E7490",
  dualmom_sector_3x_lowbeta: "#2563EB",
  dualmom_sector_3x_compounder: "#A21CAF",
  riskmetrics_qmj_3x: "#065F46",
  operating_leverage_compounders: "#16A34A",
  factor_momentum_meta: "#6366F1",
  quality_tbill_trend_overlay: "#0F766E",
  quality_gated_momentum_crash_guard: "#0369A1",
  multi_horizon_dual_momentum_tranched: "#B45309",
  defensive_qv_lowbeta_control: "#4D7C0F",
  sp500_tr: "#111827",
  voo_tr: "#BE123C",
  sp500_eq: "#4B5563",
  russell1000_tr: "#334155",
  sp500_price: "#6B7280",
  nasdaq_tr: "#7C3AED",
  nasdaq_price: "#A78BFA",
  __blend__: "#0284C7",
};

export const SHORT = {
  composite_holdings: "6-Sleeve Core Composite",
  dual_momentum: "Dual Momentum (Trend + Cash)",
  momentum_12_1: "Momentum 12–1M",
  qvm_multifactor: "Quality-Value-Momentum (QVM)",
  shareholder_yield: "Shareholder Yield",
  ridge_factor_model: "ML Ridge Factor Model",
  sector_neutral_low_beta: "Sector-Neutral Low-Beta",
  risk_adj_momentum: "Risk-Adjusted Momentum (FIP)",
  min_variance: "Minimum Variance",
  inv_vol_risk_parity: "Inverse-Vol Risk Parity",
  mean_reversion: "RSI Mean Reversion",
  equal_weight_universe: "Equal-Weight Universe (Baseline)",
  alpha_flagship_composite: "Alpha Flagship Ensemble",
  george_hwang_52wk: "52-Week High Anchoring",
  novy_marx_gp_rd: "Gross Profit + R&D",
  pead_8k_acceleration: "8-K Earnings Drift (PEAD)",
  clenow_regression_trend: "Clenow Regression Trend",
  minervini_stage2_vcp: "Minervini Stage-2 VCP",
  macro_sector_leaders: "Macro Sector Leaders",
  leveraged_factor_breadth: "3× SEC Breadth Barbell",
  leveraged_laggard_reversal: "3× Growth (TQQQ/TECL)",
  leveraged_etf_conservative: "2× Conservative (QLD/SSO)",
  leveraged_dual_regime_soxl_tqqq: "3× Tech/Semi + Gold/TMF",
  leveraged_vix_hysteresis_3x: "VIX-Gated 3× + Gold/TMF",
  multi_taa_defensive: "Multi-TAA Defensive",
  core_sy_taa_overlay: "Shareholder Yield + TAA",
  hybrid_sy_leveraged_alpha: "Shareholder Yield + 3× Barbell",
  return_stacked_quality_2x: "Return-Stacked Quality + 2×",
  hybrid_compounder_3x_rotation: "Hybrid Compounders + 3×",
  hybrid_compounder_3x_cash0: "Hybrid Compounders + 3× (0% Cash)",
  hybrid_compounder_3x_garch: "Hybrid Compounders + 3× (GARCH)",
  hybrid_compounder_3x_garch_cash0: "Hybrid 3× (GARCH, 0% Cash)",
  dualmom_sector_3x_lowbeta: "DualMom Sector 3× (Low-Beta)",
  dualmom_sector_3x_compounder: "DualMom Sector 3× (Compounder)",
  riskmetrics_qmj_3x: "QMJ-BAB + RiskMetrics 3×",
  operating_leverage_compounders: "Operating Leverage Compounders",
  factor_momentum_meta: "Factor Momentum Meta",
  quality_tbill_trend_overlay: "Quality Core + T-Bill Trend",
  quality_gated_momentum_crash_guard: "Quality Momentum + Crash Guard",
  multi_horizon_dual_momentum_tranched: "Tranched Dual Momentum",
  defensive_qv_lowbeta_control: "Defensive Quality-Value (Control)",
  sp500_tr: "S&P 500 TR (SPY)",
  voo_tr: "Vanguard S&P 500 (VOO)",
  sp500_eq: "S&P 500 EW (RSP)",
  russell1000_tr: "Russell 1000 (IWB)",
  sp500_price: "S&P 500 Price (^GSPC)",
  nasdaq_tr: "Nasdaq-100 TR (QQQ)",
  nasdaq_price: "Nasdaq Comp (^IXIC)",
};

export const METRIC_HELP = {
  score: "Decision Score (0–100): Return edge vs VOO/SPY & QQQ (25), Sharpe edge (25), Max DD reduction (20), Active Regime & Rolling 3Y consistency (20), and DSR + Anti-Leakage confidence (10). Higher is better.",
  cagr: "Compound Annual Growth Rate: annualized geometric wealth growth over the matched window, net of commissions, slippage, and market impact.",
  sharpe: "Sharpe Ratio: annualized excess return over 3-Month T-Bills (FRED DGS3MO) divided by annualized excess return volatility. >0.80 is strong for long-only US equities.",
  sortino: "Sortino Ratio: like Sharpe, but penalizes only downside volatility below T-bills rather than upside surges. Higher is better.",
  calmar: "Calmar Ratio: CAGR divided by |Max DD|. Measures annual return earned per unit of worst historical peak-to-trough loss (>0.50 is strong).",
  maxdd: "Maximum Drawdown (Max DD): worst peak-to-trough decline over the matched window. In non-contiguous quant regimes (Trend/VIX/Rates), measures conditional drawdown stress across stitched regime days.",
  dsr: "Deflated Sharpe Ratio (Bailey & López de Prado): probability (0–100%) that observed Sharpe exceeds the expected maximum noise Sharpe across all tested trials. ≥90% = strong statistical edge; <50% = watch for multiple-testing luck.",
  pbo: "Probability of Backtest Overfitting via Combinatorially Purged Cross-Validation (CPCV) with 21-day embargo. Lower is better (<25% low risk, 25–50% moderate, ≥50% high overfit risk).",
  wfe: "Walk-Forward Efficiency: ratio of Mean Out-of-Sample Sharpe to Mean In-Sample Sharpe across embargoed expanding folds (>0.65 indicates durable generalization).",
  cash: "Cash / Pre-Inception badge: marks periods where a strategy held ≥80% risk-free T-bills or before mandatory ETFs / SEC XBRL inputs were live. Excluded from active regime win-rate numerators and denominators.",
  inception: "Effective Start Date: earliest trading date where ALL mandatory tickers (e.g., TQQQ, SOXL, BIL, VEA) and SEC XBRL fundamental panels required by the strategy are live and warmed up. Benchmarks slice and dynamically rebase to $100 from this exact date.",
  rolling3y: "Active Regime Consistency & Rolling 3Y Hit Rate: share of active macro cycles and overlapping 3-year (756d) windows where the strategy beat SPY/VOO or QQQ on CAGR, Sharpe, and Max DD simultaneously.",
  hact: "Newey-West HAC t-statistic on Fama-French 5-Factor + Momentum annualized alpha. |t| ≥ 2.0 (p < 0.05) indicates statistically significant alpha unexplained by market, size, value, quality, or momentum factors.",
  ulcer: "Ulcer Index: root-mean-square depth of all drawdowns over the window; penalizes prolonged deep underwater stretches far more heavily than brief dips. Lower is better.",
  updown: "Up / Down Capture (%): percentage of benchmark gains captured during positive months (higher is better) vs. percentage of benchmark losses suffered during negative months (lower is better).",
  ir: "Information Ratio: annualized active return over the benchmark divided by Tracking Error. Measures consistency of benchmark-relative outperformance (>0.50 is strong).",
  mintrl: "Minimum Track Record Length (MinTRL, 95%): estimated years of live returns needed for the observed Sharpe ratio to be statistically distinguishable from zero at 95% confidence.",
  triplewin: "Triple-Win: beating the benchmark on all three pillars at once — higher CAGR, higher Sharpe, AND shallower Max DD.",
  backtrader: "Independent Backtrader Verification: cross-checks QuantLab's native vectorized engine against an event-driven Backtrader broker simulation using whole-share lots. 'CHECK' flags >100 bps CAGR drift (typically from daily-reset 3× ETF + integer-lot rounding).",
};

export const BOTTLENECK_LABELS = {
  margin_expansion_yoy: "Margin Exp.",
  revenue_growth_yoy: "Rev. Growth",
  earnings_event_ret: "8-K PEAD",
  gross_profit_to_assets: "GP / Assets",
  share_shrink_yoy: "Share Shrink",
  fcf_yield: "FCF Yield",
  op_margin: "Op. Margin",
};

export function bottleneckHumanLabel(key) {
  const k = String(key || "").trim();
  if (!k || k === "floor") return "";
  if (BOTTLENECK_LABELS[k]) return BOTTLENECK_LABELS[k];
  if (/^[A-Z0-9.-]{1,6}$/.test(k)) return k;
  return k
    .replace(/_yoy$/i, "")
    .replace(/_/g, " ")
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export const PARAM_LABELS = {
  top_n: "Top Holdings Count",
  lookback_days: "Lookback Window (Days)",
  skip_days: "Skip Recent Days",
  vol_window: "Volatility Window (Days)",
  trend_sma: "Trend SMA Window (Days)",
  core_weight: "Core Equity Sleeve Weight",
  etf_weight: "Leveraged ETF Sleeve Weight",
  target_vol: "Target Volatility",
  shock_ratio_cap: "Vol-Shock Cap Ratio",
  max_weight: "Max Single-Asset Weight",
  max_sector_weight: "Max Sector Weight",
  drift_threshold: "Rebalance Drift Band",
  rebalance_frequency: "Rebalance Cadence",
  garch_window: "GJR-GARCH Calibration Window",
  garch_refit_days: "GARCH Refit Interval (Days)",
  garch_gamma: "Asymmetric Crash Weight (γ)",
  vol_target_pct: "Annualized Vol Target (%)",
  crash_vol_threshold: "Crash Vol Brake Threshold",
  bear_vol_threshold: "Bear Vol Brake Threshold",
  quality_cutoff: "Quality Filter Percentile",
  hysteresis_band: "Hysteresis Buffer Band",
  n_tranches: "Overlapping Tranches",
  cash_yield: "3M T-Bill Cash Yield",
};

export function humanizeParamName(key) {
  const k = String(key || "").trim();
  if (!k) return "";
  if (PARAM_LABELS[k]) return PARAM_LABELS[k];
  return k
    .replace(/_/g, " ")
    .replace(/\b(sma|ema|rsi|vix|etf|garch|vol|dd|ytd|cagr|qqq|spy|tbill|pit|xbrl|fcf|roe|pb)\b/gi, (m) => m.toUpperCase())
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export const QUANT_SPECS = [
  { key: "trend_bull", short: "Bull >200d", label: "Bull (SPY>200SMA)", shift: 0, mask: 1, val: 0 },
  { key: "trend_bear", short: "Bear ≤200d", label: "Bear (SPY<=200SMA)", shift: 0, mask: 1, val: 1 },
  { key: "vol_low", short: "Low VIX", label: "Low Vol (VIX<15)", shift: 1, mask: 3, val: 0 },
  { key: "vol_norm", short: "Norm VIX", label: "Normal Vol (15-25)", shift: 1, mask: 3, val: 1 },
  { key: "vol_high", short: "High VIX", label: "High Vol (VIX>25)", shift: 1, mask: 3, val: 2 },
  { key: "rate_fall", short: "Rates ↓", label: "Falling Rates (-25bp)", shift: 3, mask: 3, val: 0 },
  { key: "rate_flat", short: "Rates →", label: "Flat Rates", shift: 3, mask: 3, val: 1 },
  { key: "rate_rise", short: "Rates ↑", label: "Rising Rates (+25bp)", shift: 3, mask: 3, val: 2 },
];

export const ETF_SECTOR_LABELS = {
  BIL: "ETF · T-Bills (Cash)",
  SHY: "ETF · Short Treasury",
  IEF: "ETF · Interm Treasury",
  TLT: "ETF · Long Treasury",
  TMF: "ETF · 3× Long Treasury",
  TIP: "ETF · TIPS Bonds",
  BND: "ETF · Total Bond",
  GLD: "ETF · Gold",
  UGL: "ETF · 2× Gold",
  SPY: "ETF · S&P 500",
  SSO: "ETF · 2× S&P 500",
  UPRO: "ETF · 3× S&P 500",
  QQQ: "ETF · Nasdaq-100",
  QLD: "ETF · 2× Nasdaq-100",
  TQQQ: "ETF · 3× Nasdaq-100",
  TECL: "ETF · 3× Technology",
  SOXL: "ETF · 3× Semiconductors",
  UDOW: "ETF · 3× Dow 30",
  FAS: "ETF · 3× Financials",
  TNA: "ETF · 3× Small-Cap",
  VEA: "ETF · Intl Developed",
  VWO: "ETF · Emerging Mkts",
};

export function formatSectorLabel(ticker, rawSector) {
  const sec = (rawSector || "").trim();
  if (sec && sec !== "Unknown" && sec !== "Other") return sec;
  const t = String(ticker || "").toUpperCase().trim();
  if (ETF_SECTOR_LABELS[t]) return ETF_SECTOR_LABELS[t];
  return sec || "Tactical ETF";
}

export const CASH_RET_EPS = 1e-5;
export const CASH_REGIME_THRESHOLD_PCT = 80.0;

export const fmtPct = (v, d = 2, sign = false) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  const n = Number(v);
  return `${sign && n > 0 ? "+" : ""}${n.toFixed(d)}%`;
};

export const fmtNum = (v, d = 2, sign = false) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  const n = Number(v);
  return `${sign && n > 0 ? "+" : ""}${n.toFixed(d)}`;
};

export const pctClass = (v) => (v > 0 ? "txt-pos" : v < 0 ? "txt-neg" : "");

export const escapeHtml = (str) =>
  String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function findStartIndex(dates, startYear, startDateOverride = null) {
  const target = startDateOverride || `${startYear}-01-01`;
  let lo = 0;
  let hi = dates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dates[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return Math.min(lo, Math.max(0, dates.length - 1));
}

export function buildLogDollarTicks(traces) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const tr of traces || []) {
    for (const raw of tr?.y || []) {
      const v = Number(raw);
      if (Number.isFinite(v) && v > 0) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= 0) return {};
  const vals = [];
  const text = [];
  const fmtTick = (n) => {
    if (n >= 1_000_000) return `$${+(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `$${+(n / 1_000).toFixed(n % 1000 === 0 ? 0 : 1)}K`;
    return `$${Math.round(n)}`;
  };
  const minPow = Math.max(-1, Math.floor(Math.log10(lo)));
  const maxPow = Math.min(8, Math.ceil(Math.log10(hi)));
  const mults = maxPow - minPow >= 3 ? [1, 2, 5] : [1, 2, 3, 5, 7];
  for (let p = minPow; p <= maxPow; p++) {
    const base = Math.pow(10, p);
    for (const m of mults) {
      const cand = m * base;
      if (cand >= lo * 0.88 && cand <= hi * 1.18) {
        vals.push(cand);
        text.push(fmtTick(cand));
      }
    }
  }
  const range = [Math.log10(Math.max(1e-3, lo * 0.90)), Math.log10(hi * 1.20)];
  if (vals.length < 3) return { type: "log", tickprefix: "$", tickformat: ",.0f", range };
  return { type: "log", tickmode: "array", tickvals: vals, ticktext: text, range };
}

export function computeSliceStats(eqArr, rfArr, startIdx, endIdx = null, includeSeries = false) {
  const nEnd = endIdx === null ? eqArr.length : Math.min(endIdx, eqArr.length);
  let firstValid = -1;
  for (let i = startIdx; i < nEnd; i++) {
    const v = eqArr[i];
    if (v !== null && v !== undefined && Number.isFinite(v) && v > 0) {
      firstValid = i;
      break;
    }
  }
  if (firstValid === -1) {
    return { valid: false, days: 0, coversStart: false };
  }

  const base = eqArr[firstValid];
  const rebased = includeSeries ? new Array(nEnd - startIdx).fill(null) : null;
  const drawdown = includeSeries ? new Array(nEnd - startIdx).fill(null) : null;

  let peak = base;
  let maxDd = 0;
  let sumDdSq = 0;
  let prev = base;
  let lastVal = base;
  let n = 0;
  let sumR = 0;
  let sumR2 = 0;
  let sumEx = 0;
  let sumEx2 = 0;
  let sumDownEx2 = 0;
  let cashDays = 0;

  if (includeSeries) {
    rebased[firstValid - startIdx] = 100.0;
    drawdown[firstValid - startIdx] = 0.0;
  }

  for (let i = firstValid + 1; i < nEnd; i++) {
    const v = eqArr[i];
    if (v === null || v === undefined || !Number.isFinite(v) || v <= 0) continue;
    const r = v / prev - 1.0;
    const rf = rfArr ? Number(rfArr[i] || 0) : 0;
    const ex = r - rf;

    n += 1;
    sumR += r;
    sumR2 += r * r;
    sumEx += ex;
    sumEx2 += ex * ex;
    if (ex < 0) sumDownEx2 += ex * ex;
    if (Math.abs(ex) <= CASH_RET_EPS) cashDays += 1;

    if (v > peak) peak = v;
    const dd = (v / peak - 1.0) * 100.0;
    if (dd < maxDd) maxDd = dd;
    sumDdSq += dd * dd;

    if (includeSeries) {
      rebased[i - startIdx] = (v / base) * 100.0;
      drawdown[i - startIdx] = dd;
    }
    prev = v;
    lastVal = v;
  }

  if (n < 15) {
    return { valid: false, days: n, coversStart: firstValid === startIdx };
  }

  const cagr = (Math.pow(lastVal / base, 252.0 / n) - 1.0) * 100.0;
  const meanR = sumR / n;
  const meanEx = sumEx / n;
  const varR = n > 1 ? Math.max(0, (sumR2 - n * meanR * meanR) / (n - 1)) : 0;
  const varEx = n > 1 ? Math.max(0, (sumEx2 - n * meanEx * meanEx) / (n - 1)) : 0;
  const vol = Math.sqrt(varR) * Math.sqrt(252.0) * 100.0;
  const exStd = Math.sqrt(varEx);
  const sh = exStd > 1e-12 ? (meanEx / exStd) * Math.sqrt(252.0) : 0.0;
  const downStd = Math.sqrt(sumDownEx2 / n);
  const sortino = downStd > 1e-12 ? (meanEx / downStd) * Math.sqrt(252.0) : 0.0;
  const calmar = Math.abs(maxDd) > 1e-6 ? cagr / Math.abs(maxDd) : 0.0;
  const ulcer = Math.sqrt(sumDdSq / n);
  const pctCash = (100.0 * cashDays) / n;

  return {
    valid: true,
    days: n,
    coversStart: firstValid <= startIdx + 5,
    firstValidIdx: firstValid,
    cagr: Number(cagr.toFixed(2)),
    sh: Number(sh.toFixed(3)),
    sortino: Number(sortino.toFixed(3)),
    calmar: Number(calmar.toFixed(3)),
    dd: Number(maxDd.toFixed(2)),
    ulcer: Number(ulcer.toFixed(2)),
    vol: Number(vol.toFixed(2)),
    pct_cash: Number(pctCash.toFixed(1)),
    is_cash: pctCash >= CASH_REGIME_THRESHOLD_PCT,
    rebased,
    drawdown,
  };
}

export function computeNonContigStats(eqArr, rfArr, indices) {
  const validR = [];
  const validRf = [];
  for (let k = 0; k < indices.length; k++) {
    const i = indices[k];
    if (i <= 0 || i >= eqArr.length) continue;
    const p = eqArr[i - 1];
    const c = eqArr[i];
    if (p > 0 && c > 0 && Number.isFinite(p) && Number.isFinite(c)) {
      validR.push(c / p - 1.0);
      validRf.push(rfArr ? Number(rfArr[i] || 0) : 0);
    }
  }
  const n = validR.length;
  if (n < 20) return { valid: false, days: n };

  let wealth = 1.0;
  let peak = 1.0;
  let maxDd = 0.0;
  let sumEx = 0.0;
  let sumEx2 = 0.0;
  let cashDays = 0;
  for (let i = 0; i < n; i++) {
    const r = validR[i];
    const ex = r - validRf[i];
    wealth *= 1.0 + r;
    if (wealth > peak) peak = wealth;
    const dd = peak > 0 ? (wealth / peak - 1.0) * 100.0 : 0.0;
    if (dd < maxDd) maxDd = dd;
    sumEx += ex;
    sumEx2 += ex * ex;
    if (Math.abs(ex) <= CASH_RET_EPS) cashDays += 1;
  }
  const cagr = wealth <= 0 ? -100.0 : (Math.pow(wealth, 252.0 / n) - 1.0) * 100.0;
  const meanEx = sumEx / n;
  const varEx = n > 1 ? Math.max(0, (sumEx2 - n * meanEx * meanEx) / (n - 1)) : 0;
  const exStd = Math.sqrt(varEx);
  const sh = exStd > 1e-12 ? (meanEx / exStd) * Math.sqrt(252.0) : 0.0;
  const pctCash = (100.0 * cashDays) / n;

  return {
    valid: true,
    days: n,
    cagr: Number(cagr.toFixed(2)),
    sh: Number(sh.toFixed(3)),
    dd: Number(maxDd.toFixed(2)),
    pct_cash: Number(pctCash.toFixed(1)),
    is_cash: pctCash >= CASH_REGIME_THRESHOLD_PCT,
  };
}

export function tripleWin(st, bm) {
  if (!st?.valid || !bm?.valid || st.is_cash || st.is_pre_inception) {
    return { isTriple: false, score3: 0, beatsCagr: false, beatsSh: false, beatsDd: false };
  }
  const beatsCagr = st.cagr > bm.cagr;
  const beatsSh = st.sh > bm.sh;
  const beatsDd = Math.abs(st.dd) < Math.abs(bm.dd);
  const score3 = (beatsCagr ? 1 : 0) + (beatsSh ? 1 : 0) + (beatsDd ? 1 : 0);
  return { isTriple: score3 === 3, score3, beatsCagr, beatsSh, beatsDd };
}

export function computeDecisionScore(
  st,
  spy,
  qqq,
  activeRegimeWinPct,
  r3Spy3wPct,
  r3Qqq3wPct,
  dsrPct,
  leakagePassed = true
) {
  if (!st?.valid || !spy?.valid || !qqq?.valid) return 0.0;
  const norm = (val, lo, hi) => (hi <= lo ? 0 : Math.max(0, Math.min(1, (val - lo) / (hi - lo))));

  const pRet = 15.0 * norm(st.cagr - spy.cagr, -4.0, 6.0) + 10.0 * norm(st.cagr - qqq.cagr, -6.0, 4.0);
  const pSh = 15.0 * norm(st.sh - spy.sh, -0.25, 0.25) + 10.0 * norm(st.sh - qqq.sh, -0.25, 0.25);
  const ddRedSpy = Math.abs(spy.dd) - Math.abs(st.dd);
  const ddRedQqq = Math.abs(qqq.dd) - Math.abs(st.dd);
  const pDd = 12.0 * norm(ddRedSpy, -12.0, 12.0) + 8.0 * norm(ddRedQqq, -10.0, 15.0);
  const r3Blend = 0.65 * (r3Spy3wPct || 0) + 0.35 * (r3Qqq3wPct || 0);
  const pReg = 12.0 * norm(activeRegimeWinPct || 0, 0.0, 75.0) + 8.0 * norm(r3Blend, 0.0, 45.0);
  const pConf = 8.0 * norm(dsrPct || 0, 0.0, 100.0) + (leakagePassed ? 2.0 : 0.0);

  return Number(Math.max(0, Math.min(100, pRet + pSh + pDd + pReg + pConf)).toFixed(1));
}

export function computeRolling3Y(eq, spyEq, qqqEq, rf, startIdx, windowDays = 756, stepDays = 21) {
  const nTotal = eq.length;
  if (nTotal - startIdx <= windowDays) return { n_windows: 0 };
  let nW = 0;
  let sC = 0, sSh = 0, sDd = 0, s3 = 0;
  let qC = 0, qSh = 0, qDd = 0, q3 = 0, b3 = 0;
  for (let i = startIdx; i < nTotal - windowDays; i += stepDays) {
    const st = computeSliceStats(eq, rf, i, i + windowDays, false);
    if (!st.valid || st.is_cash) continue;
    const bs = computeSliceStats(spyEq, rf, i, i + windowDays, false);
    const bq = computeSliceStats(qqqEq, rf, i, i + windowDays, false);
    if (!bs.valid || !bq.valid) continue;
    nW += 1;
    const wsC = st.cagr > bs.cagr;
    const wsSh = st.sh > bs.sh;
    const wsDd = Math.abs(st.dd) < Math.abs(bs.dd);
    const wqC = st.cagr > bq.cagr;
    const wqSh = st.sh > bq.sh;
    const wqDd = Math.abs(st.dd) < Math.abs(bq.dd);
    if (wsC) sC++;
    if (wsSh) sSh++;
    if (wsDd) sDd++;
    if (wsC && wsSh && wsDd) s3++;
    if (wqC) qC++;
    if (wqSh) qSh++;
    if (wqDd) qDd++;
    if (wqC && wqSh && wqDd) q3++;
    if (wsC && wsSh && wsDd && wqC && wqSh && wqDd) b3++;
  }
  if (nW === 0) return { n_windows: 0 };
  const pct = (x) => Number(((100.0 * x) / nW).toFixed(1));
  return {
    n_windows: nW,
    spy_cagr_pct: pct(sC),
    spy_sh_pct: pct(sSh),
    spy_dd_pct: pct(sDd),
    spy_3w_pct: pct(s3),
    qqq_cagr_pct: pct(qC),
    qqq_sh_pct: pct(qSh),
    qqq_dd_pct: pct(qDd),
    qqq_3w_pct: pct(q3),
    both_3w_pct: pct(b3),
  };
}

export function computeEqualWeightBlend(study, sids, startIdx) {
  if (!sids || sids.length < 2) return null;
  const dates = study.series_meta.dates;
  const rf = study.series_meta.rf_daily;
  const nTotal = dates.length;
  const eqs = sids.map((sid) => study.strategies[sid]?.series?.equity_100).filter(Boolean);
  if (eqs.length < 2) return null;

  const fullEq = new Array(nTotal).fill(100.0);
  let val = 100.0;
  for (let i = 1; i < nTotal; i++) {
    let sumR = 0;
    let cnt = 0;
    for (let j = 0; j < eqs.length; j++) {
      const p = eqs[j][i - 1];
      const c = eqs[j][i];
      if (p > 0 && c > 0) {
        sumR += c / p - 1.0;
        cnt += 1;
      }
    }
    const r = cnt > 0 ? sumR / cnt : 0;
    val *= 1.0 + r;
    fullEq[i] = val;
  }

  const slice = computeSliceStats(fullEq, rf, startIdx, null, true);
  const codes = study.series_meta.regime_codes || [];
  const macroList = study.series_meta.regime_schema?.macro_regimes || [];
  const macro = macroList.map((m, idx) => {
    const idxs = [];
    for (let i = startIdx; i < nTotal; i++) {
      if (((codes[i] >> 5) & 7) === idx) idxs.push(i);
    }
    if (idxs.length < 20) return { valid: false, days: idxs.length };
    return computeSliceStats(fullEq, rf, idxs[0], idxs[idxs.length - 1] + 1, false);
  });

  const quant = {};
  for (const qs of QUANT_SPECS) {
    const idxs = [];
    for (let i = Math.max(1, startIdx); i < nTotal; i++) {
      if (((codes[i] >> qs.shift) & qs.mask) === qs.val) idxs.push(i);
    }
    quant[qs.key] = computeNonContigStats(fullEq, rf, idxs);
  }

  const spyEq = study.benchmarks.sp500_tr.series.equity_100;
  const qqqEq = study.benchmarks.nasdaq_tr.series.equity_100;
  const r3 = computeRolling3Y(fullEq, spyEq, qqqEq, rf, startIdx);

  return {
    sids: [...sids],
    label: `EW Blend (${sids.length})`,
    fullEq,
    stats: slice,
    macro,
    quant,
    r3,
  };
}

export function buildWindowSnapshot(study, startYear, startDateOverride = null) {
  const dates = study.series_meta.dates;
  const rf = study.series_meta.rf_daily;
  const codes = study.series_meta.regime_codes || [];
  const macroList = study.series_meta.regime_schema?.macro_regimes || [];
  const startIdx = findStartIndex(dates, startYear, startDateOverride);
  const startDate = dates[startIdx];
  const endDate = dates[dates.length - 1];
  const nTotal = dates.length;
  const windowDays = Math.max(1, nTotal - startIdx);

  const benchmarks = {};
  for (const [bk, bobj] of Object.entries(study.benchmarks)) {
    const eq = bobj.series.equity_100;
    benchmarks[bk] = computeSliceStats(eq, rf, startIdx, null, true);
  }

  // Use VOO as primary S&P benchmark when VOO covers the selected window, else SPY
  const spPrimaryKey = benchmarks.voo_tr?.coversStart ? "voo_tr" : "sp500_tr";
  const bmSp = benchmarks[spPrimaryKey];
  const bmSpy = benchmarks.sp500_tr;
  const bmQqq = benchmarks.nasdaq_tr;

  // Build window-sliced benchmark macro & quant arrays
  const spyEq = study.benchmarks.sp500_tr.series.equity_100;
  const qqqEq = study.benchmarks.nasdaq_tr.series.equity_100;

  const macroRanges = macroList.map((m, mIdx) => {
    let first = -1, last = -1;
    for (let i = startIdx; i < nTotal; i++) {
      if (((codes[i] >> 5) & 7) === mIdx) {
        if (first === -1) first = i;
        last = i;
      }
    }
    const inWindow = first !== -1 && last - first >= 19;
    return { ...m, index: mIdx, first, last, inWindow };
  });

  const quantIdxs = {};
  for (const qs of QUANT_SPECS) {
    const arr = [];
    for (let i = Math.max(1, startIdx); i < nTotal; i++) {
      if (((codes[i] >> qs.shift) & qs.mask) === qs.val) arr.push(i);
    }
    quantIdxs[qs.key] = arr;
  }

  const bmMacroSpy = macroRanges.map((mr) =>
    mr.inWindow ? computeSliceStats(spyEq, rf, mr.first, mr.last + 1, false) : { valid: false, days: 0 }
  );
  const bmMacroQqq = macroRanges.map((mr) =>
    mr.inWindow ? computeSliceStats(qqqEq, rf, mr.first, mr.last + 1, false) : { valid: false, days: 0 }
  );
  const bmQuantSpy = {};
  const bmQuantQqq = {};
  for (const qs of QUANT_SPECS) {
    bmQuantSpy[qs.key] = computeNonContigStats(spyEq, rf, quantIdxs[qs.key]);
    bmQuantQqq[qs.key] = computeNonContigStats(qqqEq, rf, quantIdxs[qs.key]);
  }

  const isPostVooExact = startDate === "2010-09-10";
  const isFullExact = startIdx === 0;
  const leakageDetails = study.leakage_summary?.details || {};

  const strategies = {};
  for (const [sid, sdata] of Object.entries(study.strategies)) {
    const eq = sdata.series.equity_100;
    const st = computeSliceStats(eq, rf, startIdx, null, true);
    const meta = sdata.meta_v2 || {};
    const firstActiveIdx = meta.first_active_idx ?? 0;
    const dataCompleteDate = meta.effective_start_date || meta.data_complete_date || "2000-01-03";
    const dataCompleteIdx = meta.effective_start_idx ?? meta.data_complete_idx ?? findStartIndex(dates, 2000, dataCompleteDate);
    const effectiveStartIdx = Math.max(firstActiveIdx, dataCompleteIdx);
    const matchStartIdx = Math.max(startIdx, dataCompleteIdx);
    const isMatchedSlice = matchStartIdx > startIdx;
    const matchedStartDate = dates[matchStartIdx] || startDate;
    const inactiveDaysInWindow = Math.max(0, effectiveStartIdx - startIdx);
    const pctInactiveInWindow = (100.0 * inactiveDaysInWindow) / windowDays;
    const isPartialHistory = pctInactiveInWindow > 20.0;

    // Slice benchmarks strictly to [matchStartIdx, nTotal) when the strategy starts after windowStart
    const spEqArr = study.benchmarks?.[spPrimaryKey]?.series?.equity_100 || spyEq;
    const bmSpMatched = isMatchedSlice
      ? computeSliceStats(spEqArr, rf, matchStartIdx, null, false)
      : bmSp;
    const bmQqqMatched = isMatchedSlice
      ? computeSliceStats(qqqEq, rf, matchStartIdx, null, false)
      : bmQqq;

    // Macro regimes (reuse precomputed full macro slice when exact full cycle is inside window)
    const preMacro = sdata.regimes_v2?.macro || [];
    const macro = macroRanges.map((mr, i) => {
      if (!mr.inWindow) return { valid: false, days: 0 };
      const isPreInc = Boolean(mr.end < dataCompleteDate);
      if (preMacro[i] && mr.first === findStartIndex(dates, 2000, mr.start)) {
        return isPreInc && !preMacro[i].is_pre_inception ? { ...preMacro[i], is_pre_inception: true } : preMacro[i];
      }
      const computed = computeSliceStats(eq, rf, mr.first, mr.last + 1, false);
      if (isPreInc) computed.is_pre_inception = true;
      return computed;
    });

    let macroActive = 0, macroWinsSpy = 0, macroWinsQqq = 0, macroWinsBoth = 0;
    for (let i = 0; i < macroRanges.length; i++) {
      if (!macroRanges[i].inWindow) continue;
      const ms = macro[i];
      if (!ms?.valid || ms.is_cash || ms.is_pre_inception) continue;
      macroActive += 1;
      const ws = tripleWin(ms, bmMacroSpy[i]).isTriple;
      const wq = tripleWin(ms, bmMacroQqq[i]).isTriple;
      if (ws) macroWinsSpy += 1;
      if (wq) macroWinsQqq += 1;
      if (ws && wq) macroWinsBoth += 1;
    }

    // Quant regimes (reuse precomputed when exact post_voo or full, else compute live)
    let quant = {};
    if (isPostVooExact && sdata.regimes_v2?.quant_post_voo) {
      quant = sdata.regimes_v2.quant_post_voo;
    } else if (isFullExact && sdata.regimes_v2?.quant_full) {
      quant = sdata.regimes_v2.quant_full;
    } else {
      for (const qs of QUANT_SPECS) {
        quant[qs.key] = computeNonContigStats(eq, rf, quantIdxs[qs.key].filter((idx) => idx >= matchStartIdx));
      }
    }

    // Rolling 3Y hit rates
    let r3 = { n_windows: 0 };
    if (isPostVooExact && sdata.regimes_v2?.rolling_3y_post_voo) {
      r3 = sdata.regimes_v2.rolling_3y_post_voo;
    } else if (isFullExact && sdata.regimes_v2?.rolling_3y_full) {
      r3 = sdata.regimes_v2.rolling_3y_full;
    } else if (nTotal - matchStartIdx > 756) {
      r3 = computeRolling3Y(eq, spyEq, qqqEq, rf, matchStartIdx);
    }

    const activeRegWinPct = macroActive > 0 ? (100.0 * (0.5 * macroWinsSpy + 0.5 * macroWinsQqq)) / macroActive : 0.0;
    const dsrPct = Number(sdata.overfitting?.dsr?.dsr_pct ?? 0);
    const leakOk = Boolean(leakageDetails[sid]?.all_passed ?? true);
    const decisionScore = computeDecisionScore(
      st,
      bmSpMatched,
      bmQqqMatched,
      activeRegWinPct,
      r3.spy_3w_pct || 0,
      r3.qqq_3w_pct || 0,
      dsrPct,
      leakOk
    );

    const twSp = tripleWin(st, bmSpMatched);
    const twQqq = tripleWin(st, bmQqqMatched);

    strategies[sid] = {
      sid,
      stats: st,
      meta,
      isPartialHistory,
      isMatchedSlice,
      matchStartIdx,
      matchedStartDate,
      bottleneckInput: meta.bottleneck_input || "floor",
      bottleneckKind: meta.bottleneck_kind || "floor",
      bmSpMatched,
      bmQqqMatched,
      pctInactiveInWindow: Number(pctInactiveInWindow.toFixed(1)),
      macro,
      macroActive,
      macroWinsSpy,
      macroWinsQqq,
      macroWinsBoth,
      activeRegWinPct: Number(activeRegWinPct.toFixed(1)),
      quant,
      r3,
      dsrPct,
      leakOk,
      decisionScore,
      twSp,
      twQqq,
      twBoth: twSp.isTriple && twQqq.isTriple,
      dCagrSp: st.valid && bmSpMatched.valid ? Number((st.cagr - bmSpMatched.cagr).toFixed(2)) : null,
      dCagrQqq: st.valid && bmQqqMatched.valid ? Number((st.cagr - bmQqqMatched.cagr).toFixed(2)) : null,
      dShSp: st.valid && bmSpMatched.valid ? Number((st.sh - bmSpMatched.sh).toFixed(3)) : null,
      dDdSp: st.valid && bmSpMatched.valid ? Number((Math.abs(bmSpMatched.dd) - Math.abs(st.dd)).toFixed(2)) : null,
    };
  }

  return {
    startIdx,
    startDate,
    endDate,
    dates: dates.slice(startIdx),
    spPrimaryKey,
    benchmarks,
    bmSp,
    bmSpy,
    bmQqq,
    macroRanges,
    bmMacroSpy,
    bmMacroQqq,
    bmQuantSpy,
    bmQuantQqq,
    strategies,
  };
}

export function selectTop3Verdicts(snap, includeLate = false) {
  const pool = Object.values(snap.strategies).filter(
    (s) => s.stats.valid && (includeLate || !s.isPartialHistory)
  );
  if (!pool.length) return [];

  const spDd = Math.abs(snap.bmSp.dd);
  const spCagr = snap.bmSp.cagr;
  const spSh = snap.bmSp.sh;
  const qqqDd = Math.abs(snap.bmQqq.dd);

  // 1. All-Weather / Balanced Leader: highest Decision Score with controlled drawdown
  const balancedPool = pool
    .filter((s) => Math.abs(s.stats.dd) <= spDd + 6.0)
    .sort((a, b) => b.decisionScore - a.decisionScore || b.stats.sh - a.stats.sh);
  const pick1 = balancedPool[0] || [...pool].sort((a, b) => b.decisionScore - a.decisionScore)[0];

  // 2. Defensive Core Anchor: highest Sharpe among strong drawdown-cutters (>=12% shallower DD than S&P)
  const defPool = pool
    .filter((s) => s.sid !== pick1?.sid && Math.abs(s.stats.dd) < spDd * 0.88 && s.stats.cagr >= spCagr - 3.0)
    .sort((a, b) => b.stats.sh - a.stats.sh || Math.abs(a.stats.dd) - Math.abs(b.stats.dd));
  const pick2 =
    defPool[0] ||
    pool
      .filter((s) => s.sid !== pick1?.sid)
      .sort((a, b) => Math.abs(a.stats.dd) - Math.abs(b.stats.dd))[0];

  // 3. Growth / Alpha Engine: highest CAGR with Sharpe >= S&P Sharpe and DD <= QQQ DD + 12pp
  const growthPool = pool
    .filter(
      (s) =>
        s.sid !== pick1?.sid &&
        s.sid !== pick2?.sid &&
        s.stats.sh >= spSh - 0.03 &&
        Math.abs(s.stats.dd) <= qqqDd + 12.0
    )
    .sort((a, b) => b.stats.cagr - a.stats.cagr || b.decisionScore - a.decisionScore);
  const pick3 =
    growthPool[0] ||
    pool
      .filter((s) => s.sid !== pick1?.sid && s.sid !== pick2?.sid)
      .sort((a, b) => b.stats.cagr - a.stats.cagr)[0];

  const maxPoolSh = Math.max(...pool.map((s) => s.stats.sh ?? -99));
  const minPoolDd = Math.min(...pool.map((s) => Math.abs(s.stats.dd ?? 999)));
  const maxPoolCagr = Math.max(...pool.map((s) => s.stats.cagr ?? -999));

  const tag1 = "Top Decision Score";
  const tag2 = pick2
    ? pick2.stats.sh >= maxPoolSh - 0.005 && Math.abs(pick2.stats.dd) <= minPoolDd + 0.5
      ? "Lowest DD · Top Sharpe"
      : pick2.stats.sh >= maxPoolSh - 0.005
      ? "Top Sharpe · Low DD"
      : Math.abs(pick2.stats.dd) <= minPoolDd + 0.5
      ? "Shallowest Drawdown"
      : "Capital Preservation"
    : "Capital Preservation";
  const tag3 = pick3
    ? pick3.stats.cagr >= maxPoolCagr - 0.1
      ? "Highest CAGR"
      : "High-CAGR Alpha"
    : "High-CAGR Alpha";

  return [
    pick1 ? { role: "All-Weather Leader", tag: tag1, item: pick1 } : null,
    pick2 ? { role: "Defensive Anchor", tag: tag2, item: pick2 } : null,
    pick3 ? { role: "Growth / Alpha Engine", tag: tag3, item: pick3 } : null,
  ].filter(Boolean);
}

export function getFilteredStrategies(snap, study, opts) {
  const { cohort = "family_leaders", chips = {}, includeLate = false, searchQuery = "" } = opts;
  const all = Object.values(snap.strategies).filter((s) => s.stats.valid);
  const q = String(searchQuery || "").trim().toLowerCase();

  // Determine active chips
  const anyChip = Object.values(chips).some(Boolean);
  let pool = all;
  if (!q && !includeLate && (cohort === "full_history" || snap.startDate < "2010-05-03")) {
    pool = all.filter((s) => !s.isPartialHistory);
  }

  if (!q && cohort === "full_history") {
    pool = all.filter((s) => s.meta.is_full_history && (!s.isPartialHistory || includeLate));
  }

  if (q) {
    pool = all.filter((s) => {
      const hay = [
        s.sid,
        SHORT[s.sid] || "",
        s.meta?.family_label || "",
        s.meta?.family_short || "",
        study.strategies?.[s.sid]?.strategy_name || "",
        study.strategies?.[s.sid]?.category || "",
        study.strategies?.[s.sid]?.description || "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  if (anyChip || cohort === "qualified") {
    pool = pool.filter((s) => {
      if (chips.beatSpyCagr && !(s.stats.cagr > snap.bmSp.cagr)) return false;
      if (chips.beatQqqCagr && !(s.stats.cagr > snap.bmQqq.cagr)) return false;
      if (chips.beatSpySh && !(s.stats.sh > snap.bmSp.sh)) return false;
      if (chips.beatQqqSh && !(s.stats.sh > snap.bmQqq.sh)) return false;
      if (chips.beatSpyDd && !(Math.abs(s.stats.dd) < Math.abs(snap.bmSp.dd))) return false;
      if (chips.beatQqqDd && !(Math.abs(s.stats.dd) < Math.abs(snap.bmQqq.dd))) return false;
      if (chips.regime50 && !(s.activeRegWinPct >= 50.0)) return false;
      return true;
    });
    return pool.sort((a, b) => b.decisionScore - a.decisionScore);
  }

  if (q) {
    return pool.sort((a, b) => b.decisionScore - a.decisionScore);
  }

  if (cohort === "family_leaders") {
    const families = study.canonical_families || [];
    const leaders = [];
    for (const fam of families) {
      const members = pool
        .filter((s) => s.meta.family_id === fam.id)
        .sort((a, b) => b.decisionScore - a.decisionScore);
      if (members.length) leaders.push(members[0]);
    }
    return leaders.sort((a, b) => b.decisionScore - a.decisionScore);
  }

  return pool.sort((a, b) => b.decisionScore - a.decisionScore);
}
