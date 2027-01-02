/* QuantLab Prime — Dedicated Full-Width Strategy Deep Dive Tab (#tab-deepdive)
 *
 * Performance-first layout across 6 TOC-indexed research sections:
 *   01. Performance — Window-consistent KPIs, Equity/Drawdown/RS Chart, IS vs OOS & Top Drawdowns
 *   02. Verdict & Holdings — Research Diagnostic Verdict, Expanded Target vs Drifted EOD Holdings & Peer Fit
 *   03. Playbook & Rules — Visual Architecture Guide, Decision Tree, KaTeX Math & Rebalancing Timing
 *   04. Risk & Regimes — Rolling 1Y Risk/Alpha, Monthly Exposure/Turnover, Macro & Quant Regimes & Calendar
 *   05. Robustness & Proof — FF5+Mom, Cost Sensitivity, WFO, Parameter Stability, Survivorship & Anti-Leakage
 *   06. Execution Log & Exports — Recent 20 Rebalance Cycles, Offline HTML Playbook & Excel (.xlsx) Workbook
 */

import {
  STATE,
  STORE,
  ensureBlotters,
  ensureDetailsBundle,
  ensureExportsManifest,
  getMergedStrategy,
  primaryId,
  syncUrlHash,
} from "./state.js?v=68f91bfaea";
import {
  PALETTE,
  QUANT_SPECS,
  SHORT,
  bottleneckHumanLabel,
  buildLogDollarTicks,
  computeSliceStats,
  escapeHtml,
  fmtNum,
  fmtPct,
  formatSectorLabel,
  humanizeParamName,
  pctClass,
  tripleWin,
} from "./metrics.js?v=68f91bfaea";
import { plotChart } from "./charts.js?v=68f91bfaea";
import { getActiveSnapshot, helpIcon } from "./decision_hub.js?v=68f91bfaea";
import {
  buildAllocationEntries,
  buildDiagnosticNotesHtml,
  buildExportBarHtml,
  buildSiblingMatrixHtml,
  buildStrategyGuideHtml,
  fmtParamValue,
  wireXlsxExportButton,
} from "./strategy_guide_ui.js?v=68f91bfaea";
import { buildStandalonePlaybookHtml, triggerPlaybookDownload } from "./playbook_export.js?v=68f91bfaea";

export { buildLogDollarTicks };

const BENCH_OPTIONS = [
  { key: "voo_tr", label: "VOO" },
  { key: "sp500_tr", label: "SPY" },
  { key: "nasdaq_tr", label: "QQQ" },
  { key: "sp500_eq", label: "RSP" },
  { key: "russell1000_tr", label: "IWB" },
];

const ROLLING_METRIC_META = {
  sharpe: { label: "Rolling 1Y Sharpe", yTitle: "Sharpe Ratio", fmt: "num", zeroLine: true },
  volatility_pct: { label: "Rolling 1Y Volatility", yTitle: "Ann. Vol (%)", fmt: "pct", zeroLine: false },
  beta: { label: "Rolling 1Y Beta", yTitle: "Beta", fmt: "num", zeroLine: false, refOne: true },
  correlation: { label: "Rolling 1Y Correlation", yTitle: "Correlation (r)", fmt: "num", zeroLine: true },
  alpha_pct: { label: "Rolling 1Y Ann. Alpha", yTitle: "Alpha (%/yr)", fmt: "cagr", zeroLine: true },
};

/* ==================== PURE TESTABLE HELPERS ==================== */

/**
 * Slice a date-aligned parallel array strictly within [startDate, endDate].
 * Handles both full ISO dates (YYYY-MM-DD) and monthly labels (YYYY-MM).
 */
export function sliceTimeSeriesByWindow(dates, values, startDate, endDate) {
  if (!Array.isArray(dates) || !Array.isArray(values) || dates.length === 0) {
    return { dates: [], values: [] };
  }
  const n = Math.min(dates.length, values.length);
  const sFull = String(startDate || "");
  const eFull = String(endDate || "9999-12-31");
  const sYm = sFull.slice(0, 7);
  const eYm = eFull.slice(0, 7);

  const outDates = [];
  const outVals = [];
  for (let i = 0; i < n; i++) {
    const d = String(dates[i] || "");
    const lo = d.length === 7 ? sYm : sFull;
    const hi = d.length === 7 ? eYm : eFull;
    if (lo && d < lo) continue;
    if (hi && d > hi) continue;
    outDates.push(d);
    outVals.push(values[i]);
  }
  return { dates: outDates, values: outVals };
}

/**
 * Compute rebased Relative Strength index: 100 * (strategy / benchmark).
 * Values > 100 indicate cumulative outperformance vs the selected benchmark.
 */
export function computeRelativeStrengthSeries(stratRebased, bmRebased) {
  if (!Array.isArray(stratRebased) || !Array.isArray(bmRebased)) return [];
  const n = Math.min(stratRebased.length, bmRebased.length);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const sv = Number(stratRebased[i]);
    const bv = Number(bmRebased[i]);
    if (Number.isFinite(sv) && Number.isFinite(bv) && bv > 0) {
      out[i] = Number(((sv / bv) * 100.0).toFixed(3));
    } else {
      out[i] = null;
    }
  }
  return out;
}

/**
 * Build structured Full / In-Sample / Out-of-Sample metric comparison rows.
 */
export function buildIsOosComparisonRows(s) {
  const full = s?.metrics_full || {};
  const isM = s?.metrics_is || {};
  const oosM = s?.metrics_oos || {};

  const specs = [
    { label: "CAGR", key: "cagr_pct", kind: "pct_signed" },
    { label: "Total Return", key: "total_return_pct", kind: "pct_signed" },
    { label: "Annualized Volatility", key: "ann_volatility_pct", kind: "pct" },
    { label: "Sharpe Ratio", key: "sharpe_ratio", kind: "num2" },
    { label: "Sortino Ratio", key: "sortino_ratio", kind: "num2" },
    { label: "Calmar Ratio", key: "calmar_ratio", kind: "num2" },
    { label: "Max Drawdown", key: "max_drawdown_pct", kind: "pct_neg" },
    { label: "Ulcer Index", key: "ulcer_index_pct", kind: "pct" },
    { label: "Daily VaR / CVaR (95%)", key: "__var95__", kind: "pair" },
    { label: "Tail Ratio (95/5)", key: "tail_ratio", kind: "num2" },
    { label: "Skewness / Ex. Kurtosis", key: "__skew__", kind: "pair" },
    { label: "Monthly / Yearly Win Rate", key: "__win__", kind: "pair" },
    { label: "Best / Worst Month", key: "__bestmo__", kind: "pair" },
  ];

  const fmtCell = (obj, spec) => {
    if (!obj || Object.keys(obj).length === 0) return "—";
    if (spec.key === "__var95__") {
      if (obj.var_95_daily_pct === undefined && obj.cvar_95_daily_pct === undefined) return "—";
      return `${fmtPct(obj.var_95_daily_pct, 2)} / ${fmtPct(obj.cvar_95_daily_pct, 2)}`;
    }
    if (spec.key === "__skew__") {
      if (obj.skewness === undefined && obj.excess_kurtosis === undefined) return "—";
      return `${fmtNum(obj.skewness, 2)} / ${fmtNum(obj.excess_kurtosis, 1)}`;
    }
    if (spec.key === "__win__") {
      if (obj.win_rate_monthly_pct === undefined && obj.win_rate_yearly_pct === undefined) return "—";
      return `${fmtPct(obj.win_rate_monthly_pct, 0)} / ${fmtPct(obj.win_rate_yearly_pct, 0)}`;
    }
    if (spec.key === "__bestmo__") {
      if (obj.best_month_pct === undefined && obj.worst_month_pct === undefined) return "—";
      return `${fmtPct(obj.best_month_pct, 1, true)} / ${fmtPct(obj.worst_month_pct, 1)}`;
    }
    const v = obj[spec.key];
    if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
    if (spec.kind === "pct_signed") return fmtPct(v, 2, true);
    if (spec.kind === "pct" || spec.kind === "pct_neg") return fmtPct(v, 2);
    return fmtNum(v, 2);
  };

  return specs.map((spec) => ({
    label: spec.label,
    kind: spec.kind,
    fullRaw: full[spec.key],
    isRaw: isM[spec.key],
    oosRaw: oosM[spec.key],
    full: fmtCell(full, spec),
    is: fmtCell(isM, spec),
    oos: fmtCell(oosM, spec),
  }));
}

/* ==================== INTERNAL SELECTION & RENDERING ==================== */

function getOrderedDeepDiveIds(snap) {
  return Object.values(snap.strategies)
    .filter((s) => s.stats?.valid)
    .sort((a, b) => b.decisionScore - a.decisionScore)
    .map((s) => s.sid);
}

function resolveBenchmarkKey(snap) {
  const pref = STATE.ddBench || snap.spPrimaryKey;
  const bm = snap.benchmarks?.[pref];
  if (bm?.valid && bm?.coversStart !== false) return pref;
  if (pref === "voo_tr" && snap.benchmarks?.sp500_tr?.valid) return "sp500_tr";
  return snap.spPrimaryKey || "sp500_tr";
}

export function formatFillPrice(raw) {
  const k = String(raw || "next_open").toLowerCase();
  if (k === "next_open") return "Next Open (09:30 ET)";
  if (k === "next_close") return "Next Close (16:00 ET)";
  if (k === "next_vwap") return "Next VWAP (OHLC4)";
  return String(raw || "—");
}

/**
 * Pure testable window-consistent KPI resolver for Strategy Deep Dive.
 * Computes Net/Gross CAGR, cost drag, Sharpe, Sortino, MaxDD, Calmar, and Ulcer
 * strictly on the active evaluation window so Gross never appears below Net.
 */
export function computeDeepDiveWindowKpis(s, sWin, snap, rfArr = null) {
  const st = sWin?.stats || {};
  const tr = s?.trading || {};
  const mFull = s?.metrics_full || {};
  const startIdx = Number.isInteger(snap?.startIdx) ? snap.startIdx : 0;

  let grossCagr = null;
  const grossArr = s?.series?.gross_equity_100;
  if (Array.isArray(grossArr) && grossArr.length > startIdx + 15) {
    const gStats = computeSliceStats(grossArr, rfArr, startIdx, null, false);
    if (gStats?.valid) grossCagr = gStats.cagr;
  }
  if (grossCagr === null && startIdx === 0 && tr.gross_cagr_pct !== undefined) {
    grossCagr = Number(tr.gross_cagr_pct);
  }
  const netCagr = st.cagr ?? mFull.cagr_pct ?? null;
  let dragBps = null;
  if (grossCagr !== null && netCagr !== null) {
    dragBps = Math.max(0, Math.round((grossCagr - netCagr) * 100));
  } else if (startIdx === 0 && tr.cost_drag_bps_per_yr !== undefined) {
    dragBps = Math.round(Number(tr.cost_drag_bps_per_yr));
  }

  return {
    netCagr,
    grossCagr,
    dragBps,
    sharpe: st.sh ?? mFull.sharpe_ratio ?? null,
    sortino: st.sortino ?? (startIdx === 0 ? mFull.sortino_ratio : null),
    vol: st.vol ?? mFull.ann_volatility_pct ?? null,
    maxDd: st.dd ?? mFull.max_drawdown_pct ?? null,
    calmar: st.calmar ?? (startIdx === 0 ? mFull.calmar_ratio : null),
    ulcer: st.ulcer ?? (startIdx === 0 ? mFull.ulcer_index_pct : null),
  };
}

function resolveAutoDiagMode(s, snap) {
  if (STATE.ddDiagMode && STATE.ddDiagMode !== "auto") return STATE.ddDiagMode;
  const md = s?.monthly_diagnostics;
  if (md?.dates?.length && md?.invested_pct?.length) {
    const sliced = sliceTimeSeriesByWindow(md.dates, md.invested_pct, snap.startDate, snap.endDate);
    if (sliced.values.length >= 6) {
      const minInv = Math.min(...sliced.values.map((v) => Number(v ?? 100)));
      if (minInv >= 95.0) return "turnover";
    }
  }
  return "exposure";
}

