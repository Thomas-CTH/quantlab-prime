/* QuantLab Interactive Research Dashboard */
"use strict";

const PALETTE = {
  composite_holdings: "#0F3D5E",
  multi_strategy_blend: "#0F3D5E",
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
  operating_leverage_compounders: "#16A34A",
  factor_momentum_meta: "#6366F1",
  sp500_tr: "#111827",
  voo_tr: "#BE123C",
  sp500_eq: "#4B5563",
  russell1000_tr: "#334155",
  sp500_price: "#6B7280",
  nasdaq_tr: "#7C3AED",
  nasdaq_price: "#A78BFA",
};

const SHORT = {
  composite_holdings: "Composite (6-Sleeve)",
  multi_strategy_blend: "Multi-Strategy Blend",
  dual_momentum: "Dual Momentum",
  momentum_12_1: "Momentum 12-1M",
  qvm_multifactor: "QVM Multi-Factor",
  shareholder_yield: "Shareholder Yield",
  ridge_factor_model: "ML Ridge Factor",
  sector_neutral_low_beta: "Low-Beta Quality",
  risk_adj_momentum: "Risk-Adj Mom (FIP)",
  min_variance: "Min Variance (LW)",
  inv_vol_risk_parity: "Inv-Vol Risk Parity",
  mean_reversion: "Mean Reversion (RSI)",
  equal_weight_universe: "Equal-Wt Universe",
  alpha_flagship_composite: "Alpha Flagship Ensemble",
  george_hwang_52wk: "52-Week High (George-Hwang)",
  novy_marx_gp_rd: "GP + R&D Compounders",
  pead_8k_acceleration: "PEAD 8-K",
  clenow_regression_trend: "Clenow Regression Trend",
  minervini_stage2_vcp: "Minervini Stage-2 VCP",
  macro_sector_leaders: "Macro Sector Leaders",
  leveraged_factor_breadth: "3x Breadth Barbell",
  leveraged_laggard_reversal: "3x Growth (TQQQ/TECL)",
  leveraged_etf_conservative: "2x Conservative (QLD/SSO)",
  leveraged_dual_regime_soxl_tqqq: "3x Tech/Semi + Gold/TMF",
  leveraged_vix_hysteresis_3x: "75/25 3x + Gold/TMF",
  multi_taa_defensive: "Multi-TAA (HAA+VAA+ADM)",
  core_sy_taa_overlay: "Core SY + Multi-TAA (1x)",
  hybrid_sy_leveraged_alpha: "Hybrid SY + 3x Barbell",
  return_stacked_quality_2x: "Return-Stacked Qual + 2x/3x",
  hybrid_compounder_3x_rotation: "Hybrid Compounders + 3x",
  operating_leverage_compounders: "Op-Leverage Compounders",
  factor_momentum_meta: "Factor-Momentum Meta",
  sp500_tr: "S&P 500 TR (SPY)",
  voo_tr: "Vanguard S&P 500 (VOO)",
  sp500_eq: "S&P 500 EW (RSP)",
  russell1000_tr: "Russell 1000 (IWB)",
  sp500_price: "S&P 500 Price (^GSPC)",
  nasdaq_tr: "Nasdaq-100 TR (QQQ)",
  nasdaq_price: "Nasdaq Comp (^IXIC)",
};

const PLOTLY_CFG = { responsive: true, displaylogo: false, modeBarButtonsToRemove: ["lasso2d", "select2d"] };

const BASE_LAYOUT = {
  font: { family: "Inter, -apple-system, sans-serif", size: 11.5, color: "#334155" },
  paper_bgcolor: "#FFFFFF",
  plot_bgcolor: "#FAFBFC",
  margin: { t: 24, r: 20, b: 44, l: 58 },
  xaxis: { gridcolor: "#E2E8F0", linecolor: "#CBD5E1", zeroline: false },
  yaxis: { gridcolor: "#E2E8F0", linecolor: "#CBD5E1", zeroline: false },
  legend: { orientation: "h", y: -0.22, x: 0, font: { size: 11 } },
  hovermode: "x unified",
};

let STUDY = null;
const WINDOW_CACHE = {};

const primaryId = () => {
  const top3 = STUDY?.top_3_strategies || [];
  if (top3.length && STUDY?.strategies?.[top3[0]]) return top3[0];
  for (const k of ["return_stacked_quality_2x", "hybrid_compounder_3x_rotation", "hybrid_sy_leveraged_alpha", "alpha_flagship_composite", "composite_holdings"]) {
    if (STUDY?.strategies?.[k]) return k;
  }
  return Object.keys(STUDY.strategies)[0];
};

let STATE = {
  tab: "overview",
  eqScale: "log",
  benchOverlay: "tr",
  period: "window",
  startYear: 2000,
  minYear: 2000,
  maxYear: 2025,
  endYear: 2026,
  filterOutperform: true,
  filterMode: "either", // "either" (SPY or VOO), "spy", "voo", "gspc"
  sortCol: "cagr_pct",
  sortDir: "desc",
  ddStrategy: "composite_holdings",
  ddBench: "sp500_tr",
  bmBench: "sp500_tr",
  regimeStrategy: "composite_holdings",
  heatmapStrategy: "momentum_12_1",
  wfoFoldStrategy: "momentum_12_1",
  execStrategy: "dual_momentum",
};

const fmtPct = (v, d = 2, sign = false) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  const n = Number(v);
  return `${sign && n > 0 ? "+" : ""}${n.toFixed(d)}%`;
};
const fmtNum = (v, d = 2) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  return Number(v).toFixed(d);
};
const pctClass = (v) => (v > 0 ? "txt-pos" : v < 0 ? "txt-neg" : "");

function getViewportTier() {
  const w = window.innerWidth || 1280;
  if (w <= 640) return "phone";
  if (w <= 1024) return "tablet";
  return "desktop";
}

let STATIC_MODE = false;
let STATIC_BLOTTERS = null;
let STATIC_DOSSIERS = null;

function mergeLayout(overrides) {
  const tier = getViewportTier();
  const isPhone = tier === "phone";
  const isTablet = tier === "tablet";
  const baseMargin = isPhone
    ? { t: 18, r: 10, b: 64, l: 44 }
    : isTablet
      ? { t: 22, r: 16, b: 56, l: 52 }
      : BASE_LAYOUT.margin;
  const ovMargin = overrides.margin || {};
  const finalMargin = isPhone
    ? {
        t: Math.min(ovMargin.t ?? baseMargin.t, 28),
        r: Math.min(ovMargin.r ?? baseMargin.r, 38),
        b: Math.min(ovMargin.b ?? baseMargin.b, 92),
        l: Math.min(ovMargin.l ?? baseMargin.l, 56),
      }
    : { ...baseMargin, ...ovMargin };

  const legendBase = isPhone
    ? { orientation: "h", y: -0.26, x: 0, font: { size: 9.5 } }
    : isTablet
      ? { orientation: "h", y: -0.22, x: 0, font: { size: 10.5 } }
      : BASE_LAYOUT.legend;

  return {
    ...BASE_LAYOUT,
    font: { ...BASE_LAYOUT.font, size: isPhone ? 10 : isTablet ? 11 : 11.5 },
    ...overrides,
    xaxis: {
      ...BASE_LAYOUT.xaxis,
      ...(isPhone ? { nticks: 5 } : {}),
      ...(overrides.xaxis || {}),
    },
    yaxis: { ...BASE_LAYOUT.yaxis, ...(overrides.yaxis || {}) },
    margin: finalMargin,
    legend: { ...legendBase, ...(overrides.legend || {}), font: { ...legendBase.font, ...(overrides.legend?.font || {}) } },
    hovermode: isPhone ? "closest" : (overrides.hovermode || BASE_LAYOUT.hovermode),
  };
}

function activeStrategyIds() {
  return Object.keys(STUDY.strategies);
}

function waitForPlotly() {
  return new Promise((resolve) => {
    if (window.Plotly) return resolve();
    const timer = setInterval(() => {
      if (window.Plotly) {
        clearInterval(timer);
        resolve();
      }
    }, 50);
  });
}

/* ==================== DYNAMIC STARTING-YEAR WINDOW ENGINE ==================== */
function computeSeriesStatsFromIndex(dates, equityArr, rfArr, startIdx, spyRets) {
  const nTotal = dates.length;
  // Find first valid non-null equity point >= startIdx
  let firstValid = -1;
  for (let i = startIdx; i < nTotal; i++) {
    const v = equityArr[i];
    if (v !== null && v !== undefined && Number.isFinite(v) && v > 0) {
      firstValid = i;
      break;
    }
  }
  if (firstValid === -1 || nTotal - firstValid < 20) {
    return null;
  }

  const coversStartYear = firstValid <= startIdx + 25;
  const baseVal = equityArr[firstValid];
  const nSlice = nTotal - startIdx;
  const rebased = new Array(nSlice);
  const ddSeries = new Array(nSlice);

  for (let i = 0; i < firstValid - startIdx; i++) {
    rebased[i] = null;
    ddSeries[i] = null;
  }

  let peak = 100.0;
  let maxDd = 0.0;
  let ddSqSum = 0.0;
  let ddCount = 0;

  const dailyRets = [];
  const dailyRf = [];
  const alignedSpy = [];
  const monthlyProd = new Map();

  let prevVal = baseVal;
  for (let i = firstValid; i < nTotal; i++) {
    const raw = equityArr[i];
    const v = raw !== null && raw !== undefined && Number.isFinite(raw) && raw > 0 ? raw : prevVal;
    const eq100 = (v / baseVal) * 100.0;
    const rel = i - startIdx;
    rebased[rel] = Math.round(eq100 * 1000) / 1000;

    if (eq100 > peak) peak = eq100;
    const ddPct = (eq100 / peak - 1.0) * 100.0;
    ddSeries[rel] = Math.round(ddPct * 100) / 100;
    if (ddPct < maxDd) maxDd = ddPct;
    ddSqSum += ddPct * ddPct;
    ddCount += 1;

    if (i > firstValid) {
      const r = v / prevVal - 1.0;
      const rf = rfArr && rfArr[i] !== undefined ? rfArr[i] : 0.0;
      dailyRets.push(r);
      dailyRf.push(rf);
      if (spyRets && spyRets[i] !== null && spyRets[i] !== undefined) {
        alignedSpy.push([r - rf, spyRets[i] - rf]);
      }
      const ym = dates[i].slice(0, 7);
      monthlyProd.set(ym, (monthlyProd.get(ym) ?? 1.0) * (1.0 + r));
    }
    prevVal = v;
  }

  const nDays = dailyRets.length;
  if (nDays < 10) return null;

  const years = nDays / 252.0;
  const endEq = prevVal / baseVal;
  const totalRetPct = (endEq - 1.0) * 100.0;
  const cagrPct = (Math.pow(Math.max(endEq, 1e-9), 1.0 / years) - 1.0) * 100.0;

  let sumR = 0.0;
  let sumEx = 0.0;
  let negSqSum = 0.0;
  let rfProd = 1.0;
  for (let k = 0; k < nDays; k++) {
    const r = dailyRets[k];
    const rf = dailyRf[k];
    const ex = r - rf;
    sumR += r;
    sumEx += ex;
    if (r < 0) negSqSum += r * r;
    rfProd *= 1.0 + rf;
  }
  const meanR = sumR / nDays;
  const meanEx = sumEx / nDays;
  const annRfPct = (Math.pow(Math.max(rfProd, 1e-9), 1.0 / years) - 1.0) * 100.0;

  let varR = 0.0;
  let varEx = 0.0;
  for (let k = 0; k < nDays; k++) {
    const dr = dailyRets[k] - meanR;
    const dex = dailyRets[k] - dailyRf[k] - meanEx;
    varR += dr * dr;
    varEx += dex * dex;
  }
  const stdR = Math.sqrt(varR / Math.max(nDays - 1, 1));
  const stdEx = Math.sqrt(varEx / Math.max(nDays - 1, 1));
  const annVolPct = stdR * Math.sqrt(252.0) * 100.0;
  const downsideDev = Math.sqrt(negSqSum / nDays) * Math.sqrt(252.0);
  const sharpe = stdEx > 1e-12 ? (meanEx / stdEx) * Math.sqrt(252.0) : 0.0;
  const sortino = downsideDev > 1e-12 ? (meanEx * 252.0) / downsideDev : 0.0;
  const ulcer = ddCount > 0 ? Math.sqrt(ddSqSum / ddCount) : 0.0;
  const calmar = Math.abs(maxDd) > 1e-8 ? cagrPct / Math.abs(maxDd) : 0.0;

  let mPos = 0;
  monthlyProd.forEach((p) => { if (p > 1.0) mPos += 1; });
  const winRateMoPct = monthlyProd.size > 0 ? (mPos / monthlyProd.size) * 100.0 : 0.0;

  // Annualized CAPM Jensen's Alpha vs SPY over this exact window
  let alphaSpy = null;
  if (alignedSpy.length >= 20) {
    let ms = 0.0, mb = 0.0;
    for (const [es, eb] of alignedSpy) { ms += es; mb += eb; }
    ms /= alignedSpy.length;
    mb /= alignedSpy.length;
    let cov = 0.0, vb = 0.0;
    for (const [es, eb] of alignedSpy) {
      cov += (es - ms) * (eb - mb);
      vb += (eb - mb) * (eb - mb);
    }
    const beta = vb > 1e-14 ? cov / vb : 0.0;
    alphaSpy = (ms - beta * mb) * 252.0 * 100.0;
  }

  return {
    coversStartYear,
    firstDate: dates[firstValid],
    years,
    metrics: {
      total_return_pct: Math.round(totalRetPct * 100) / 100,
      cagr_pct: Math.round(cagrPct * 100) / 100,
      ann_volatility_pct: Math.round(annVolPct * 100) / 100,
      ann_rf_pct: Math.round(annRfPct * 100) / 100,
      sharpe_ratio: Math.round(sharpe * 1000) / 1000,
      sortino_ratio: Math.round(sortino * 1000) / 1000,
      max_drawdown_pct: Math.round(maxDd * 100) / 100,
      calmar_ratio: Math.round(calmar * 1000) / 1000,
      ulcer_index_pct: Math.round(ulcer * 100) / 100,
      win_rate_monthly_pct: Math.round(winRateMoPct * 100) / 100,
      alpha_spy: alphaSpy !== null ? Math.round(alphaSpy * 100) / 100 : null,
    },
    rebased,
    drawdown_pct: ddSeries,
  };
}

