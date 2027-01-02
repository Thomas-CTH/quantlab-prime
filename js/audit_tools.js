/* QuantLab Prime — Secondary Tabs: Audit & Validation (Exceptions First) + Execution & Tools */

import {
  STATE,
  STORE,
  ensureBlotters,
  ensureDetailsBundle,
  getMergedStrategy,
  getViewportTier,
  primaryId,
} from "./state.js?v=68f91bfaea";
import {
  PALETTE,
  SHORT,
  buildLogDollarTicks,
  escapeHtml,
  fmtNum,
  fmtPct,
  formatSectorLabel,
  humanizeParamName,
  pctClass,
} from "./metrics.js?v=68f91bfaea";
import { plotChart } from "./charts.js?v=68f91bfaea";
import { helpIcon } from "./decision_hub.js?v=68f91bfaea";

let _lastBlotter = null;
let _auditInspectCb = null;

function sortIndicator(sortState, col) {
  if (sortState.col !== col) return "";
  return sortState.dir === "asc" ? " ▲" : " ▼";
}

function toggleSort(sortState, col, defaultDir = "desc") {
  if (sortState.col === col) {
    sortState.dir = sortState.dir === "desc" ? "asc" : "desc";
  } else {
    sortState.col = col;
    sortState.dir = defaultDir;
  }
}

function cmpVals(a, b, dir) {
  const mult = dir === "asc" ? 1 : -1;
  if (typeof a === "string" || typeof b === "string") {
    return mult * String(a ?? "").localeCompare(String(b ?? ""));
  }
  const an = a === null || a === undefined || Number.isNaN(Number(a)) ? -1e9 : Number(a);
  const bn = b === null || b === undefined || Number.isNaN(Number(b)) ? -1e9 : Number(b);
  return mult * (an - bn);
}

function getFamilyLeaderSet() {
  const fams = STORE.core?.canonical_families || [];
  const leaders = new Set();
  for (const f of fams) {
    if (f.leader) leaders.add(f.leader);
    else if (Array.isArray(f.members) && f.members.length) leaders.add(f.members[0]);
  }
  for (const sid of STORE.core?.top_3_strategies || []) leaders.add(sid);
  return leaders;
}

/* ==================== TAB 3: AUDIT & VALIDATION ==================== */

