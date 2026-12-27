/* QuantLab Prime — Secondary Tabs: Audit & Validation + Execution & Tools */

import { STATE, STORE, ensureDetailsBundle, getMergedStrategy, getViewportTier, primaryId } from "./state.js";
import { PALETTE, SHORT, escapeHtml, fmtNum, fmtPct, formatSectorLabel, pctClass } from "./metrics.js";
import { plotChart } from "./charts.js";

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

/* ==================== TAB 2: AUDIT & VALIDATION ==================== */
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

  // 1. Pool CPCV / PBO & Backtrader verification
  const pbo = core.pool_cpcv_pbo || {};
  const pboEl = document.getElementById("cpcv-pbo-summary");
  if (pboEl && pbo.pbo_pct !== undefined) {
    const cls = pbo.pbo_pct < 25 ? "badge-pass" : pbo.pbo_pct < 50 ? "badge-warn" : "badge-fail";
    pboEl.innerHTML = `<div class="control-bar" style="gap:8px;flex-wrap:wrap;">
      <span class="badge ${cls}">Pool PBO: ${pbo.pbo_pct}% (${escapeHtml(pbo.verdict)})</span>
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
        const ok = v.reconciled ? '<span class="badge badge-pass">PASS</span>' : '<span class="badge badge-warn">CHECK</span>';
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
    btEl.innerHTML = btRows
      ? `<table><thead><tr>
          <th>Top-3 Strategy</th><th class="num">Native CAGR</th><th class="num">Backtrader CAGR</th><th class="num">Diff</th>
          <th class="num">Native SR</th><th class="num">BT SR</th><th class="num">Daily Corr</th><th class="num">Orders</th><th>Status</th>
        </tr></thead><tbody>${btRows}</tbody></table>`
      : `<div class="txt-muted">Backtrader verification not yet run.</div>`;
  }

  // 2. 5-Point Anti-Leakage Matrix
  const lRows = Object.entries(core.leakage_summary?.details || {})
    .map(([sid, rep]) => {
      const cells = (rep.checks || [])
        .map((c) => {
          const badge = c.passed ? `<span class="badge badge-pass">PASS</span>` : `<span class="badge badge-fail">FAIL</span>`;
          return `<td style="text-align:center;" title="${escapeHtml(c.details)}">${badge}<div class="mono txt-muted" style="font-size:10px;margin-top:2px;">Δ=${Number(c.max_diff).toExponential(0)}</div></td>`;
        })
        .join("");
      return `<tr><td><button type="button" class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || sid)}</button><div class="sc-fam-sub mono">${escapeHtml(sid)}</div></td>${cells}</tr>`;
    })
    .join("");
  const leakEl = document.getElementById("leakage-table");
  if (leakEl) {
    leakEl.innerHTML = `<table><thead><tr>
      <th>Strategy</th>
      <th style="text-align:center;">Truncation</th>
      <th style="text-align:center;">Canary Shock</th>
      <th style="text-align:center;">E2E Causality</th>
      <th style="text-align:center;">Exec Lag</th>
      <th style="text-align:center;">Long-Only</th>
    </tr></thead><tbody>${lRows}</tbody></table>`;
  }

  // 3. DSR & Block Bootstrap table (sortable!)
  renderDsrTable();

  // 4. Cost Sensitivity Chart (legend cleanly below x-axis title, zero collision!)
  const isPhone = getViewportTier() === "phone";
  const isTablet = getViewportTier() === "tablet";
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
        line: { color: PALETTE[sid] || "#475569", width: sid === primaryId() ? 2.8 : 1.6 },
        visible:
          sid === primaryId() ||
          core.top_3_strategies?.includes(sid) ||
          ["alpha_flagship_composite", "novy_marx_gp_rd"].includes(sid)
            ? true
            : "legendonly",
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

  // 5. WFO IS vs OOS Chart (horizontal bars on mobile/tablet; crisp sorted bars with top legend on desktop!)
  const wfEntries = Object.keys(core.strategies)
    .map((sid) => [sid, getMergedStrategy(sid)])
    .filter(([, s]) => s?.walk_forward)
    .sort((a, b) => (b[1].walk_forward.mean_oos_sharpe ?? -9) - (a[1].walk_forward.mean_oos_sharpe ?? -9));

  const wfoEl = document.getElementById("chart-wfo-bars");
  if (isPhone || isTablet) {
    const rev = [...wfEntries].reverse();
    if (wfoEl) wfoEl.style.height = "520px";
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
        margin: { t: 48, r: 14, b: 48, l: isPhone ? 120 : 148 },
      }
    );
  } else {
    if (wfoEl) wfoEl.style.height = "380px";
    plotChart(
      "chart-wfo-bars",
      [
        {
          x: wfEntries.map(([id]) => SHORT[id] || id),
          y: wfEntries.map(([, s]) => s.walk_forward.mean_is_sharpe),
          name: "Mean IS Sharpe",
          type: "bar",
          marker: { color: "#94A3B8" },
        },
        {
          x: wfEntries.map(([id]) => SHORT[id] || id),
          y: wfEntries.map(([, s]) => s.walk_forward.mean_oos_sharpe),
          name: "Mean OOS Sharpe",
          type: "bar",
          marker: { color: "#0F3D5E" },
        },
      ],
      {
        barmode: "group",
        yaxis: { title: { text: "Sharpe Ratio", standoff: 8 } },
        xaxis: { tickangle: -34, tickfont: { size: 10 }, automargin: true },
        legend: { orientation: "h", y: 1.12, x: 0, font: { size: 11 } },
        margin: { t: 38, r: 16, b: 120, l: 64 },
      }
    );
  }

  // 6. Benchmark-Relative Active Analytics (sortable + clickable!)
  renderBenchmarkTable();

  // 7. FF5 + Momentum Attribution Table (FIXED schema mapping + sortable!)
  renderFf5Table();

  // 8. Correlation Heatmap (FIXED cm.matrix || cm.values + Leaders/All toggle!)
  renderCorrelationChart();

  // 9. Data Integrity & Survivorship Audit
  const audit = det.data_audit;
  if (audit) {
    const sc = document.getElementById("survivorship-callout");
    if (sc) sc.innerHTML = `<strong>Data Integrity &amp; Survivorship Bias Disclosure:</strong> ${escapeHtml(audit.survivorship_bias_disclosure)}`;
    const da = document.getElementById("data-audit-table");
    if (da) {
      da.innerHTML = `<table><tbody>
        <tr><td>Trading Days Cached</td><td class="num mono">${audit.n_trading_days?.toLocaleString()}</td></tr>
        <tr><td>Date Range</td><td class="mono" style="text-align:right;">${escapeHtml(audit.date_start)} → ${escapeHtml(audit.date_end)}</td></tr>
        <tr><td>Equities &amp; ETFs Fetched</td><td class="num mono">${audit.n_tickers}</td></tr>
        <tr><td>Duplicate Dates</td><td class="num mono">${audit.duplicate_dates}</td></tr>
        <tr><td>OHLC Inversions</td><td class="num mono">${audit.ohlc_inversions_total}</td></tr>
        <tr><td>FRED ${escapeHtml(audit.risk_free_rate?.series)} Range</td><td class="num mono">${audit.risk_free_rate?.min_pct}% – ${audit.risk_free_rate?.max_pct}%</td></tr>
        <tr><td>FRED VIX Observations</td><td class="num mono">${audit.vix_obs?.toLocaleString()}</td></tr>
      </tbody></table>`;
    }
  }

  bindAuditInspectButtons(document.getElementById("tab-audit"));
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
      ...(core?.top_3_strategies || []),
      "alpha_flagship_composite",
      "novy_marx_gp_rd",
      "hybrid_compounder_3x_garch",
      "hybrid_compounder_3x_rotation",
      "leveraged_dual_regime_soxl_tqqq",
      "operating_leverage_compounders",
      "shareholder_yield",
      "clenow_regression_trend",
      "dual_momentum",
      "min_variance",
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
  const entries = Object.entries(STORE.core.strategies).map(([sid, s]) => ({
    sid,
    name: SHORT[sid] || s.strategy_name,
    bm: s.benchmarks?.[bk] || {},
  }));
  entries.sort((a, b) => {
    const va = st.col === "name" ? a.name : a.bm[st.col];
    const vb = st.col === "name" ? b.name : b.bm[st.col];
    return cmpVals(va, vb, st.dir);
  });

  const th = (col, label, cls = "num") =>
    `<th class="${cls} sortable" data-sort="${col}">${label}${sortIndicator(st, col)}</th>`;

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
    ${th("name", "Strategy", "")}
    ${th("cagr_spread_pct", "CAGR Spread")}
    ${th("beta", "Beta")}
    ${th("jensen_alpha_pct", "Jensen α")}
    ${th("tracking_error_pct", "Track Err")}
    ${th("information_ratio", "Info Ratio")}
    ${th("correlation", "Corr")}
    ${th("up_capture_pct", "Up Cap")}
    ${th("down_capture_pct", "Down Cap")}
    ${th("monthly_beat_rate_pct", "Mo Beat%")}
  </tr></thead><tbody>${rows}</tbody></table>`;

  el.querySelectorAll("th.sortable").forEach((h) =>
    h.addEventListener("click", () => {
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
  const entries = Object.keys(STORE.core.strategies).map((sid) => {
    const s = getMergedStrategy(sid);
    const ff = s?.ff5_mom || {};
    const betas = ff.betas || {};
    const alpha = ff.alpha_ann_pct;
    const tstat = ff.alpha_tstat ?? ff.alpha_t_stat_hac;
    const pval = ff.alpha_pvalue ?? ff.alpha_p_value;
    const adjR2 = ff.r_squared_adj ?? ff.adj_r_squared;
    return {
      sid,
      name: SHORT[sid] || s?.strategy_name || sid,
      alpha_ann_pct: alpha,
      alpha_tstat: tstat,
      alpha_pvalue: pval,
      mkt_rf: betas["Mkt-RF"] ?? betas.mkt_rf,
      smb: betas["SMB"] ?? betas.smb,
      hml: betas["HML"] ?? betas.hml,
      rmw: betas["RMW"] ?? betas.rmw,
      cma: betas["CMA"] ?? betas.cma,
      umd: betas["UMD"] ?? betas.umd,
      r_squared_adj: adjR2,
    };
  });

  entries.sort((a, b) => cmpVals(a[st.col], b[st.col], st.dir));

  const th = (col, label, cls = "num") =>
    `<th class="${cls} sortable" data-sort="${col}">${label}${sortIndicator(st, col)}</th>`;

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
    ${th("name", "Strategy", "")}
    ${th("alpha_ann_pct", "Ann α")}
    ${th("alpha_tstat", "HAC t")}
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
    h.addEventListener("click", () => {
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

  const entries = Object.entries(core.strategies).map(([sid, s]) => {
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
  entries.sort((a, b) => cmpVals(a[st.col], b[st.col], st.dir));

  const th = (col, label, cls = "num") =>
    `<th class="${cls} sortable" data-sort="${col}">${label}${sortIndicator(st, col)}</th>`;

  const dRows = entries
    .map((r) => `<tr>
      <td><button type="button" class="link-btn" data-inspect="${escapeHtml(r.sid)}">${escapeHtml(r.name)}</button></td>
      <td class="num mono">${fmtNum(r.observed_sharpe, 2)}</td>
      <td class="num mono">${fmtNum(r.expected_max_null_sharpe, 2)}</td>
      <td class="num mono">${fmtPct(r.psr_vs_zero_pct, 1)}</td>
      <td class="num mono ${r.dsr_pct >= 95 ? "txt-pos" : "txt-muted"}"><strong>${fmtPct(r.dsr_pct, 1)}</strong></td>
      <td class="num mono">${r.min_trl_years_95 ? `${r.min_trl_years_95.toFixed(1)} y` : "—"}</td>
      <td class="num mono">[${fmtNum(r.cCI.p05, 1)}%, ${fmtNum(r.cCI.p95, 1)}%]</td>
      <td class="num mono">[${fmtNum(r.sCI.p05, 2)}, ${fmtNum(r.sCI.p95, 2)}]</td>
      <td class="num mono">[${fmtNum(r.mCI.p05, 1)}%, ${fmtNum(r.mCI.p95, 1)}%]</td>
    </tr>`)
    .join("");

  dsrEl.innerHTML = `<table><thead><tr>
    ${th("name", "Strategy", "")}
    ${th("observed_sharpe", "Obs SR")}
    ${th("expected_max_null_sharpe", `Null Max SR (N=${core.config?.total_trials_for_dsr})`)}
    ${th("psr_vs_zero_pct", "PSR(&gt;0)")}
    ${th("dsr_pct", "DSR%")}
    ${th("min_trl_years_95", "MinTRL")}
    <th class="num">CAGR 90% CI</th><th class="num">Sharpe 90% CI</th><th class="num">MaxDD 90% CI</th>
  </tr></thead><tbody>${dRows}</tbody></table>`;

  dsrEl.querySelectorAll("th.sortable").forEach((h) =>
    h.addEventListener("click", () => {
      toggleSort(st, h.dataset.sort, h.dataset.sort === "name" || h.dataset.sort === "min_trl_years_95" ? "asc" : "desc");
      renderDsrTable();
    })
  );
  bindAuditInspectButtons(dsrEl);
}

/* ==================== TAB 3: EXECUTION & TOOLS ==================== */
export async function renderToolsTab() {
  populateBlotterSelect();
  await Promise.all([loadLiveBlotter(), loadDossiersList()]);
  if (STORE.staticMode) {
    const form = document.getElementById("runner-form");
    const submitBtn = document.getElementById("run-submit-btn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Local Server Required";
    }
    if (form && !form.querySelector(".static-mode-banner")) {
      const note = document.createElement("div");
      note.className = "callout callout-warn static-mode-banner";
      const nStrats = Object.keys(STORE.core?.strategies || {}).length || 32;
      note.innerHTML = `<strong>Static GitHub Pages Mode:</strong> Custom parameter backtests require the local FastAPI engine (<code>quantlab serve</code>). Live Order Blotter (${nStrats} strategies with interactive capital scaling &amp; CSV export) and all PDF/Notebook Dossiers work 100% interactively here.`;
      form.prepend(note);
    }
  } else {
    await ensureDetailsBundle();
    populateRunnerSelect();
  }
}

export function populateBlotterSelect() {
  const sel = document.getElementById("blotter-strategy");
  if (!sel || !STORE.core || sel.options.length > 0) return;
  const sids = Object.keys(STORE.core.strategies).sort((a, b) =>
    (SHORT[a] || a).localeCompare(SHORT[b] || b)
  );
  sel.innerHTML = sids
    .map((sid) => `<option value="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || sid)}</option>`)
    .join("");
  sel.value = primaryId();
}

export async function loadLiveBlotter() {
  const sid = document.getElementById("blotter-strategy")?.value || primaryId();
  const cap = Math.max(1000, Number(document.getElementById("blotter-capital")?.value || 100000));
  const meta = document.getElementById("blotter-meta");
  const tbody = document.getElementById("blotter-tbody");
  if (!tbody) return;
  if (meta) meta.innerHTML = `<span class="txt-muted">Computing live target weights…</span>`;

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
      if (!STORE.blotters) {
        const r = await fetch("./data/blotters.json");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        STORE.blotters = await r.json();
      }
      const base = STORE.blotters[sid];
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

    _lastBlotter = data;
    const totalFriction = (data.rows || []).reduce((acc, r) => acc + Number(r.est_friction_usd || 0), 0);
    if (meta) {
      meta.innerHTML = `
        <div class="blotter-summary-pills">
          <span class="badge">Signal: <strong class="mono">${escapeHtml(data.signal_date)}</strong></span>
          <span class="badge">Rebal: <strong>${escapeHtml(data.rebalance_frequency)}</strong></span>
          <span class="badge badge-pass">Invested: <strong class="mono">${data.invested_pct}%</strong></span>
          <span class="badge">Cash: <strong class="mono">${data.cash_pct}%</strong></span>
          <span class="badge">Positions: <strong class="mono">${data.n_positions}</strong></span>
          <span class="badge">Est. 1-Way Friction: <strong class="mono">$${totalFriction.toFixed(2)}</strong></span>
        </div>`;
    }
    tbody.innerHTML = (data.rows || [])
      .map(
        (r) => `<tr>
          <td class="mono" style="font-weight:700;">${escapeHtml(r.ticker)}</td>
          <td>${escapeHtml(r.sector)}</td>
          <td class="num mono">${Number(r.target_weight_pct).toFixed(2)}%</td>
          <td class="num mono">$${Number(r.ref_close_usd).toFixed(2)}</td>
          <td class="num mono">$${Number(r.target_notional_usd).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          <td class="num mono"><strong>${r.est_shares}</strong></td>
          <td class="num mono txt-muted">$${Number(r.est_friction_usd).toFixed(2)}</td>
        </tr>`
      )
      .join("");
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
          .map(
            (d) => `<div class="dossier-card">
              <div>
                <div class="kpi-label">${escapeHtml(d.type.toUpperCase())} DOSSIER • ${d.size_kb} KB</div>
                <div class="mono dossier-name">${escapeHtml(d.filename)}</div>
              </div>
              <a href="${escapeHtml(d.download_url)}" class="btn btn-sm" style="text-decoration:none;text-align:center;" download>Download ${escapeHtml(d.type.toUpperCase())}</a>
            </div>`
          )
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
  sel.value = selectSid || sel.value || primaryId();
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
      return `<div class="field"><label>${escapeHtml(p.label)}</label>${input}<small>${escapeHtml(p.description)}</small></div>`;
    })
    .join("");
}

export function resetRunnerDefaults() {
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal("run-rebal", "");
  setVal("run-exec-price", "next_open");
  setVal("run-start", "2010-09-10");
  setVal("run-end", "");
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
      { label: "Sharpe / MaxDD", value: `${fmtNum(m.sharpe_ratio, 2)} / ${fmtPct(m.max_drawdown_pct, 1)}`, sub: `Vol ${fmtPct(m.ann_volatility_pct)} · Calmar ${fmtNum(m.calmar_ratio, 2)}` },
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
      { yaxis: { type: "log", title: "Value ($, Log)", dtick: "D2", tickprefix: "$" } },
      { touchLine: { valueFmt: "usd", xType: "date" } }
    );

    const holdBox = document.getElementById("runner-holdings");
    if (holdBox) {
      const holds = (data.latest_holdings || []).slice(0, 10);
      holdBox.innerHTML = holds.length
        ? `<h4 style="margin:14px 0 8px;font-size:13px;">Latest Target Holdings (Top ${holds.length})</h4>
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