function getWindowSnapshot(startYear) {
  if (WINDOW_CACHE[startYear]) return WINDOW_CACHE[startYear];

  const refDates = STUDY.series_meta?.dates || STUDY.benchmarks.sp500_tr?.series?.dates || Object.values(STUDY.strategies)[0].series.dates;
  const rfArr = STUDY.series_meta?.rf_daily || null;
  const targetStr = `${startYear}-01-01`;
  let startIdx = refDates.findIndex((d) => d >= targetStr);
  if (startIdx < 0) startIdx = 0;

  const sliceDates = refDates.slice(startIdx);
  const spyEq = STUDY.benchmarks.sp500_tr?.series?.equity_100 || [];
  const spyRets = new Array(refDates.length).fill(null);
  for (let i = 1; i < refDates.length; i++) {
    if (spyEq[i] > 0 && spyEq[i - 1] > 0) spyRets[i] = spyEq[i] / spyEq[i - 1] - 1.0;
  }

  const benchmarks = {};
  for (const [bk, b] of Object.entries(STUDY.benchmarks)) {
    const st = computeSeriesStatsFromIndex(refDates, b.series.equity_100, rfArr, startIdx, spyRets);
    if (st) benchmarks[bk] = st;
  }

  const strategies = {};
  for (const [sid, s] of Object.entries(STUDY.strategies)) {
    const st = computeSeriesStatsFromIndex(refDates, s.series.equity_100, rfArr, startIdx, spyRets);
    if (st) strategies[sid] = st;
  }

  const snap = {
    startYear,
    startIdx,
    startDate: sliceDates[0],
    endDate: sliceDates[sliceDates.length - 1],
    dates: sliceDates,
    years: Math.max((sliceDates.length - 1) / 252.0, 0.1),
    strategies,
    benchmarks,
  };
  WINDOW_CACHE[startYear] = snap;
  return snap;
}

function getBenchmarkThreshold(snap) {
  const spy = snap.benchmarks.sp500_tr;
  const voo = snap.benchmarks.voo_tr;
  const gspc = snap.benchmarks.sp500_price;
  const spyCagr = spy?.coversStartYear ? spy.metrics.cagr_pct : null;
  const vooCagr = voo?.coversStartYear ? voo.metrics.cagr_pct : null;
  const gspcCagr = gspc?.coversStartYear ? gspc.metrics.cagr_pct : null;
  const vooInception = STUDY.benchmarks.voo_tr?.inception_date || "2010-09-09";

  let threshold = spyCagr ?? -999;
  let label = `S&P 500 TR (SPY: ${fmtPct(spyCagr)})`;
  let note = "";

  if (STATE.filterMode === "either") {
    if (spyCagr !== null && vooCagr !== null) {
      threshold = Math.min(spyCagr, vooCagr);
      label = `SPY (${fmtPct(spyCagr)}) or VOO (${fmtPct(vooCagr)})`;
    } else {
      threshold = spyCagr ?? -999;
      label = `S&P 500 TR (SPY: ${fmtPct(spyCagr)})`;
      note = `VOO incepted ${vooInception} — comparing against S&P 500 TR (SPY) for start year ${snap.startYear}.`;
    }
  } else if (STATE.filterMode === "voo") {
    if (vooCagr !== null) {
      threshold = vooCagr;
      label = `Vanguard VOO (${fmtPct(vooCagr)})`;
    } else {
      threshold = spyCagr ?? -999;
      label = `S&P 500 TR (SPY: ${fmtPct(spyCagr)})`;
      note = `VOO incepted ${vooInception} — falling back to S&P 500 TR (SPY) for ${snap.startYear}.`;
    }
  } else if (STATE.filterMode === "gspc") {
    threshold = gspcCagr ?? spyCagr ?? -999;
    label = `S&P 500 Price (^GSPC: ${fmtPct(threshold)})`;
  }

  return { threshold, label, note, spyCagr, vooCagr, gspcCagr };
}

function getFilteredStrategyIds(snap) {
  const allIds = Object.keys(snap.strategies);
  const { threshold, label, note, spyCagr, vooCagr } = getBenchmarkThreshold(snap);
  let filteredIds = allIds;
  if (STATE.filterOutperform) {
    filteredIds = allIds.filter((sid) => {
      const cagr = snap.strategies[sid]?.metrics?.cagr_pct;
      return cagr !== null && cagr !== undefined && cagr > threshold;
    });
  }
  // Sort by CAGR descending for consistent ordering across charts
  filteredIds.sort((a, b) => (snap.strategies[b].metrics.cagr_pct ?? -999) - (snap.strategies[a].metrics.cagr_pct ?? -999));
  return { allIds, filteredIds, threshold, label, note, spyCagr, vooCagr };
}

function hydrateStudyDates(study) {
  const refDates = study?.series_meta?.dates;
  if (!refDates) return study;
  for (const section of ["strategies", "benchmarks"]) {
    for (const obj of Object.values(study[section] || {})) {
      if (obj.series && !obj.series.dates) {
        obj.series.dates = refDates;
      }
    }
  }
  return study;
}

async function fetchStudyPayload() {
  const host = (window.location.hostname || "").toLowerCase();
  const preferStatic = host.endsWith(".github.io") || window.location.protocol === "file:";
  const urls = preferStatic
    ? ["./data/study_bundle.json", "/api/study"]
    : ["/api/study", "./data/study_bundle.json"];
  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
      const data = await res.json();
      STATIC_MODE = url.includes("study_bundle.json");
      return hydrateStudyDates(data);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Unable to load study data.");
}

function applyStaticModeUI() {
  if (!STATIC_MODE) return;
  const runnerTab = document.getElementById("tab-runner");
  if (runnerTab && !document.getElementById("static-runner-banner")) {
    const banner = document.createElement("div");
    banner.id = "static-runner-banner";
    banner.className = "static-mode-banner";
    banner.innerHTML =
      "<strong>Static GitHub Pages Mode:</strong> All 31 pre-computed strategies, the Starting Year slider, S&amp;P 500 / VOO CAGR filter, interactive <strong>Live Blotter</strong> capital calculator, and downloadable <strong>PDF dossiers</strong> are fully live here. Running ad-hoc custom Python parameter sweeps requires the local backend (<code>quantlab serve</code>).";
    runnerTab.prepend(banner);
    const submitBtn = document.getElementById("run-submit-btn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Run Custom Backtest (Local Backend Required)";
    }
  }
}

let _lastTier = getViewportTier();
let _resizeTimer = null;
function onViewportResize() {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(() => {
    const tier = getViewportTier();
    if (tier !== _lastTier && STUDY) {
      _lastTier = tier;
      renderTab(STATE.tab);
    }
  }, 180);
}

async function init() {
  try {
    const [study] = await Promise.all([fetchStudyPayload(), waitForPlotly()]);
    STUDY = study;
    document.getElementById("loading").style.display = "none";
    document.getElementById("app-content").style.display = "block";
    setupHeaderAndControls();
    applyStaticModeUI();
    renderOverview();
    window.addEventListener("resize", onViewportResize);
    window.addEventListener("orientationchange", onViewportResize);
  } catch (err) {
    document.getElementById("loading").innerHTML = `<div class="txt-neg">Failed to load study data: ${err.message}</div>`;
  }
}

function setupHeaderAndControls() {
  const cfg = STUDY.config;
  const audit = STUDY.data_audit;
  const leak = STUDY.leakage_summary;

  STATE.ddStrategy = primaryId();
  STATE.regimeStrategy = primaryId();

  // Configure starting-year slider bounds dynamically from study dates
  const minY = parseInt(cfg.eval_start.slice(0, 4), 10) || 2000;
  const endY = parseInt(cfg.eval_end.slice(0, 4), 10) || 2026;
  const maxY = Math.max(minY, endY - 1);
  STATE.minYear = minY;
  STATE.endYear = endY;
  STATE.maxYear = maxY;
  STATE.startYear = minY;

  const slider = document.getElementById("start-year-slider");
  if (slider) {
    slider.min = String(minY);
    slider.max = String(maxY);
    slider.value = String(minY);
    slider.addEventListener("input", (e) => {
      STATE.startYear = parseInt(e.target.value, 10);
      STATE.period = "window";
      syncPeriodToggleUI();
      renderOverview();
    });
  }

  document.querySelectorAll("#year-presets .preset-btn").forEach((btn) => {
    const yr = parseInt(btn.dataset.year, 10);
    if (yr < minY || yr > maxY) btn.style.display = "none";
    btn.addEventListener("click", () => {
      STATE.startYear = Math.max(minY, Math.min(maxY, yr));
      STATE.period = "window";
      if (slider) slider.value = String(STATE.startYear);
      syncPeriodToggleUI();
      renderOverview();
    });
  });

  const filterChk = document.getElementById("cagr-filter-toggle");
  const filterModeSel = document.getElementById("cagr-filter-mode");
  if (filterChk) {
    filterChk.checked = STATE.filterOutperform;
    filterChk.addEventListener("change", (e) => {
      STATE.filterOutperform = e.target.checked;
      renderOverview();
    });
  }
  if (filterModeSel) {
    filterModeSel.value = STATE.filterMode;
    filterModeSel.addEventListener("change", (e) => {
      STATE.filterMode = e.target.value;
      renderOverview();
    });
  }

  const nEtfs = (STUDY.data_audit?.tactical_etfs_count) || 22;
  document.getElementById("header-subtitle").textContent =
    `${audit.n_tickers} Instruments (S&P 500 PIT Equities + ${nEtfs} Live ETFs) • ${cfg.eval_start} → ${cfg.eval_end} • Long-Only`;

  const bData = document.getElementById("badge-data");
  bData.textContent = `Data: ${audit.n_trading_days.toLocaleString()} days • 0 bad ticks`;
  bData.classList.add("badge-pass");

  const bLeak = document.getElementById("badge-leakage");
  bLeak.textContent = leak.all_passed
    ? `Anti-Leakage: ${leak.n_strategies_audited}/${leak.n_strategies_audited} PASS`
    : "Anti-Leakage: CHECK";
  bLeak.classList.add(leak.all_passed ? "badge-pass" : "badge-fail");

  const bRf = document.getElementById("badge-rf");
  bRf.textContent = `FRED DGS3MO avg ${audit.risk_free_rate.mean_pct}%`;

  document.getElementById("footer-meta").textContent =
    `Trials est. for DSR: ${cfg.total_trials_for_dsr} • Execution: ${cfg.execution.execution_price} • Cost: ${cfg.execution.commission_bps}+${cfg.execution.slippage_bps} bps + √ADV`;

  // Populate dropdowns
  const stratIds = activeStrategyIds();
  const populateSelect = (id, ids, selected) => {
    const sel = document.getElementById(id);
    sel.innerHTML = ids
      .map((s) => `<option value="${s}" ${s === selected ? "selected" : ""}>${STUDY.strategies[s].strategy_name}</option>`)
      .join("");
  };
  populateSelect("dd-strategy-select", stratIds, STATE.ddStrategy);
  populateSelect("regime-strategy-select", stratIds, STATE.regimeStrategy);
  populateSelect("exec-strategy-select", stratIds, STATE.execStrategy);

  const hmIds = stratIds.filter((s) => STUDY.strategies[s].param_heatmap);
  STATE.heatmapStrategy = hmIds[0] || stratIds[0];
  populateSelect("heatmap-strategy-select", hmIds, STATE.heatmapStrategy);

  const wfIds = stratIds.filter((s) => STUDY.strategies[s].walk_forward);
  STATE.wfoFoldStrategy = wfIds[0] || stratIds[0];
  populateSelect("wfo-fold-select", wfIds, STATE.wfoFoldStrategy);

  // Runner & Blotter strategy selects
  const schemaSel = document.getElementById("run-strategy");
  schemaSel.innerHTML = STUDY.strategy_schemas
    .map((s) => `<option value="${s.strategy_id}">${s.name}</option>`)
    .join("");
  document.getElementById("run-start").value = cfg.eval_start;
  document.getElementById("run-end").value = cfg.eval_end;
  renderRunnerDynamicParams(schemaSel.value);

  const blotterSel = document.getElementById("blotter-strategy");
  if (blotterSel) {
    populateSelect("blotter-strategy", stratIds, primaryId());
    document.getElementById("blotter-refresh-btn").addEventListener("click", loadLiveBlotter);
    document.getElementById("blotter-strategy").addEventListener("change", loadLiveBlotter);
    document.getElementById("blotter-csv-btn").addEventListener("click", downloadBlotterCsv);
  }

  // Tab switching
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      STATE.tab = tab;
      document.getElementById(`tab-${tab}`).classList.add("active");
      renderTab(tab);
      setTimeout(() => window.dispatchEvent(new Event("resize")), 40);
    });
  });

  // Segmented toggles
  bindSeg("scale-toggle", "scale", (v) => { STATE.eqScale = v; renderEquityChart(); });
  bindSeg("bench-overlay-toggle", "mode", (v) => { STATE.benchOverlay = v; renderEquityChart(); });
  bindSeg("period-toggle", "period", (v) => { STATE.period = v; renderScorecard(); });
  bindSeg("dd-bench-select", "bench", (v) => { STATE.ddBench = v; renderDeepDive(); });
  bindSeg("bm-toggle", "bench", (v) => { STATE.bmBench = v; renderBenchmarkTable(); });

  // Dropdown listeners
  document.getElementById("dd-strategy-select").addEventListener("change", (e) => { STATE.ddStrategy = e.target.value; renderDeepDive(); });
  document.getElementById("regime-strategy-select").addEventListener("change", (e) => { STATE.regimeStrategy = e.target.value; renderRegimeChart(); });
  document.getElementById("heatmap-strategy-select").addEventListener("change", (e) => { STATE.heatmapStrategy = e.target.value; renderParamHeatmap(); });
  document.getElementById("wfo-fold-select").addEventListener("change", (e) => { STATE.wfoFoldStrategy = e.target.value; renderWfoFolds(); });
  document.getElementById("exec-strategy-select").addEventListener("change", (e) => { STATE.execStrategy = e.target.value; renderExecutionCharts(); });
  document.getElementById("run-strategy").addEventListener("change", (e) => renderRunnerDynamicParams(e.target.value));
  document.getElementById("runner-form").addEventListener("submit", handleCustomRun);
}