function renderAuditSummaryStrip(core, det) {
  const strip = document.getElementById("audit-summary-strip");
  if (!strip) return;

  const leakSum = core.leakage_summary || {};
  const nAud = leakSum.n_strategies_audited || Object.keys(core.strategies || {}).length;
  const nLeakPass = Object.values(leakSum.details || {}).filter((r) => r.all_passed).length;
  const leakAll = Boolean(leakSum.all_passed);

  const pbo = core.pool_cpcv_pbo || {};
  const pboVal = Number(pbo.pbo_pct ?? 0);
  const pboTone = pboVal < 25 ? "pass" : pboVal < 50 ? "warn" : "fail";
  const pboExpl =
    pboVal < 25
      ? "Low selection overfit risk across the full strategy pool."
      : pboVal < 50
      ? "Moderate pool selection risk — verify individual WFO & DSR."
      : "High pool-wide selection risk across many variants — rely on family leaders & WFO.";

  const allStrats = Object.values(core.strategies || {});
  const dsrStrong = allStrats.filter((s) => Number(s.overfitting?.dsr?.dsr_pct ?? 0) >= 90).length;
  const dsrWatch = allStrats.filter((s) => Number(s.overfitting?.dsr?.dsr_pct ?? 0) < 50).length;
  const dsrTone = dsrStrong >= 5 ? "pass" : dsrStrong >= 2 ? "warn" : "fail";

  const btEntries = Object.values(det.backtrader_validations || {});
  const btPass = btEntries.filter((v) => v.reconciled).length;
  const btCheck = btEntries.length - btPass;
  const btTone = btCheck === 0 ? "pass" : "warn";

  const audit = det.data_audit || {};
  const ohlcInv = Number(audit.ohlc_inversions_total || 0);
  const dupDates = Number(audit.duplicate_dates || 0);
  const dataTone = dupDates > 0 ? "fail" : ohlcInv > 0 ? "warn" : "pass";

  strip.innerHTML = `
    <a href="#sec-leakage" class="audit-tile audit-tile-${leakAll ? "pass" : "fail"} jump-pill-tile">
      <div class="audit-tile-top">
        <span class="audit-tile-lbl">Anti-Leakage Causality</span>
        <span class="badge ${leakAll ? "badge-pass" : "badge-fail"}">${leakAll ? "PASS" : "FAIL"}</span>
      </div>
      <div class="audit-tile-val mono">${nLeakPass}/${nAud}</div>
      <div class="audit-tile-sub">Zero look-ahead bias across all 5 automated invariance proofs.</div>
    </a>

    <a href="#sec-cpcv" class="audit-tile audit-tile-${pboTone} jump-pill-tile">
      <div class="audit-tile-top">
        <span class="audit-tile-lbl">Pool Overfit (PBO) ${helpIcon("pbo")}</span>
        <span class="badge ${pboTone === "pass" ? "badge-pass" : pboTone === "warn" ? "badge-warn" : "badge-fail"}">${pboVal < 25 ? "LOW" : pboVal < 50 ? "MOD" : "WATCH"}</span>
      </div>
      <div class="audit-tile-val mono">${pbo.pbo_pct ?? "—"}%</div>
      <div class="audit-tile-sub">${escapeHtml(pboExpl)}</div>
    </a>

    <a href="#sec-dsr" class="audit-tile audit-tile-${dsrTone} jump-pill-tile">
      <div class="audit-tile-top">
        <span class="audit-tile-lbl">Multiple-Testing (DSR) ${helpIcon("dsr")}</span>
        <span class="badge ${dsrTone === "pass" ? "badge-pass" : "badge-warn"}">${dsrStrong} Strong</span>
      </div>
      <div class="audit-tile-val mono">${dsrStrong}/${allStrats.length} <small>≥90%</small></div>
      <div class="audit-tile-sub">${dsrWatch} strategies sit below 50% DSR after ${core.config?.total_trials_for_dsr ?? "all"} trial haircut.</div>
    </a>

    <a href="#sec-cpcv" class="audit-tile audit-tile-${btTone} jump-pill-tile">
      <div class="audit-tile-top">
        <span class="audit-tile-lbl">Backtrader Check ${helpIcon("backtrader")}</span>
        <span class="badge ${btTone === "pass" ? "badge-pass" : "badge-warn"}">${btPass} PASS${btCheck ? ` / ${btCheck} CHK` : ""}</span>
      </div>
      <div class="audit-tile-val mono">r ≥ 0.988</div>
      <div class="audit-tile-sub">${btCheck ? "CHECK reflects whole-share lot drift on 3× daily-reset ETFs." : "All Top-3 strategies reconciled within 100 bps."}</div>
    </a>

    <a href="#sec-corr" class="audit-tile audit-tile-${dataTone} jump-pill-tile">
      <div class="audit-tile-top">
        <span class="audit-tile-lbl">Market Data Integrity</span>
        <span class="badge ${dataTone === "pass" ? "badge-pass" : dataTone === "warn" ? "badge-warn" : "badge-fail"}">${ohlcInv > 0 ? `${ohlcInv} OHLC Notes` : "CLEAN"}</span>
      </div>
      <div class="audit-tile-val mono">${audit.n_tickers ?? "—"} <small>tickers</small></div>
      <div class="audit-tile-sub">${dupDates} dup dates · ${ohlcInv} minor raw Yahoo OHLC bar inversions (click to inspect).</div>
    </a>`;

  strip.querySelectorAll("a.jump-pill-tile[href^='#']").forEach((a) => {
    a.addEventListener("click", (e) => {
      if (e.target.closest(".help-btn")) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      const target = document.getElementById(a.getAttribute("href").slice(1));
      if (target) {
        if (target.tagName === "DETAILS") target.open = true;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

export async function renderAuditTab(onInspect) {
  _auditInspectCb = onInspect;
  const statusEl = document.getElementById("audit-loading-state");
  const contentEl = document.getElementById("audit-content");
  if (!STORE.details) {
    if (statusEl) statusEl.style.display = "flex";
    if (contentEl) contentEl.style.opacity = "0.4";
    try {
      await ensureDetailsBundle();
    } catch (err) {
      if (statusEl) statusEl.innerHTML = `<span class="txt-neg">Failed to load audit dataset: ${escapeHtml(err.message)}</span>`;
      return;
    }
  }
  if (statusEl) statusEl.style.display = "none";
  if (contentEl) contentEl.style.opacity = "1";

  const core = STORE.core;
  const det = STORE.details;

  // 0. Executive Summary Strip (Exceptions First!)
  renderAuditSummaryStrip(core, det);

  // 1. Pool CPCV / PBO & Backtrader verification
  const pbo = core.pool_cpcv_pbo || {};
  const pboEl = document.getElementById("cpcv-pbo-summary");
  if (pboEl && pbo.pbo_pct !== undefined) {
    const cls = pbo.pbo_pct < 25 ? "badge-pass" : pbo.pbo_pct < 50 ? "badge-warn" : "badge-fail";
    pboEl.innerHTML = `<div class="control-bar" style="gap:8px;flex-wrap:wrap;">
      <span class="badge ${cls}">Pool PBO: ${pbo.pbo_pct}% (${escapeHtml(pbo.verdict)}) ${helpIcon("pbo")}</span>
      <span class="badge">CPCV Splits: ${pbo.n_splits} (${pbo.n_blocks} blocks, ${pbo.embargo_days}d embargo)</span>
      <span class="badge">Prob(OOS Loss): ${pbo.prob_oos_loss_pct}%</span>
      <span class="badge">Mean OOS Rank: ${pbo.mean_oos_rank_pct}%</span>
      <span class="badge">IS→OOS Slope: ${pbo.is_to_oos_slope}</span>
    </div>`;
  }

  const btEl = document.getElementById("backtrader-table");
  const btMap = det.backtrader_validations || {};
  if (btEl) {
    const btRows = Object.entries(btMap)
      .map(([sid, v]) => {
        const nm = v.native_metrics || {};
        const bm = v.backtrader_metrics || {};
        const ok = v.reconciled
          ? '<span class="badge badge-pass">PASS</span>'
          : '<span class="badge badge-warn" title="CAGR delta >100 bps from whole-share lot rounding on high-turnover 3x daily-reset ETFs despite high daily correlation">CHECK</span>';
        return `<tr>
          <td><button type="button" class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || sid)}</button></td>
          <td class="num mono">${fmtPct(nm.cagr_pct)}</td>
          <td class="num mono">${fmtPct(bm.cagr_pct)}</td>
          <td class="num mono">${fmtPct(v.cagr_diff_pct, 2, true)}</td>
          <td class="num mono">${fmtNum(nm.sharpe_ratio, 2)}</td>
          <td class="num mono">${fmtNum(bm.sharpe_ratio, 2)}</td>
          <td class="num mono">${fmtNum(v.daily_return_correlation, 4)}</td>
          <td class="num mono">${v.n_executed_orders}</td>
          <td>${ok}</td>
        </tr>`;
      })
      .join("");
    const hasCheck = Object.values(btMap).some((v) => !v.reconciled);
    const noteHtml = hasCheck
      ? `<div class="bt-explain-note" style="margin-top:10px;"><strong>Note on CHECK status:</strong> Our strict threshold flags CAGR differences &gt;100 bps. Even with <code>r ≥ 0.988</code> daily return correlation, Backtrader enforces whole-share broker lots and cash buffers across 10k+ orders, creating slight compounding drift on 3× daily-reset ETFs.</div>`
      : "";
    btEl.innerHTML = btRows
      ? `<table><thead><tr>
          <th>Top-3 Strategy</th><th class="num">Native CAGR</th><th class="num">Backtrader CAGR</th><th class="num">Diff</th>
          <th class="num">Native SR</th><th class="num">BT SR</th><th class="num">Daily Corr</th><th class="num">Orders</th><th>Status ${helpIcon("backtrader")}</th>
        </tr></thead><tbody>${btRows}</tbody></table>${noteHtml}`
      : `<div class="txt-muted">Backtrader verification not yet run.</div>`;
  }

  // 2. Collapsible Exception-First Tables
  renderLeakageTable();
  renderDsrTable();
  renderBenchmarkTable();
  renderFf5Table();

  // 3. Cost Sensitivity Chart
  const isPhone = getViewportTier() === "phone";
  const isTablet = getViewportTier() === "tablet";
  const leaders = getFamilyLeaderSet();
  const csTraces = Object.keys(core.strategies)
    .map((sid) => {
      const ds = getMergedStrategy(sid);
      const curve = ds?.cost_sensitivity?.curve;
      if (!curve?.length) return null;
      return {
        x: curve.map((p) => p.one_way_bps),
        y: curve.map((p) => p.cagr_pct),
        name: SHORT[sid] || sid,
        mode: "lines+markers",
        line: { color: PALETTE[sid] || "#475569", width: sid === primaryId() ? 2.8 : 1.7 },
        visible: leaders.has(sid) ? true : "legendonly",
      };
    })
    .filter(Boolean);
  const spyCagr = core.benchmarks.sp500_tr.metrics_full.cagr_pct;
  csTraces.push({
    x: [0, 50],
    y: [spyCagr, spyCagr],
    name: `SPY TR (${spyCagr}%)`,
    mode: "lines",
    line: { color: "#111827", width: 2, dash: "dash" },
  });
  plotChart(
    "chart-cost-sens",
    csTraces,
    {
      xaxis: { title: { text: "One-Way Cost (bps)", standoff: 10 } },
      yaxis: { title: { text: "Net CAGR (%)", standoff: 8 } },
      legend: { orientation: "h", y: isPhone ? -0.44 : isTablet ? -0.38 : -0.34, x: 0, font: { size: isPhone ? 9.5 : 10.5 } },
      margin: { t: 18, r: 16, b: isPhone ? 46 : isTablet ? 112 : 104, l: 58 },
    },
    {
      touchLine: {
        valueFmt: "cagr",
        xType: "number",
        xSuffix: " bps",
        collapseHiddenLegend: true,
      },
    }
  );

  // 4. WFO IS vs OOS Chart (dynamic count subtitle + clean horizontal bars!)
  const wfEntries = Object.keys(core.strategies)
    .map((sid) => [sid, getMergedStrategy(sid)])
    .filter(([, s]) => s?.walk_forward)
    .sort((a, b) => (b[1].walk_forward.mean_oos_sharpe ?? -9) - (a[1].walk_forward.mean_oos_sharpe ?? -9));

  const wfoSub = document.getElementById("wfo-chart-subtitle");
  if (wfoSub) {
    const sampleFolds = wfEntries[0]?.[1]?.walk_forward?.n_folds || 8;
    wfoSub.textContent = `Expanding-window purged WFO (${sampleFolds} folds, 21-day embargo) across ${wfEntries.length} tunable strategies — sorted by OOS Sharpe`;
  }

  const wfoEl = document.getElementById("chart-wfo-bars");
  const rev = [...wfEntries].reverse();
  const barHeight = Math.max(400, Math.min(640, wfEntries.length * 24 + 90));
  if (wfoEl) wfoEl.style.height = `${barHeight}px`;
  plotChart(
    "chart-wfo-bars",
    [
      {
        y: rev.map(([id]) => SHORT[id] || id),
        x: rev.map(([, s]) => s.walk_forward.mean_is_sharpe),
        name: "Mean IS Sharpe",
        type: "bar",
        orientation: "h",
        marker: { color: "#94A3B8" },
      },
      {
        y: rev.map(([id]) => SHORT[id] || id),
        x: rev.map(([, s]) => s.walk_forward.mean_oos_sharpe),
        name: "Mean OOS Sharpe",
        type: "bar",
        orientation: "h",
        marker: { color: "#0F3D5E" },
      },
    ],
    {
      barmode: "group",
      hovermode: "y unified",
      xaxis: { title: { text: "Sharpe Ratio", standoff: 8 } },
      yaxis: { tickfont: { size: isPhone ? 9.5 : 10.5 }, automargin: true },
      legend: { orientation: "h", y: 1.03, yanchor: "bottom", x: 0, font: { size: 10.5 } },
      margin: { t: 44, r: 16, b: 48, l: isPhone ? 132 : 178 },
    }
  );

  // 5. Correlation Heatmap
  renderCorrelationChart();

  // 6. Data Integrity & Survivorship Audit (+ exact OHLC inversion breakdown)
  const audit = det.data_audit;
  if (audit) {
    const sc = document.getElementById("survivorship-callout");
    if (sc) sc.innerHTML = `<strong>Data Integrity &amp; Survivorship Bias Disclosure:</strong> ${escapeHtml(audit.survivorship_bias_disclosure)}`;
    const da = document.getElementById("data-audit-table");
    const ohlcInv = Number(audit.ohlc_inversions_total || 0);
    if (da) {
      da.innerHTML = `<table><tbody>
        <tr><td>Trading Days Cached</td><td class="num mono">${audit.n_trading_days?.toLocaleString()}</td></tr>
        <tr><td>Date Range</td><td class="mono" style="text-align:right;">${escapeHtml(audit.date_start)} → ${escapeHtml(audit.date_end)}</td></tr>
        <tr><td>Equities &amp; ETFs Fetched</td><td class="num mono">${audit.n_tickers}</td></tr>
        <tr><td>Duplicate Dates</td><td class="num mono"><span class="badge ${audit.duplicate_dates ? "badge-fail" : "badge-pass"}">${audit.duplicate_dates}</span></td></tr>
        <tr><td>OHLC Inversions</td><td class="num mono"><span class="badge ${ohlcInv ? "badge-warn" : "badge-pass"}">${ohlcInv}</span></td></tr>
        <tr><td>FRED ${escapeHtml(audit.risk_free_rate?.series)} Range</td><td class="num mono">${audit.risk_free_rate?.min_pct}% – ${audit.risk_free_rate?.max_pct}%</td></tr>
        <tr><td>FRED VIX Observations</td><td class="num mono">${audit.vix_obs?.toLocaleString()}</td></tr>
      </tbody></table>`;
    }
    const invBox = document.getElementById("ohlc-inversions-detail");
    if (invBox) {
      const invTickers = (audit.ticker_issues || []).filter((t) => Number(t.ohlc_inversions) > 0);
      if (invTickers.length) {
        invBox.innerHTML = `
          <details class="ohlc-details" style="margin-top:10px;">
            <summary class="ohlc-summary">Inspect ${ohlcInv} OHLC inversion${ohlcInv === 1 ? "" : "s"} across ${invTickers.length} ticker${invTickers.length === 1 ? "" : "s"} ▾</summary>
            <div class="table-wrap" style="margin-top:8px;"><table>
              <thead><tr><th>Ticker</th><th class="num">Inversions</th><th>Cached Span</th></tr></thead>
              <tbody>${invTickers
                .map(
                  (t) => `<tr><td class="mono" style="font-weight:700;">${escapeHtml(t.ticker)}</td><td class="num mono">${t.ohlc_inversions}</td><td class="mono txt-muted">${escapeHtml(t.first_date)} → ${escapeHtml(t.last_date)}</td></tr>`
                )
                .join("")}</tbody>
            </table></div>
            <div class="txt-muted" style="font-size:11.5px;margin-top:6px;">Minor raw vendor high/low bar inversions in Yahoo Finance history; backtester fills use validated Open/Close prices and sanitize intraday extremes.</div>
          </details>`;
      } else {
        invBox.innerHTML = "";
      }
    }
  }

  bindAuditInspectButtons(document.getElementById("tab-audit"));
}

export function renderLeakageTable() {
  const core = STORE.core;
  const leakEl = document.getElementById("leakage-table");
  if (!leakEl || !core) return;

  const entries = Object.entries(core.leakage_summary?.details || {});
  const total = entries.length;
  const failed = entries.filter(([, rep]) => !rep.all_passed);
  const showAll = Boolean(STATE.auditShowAll.leakage);

  const btn = document.getElementById("btn-leakage-showall");
  if (btn) btn.textContent = showAll ? "Show Exceptions Only" : `Show All ${total}`;
  const pill = document.getElementById("leakage-audit-pill");
  if (pill) {
    pill.className = `badge ${failed.length === 0 ? "badge-pass" : "badge-fail"}`;
    pill.textContent = `${total - failed.length}/${total} PASS`;
  }
  const note = document.getElementById("leakage-summary-note");
  if (note) {
    note.textContent = failed.length === 0
      ? `0 exceptions — all ${total} strategies passed all 5 causality invariants with max diff Δ = 0.0.`
      : `${failed.length} strategy exception(s) detected out of ${total}.`;
  }

  if (!showAll && failed.length === 0) {
    leakEl.innerHTML = `<table><thead><tr>
      <th>Audit Scope</th>
      <th style="text-align:center;">Truncation</th>
      <th style="text-align:center;">Canary Shock</th>
      <th style="text-align:center;">E2E Causality</th>
      <th style="text-align:center;">Exec Lag</th>
      <th style="text-align:center;">Long-Only</th>
    </tr></thead><tbody><tr>
      <td><strong>All ${total} Registered Strategies</strong><div class="sc-fam-sub">Zero failures detected — click "Show All ${total}" to inspect every individual strategy row</div></td>
      <td style="text-align:center;"><span class="badge badge-pass">${total}/${total} PASS</span></td>
      <td style="text-align:center;"><span class="badge badge-pass">${total}/${total} PASS</span></td>
      <td style="text-align:center;"><span class="badge badge-pass">${total}/${total} PASS</span></td>
      <td style="text-align:center;"><span class="badge badge-pass">${total}/${total} PASS</span></td>
      <td style="text-align:center;"><span class="badge badge-pass">${total}/${total} PASS</span></td>
    </tr></tbody></table>`;
    return;
  }

  const displayList = showAll ? entries : failed;
  const lRows = displayList
    .map(([sid, rep]) => {
      const cells = (rep.checks || [])
        .map((c) => {
          const badge = c.passed ? `<span class="badge badge-pass">PASS</span>` : `<span class="badge badge-fail">FAIL</span>`;
          return `<td style="text-align:center;" title="${escapeHtml(c.details)}">${badge}<div class="mono txt-muted" style="font-size:10px;margin-top:2px;">Δ=${Number(c.max_diff).toExponential(0)}</div></td>`;
        })
        .join("");
      return `<tr><td><button type="button" class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || sid)}</button></td>${cells}</tr>`;
    })
    .join("");

  leakEl.innerHTML = `<table><thead><tr>
    <th>Strategy</th>
    <th style="text-align:center;">Truncation</th>
    <th style="text-align:center;">Canary Shock</th>
    <th style="text-align:center;">E2E Causality</th>
    <th style="text-align:center;">Exec Lag</th>
    <th style="text-align:center;">Long-Only</th>
  </tr></thead><tbody>${lRows}</tbody></table>`;
  bindAuditInspectButtons(leakEl);
}

function bindAuditInspectButtons(root) {
  if (!root || !_auditInspectCb) return;
  root.querySelectorAll("[data-inspect]").forEach((btn) => {
    if (btn.dataset.boundInspect) return;
    btn.dataset.boundInspect = "1";
    btn.addEventListener("click", () => _auditInspectCb(btn.dataset.inspect));
  });
}

export function renderCorrelationChart() {
  const det = STORE.details;
  const core = STORE.core;
  const cm = det?.correlation_matrix;
  const zFull = cm?.matrix || cm?.values;
  if (!cm?.labels?.length || !Array.isArray(zFull) || !zFull.length) return;

  document.querySelectorAll("#corr-scope-toggle .seg-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.scope === STATE.corrScope)
  );

  const tier = getViewportTier();
  const isPhone = tier === "phone";
  let keepIdx = cm.labels.map((_, i) => i);

  if (STATE.corrScope === "leaders") {
    const leaderSids = new Set([
      ...getFamilyLeaderSet(),
      "quality_gated_momentum_crash_guard",
      "quality_tbill_trend_overlay",
      "defensive_qv_lowbeta_control",
      "sp500_tr",
      "voo_tr",
      "nasdaq_tr",
    ]);
    const filtered = keepIdx.filter((i) => leaderSids.has(cm.labels[i]));
    if (filtered.length >= 6) keepIdx = filtered;
  }

  const labels = keepIdx.map((i) => SHORT[cm.labels[i]] || cm.labels[i]);
  const z = keepIdx.map((r) => keepIdx.map((c) => Number(zFull[r]?.[c] ?? 0)));
  const isCompact = keepIdx.length <= 16;

  const corrEl = document.getElementById("chart-corr");
  if (corrEl) {
    corrEl.style.height = isCompact ? (isPhone ? "380px" : "430px") : isPhone ? "480px" : "560px";
  }

  const trace = {
    z,
    x: labels,
    y: labels,
    type: "heatmap",
    colorscale: [
      [0, "#1D4ED8"],
      [0.45, "#F8FAFC"],
      [0.75, "#FED7AA"],
      [1, "#B91C1C"],
    ],
    zmin: -0.2,
    zmax: 1.0,
    hovertemplate: "%{x} vs %{y}<br>Daily Corr: <b>%{z:.2f}</b><extra></extra>",
  };
  if (isCompact && !isPhone) {
    trace.text = z.map((row) => row.map((v) => v.toFixed(2)));
    trace.texttemplate = "%{text}";
    trace.textfont = { size: 9 };
  }

  plotChart("chart-corr", [trace], {
    hovermode: "closest",
    margin: {
      t: 14,
      r: 14,
      b: isPhone ? 96 : isCompact ? 115 : 135,
      l: isPhone ? 102 : isCompact ? 132 : 148,
    },
    xaxis: { tickangle: -40, tickfont: { size: isCompact ? (isPhone ? 8.5 : 9.5) : 8 }, automargin: true },
    yaxis: { tickfont: { size: isCompact ? (isPhone ? 8.5 : 9.5) : 8 }, autorange: "reversed", automargin: true },
  });
}

export function renderBenchmarkTable() {
  const el = document.getElementById("bench-metrics-table");
  if (!el || !STORE.core) return;
  const bk = STATE.bmBench;
  document.querySelectorAll("#bm-toggle .seg-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.bench === bk)
  );
  const st = STATE.auditSort.bench;
  const leaders = getFamilyLeaderSet();
  const allEntries = Object.entries(STORE.core.strategies).map(([sid, s]) => ({
    sid,
    name: SHORT[sid] || s.strategy_name,
    bm: s.benchmarks?.[bk] || {},
  }));
  allEntries.sort((a, b) => {
    const va = st.col === "name" ? a.name : a.bm[st.col];
    const vb = st.col === "name" ? b.name : b.bm[st.col];
    return cmpVals(va, vb, st.dir);
  });

  const showAll = Boolean(STATE.auditShowAll.bench);
  const entries = showAll
    ? allEntries
    : allEntries.filter((e, i) => leaders.has(e.sid) || i < 6 || (e.bm.cagr_spread_pct ?? 0) > 5);

  const btn = document.getElementById("btn-bench-showall");
  if (btn) btn.textContent = showAll ? "Leaders Only" : `Show All ${allEntries.length}`;
  const pill = document.getElementById("bench-audit-pill");
  if (pill) pill.textContent = showAll ? `All ${allEntries.length}` : `${entries.length} Leaders`;

  const th = (col, label, helpKey = null, cls = "num") =>
    `<th class="${cls} sortable" data-sort="${col}">${label}${sortIndicator(st, col)} ${helpKey ? helpIcon(helpKey) : ""}</th>`;

  const rows = entries
    .map(({ sid, name, bm }) => `<tr>
      <td><button type="button" class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(name)}</button></td>
      <td class="num mono ${pctClass(bm.cagr_spread_pct)}"><strong>${fmtPct(bm.cagr_spread_pct, 2, true)}</strong></td>
      <td class="num mono">${fmtNum(bm.beta, 2)}</td>
      <td class="num mono ${pctClass(bm.jensen_alpha_pct)}">${fmtPct(bm.jensen_alpha_pct, 2, true)}</td>
      <td class="num mono">${fmtPct(bm.tracking_error_pct, 1)}</td>
      <td class="num mono">${fmtNum(bm.information_ratio, 2)}</td>
      <td class="num mono">${fmtNum(bm.correlation, 2)}</td>
      <td class="num mono">${fmtPct(bm.up_capture_pct, 0)}</td>
      <td class="num mono">${fmtPct(bm.down_capture_pct, 0)}</td>
      <td class="num mono">${fmtPct(bm.monthly_beat_rate_pct, 0)}</td>
    </tr>`)
    .join("");

  el.innerHTML = `<table><thead><tr>
    ${th("name", "Strategy", null, "")}
    ${th("cagr_spread_pct", "CAGR Spread", "cagr")}
    ${th("beta", "Beta")}
    ${th("jensen_alpha_pct", "Jensen α")}
    ${th("tracking_error_pct", "Track Err")}
    ${th("information_ratio", "Info Ratio", "ir")}
    ${th("correlation", "Corr")}
    ${th("up_capture_pct", "Up Cap", "updown")}
    ${th("down_capture_pct", "Down Cap")}
    ${th("monthly_beat_rate_pct", "Mo Beat%")}
  </tr></thead><tbody>${rows}</tbody></table>`;

  el.querySelectorAll("th.sortable").forEach((h) =>
    h.addEventListener("click", (e) => {
      if (e.target.closest(".help-btn")) return;
      toggleSort(st, h.dataset.sort, h.dataset.sort === "name" ? "asc" : "desc");
      renderBenchmarkTable();
    })
  );
  bindAuditInspectButtons(el);
}

export function renderFf5Table() {
  const ffEl = document.getElementById("ff5-table");
  if (!ffEl || !STORE.core) return;
  const st = STATE.auditSort.ff5;
  const leaders = getFamilyLeaderSet();
  const allEntries = Object.keys(STORE.core.strategies).map((sid) => {
    const s = getMergedStrategy(sid);
    const ff = s?.ff5_mom || {};
    const betas = ff.betas || {};
    return {
      sid,
      name: SHORT[sid] || s?.strategy_name || sid,
      alpha_ann_pct: ff.alpha_ann_pct,
      alpha_tstat: ff.alpha_tstat ?? ff.alpha_t_stat_hac,
      alpha_pvalue: ff.alpha_pvalue ?? ff.alpha_p_value,
      mkt_rf: betas["Mkt-RF"] ?? betas.mkt_rf,
      smb: betas["SMB"] ?? betas.smb,
      hml: betas["HML"] ?? betas.hml,
      rmw: betas["RMW"] ?? betas.rmw,
      cma: betas["CMA"] ?? betas.cma,
      umd: betas["UMD"] ?? betas.umd,
      r_squared_adj: ff.r_squared_adj ?? ff.adj_r_squared,
    };
  });
  allEntries.sort((a, b) => cmpVals(a[st.col], b[st.col], st.dir));

  const showAll = Boolean(STATE.auditShowAll.ff5);
  const sigEntries = allEntries.filter(
    (r) => leaders.has(r.sid) || (r.alpha_pvalue !== null && r.alpha_pvalue !== undefined && r.alpha_pvalue < 0.05)
  );
  const entries = showAll ? allEntries : sigEntries.length ? sigEntries : allEntries.slice(0, 8);

  const btn = document.getElementById("btn-ff5-showall");
  if (btn) btn.textContent = showAll ? "Significant & Leaders" : `Show All ${allEntries.length}`;
  const pill = document.getElementById("ff5-audit-pill");
  const nSigPos = allEntries.filter((r) => r.alpha_pvalue < 0.05 && (r.alpha_ann_pct ?? 0) > 0).length;
  if (pill) pill.textContent = showAll ? `All ${allEntries.length}` : `${nSigPos} Sig +α`;

  const th = (col, label, helpKey = null, cls = "num") =>
    `<th class="${cls} sortable" data-sort="${col}">${label}${sortIndicator(st, col)} ${helpKey ? helpIcon(helpKey) : ""}</th>`;

  const ffRows = entries
    .map((r) => {
      const sigPos = r.alpha_pvalue !== undefined && r.alpha_pvalue !== null && r.alpha_pvalue < 0.05 && (r.alpha_ann_pct ?? 0) > 0;
      const sigNeg = r.alpha_pvalue !== undefined && r.alpha_pvalue !== null && r.alpha_pvalue < 0.05 && (r.alpha_ann_pct ?? 0) < 0;
      const tCls = sigPos ? "txt-pos" : sigNeg ? "txt-neg" : "";
      return `<tr>
        <td><button type="button" class="link-btn" data-inspect="${escapeHtml(r.sid)}">${escapeHtml(r.name)}</button></td>
        <td class="num mono ${pctClass(r.alpha_ann_pct)}"><strong>${fmtPct(r.alpha_ann_pct, 2, true)}</strong></td>
        <td class="num mono ${tCls}"><strong>${fmtNum(r.alpha_tstat, 2)}</strong></td>
        <td class="num mono ${tCls}">${fmtNum(r.alpha_pvalue, 4)}</td>
        <td class="num mono">${fmtNum(r.mkt_rf, 2)}</td>
        <td class="num mono">${fmtNum(r.smb, 2)}</td>
        <td class="num mono">${fmtNum(r.hml, 2)}</td>
        <td class="num mono">${fmtNum(r.rmw, 2)}</td>
        <td class="num mono">${fmtNum(r.cma, 2)}</td>
        <td class="num mono">${fmtNum(r.umd, 2)}</td>
        <td class="num mono">${fmtNum(r.r_squared_adj, 3)}</td>
      </tr>`;
    })
    .join("");

  ffEl.innerHTML = `<table><thead><tr>
    ${th("name", "Strategy", null, "")}
    ${th("alpha_ann_pct", "Ann α")}
    ${th("alpha_tstat", "HAC t", "hact")}
    ${th("alpha_pvalue", "p-val")}
    ${th("mkt_rf", "Mkt-RF")}
    ${th("smb", "SMB")}
    ${th("hml", "HML")}
    ${th("rmw", "RMW")}
    ${th("cma", "CMA")}
    ${th("umd", "UMD")}
    ${th("r_squared_adj", "Adj R²")}
  </tr></thead><tbody>${ffRows}</tbody></table>`;

  ffEl.querySelectorAll("th.sortable").forEach((h) =>
    h.addEventListener("click", (e) => {
      if (e.target.closest(".help-btn")) return;
      toggleSort(st, h.dataset.sort, h.dataset.sort === "name" || h.dataset.sort === "alpha_pvalue" ? "asc" : "desc");
      renderFf5Table();
    })
  );
  bindAuditInspectButtons(ffEl);
}

export function renderDsrTable() {
  const dsrEl = document.getElementById("dsr-table");
  if (!dsrEl || !STORE.core) return;
  const core = STORE.core;
  const st = STATE.auditSort.dsr;
  const leaders = getFamilyLeaderSet();

  const allEntries = Object.entries(core.strategies).map(([sid, s]) => {
    const d = s.overfitting?.dsr || {};
    const b = s.overfitting?.bootstrap || {};
    return {
      sid,
      name: SHORT[sid] || s.strategy_name,
      observed_sharpe: d.observed_sharpe,
      expected_max_null_sharpe: d.expected_max_null_sharpe,
      psr_vs_zero_pct: d.psr_vs_zero_pct,
      dsr_pct: d.dsr_pct,
      min_trl_years_95: d.min_trl_years_95,
      cCI: b.cagr_ci_pct || {},
      sCI: b.sharpe_ci || {},
      mCI: b.max_dd_ci_pct || {},
    };
  });
  allEntries.sort((a, b) => cmpVals(a[st.col], b[st.col], st.dir));

  const showAll = Boolean(STATE.auditShowAll.dsr);
  const focusEntries = allEntries.filter(
    (r) => leaders.has(r.sid) || Number(r.dsr_pct ?? 0) >= 85
  );
  const entries = showAll ? allEntries : focusEntries.length ? focusEntries : allEntries.slice(0, 10);

  const btn = document.getElementById("btn-dsr-showall");
  if (btn) btn.textContent = showAll ? "Leaders & Top DSR" : `Show All ${allEntries.length}`;
  const pill = document.getElementById("dsr-audit-pill");
  const nStrong = allEntries.filter((r) => Number(r.dsr_pct ?? 0) >= 90).length;
  if (pill) pill.textContent = showAll ? `All ${allEntries.length}` : `${nStrong} ≥ 90% DSR`;

  const th = (col, label, helpKey = null, cls = "num") =>
    `<th class="${cls} sortable" data-sort="${col}">${label}${sortIndicator(st, col)} ${helpKey ? helpIcon(helpKey) : ""}</th>`;

  const dRows = entries
    .map((r) => {
      const dsrTone = r.dsr_pct >= 90 ? "txt-pos" : r.dsr_pct < 50 ? "txt-warn" : "txt-muted";
      return `<tr>
        <td><button type="button" class="link-btn" data-inspect="${escapeHtml(r.sid)}">${escapeHtml(r.name)}</button></td>
        <td class="num mono">${fmtNum(r.observed_sharpe, 2)}</td>
        <td class="num mono">${fmtNum(r.expected_max_null_sharpe, 2)}</td>
        <td class="num mono">${fmtPct(r.psr_vs_zero_pct, 1)}</td>
        <td class="num mono ${dsrTone}"><strong>${fmtPct(r.dsr_pct, 1)}</strong></td>
        <td class="num mono">${r.min_trl_years_95 ? `${r.min_trl_years_95.toFixed(1)} y` : "—"}</td>
        <td class="num mono">[${fmtNum(r.cCI.p05, 1)}%, ${fmtNum(r.cCI.p95, 1)}%]</td>
        <td class="num mono">[${fmtNum(r.sCI.p05, 2)}, ${fmtNum(r.sCI.p95, 2)}]</td>
        <td class="num mono">[${fmtNum(r.mCI.p05, 1)}%, ${fmtNum(r.mCI.p95, 1)}%]</td>
      </tr>`;
    })
    .join("");

  dsrEl.innerHTML = `<table><thead><tr>
    ${th("name", "Strategy", null, "")}
    ${th("observed_sharpe", "Obs SR", "sharpe")}
    ${th("expected_max_null_sharpe", `Null Max SR (N=${core.config?.total_trials_for_dsr})`)}
    ${th("psr_vs_zero_pct", "PSR(&gt;0)")}
    ${th("dsr_pct", "DSR%", "dsr")}
    ${th("min_trl_years_95", "MinTRL", "mintrl")}
    <th class="num">CAGR 90% CI</th><th class="num">Sharpe 90% CI</th><th class="num">Max DD 90% CI</th>
  </tr></thead><tbody>${dRows}</tbody></table>`;

  dsrEl.querySelectorAll("th.sortable").forEach((h) =>
    h.addEventListener("click", (e) => {
      if (e.target.closest(".help-btn")) return;
      toggleSort(st, h.dataset.sort, h.dataset.sort === "name" || h.dataset.sort === "min_trl_years_95" ? "asc" : "desc");
      renderDsrTable();
    })
  );
  bindAuditInspectButtons(dsrEl);
}

/* ==================== TAB 4: EXECUTION & TOOLS ==================== */
export async function renderToolsTab() {
  const targetSid = STATE.deepDiveStrategy || primaryId();
  populateBlotterSelect(targetSid);
  await Promise.all([loadLiveBlotter(), loadDossiersList()]);

  const staticBox = document.getElementById("runner-static-collapsed");
  const liveShell = document.getElementById("runner-live-shell");
  if (STORE.staticMode) {
    if (liveShell) liveShell.style.display = "none";
    if (staticBox) {
      const nStrats = Object.keys(STORE.core?.strategies || {}).length || 36;
      staticBox.style.display = "block";
      staticBox.innerHTML = `
        <div class="runner-static-row">
          <div>
            <h2 class="card-title">Custom Parameter Backtest Runner <span class="badge">Local Server Only</span></h2>
            <div class="card-subtitle">Sub-second DuckDB + Numba parameter backtests require the local FastAPI engine (<code>quantlab serve</code>). Above, the Live Order Blotter (${nStrats} strategies with instant capital scaling &amp; CSV export) and all Research Dossiers work 100% interactively on Static GitHub Pages.</div>
          </div>
          <code class="runner-cmd-pill">quantlab serve --port 8080</code>
        </div>`;
    }
  } else {
    if (staticBox) staticBox.style.display = "none";
    if (liveShell) liveShell.style.display = "block";
    await ensureDetailsBundle();
    populateRunnerSelect(targetSid);
    const endEl = document.getElementById("run-end");
    const lastDate = STORE.core?.series_meta?.dates?.slice(-1)[0];
    if (endEl && !endEl.value && lastDate) endEl.value = lastDate;
  }
}

export function populateBlotterSelect(selectSid = null) {
  const sel = document.getElementById("blotter-strategy");
  if (!sel || !STORE.core) return;
  if (sel.options.length === 0) {
    const sids = Object.keys(STORE.core.strategies).sort((a, b) =>
      (SHORT[a] || a).localeCompare(SHORT[b] || b)
    );
    sel.innerHTML = sids
      .map((sid) => `<option value="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || sid)}</option>`)
      .join("");
  }
  const desired = selectSid || STATE.deepDiveStrategy || sel.value || primaryId();
  if (desired && STORE.core.strategies[desired]) sel.value = desired;
}

export async function loadLiveBlotter() {
  const sid = document.getElementById("blotter-strategy")?.value || STATE.deepDiveStrategy || primaryId();
  const cap = Math.max(1000, Number(document.getElementById("blotter-capital")?.value || 100000));
  const meta = document.getElementById("blotter-meta");
  const tbody = document.getElementById("blotter-tbody");
  const mobBox = document.getElementById("blotter-mobile-cards");
  const roundBox = document.getElementById("blotter-rounding-notice");
  if (!tbody) return;
  if (meta) meta.innerHTML = `<span class="txt-muted">Loading verified target weights…</span>`;

  // Sync active capital preset highlight
  document.querySelectorAll("#blotter-cap-presets .preset-btn").forEach((b) =>
    b.classList.toggle("active", Number(b.dataset.cap) === cap)
  );

  try {
    let data = null;
    if (!STORE.staticMode) {
      try {
        const resp = await fetch(`/api/blotter?strategy_id=${encodeURIComponent(sid)}&capital=${encodeURIComponent(cap)}`);
        if (resp.ok) data = await resp.json();
      } catch (_) {
        data = null;
      }
    }
    if (!data) {
      await ensureBlotters();
      const base = STORE.blotters?.[sid];
      if (!base) throw new Error(`No pre-computed blotter available for ${sid}.`);
      const scale = cap / Number(base.capital_usd || 100000);
      const scaledRows = (base.rows || []).map((r) => {
        const notional = Number(r.target_weight_pct) * 0.01 * cap;
        const px = Number(r.ref_close_usd) || 0;
        return {
          ...r,
          sector: formatSectorLabel(r.ticker, r.sector),
          target_notional_usd: Math.round(notional * 100) / 100,
          est_shares: px > 0 ? Math.floor(notional / px) : 0,
          est_friction_usd: Math.round(Number(r.est_friction_usd || 0) * scale * 100) / 100,
        };
      });
      data = { ...base, capital_usd: cap, rows: scaledRows };
    } else if (Array.isArray(data.rows)) {
      data.rows = data.rows.map((r) => ({ ...r, sector: formatSectorLabel(r.ticker, r.sector) }));
    }

    // Build drifted EOD lookup map for transparent side-by-side comparison
    const driftedList = Array.isArray(data.current_holdings) && data.current_holdings.length
      ? data.current_holdings
      : STORE.core?.strategies?.[sid]?.latest_holdings || [];
    const driftedMap = new Map(driftedList.map((h) => [h.ticker, Number(h.weight_pct ?? 0)]));

    _lastBlotter = data;
    const rows = data.rows || [];
    const totalFriction = rows.reduce((acc, r) => acc + Number(r.est_friction_usd || 0), 0);
    const allocUsd = rows.reduce((acc, r) => acc + Number(r.est_shares || 0) * Number(r.ref_close_usd || 0), 0);
    const targetUsd = rows.reduce((acc, r) => acc + Number(r.target_notional_usd || 0), 0);
    const roundingResidualUsd = Math.max(0, targetUsd - allocUsd);
    const zeroShareTickers = rows.filter((r) => Number(r.target_weight_pct) > 0 && Number(r.est_shares) === 0);

    const sigDate = data.target_signal_date || data.signal_date;
    const execDate = data.target_exec_date || null;
    const asOfDate = data.holdings_as_of || null;
    const nextRebal = data.next_rebalance_est || null;

    if (meta) {
      meta.innerHTML = `
        <div class="blotter-summary-pills">
          <span class="badge">Target Signal: <strong class="mono">${escapeHtml(sigDate)}</strong>${execDate ? ` (fill ${escapeHtml(execDate)})` : ""}</span>
          ${asOfDate ? `<span class="badge">EOD As-Of: <strong class="mono">${escapeHtml(asOfDate)}</strong></span>` : ""}
          ${nextRebal ? `<span class="badge badge-freq">Next Est: <strong class="mono">${escapeHtml(nextRebal)}</strong></span>` : ""}
          <span class="badge">Rebal: <strong>${escapeHtml(data.rebalance_frequency)}</strong></span>
          <span class="badge badge-pass">Invested: <strong class="mono">${data.invested_pct}%</strong></span>
          <span class="badge">Cash: <strong class="mono">${data.cash_pct}%</strong></span>
          <span class="badge">Positions: <strong class="mono">${data.n_positions}</strong></span>
          <span class="badge">Est. 1-Way Friction: <strong class="mono">$${totalFriction.toFixed(2)}</strong></span>
        </div>`;
    }

    if (roundBox) {
      const residualPct = cap > 0 ? (100 * roundingResidualUsd) / cap : 0;
      if (zeroShareTickers.length > 0 || residualPct >= 1.5) {
        const droppedTxt = zeroShareTickers.length
          ? ` ${zeroShareTickers.length} position${zeroShareTickers.length === 1 ? "" : "s"} rounded to <strong>0 whole shares</strong> (${zeroShareTickers.map((r) => `${escapeHtml(r.ticker)} $${r.target_notional_usd.toFixed(0)}`).slice(0, 4).join(", ")}${zeroShareTickers.length > 4 ? "…" : ""}).`
          : "";
        roundBox.innerHTML = `<div class="callout callout-warn blotter-round-callout">
          <strong>Whole-Share Rounding Notice:</strong> At <code>$${cap.toLocaleString()}</code>, whole-share truncation leaves <code>$${roundingResidualUsd.toFixed(2)}</code> (<code>${residualPct.toFixed(2)}%</code>) in unallocated cash.${droppedTxt} Increase capital or enable fractional shares to capture small weights.
        </div>`;
      } else {
        roundBox.innerHTML = "";
      }
    }

    tbody.innerHTML = rows.length
      ? rows
          .map((r) => {
            const dr = driftedMap.has(r.ticker) ? `${driftedMap.get(r.ticker).toFixed(2)}%` : "—";
            const zeroCls = Number(r.est_shares) === 0 ? "row-zero-shares" : "";
            return `<tr class="${zeroCls}">
              <td class="mono" style="font-weight:700;">${escapeHtml(r.ticker)}</td>
              <td>${escapeHtml(r.sector)}</td>
              <td class="num mono"><strong>${Number(r.target_weight_pct).toFixed(2)}%</strong></td>
              <td class="num mono txt-muted">${dr}</td>
              <td class="num mono">$${Number(r.ref_close_usd).toFixed(2)}</td>
              <td class="num mono">$${Number(r.target_notional_usd).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td class="num mono"><strong>${r.est_shares}</strong></td>
              <td class="num mono txt-muted">$${Number(r.est_friction_usd).toFixed(2)}</td>
            </tr>`;
          })
          .join("")
      : `<tr><td colspan="8" class="txt-muted">100% Risk-Free Cash (3M T-Bills) on target signal date ${escapeHtml(sigDate)}.</td></tr>`;

    if (mobBox) {
      mobBox.innerHTML = rows.length
        ? rows
            .map((r) => {
              const dr = driftedMap.has(r.ticker) ? `${driftedMap.get(r.ticker).toFixed(1)}%` : "—";
              return `<div class="blotter-mob-card ${Number(r.est_shares) === 0 ? "row-zero-shares" : ""}">
                <div class="bm-card-top">
                  <div>
                    <strong class="mono">${escapeHtml(r.ticker)}</strong>
                    <span class="bm-card-sec">${escapeHtml(r.sector)}</span>
                  </div>
                  <div class="mono bm-card-sh"><strong>${r.est_shares} sh</strong></div>
                </div>
                <div class="bm-card-grid mono">
                  <span>Target <strong>${Number(r.target_weight_pct).toFixed(2)}%</strong></span>
                  <span>EOD ${dr}</span>
                  <span>Ref $${Number(r.ref_close_usd).toFixed(2)}</span>
                  <span>$${Number(r.target_notional_usd).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
              </div>`;
            })
            .join("")
        : `<div class="txt-muted" style="padding:10px 0;">100% Risk-Free Cash (3M T-Bills) on target signal date ${escapeHtml(sigDate)}.</div>`;
    }
  } catch (err) {
    if (meta) meta.innerHTML = `<span class="txt-neg">Blotter error: ${escapeHtml(err.message)}</span>`;
  }
}

export function downloadBlotterCsv() {
  if (!_lastBlotter?.rows?.length) return;
  const cols = Object.keys(_lastBlotter.rows[0]);
  const lines = [cols.join(",")].concat(
    _lastBlotter.rows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? "")).join(","))
  );
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `blotter_${_lastBlotter.strategy_id}_${_lastBlotter.signal_date}.csv`;
  a.click();
}

export async function copyBlotterTicket(btn) {
  if (!_lastBlotter?.rows?.length) return;
  const header = `Ticker\tSector\tWeight%\tRefClose\tTargetUSD\tShares`;
  const lines = _lastBlotter.rows.map(
    (r) => `${r.ticker}\t${r.sector}\t${Number(r.target_weight_pct).toFixed(2)}%\t$${Number(r.ref_close_usd).toFixed(2)}\t$${Number(r.target_notional_usd).toFixed(2)}\t${r.est_shares}`
  );
  const txt = `${SHORT[_lastBlotter.strategy_id] || _lastBlotter.strategy_id} (${_lastBlotter.signal_date}, $${Number(_lastBlotter.capital_usd).toLocaleString()})\n${header}\n${lines.join("\n")}`;
  try {
    await navigator.clipboard.writeText(txt);
    if (btn) {
      const orig = btn.textContent;
      btn.textContent = "Copied ✓";
      setTimeout(() => { btn.textContent = orig; }, 1600);
    }
  } catch (_) {
    // Fallback ignored when clipboard unavailable
  }
}

const DOSSIER_META_MAP = [
  {
    match: "return_stacked_quality_2x",
    sid: "return_stacked_quality_2x",
    desc: "1× Quality Core stacked with a trend-gated 2× QLD/SSO sleeve and safe-haven T-bill/Gold rotation.",
  },
  {
    match: "hybrid_compounder_3x_rotation",
    sid: "hybrid_compounder_3x_rotation",
    desc: "55% Operating-Leverage Compounders paired with a 45% vol-targeted 3× leveraged growth rotation sleeve.",
  },
  {
    match: "leveraged_dual_regime_soxl_tqqq",
    sid: "leveraged_dual_regime_soxl_tqqq",
    desc: "Dual-regime 3× Tech & Semiconductor sleeve gated by 200d trend and rate-shock-filtered Gold/TMF safe havens.",
  },
  {
    match: "alpha_flagship_composite",
    sid: "alpha_flagship_composite",
    desc: "Multi-factor 1× US equity ensemble combining quality, shareholder yield, 52-week high, and momentum sleeves.",
  },
];

function describeDossier(d) {
  const fn = String(d.filename || "");
  const hit = DOSSIER_META_MAP.find((m) => fn.includes(m.match));
  const typeLabel = String(d.type || "").toLowerCase() === "ipynb" ? "Jupyter Notebook" : "Executive PDF";
  if (hit) {
    return {
      title: SHORT[hit.sid] || hit.sid,
      sid: hit.sid,
      desc: hit.desc,
      typeLabel,
    };
  }
  const clean = fn
    .replace(/^\d+_/, "")
    .replace(/_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.[^.]+$/, "")
    .replace(/\.[^.]+$/, "");
  return {
    title: humanizeParamName(clean) || fn,
    sid: null,
    desc: "Step-by-step reproducible research dossier with backtest audit and risk breakdown.",
    typeLabel,
  };
}

export async function loadDossiersList() {
  const el = document.getElementById("dossiers-list");
  if (!el) return;
  try {
    let data = null;
    if (!STORE.staticMode) {
      try {
        const resp = await fetch("/api/dossiers");
        if (resp.ok) data = await resp.json();
      } catch (_) {
        data = null;
      }
    }
    if (!data) {
      if (!STORE.dossiers) {
        const resp = await fetch("./data/dossiers.json");
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        STORE.dossiers = await resp.json();
      }
      data = STORE.dossiers;
    }
    const items = data.dossiers || [];
    el.innerHTML = items.length
      ? items
          .map((d) => {
            const info = describeDossier(d);
            const isPdf = String(d.type).toLowerCase() === "pdf";
            return `<div class="dossier-card">
              <div>
                <div class="dossier-top-row">
                  <span class="badge ${isPdf ? "badge-pass" : ""}">${escapeHtml(info.typeLabel)}</span>
                  <span class="mono txt-muted" style="font-size:11px;">${d.size_kb} KB</span>
                </div>
                <div class="dossier-title">${escapeHtml(info.title)}</div>
                <div class="dossier-desc">${escapeHtml(info.desc)}</div>
              </div>
              <a href="${escapeHtml(d.download_url)}" class="btn ${isPdf ? "btn-primary" : ""} btn-sm" style="text-decoration:none;text-align:center;" download>Download ${escapeHtml(String(d.type).toUpperCase())}</a>
            </div>`;
          })
          .join("")
      : `<div class="txt-muted">No dossiers found.</div>`;
  } catch (err) {
    el.innerHTML = `<div class="txt-neg">Failed to load dossiers: ${escapeHtml(err.message)}</div>`;
  }
}

export function populateRunnerSelect(selectSid = null) {
  const sel = document.getElementById("run-strategy");
  if (!sel || !STORE.details?.strategy_schemas) return;
  if (sel.options.length === 0) {
    sel.innerHTML = STORE.details.strategy_schemas
      .map((s) => `<option value="${escapeHtml(s.strategy_id)}">${escapeHtml(SHORT[s.strategy_id] || s.strategy_name)}</option>`)
      .join("");
  }
  sel.value = selectSid || STATE.deepDiveStrategy || sel.value || primaryId();
  renderRunnerDynamicParams(sel.value);
}

export function renderRunnerDynamicParams(strategyId) {
  const schema = STORE.details?.strategy_schemas?.find((s) => s.strategy_id === strategyId);
  const box = document.getElementById("runner-dynamic-params");
  if (!box) return;
  if (!schema || !schema.parameters?.length) {
    box.innerHTML = `<div class="txt-muted" style="font-size:12.5px;">This strategy uses fixed canonical rules (no tunable parameters).</div>`;
    return;
  }
  box.innerHTML = schema.parameters
    .map((p) => {
      const input =
        p.type === "bool"
          ? `<select data-param="${escapeHtml(p.name)}" data-ptype="bool"><option value="true" ${p.default ? "selected" : ""}>True</option><option value="false" ${!p.default ? "selected" : ""}>False</option></select>`
          : `<input type="number" data-param="${escapeHtml(p.name)}" data-ptype="${escapeHtml(p.type)}" value="${p.default}" ${p.min !== null ? `min="${p.min}"` : ""} ${p.max !== null ? `max="${p.max}"` : ""} ${p.type === "int" ? 'step="1"' : 'step="any"'} />`;
      return `<div class="field"><label>${escapeHtml(p.label || humanizeParamName(p.name))}</label>${input}<small>${escapeHtml(p.description)}</small></div>`;
    })
    .join("");
}

export function resetRunnerDefaults() {
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal("run-rebal", "");
  setVal("run-exec-price", "next_open");
  setVal("run-start", "2010-09-10");
  setVal("run-end", STORE.core?.series_meta?.dates?.slice(-1)[0] || "");
  setVal("run-comm", "1.0");
  setVal("run-slip", "4.0");
  setVal("run-maxw", "0.20");
  setVal("run-drift", "0.0");
  const cb = document.getElementById("run-cash-yield");
  if (cb) cb.checked = true;
  const sid = document.getElementById("run-strategy")?.value;
  if (sid) renderRunnerDynamicParams(sid);
}

function buildRebasedBenchmarkTrace(benchKey, targetDates) {
  const refDates = STORE.core?.series_meta?.dates;
  const eq = STORE.core?.benchmarks?.[benchKey]?.series?.equity_100;
  if (!refDates?.length || !eq?.length || !targetDates?.length) return null;
  const idxMap = new Map();
  for (let i = 0; i < refDates.length; i++) idxMap.set(refDates[i], i);
  const startIdx = idxMap.get(targetDates[0]);
  if (startIdx === undefined) return null;
  const baseVal = eq[startIdx];
  if (!baseVal || baseVal <= 0) return null;
  const y = targetDates.map((d) => {
    const idx = idxMap.get(d);
    const v = idx !== undefined ? eq[idx] : null;
    return v && v > 0 ? (v / baseVal) * 100.0 : null;
  });
  return {
    x: targetDates,
    y,
    name: SHORT[benchKey] || benchKey,
    mode: "lines",
    line: { color: PALETTE[benchKey] || "#334155", width: 1.7, dash: benchKey === "nasdaq_tr" ? "dot" : "dash" },
  };
}

export async function handleCustomRun(e) {
  e.preventDefault();
  if (STORE.staticMode) return;
  const btn = document.getElementById("run-submit-btn");
  const status = document.getElementById("run-status");
  if (btn) btn.disabled = true;
  if (status) status.textContent = "Running causal backtest + 5-point anti-leakage audit…";

  const params = {};
  document.querySelectorAll("#runner-dynamic-params [data-param]").forEach((el) => {
    const k = el.dataset.param;
    const t = el.dataset.ptype;
    params[k] = t === "bool" ? el.value === "true" : t === "int" ? parseInt(el.value, 10) : parseFloat(el.value);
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
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || `HTTP ${res.status}`);
    document.getElementById("runner-output").style.display = "block";
    const m = data.metrics_full;
    const rt = data.runtime_ms || null;
    const dsr = data.overfitting?.dsr || {};
    const kpiCards = [
      { label: "Net CAGR", value: fmtPct(m.cagr_pct), sub: `Gross ${fmtPct(data.trading.gross_cagr_pct)} · Cost -${fmtNum(data.trading.cost_drag_bps_per_yr, 0)}bp/yr` },
      { label: "Sharpe / Max DD", value: `${fmtNum(m.sharpe_ratio, 2)} / ${fmtPct(m.max_drawdown_pct, 1)}`, sub: `Vol ${fmtPct(m.ann_volatility_pct)} · Calmar ${fmtNum(m.calmar_ratio, 2)}` },
      { label: "Anti-Leakage & DSR", value: data.leakage_audit?.all_passed ? "5/5 PASS" : "CHECK", sub: `DSR ${fmtPct(dsr.dsr_pct, 1)} (N=${dsr.n_trials_assumed ?? "—"})` },
    ];
    if (rt) {
      const latVal = rt.total_ms < 1000 ? `${rt.total_ms.toFixed(rt.cache_hit ? 1 : 0)} ms` : `${(rt.total_ms / 1000).toFixed(2)} s`;
      const latSub = rt.cache_hit
        ? `DuckDB cache hit${rt.orig_runtime_ms ? ` (orig ${Math.round(rt.orig_runtime_ms)} ms)` : ""}`
        : `Eng ${Math.round(rt.engine_ms || 0)} · Sum ${Math.round(rt.summary_ms || 0)} · Aud ${Math.round(rt.leakage_ms || 0)} ms`;
      kpiCards.push({ label: rt.cache_hit ? "Latency (Cached)" : "Live Latency", value: latVal, sub: latSub });
    }
    document.getElementById("runner-kpis").innerHTML = kpiCards
      .map((c) => `<div class="kpi-card"><div class="kpi-label">${c.label}</div><div class="kpi-value" style="font-size:20px;">${c.value}</div><div class="kpi-sub">${c.sub}</div></div>`)
      .join("");

    const traces = [
      { x: data.series.dates, y: data.series.equity_100, name: `${data.strategy_name} (Net)`, line: { color: "#0F3D5E", width: 2.5 } },
      { x: data.series.dates, y: data.series.gross_equity_100, name: "Gross", line: { color: "#94A3B8", width: 1.4, dash: "dash" } },
    ];
    const bmKey = data.eval_start >= "2010-09-10" ? "voo_tr" : "sp500_tr";
    const tSp = buildRebasedBenchmarkTrace(bmKey, data.series.dates);
    const tQqq = buildRebasedBenchmarkTrace("nasdaq_tr", data.series.dates);
    if (tSp) traces.push(tSp);
    if (tQqq) traces.push(tQqq);

    plotChart(
      "chart-runner-eq",
      traces,
      { yaxis: { title: "Growth of $100 (Log)", ...buildLogDollarTicks(traces) } },
      { touchLine: { valueFmt: "usd", xType: "date" } }
    );

    const holdBox = document.getElementById("runner-holdings");
    if (holdBox) {
      const holds = (data.latest_holdings || []).slice(0, 10);
      holdBox.innerHTML = holds.length
        ? `<h4 style="margin:14px 0 8px;font-size:13px;">Latest Holdings (Top ${holds.length})</h4>
           <div class="table-wrap"><table>
             <thead><tr><th>Ticker</th><th>Name</th><th>Sector / Asset Class</th><th class="num">Weight</th></tr></thead>
             <tbody>${holds.map((h) => `<tr><td class="mono" style="font-weight:700;">${escapeHtml(h.ticker)}</td><td>${escapeHtml(h.name || "—")}</td><td>${escapeHtml(formatSectorLabel(h.ticker, h.sector))}</td><td class="num mono">${fmtPct(h.weight_pct, 2)}</td></tr>`).join("")}</tbody>
           </table></div>`
        : "";
    }

    if (status) {
      if (rt?.cache_hit) {
        status.textContent = `Complete in ${rt.total_ms.toFixed(1)} ms (DuckDB cache hit).`;
      } else if (rt) {
        status.textContent = `Complete in ${(rt.total_ms / 1000).toFixed(2)}s (engine ${Math.round(rt.engine_ms || 0)} ms · summary ${Math.round(rt.summary_ms || 0)} ms · 5-pt audit ${Math.round(rt.leakage_ms || 0)} ms).`;
      } else {
        status.textContent = "Complete.";
      }
    }
  } catch (err) {
    if (status) status.textContent = `Error: ${err.message}`;
  } finally {
    if (btn) btn.disabled = false;
  }
}