export function renderCommandBar(sid, snap, orderedIds, s) {
  const curIdx = orderedIds.indexOf(sid);
  const prevSid = curIdx > 0 ? orderedIds[curIdx - 1] : null;
  const nextSid = curIdx >= 0 && curIdx < orderedIds.length - 1 ? orderedIds[curIdx + 1] : null;
  const isPinned = STATE.pinned.includes(sid);
  const activeBmKey = resolveBenchmarkKey(snap);
  const bmShort = SHORT[activeBmKey] || activeBmKey.toUpperCase();
  const freqLbl = s.strategy_guide?.rebalance_schedule?.frequency_label || s.rebalance_frequency;

  const switcherOptions = orderedIds
    .map((id, idx) => {
      const fam = STORE.core?.strategies?.[id]?.meta_v2?.family_short || "";
      return `<option value="${escapeHtml(id)}" ${id === sid ? "selected" : ""}>#${idx + 1} ${escapeHtml(SHORT[id] || id)}${fam ? ` · ${escapeHtml(fam)}` : ""}</option>`;
    })
    .join("");

  const windowPresets = [
    { label: "2000+ Full", year: 2000, date: null },
    { label: "2010-09+ VOO", year: 2010, date: "2010-09-10" },
    { label: "2011+ Active", year: 2011, date: "2011-01-03" },
    { label: "2021+ OOS", year: 2021, date: "2021-01-04" },
  ];

  const presetBtns = windowPresets
    .map((wp) => {
      const isActive = wp.date
        ? STATE.startDateOverride === wp.date
        : !STATE.startDateOverride && STATE.startYear === wp.year;
      return `<button type="button" class="preset-btn ${isActive ? "active" : ""}" data-dd-year="${wp.year}" ${wp.date ? `data-dd-date="${wp.date}"` : ""}>${wp.label}</button>`;
    })
    .join("");

  const benchBtns = BENCH_OPTIONS.map((bm) => {
    const bmObj = snap.benchmarks?.[bm.key];
    const disabled = !bmObj?.valid || bmObj?.coversStart === false;
    const active = activeBmKey === bm.key;
    return `<button type="button" class="seg-btn ${active ? "active" : ""}" data-dd-bench="${bm.key}" ${disabled ? 'disabled title="Not live at selected window start"' : ""}>${bm.label}</button>`;
  }).join("");

  const runnerBtn = !STORE.staticMode
    ? `<button type="button" class="btn btn-sm" id="dd-runner-btn">Custom Run →</button>`
    : "";

  const winTag = STATE.startDateOverride ? STATE.startDateOverride.slice(0, 7) : String(STATE.startYear);

  return `
    <div class="dd-command-bar card">
      <div class="dd-cmd-top">
        <div class="dd-cmd-identity">
          <div class="dd-cmd-step">
            <button type="button" class="btn btn-sm dd-step-btn" id="dd-prev-btn" ${prevSid ? "" : "disabled"} title="${prevSid ? `Previous: ${SHORT[prevSid] || prevSid} ([)` : "First ranked strategy"}">← Prev</button>
            <select id="dd-switcher" class="select-input dd-switcher" aria-label="Select strategy for deep dive">${switcherOptions}</select>
            <button type="button" class="btn btn-sm dd-step-btn" id="dd-next-btn" ${nextSid ? "" : "disabled"} title="${nextSid ? `Next: ${SHORT[nextSid] || nextSid} (])` : "Last ranked strategy"}">Next →</button>
          </div>
          <div class="dd-cmd-meta">
            <span class="badge badge-freq">${escapeHtml(freqLbl)} (${escapeHtml(s.rebalance_frequency || "M")})</span>
            <span class="dd-meta-text">${escapeHtml(s.meta_v2?.family_label || s.category || "")} · Effective Start <code>${escapeHtml(s.meta_v2?.effective_start_date || s.meta_v2?.first_active_date || s.eval_start || "—")}</code>${bottleneckHumanLabel(s.meta_v2?.bottleneck_input) ? ` (${escapeHtml(bottleneckHumanLabel(s.meta_v2?.bottleneck_input))})` : ""} · Window <code>${escapeHtml(snap.startDate)} → ${escapeHtml(snap.endDate)}</code></span>
          </div>
        </div>
        <div class="dd-cmd-actions">
          <button type="button" class="btn-chip ${isPinned ? "active" : ""}" id="dd-pin-btn">${isPinned ? "Pinned ✓" : "Pin"}</button>
          <button type="button" class="btn btn-primary btn-sm" id="dd-blotter-btn">Blotter →</button>
          ${runnerBtn}
        </div>
      </div>

      <button type="button" class="dd-mob-opts-btn" id="dd-mob-opts-toggle" aria-expanded="${STATE.ddMobileOptsOpen ? "true" : "false"}">
        <span>Window &amp; Benchmark</span>
        <span class="mono dd-mob-opts-summary">${escapeHtml(winTag)}+ · vs ${escapeHtml(activeBmKey === "voo_tr" ? "VOO" : activeBmKey === "nasdaq_tr" ? "QQQ" : activeBmKey === "sp500_tr" ? "SPY" : bmShort.split(" ")[0])} <span id="dd-mob-opts-caret">${STATE.ddMobileOptsOpen ? "▴" : "▾"}</span></span>
      </button>

      <div class="dd-cmd-controls ${STATE.ddMobileOptsOpen ? "mob-open" : ""}" id="dd-cmd-controls">
        <div class="dd-ctrl-group">
          <span class="ctrl-label">Window:</span>
          <div class="preset-group" id="dd-window-presets">${presetBtns}</div>
        </div>
        <div class="dd-ctrl-group">
          <span class="ctrl-label">Compare vs:</span>
          <div class="seg-group" id="dd-bench-toggle">${benchBtns}</div>
        </div>
      </div>
    </div>`;
}

/**
 * Pure testable Table of Contents generator for Strategy Deep Dive (6 Performance-First sections).
 * Produces a sticky left-rail TOC for desktop (>=1100px) and a sticky compact
 * dropdown TOC bar for tablet/mobile (<1100px).
 */
export function buildDeepDiveTocHtml(sid, s, sWin) {
  const diag = s?.strategy_guide?.diagnostics || {};
  const diagSt = String(diag.overall_status || "pass").toLowerCase();
  const diagPill = diagSt === "fail" ? "FRAGILE" : diagSt === "warn" ? "WATCH" : "PASS";
  const diagPillCls = diagSt === "fail" ? "toc-pill-fail" : diagSt === "warn" ? "toc-pill-warn" : "toc-pill-pass";
  const blotter = STORE.blotters?.[sid];
  const nHold = Array.isArray(blotter?.rows)
    ? blotter.rows.length
    : Array.isArray(s?.latest_holdings)
    ? s.latest_holdings.length
    : 0;
  const leakOk = sWin?.leakOk !== false;
  const shortTitle = SHORT[sid] || s?.strategy_name || sid;

  const sections = [
    {
      id: "dd-sec-perf",
      num: "01",
      label: "Performance",
      pill: sWin?.stats?.cagr !== undefined ? fmtPct(sWin.stats.cagr, 1) : "",
      pillCls: "toc-pill-neutral",
    },
    {
      id: "dd-sec-verdict",
      num: "02",
      label: "Verdict & Holdings",
      pill: diagPill,
      pillCls: diagPillCls,
      subs: [
        { id: "dd-holdings-card", label: `Holdings (${nHold})` },
        { id: "dd-diagnostics-card", label: "Diagnostics" },
      ],
    },
    {
      id: "dd-sec-playbook",
      num: "03",
      label: "Playbook & Rules",
      subs: [
        { id: "dd-strategy-rules", label: "Rules & Math" },
        { id: "dd-rebalance-schedule", label: "Rebalancing" },
      ],
    },
    { id: "dd-sec-risk", num: "04", label: "Risk & Regimes" },
    {
      id: "dd-sec-factors",
      num: "05",
      label: "Robustness & Proof",
      pill: leakOk ? "5/5" : "CHK",
      pillCls: leakOk ? "toc-pill-pass" : "toc-pill-fail",
      subs: [
        { id: "dd-cost-card", label: "Cost & Friction" },
        { id: "dd-leak-card", label: "Anti-Leakage" },
      ],
    },
    {
      id: "dd-sec-log",
      num: "06",
      label: "Execution Log",
      pill: `${(s?.execution_audit_sample || []).length || 0}`,
      pillCls: "toc-pill-neutral",
    },
  ];

  const railLinks = sections
    .map((sec, idx) => {
      const pill = sec.pill ? `<span class="dd-toc-pill ${sec.pillCls || ""}">${escapeHtml(sec.pill)}</span>` : "";
      const subHtml = Array.isArray(sec.subs)
        ? `<div class="dd-toc-subs">${sec.subs
            .map((sub) => `<a href="#${sub.id}" class="dd-toc-sublink" data-toc-target="${sub.id}">${escapeHtml(sub.label)}</a>`)
            .join("")}</div>`
        : "";
      return `
        <div class="dd-toc-group">
          <a href="#${sec.id}" class="dd-toc-link ${idx === 0 ? "active" : ""}" data-toc-sec="${sec.id}">
            <span class="dd-toc-num mono">${sec.num}</span>
            <span class="dd-toc-txt">${escapeHtml(sec.label)}</span>
            ${pill}
          </a>
          ${subHtml}
        </div>`;
    })
    .join("");

  const railHtml = `
    <aside class="dd-toc-rail" id="dd-toc-rail" aria-label="Strategy Deep Dive Table of Contents">
      <div class="dd-toc-head">
        <div class="dd-toc-eyebrow">Contents</div>
        <div class="dd-toc-strat" title="${escapeHtml(shortTitle)}">${escapeHtml(shortTitle)}</div>
      </div>
      <nav class="dd-toc-nav">${railLinks}</nav>
      <div class="dd-toc-foot">
        <button type="button" class="dd-toc-top-btn" id="dd-toc-top-btn">↑ Back to Top</button>
      </div>
    </aside>`;

  const mobileItems = sections
    .map((sec, idx) => {
      const pill = sec.pill ? `<span class="dd-toc-pill ${sec.pillCls || ""}">${escapeHtml(sec.pill)}</span>` : "";
      return `<a href="#${sec.id}" class="dd-toc-mob-link ${idx === 0 ? "active" : ""}" data-toc-sec="${sec.id}">
        <span class="dd-toc-num mono">${sec.num}</span>
        <span class="dd-toc-txt">${escapeHtml(sec.label)}</span>
        ${pill}
      </a>`;
    })
    .join("");

  const mobileBarHtml = `
    <div class="dd-toc-mobile" id="dd-toc-mobile">
      <button type="button" class="dd-toc-mob-trigger" id="dd-toc-mob-trigger" aria-expanded="false" aria-controls="dd-toc-mob-sheet">
        <span class="dd-toc-mob-left">
          <span class="dd-toc-eyebrow-inline">Contents</span>
          <span class="dd-toc-mob-active" id="dd-toc-mob-active">01 Performance</span>
        </span>
        <span class="dd-toc-mob-caret" id="dd-toc-mob-caret">▾</span>
      </button>
      <nav class="dd-toc-mob-sheet" id="dd-toc-mob-sheet" aria-label="Jump to Deep Dive section">
        ${mobileItems}
      </nav>
    </div>`;

  return { railHtml, mobileBarHtml, sections };
}

function buildFamilySiblings(sid, snap) {
  const cur = getMergedStrategy(sid);
  const group = cur?.strategy_guide?.playbook_ui?.comparison_group;
  if (!group) return [];
  const rows = [];
  for (const id of Object.keys(snap.strategies || {})) {
    const ms = getMergedStrategy(id);
    const sw = snap.strategies[id];
    const pb = ms?.strategy_guide?.playbook_ui;
    if (!ms || !sw?.stats?.valid || pb?.comparison_group !== group) continue;
    rows.push({
      sid: id,
      label: SHORT[id] || ms.strategy_name || id,
      fitLabel: pb.fit_label || ms.meta_v2?.family_short || "",
      cagr: sw.stats.cagr,
      sharpe: sw.stats.sh,
      maxDd: sw.stats.dd,
      turnover: ms.trading?.ann_one_way_turnover_pct ?? null,
    });
  }
  rows.sort((a, b) => (Number(b.sharpe) || -99) - (Number(a.sharpe) || -99));
  if (rows.length <= 9) return rows;
  const top = rows.slice(0, 9);
  if (!top.some((r) => r.sid === sid)) {
    const me = rows.find((r) => r.sid === sid);
    if (me) top[8] = me;
  }
  return top;
}