function syncPeriodToggleUI() {
  const grp = document.getElementById("period-toggle");
  if (!grp) return;
  grp.querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.period === STATE.period);
  });
}

function bindSeg(groupId, dataKey, cb) {
  const grp = document.getElementById(groupId);
  grp.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      grp.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      cb(btn.dataset[dataKey]);
    });
  });
}

const _rendered = new Set();
function renderTab(tab) {
  if (tab === "overview") return renderOverview();
  if (tab === "deepdive") return renderDeepDive();
  if (tab === "benchmarks" && !_rendered.has("benchmarks")) {
    _rendered.add("benchmarks");
    return renderBenchmarksTab();
  }
  if (tab === "validation" && !_rendered.has("validation")) {
    _rendered.add("validation");
    return renderValidationTab();
  }
  if (tab === "execution" && !_rendered.has("execution")) {
    _rendered.add("execution");
    return renderExecutionTab();
  }
  if (tab === "blotter") {
    loadLiveBlotter();
    if (!_rendered.has("dossiers")) {
      _rendered.add("dossiers");
      loadDossiersList();
    }
  }
}

/* ==================== TAB 1: OVERVIEW ==================== */
function renderOverview() {
  const snap = getWindowSnapshot(STATE.startYear);
  const fInfo = getFilteredStrategyIds(snap);

  // Sync slider pill, presets & filter status badge
  const pill = document.getElementById("start-year-display");
  if (pill) pill.textContent = `${snap.startDate.slice(0, 4)} → ${snap.endDate.slice(0, 4)} (${snap.years.toFixed(1)} yrs)`;

  document.querySelectorAll("#year-presets .preset-btn").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.year, 10) === STATE.startYear);
  });

  const statusEl = document.getElementById("cagr-filter-status");
  if (statusEl) {
    statusEl.className = "badge " + (STATE.filterOutperform ? (fInfo.filteredIds.length > 0 ? "badge-pass" : "badge-warn") : "");
    statusEl.textContent = STATE.filterOutperform
      ? `Showing ${fInfo.filteredIds.length} / ${fInfo.allIds.length} strategies beating ${fInfo.label} since ${STATE.startYear}`
      : `Showing all ${fInfo.allIds.length} strategies since ${STATE.startYear} (filter OFF)`;
  }
  const noteEl = document.getElementById("cagr-filter-note");
  if (noteEl) noteEl.textContent = STATE.filterOutperform ? fInfo.note : "";

  const eqTitle = document.getElementById("equity-chart-title");
  if (eqTitle) eqTitle.textContent = `Cumulative Net Total Return Since ${STATE.startYear} (Rebased = $100)`;

  renderOverviewKPIs(snap, fInfo);
  renderEquityChart(snap, fInfo);
  renderScorecard(snap, fInfo);
  renderDrawdownsChart(snap, fInfo);
  renderFrontierChart(snap, fInfo);
  renderAnnualBars(snap, fInfo);
}

function renderOverviewKPIs(snap, fInfo) {
  const pool = fInfo.filteredIds.length > 0 ? fInfo.filteredIds : fInfo.allIds;
  const bestCagrId = pool.reduce((a, b) =>
    ((snap.strategies[a].metrics.cagr_pct ?? -999) >= (snap.strategies[b].metrics.cagr_pct ?? -999) ? a : b)
  );
  const bestSharpeId = pool.reduce((a, b) =>
    ((snap.strategies[a].metrics.sharpe_ratio ?? -999) >= (snap.strategies[b].metrics.sharpe_ratio ?? -999) ? a : b)
  );
  const bestCagrM = snap.strategies[bestCagrId].metrics;
  const bestSharpeM = snap.strategies[bestSharpeId].metrics;
  const spyM = snap.benchmarks.sp500_tr?.metrics || {};
  const voo = snap.benchmarks.voo_tr;
  const qqqM = snap.benchmarks.nasdaq_tr?.metrics || {};

  const cards = [
    {
      label: `Outperformers (${STATE.startYear}+)`,
      value: `${fInfo.filteredIds.length} / ${fInfo.allIds.length}`,
      sub: STATE.filterOutperform ? `Beating ${fInfo.label}` : `Filter OFF • Threshold ${fmtPct(fInfo.threshold)}`,
    },
    {
      label: `Top CAGR (${STATE.startYear}+)`,
      value: fmtPct(bestCagrM.cagr_pct),
      sub: `${SHORT[bestCagrId] || bestCagrId} • SR ${fmtNum(bestSharpeId === bestCagrId ? bestSharpeM.sharpe_ratio : bestCagrM.sharpe_ratio, 2)}`,
    },
    {
      label: `Best Sharpe (${STATE.startYear}+)`,
      value: fmtNum(bestSharpeM.sharpe_ratio, 2),
      sub: `${SHORT[bestSharpeId] || bestSharpeId} • CAGR ${fmtPct(bestSharpeM.cagr_pct)}`,
    },
    {
      label: `S&P 500 TR (SPY · ${STATE.startYear}+)`,
      value: fmtPct(spyM.cagr_pct),
      sub: `Sharpe ${fmtNum(spyM.sharpe_ratio, 2)} • MaxDD ${fmtPct(spyM.max_drawdown_pct, 1)}`,
    },
    {
      label: voo?.coversStartYear ? `Vanguard VOO (${STATE.startYear}+)` : `Nasdaq-100 TR (QQQ · ${STATE.startYear}+)`,
      value: voo?.coversStartYear ? fmtPct(voo.metrics.cagr_pct) : fmtPct(qqqM.cagr_pct),
      sub: voo?.coversStartYear
        ? `Sharpe ${fmtNum(voo.metrics.sharpe_ratio, 2)} • QQQ ${fmtPct(qqqM.cagr_pct)}`
        : `Sharpe ${fmtNum(qqqM.sharpe_ratio, 2)} • VOO live from 2010-09`,
    },
    {
      label: "Anti-Leakage Audit",
      value: STUDY.leakage_summary.all_passed ? "PASS" : "FAIL",
      sub: `${STUDY.leakage_summary.n_strategies_audited} strategies • 5 checks each`,
    },
  ];

  document.getElementById("overview-kpis").innerHTML = cards
    .map(
      (c) => `<div class="kpi-card">
        <div class="kpi-label">${c.label}</div>
        <div class="kpi-value">${c.value}</div>
        <div class="kpi-sub">${c.sub}</div>
      </div>`
    )
    .join("");
}

function renderEquityChart(snap, fInfo) {
  snap = snap || getWindowSnapshot(STATE.startYear);
  fInfo = fInfo || getFilteredStrategyIds(snap);

  const traces = [];
  const topLeader = fInfo.filteredIds[0] || primaryId();
  for (const sid of fInfo.filteredIds) {
    const s = STUDY.strategies[sid];
    const ws = snap.strategies[sid];
    if (!ws) continue;
    const isTop = sid === topLeader || sid === primaryId();
    const isBase = sid === "equal_weight_universe";
    traces.push({
      x: snap.dates,
      y: ws.rebased,
      name: `${SHORT[sid] || s.strategy_name} (${fmtPct(ws.metrics.cagr_pct, 1)})`,
      mode: "lines",
      line: {
        color: PALETTE[sid] || "#475569",
        width: isTop ? 2.8 : isBase ? 1.4 : 1.7,
        dash: isBase ? "dash" : "solid",
      },
      opacity: isTop ? 1.0 : 0.88,
      hovertemplate: `%{y:.1f}`,
    });
  }

  const bKeys = STATE.benchOverlay === "all"
    ? ["sp500_tr", "voo_tr", "sp500_price", "nasdaq_tr", "nasdaq_price"]
    : ["sp500_tr", "voo_tr", "nasdaq_tr"];
  for (const bk of bKeys) {
    const wb = snap.benchmarks[bk];
    const b = STUDY.benchmarks[bk];
    if (!wb || !b) continue;
    // Skip VOO overlay on pre-2011 start years so all curves share exact $100 base on startYear
    if (!wb.coversStartYear && bk === "voo_tr") continue;
    traces.push({
      x: snap.dates,
      y: wb.rebased,
      name: `${SHORT[bk] || b.label} (${fmtPct(wb.metrics.cagr_pct, 1)})`,
      mode: "lines",
      line: { color: PALETTE[bk] || "#000000", width: bk.endsWith("_tr") ? 2.3 : 1.4, dash: "dot" },
      hovertemplate: `%{y:.1f}`,
    });
  }

  const oosStart = STUDY.config.oos_start;
  const endDate = snap.endDate;
  const showOosBand = snap.startDate <= oosStart;

  Plotly.newPlot(
    "chart-equity",
    traces,
    mergeLayout({
      yaxis: {
        type: STATE.eqScale,
        title: getViewportTier() === "phone"
          ? `Value ($, ${STATE.eqScale})`
          : `Value ($, ${STATE.eqScale}, Base=100 in ${STATE.startYear})`,
        gridcolor: "#E2E8F0",
      },
      margin: { t: 18, r: 20, b: 74, l: 64 },
      legend: { orientation: "h", y: -0.20, x: 0 },
      shapes: showOosBand
        ? [
            {
              type: "rect",
              xref: "x",
              yref: "paper",
              x0: oosStart,
              x1: endDate,
              y0: 0,
              y1: 1,
              fillcolor: "#FEF3C7",
              opacity: 0.25,
              line: { width: 0 },
            },
            {
              type: "line",
              xref: "x",
              yref: "paper",
              x0: oosStart,
              x1: oosStart,
              y0: 0,
              y1: 1,
              line: { color: "#DC2626", width: 1.2, dash: "dash" },
            },
          ]
        : [],
      annotations: showOosBand
        ? [
            {
              x: oosStart,
              y: 1.01,
              yref: "paper",
              text: "OOS Holdout (2021+)",
              showarrow: false,
              xanchor: "left",
              font: { size: 10.5, color: "#B91C1C" },
            },
          ]
        : [],
    }),
    PLOTLY_CFG
  );
}

