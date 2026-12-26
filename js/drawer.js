/* QuantLab Prime — Layer 3 Lazy Slide-Over Strategy Detail Drawer */

import { STATE, STORE, ensureDetailsBundle, getMergedStrategy, syncUrlHash } from "./state.js";
import { PALETTE, QUANT_SPECS, SHORT, escapeHtml, fmtNum, fmtPct, pctClass, tripleWin } from "./metrics.js";
import { plotChart } from "./charts.js";
import { getActiveSnapshot, helpIcon } from "./decision_hub.js";

export async function openStrategyDrawer(sid, callbacks, pushHash = true) {
  if (!sid || !STORE.core?.strategies?.[sid]) return;
  STATE.drawerStrategy = sid;
  const backdrop = document.getElementById("drawer-backdrop");
  const drawer = document.getElementById("strategy-drawer");
  const body = document.getElementById("drawer-body");
  if (!drawer || !backdrop || !body) return;

  backdrop.classList.add("open");
  drawer.classList.add("open");
  document.body.classList.add("drawer-open");
  if (pushHash) syncUrlHash(true);

  const base = STORE.core.strategies[sid];
  document.getElementById("drawer-title").textContent = SHORT[sid] || base.strategy_name || sid;
  document.getElementById("drawer-subtitle").textContent = `${base.meta_v2?.family_label || base.category} • Rebalance ${base.rebalance_frequency} • First Active ${base.meta_v2?.first_active_date || base.eval_start}`;

  // Show loading shimmer while lazy-fetching study_details.json on first open
  if (!STORE.details) {
    body.innerHTML = `<div class="drawer-loading"><div class="spinner"></div><div>Loading detailed strategy analytics (monthly heatmap, holdings, WFO &amp; audit)…</div></div>`;
    try {
      await ensureDetailsBundle();
    } catch (err) {
      body.innerHTML = `<div class="callout callout-warn">Failed to load strategy details: ${escapeHtml(err.message)}</div>`;
      return;
    }
  }

  // Guard against rapid switching while details were loading
  if (STATE.drawerStrategy !== sid) return;
  renderDrawerContent(sid, callbacks);
}

export function closeStrategyDrawer(updateHash = true) {
  STATE.drawerStrategy = null;
  document.getElementById("drawer-backdrop")?.classList.remove("open");
  document.getElementById("strategy-drawer")?.classList.remove("open");
  document.body.classList.remove("drawer-open");
  if (updateHash) syncUrlHash(false);
}