function hasActiveHistoryDisclosure(s, snap) {
  const meta = s.meta_v2 || {};
  return Boolean(meta.pct_days_cash > 5.0 || (meta.data_complete_date && meta.data_complete_date > snap.startDate));
}

function renderPerformanceFirstSection(sid, s, sWin, snap, bmKey, bmStats) {
  const meta = s.meta_v2 || {};
  const m = s.metrics_full || {};
  const tr = s.trading || {};
  const dsr = s.overfitting?.dsr || {};
  const boot = s.overfitting?.bootstrap || {};
  const bmShort = (SHORT[bmKey] || bmKey.toUpperCase()).split(" ")[0];
  const bmTag = BENCH_OPTIONS.find((b) => b.key === bmKey)?.label || bmShort;
  const bmLabel = SHORT[bmKey] || bmKey.toUpperCase();
  const winTag = snap.startDate.slice(0, 7);

  const rfArr = STORE.core?.series_meta?.rf_daily || null;
  const k = computeDeepDiveWindowKpis(s, sWin, snap, rfArr);
  const bmMatched =
    sWin.isMatchedSlice && bmKey === snap.spPrimaryKey
      ? sWin.bmSpMatched
      : sWin.isMatchedSlice && bmKey === "nasdaq_tr"
      ? sWin.bmQqqMatched
      : sWin.isMatchedSlice && STORE.core?.benchmarks?.[bmKey]?.series?.equity_100
      ? computeSliceStats(STORE.core.benchmarks[bmKey].series.equity_100, rfArr, sWin.matchStartIdx, null, false)
      : bmStats;
  const cagrSpread = (k.netCagr ?? 0) - (bmMatched?.cagr ?? 0);
  const ddDelta = Math.abs(bmMatched?.dd ?? 0) - Math.abs(k.maxDd ?? 0);
  const effTag = (sWin.matchedStartDate || snap.startDate).slice(0, 7);

  let disclosure = "";
  if (hasActiveHistoryDisclosure(s, snap)) {
    const effDate = meta.effective_start_date || meta.data_complete_date || meta.first_active_date || "—";
    const bnLbl = bottleneckHumanLabel(meta.bottleneck_input);
    disclosure = `<div class="callout callout-warn dd-disclosure">
      <strong>Effective Start Note:</strong> Mandatory inputs live since <code>${escapeHtml(effDate)}</code>${bnLbl ? ` (${escapeHtml(bnLbl)})` : ""} — ${fmtPct(meta.pct_days_cash, 1)} of active days in risk-free cash. Pre-inception periods are excluded from regime win-rate scores and dynamically trimmed from charts.
    </div>`;
  }

  const dsrPct = Number(dsr.dsr_pct ?? 0);
  const dsrCls = dsrPct >= 90 ? "txt-pos" : dsrPct < 50 ? "txt-warn" : "";
  const bootStr = boot.cagr_ci_pct
    ? `<span>90% CI ${fmtPct(boot.cagr_ci_pct.p05, 1)}–${fmtPct(boot.cagr_ci_pct.p95, 1)}</span><span>Full</span>`
    : `<span>PSR ${fmtPct(dsr.psr_vs_zero_pct, 1)}</span>`;

  const grossSub =
    k.grossCagr !== null
      ? `<span>Gross ${fmtPct(k.grossCagr, 1)}</span><span>Drag −${k.dragBps ?? 0}bp</span>`
      : `<span>Net of 5bp + impact</span>`;

  const isOosRows = buildIsOosComparisonRows(s)
    .map(
      (r) => `<tr>
        <td><strong>${escapeHtml(r.label)}</strong></td>
        <td class="num mono ${r.kind === "pct_signed" ? pctClass(r.fullRaw) : r.kind === "pct_neg" ? "txt-neg" : ""}">${escapeHtml(r.full)}</td>
        <td class="num mono ${r.kind === "pct_signed" ? pctClass(r.isRaw) : r.kind === "pct_neg" ? "txt-neg" : ""}">${escapeHtml(r.is)}</td>
        <td class="num mono ${r.kind === "pct_signed" ? pctClass(r.oosRaw) : r.kind === "pct_neg" ? "txt-neg" : ""}">${escapeHtml(r.oos)}</td>
      </tr>`
    )
    .join("");

  const ddRows = (m.top_drawdowns || [])
    .map(
      (d) => `<tr>
        <td class="mono">${escapeHtml(d.peak_date)}</td>
        <td class="mono">${escapeHtml(d.trough_date)}</td>
        <td class="mono">${escapeHtml(d.recovery_date || "Ongoing")}</td>
        <td class="num mono txt-neg">${fmtPct(d.depth_pct, 1)}</td>
        <td class="num mono">${d.duration_trading_days ?? d.duration_days ?? "—"} d</td>
      </tr>`
    )
    .join("");

  const showScale = STATE.ddPerfMode === "equity";

  return `
    <section id="dd-sec-perf" class="dd-section-wrap">
      ${disclosure}
      <div class="dd-kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">CAGR (${escapeHtml(effTag)}+) ${helpIcon("cagr")}</div>
          <div class="kpi-value ${pctClass(k.netCagr)}">${fmtPct(k.netCagr)}</div>
          <div class="kpi-sub mono">${grossSub}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Sharpe / Sortino ${helpIcon("sharpe")}</div>
          <div class="kpi-value">${fmtNum(k.sharpe, 2)}<span class="kpi-val-dim"> / ${fmtNum(k.sortino, 2)}</span></div>
          <div class="kpi-sub mono"><span>Vol ${fmtPct(k.vol, 1)}</span><span>Score ${Math.round(sWin.decisionScore)}/100</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Max DD / Calmar ${helpIcon("calmar")}</div>
          <div class="kpi-value txt-neg">${fmtPct(k.maxDd, 1)}<span class="kpi-val-dim"> / ${fmtNum(k.calmar, 2)}</span></div>
          <div class="kpi-sub mono"><span>Ulcer ${fmtPct(k.ulcer, 1)}</span><span>${ddDelta >= 0 ? `+${ddDelta.toFixed(1)}pp vs ${escapeHtml(bmTag)}` : `${ddDelta.toFixed(1)}pp vs ${escapeHtml(bmTag)}`}</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Spread vs ${escapeHtml(bmTag)} (${escapeHtml(effTag)}+)</div>
          <div class="kpi-value ${pctClass(cagrSpread)}">${fmtPct(cagrSpread, 2, true)}</div>
          <div class="kpi-sub mono"><span>${escapeHtml(bmTag)} ${fmtPct(bmMatched?.cagr, 1)}</span><span>Sh ${fmtNum(bmMatched?.sh, 2)}</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">DSR Confidence ${helpIcon("dsr")}</div>
          <div class="kpi-value ${dsrCls}">${fmtPct(dsr.dsr_pct, 1)}</div>
          <div class="kpi-sub mono">${bootStr}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Turnover &amp; Hold (Full)</div>
          <div class="kpi-value">${fmtPct(tr.ann_one_way_turnover_pct, 0)}<span class="kpi-val-dim">/yr</span></div>
          <div class="kpi-sub mono"><span>Bets ${fmtNum(tr.effective_n_bets, 1)}</span><span>Hold ${fmtNum(tr.avg_holding_period_days, 0)}d</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Performance, Underwater Drawdown &amp; Relative Strength</h2>
            <div class="card-subtitle">${escapeHtml(SHORT[sid] || sid)} Net &amp; Gross vs ${escapeHtml(bmLabel)} and QQQ (${escapeHtml(sWin.matchedStartDate || snap.startDate)} → ${escapeHtml(snap.endDate)}${sWin.isMatchedSlice ? " · Dynamically rebased to $100" : ""})</div>
          </div>
          <div class="control-bar">
            <div class="seg-group" id="dd-perf-mode">
              <button type="button" class="seg-btn ${STATE.ddPerfMode === "equity" ? "active" : ""}" data-val="equity">Equity ($100)</button>
              <button type="button" class="seg-btn ${STATE.ddPerfMode === "drawdown" ? "active" : ""}" data-val="drawdown">Drawdown %</button>
              <button type="button" class="seg-btn ${STATE.ddPerfMode === "relative" ? "active" : ""}" data-val="relative">Relative vs BM</button>
            </div>
            ${
              showScale
                ? `<div class="seg-group" id="dd-perf-scale">
                     <button type="button" class="seg-btn ${STATE.ddPerfScale === "log" ? "active" : ""}" data-val="log">Log</button>
                     <button type="button" class="seg-btn ${STATE.ddPerfScale === "linear" ? "active" : ""}" data-val="linear">Linear</button>
                   </div>`
                : ""
            }
          </div>
        </div>
        <div id="chart-dd-perf" class="chart-box tall"></div>
      </div>

      <div class="grid-2 dd-grid-top">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Full-History vs. In-Sample vs. Out-of-Sample</h2>
              <div class="card-subtitle">Structural stability across 2000–2020 (IS) and 2021–2026 (OOS)</div>
            </div>
            <span class="swipe-hint">← Swipe →</span>
          </div>
          <div class="table-wrap"><table>
            <thead>
              <tr><th>Metric</th><th class="num">Full</th><th class="num">IS (00–20)</th><th class="num">OOS (21+)</th></tr>
            </thead>
            <tbody>${isOosRows}</tbody>
          </table></div>
        </div>

        <div class="dd-stack-col">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Daily Return Distribution vs. Normal</h2>
                <div class="card-subtitle">Mean ${fmtPct(s.histogram?.mean_pct, 3, true)}/d · Std ${fmtPct(s.histogram?.std_pct, 2)}/d · Skew ${fmtNum(m.skewness, 2)} · Kurtosis ${fmtNum(m.excess_kurtosis, 1)}</div>
              </div>
            </div>
            <div id="chart-dd-hist" class="chart-box short"></div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Top 5 Historical Drawdowns</h2>
                <div class="card-subtitle">Worst peak-to-trough stress events &amp; recovery length</div>
              </div>
              <span class="swipe-hint">← Swipe →</span>
            </div>
            <div class="table-wrap"><table>
              <thead><tr><th>Peak</th><th>Trough</th><th>Recovery</th><th class="num">Depth</th><th class="num">Days</th></tr></thead>
              <tbody>${ddRows || '<tr><td colspan="5" class="txt-muted">No drawdowns recorded.</td></tr>'}</tbody>
            </table></div>
          </div>
        </div>
      </div>
    </section>`;
}