function renderScorecard(snap, fInfo) {
  snap = snap || getWindowSnapshot(STATE.startYear);
  fInfo = fInfo || getFilteredStrategyIds(snap);

  const isWindow = STATE.period === "window" || STATE.period === "full";
  const mKey = STATE.period === "is" ? "metrics_is" : "metrics_oos";

  // Determine benchmark CAGR threshold for current period (Window vs IS vs OOS)
  let periodThreshold = fInfo.threshold;
  let spyRefCagr = fInfo.spyCagr;
  if (!isWindow) {
    const spyM = STUDY.benchmarks.sp500_tr?.[mKey] || {};
    const vooM = STUDY.benchmarks.voo_tr?.[mKey] || {};
    const gspcM = STUDY.benchmarks.sp500_price?.[mKey] || {};
    spyRefCagr = spyM.cagr_pct ?? null;
    if (STATE.filterMode === "either") {
      periodThreshold =
        spyM.cagr_pct !== undefined && vooM.cagr_pct !== undefined
          ? Math.min(spyM.cagr_pct, vooM.cagr_pct)
          : (spyM.cagr_pct ?? -999);
    } else if (STATE.filterMode === "voo") {
      periodThreshold = vooM.cagr_pct ?? spyM.cagr_pct ?? -999;
    } else if (STATE.filterMode === "gspc") {
      periodThreshold = gspcM.cagr_pct ?? spyM.cagr_pct ?? -999;
    } else {
      periodThreshold = spyM.cagr_pct ?? -999;
    }
  }

  const rows = [];
  for (const [sid, s] of Object.entries(STUDY.strategies)) {
    const m = isWindow ? (snap.strategies[sid]?.metrics || {}) : (s[mKey] || {});
    if (STATE.filterOutperform && (m.cagr_pct === undefined || m.cagr_pct === null || m.cagr_pct <= periodThreshold)) {
      continue;
    }
    rows.push({
      id: sid,
      name: SHORT[sid] || s.strategy_name,
      cat: s.category,
      isBench: false,
      highlight: sid === primaryId(),
      total_return_pct: m.total_return_pct,
      cagr_pct: m.cagr_pct,
      cagr_spread: spyRefCagr !== null && m.cagr_pct !== undefined ? m.cagr_pct - spyRefCagr : null,
      ann_volatility_pct: m.ann_volatility_pct,
      sharpe_ratio: m.sharpe_ratio,
      sortino_ratio: m.sortino_ratio,
      max_drawdown_pct: m.max_drawdown_pct,
      calmar_ratio: m.calmar_ratio,
      ulcer_index_pct: m.ulcer_index_pct,
      win_rate_monthly_pct: m.win_rate_monthly_pct,
      dsr_pct: isWindow && STATE.startYear === STATE.minYear ? s.overfitting.dsr.dsr_pct : null,
      turnover: s.trading.ann_one_way_turnover_pct,
      alpha_spy: isWindow ? (m.alpha_spy ?? s.benchmarks.sp500_tr?.jensen_alpha_pct ?? null) : null,
    });
  }

  for (const bk of ["sp500_tr", "voo_tr", "sp500_price", "nasdaq_tr", "nasdaq_price"]) {
    const b = STUDY.benchmarks[bk];
    if (!b) continue;
    const wb = snap.benchmarks[bk];
    if (isWindow && (!wb || !wb.coversStartYear)) continue;
    const m = isWindow ? wb.metrics : (b[mKey] || {});
    rows.push({
      id: bk,
      name: SHORT[bk] || b.label,
      cat: "Benchmark",
      isBench: true,
      highlight: false,
      total_return_pct: m.total_return_pct,
      cagr_pct: m.cagr_pct,
      cagr_spread: spyRefCagr !== null && m.cagr_pct !== undefined ? m.cagr_pct - spyRefCagr : null,
      ann_volatility_pct: m.ann_volatility_pct,
      sharpe_ratio: m.sharpe_ratio,
      sortino_ratio: m.sortino_ratio,
      max_drawdown_pct: m.max_drawdown_pct,
      calmar_ratio: m.calmar_ratio,
      ulcer_index_pct: m.ulcer_index_pct,
      win_rate_monthly_pct: m.win_rate_monthly_pct,
      dsr_pct: null,
      turnover: 0,
      alpha_spy: null,
    });
  }

  const col = STATE.sortCol;
  const dir = STATE.sortDir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    const av = a[col] ?? -999999;
    const bv = b[col] ?? -999999;
    if (typeof av === "string") return av.localeCompare(bv) * dir;
    return (av - bv) * dir;
  });

  const cols = [
    { key: "name", label: "Strategy / Benchmark", cls: "" },
    { key: "cagr_pct", label: "CAGR", cls: "num" },
    { key: "cagr_spread", label: "vs SPY", cls: "num" },
    { key: "total_return_pct", label: "Total Ret", cls: "num" },
    { key: "ann_volatility_pct", label: "Ann Vol", cls: "num" },
    { key: "sharpe_ratio", label: "Sharpe", cls: "num" },
    { key: "sortino_ratio", label: "Sortino", cls: "num" },
    { key: "max_drawdown_pct", label: "Max DD", cls: "num" },
    { key: "calmar_ratio", label: "Calmar", cls: "num" },
    { key: "ulcer_index_pct", label: "Ulcer", cls: "num" },
    { key: "win_rate_monthly_pct", label: "Mo Win%", cls: "num" },
    { key: "alpha_spy", label: `<span style="text-transform:none;">α</span> vs SPY`, cls: "num" },
    { key: "turnover", label: "Ann TO", cls: "num" },
  ];

  const thead = `<thead><tr>${cols
    .map((c) => {
      const arrow = c.key === col ? (dir === -1 ? " ↓" : " ↑") : "";
      return `<th class="${c.cls}" data-sort="${c.key}">${c.label}${arrow}</th>`;
    })
    .join("")}</tr></thead>`;

  const tbody = `<tbody>${rows
    .map((r) => {
      const trCls = r.highlight ? "row-highlight" : r.isBench ? "row-bench" : "";
      return `<tr class="${trCls}">
        <td>${r.name} <span class="txt-muted" style="font-size:11px;">(${r.cat})</span></td>
        <td class="num ${pctClass(r.cagr_pct)}">${fmtPct(r.cagr_pct)}</td>
        <td class="num ${pctClass(r.cagr_spread)}">${r.cagr_spread !== null ? fmtPct(r.cagr_spread, 2, true) : "—"}</td>
        <td class="num">${fmtPct(r.total_return_pct, 0)}</td>
        <td class="num">${fmtPct(r.ann_volatility_pct)}</td>
        <td class="num">${fmtNum(r.sharpe_ratio, 2)}</td>
        <td class="num">${fmtNum(r.sortino_ratio, 2)}</td>
        <td class="num txt-neg">${fmtPct(r.max_drawdown_pct)}</td>
        <td class="num">${fmtNum(r.calmar_ratio, 2)}</td>
        <td class="num">${fmtNum(r.ulcer_index_pct, 2)}</td>
        <td class="num">${fmtPct(r.win_rate_monthly_pct, 1)}</td>
        <td class="num ${pctClass(r.alpha_spy)}">${r.alpha_spy !== null ? fmtPct(r.alpha_spy, 2, true) : "—"}</td>
        <td class="num">${r.turnover !== null ? fmtPct(r.turnover, 0) : "—"}</td>
      </tr>`;
    })
    .join("")}</tbody>`;

  const tbl = document.getElementById("scorecard-table");
  tbl.innerHTML = thead + tbody;
  tbl.querySelectorAll("th").forEach((th) => {
    th.addEventListener("click", () => {
      const k = th.dataset.sort;
      if (STATE.sortCol === k) STATE.sortDir = STATE.sortDir === "desc" ? "asc" : "desc";
      else { STATE.sortCol = k; STATE.sortDir = "desc"; }
      renderScorecard(snap, fInfo);
    });
  });
}

function renderDrawdownsChart(snap, fInfo) {
  snap = snap || getWindowSnapshot(STATE.startYear);
  fInfo = fInfo || getFilteredStrategyIds(snap);

  const show = fInfo.filteredIds.slice(0, 6);
  const traces = [];
  for (const sid of show) {
    const ws = snap.strategies[sid];
    if (!ws) continue;
    traces.push({
      x: snap.dates,
      y: ws.drawdown_pct,
      name: SHORT[sid] || sid,
      mode: "lines",
      line: { color: PALETTE[sid] || "#475569", width: sid === show[0] ? 2.4 : 1.3 },
      hovertemplate: `%{y:.1f}%`,
    });
  }
  for (const bk of ["sp500_tr", "voo_tr", "nasdaq_tr"]) {
    const wb = snap.benchmarks[bk];
    if (!wb || (!wb.coversStartYear && bk === "voo_tr")) continue;
    traces.push({
      x: snap.dates,
      y: wb.drawdown_pct,
      name: SHORT[bk],
      mode: "lines",
      line: { color: PALETTE[bk], width: 1.8, dash: "dot" },
      hovertemplate: `%{y:.1f}%`,
    });
  }
  Plotly.newPlot("chart-drawdowns", traces, mergeLayout({ yaxis: { title: `Drawdown (%) Since ${STATE.startYear}` } }), PLOTLY_CFG);
}

function renderFrontierChart(snap, fInfo) {
  snap = snap || getWindowSnapshot(STATE.startYear);
  fInfo = fInfo || getFilteredStrategyIds(snap);

  const rf = snap.benchmarks.sp500_tr?.metrics?.ann_rf_pct ?? 2.0;
  let maxVol = 30;
  for (const sid of fInfo.filteredIds) {
    const v = snap.strategies[sid]?.metrics?.ann_volatility_pct ?? 0;
    if (v > maxVol) maxVol = v;
  }
  const xHi = Math.ceil(maxVol + 4);

  const traces = [];
  for (const sr of [0.5, 0.75, 1.0, 1.25]) {
    const xs = [6, xHi];
    traces.push({
      x: xs,
      y: xs.map((v) => rf + sr * v),
      mode: "lines",
      name: `SR ${sr}`,
      showlegend: false,
      hoverinfo: "skip",
      line: { color: "#CBD5E1", width: 1, dash: "dash" },
    });
  }

  const isPhone = getViewportTier() === "phone";
  for (const sid of fInfo.filteredIds) {
    const m = snap.strategies[sid]?.metrics;
    if (!m) continue;
    traces.push({
      x: [m.ann_volatility_pct],
      y: [m.cagr_pct],
      mode: isPhone ? "markers" : "markers+text",
      name: SHORT[sid] || sid,
      text: [SHORT[sid] || sid],
      textposition: "top center",
      textfont: { size: 9.5, color: "#1E293B" },
      marker: { size: sid === fInfo.filteredIds[0] ? (isPhone ? 13 : 16) : (isPhone ? 9 : 11), color: PALETTE[sid] || "#475569", line: { width: 1.5, color: "#FFFFFF" } },
      showlegend: false,
      hovertemplate: `<b>${SHORT[sid] || sid}</b><br>Vol: %{x:.2f}%<br>CAGR: %{y:.2f}%<br>Sharpe: ${m.sharpe_ratio.toFixed(2)}<extra></extra>`,
    });
  }

  for (const bk of ["sp500_tr", "voo_tr", "nasdaq_tr"]) {
    const wb = snap.benchmarks[bk];
    if (!wb || !wb.coversStartYear) continue;
    const m = wb.metrics;
    traces.push({
      x: [m.ann_volatility_pct],
      y: [m.cagr_pct],
      mode: isPhone ? "markers" : "markers+text",
      text: [SHORT[bk]],
      textposition: "bottom center",
      textfont: { size: 10, color: PALETTE[bk] },
      marker: { size: isPhone ? 11 : 13, symbol: "diamond", color: PALETTE[bk], line: { width: 1.5, color: "#FFFFFF" } },
      showlegend: false,
      hovertemplate: `<b>${SHORT[bk]}</b><br>Vol: %{x:.2f}%<br>CAGR: %{y:.2f}%<br>Sharpe: ${m.sharpe_ratio.toFixed(2)}<extra></extra>`,
    });
  }

  Plotly.newPlot(
    "chart-frontier",
    traces,
    mergeLayout({
      hovermode: "closest",
      xaxis: { title: "Annualized Volatility (%)", range: [6, xHi] },
      yaxis: { title: `Net CAGR (%) Since ${STATE.startYear}` },
    }),
    PLOTLY_CFG
  );
}