export function renderDrawerContent(sid, callbacks) {
  const body = document.getElementById("drawer-body");
  if (!body) return;
  const s = getMergedStrategy(sid);
  if (!s) return;

  const snap = getActiveSnapshot();
  const sWin = snap.strategies[sid];
  const m = s.metrics_full || {};
  const tr = s.trading || {};
  const dsr = s.overfitting?.dsr || {};
  const meta = s.meta_v2 || {};
  const isPinned = STATE.pinned.includes(sid);

  // Active-window & cash disclosure banner
  let disclosure = "";
  if (meta.pct_days_cash > 5.0) {
    disclosure = `<div class="callout callout-warn">
      <strong>Active-History Disclosure:</strong> First active on <code>${escapeHtml(meta.first_active_date)}</code>
      (${fmtPct(meta.pct_days_cash, 1)} of full 2000–2026 days held risk-free cash). Inactive <code>CASH</code> regimes are excluded from all regime win-rate scores.
    </div>`;
  }

  // Per-strategy CPCV/PBO (explicit N/A fallback for 28/31 strategies!)
  const stratPbo = STORE.core.strategy_cpcv_pbo?.[sid];
  const pboHtml = stratPbo
    ? `<span class="badge ${stratPbo.pbo_pct < 25 ? "badge-pass" : stratPbo.pbo_pct < 50 ? "badge-warn" : "badge-fail"}">Strategy PBO: ${stratPbo.pbo_pct}% (${escapeHtml(stratPbo.verdict)})</span>`
    : `<span class="badge" title="Per-strategy CPCV/PBO is computed only for ≥3-variant parameter families">Strategy PBO: N/A (Pool PBO ${STORE.core.pool_cpcv_pbo?.pbo_pct ?? "—"}%)</span>`;

  const bt = STORE.details?.backtrader_validations?.[sid];
  const btHtml = bt
    ? `<span class="badge ${bt.reconciled ? "badge-pass" : "badge-warn"}">Backtrader: ${bt.reconciled ? "PASS" : "CHECK"} (r=${fmtNum(bt.daily_return_correlation, 4)})</span>`
    : `<span class="badge">Backtrader: Top-3 Only</span>`;

  const wfo = s.walk_forward;
  const wfoHtml = wfo
    ? `<span class="badge badge-pass">WFO OOS SR: ${fmtNum(wfo.mean_oos_sharpe, 2)} (Eff ${wfo.walk_forward_efficiency ?? "—"})</span>`
    : `<span class="badge">WFO: N/A</span>`;

  const delistObj = s.delisting_sensitivity || null;
  const delistScenarios = Array.isArray(delistObj) ? delistObj : delistObj?.scenarios || [];
  const delistHtml = delistScenarios.length
    ? `<div class="drawer-section">
        <h4>Delisting / Survivorship Haircut Sensitivity${delistObj?.n_index_exit_events !== undefined ? ` <span class="txt-muted" style="font-weight:500;font-size:11.5px;">(${delistObj.n_index_exit_events} exit events · ${fmtPct(delistObj.total_exited_weight_pct, 1)} weight)</span>` : ""}</h4>
        <div class="table-wrap"><table>
          <thead><tr><th>Exit Haircut</th><th class="num">Adj CAGR</th><th class="num">Adj Sharpe</th><th class="num">Adj MaxDD</th></tr></thead>
          <tbody>${delistScenarios
            .map(
              (d) => `<tr><td class="mono">${fmtPct(d.haircut_pct, 0)} loss on exit</td><td class="num mono">${fmtPct(d.cagr_pct ?? d.adj_cagr_pct)}</td><td class="num mono">${fmtNum(d.sharpe ?? d.adj_sharpe, 3)}</td><td class="num mono txt-neg">${fmtPct(d.max_dd_pct)}</td></tr>`
            )
            .join("")}</tbody>
        </table></div>
      </div>`
    : "";

  // Per-strategy Regime Table vs SPY & QQQ (geometric CAGR, Sharpe, MaxDD)
  const regRows = snap.macroRanges
    .filter((mr) => mr.inWindow)
    .map((mr) => {
      const st = sWin.macro[mr.index];
      const bs = snap.bmMacroSpy[mr.index];
      const bq = snap.bmMacroQqq[mr.index];
      if (!st?.valid) return "";
      if (st.is_cash) {
        return `<tr><td>${escapeHtml(mr.label)}</td><td colspan="7" class="txt-muted"><span class="pill-cash">CASH</span> (${fmtPct(st.pct_cash, 0)} risk-free cash — excluded)</td></tr>`;
      }
      if (st.is_pre_inception) {
        return `<tr><td>${escapeHtml(mr.label)}</td><td colspan="7" class="txt-muted"><span class="pill-cash">PRE-DATA</span> (required SEC XBRL / ETF inputs not yet live — excluded)</td></tr>`;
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

  // Monthly Heatmap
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

  // Top-5 Drawdowns
  const ddRows = (m.top_drawdowns || [])
    .map(
      (d) => `<tr>
        <td class="mono">${escapeHtml(d.peak_date)}</td>
        <td class="mono">${escapeHtml(d.trough_date)}</td>
        <td class="mono">${escapeHtml(d.recovery_date || "Unrecovered")}</td>
        <td class="num mono txt-neg">${fmtPct(d.depth_pct, 1)}</td>
        <td class="num mono">${d.duration_trading_days ?? d.duration_days ?? "—"} d</td>
      </tr>`
    )
    .join("");

  // Latest Holdings
  const holdRows = (s.latest_holdings || [])
    .slice(0, 15)
    .map(
      (h) => `<tr>
        <td class="mono" style="font-weight:700;">${escapeHtml(h.ticker)}</td>
        <td>${escapeHtml(h.name || "—")}</td>
        <td>${escapeHtml(h.sector || "—")}</td>
        <td class="num mono">${fmtPct(h.weight_pct, 2)}</td>
      </tr>`
    )
    .join("");

  body.innerHTML = `
    <div class="drawer-action-row">
      <button type="button" class="btn-chip ${isPinned ? "active" : ""}" id="drawer-pin-btn">${isPinned ? "Pinned ✓" : "Pin to Compare"}</button>
      <button type="button" class="btn btn-primary btn-sm" id="drawer-blotter-btn">Open in Live Blotter →</button>
    </div>

    ${disclosure}

    <div class="drawer-rationale">${escapeHtml(s.description || "")}</div>

    <div class="drawer-kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Window CAGR (${escapeHtml(snap.startDate.slice(0, 7))}+)</div>
        <div class="kpi-value ${pctClass(sWin.stats.cagr)}">${fmtPct(sWin.stats.cagr)}</div>
        <div class="kpi-sub mono">Full Gross ${fmtPct(tr.gross_cagr_pct)} · Cost -${fmtNum(tr.cost_drag_bps_per_yr, 0)}bp/yr</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Sharpe / MaxDD ${helpIcon("sharpe")}</div>
        <div class="kpi-value">${fmtNum(sWin.stats.sh, 2)} <span class="txt-neg" style="font-size:15px;">/ ${fmtPct(sWin.stats.dd, 1)}</span></div>
        <div class="kpi-sub mono">Vol ${fmtPct(sWin.stats.vol, 1)} · Score ${Math.round(sWin.decisionScore)}/100</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Confidence &amp; Audit ${helpIcon("dsr")}</div>
        <div class="kpi-value">${fmtPct(dsr.dsr_pct, 1)}</div>
        <div class="kpi-sub">DSR · Eff. Bets ${fmtNum(tr.effective_n_bets, 1)} · 1-Way TO ${fmtPct(tr.ann_one_way_turnover_pct, 0)}/yr</div>
      </div>
    </div>

    <div class="drawer-val-strip">
      <span class="badge ${sWin.leakOk ? "badge-pass" : "badge-fail"}">Anti-Leakage: ${sWin.leakOk ? "5/5 PASS" : "CHECK"}</span>
      ${pboHtml}
      ${wfoHtml}
      ${btHtml}
    </div>

    <div class="drawer-section">
      <h4>Gross vs. Net Equity (${escapeHtml(snap.startDate)} → ${escapeHtml(snap.endDate)})</h4>
      <div id="chart-drawer-equity" class="chart-box short"></div>
    </div>

    <div class="drawer-section">
      <h4>Regime Performance vs. SPY &amp; QQQ (Geometric CAGR / Sharpe / MaxDD)</h4>
      <div class="table-wrap"><table>
        <thead><tr>
          <th>Macro Regime</th><th class="num">CAGR</th><th class="num">Sharpe</th><th class="num">MaxDD</th>
          <th class="num">SPY (CAGR/DD)</th><th class="num">QQQ (CAGR/DD)</th><th class="num">vs SPY</th><th class="num">vs QQQ</th>
        </tr></thead>
        <tbody>${regRows}</tbody>
      </table></div>
    </div>

    <div class="drawer-section">
      <h4>Monthly Net Returns Calendar (%)</h4>
      <div class="table-wrap"><table>
        <thead><tr><th>Year</th>${months.map((mo) => `<th style="text-align:center;">${mo}</th>`).join("")}<th class="num">Annual</th></tr></thead>
        <tbody>${hmRows}</tbody>
      </table></div>
    </div>

    <div class="drawer-grid-2">
      <div class="drawer-section">
        <h4>Top 5 Full-History Drawdowns</h4>
        <div class="table-wrap"><table>
          <thead><tr><th>Peak</th><th>Trough</th><th>Recovery</th><th class="num">Depth</th><th class="num">Days</th></tr></thead>
          <tbody>${ddRows || '<tr><td colspan="5" class="txt-muted">No drawdowns recorded.</td></tr>'}</tbody>
        </table></div>
      </div>
      <div class="drawer-section">
        <h4>Current Sector Allocation</h4>
        <div id="chart-drawer-sectors" class="chart-box short"></div>
      </div>
    </div>

    ${delistHtml}

    <div class="drawer-section">
      <h4>Latest Target Holdings (Top 15)</h4>
      <div class="table-wrap"><table>
        <thead><tr><th>Ticker</th><th>Name</th><th>Sector / Type</th><th class="num">Weight</th></tr></thead>
        <tbody>${holdRows || '<tr><td colspan="4" class="txt-muted">Holdings unavailable.</td></tr>'}</tbody>
      </table></div>
    </div>`;

  // Wire buttons
  document.getElementById("drawer-pin-btn")?.addEventListener("click", () => {
    callbacks.onTogglePin(sid);
    renderDrawerContent(sid, callbacks);
  });
  document.getElementById("drawer-blotter-btn")?.addEventListener("click", () => {
    closeStrategyDrawer(false);
    callbacks.onOpenInBlotter(sid);
  });

  // Render Gross vs Net Equity chart (rebased to active window start)
  const startIdx = snap.startIdx;
  const grossArr = s.series?.gross_equity_100;
  const traces = [
    {
      x: snap.dates,
      y: sWin.stats.rebased,
      name: `${SHORT[sid] || sid} (Net)`,
      line: { color: PALETTE[sid] || "#0F3D5E", width: 2.5 },
    },
  ];
  if (grossArr && grossArr.length > startIdx && grossArr[startIdx] > 0) {
    const gBase = grossArr[startIdx];
    traces.push({
      x: snap.dates,
      y: grossArr.slice(startIdx).map((v) => (v / gBase) * 100.0),
      name: "Gross (Before Costs)",
      line: { color: "#94A3B8", width: 1.5, dash: "dash" },
    });
  }
  traces.push(
    { x: snap.dates, y: snap.bmSp.rebased, name: SHORT[snap.spPrimaryKey], line: { color: PALETTE[snap.spPrimaryKey], width: 1.6, dash: "dash" } },
    { x: snap.dates, y: snap.bmQqq.rebased, name: "QQQ", line: { color: PALETTE.nasdaq_tr, width: 1.6, dash: "dot" } }
  );
  plotChart("chart-drawer-equity", traces, {
    yaxis: { type: "log", title: "Value ($, Log)" },
  });

  // Sector Donut using mergeLayout() via plotChart() — fixes Bug 5!
  const sec = s.sector_allocation || {};
  const secEntries = Object.entries(sec).filter(([, w]) => w > 0.05);
  if (secEntries.length) {
    plotChart("chart-drawer-sectors", [
      {
        labels: secEntries.map(([k]) => k),
        values: secEntries.map(([, v]) => v),
        type: "pie",
        hole: 0.48,
        textinfo: "label+percent",
        textposition: "inside",
        hovertemplate: "%{label}: <b>%{value:.1f}%</b><extra></extra>",
      },
    ], { showlegend: false, margin: { t: 10, r: 10, b: 10, l: 10 }, hovermode: "closest" });
  } else {
    document.getElementById("chart-drawer-sectors").innerHTML = `<div class="empty-inline">100% Cash / Tactical ETFs</div>`;
  }
}