function renderVerdictHoldingsSection(sid, s, sWin, snap) {
  const stratPbo = STORE.core?.strategy_cpcv_pbo?.[sid];
  const poolPboPct = STORE.core?.pool_cpcv_pbo?.pbo_pct;
  const pboHtml = stratPbo
    ? `<span class="badge ${stratPbo.pbo_pct < 25 ? "badge-pass" : stratPbo.pbo_pct < 50 ? "badge-warn" : "badge-fail"}">PBO: ${stratPbo.pbo_pct}% (${escapeHtml(stratPbo.verdict)}) ${helpIcon("pbo")}</span>`
    : `<span class="badge ${poolPboPct >= 50 ? "badge-warn" : ""}" title="Per-strategy CPCV/PBO is computed for ≥3-variant parameter families">Pool PBO: ${poolPboPct ?? "—"}% ${helpIcon("pbo")}</span>`;

  const bt = STORE.details?.backtrader_validations?.[sid];
  const btHtml = bt
    ? `<span class="badge ${bt.reconciled ? "badge-pass" : "badge-warn"}">Backtrader: ${bt.reconciled ? "PASS" : "CHECK"} (r=${fmtNum(bt.daily_return_correlation, 4)}) ${helpIcon("backtrader")}</span>`
    : `<span class="badge">Backtrader: Top-3 Only</span>`;

  const wfo = s.walk_forward;
  const wfoHtml = wfo
    ? `<span class="badge ${Number(wfo.mean_oos_sharpe) >= 0.4 ? "badge-pass" : "badge-warn"}">WFO OOS SR: ${fmtNum(wfo.mean_oos_sharpe, 2)} ${helpIcon("wfe")}</span>`
    : `<span class="badge">WFO: Fixed-Rule</span>`;

  const hideCaveat = hasActiveHistoryDisclosure(s, snap);
  const diagHtml = buildDiagnosticNotesHtml(s, "dd", { hideCaveat });
  const siblings = buildFamilySiblings(sid, snap);
  const siblingHtml = buildSiblingMatrixHtml(s, siblings);

  // Side-by-side Last Rebalance Target (from engine-stateful blotter) vs Current Drifted EOD (study_bundle)
  const blotter = STORE.blotters?.[sid];
  const driftedList = Array.isArray(blotter?.current_holdings) && blotter.current_holdings.length
    ? blotter.current_holdings
    : s.latest_holdings || [];
  const driftedMap = new Map(driftedList.map((h) => [h.ticker, Number(h.weight_pct ?? 0)]));
  const nameMap = new Map((s.latest_holdings || []).map((h) => [h.ticker, h.name || h.ticker]));

  const targetRows = Array.isArray(blotter?.rows)
    ? blotter.rows.map((r) => ({
        ticker: r.ticker,
        name: nameMap.get(r.ticker) || r.ticker,
        sector: formatSectorLabel(r.ticker, r.sector),
        target_pct: Number(r.target_weight_pct ?? 0),
        drifted_pct: driftedMap.has(r.ticker) ? driftedMap.get(r.ticker) : null,
      }))
    : (s.latest_holdings || []).map((h) => ({
        ticker: h.ticker,
        name: h.name || h.ticker,
        sector: formatSectorLabel(h.ticker, h.sector),
        target_pct: null,
        drifted_pct: Number(h.weight_pct ?? 0),
      }));

  if (s.category !== "Composite" && !targetRows.some((r) => r.ticker === "CASH")) {
    const sumTarget = targetRows.reduce((acc, r) => acc + (r.target_pct ?? 0), 0);
    const sumDrifted = targetRows.reduce((acc, r) => acc + (r.drifted_pct ?? 0), 0);
    const hasTarget = targetRows.some((r) => r.target_pct !== null);
    const remTarget = hasTarget ? Math.max(0, 100 - sumTarget) : null;
    const remDrifted = Math.max(0, 100 - sumDrifted);
    if ((remTarget !== null && remTarget > 0.5) || remDrifted > 0.5) {
      const zeroCash = s.meta_v2?.earn_cash_yield === false || sid.endsWith("_cash0");
      targetRows.push({
        ticker: "CASH",
        name: zeroCash ? "Uninvested Cash (0.0% Yield)" : "Uninvested Cash (T-Bills)",
        sector: zeroCash ? "Cash (0% Yield)" : "Cash (T-Bills)",
        target_pct: remTarget !== null ? Number(remTarget.toFixed(2)) : null,
        drifted_pct: Number(remDrifted.toFixed(2)),
      });
    }
  }

  const sigDate = blotter?.target_signal_date || blotter?.signal_date || s.strategy_guide?.rebalance_schedule?.last_rebalance_date || "—";
  const execDate = blotter?.target_exec_date || "—";
  const asOfDate = blotter?.holdings_as_of || s.eval_end || "—";
  const nextRebal = blotter?.next_rebalance_est || "Next scheduled close";

  const holdTableRows = targetRows
    .map(
      (r, idx) => `<tr>
        <td class="mono txt-muted">${idx + 1}</td>
        <td class="mono" style="font-weight:700;">${escapeHtml(r.ticker)}</td>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.sector)}</td>
        <td class="num mono"><strong>${r.target_pct !== null ? fmtPct(r.target_pct, 2) : "—"}</strong></td>
        <td class="num mono txt-muted">${r.drifted_pct !== null ? fmtPct(r.drifted_pct, 2) : "—"}</td>
      </tr>`
    )
    .join("");

  return `
    <section id="dd-sec-verdict" class="dd-section-wrap">
      <div class="drawer-val-strip dd-val-strip">
        <span class="badge ${sWin.leakOk ? "badge-pass" : "badge-fail"}">Anti-Leakage: ${sWin.leakOk ? "5/5 PASS" : "CHECK"}</span>
        ${pboHtml}
        ${wfoHtml}
        ${btHtml}
        ${s.meta_v2?.is_leveraged ? '<span class="badge badge-warn">2×/3× Leveraged ETF Sleeve</span>' : '<span class="badge">Unlevered 1×</span>'}
      </div>

      ${diagHtml}

      <div class="grid-2 dd-grid-top" id="dd-holdings-card">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Current Sector / Asset-Class Breakdown</h2>
              <div class="card-subtitle">Drifted EOD allocation as of <code>${escapeHtml(asOfDate)}</code> across GICS sectors &amp; tactical ETFs</div>
            </div>
          </div>
          <div id="chart-dd-sectors" class="chart-box dd-donut-box"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Current Holdings &amp; Last Rebalance Target (${targetRows.length} positions)</h2>
              <div class="card-subtitle">Engine Target <code>${escapeHtml(sigDate)}</code> (filled <code>${escapeHtml(execDate)}</code>) vs. Drifted EOD <code>${escapeHtml(asOfDate)}</code> · Next est. <code>${escapeHtml(nextRebal)}</code></div>
            </div>
            <div class="control-bar">
              <span class="swipe-hint">← Swipe →</span>
              <button type="button" class="btn btn-primary btn-sm" id="dd-holdings-blotter-btn">Size Orders in Blotter →</button>
            </div>
          </div>
          <div class="table-wrap dd-scroll-table"><table>
            <thead>
              <tr><th>#</th><th>Ticker</th><th>Name</th><th>Sector / Asset Class</th><th class="num">Target Wt</th><th class="num">Drifted EOD</th></tr>
            </thead>
            <tbody>${holdTableRows || '<tr><td colspan="6" class="txt-muted">100% Risk-Free Cash (3M T-Bills) — no risky holdings on latest signal date.</td></tr>'}</tbody>
          </table></div>
        </div>
      </div>

      ${siblingHtml}
    </section>`;
}

function renderPlaybookSection(sid, s, snap) {
  const guideHtml = buildStrategyGuideHtml(s, {
    layout: "two-col",
    idPrefix: "dd",
    siblings: [],
    includeDiagnostics: false,
    includeSiblings: false,
  });
  return `
    <section id="dd-sec-playbook" class="dd-section-wrap">
      ${guideHtml}
    </section>`;
}

function renderRollingExposureSection(s, snap) {
  const activeDiag = resolveAutoDiagMode(s, snap);
  const autoSwitched = STATE.ddDiagMode === "auto" && activeDiag === "turnover";
  const diagSub = autoSwitched
    ? "Always ~100% invested across equities &amp; safe-haven ETFs — showing active monthly turnover &amp; realized friction"
    : "Tracks defensive cash rotation, realized turnover, friction cost &amp; breadth over time";
  return `
    <section id="dd-sec-rolling" class="dd-section-wrap">
      <div class="grid-2 dd-grid-top">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Rolling 252-Day Risk &amp; Alpha Diagnostics</h2>
              <div class="card-subtitle">Time-varying Sharpe, volatility, beta, correlation &amp; alpha across market cycles</div>
            </div>
            <div class="control-bar">
              <div class="seg-group" id="dd-roll-metric">
                <button type="button" class="seg-btn ${STATE.ddRollingMetric === "sharpe" ? "active" : ""}" data-val="sharpe">Sharpe</button>
                <button type="button" class="seg-btn ${STATE.ddRollingMetric === "volatility_pct" ? "active" : ""}" data-val="volatility_pct">Vol %</button>
                <button type="button" class="seg-btn ${STATE.ddRollingMetric === "beta" ? "active" : ""}" data-val="beta">Beta</button>
                <button type="button" class="seg-btn ${STATE.ddRollingMetric === "correlation" ? "active" : ""}" data-val="correlation">Corr</button>
                <button type="button" class="seg-btn ${STATE.ddRollingMetric === "alpha_pct" ? "active" : ""}" data-val="alpha_pct">Alpha</button>
              </div>
              <div class="seg-group" id="dd-roll-bench">
                <button type="button" class="seg-btn ${STATE.ddRollingBench === "spy" ? "active" : ""}" data-val="spy">vs SPY</button>
                <button type="button" class="seg-btn ${STATE.ddRollingBench === "qqq" ? "active" : ""}" data-val="qqq">vs QQQ</button>
              </div>
            </div>
          </div>
          <div id="chart-dd-rolling" class="chart-box"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Monthly Activity, Exposure &amp; Turnover</h2>
              <div class="card-subtitle" id="dd-diag-sub">${diagSub}</div>
            </div>
            <div class="seg-group" id="dd-diag-mode">
              <button type="button" class="seg-btn ${activeDiag === "exposure" ? "active" : ""}" data-val="exposure">Invested / Cash</button>
              <button type="button" class="seg-btn ${activeDiag === "turnover" ? "active" : ""}" data-val="turnover">Turnover &amp; Cost</button>
              <button type="button" class="seg-btn ${activeDiag === "positions" ? "active" : ""}" data-val="positions">Positions</button>
            </div>
          </div>
          <div id="chart-dd-diag" class="chart-box"></div>
        </div>
      </div>
    </section>`;
}