function renderAnnualBars(snap, fInfo) {
  snap = snap || getWindowSnapshot(STATE.startYear);
  fInfo = fInfo || getFilteredStrategyIds(snap);

  const years = Object.keys(STUDY.benchmarks.sp500_tr.annual_returns)
    .filter((y) => parseInt(y, 10) >= STATE.startYear)
    .sort();
  const topStrats = fInfo.filteredIds.slice(0, 4);
  const benchKeys = STATE.startYear >= 2011 ? ["sp500_tr", "voo_tr", "nasdaq_tr"] : ["sp500_tr", "nasdaq_tr"];
  const keys = [...topStrats, ...benchKeys];
  const traces = keys.map((k) => {
    const src = STUDY.strategies[k] || STUDY.benchmarks[k];
    return {
      x: years,
      y: years.map((y) => src?.annual_returns?.[y] ?? null),
      name: SHORT[k] || k,
      type: "bar",
      marker: { color: PALETTE[k] || "#475569" },
      hovertemplate: `%{y:+.1f}%`,
    };
  });
  Plotly.newPlot("chart-annual-bars", traces, mergeLayout({ barmode: "group", yaxis: { title: "Annual Return (%)" }, legend: { orientation: "h", y: -0.24 } }), PLOTLY_CFG);
}

/* ==================== TAB 2: STRATEGY DEEP DIVE ==================== */
function renderDeepDive() {
  const s = STUDY.strategies[STATE.ddStrategy];
  const m = s.metrics_full;
  const bKey = STATE.ddBench;
  const b = STUDY.benchmarks[bKey];
  const bm = s.benchmarks[bKey] || {};

  document.getElementById("dd-title").textContent = s.strategy_name;
  document.getElementById("dd-desc").textContent = `${s.category} • Rebalance: ${s.rebalance_frequency} • Parameters: ${JSON.stringify(s.params)}`;
  document.getElementById("dd-rationale").innerHTML = `<strong>Overview:</strong> ${s.description}`;

  const kpis = [
    { label: "Net CAGR / Gross", value: fmtPct(m.cagr_pct), sub: `Gross ${fmtPct(s.trading.gross_cagr_pct)} (drag ${s.trading.cost_drag_bps_per_yr} bps/yr)` },
    { label: "Sharpe / Sortino", value: `${fmtNum(m.sharpe_ratio, 2)} / ${fmtNum(m.sortino_ratio, 2)}`, sub: `Calmar ${fmtNum(m.calmar_ratio, 2)} • Omega ${fmtNum(m.omega_ratio, 2)}` },
    { label: "Max Drawdown", value: fmtPct(m.max_drawdown_pct), sub: `Longest ${m.max_dd_duration_days} trading days` },
    { label: `Alpha vs ${bKey === "sp500_tr" ? "SPY" : "QQQ"}`, value: fmtPct(bm.jensen_alpha_pct, 2, true), sub: `Beta ${fmtNum(bm.beta, 2)} • IR ${fmtNum(bm.information_ratio, 2)}` },
    { label: "Tail Risk (95%)", value: fmtPct(m.var_95_daily_pct), sub: `CVaR ${fmtPct(m.cvar_95_daily_pct)} • Skew ${fmtNum(m.skewness, 2)}` },
    { label: "DSR / Eff. Bets", value: fmtPct(s.overfitting.dsr.dsr_pct, 1), sub: `PSR(>0) ${fmtPct(s.overfitting.dsr.psr_vs_zero_pct, 1)} • ${s.trading.effective_n_bets} bets` },
  ];
  document.getElementById("dd-kpis").innerHTML = kpis
    .map((c) => `<div class="kpi-card"><div class="kpi-label">${c.label}</div><div class="kpi-value" style="font-size:20px;">${c.value}</div><div class="kpi-sub">${c.sub}</div></div>`)
    .join("");

  // Gross vs Net vs Benchmark
  Plotly.newPlot(
    "chart-dd-equity",
    [
      { x: s.series.dates, y: s.series.gross_equity_100, name: "Gross Equity", line: { color: "#94A3B8", width: 1.4, dash: "dash" } },
      { x: s.series.dates, y: s.series.equity_100, name: "Net Equity", line: { color: PALETTE[s.strategy_id] || "#0F3D5E", width: 2.5 } },
      { x: b.series.dates, y: b.series.equity_100, name: SHORT[bKey], line: { color: PALETTE[bKey], width: 1.8, dash: "dot" } },
    ],
    mergeLayout({ yaxis: { type: "log", title: "Value ($, log)" } }),
    PLOTLY_CFG
  );

  // Return distribution histogram
  const h = s.histogram;
  Plotly.newPlot(
    "chart-dd-hist",
    [
      { x: h.centers, y: h.density, type: "bar", name: "Daily Returns", marker: { color: "rgba(15, 61, 94, 0.55)" } },
      { x: h.centers, y: h.normal_pdf, mode: "lines", name: "Normal Fit", line: { color: "#D97706", width: 2 } },
    ],
    mergeLayout({
      xaxis: { title: "Daily Return (%)" },
      yaxis: { title: "Density" },
      shapes: [
        { type: "line", x0: m.var_95_daily_pct, x1: m.var_95_daily_pct, y0: 0, y1: 1, yref: "paper", line: { color: "#DC2626", width: 1.5, dash: "dash" } },
        { type: "line", x0: m.cvar_95_daily_pct, x1: m.cvar_95_daily_pct, y0: 0, y1: 1, yref: "paper", line: { color: "#7F1D1D", width: 1.5, dash: "dot" } },
      ],
      annotations: [
        { x: m.var_95_daily_pct, y: 0.96, yref: "paper", text: `VaR95 ${m.var_95_daily_pct}%`, showarrow: false, xanchor: "right", font: { size: 10, color: "#DC2626" } },
      ],
    }),
    PLOTLY_CFG
  );

  // Rolling 252d Sharpe & Vol
  const roll = bKey === "sp500_tr" ? s.rolling_vs_spy : s.rolling_vs_qqq;
  Plotly.newPlot(
    "chart-dd-roll-sharpe",
    [
      { x: roll.dates, y: roll.sharpe, name: "Rolling Sharpe (L)", line: { color: "#0F3D5E", width: 2 } },
      { x: roll.dates, y: roll.volatility_pct, name: "Rolling Vol % (R)", yaxis: "y2", line: { color: "#D97706", width: 1.6, dash: "dot" } },
    ],
    mergeLayout({
      margin: { t: 20, r: 72, b: 44, l: 58 },
      yaxis: { title: { text: "Sharpe Ratio", standoff: 10 }, automargin: true },
      yaxis2: { title: { text: "Volatility (%)", standoff: 14 }, overlaying: "y", side: "right", showgrid: false, automargin: true },
    }),
    PLOTLY_CFG
  );

  // Rolling Beta & Correlation
  document.getElementById("dd-roll-beta-title").textContent = `Rolling 252-Day Beta & Correlation vs ${bKey === "sp500_tr" ? "SPY" : "QQQ"}`;
  Plotly.newPlot(
    "chart-dd-roll-beta",
    [
      { x: roll.dates, y: roll.beta, name: "Beta (L)", line: { color: "#0E8A7D", width: 2 } },
      { x: roll.dates, y: roll.correlation, name: "Correlation (R)", yaxis: "y2", line: { color: "#64748B", width: 1.6, dash: "dash" } },
    ],
    mergeLayout({
      margin: { t: 20, r: 72, b: 44, l: 58 },
      yaxis: { title: { text: "Beta", standoff: 10 }, automargin: true },
      yaxis2: { title: { text: "Correlation", standoff: 14 }, overlaying: "y", side: "right", range: [-0.2, 1.08], showgrid: false, automargin: true },
    }),
    PLOTLY_CFG
  );

  // Monthly calendar heatmap table
  const moNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hmColor = (v) => {
    if (v === null || v === undefined) return "background:#F8FAFC;color:#94A3B8;";
    const clamped = Math.max(-10, Math.min(10, v));
    const alpha = Math.min(0.65, Math.abs(clamped) / 14 + 0.08);
    return clamped >= 0
      ? `background:rgba(21,128,61,${alpha.toFixed(2)});color:#0F172A;`
      : `background:rgba(185,28,28,${alpha.toFixed(2)});color:#0F172A;`;
  };
  let hmHtml = `<table class="cal-hm"><thead><tr><th>Year</th>${moNames.map((n) => `<th style="text-align:center;">${n}</th>`).join("")}<th style="text-align:center;">Annual</th></tr></thead><tbody>`;
  for (const r of s.monthly_heatmap) {
    hmHtml += `<tr><td class="mono" style="font-weight:600;">${r.year}</td>`;
    for (let i = 1; i <= 12; i++) {
      const v = r[String(i)];
      hmHtml += `<td class="hm-cell" style="${hmColor(v)}">${v !== null ? (v > 0 ? "+" : "") + v.toFixed(1) : "—"}</td>`;
    }
    const av = r.annual;
    hmHtml += `<td class="hm-cell" style="${hmColor(av)};font-weight:700;border-left:2px solid #334155;">${av !== null ? (av > 0 ? "+" : "") + av.toFixed(1) + "%" : "—"}</td></tr>`;
  }
  hmHtml += "</tbody></table>";
  document.getElementById("dd-monthly-hm").innerHTML = hmHtml;

  // Top 5 drawdowns
  const ddRows = (m.top_drawdowns || [])
    .map(
      (d) => `<tr>
        <td class="mono">${d.peak_date}</td>
        <td class="mono">${d.trough_date}</td>
        <td class="mono">${d.recovery_date}</td>
        <td class="num txt-neg">${fmtPct(d.depth_pct)}</td>
        <td class="num">${d.duration_trading_days} d</td>
      </tr>`
    )
    .join("");
  document.getElementById("dd-drawdown-table").innerHTML =
    `<table><thead><tr><th>Peak</th><th>Trough</th><th>Recovery</th><th class="num">Depth</th><th class="num">Duration</th></tr></thead><tbody>${ddRows}</tbody></table>`;

  // Sector donut
  const sec = s.sector_allocation || [];
  Plotly.newPlot(
    "chart-dd-sectors",
    [
      {
        labels: sec.map((x) => x.sector),
        values: sec.map((x) => x.weight_pct),
        type: "pie",
        hole: 0.52,
        textinfo: "label+percent",
        textposition: "outside",
        automargin: true,
        marker: { colors: ["#0F3D5E", "#1D6F9A", "#0E8A7D", "#2E7D32", "#D97706", "#C2410C", "#64748B", "#475569", "#0284C7", "#94A3B8", "#B45309", "#CBD5E1"] },
      },
    ],
    { ...BASE_LAYOUT, showlegend: false, margin: { t: 16, r: 16, b: 16, l: 16 } },
    PLOTLY_CFG
  );

  // Holdings table
  const hRows = (s.latest_holdings || [])
    .map(
      (h) => `<tr>
        <td class="mono" style="font-weight:600;">${h.ticker}</td>
        <td>${h.name}</td>
        <td class="txt-muted">${h.sector}</td>
        <td class="num">${fmtPct(h.weight_pct)}</td>
      </tr>`
    )
    .join("");
  document.getElementById("dd-holdings-table").innerHTML =
    `<table><thead><tr><th>Ticker / Component</th><th>Name</th><th>Sector / Type</th><th class="num">Weight</th></tr></thead><tbody>${hRows}</tbody></table>`;
}

/* ==================== TAB 3: BENCHMARKS & REGIMES ==================== */
function renderBenchmarksTab() {
  renderBenchmarkTable();
  renderFF5Table();
  renderCorrelationMatrix();
  renderRegimeChart();
}

