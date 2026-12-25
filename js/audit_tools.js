/* QuantLab Prime — Secondary Tabs: Audit & Validation + Execution & Tools */

import { STATE, STORE, ensureDetailsBundle, getMergedStrategy, primaryId } from "./state.js";
import { PALETTE, SHORT, escapeHtml, fmtNum, fmtPct, pctClass } from "./metrics.js";
import { plotChart } from "./charts.js";

let _lastBlotter = null;

/* ==================== TAB 2: AUDIT & VALIDATION ==================== */
export async function renderAuditTab(onInspect) {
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
    pboEl.innerHTML = `<div class="control-bar" style="gap:10px;flex-wrap:wrap;">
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
          <td><button class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || sid)}</button></td>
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
      return `<tr><td class="mono" style="font-weight:600;">${escapeHtml(sid)}</td>${cells}</tr>`;
    })
    .join("");
  const leakEl = document.getElementById("leakage-table");
  if (leakEl) {
    leakEl.innerHTML = `<table><thead><tr>
      <th>Strategy ID</th>
      <th style="text-align:center;">Truncation</th>
      <th style="text-align:center;">Canary Shock</th>
      <th style="text-align:center;">E2E Causality</th>
      <th style="text-align:center;">Exec Lag</th>
      <th style="text-align:center;">Long-Only</th>
    </tr></thead><tbody>${lRows}</tbody></table>`;
  }

  // 3. DSR & Block Bootstrap table
  const dRows = Object.entries(core.strategies)
    .map(([sid, s]) => {
      const d = s.overfitting?.dsr || {};
      const b = s.overfitting?.bootstrap || {};
      const cCI = b.cagr_ci_pct || {};
      const sCI = b.sharpe_ci || {};
      const mCI = b.max_dd_ci_pct || {};
      return `<tr>
        <td><button class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || s.strategy_name)}</button></td>
        <td class="num mono">${fmtNum(d.observed_sharpe, 2)}</td>
        <td class="num mono">${fmtNum(d.expected_max_null_sharpe, 2)}</td>
        <td class="num mono">${fmtPct(d.psr_vs_zero_pct, 1)}</td>
        <td class="num mono ${d.dsr_pct >= 95 ? "txt-pos" : "txt-muted"}">${fmtPct(d.dsr_pct, 1)}</td>
        <td class="num mono">${d.min_trl_years_95 ? `${d.min_trl_years_95.toFixed(1)} y` : "—"}</td>
        <td class="num mono">[${fmtNum(cCI.p05, 1)}%, ${fmtNum(cCI.p95, 1)}%]</td>
        <td class="num mono">[${fmtNum(sCI.p05, 2)}, ${fmtNum(sCI.p95, 2)}]</td>
        <td class="num mono">[${fmtNum(mCI.p05, 1)}%, ${fmtNum(mCI.p95, 1)}%]</td>
      </tr>`;
    })
    .join("");
  const dsrEl = document.getElementById("dsr-table");
  if (dsrEl) {
    dsrEl.innerHTML = `<table><thead><tr>
      <th>Strategy</th><th class="num">Obs SR</th><th class="num">Null Max SR (N=${core.config?.total_trials_for_dsr})</th>
      <th class="num">PSR(&gt;0)</th><th class="num">DSR%</th><th class="num">MinTRL</th>
      <th class="num">CAGR 90% CI</th><th class="num">Sharpe 90% CI</th><th class="num">MaxDD 90% CI</th>
    </tr></thead><tbody>${dRows}</tbody></table>`;
  }

  // 4. Cost Sensitivity Chart — Bug 2 FIXED: primaryId() is NO LONGER excluded!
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
        line: { color: PALETTE[sid] || "#475569", width: sid === primaryId() ? 2.8 : 1.5 },
        visible: sid === primaryId() || core.top_3_strategies?.includes(sid) || ["alpha_flagship_composite", "novy_marx_gp_rd"].includes(sid) ? true : "legendonly",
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
  plotChart("chart-cost-sens", csTraces, {
    xaxis: { title: "One-Way Cost (bps)" },
    yaxis: { title: "Net CAGR (%)" },
  });

  // 5. WFO IS vs OOS Chart
  const wfEntries = Object.keys(core.strategies)
    .map((sid) => [sid, getMergedStrategy(sid)])
    .filter(([, s]) => s?.walk_forward);
  plotChart(
    "chart-wfo-bars",
    [
      { x: wfEntries.map(([id]) => SHORT[id] || id), y: wfEntries.map(([, s]) => s.walk_forward.mean_is_sharpe), name: "Mean IS Sharpe", type: "bar", marker: { color: "#94A3B8" } },
      { x: wfEntries.map(([id]) => SHORT[id] || id), y: wfEntries.map(([, s]) => s.walk_forward.mean_oos_sharpe), name: "Mean OOS Sharpe", type: "bar", marker: { color: "#0F3D5E" } },
    ],
    { barmode: "group", yaxis: { title: "Sharpe Ratio" }, xaxis: { tickangle: -20 }, margin: { t: 16, r: 16, b: 84, l: 55 } }
  );

  // 6. Benchmark-Relative Active Analytics (Bug 1 FIXED: STATE.bmBench defaults to voo_tr matching HTML active button!)
  renderBenchmarkTable();

  // 7. FF5 + Momentum Attribution Table
  const ffRows = Object.keys(core.strategies)
    .map((sid) => {
      const s = getMergedStrategy(sid);
      const ff = s?.ff5_mom || {};
      const sig = ff.alpha_p_value !== undefined && ff.alpha_p_value < 0.05;
      return `<tr>
        <td><button class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(SHORT[sid] || sid)}</button></td>
        <td class="num mono ${pctClass(ff.alpha_ann_pct)}"><strong>${fmtPct(ff.alpha_ann_pct, 2, true)}</strong></td>
        <td class="num mono ${sig ? "txt-pos" : ""}">${fmtNum(ff.alpha_t_stat_hac, 2)}</td>
        <td class="num mono">${fmtNum(ff.alpha_p_value, 4)}</td>
        <td class="num mono">${fmtNum(ff.betas?.mkt_rf, 2)}</td>
        <td class="num mono">${fmtNum(ff.betas?.smb, 2)}</td>
        <td class="num mono">${fmtNum(ff.betas?.hml, 2)}</td>
        <td class="num mono">${fmtNum(ff.betas?.rmw, 2)}</td>
        <td class="num mono">${fmtNum(ff.betas?.cma, 2)}</td>
        <td class="num mono">${fmtNum(ff.betas?.umd, 2)}</td>
        <td class="num mono">${fmtNum(ff.adj_r_squared, 3)}</td>
      </tr>`;
    })
    .join("");
  const ffEl = document.getElementById("ff5-table");
  if (ffEl) {
    ffEl.innerHTML = `<table><thead><tr>
      <th>Strategy</th><th class="num">Ann α</th><th class="num">HAC t</th><th class="num">p-val</th>
      <th class="num">Mkt-RF</th><th class="num">SMB</th><th class="num">HML</th><th class="num">RMW</th><th class="num">CMA</th><th class="num">UMD</th><th class="num">Adj R²</th>
    </tr></thead><tbody>${ffRows}</tbody></table>`;
  }

  // 8. Correlation Heatmap (Top 16 or full 35x35)
  const cm = det.correlation_matrix;
  if (cm?.labels?.length) {
    const labels = cm.labels.map((id) => SHORT[id] || id);
    plotChart(
      "chart-corr",
      [
        {
          z: cm.values,
          x: labels,
          y: labels,
          type: "heatmap",
          colorscale: [[0, "#1D4ED8"], [0.5, "#F8FAFC"], [1, "#B91C1C"]],
          zmin: -0.2,
          zmax: 1.0,
          hovertemplate: "%{x} vs %{y}<br>Corr: <b>%{z:.2f}</b><extra></extra>",
        },
      ],
      { hovermode: "closest", margin: { t: 16, r: 16, b: 110, l: 130 }, xaxis: { tickangle: -38, tickfont: { size: 9 } }, yaxis: { tickfont: { size: 9 } } }
    );
  }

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

  document.querySelectorAll("#tab-audit [data-inspect]").forEach((btn) =>
    btn.addEventListener("click", () => onInspect(btn.dataset.inspect))
  );
}

export function renderBenchmarkTable() {
  const el = document.getElementById("bench-metrics-table");
  if (!el || !STORE.core) return;
  const bk = STATE.bmBench;
  document.querySelectorAll("#bm-toggle .seg-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.bench === bk)
  );
  const rows = Object.entries(STORE.core.strategies)
    .map(([sid, s]) => {
      const bm = s.benchmarks?.[bk] || {};
      return `<tr>
        <td>${escapeHtml(SHORT[sid] || s.strategy_name)}</td>
        <td class="num mono ${pctClass(bm.cagr_spread_pct)}">${fmtPct(bm.cagr_spread_pct, 2, true)}</td>
        <td class="num mono">${fmtNum(bm.beta, 2)}</td>
        <td class="num mono ${pctClass(bm.jensen_alpha_pct)}">${fmtPct(bm.jensen_alpha_pct, 2, true)}</td>
        <td class="num mono">${fmtPct(bm.tracking_error_pct, 1)}</td>
        <td class="num mono">${fmtNum(bm.information_ratio, 2)}</td>
        <td class="num mono">${fmtNum(bm.correlation, 2)}</td>
        <td class="num mono">${fmtPct(bm.up_capture_pct, 0)}</td>
        <td class="num mono">${fmtPct(bm.down_capture_pct, 0)}</td>
        <td class="num mono">${fmtPct(bm.monthly_beat_rate_pct, 0)}</td>
      </tr>`;
    })
    .join("");
  el.innerHTML = `<table><thead><tr>
    <th>Strategy</th><th class="num">CAGR Spread</th><th class="num">Beta</th><th class="num">Jensen α</th>
    <th class="num">Track Err</th><th class="num">Info Ratio</th><th class="num">Corr</th>
    <th class="num">Up Cap</th><th class="num">Down Cap</th><th class="num">Mo Beat%</th>
  </tr></thead><tbody>${rows}</tbody></table>`;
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
      note.innerHTML = `<strong>Static GitHub Pages Mode:</strong> Custom parameter backtests require the local FastAPI engine (<code>quantlab serve</code>). Live Order Blotter (31 strategies with interactive capital scaling &amp; CSV export) and all PDF/Notebook Dossiers work 100% interactively here.`;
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
  if (meta) meta.textContent = "Computing live target weights…";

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
          target_notional_usd: Math.round(notional * 100) / 100,
          est_shares: px > 0 ? Math.floor(notional / px) : 0,
          est_friction_usd: Math.round(Number(r.est_friction_usd || 0) * scale * 100) / 100,
        };
      });
      data = { ...base, capital_usd: cap, rows: scaledRows };
    }
    _lastBlotter = data;
    if (meta) {
      meta.textContent = `Signal: ${data.signal_date} • Freq: ${data.rebalance_frequency} • Invested: ${data.invested_pct}% • Cash: ${data.cash_pct}% • ${data.n_positions} positions`;
    }
    tbody.innerHTML = (data.rows || [])
      .map(
        (r) => `<tr>
          <td class="mono" style="font-weight:700;">${escapeHtml(r.ticker)}</td>
          <td>${escapeHtml(r.sector)}</td>
          <td class="num mono">${Number(r.target_weight_pct).toFixed(2)}%</td>
          <td class="num mono">$${Number(r.ref_close_usd).toFixed(2)}</td>
          <td class="num mono">$${Number(r.target_notional_usd).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          <td class="num mono">${r.est_shares}</td>
          <td class="num mono">$${Number(r.est_friction_usd).toFixed(2)}</td>
        </tr>`
      )
      .join("");
  } catch (err) {
    if (meta) meta.textContent = `Blotter error: ${err.message}`;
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

function populateRunnerSelect() {
  const sel = document.getElementById("run-strategy");
  if (!sel || sel.options.length > 0 || !STORE.details?.strategy_schemas) return;
  sel.innerHTML = STORE.details.strategy_schemas
    .map((s) => `<option value="${escapeHtml(s.strategy_id)}">${escapeHtml(SHORT[s.strategy_id] || s.strategy_name)}</option>`)
    .join("");
  sel.value = primaryId();
  renderRunnerDynamicParams(sel.value);
}

export function renderRunnerDynamicParams(strategyId) {
  const schema = STORE.details?.strategy_schemas?.find((s) => s.strategy_id === strategyId);
  const box = document.getElementById("runner-dynamic-params");
  if (!box) return;
  if (!schema || !schema.parameters?.length) {
    box.innerHTML = `<div class="txt-muted" style="font-size:12.5px;">This strategy has no tunable parameters.</div>`;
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
    const kpiCards = [
      { label: "Net CAGR", value: fmtPct(m.cagr_pct), sub: `Gross ${fmtPct(data.trading.gross_cagr_pct)}` },
      { label: "Sharpe / MaxDD", value: `${fmtNum(m.sharpe_ratio, 2)} / ${fmtPct(m.max_drawdown_pct, 1)}`, sub: `Vol ${fmtPct(m.ann_volatility_pct)}` },
      { label: "Anti-Leakage", value: data.leakage_audit?.all_passed ? "PASS" : "FAIL", sub: `DSR ${fmtPct(data.overfitting?.dsr?.dsr_pct, 1)}` },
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
    plotChart("chart-runner-eq", [
      { x: data.series.dates, y: data.series.equity_100, name: `${data.strategy_name} (Net)`, line: { color: "#0F3D5E", width: 2.4 } },
      { x: data.series.dates, y: data.series.gross_equity_100, name: "Gross", line: { color: "#94A3B8", width: 1.4, dash: "dash" } },
    ], { yaxis: { type: "log", title: "Value ($, Base=100)" } });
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