function renderRegimesCalendarSection(s, sWin, snap) {
  const macroRows = snap.macroRanges
    .filter((mr) => mr.inWindow)
    .map((mr) => {
      const st = sWin.macro[mr.index];
      const bs = snap.bmMacroSpy[mr.index];
      const bq = snap.bmMacroQqq[mr.index];
      if (!st?.valid) return "";
      if (st.is_cash) {
        return `<tr><td><strong>${escapeHtml(mr.label)}</strong></td><td colspan="7" class="txt-muted"><span class="pill-cash">CASH</span> (${fmtPct(st.pct_cash, 0)} risk-free cash — excluded)</td></tr>`;
      }
      if (st.is_pre_inception) {
        return `<tr><td><strong>${escapeHtml(mr.label)}</strong></td><td colspan="7" class="txt-muted"><span class="pill-cash">Pre-Inception</span> (mandatory SEC XBRL / ETF inputs not yet live — excluded)</td></tr>`;
      }
      const ws = tripleWin(st, bs);
      const wq = tripleWin(st, bq);
      return `<tr>
        <td><strong>${escapeHtml(mr.label)}</strong><div class="sc-fam-sub">${st.days}d</div></td>
        <td class="num mono ${pctClass(st.cagr)}">${fmtPct(st.cagr, 1, true)}</td>
        <td class="num mono">${fmtNum(st.sh, 2)}</td>
        <td class="num mono txt-neg">${fmtPct(st.dd, 1)}</td>
        <td class="num mono txt-muted">${fmtPct(bs?.cagr, 1, true)} / ${fmtPct(bs?.dd, 1)}</td>
        <td class="num mono txt-muted">${fmtPct(bq?.cagr, 1, true)} / ${fmtPct(bq?.dd, 1)}</td>
        <td class="num">${ws.isTriple ? '<span class="badge badge-pass">3/3</span>' : `<span class="mono">${ws.score3}/3</span>`}</td>
        <td class="num">${wq.isTriple ? '<span class="badge badge-pass">3/3</span>' : `<span class="mono">${wq.score3}/3</span>`}</td>
      </tr>`;
    })
    .join("");

  const quantRows = QUANT_SPECS.map((qs) => {
    const st = sWin.quant?.[qs.key];
    const bs = snap.bmQuantSpy?.[qs.key];
    const bq = snap.bmQuantQqq?.[qs.key];
    if (!st?.valid) return "";
    const ws = tripleWin(st, bs);
    const wq = tripleWin(st, bq);
    return `<tr>
      <td><strong>${escapeHtml(qs.label)}</strong><div class="sc-fam-sub">${st.days}d</div></td>
      <td class="num mono ${pctClass(st.cagr)}">${fmtPct(st.cagr, 1, true)}</td>
      <td class="num mono">${fmtNum(st.sh, 2)}</td>
      <td class="num mono txt-neg">${fmtPct(st.dd, 1)}</td>
      <td class="num">${ws.isTriple ? '<span class="badge badge-pass">3/3</span>' : `<span class="mono">${ws.score3}/3</span>`}</td>
      <td class="num">${wq.isTriple ? '<span class="badge badge-pass">3/3</span>' : `<span class="mono">${wq.score3}/3</span>`}</td>
    </tr>`;
  }).join("");

  const r3 = sWin.r3 || {};
  const r3Bars = r3.n_windows
    ? [
        { label: "Beat SPY CAGR", val: r3.spy_cagr_pct, tone: "pos" },
        { label: "Beat SPY Sharpe", val: r3.spy_sh_pct, tone: "pos" },
        { label: "Smaller DD vs SPY", val: r3.spy_dd_pct, tone: "pos" },
        { label: "3/3 Triple-Win vs SPY", val: r3.spy_3w_pct, tone: "accent" },
        { label: "Beat QQQ CAGR", val: r3.qqq_cagr_pct, tone: "pos" },
        { label: "Beat QQQ Sharpe", val: r3.qqq_sh_pct, tone: "pos" },
        { label: "Smaller DD vs QQQ", val: r3.qqq_dd_pct, tone: "pos" },
        { label: "3/3 Triple-Win vs QQQ", val: r3.qqq_3w_pct, tone: "accent" },
      ]
        .map(
          (b) => `<div class="dd-hit-row">
            <span class="dd-hit-lbl">${b.label}</span>
            <div class="dd-hit-track"><div class="dd-hit-fill dd-hit-${b.tone}" style="width:${Math.max(0, Math.min(100, Number(b.val || 0)))}%;"></div></div>
            <span class="dd-hit-val mono">${fmtPct(b.val, 0)}</span>
          </div>`
        )
        .join("")
    : `<div class="empty-inline">Not enough active history in this window for 3-year (756d) rolling windows.</div>`;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hmRows = (s.monthly_heatmap || [])
    .filter((r) => Number(r.year) >= parseInt(snap.startDate.slice(0, 4), 10))
    .map((r) => {
      const cells = [];
      for (let mo = 1; mo <= 12; mo++) {
        const v = r[String(mo)];
        if (v === null || v === undefined) {
          cells.push(`<td class="hm-cell txt-muted">—</td>`);
        } else {
          const alpha = Math.min(0.65, Math.abs(v) / 10.0);
          const bg = v >= 0 ? `rgba(21,128,61,${alpha})` : `rgba(185,28,28,${alpha})`;
          const fg = alpha > 0.38 ? "#fff" : "#0f172a";
          cells.push(`<td class="hm-cell mono" style="background:${bg};color:${fg};">${v.toFixed(1)}</td>`);
        }
      }
      return `<tr><td class="mono" style="font-weight:600;">${r.year}</td>${cells.join("")}<td class="num mono ${pctClass(r.annual)}" style="font-weight:700;">${fmtPct(r.annual, 1, true)}</td></tr>`;
    })
    .join("");

  return `
    <section id="dd-sec-regimes" class="dd-section-wrap">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Macro Market Regimes vs. SPY &amp; QQQ</h2>
            <div class="card-subtitle">Geometric CAGR, Sharpe &amp; Max DD across distinct historical macro cycles (${sWin.macroWinsSpy}/${sWin.macroActive} SPY · ${sWin.macroWinsQqq}/${sWin.macroActive} QQQ 3/3 wins)</div>
          </div>
          <span class="swipe-hint">← Swipe table →</span>
        </div>
        <div class="table-wrap"><table>
          <thead><tr>
            <th>Macro Regime</th><th class="num">CAGR</th><th class="num">Sharpe</th><th class="num">Max DD</th>
            <th class="num">SPY (CAGR/DD)</th><th class="num">QQQ (CAGR/DD)</th><th class="num">vs SPY</th><th class="num">vs QQQ</th>
          </tr></thead>
          <tbody>${macroRows || '<tr><td colspan="8" class="txt-muted">No full macro regimes inside window.</td></tr>'}</tbody>
        </table></div>
      </div>

      <div class="grid-2 dd-grid-top">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Conditional Quant Regimes (t−1 Lagged)</h2>
              <div class="card-subtitle">Trend (SPY vs 200SMA), Volatility (VIX) &amp; 3M Rate Direction</div>
            </div>
            <span class="swipe-hint">← Swipe →</span>
          </div>
          <div class="table-wrap"><table>
            <thead><tr><th>Quant Regime</th><th class="num">CAGR</th><th class="num">Sharpe</th><th class="num">Max DD</th><th class="num">vs SPY</th><th class="num">vs QQQ</th></tr></thead>
            <tbody>${quantRows}</tbody>
          </table></div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Rolling 3-Year (756d) Hit Rates ${helpIcon("rolling3y")}</h2>
              <div class="card-subtitle">${r3.n_windows ? `Across ${r3.n_windows} overlapping monthly-step 3Y windows (${fmtPct(r3.both_3w_pct, 0)} simultaneous 3/3 vs both)` : "Insufficient active window length"}</div>
            </div>
          </div>
          <div class="dd-hitrate-bars">${r3Bars}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Monthly Net Returns Calendar (%)</h2>
            <div class="card-subtitle">Compounded monthly and calendar-year net returns since ${escapeHtml(snap.startDate.slice(0, 4))}</div>
          </div>
          <span class="swipe-hint">← Swipe table →</span>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Year</th>${months.map((mo) => `<th style="text-align:center;">${mo}</th>`).join("")}<th class="num">Annual</th></tr></thead>
          <tbody>${hmRows || '<tr><td colspan="14" class="txt-muted">No calendar data available.</td></tr>'}</tbody>
        </table></div>
      </div>
    </section>`;
}