function renderFF5Table() {
  const el = document.getElementById("ff5-table");
  if (!el) return;
  const rows = Object.entries(STUDY.strategies)
    .filter(([, s]) => s.ff5_mom && s.ff5_mom.betas)
    .map(([sid, s]) => {
      const f = s.ff5_mom;
      const b = f.betas;
      const sigBadge = f.alpha_significant_5pct ? ' <span class="badge badge-pass" style="padding:1px 6px;font-size:10px;">p&lt;0.05</span>' : "";
      return `<tr class="${sid === primaryId() ? "row-highlight" : ""}">
        <td>${SHORT[sid] || s.strategy_name}${sigBadge}</td>
        <td class="num ${pctClass(f.alpha_ann_pct)}">${fmtPct(f.alpha_ann_pct, 2, true)}</td>
        <td class="num">${fmtNum(f.alpha_tstat, 2)}</td>
        <td class="num">${fmtNum(f.alpha_pvalue, 4)}</td>
        <td class="num">${fmtNum(b["Mkt-RF"], 2)}</td>
        <td class="num">${fmtNum(b["SMB"], 2)}</td>
        <td class="num">${fmtNum(b["HML"], 2)}</td>
        <td class="num">${fmtNum(b["RMW"], 2)}</td>
        <td class="num">${fmtNum(b["CMA"], 2)}</td>
        <td class="num">${fmtNum(b["UMD"], 2)}</td>
        <td class="num">${fmtNum(f.r_squared_adj, 3)}</td>
      </tr>`;
    })
    .join("");
  el.innerHTML = rows
    ? `<table><thead><tr>
        <th>Strategy</th><th class="num">Ann <span style="text-transform:none;">α</span></th><th class="num">HAC t</th><th class="num">p-val</th>
        <th class="num">Mkt-RF</th><th class="num">SMB</th><th class="num">HML</th>
        <th class="num">RMW</th><th class="num">CMA</th><th class="num">UMD</th><th class="num">Adj R²</th>
      </tr></thead><tbody>${rows}</tbody></table>`
    : `<div class="txt-muted">FF5+Momentum factor data not loaded.</div>`;
}

function renderBenchmarkTable() {
  const bk = STATE.bmBench;
  const rows = Object.entries(STUDY.strategies)
    .map(([sid, s]) => {
      const bm = s.benchmarks[bk] || {};
      return `<tr class="${sid === primaryId() ? "row-highlight" : ""}">
        <td>${SHORT[sid] || s.strategy_name}</td>
        <td class="num ${pctClass(bm.cagr_spread_pct)}">${fmtPct(bm.cagr_spread_pct, 2, true)}</td>
        <td class="num">${fmtNum(bm.beta, 3)}</td>
        <td class="num ${pctClass(bm.jensen_alpha_pct)}">${fmtPct(bm.jensen_alpha_pct, 2, true)}</td>
        <td class="num">${fmtPct(bm.tracking_error_pct)}</td>
        <td class="num">${fmtNum(bm.information_ratio, 3)}</td>
        <td class="num">${fmtNum(bm.treynor_ratio, 3)}</td>
        <td class="num">${fmtNum(bm.correlation, 3)}</td>
        <td class="num">${fmtNum(bm.r_squared, 3)}</td>
        <td class="num">${fmtPct(bm.up_capture_pct, 1)}</td>
        <td class="num">${fmtPct(bm.down_capture_pct, 1)}</td>
        <td class="num">${fmtPct(bm.monthly_beat_rate_pct, 1)}</td>
      </tr>`;
    })
    .join("");

  document.getElementById("bench-metrics-table").innerHTML = `<table>
    <thead><tr>
      <th>Strategy</th><th class="num">CAGR Spread</th><th class="num">Beta</th>
      <th class="num">Jensen <span style="text-transform:none;">α</span></th><th class="num">Track Err</th><th class="num">Info Ratio</th>
      <th class="num">Treynor</th><th class="num">Corr</th><th class="num">R²</th>
      <th class="num">Up Cap</th><th class="num">Down Cap</th><th class="num">Mo Beat%</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderCorrelationMatrix() {
  const cm = STUDY.correlation_matrix;
  const labels = cm.labels.map((l) => SHORT[l] || l);
  Plotly.newPlot(
    "chart-corr",
    [
      {
        z: cm.matrix,
        x: labels,
        y: labels,
        type: "heatmap",
        colorscale: "YlGnBu",
        zmin: 0,
        zmax: 1,
        text: cm.matrix.map((row) => row.map((v) => v.toFixed(2))),
        texttemplate: "%{text}",
        textfont: { size: 10 },
        hovertemplate: "%{x} vs %{y}: <b>%{z:.3f}</b><extra></extra>",
      },
    ],
    mergeLayout({
      hovermode: "closest",
      margin: { t: 16, r: 16, b: 105, l: 135 },
      xaxis: { tickangle: -35, automargin: true },
      yaxis: { autorange: "reversed", automargin: true },
    }),
    PLOTLY_CFG
  );
}

function renderRegimeChart() {
  const s = STUDY.strategies[STATE.regimeStrategy];
  const reg = s.regimes;
  const labels = [];
  const sAnn = [];
  const bAnn = [];
  const rowsHtml = [];

  for (const [grp, obj] of Object.entries(reg)) {
    for (const [lbl, st] of Object.entries(obj)) {
      if (st.insufficient_data) continue;
      labels.push(lbl);
      sAnn.push(st.ann_return_pct);
      bAnn.push(st.bench_ann_return_pct);
      rowsHtml.push(`<tr>
        <td style="text-transform:capitalize;" class="txt-muted">${grp}</td>
        <td style="font-weight:500;">${lbl}</td>
        <td class="num">${st.days} (${st.pct_time}%)</td>
        <td class="num ${pctClass(st.ann_return_pct)}">${fmtPct(st.ann_return_pct, 2, true)}</td>
        <td class="num">${fmtPct(st.bench_ann_return_pct, 2, true)}</td>
        <td class="num ${pctClass(st.ann_excess_pct)}">${fmtPct(st.ann_excess_pct, 2, true)}</td>
        <td class="num">${fmtPct(st.ann_vol_pct)}</td>
        <td class="num">${fmtNum(st.sharpe, 2)}</td>
      </tr>`);
    }
  }

  Plotly.newPlot(
    "chart-regimes",
    [
      { x: labels, y: sAnn, name: SHORT[s.strategy_id] || s.strategy_name, type: "bar", marker: { color: "#0F3D5E" } },
      { x: labels, y: bAnn, name: "SPY (S&P 500 TR)", type: "bar", marker: { color: "#94A3B8" } },
    ],
    mergeLayout({
      barmode: "group",
      yaxis: { title: "Annualized Return (%)", automargin: true },
      xaxis: { tickangle: -28, automargin: true },
      legend: { orientation: "h", y: 1.15, x: 0, font: { size: 11 } },
      margin: { t: 40, r: 20, b: 105, l: 96 },
    }),
    PLOTLY_CFG
  );

  document.getElementById("regime-table").innerHTML = `<table>
    <thead><tr>
      <th>Dimension</th><th>Regime (Lagged t-1)</th><th class="num">Days (% Time)</th>
      <th class="num">Strategy Ann Ret</th><th class="num">SPY Ann Ret</th><th class="num">Excess</th>
      <th class="num">Ann Vol</th><th class="num">Sharpe</th>
    </tr></thead>
    <tbody>${rowsHtml.join("")}</tbody>
  </table>`;
}

/* ==================== TAB 4: VALIDATION & ANTI-LEAKAGE ==================== */
function renderValidationTab() {
  // 0. Strategy-pool CPCV / PBO & Backtrader cross-check
  const pbo = STUDY.pool_cpcv_pbo || {};
  const pboEl = document.getElementById("cpcv-pbo-summary");
  if (pboEl && pbo.pbo_pct !== undefined) {
    const cls = pbo.pbo_pct < 25 ? "badge-pass" : pbo.pbo_pct < 50 ? "badge-warn" : "badge-fail";
    pboEl.innerHTML = `<div class="control-bar" style="gap:14px;">
      <span class="badge ${cls}">Pool PBO: ${pbo.pbo_pct}% (${pbo.verdict})</span>
      <span class="badge">CPCV Splits: ${pbo.n_splits} (${pbo.n_blocks} blocks, ${pbo.embargo_days}d embargo)</span>
      <span class="badge">Prob(OOS Loss): ${pbo.prob_oos_loss_pct}%</span>
      <span class="badge">Mean OOS Rank of IS Winner: ${pbo.mean_oos_rank_pct}%</span>
      <span class="badge">IS→OOS Slope: ${pbo.is_to_oos_slope}</span>
    </div>`;
  }
  const btEl = document.getElementById("backtrader-table");
  const btMap = STUDY.backtrader_validations || {};
  if (btEl) {
    const btRows = Object.entries(btMap)
      .map(([sid, v]) => {
        const nm = v.native_metrics || {};
        const bm = v.backtrader_metrics || {};
        const ok = v.reconciled ? '<span class="badge badge-pass">PASS</span>' : '<span class="badge badge-warn">CHECK</span>';
        return `<tr>
          <td>${SHORT[sid] || sid}</td>
          <td class="num">${fmtPct(nm.cagr_pct)}</td>
          <td class="num">${fmtPct(bm.cagr_pct)}</td>
          <td class="num">${fmtPct(v.cagr_diff_pct, 2, true)}</td>
          <td class="num">${fmtNum(nm.sharpe_ratio, 2)}</td>
          <td class="num">${fmtNum(bm.sharpe_ratio, 2)}</td>
          <td class="num">${fmtNum(v.daily_return_correlation, 4)}</td>
          <td class="num">${v.n_executed_orders}</td>
          <td>${ok}</td>
        </tr>`;
      })
      .join("");
    btEl.innerHTML = btRows
      ? `<table><thead><tr>
          <th>Top-3 Strategy</th><th class="num">Native CAGR</th><th class="num">Backtrader CAGR</th><th class="num">Diff</th>
          <th class="num">Native SR</th><th class="num">BT SR</th><th class="num">Daily Corr</th><th class="num">Orders</th><th>Status</th>
        </tr></thead><tbody>${btRows}</tbody></table>`
      : `<div class="txt-muted">Backtrader verification not yet run.</div>`;
  }

  // 1. Leakage audit matrix
  const lRows = Object.entries(STUDY.leakage_summary.details)
    .map(([sid, rep]) => {
      const cells = rep.checks
        .map((c) => {
          const badge = c.passed ? `<span class="badge badge-pass">PASS</span>` : `<span class="badge badge-fail">FAIL</span>`;
          return `<td style="text-align:center;" title="${c.details}">${badge}<div class="mono txt-muted" style="font-size:10px;margin-top:2px;">Δ=${c.max_diff.toExponential(0)}</div></td>`;
        })
        .join("");
      return `<tr><td class="mono" style="font-weight:600;">${sid}</td>${cells}</tr>`;
    })
    .join("");
  document.getElementById("leakage-table").innerHTML = `<table>
    <thead><tr>
      <th>Strategy ID</th>
      <th style="text-align:center;">Truncation Invariance</th>
      <th style="text-align:center;">Future Canary Shock</th>
      <th style="text-align:center;">E2E Causality</th>
      <th style="text-align:center;">Execution Lag</th>
      <th style="text-align:center;">Long-Only Simplex</th>
    </tr></thead>
    <tbody>${lRows}</tbody>
  </table>`;

  // 2. DSR + Block Bootstrap table
  const dRows = Object.entries(STUDY.strategies)
    .map(([sid, s]) => {
      const d = s.overfitting.dsr || {};
      const b = s.overfitting.bootstrap || {};
      const cCI = b.cagr_ci_pct || {};
      const sCI = b.sharpe_ci || {};
      const mCI = b.max_dd_ci_pct || {};
      return `<tr class="${sid === primaryId() ? "row-highlight" : ""}">
        <td>${SHORT[sid] || s.strategy_name}</td>
        <td class="num">${fmtNum(d.observed_sharpe, 2)}</td>
        <td class="num">${fmtNum(d.expected_max_null_sharpe, 2)}</td>
        <td class="num">${fmtPct(d.psr_vs_zero_pct, 1)}</td>
        <td class="num ${d.dsr_pct >= 95 ? "txt-pos" : d.dsr_pct >= 75 ? "" : "txt-muted"}">${fmtPct(d.dsr_pct, 1)}</td>
        <td class="num">${d.min_trl_years_95 ? d.min_trl_years_95.toFixed(1) + " y" : "—"}</td>
        <td class="num">[${fmtNum(cCI.p05, 1)}%, ${fmtNum(cCI.p95, 1)}%]</td>
        <td class="num">[${fmtNum(sCI.p05, 2)}, ${fmtNum(sCI.p95, 2)}]</td>
        <td class="num">[${fmtNum(mCI.p05, 1)}%, ${fmtNum(mCI.p95, 1)}%]</td>
      </tr>`;
    })
    .join("");
  document.getElementById("dsr-table").innerHTML = `<table>
    <thead><tr>
      <th>Strategy</th><th class="num">Obs SR</th><th class="num">Null Max SR (N=${STUDY.config.total_trials_for_dsr})</th>
      <th class="num">PSR(&gt;0)</th><th class="num">DSR%</th><th class="num">MinTRL (95%)</th>
      <th class="num">CAGR 90% CI</th><th class="num">Sharpe 90% CI</th><th class="num">MaxDD 90% CI</th>
    </tr></thead>
    <tbody>${dRows}</tbody>
  </table>`;

  // 3. WFO IS vs OOS bar chart & stitched OOS equity curves
  const wfEntries = Object.entries(STUDY.strategies).filter(([, s]) => s.walk_forward);
  Plotly.newPlot(
    "chart-wfo-bars",
    [
      { x: wfEntries.map(([id]) => SHORT[id] || id), y: wfEntries.map(([, s]) => s.walk_forward.mean_is_sharpe), name: "Mean IS Sharpe (Train)", type: "bar", marker: { color: "#94A3B8" } },
      { x: wfEntries.map(([id]) => SHORT[id] || id), y: wfEntries.map(([, s]) => s.walk_forward.mean_oos_sharpe), name: "Mean OOS Sharpe (Embargoed Test)", type: "bar", marker: { color: "#0F3D5E" } },
    ],
    mergeLayout({ barmode: "group", yaxis: { title: "Sharpe Ratio" }, xaxis: { tickangle: -18 }, margin: { t: 16, r: 16, b: 80, l: 55 } }),
    PLOTLY_CFG
  );

  const eqTraces = wfEntries.map(([id, s]) => ({
    x: s.walk_forward.stitched_oos_equity.map((p) => p.date),
    y: s.walk_forward.stitched_oos_equity.map((p) => p.value),
    name: SHORT[id] || id,
    mode: "lines",
    line: { color: PALETTE[id] || "#475569", width: 2 },
  }));
  Plotly.newPlot("chart-wfo-equity", eqTraces, mergeLayout({ yaxis: { type: "log", title: "Stitched OOS Value ($)" } }), PLOTLY_CFG);

  renderParamHeatmap();
  renderWfoFolds();
}

function renderParamHeatmap() {
  const s = STUDY.strategies[STATE.heatmapStrategy];
  const hm = s?.param_heatmap;
  if (!hm) return;
  Plotly.newPlot(
    "chart-param-hm",
    [
      {
        z: hm.z_sharpe,
        x: hm.values_x.map((v) => `${hm.param_x}=${v}`),
        y: hm.values_y.map((v) => `${hm.param_y}=${v}`),
        type: "heatmap",
        colorscale: "RdYlGn",
        text: hm.z_sharpe.map((row) => row.map((v) => v.toFixed(2))),
        texttemplate: "%{text}",
        hovertemplate: "%{x}<br>%{y}<br>Sharpe: <b>%{z:.3f}</b><extra></extra>",
      },
    ],
    mergeLayout({ hovermode: "closest", margin: { t: 20, r: 20, b: 64, l: 148 }, xaxis: { automargin: true }, yaxis: { automargin: true } }),
    PLOTLY_CFG
  );
  const sum = hm.summary;
  const status = sum.plateau_stability_pct >= 65 ? "badge-pass" : sum.plateau_stability_pct >= 40 ? "badge-warn" : "badge-fail";
  document.getElementById("param-hm-summary").innerHTML = `
    <div style="padding:12px;">
      <div class="badge ${status}" style="margin-bottom:12px;">Plateau Stability: ${sum.plateau_stability_pct}% of grid ≥ 75% max Sharpe</div>
      <table>
        <tbody>
          <tr><td>Median Sharpe across grid</td><td class="num">${fmtNum(sum.median_sharpe, 3)}</td></tr>
          <tr><td>Sharpe Range (Min – Max)</td><td class="num">${fmtNum(sum.min_sharpe, 3)} – ${fmtNum(sum.max_sharpe, 3)}</td></tr>
          <tr><td>Cross-Parameter Std Dev</td><td class="num">${fmtNum(sum.std_sharpe, 3)}</td></tr>
          <tr><td>Parameter X Axis</td><td class="mono" style="text-align:right;">${hm.param_x}</td></tr>
          <tr><td>Parameter Y Axis</td><td class="mono" style="text-align:right;">${hm.param_y}</td></tr>
        </tbody>
      </table>
      <p style="font-size:12px;color:var(--ink-secondary);margin-top:10px;">
        A high plateau stability percentage indicates performance arises from a persistent structural anomaly rather than fine-tuning a lucky parameter spike.
      </p>
    </div>`;
}

function renderWfoFolds() {
  const s = STUDY.strategies[STATE.wfoFoldStrategy];
  const wf = s?.walk_forward;
  if (!wf) return;
  const rows = wf.folds
    .map(
      (f) => `<tr>
        <td class="num">${f.fold}</td>
        <td class="mono">${f.train_start} → ${f.train_end}</td>
        <td class="num">${f.embargo_days} d</td>
        <td class="mono">${f.test_start} → ${f.test_end}</td>
        <td class="mono" style="font-size:11px;">${JSON.stringify(f.chosen_params)}</td>
        <td class="num">${fmtNum(f.is_sharpe, 2)}</td>
        <td class="num ${pctClass(f.oos_sharpe)}">${fmtNum(f.oos_sharpe, 2)}</td>
        <td class="num ${pctClass(f.oos_cagr_pct)}">${fmtPct(f.oos_cagr_pct)}</td>
        <td class="num txt-muted">${fmtPct(f.spy_oos_cagr_pct)}</td>
        <td class="num txt-neg">${fmtPct(f.oos_max_dd_pct)}</td>
      </tr>`
    )
    .join("");
  document.getElementById("wfo-folds-table").innerHTML = `
    <div style="margin-bottom:8px;font-size:12.5px;color:var(--ink-secondary);">
      <strong>Walk-Forward Efficiency (OOS/IS Sharpe):</strong> <span class="mono">${wf.walk_forward_efficiency ?? "—"}</span> •
      <strong>Stitched OOS CAGR:</strong> <span class="mono">${fmtPct(wf.stitched_oos_metrics.cagr_pct)}</span> •
      <strong>Stitched OOS MaxDD:</strong> <span class="mono txt-neg">${fmtPct(wf.stitched_oos_metrics.max_drawdown_pct)}</span>
    </div>
    <table><thead><tr>
      <th class="num">Fold</th><th>Train Window</th><th class="num">Embargo</th><th>OOS Test Window</th>
      <th>Frozen Train Params</th><th class="num">IS SR</th><th class="num">OOS SR</th>
      <th class="num">OOS CAGR</th><th class="num">SPY CAGR</th><th class="num">OOS MaxDD</th>
    </tr></thead><tbody>${rows}</tbody></table>`;
}

/* ==================== TAB 5: COSTS & DATA AUDIT ==================== */
function renderExecutionTab() {
  const audit = STUDY.data_audit;
  document.getElementById("survivorship-callout").innerHTML =
    `<strong>Data Integrity &amp; Survivorship Bias Disclosure:</strong> ${audit.survivorship_bias_disclosure}`;

  // Cost sensitivity chart
  const csTraces = Object.entries(STUDY.strategies)
    .filter(([sid]) => sid !== primaryId())
    .map(([sid, s]) => ({
      x: s.cost_sensitivity.curve.map((p) => p.one_way_bps),
      y: s.cost_sensitivity.curve.map((p) => p.cagr_pct),
      name: SHORT[sid] || sid,
      mode: "lines+markers",
      line: { color: PALETTE[sid] || "#475569", width: 2 },
    }));
  const spyCagr = STUDY.benchmarks.sp500_tr.metrics_full.cagr_pct;
  csTraces.push({
    x: [0, 50],
    y: [spyCagr, spyCagr],
    name: `SPY TR (${spyCagr}%)`,
    mode: "lines",
    line: { color: "#111827", width: 1.8, dash: "dash" },
  });
  Plotly.newPlot("chart-cost-sens", csTraces, mergeLayout({ xaxis: { title: "One-Way Cost (bps)" }, yaxis: { title: "Net CAGR (%)" } }), PLOTLY_CFG);

  // Macro chart
  const mc = STUDY.macro_context;
  Plotly.newPlot(
    "chart-macro",
    [
      { x: mc.dates, y: mc.rf_pct, name: "3M T-Bill DGS3MO % (L)", line: { color: "#0F3D5E", width: 2.2 } },
      { x: mc.dates, y: mc.vix, name: "VIX Index (R)", yaxis: "y2", line: { color: "#C2410C", width: 1.4 }, opacity: 0.85 },
    ],
    mergeLayout({
      margin: { t: 20, r: 72, b: 44, l: 58 },
      yaxis: { title: { text: "T-Bill Yield (%)", standoff: 10 }, automargin: true },
      yaxis2: { title: { text: "VIX", standoff: 14 }, overlaying: "y", side: "right", showgrid: false, automargin: true },
    }),
    PLOTLY_CFG
  );

  // Trading diagnostics table
  const tRows = Object.entries(STUDY.strategies)
    .map(([sid, s]) => {
      const tr = s.trading;
      const be = s.cost_sensitivity.breakeven_bps_vs_spy;
      return `<tr class="${sid === primaryId() ? "row-highlight" : ""}">
        <td>${SHORT[sid] || s.strategy_name}</td>
        <td class="mono">${tr.rebalance_frequency}</td>
        <td class="num">${fmtPct(tr.ann_one_way_turnover_pct, 0)}</td>
        <td class="num">${tr.avg_holding_period_days ? tr.avg_holding_period_days.toFixed(0) + " d" : "—"}</td>
        <td class="num">${fmtPct(tr.gross_cagr_pct)}</td>
        <td class="num">${fmtPct(tr.net_cagr_pct)}</td>
        <td class="num txt-neg">-${fmtNum(tr.cost_drag_bps_per_yr, 1)}</td>
        <td class="num">${be !== null ? fmtNum(be, 1) + " bps" : "< 0 bps"}</td>
        <td class="num">${fmtPct(tr.avg_cash_pct, 1)}</td>
        <td class="num">${fmtNum(tr.avg_positions, 1)}</td>
        <td class="num">${fmtNum(tr.effective_n_bets, 1)}</td>
      </tr>`;
    })
    .join("");
  document.getElementById("trading-table").innerHTML = `<table><thead><tr>
    <th>Strategy</th><th>Freq</th><th class="num">1-Way TO/yr</th><th class="num">Avg Hold</th>
    <th class="num">Gross CAGR</th><th class="num">Net CAGR</th><th class="num">Cost Drag (bps/yr)</th>
    <th class="num">Breakeven vs SPY</th><th class="num">Avg Cash%</th><th class="num">Avg Pos</th><th class="num">Eff. Bets</th>
  </tr></thead><tbody>${tRows}</tbody></table>`;

  renderExecutionCharts();

  // Data Audit table
  document.getElementById("data-audit-table").innerHTML = `<table><tbody>
    <tr><td>Trading Days Cached</td><td class="num">${audit.n_trading_days.toLocaleString()}</td></tr>
    <tr><td>Date Range</td><td class="mono" style="text-align:right;">${audit.date_start} → ${audit.date_end}</td></tr>
    <tr><td>Equities Fetched</td><td class="num">${audit.n_tickers}</td></tr>
    <tr><td>Duplicate Dates</td><td class="num">${audit.duplicate_dates}</td></tr>
    <tr><td>Missing After Inception</td><td class="num">${audit.total_missing_after_inception}</td></tr>
    <tr><td>OHLC Inversions</td><td class="num">${audit.ohlc_inversions_total}</td></tr>
    <tr><td>FRED ${audit.risk_free_rate.series} Range</td><td class="num">${audit.risk_free_rate.min_pct}% – ${audit.risk_free_rate.max_pct}%</td></tr>
    <tr><td>FRED VIX Observations</td><td class="num">${audit.vix_obs.toLocaleString()}</td></tr>
  </tbody></table>`;

  const extRows = (audit.extreme_moves_top_10 || [])
    .map((e) => `<tr><td class="mono" style="font-weight:600;">${e.ticker}</td><td class="mono">${e.date}</td><td class="num ${pctClass(e.return_pct)}">${fmtPct(e.return_pct, 2, true)}</td></tr>`)
    .join("");
  document.getElementById("extreme-moves-table").innerHTML = `<table>
    <thead><tr><th>Ticker</th><th>Date</th><th class="num">Daily Return</th></tr></thead>
    <tbody>${extRows || '<tr><td colspan="3" class="txt-muted">No extreme moves >35% detected.</td></tr>'}</tbody>
  </table>`;
}

function renderExecutionCharts() {
  const s = STUDY.strategies[STATE.execStrategy];
  const md = s.monthly_diagnostics;
  Plotly.newPlot(
    "chart-exposure",
    [
      { x: md.dates, y: md.invested_pct, name: "Invested Equities %", stackgroup: "one", line: { color: "#0F3D5E" }, fillcolor: "rgba(15,61,94,0.65)" },
      { x: md.dates, y: md.cash_pct, name: "Cash / T-Bills %", stackgroup: "one", line: { color: "#94A3B8" }, fillcolor: "rgba(148,163,184,0.45)" },
    ],
    mergeLayout({ yaxis: { title: "Allocation (%)", range: [0, 100] } }),
    PLOTLY_CFG
  );
  Plotly.newPlot(
    "chart-turnover",
    [
      { x: md.dates, y: md.turnover_pct, name: "Monthly 1-Way TO % (L)", type: "bar", marker: { color: "rgba(29,111,154,0.6)" } },
      { x: md.dates, y: md.cost_bps, name: "Cost Drag bps (R)", yaxis: "y2", mode: "lines", line: { color: "#C2410C", width: 1.5 } },
    ],
    mergeLayout({
      margin: { t: 20, r: 72, b: 44, l: 58 },
      yaxis: { title: { text: "Turnover (%)", standoff: 10 }, automargin: true },
      yaxis2: { title: { text: "Cost (bps)", standoff: 14 }, overlaying: "y", side: "right", showgrid: false, automargin: true },
    }),
    PLOTLY_CFG
  );
}

/* ==================== TAB 6: CUSTOM BACKTEST RUNNER ==================== */
function renderRunnerDynamicParams(strategyId) {
  const schema = STUDY.strategy_schemas.find((s) => s.strategy_id === strategyId);
  const box = document.getElementById("runner-dynamic-params");
  if (!schema || !schema.parameters.length) {
    box.innerHTML = `<div class="txt-muted" style="font-size:12.5px;">This strategy has no tunable parameters.</div>`;
    return;
  }
  box.innerHTML = schema.parameters
    .map((p) => {
      let input = "";
      if (p.type === "bool") {
        input = `<select data-param="${p.name}" data-ptype="bool">
          <option value="true" ${p.default ? "selected" : ""}>True</option>
          <option value="false" ${!p.default ? "selected" : ""}>False</option>
        </select>`;
      } else {
        const stepAttr = p.type === "int" ? 'step="1"' : 'step="any"';
        input = `<input type="number" data-param="${p.name}" data-ptype="${p.type}" value="${p.default}" ${p.min !== null ? `min="${p.min}"` : ""} ${p.max !== null ? `max="${p.max}"` : ""} ${stepAttr} />`;
      }
      return `<div class="field"><label>${p.label}</label>${input}<small>${p.description}</small></div>`;
    })
    .join("");
}

async function handleCustomRun(e) {
  e.preventDefault();
  const btn = document.getElementById("run-submit-btn");
  const status = document.getElementById("run-status");
  btn.disabled = true;
  status.textContent = "Running causal backtest + 5-point anti-leakage audit…";

  const params = {};
  document.querySelectorAll("#runner-dynamic-params [data-param]").forEach((el) => {
    const k = el.dataset.param;
    const t = el.dataset.ptype;
    if (t === "bool") params[k] = el.value === "true";
    else if (t === "int") params[k] = parseInt(el.value, 10);
    else params[k] = parseFloat(el.value);
  });

  const payload = {
    strategy_id: document.getElementById("run-strategy").value,
    params,
    rebalance_frequency: document.getElementById("run-rebal").value || null,
    execution_price: document.getElementById("run-exec-price").value,
    eval_start: document.getElementById("run-start").value,
    eval_end: document.getElementById("run-end").value || null,
    commission_bps: parseFloat(document.getElementById("run-comm").value),
    slippage_bps: parseFloat(document.getElementById("run-slip").value),
    max_weight_per_asset: parseFloat(document.getElementById("run-maxw").value),
    drift_threshold: parseFloat(document.getElementById("run-drift").value),
    earn_cash_yield: document.getElementById("run-cash-yield").checked,
    run_leakage_check: true,
  };

  try {
    const res = await fetch("/api/backtest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const rawText = await res.text();
    let data = null;
    try { data = JSON.parse(rawText); } catch (_) { data = null; }
    if (!res.ok) throw new Error((data && data.detail) || `HTTP ${res.status}: ${rawText.slice(0, 120)}`);
    if (!data) throw new Error("Unexpected non-JSON response from server.");
    renderCustomRunOutput(data);
    status.textContent = "Complete.";
  } catch (err) {
    status.textContent = `Error: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
}