function renderFactorsRobustnessSection(sid, s) {
  const ff5 = s.ff5_mom;
  const cs = s.cost_sensitivity;
  const wfo = s.walk_forward;
  const ph = s.param_heatmap;
  const delist = s.delisting_sensitivity;
  const leak = s.leakage_audit;
  const bt = STORE.details?.backtrader_validations?.[sid];

  const ff5Sub = ff5
    ? `Annualized Alpha <strong class="${pctClass(ff5.alpha_ann_pct)}">${fmtPct(ff5.alpha_ann_pct, 2, true)}</strong> (HAC t=${fmtNum(ff5.alpha_tstat, 2)}, p=${fmtNum(ff5.alpha_pvalue, 3)}) · Adj R²=${fmtNum(ff5.r_squared_adj, 3)} (${ff5.n_obs?.toLocaleString()} obs)`
    : "Factor regression unavailable for this strategy.";

  const costSub = cs
    ? `Breakeven one-way friction vs SPY (${fmtPct(cs.spy_cagr_pct, 2)}): <strong>${cs.breakeven_bps_vs_spy >= 50 ? "> 50 bps" : `${fmtNum(cs.breakeven_bps_vs_spy, 1)} bps`}</strong>`
    : "Cost sensitivity curve unavailable.";

  // Walk-Forward panel
  let wfoPanel = "";
  if (wfo && Array.isArray(wfo.folds) && wfo.folds.length) {
    const foldRows = wfo.folds
      .map(
        (f) => `<tr>
          <td class="mono">#${f.fold}</td>
          <td class="mono">${escapeHtml(f.test_start)} → ${escapeHtml(f.test_end)}</td>
          <td class="mono" style="font-size:11px;">${escapeHtml(
            Object.entries(f.chosen_params || {})
              .map(([k, v]) => `${humanizeParamName(k)}=${fmtParamValue(v)}`)
              .join(", ") || "default"
          )}</td>
          <td class="num mono">${fmtNum(f.is_sharpe, 2)}</td>
          <td class="num mono ${pctClass(f.oos_sharpe)}">${fmtNum(f.oos_sharpe, 2)}</td>
          <td class="num mono ${pctClass(f.oos_cagr_pct)}">${fmtPct(f.oos_cagr_pct, 1, true)}</td>
          <td class="num mono txt-muted">${fmtPct(f.spy_oos_cagr_pct, 1, true)}</td>
          <td class="num mono txt-neg">${fmtPct(f.oos_max_dd_pct, 1)}</td>
        </tr>`
      )
      .join("");

    wfoPanel = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Walk-Forward Validation (${wfo.n_folds} Folds · ${wfo.embargo_days || 21}d Embargo)</h2>
            <div class="card-subtitle">Mean IS Sharpe <strong>${fmtNum(wfo.mean_is_sharpe, 2)}</strong> → Mean OOS Sharpe <strong>${fmtNum(wfo.mean_oos_sharpe, 2)}</strong> · Efficiency <strong>${wfo.walk_forward_efficiency ?? "—"}</strong> · Stitched OOS CAGR <strong>${fmtPct(wfo.stitched_oos_metrics?.cagr_pct, 1)}</strong></div>
          </div>
        </div>
        <div id="chart-dd-wfo" class="chart-box short" style="margin-bottom:14px;"></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Fold</th><th>OOS Test Window</th><th>Selected Params</th><th class="num">IS Sh</th><th class="num">OOS Sh</th><th class="num">OOS CAGR</th><th class="num">SPY OOS</th><th class="num">OOS Max DD</th></tr></thead>
          <tbody>${foldRows}</tbody>
        </table></div>
      </div>`;
  } else {
    wfoPanel = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Walk-Forward Parameter Optimization</h2>
            <div class="card-subtitle">Fixed-rule / zero-tuned-grid specification</div>
          </div>
        </div>
        <div class="callout" style="margin:0;">
          <strong>No Parameter-Grid WFO Required:</strong> This strategy runs fixed institutional rules without an inner optimization grid; evaluate its <strong>IS (2000–2020) vs. OOS (2021+)</strong> table and <strong>5-Point Anti-Leakage Proof</strong> directly.
        </div>
      </div>`;
  }

  // Parameter Heatmap panel (optional: 4 flagship grid-tested strategies)
  const paramPanel = ph
    ? `<div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">2D Parameter Plateau Stability (${escapeHtml(humanizeParamName(ph.param_x))} × ${escapeHtml(humanizeParamName(ph.param_y))})</h2>
            <div class="card-subtitle">Median Sharpe ${fmtNum(ph.summary?.median_sharpe, 3)} · Range [${fmtNum(ph.summary?.min_sharpe, 2)}, ${fmtNum(ph.summary?.max_sharpe, 2)}] · Plateau Stability <strong>${fmtPct(ph.summary?.plateau_stability_pct, 0)}</strong></div>
          </div>
          <div class="seg-group" id="dd-param-metric">
            <button type="button" class="seg-btn ${STATE.ddParamMetric === "z_sharpe" ? "active" : ""}" data-val="z_sharpe">Sharpe</button>
            <button type="button" class="seg-btn ${STATE.ddParamMetric === "z_cagr" ? "active" : ""}" data-val="z_cagr">CAGR %</button>
          </div>
        </div>
        <div id="chart-dd-param" class="chart-box short"></div>
      </div>`
    : "";

  // Delisting Haircut Sensitivity
  const delistScenarios = Array.isArray(delist) ? delist : delist?.scenarios || [];
  const delistCard = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Delisting / Survivorship Haircut Stress</h2>
          <div class="card-subtitle">${delist?.n_index_exit_events !== undefined ? `${delist.n_index_exit_events} PIT index-exit events (${fmtPct(delist.total_exited_weight_pct, 1)} cumulative exited weight)` : "Applied to stock-picking S&P 500 PIT strategies"}</div>
        </div>
        <span class="swipe-hint">← Swipe →</span>
      </div>
      ${
        delistScenarios.length
          ? `<div class="table-wrap"><table>
               <thead><tr><th>Exit Loss Haircut</th><th class="num">Adj CAGR</th><th class="num">Adj Sharpe</th><th class="num">Adj Max DD</th></tr></thead>
               <tbody>${delistScenarios
                 .map(
                   (d) => `<tr><td class="mono">${fmtPct(d.haircut_pct, 0)} loss on exit</td><td class="num mono">${fmtPct(d.cagr_pct ?? d.adj_cagr_pct)}</td><td class="num mono">${fmtNum(d.sharpe ?? d.adj_sharpe, 3)}</td><td class="num mono txt-neg">${fmtPct(d.max_dd_pct)}</td></tr>`
                 )
                 .join("")}</tbody>
             </table></div>`
          : `<div class="empty-inline">Pure ETF strategy — zero single-stock PIT delisting exit events.</div>`
      }
    </div>`;

  // 5-Point Anti-Leakage Proof + Backtrader Reconciliation
  const leakRows = (leak?.checks || [])
    .map(
      (ck) => `<tr>
        <td><strong>${escapeHtml(ck.check_name)}</strong><div class="sc-fam-sub">${escapeHtml(ck.details || "")}</div></td>
        <td class="num"><span class="badge ${ck.passed ? "badge-pass" : "badge-fail"}">${ck.passed ? "PASS" : "FAIL"}</span></td>
        <td class="num mono">${ck.max_diff === 0 ? "0.0" : Number(ck.max_diff).toExponential(1)}</td>
      </tr>`
    )
    .join("");

  const btCheckNote =
    bt && !bt.reconciled
      ? `<div class="bt-explain-note">Why CHECK? Our strict threshold flags CAGR differences &gt;100 bps. Despite high daily-return agreement (<code>r = ${fmtNum(bt.daily_return_correlation, 4)}</code>), Backtrader executes whole-share broker lots with explicit cash-buffer rounding across ${bt.n_executed_orders?.toLocaleString()} orders, which compounds slightly differently on high-turnover 3× daily-reset ETFs.</div>`
      : "";

  const btSummary = bt
    ? `<div class="callout ${bt.reconciled ? "" : "callout-warn"}" style="margin-top:12px;margin-bottom:0;">
         <strong>Independent Backtrader Reconciliation (${escapeHtml(bt.engine || "Backtrader")}):</strong>
         <span class="badge ${bt.reconciled ? "badge-pass" : "badge-warn"}" style="margin:0 6px;">${bt.reconciled ? "RECONCILED" : "CHECK"}</span>
         Daily Return Corr <code>r = ${fmtNum(bt.daily_return_correlation, 4)}</code> ·
         Native CAGR <code>${fmtPct(bt.native_metrics?.cagr_pct, 2)}</code> vs Backtrader <code>${fmtPct(bt.backtrader_metrics?.cagr_pct, 2)}</code>
         (${bt.n_executed_orders?.toLocaleString()} orders across ${bt.n_tickers_loaded} tickers).
         ${btCheckNote}
       </div>`
    : "";

  const leakCard = `
    <div class="card" id="dd-leak-card">
      <div class="card-header">
        <div>
          <h2 class="card-title">5-Point Anti-Leakage Proof &amp; Engine Verification</h2>
          <div class="card-subtitle">Automated causality invariants verified directly on this strategy</div>
        </div>
        <div class="control-bar">
          <span class="badge ${leak?.all_passed !== false ? "badge-pass" : "badge-fail"}">${leak?.all_passed !== false ? "5/5 PASS" : "CHECK"}</span>
          <span class="swipe-hint">← Swipe →</span>
        </div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Causality Check</th><th class="num">Status</th><th class="num">Max Diff</th></tr></thead>
        <tbody>${leakRows || '<tr><td colspan="3" class="txt-muted">Audit details unavailable.</td></tr>'}</tbody>
      </table></div>
      ${btSummary}
    </div>`;

  return `
    <section id="dd-sec-factors" class="dd-section-wrap">
      <div class="grid-2 dd-grid-top">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Fama-French 5-Factor + Momentum Attribution ${helpIcon("hact")}</h2>
              <div class="card-subtitle">${ff5Sub}</div>
            </div>
            <div class="seg-group" id="dd-ff5-mode">
              <button type="button" class="seg-btn ${STATE.ddFf5Mode === "betas" ? "active" : ""}" data-val="betas">Factor Betas</button>
              <button type="button" class="seg-btn ${STATE.ddFf5Mode === "contrib" ? "active" : ""}" data-val="contrib">Return Contrib %</button>
            </div>
          </div>
          <div id="chart-dd-ff5" class="chart-box short"></div>
        </div>

        <div class="card" id="dd-cost-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Transaction Cost Sensitivity &amp; Breakeven</h2>
              <div class="card-subtitle">${costSub}</div>
            </div>
          </div>
          <div id="chart-dd-cost" class="chart-box short"></div>
        </div>
      </div>

      ${wfoPanel}
      ${paramPanel}

      <div class="grid-2 dd-audit-grid dd-grid-top">
        ${delistCard}
        ${leakCard}
      </div>
    </section>`;
}

function renderExecutionLogSection(sid, s, snap) {
  const auditSample = s.execution_audit_sample || [];
  const allLagOk = auditSample.length > 0 && auditSample.every((r) => Number(r.lag_trading_days) >= 1);
  const auditRows = auditSample
    .slice()
    .reverse()
    .map(
      (r) => `<tr>
        <td class="mono">${escapeHtml(r.signal_date)}</td>
        <td class="mono">${escapeHtml(r.execution_date)}</td>
        <td class="num mono"><span class="badge ${Number(r.lag_trading_days) >= 1 ? "badge-pass" : "badge-fail"}">+${r.lag_trading_days}d</span></td>
        <td class="dd-nowrap">${escapeHtml(formatFillPrice(r.execution_price))}</td>
        <td class="num mono">${r.n_target_positions ?? "—"}</td>
        <td class="num mono">${fmtPct(r.one_way_turnover_pct, 1)}</td>
        <td class="num mono">${fmtNum(r.cost_bps, 2)} bp</td>
      </tr>`
    )
    .join("");

  const exportBarHtml = buildExportBarHtml(sid, snap, STORE.staticMode, STORE.exportsManifest?.[sid], "dd");

  return `
    <section id="dd-sec-log" class="dd-section-wrap">
      ${exportBarHtml}
      <details class="card dd-collapsible-card" id="dd-audit-log-details">
        <summary class="dd-collapse-summary">
          <div class="dd-collapse-head">
            <div>
              <h2 class="card-title">Recent Rebalance Execution Audit Log (Latest ${auditSample.length} Cycles)</h2>
              <div class="card-subtitle">Verifies exact signal close (<code>t</code> 16:00 ET) → execution open (<code>t+1</code> 09:30 ET) lag, one-way turnover &amp; realized friction</div>
            </div>
            <div class="dd-collapse-right">
              ${allLagOk ? '<span class="badge badge-pass">100% +1d Open Lag</span>' : ""}
              <span class="dd-collapse-caret">Inspect Log ▾</span>
            </div>
          </div>
        </summary>
        <div class="dd-collapse-body">
          <div class="table-wrap"><table>
            <thead><tr>
              <th>Signal Date (16:00 ET)</th><th>Execution Date (09:30 ET)</th><th class="num">Lag</th><th>Fill Price</th>
              <th class="num">Positions</th><th class="num">1-Way Turnover</th><th class="num">Realized Cost</th>
            </tr></thead>
            <tbody>${auditRows || '<tr><td colspan="7" class="txt-muted">Execution audit sample unavailable.</td></tr>'}</tbody>
          </table></div>
        </div>
      </details>
    </section>`;
}

/* ==================== PLOTLY CHART RENDERERS ==================== */

function renderPerformanceChart(sid, s, sWin, snap, bmKey, bmStats) {
  const startIdx = snap.startIdx;
  const matchIdx = Math.max(startIdx, sWin.matchStartIdx ?? startIdx);
  const needsTrim = matchIdx > startIdx;
  const xDates = needsTrim ? snap.dates.slice(matchIdx - startIdx) : snap.dates;
  const rfArr = STORE.core?.series_meta?.rf_daily || null;
  const mode = STATE.ddPerfMode || "equity";
  const bmLabel = SHORT[bmKey] || bmKey.toUpperCase();
  const sColor = PALETTE[sid] || "#0F3D5E";

  const stratMatched = needsTrim
    ? computeSliceStats(s.series.equity_100, rfArr, matchIdx, null, true)
    : sWin.stats;
  const bmEqArr = STORE.core?.benchmarks?.[bmKey]?.series?.equity_100 || null;
  const bmMatched =
    needsTrim && bmEqArr
      ? computeSliceStats(bmEqArr, rfArr, matchIdx, null, true)
      : bmStats;
  const qqqEqArr = STORE.core?.benchmarks?.nasdaq_tr?.series?.equity_100 || null;
  const qqqMatched =
    bmKey !== "nasdaq_tr" && snap.bmQqq?.valid
      ? needsTrim && qqqEqArr
        ? computeSliceStats(qqqEqArr, rfArr, matchIdx, null, true)
        : snap.bmQqq
      : null;

  if (mode === "drawdown") {
    const traces = [
      {
        x: xDates,
        y: stratMatched.drawdown,
        name: `${SHORT[sid] || sid} Drawdown`,
        fill: "tozeroy",
        fillcolor: "rgba(15, 61, 94, 0.14)",
        line: { color: sColor, width: 2.2 },
      },
      {
        x: xDates,
        y: bmMatched.drawdown,
        name: `${bmLabel} Drawdown`,
        line: { color: PALETTE[bmKey] || "#BE123C", width: 1.6, dash: "dash" },
      },
    ];
    if (qqqMatched?.valid) {
      traces.push({
        x: xDates,
        y: qqqMatched.drawdown,
        name: "QQQ Drawdown",
        line: { color: PALETTE.nasdaq_tr, width: 1.4, dash: "dot" },
      });
    }
    plotChart(
      "chart-dd-perf",
      traces,
      { yaxis: { title: "Drawdown (%)", ticksuffix: "%", rangemode: "tozero" } },
      { touchLine: { valueFmt: "pct", xType: "date" } }
    );
    return;
  }

  if (mode === "relative") {
    const rel = computeRelativeStrengthSeries(stratMatched.rebased, bmMatched.rebased);
    const traces = [
      {
        x: xDates,
        y: rel,
        name: `${SHORT[sid] || sid} ÷ ${bmLabel.split(" ")[0]} (Base=100)`,
        line: { color: sColor, width: 2.5 },
        fill: "tonexty",
      },
      {
        x: [xDates[0], xDates[xDates.length - 1]],
        y: [100, 100],
        name: "Parity (100)",
        line: { color: "#94A3B8", width: 1.2, dash: "dash" },
        hoverinfo: "skip",
      },
    ];
    plotChart(
      "chart-dd-perf",
      traces,
      { yaxis: { title: `Relative Strength vs ${bmLabel.split(" ")[0]} (Base=100)` } },
      { touchLine: { valueFmt: "idx", xType: "date" } }
    );
    return;
  }

  // Equity mode (Net + Gross + Selected BM + QQQ) — all trimmed & dynamically rebased to $100 at matchIdx
  const grossArr = s.series?.gross_equity_100;
  const traces = [
    {
      x: xDates,
      y: stratMatched.rebased,
      name: `${SHORT[sid] || sid} (Net)`,
      line: { color: sColor, width: 2.6 },
    },
  ];
  if (grossArr && grossArr.length > matchIdx) {
    const grossSlice = computeSliceStats(grossArr, rfArr, matchIdx, null, true);
    if (grossSlice?.valid && grossSlice.rebased) {
      traces.push({
        x: xDates,
        y: grossSlice.rebased,
        name: "Gross (Before Costs)",
        line: { color: "#94A3B8", width: 1.5, dash: "dash" },
      });
    }
  }
  traces.push({
    x: xDates,
    y: bmMatched.rebased,
    name: bmLabel,
    line: { color: PALETTE[bmKey] || "#111827", width: 1.8, dash: "dash" },
  });
  if (qqqMatched?.valid) {
    traces.push({
      x: xDates,
      y: qqqMatched.rebased,
      name: "QQQ",
      line: { color: PALETTE.nasdaq_tr, width: 1.6, dash: "dot" },
    });
  }
  const isLog = STATE.ddPerfScale === "log";
  const logYAxis = isLog ? { ...buildLogDollarTicks(traces), title: "Growth of $100 (Log)" } : { type: "linear", title: "Growth of $100 ($)", tickprefix: "$" };
  plotChart(
    "chart-dd-perf",
    traces,
    { yaxis: logYAxis },
    { touchLine: { valueFmt: "usd", xType: "date" } }
  );
}

function renderHistogramChart(s) {
  const el = document.getElementById("chart-dd-hist");
  const h = s.histogram;
  if (!el || !h?.centers?.length) {
    if (el) el.innerHTML = `<div class="empty-inline">Return histogram unavailable.</div>`;
    return;
  }
  const maxD = Math.max(
    ...(h.density || [0]).map((v) => Number(v) || 0),
    ...(h.normal_pdf || [0]).map((v) => Number(v) || 0),
    0.1
  );
  plotChart(
    "chart-dd-hist",
    [
      {
        x: h.centers,
        y: h.density,
        type: "bar",
        name: "Empirical Density",
        marker: { color: "rgba(15, 61, 94, 0.65)" },
      },
      {
        x: h.centers,
        y: h.normal_pdf,
        type: "scatter",
        mode: "lines",
        name: "Normal Fit",
        line: { color: "#BE123C", width: 2, dash: "dash" },
      },
    ],
    {
      xaxis: { title: "Daily Return (%)", ticksuffix: "%" },
      yaxis: { title: "Density", range: [0, maxD * 1.18] },
      bargap: 0.05,
      hovermode: "x unified",
    }
  );
}

function renderRollingChart(sid, s, snap) {
  const el = document.getElementById("chart-dd-rolling");
  const rollObj = STATE.ddRollingBench === "qqq" ? s.rolling_vs_qqq : s.rolling_vs_spy;
  const metricKey = STATE.ddRollingMetric || "sharpe";
  const meta = ROLLING_METRIC_META[metricKey] || ROLLING_METRIC_META.sharpe;

  if (!el || !rollObj?.dates?.length || !rollObj[metricKey]) {
    if (el) el.innerHTML = `<div class="empty-inline">Rolling diagnostics unavailable for this strategy.</div>`;
    return;
  }

  const sliced = sliceTimeSeriesByWindow(rollObj.dates, rollObj[metricKey], snap.startDate, snap.endDate);
  if (!sliced.dates.length) {
    el.innerHTML = `<div class="empty-inline">No rolling observations inside selected window.</div>`;
    return;
  }

  const benchTag = STATE.ddRollingBench === "qqq" ? "QQQ" : "SPY";
  const traces = [
    {
      x: sliced.dates,
      y: sliced.values,
      name: `${meta.label} (${benchTag})`,
      line: { color: PALETTE[sid] || "#0F3D5E", width: 2.2 },
    },
  ];
  const shapes = [];
  if (meta.zeroLine) {
    shapes.push({
      type: "line",
      xref: "paper",
      x0: 0,
      x1: 1,
      y0: 0,
      y1: 0,
      line: { color: "#94A3B8", width: 1, dash: "dash" },
    });
  } else if (meta.refOne) {
    shapes.push({
      type: "line",
      xref: "paper",
      x0: 0,
      x1: 1,
      y0: 1,
      y1: 1,
      line: { color: "#94A3B8", width: 1, dash: "dash" },
    });
  }

  plotChart(
    "chart-dd-rolling",
    traces,
    {
      yaxis: { title: meta.yTitle },
      shapes,
    },
    { touchLine: { valueFmt: meta.fmt, xType: "date" } }
  );
}

function renderMonthlyDiagnosticsChart(sid, s, snap) {
  const el = document.getElementById("chart-dd-diag");
  const md = s.monthly_diagnostics;
  if (!el || !md?.dates?.length) {
    if (el) el.innerHTML = `<div class="empty-inline">Monthly diagnostics unavailable.</div>`;
    return;
  }

  const mode = resolveAutoDiagMode(s, snap);
  if (mode === "exposure") {
    const inv = sliceTimeSeriesByWindow(md.dates, md.invested_pct || [], snap.startDate, snap.endDate);
    const cash = sliceTimeSeriesByWindow(md.dates, md.cash_pct || [], snap.startDate, snap.endDate);
    plotChart(
      "chart-dd-diag",
      [
        {
          x: inv.dates,
          y: inv.values,
          name: "Invested %",
          stackgroup: "one",
          line: { color: PALETTE[sid] || "#0F3D5E", width: 1.5 },
          fillcolor: "rgba(15, 61, 94, 0.24)",
        },
        {
          x: cash.dates,
          y: cash.values,
          name: "Cash / T-Bills %",
          stackgroup: "one",
          line: { color: "#64748B", width: 1.2 },
          fillcolor: "rgba(148, 163, 184, 0.28)",
        },
      ],
      { yaxis: { title: "Allocation (%)", range: [0, 104], ticksuffix: "%" } },
      { touchLine: { valueFmt: "pct", xType: "date" } }
    );
    return;
  }

  if (mode === "turnover") {
    const to = sliceTimeSeriesByWindow(md.dates, md.turnover_pct || [], snap.startDate, snap.endDate);
    const cost = sliceTimeSeriesByWindow(md.dates, md.cost_bps || [], snap.startDate, snap.endDate);
    plotChart(
      "chart-dd-diag",
      [
        {
          x: to.dates,
          y: to.values,
          name: "Monthly Turnover (%)",
          type: "scatter",
          mode: "lines",
          line: { color: "#D97706", width: 1.9 },
        },
        {
          x: cost.dates,
          y: cost.values,
          name: "Realized Cost (bps)",
          type: "scatter",
          mode: "lines",
          yaxis: "y2",
          line: { color: "#BE123C", width: 1.4, dash: "dot" },
        },
      ],
      {
        yaxis: { title: "Turnover (%)", ticksuffix: "%", rangemode: "tozero" },
        yaxis2: { title: "Cost (bps)", overlaying: "y", side: "right", showgrid: false, rangemode: "tozero" },
      },
      { touchLine: { valueFmt: "pct", xType: "date" } }
    );
    return;
  }

  const pos = sliceTimeSeriesByWindow(md.dates, md.avg_positions || [], snap.startDate, snap.endDate);
  plotChart(
    "chart-dd-diag",
    [
      {
        x: pos.dates,
        y: pos.values,
        name: "Avg Positions Held",
        line: { color: "#0284C7", width: 2.1 },
        fill: "tozeroy",
        fillcolor: "rgba(2, 132, 199, 0.12)",
      },
    ],
    { yaxis: { title: "Active Positions", rangemode: "tozero" } },
    { touchLine: { valueFmt: "int", xType: "date" } }
  );
}

function renderFf5Chart(s) {
  const el = document.getElementById("chart-dd-ff5");
  const ff5 = s.ff5_mom;
  if (!el || !ff5?.betas) {
    if (el) el.innerHTML = `<div class="empty-inline">FF5+Momentum regression unavailable.</div>`;
    return;
  }
  const factors = ["Mkt-RF", "SMB", "HML", "RMW", "CMA", "UMD"];
  const isContrib = STATE.ddFf5Mode === "contrib";
  const src = isContrib ? ff5.factor_contrib_ann_pct || {} : ff5.betas || {};
  const vals = factors.map((f) => Number(src[f] ?? 0));
  const labels = isContrib ? [...factors, "Alpha"] : factors;
  if (isContrib) vals.push(Number(ff5.alpha_ann_pct ?? 0));

  const colors = vals.map((v, idx) => {
    if (isContrib && idx === vals.length - 1) return v >= 0 ? "#0F3D5E" : "#B91C1C";
    return v >= 0 ? "#15803D" : "#B91C1C";
  });
  const textLabels = labels.map((f, idx) => {
    const v = vals[idx];
    if (isContrib) return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
    const t = ff5.tstats?.[f];
    const sig = t !== undefined && Math.abs(t) >= 2.0 ? "*" : "";
    return `${v.toFixed(2)}${sig}`;
  });

  const maxV = Math.max(...vals, 0);
  const minV = Math.min(...vals, 0);
  const span = Math.max(maxV - minV, 0.25);
  const padTop = span * 0.24;
  const padBot = minV < 0 ? span * 0.28 : span * 0.08;

  plotChart(
    "chart-dd-ff5",
    [
      {
        x: labels,
        y: vals,
        type: "bar",
        marker: { color: colors },
        text: textLabels,
        textposition: "outside",
        cliponaxis: false,
        textfont: { size: 11, color: "#0F172A" },
        hovertemplate: isContrib
          ? "%{x}: <b>%{y:+.2f}%/yr</b><extra></extra>"
          : "%{x}: <b>β = %{y:.3f}</b><extra></extra>",
      },
    ],
    {
      yaxis: {
        title: isContrib ? "Annual Return Contrib (%)" : "Factor Loading (β)",
        zeroline: true,
        zerolinecolor: "#94A3B8",
        zerolinewidth: 1.2,
        range: [minV - padBot, maxV + padTop],
      },
      margin: { t: 22, r: 16, b: 42, l: 56 },
      showlegend: false,
      hovermode: "closest",
    }
  );
}

function renderCostSensitivityChart(sid, s) {
  const el = document.getElementById("chart-dd-cost");
  const cs = s.cost_sensitivity;
  if (!el || !cs?.curve?.length) {
    if (el) el.innerHTML = `<div class="empty-inline">Cost sensitivity curve unavailable.</div>`;
    return;
  }
  const bps = cs.curve.map((c) => Number(c.one_way_bps));
  const cagrs = cs.curve.map((c) => Number(c.cagr_pct));
  const traces = [
    {
      x: bps,
      y: cagrs,
      name: `${SHORT[sid] || sid} Net CAGR`,
      mode: "lines+markers",
      line: { color: PALETTE[sid] || "#0F3D5E", width: 2.5 },
      marker: { size: 6 },
    },
  ];
  if (Number.isFinite(Number(cs.spy_cagr_pct))) {
    traces.push({
      x: [bps[0], bps[bps.length - 1]],
      y: [cs.spy_cagr_pct, cs.spy_cagr_pct],
      name: `SPY Baseline (${fmtPct(cs.spy_cagr_pct, 1)})`,
      line: { color: "#64748B", width: 1.5, dash: "dash" },
    });
  }
  plotChart(
    "chart-dd-cost",
    traces,
    {
      xaxis: { title: "One-Way Friction (bps)", ticksuffix: " bp" },
      yaxis: { title: "Net CAGR (%)", ticksuffix: "%" },
    },
    { touchLine: { valueFmt: "cagr", xType: "number" } }
  );
}

function renderWfoChart(sid, s) {
  const el = document.getElementById("chart-dd-wfo");
  const wfo = s.walk_forward;
  if (!el || !wfo?.stitched_oos_equity?.length) return;

  const xs = wfo.stitched_oos_equity.map((pt) => pt.date);
  const ys = wfo.stitched_oos_equity.map((pt) => pt.value);
  const traces = [
    {
      x: xs,
      y: ys,
      name: `${SHORT[sid] || sid} Stitched Embargoed OOS ($100)`,
      line: { color: PALETTE[sid] || "#0F3D5E", width: 2.3 },
    },
  ];
  plotChart(
    "chart-dd-wfo",
    traces,
    {
      yaxis: { ...buildLogDollarTicks(traces), title: "Stitched OOS Equity ($, Log)" },
    },
    { touchLine: { valueFmt: "usd", xType: "date" } }
  );
}

function renderParamHeatmapChart(s) {
  const el = document.getElementById("chart-dd-param");
  const ph = s.param_heatmap;
  if (!el || !ph) return;
  const isCagr = STATE.ddParamMetric === "z_cagr";
  const z = isCagr ? ph.z_cagr : ph.z_sharpe;
  if (!Array.isArray(z) || !z.length) return;

  plotChart(
    "chart-dd-param",
    [
      {
        z,
        x: ph.values_x.map(String),
        y: ph.values_y.map(String),
        type: "heatmap",
        colorscale: "YlGnBu",
        reversescale: false,
        text: z.map((row) => row.map((v) => (v === null || v === undefined ? "—" : isCagr ? `${Number(v).toFixed(1)}%` : Number(v).toFixed(2)))),
        texttemplate: "%{text}",
        hovertemplate: `${escapeHtml(ph.param_x)}=%{x}, ${escapeHtml(ph.param_y)}=%{y}<br><b>%{text}</b><extra></extra>`,
      },
    ],
    {
      xaxis: { title: ph.param_x, type: "category" },
      yaxis: { title: ph.param_y, type: "category" },
      margin: { t: 18, r: 20, b: 48, l: 64 },
      hovermode: "closest",
    }
  );
}

function renderAllocationChart(s) {
  const el = document.getElementById("chart-dd-sectors");
  if (!el) return;
  const secEntries = buildAllocationEntries(s);
  if (!secEntries.length) {
    el.innerHTML = `<div class="empty-inline">100% Risk-Free Cash</div>`;
    return;
  }
  const total = secEntries.reduce((acc, [, v]) => acc + v, 0) || 100;
  const textLabels = secEntries.map(([, v]) => ((v / total) * 100 >= 7.0 ? `${v.toFixed(1)}%` : ""));
  const legendLabels = secEntries.map(([k, v]) => `${k} · ${v.toFixed(1)}%`);

  plotChart(
    "chart-dd-sectors",
    [
      {
        labels: legendLabels,
        values: secEntries.map(([, v]) => Number(v.toFixed(2))),
        type: "pie",
        hole: 0.54,
        sort: false,
        text: textLabels,
        texttemplate: "%{text}",
        textposition: "inside",
        insidetextorientation: "horizontal",
        textfont: { size: 11, color: "#FFFFFF" },
        marker: { line: { color: "#FFFFFF", width: 1.5 } },
        hovertemplate: "%{label}<extra></extra>",
      },
    ],
    {
      showlegend: true,
      legend: { orientation: "h", y: -0.14, x: 0.5, xanchor: "center", font: { size: 10.5 } },
      margin: { t: 8, r: 8, b: 86, l: 8 },
      hovermode: "closest",
    }
  );
}

/* ==================== MAIN ENTRYPOINT ==================== */

let _ddTocObserver = null;

function wireDeepDiveToc(rootEl, sections) {
  if (_ddTocObserver) {
    _ddTocObserver.disconnect();
    _ddTocObserver = null;
  }

  const labelById = Object.fromEntries((sections || []).map((s) => [s.id, `${s.num} ${s.label}`]));
  const mobWrap = document.getElementById("dd-toc-mobile");
  const mobBtn = document.getElementById("dd-toc-mob-trigger");
  const mobActive = document.getElementById("dd-toc-mob-active");
  const mobCaret = document.getElementById("dd-toc-mob-caret");

  const setMobileOpen = (open) => {
    if (!mobWrap || !mobBtn) return;
    mobWrap.classList.toggle("open", open);
    mobBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (mobCaret) mobCaret.textContent = open ? "▴" : "▾";
  };

  mobBtn?.addEventListener("click", () => {
    const isOpen = mobWrap?.classList.contains("open");
    setMobileOpen(!isOpen);
  });

  const setActiveSection = (secId) => {
    if (!secId) return;
    rootEl.querySelectorAll(".dd-toc-link[data-toc-sec], .dd-toc-mob-link[data-toc-sec]").forEach((a) => {
      a.classList.toggle("active", a.dataset.tocSec === secId);
    });
    if (mobActive && labelById[secId]) {
      mobActive.textContent = labelById[secId];
    }
  };

  rootEl.querySelectorAll(".dd-toc-link, .dd-toc-sublink, .dd-toc-mob-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href") || "";
      if (!href.startsWith("#")) return;
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      e.preventDefault();
      setMobileOpen(false);
      if (link.dataset.tocSec) setActiveSection(link.dataset.tocSec);
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  document.getElementById("dd-toc-top-btn")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  if (typeof IntersectionObserver !== "undefined") {
    const visibleRatios = new Map();
    _ddTocObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibleRatios.set(entry.target.id, entry.boundingClientRect.top);
          } else {
            visibleRatios.delete(entry.target.id);
          }
        }
        if (visibleRatios.size > 0) {
          // Pick the topmost visible section cleanly
          let bestId = null;
          let bestDist = Infinity;
          for (const [id, topVal] of visibleRatios.entries()) {
            const dist = Math.abs(topVal - 110);
            if (dist < bestDist) {
              bestDist = dist;
              bestId = id;
            }
          }
          if (bestId) setActiveSection(bestId);
        }
      },
      { rootMargin: "-90px 0px -55% 0px", threshold: [0, 0.1, 0.25] }
    );
    for (const sec of sections || []) {
      const el = document.getElementById(sec.id);
      if (el) _ddTocObserver.observe(el);
    }
  }
}

export async function renderDeepDiveTab(callbacks) {
  const loadEl = document.getElementById("dd-loading-state");
  const rootEl = document.getElementById("dd-content");
  if (!rootEl) return;

  if (!STORE.details || !STORE.blotters || (STORE.staticMode && !STORE.exportsManifest)) {
    if (loadEl) loadEl.style.display = "flex";
    rootEl.style.display = "none";
    try {
      await Promise.all([ensureDetailsBundle(), ensureBlotters(), ensureExportsManifest()]);
    } catch (err) {
      if (loadEl) loadEl.style.display = "none";
      rootEl.style.display = "block";
      rootEl.innerHTML = `<div class="callout callout-warn">Failed to load strategy details: ${escapeHtml(err.message)}</div>`;
      return;
    }
  }
  if (loadEl) loadEl.style.display = "none";
  rootEl.style.display = "block";

  const snap = getActiveSnapshot();
  const orderedIds = getOrderedDeepDiveIds(snap);
  let sid = STATE.deepDiveStrategy;
  if (!sid || !STORE.core?.strategies?.[sid] || !snap.strategies?.[sid]) {
    sid = orderedIds[0] || primaryId();
    STATE.deepDiveStrategy = sid;
  }
  if (STATE.tab === "deepdive") syncUrlHash(false);

  const s = getMergedStrategy(sid);
  const sWin = snap.strategies[sid];
  if (!s || !sWin) return;

  const bmKey = resolveBenchmarkKey(snap);
  const bmStats = snap.benchmarks[bmKey] || snap.bmSp;
  const toc = buildDeepDiveTocHtml(sid, s, sWin);

  rootEl.innerHTML = [
    renderCommandBar(sid, snap, orderedIds, s),
    toc.mobileBarHtml,
    `<div class="dd-shell">`,
    toc.railHtml,
    `<div class="dd-main-col">`,
    renderPerformanceFirstSection(sid, s, sWin, snap, bmKey, bmStats),
    renderVerdictHoldingsSection(sid, s, sWin, snap),
    renderPlaybookSection(sid, s, snap),
    `<section id="dd-sec-risk" class="dd-section-wrap">`,
    renderRollingExposureSection(s, snap),
    renderRegimesCalendarSection(s, sWin, snap),
    `</section>`,
    renderFactorsRobustnessSection(sid, s),
    renderExecutionLogSection(sid, s, snap),
    `</div></div>`,
  ].join("");

  wireDeepDiveToc(rootEl, toc.sections);

  // Mobile Window & Benchmark collapsible toggle
  const mobOptsBtn = document.getElementById("dd-mob-opts-toggle");
  mobOptsBtn?.addEventListener("click", () => {
    STATE.ddMobileOptsOpen = !STATE.ddMobileOptsOpen;
    document.getElementById("dd-cmd-controls")?.classList.toggle("mob-open", STATE.ddMobileOptsOpen);
    mobOptsBtn.setAttribute("aria-expanded", STATE.ddMobileOptsOpen ? "true" : "false");
    const caret = document.getElementById("dd-mob-opts-caret");
    if (caret) caret.textContent = STATE.ddMobileOptsOpen ? "▴" : "▾";
  });

  // Wire Command Bar interactions
  const curIdx = orderedIds.indexOf(sid);
  const prevSid = curIdx > 0 ? orderedIds[curIdx - 1] : null;
  const nextSid = curIdx >= 0 && curIdx < orderedIds.length - 1 ? orderedIds[curIdx + 1] : null;

  document.getElementById("dd-prev-btn")?.addEventListener("click", () => {
    if (!prevSid) return;
    STATE.deepDiveStrategy = prevSid;
    syncUrlHash(true);
    renderDeepDiveTab(callbacks);
  });
  document.getElementById("dd-next-btn")?.addEventListener("click", () => {
    if (!nextSid) return;
    STATE.deepDiveStrategy = nextSid;
    syncUrlHash(true);
    renderDeepDiveTab(callbacks);
  });
  document.getElementById("dd-switcher")?.addEventListener("change", (e) => {
    if (!e.target.value) return;
    STATE.deepDiveStrategy = e.target.value;
    syncUrlHash(true);
    renderDeepDiveTab(callbacks);
  });
  document.getElementById("dd-pin-btn")?.addEventListener("click", () => {
    callbacks.onTogglePin?.(sid);
    renderDeepDiveTab(callbacks);
  });
  document.getElementById("dd-blotter-btn")?.addEventListener("click", () => callbacks.onOpenInBlotter?.(sid));
  document.getElementById("dd-holdings-blotter-btn")?.addEventListener("click", () => callbacks.onOpenInBlotter?.(sid));
  document.getElementById("dd-runner-btn")?.addEventListener("click", () => callbacks.onOpenInRunner?.(sid));

  document.querySelectorAll("#dd-window-presets .preset-btn").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.ddDate) {
        STATE.startDateOverride = b.dataset.ddDate;
        STATE.startYear = parseInt(b.dataset.ddDate.slice(0, 4), 10);
      } else {
        STATE.startDateOverride = null;
        STATE.startYear = Number(b.dataset.ddYear);
      }
      syncUrlHash(false);
      renderDeepDiveTab(callbacks);
    })
  );

  document.querySelectorAll("#dd-bench-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.disabled) return;
      STATE.ddBench = b.dataset.ddBench;
      renderDeepDiveTab(callbacks);
    })
  );

  // Wire Excel (.xlsx) Export & Standalone Light HTML Playbook Download
  wireXlsxExportButton(sid, snap, "dd");
  document.getElementById("dd-playbook-btn")?.addEventListener("click", () => {
    const html = buildStandalonePlaybookHtml(sid, s, sWin, snap, bmKey, buildFamilySiblings(sid, snap));
    triggerPlaybookDownload(sid, html);
    const statusEl = document.getElementById("dd-export-status");
    if (statusEl) {
      statusEl.textContent = `Downloaded quantlab_${sid}_playbook.html ✓`;
      statusEl.className = "drawer-export-status txt-pos";
    }
  });
  rootEl.querySelectorAll("[data-dd-switch]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const target = btn.dataset.ddSwitch;
      if (!target) return;
      STATE.deepDiveStrategy = target;
      syncUrlHash(true);
      renderDeepDiveTab(callbacks);
      window.scrollTo({ top: 0, behavior: "smooth" });
    })
  );

  // Wire Interactive Chart Toggles (fast partial re-renders where possible)
  document.querySelectorAll("#dd-perf-mode .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.ddPerfMode = b.dataset.val;
      renderDeepDiveTab(callbacks);
    })
  );
  document.querySelectorAll("#dd-perf-scale .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.ddPerfScale = b.dataset.val;
      document.querySelectorAll("#dd-perf-scale .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderPerformanceChart(sid, s, sWin, snap, bmKey, bmStats);
    })
  );
  document.querySelectorAll("#dd-roll-metric .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.ddRollingMetric = b.dataset.val;
      document.querySelectorAll("#dd-roll-metric .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderRollingChart(sid, s, snap);
    })
  );
  document.querySelectorAll("#dd-roll-bench .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.ddRollingBench = b.dataset.val;
      document.querySelectorAll("#dd-roll-bench .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderRollingChart(sid, s, snap);
    })
  );
  document.querySelectorAll("#dd-diag-mode .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.ddDiagMode = b.dataset.val;
      document.querySelectorAll("#dd-diag-mode .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      const subEl = document.getElementById("dd-diag-sub");
      if (subEl) {
        if (STATE.ddDiagMode === "turnover") {
          subEl.textContent = "Monthly one-way portfolio turnover (%) and realized transaction/slippage cost (bps)";
        } else if (STATE.ddDiagMode === "positions") {
          subEl.textContent = "Average number of active positions held per month across the selected window";
        } else {
          subEl.textContent = "Tracks defensive cash rotation, invested capital & safe-haven allocation over time";
        }
      }
      renderMonthlyDiagnosticsChart(sid, s, snap);
    })
  );
  document.querySelectorAll("#dd-ff5-mode .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.ddFf5Mode = b.dataset.val;
      document.querySelectorAll("#dd-ff5-mode .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderFf5Chart(s);
    })
  );
  document.querySelectorAll("#dd-param-metric .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.ddParamMetric = b.dataset.val;
      document.querySelectorAll("#dd-param-metric .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderParamHeatmapChart(s);
    })
  );

  // Render all interactive Plotly charts
  renderPerformanceChart(sid, s, sWin, snap, bmKey, bmStats);
  renderHistogramChart(s);
  renderRollingChart(sid, s, snap);
  renderMonthlyDiagnosticsChart(sid, s, snap);
  renderFf5Chart(s);
  renderCostSensitivityChart(sid, s);
  renderWfoChart(sid, s);
  renderParamHeatmapChart(s);
  renderAllocationChart(s);

  // Update dynamic horizontal-scroll swipe hints strictly for overflowing tables
  setTimeout(() => {
    rootEl.querySelectorAll(".table-wrap").forEach((wrap) => {
      const card = wrap.closest(".card");
      const hint = card?.querySelector(".swipe-hint");
      const overflows = wrap.scrollWidth > wrap.clientWidth + 4;
      wrap.classList.toggle("has-overflow", overflows);
      if (hint) hint.classList.toggle("is-visible", overflows);
    });
  }, 60);
}