function renderCustomRunOutput(d) {
  document.getElementById("runner-output").style.display = "block";
  const m = d.metrics_full;
  const spy = d.benchmarks.sp500_tr || {};
  const qqq = d.benchmarks.nasdaq_tr || {};
  const auditOk = d.leakage_audit?.all_passed;

  document.getElementById("runner-kpis").innerHTML = [
    { label: "Net CAGR", value: fmtPct(m.cagr_pct), sub: `Gross ${fmtPct(d.trading.gross_cagr_pct)} • TO ${fmtPct(d.trading.ann_one_way_turnover_pct, 0)}/yr` },
    { label: "Sharpe / Sortino", value: `${fmtNum(m.sharpe_ratio, 2)} / ${fmtNum(m.sortino_ratio, 2)}`, sub: `Vol ${fmtPct(m.ann_volatility_pct)} • MaxDD ${fmtPct(m.max_drawdown_pct)}` },
    { label: "Alpha vs SPY / QQQ", value: `${fmtPct(spy.jensen_alpha_pct, 2, true)}`, sub: `vs QQQ ${fmtPct(qqq.jensen_alpha_pct, 2, true)} • β=${fmtNum(spy.beta, 2)}` },
    { label: "Anti-Leakage Audit", value: auditOk ? "PASS" : "FAIL", sub: `DSR ${fmtPct(d.overfitting.dsr.dsr_pct, 1)} • ${d.trading.cost_drag_bps_per_yr} bps/yr drag` },
  ]
    .map((c) => `<div class="kpi-card"><div class="kpi-label">${c.label}</div><div class="kpi-value" style="font-size:20px;">${c.value}</div><div class="kpi-sub">${c.sub}</div></div>`)
    .join("");

  document.getElementById("runner-audit-line").textContent =
    `${d.strategy_name} (${d.eval_start} → ${d.eval_end}, freq=${d.rebalance_frequency}) • All 5 anti-leakage checks: ${auditOk ? "PASSED" : "FAILED"}`;

  // Align SPY & QQQ over custom date slice
  const d0 = d.series.dates[0];
  const dN = d.series.dates[d.series.dates.length - 1];
  const sliceBench = (bk) => {
    const b = STUDY.benchmarks[bk];
    const xs = [], ys = [];
    let base = null;
    for (let i = 0; i < b.series.dates.length; i++) {
      const dt = b.series.dates[i];
      if (dt >= d0 && dt <= dN) {
        if (base === null) base = b.series.equity_100[i];
        xs.push(dt);
        ys.push((b.series.equity_100[i] / base) * 100.0);
      }
    }
    return { x: xs, y: ys, name: SHORT[bk], line: { color: PALETTE[bk], width: 1.8, dash: "dot" } };
  };

  Plotly.newPlot(
    "chart-runner-eq",
    [
      { x: d.series.dates, y: d.series.equity_100, name: `Custom: ${d.strategy_name}`, line: { color: "#0F3D5E", width: 2.6 } },
      { x: d.series.dates, y: d.series.gross_equity_100, name: "Custom (Gross)", line: { color: "#94A3B8", width: 1.3, dash: "dash" } },
      sliceBench("sp500_tr"),
      sliceBench("nasdaq_tr"),
    ],
    mergeLayout({ yaxis: { type: "log", title: "Value ($, Base=100)" } }),
    PLOTLY_CFG
  );
}

/* ==================== TAB 7: LIVE BLOTTER & PDF DOSSIERS ==================== */
let _LAST_BLOTTER = null;

async function loadLiveBlotter() {
  const sid = document.getElementById("blotter-strategy")?.value || primaryId();
  const cap = Math.max(1000, Number(document.getElementById("blotter-capital")?.value || 100000));
  const meta = document.getElementById("blotter-meta");
  const tbody = document.getElementById("blotter-tbody");
  if (!tbody) return;
  meta.textContent = "Computing live target weights…";
  try {
    let data = null;
    if (!STATIC_MODE) {
      try {
        const resp = await fetch(`/api/blotter?strategy_id=${encodeURIComponent(sid)}&capital=${encodeURIComponent(cap)}`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        data = await resp.json();
      } catch (_) {
        data = null;
      }
    }
    if (!data) {
      if (!STATIC_BLOTTERS) {
        const r = await fetch("./data/blotters.json");
        if (!r.ok) throw new Error(`HTTP ${r.status} (./data/blotters.json)`);
        STATIC_BLOTTERS = await r.json();
      }
      const base = STATIC_BLOTTERS[sid];
      if (!base) throw new Error(`No pre-computed blotter available for ${sid}.`);
      const scale = cap / Number(base.capital_usd || 100000);
      const scaledRows = (base.rows || []).map((r) => {
        const notional = Number(r.target_weight_pct) * 0.01 * cap;
        const px = Number(r.ref_close_usd) || 0;
        const shares = px > 0 ? Math.floor(notional / px) : 0;
        const friction = Number(r.est_friction_usd || 0) * scale;
        return {
          ...r,
          target_notional_usd: Math.round(notional * 100) / 100,
          est_shares: shares,
          est_friction_usd: Math.round(friction * 100) / 100,
        };
      });
      data = { ...base, capital_usd: cap, rows: scaledRows };
    }
    _LAST_BLOTTER = data;
    meta.textContent = `Signal: ${data.signal_date} • Freq: ${data.rebalance_frequency} • Invested: ${data.invested_pct}% • Cash: ${data.cash_pct}% • ${data.n_positions} positions`;
    tbody.innerHTML = (data.rows || [])
      .map(
        (r) => `<tr>
          <td class="mono" style="font-weight:700;">${r.ticker}</td>
          <td>${r.sector}</td>
          <td class="num mono">${Number(r.target_weight_pct).toFixed(2)}%</td>
          <td class="num mono">$${Number(r.ref_close_usd).toFixed(2)}</td>
          <td class="num mono">$${Number(r.target_notional_usd).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          <td class="num mono">${r.est_shares}</td>
          <td class="num mono">$${Number(r.est_friction_usd).toFixed(2)}</td>
        </tr>`
      )
      .join("");
  } catch (err) {
    meta.textContent = `Blotter error: ${err.message}`;
  }
}

function downloadBlotterCsv() {
  if (!_LAST_BLOTTER || !_LAST_BLOTTER.rows?.length) return;
  const cols = Object.keys(_LAST_BLOTTER.rows[0]);
  const lines = [cols.join(",")].concat(
    _LAST_BLOTTER.rows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? "")).join(","))
  );
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `blotter_${_LAST_BLOTTER.strategy_id}_${_LAST_BLOTTER.signal_date}.csv`;
  a.click();
}

async function loadDossiersList() {
  const el = document.getElementById("dossiers-list");
  if (!el) return;
  try {
    let data = null;
    if (!STATIC_MODE) {
      try {
        const resp = await fetch("/api/dossiers");
        if (resp.ok) data = await resp.json();
      } catch (_) {
        data = null;
      }
    }
    if (!data) {
      if (!STATIC_DOSSIERS) {
        const resp = await fetch("./data/dossiers.json");
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        STATIC_DOSSIERS = await resp.json();
      }
      data = STATIC_DOSSIERS;
    }
    const items = data.dossiers || [];
    if (!items.length) {
      el.innerHTML = `<div style="color:var(--ink-muted);font-size:13px;">No dossiers found. Run <code>quantlab notebooks --execute --pdf</code>.</div>`;
      return;
    }
    el.innerHTML = items
      .map(
        (d) => `<div class="kpi-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
          <div>
            <div class="kpi-label">${d.type.toUpperCase()} DOSSIER • ${d.size_kb} KB</div>
            <div class="mono" style="font-size:12.5px;font-weight:700;word-break:break-all;margin-top:4px;">${d.filename}</div>
          </div>
          <a href="${d.download_url}" class="btn" style="text-align:center;text-decoration:none;font-size:12px;padding:6px 10px;" download>Download ${d.type.toUpperCase()}</a>
        </div>`
      )
      .join("");
  } catch (err) {
    el.innerHTML = `<div class="txt-neg">Failed to load dossiers: ${err.message}</div>`;
  }
}

window.addEventListener("DOMContentLoaded", init);
