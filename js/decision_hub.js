/* QuantLab Prime — Decision Hub (Layer 1 & Layer 2):
 * Benchmark Baseline Strip, Top-3 Verdict Cards (with Top-5 Holdings Preview & Trade CTA),
 * Collapsible Refine Window & Filters Bar, Performance-First Decision Scorecard (with Mobile Cards),
 * Focused Equity/Drawdown Chart (crisp $K log ticks), and Cross-Strategy Regime Win-Rate Matrix.
 */

import { STATE, STORE, getViewportTier } from "./state.js?v=03075ebcf9";
import {
  METRIC_HELP,
  PALETTE,
  SHORT,
  bottleneckHumanLabel,
  buildLogDollarTicks,
  buildWindowSnapshot,
  computeEqualWeightBlend,
  computeSliceStats,
  escapeHtml,
  fmtNum,
  fmtPct,
  getFilteredStrategies,
  pctClass,
  selectTop3Verdicts,
  tripleWin,
} from "./metrics.js?v=03075ebcf9";
import { plotChart } from "./charts.js?v=03075ebcf9";
import { renderRegimeMatrix } from "./regime_matrix.js?v=03075ebcf9";

const DEFENSIVE_TICKERS = new Set(["BIL", "SHY", "IEF", "TLT", "TMF", "TIP", "BND", "GLD", "UGL"]);

export function getActiveSnapshot() {
  const key = STATE.startDateOverride || String(STATE.startYear);
  if (!STORE.windowCache[key]) {
    STORE.windowCache[key] = buildWindowSnapshot(STORE.core, STATE.startYear, STATE.startDateOverride);
  }
  return STORE.windowCache[key];
}

export function helpIcon(key) {
  const text = METRIC_HELP[key] || "";
  if (!text) return "";
  return `<button type="button" class="help-btn" data-help="${escapeHtml(key)}" title="${escapeHtml(text)}" aria-label="Explain ${escapeHtml(key)}">?</button>`;
}

export function buildVerdictHoldingsPreviewHtml(sid) {
  const blotter = STORE.blotters?.[sid];
  const coreStrat = STORE.core?.strategies?.[sid];
  const rows = Array.isArray(blotter?.rows)
    ? blotter.rows.map((r) => ({ ticker: r.ticker, weight_pct: Number(r.target_weight_pct || 0) }))
    : Array.isArray(coreStrat?.latest_holdings)
    ? coreStrat.latest_holdings.map((h) => ({ ticker: h.ticker, weight_pct: Number(h.weight_pct || 0) }))
    : [];

  const cashPct = blotter ? Number(blotter.cash_pct || 0) : Math.max(0, 100 - rows.reduce((a, r) => a + r.weight_pct, 0));
  const defPct = rows
    .filter((r) => DEFENSIVE_TICKERS.has(String(r.ticker || "").toUpperCase()))
    .reduce((a, r) => a + r.weight_pct, 0) + cashPct;

  const top5 = rows.slice(0, 5);
  const sigDate = blotter?.target_signal_date || blotter?.signal_date || null;
  const nextReb = blotter?.next_rebalance_est || null;

  const chipsHtml = top5.length
    ? top5
        .map((r) => {
          const isDef = DEFENSIVE_TICKERS.has(String(r.ticker || "").toUpperCase());
          return `<span class="vc-hold-chip ${isDef ? "vc-hold-def" : ""} mono"><strong>${escapeHtml(r.ticker)}</strong> ${r.weight_pct.toFixed(1)}%</span>`;
        })
        .join("") + (rows.length > 5 ? `<span class="vc-hold-more mono">+${rows.length - 5}</span>` : "")
    : `<span class="vc-hold-chip vc-hold-def mono"><strong>T-Bills / Cash</strong> 100%</span>`;

  const metaParts = [];
  if (defPct >= 1) metaParts.push(`Cash/Def ${defPct.toFixed(0)}%`);
  if (sigDate) metaParts.push(`Target ${sigDate}`);
  if (nextReb) metaParts.push(`Next ~${nextReb}`);

  return `
    <div class="vc-holdings-box">
      <div class="vc-holdings-head">
        <span class="vc-holdings-lbl">Current Target Allocation</span>
        <span class="vc-holdings-meta mono">${escapeHtml(metaParts.join(" · ") || "Synced with engine")}</span>
      </div>
      <div class="vc-holdings-chips">${chipsHtml}</div>
    </div>`;
}

function renderBaselineStrip(snap, filteredCount) {
  const el = document.getElementById("baseline-strip");
  if (!el) return;
  const spy = snap.bmSpy;
  const voo = snap.benchmarks.voo_tr;
  const qqq = snap.bmQqq;
  const nTotal = Object.keys(snap.strategies).length;
  const vooHtml = voo?.coversStart
    ? `<span class="bm-pill"><span class="bm-dot" style="background:${PALETTE.voo_tr}"></span><strong>VOO</strong> <span class="mono">${fmtPct(voo.cagr, 1)} · ${fmtNum(voo.sh)} Sh · ${fmtPct(voo.dd, 1)} DD</span></span>`
    : `<span class="bm-pill bm-pill-muted"><strong>VOO</strong> N/A pre-2010-09</span>`;

  el.innerHTML = `
    <div class="baseline-items">
      <span class="bm-pill"><span class="bm-dot" style="background:${PALETTE.sp500_tr}"></span><strong>SPY</strong> <span class="mono">${fmtPct(spy.cagr, 1)} · ${fmtNum(spy.sh)} Sh · ${fmtPct(spy.dd, 1)} DD</span></span>
      ${vooHtml}
      <span class="bm-pill"><span class="bm-dot" style="background:${PALETTE.nasdaq_tr}"></span><strong>QQQ</strong> <span class="mono">${fmtPct(qqq.cagr, 1)} · ${fmtNum(qqq.sh)} Sh · ${fmtPct(qqq.dd, 1)} DD</span></span>
    </div>
    <div class="baseline-right">
      <span class="badge ${filteredCount === 0 ? "badge-warn" : "badge-pass"}">Showing ${filteredCount} / ${nTotal}</span>
      ${STATE.cohort !== "all" ? `<button type="button" class="btn-link-pill" id="btn-show-all-inline">Show all ${nTotal}</button>` : ""}
    </div>`;
}

function renderEmptyFallback(snap, filteredCount, callbacks) {
  const el = document.getElementById("empty-fallback-banner");
  if (!el) return;
  if (filteredCount > 0) {
    el.style.display = "none";
    el.innerHTML = "";
    return;
  }
  const nTotal = Object.keys(snap.strategies).length;
  const famCount = (STORE.core?.canonical_families || []).length || 9;
  el.style.display = "flex";
  el.innerHTML = `
    <div class="empty-fb-text">
      <strong>0 / ${nTotal} individual strategies</strong> meet every active filter simultaneously in <code>${escapeHtml(snap.startDate)} → ${escapeHtml(snap.endDate)}</code>.
      On post-2010 matched windows, no single strategy beats both VOO and QQQ on CAGR, Sharpe, and MaxDD at once — but a 50/50 Core + Growth blend can.
    </div>
    <div class="empty-fb-actions">
      <button type="button" class="btn btn-sm" id="btn-fb-leaders">Show Family Leaders (${famCount})</button>
      <button type="button" class="btn btn-primary btn-sm" id="btn-fb-blend">Preview 50/50 Core + Growth Blend</button>
    </div>`;
  document.getElementById("btn-fb-leaders")?.addEventListener("click", callbacks.onResetFilters);
  document.getElementById("btn-fb-blend")?.addEventListener("click", callbacks.onPreviewBestBlend);
}

function renderVerdictCards(snap, callbacks) {
  const grid = document.getElementById("verdict-cards");
  if (!grid) return;
  const picks = selectTop3Verdicts(snap, STATE.includeLate);
  const spLbl = snap.spPrimaryKey === "voo_tr" ? "VOO" : "SPY";

  grid.innerHTML = picks
    .map(({ role, tag, item }) => {
      const s = item.stats;
      const isPinned = STATE.pinned.includes(item.sid);
      const levTag = item.meta.is_leveraged ? `<span class="tag-pill tag-warn">2×/3× ETF</span>` : "";
      const effStart = item.meta.effective_start_date || item.meta.data_complete_date || item.meta.first_active_date || "";
      const bnLbl = bottleneckHumanLabel(item.bottleneckInput);
      const bn = bnLbl ? ` · ${bnLbl}` : "";
      const partialTag = item.isMatchedSlice
        ? `<span class="tag-pill tag-warn" title="Matched vs ${spLbl}/QQQ from ${effStart} (bottleneck: ${item.bottleneckInput})">Since ${effStart.slice(0, 7)}${escapeHtml(bn)}</span>`
        : "";
      const dsrTone = item.dsrPct >= 90 ? "tag-pos" : item.dsrPct < 50 ? "tag-warn" : "";
      const r3Txt = item.r3?.n_windows
        ? `${fmtPct(item.r3.spy_3w_pct, 0)} 3Y vs SPY`
        : `${item.macroWinsSpy}/${item.macroActive} Macro SPY`;
      const holdingsPreview = buildVerdictHoldingsPreviewHtml(item.sid);

      return `<article class="verdict-card">
        <div class="vc-top">
          <div>
            <div class="vc-role">
              <span>${escapeHtml(role)}</span>
              <span class="vc-tag-sep" aria-hidden="true">·</span>
              <span class="vc-tag">${escapeHtml(tag)}</span>
            </div>
            <h3 class="vc-name">${escapeHtml(SHORT[item.sid] || item.sid)}</h3>
          </div>
          <div class="score-ring" title="Decision Score (0–100)">
            <span class="mono">${Math.round(item.decisionScore)}</span>
            <small>SCORE</small>
          </div>
        </div>
        <div class="vc-badges">
          <span class="tag-pill">${escapeHtml(item.meta.family_short || "Strategy")}</span>
          ${levTag}${partialTag}
          <span class="tag-pill ${dsrTone}">DSR ${fmtPct(item.dsrPct, 0)} ${helpIcon("dsr")}</span>
        </div>
        <div class="vc-metrics vc-metrics-4">
          <div class="vc-m">
            <span class="vc-ml">CAGR</span>
            <strong class="mono ${pctClass(s.cagr)}">${fmtPct(s.cagr, 1)}</strong>
            <small class="mono">${fmtPct(item.dCagrSp, 1, true)} ${spLbl}</small>
          </div>
          <div class="vc-m">
            <span class="vc-ml">Sharpe</span>
            <strong class="mono">${fmtNum(s.sh, 2)}</strong>
            <small class="mono">${fmtNum(item.dShSp, 2, true)} ${spLbl}</small>
          </div>
          <div class="vc-m">
            <span class="vc-ml">Max DD</span>
            <strong class="mono txt-neg">${fmtPct(s.dd, 1)}</strong>
            <small class="mono ${item.dDdSp >= 0 ? "txt-pos" : "txt-neg"}">${fmtPct(item.dDdSp, 1, true)} ${spLbl}</small>
          </div>
          <div class="vc-m">
            <span class="vc-ml">Calmar</span>
            <strong class="mono">${fmtNum(s.calmar, 2)}</strong>
            <small class="mono">${fmtPct(item.dCagrQqq, 1, true)} QQQ</small>
          </div>
        </div>
        ${holdingsPreview}
        <div class="vc-footer">
          <span class="vc-reg-summary mono" title="Macro cycles beating SPY / QQQ on CAGR, Sharpe & Max DD simultaneously">${item.macroWinsSpy}/${item.macroActive} SPY · ${item.macroWinsQqq}/${item.macroActive} QQQ · ${r3Txt}</span>
          <div class="vc-actions">
            <button type="button" class="btn-chip ${isPinned ? "active" : ""}" data-pin="${escapeHtml(item.sid)}">${isPinned ? "Pinned ✓" : "Pin"}</button>
            <button type="button" class="btn-chip" data-trade="${escapeHtml(item.sid)}">Blotter →</button>
            <button type="button" class="btn-inspect" data-inspect="${escapeHtml(item.sid)}">Deep Dive →</button>
          </div>
        </div>
      </article>`;
    })
    .join("");

  grid.querySelectorAll("[data-pin]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onTogglePin(btn.dataset.pin));
  });
  grid.querySelectorAll("[data-inspect]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onInspect(btn.dataset.inspect));
  });
  grid.querySelectorAll("[data-trade]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onOpenInBlotter(btn.dataset.trade));
  });
}

function renderPinBar(snap, blendObj, callbacks) {
  const el = document.getElementById("pin-compare-bar");
  if (!el) return;
  if (!STATE.pinned.length) {
    el.innerHTML = `
      <span class="pin-hint">Pin 2–4 strategies above to compare side-by-side or build an Equal-Weight Blend.</span>
      <button type="button" class="btn-chip" id="btn-try-blend">Try 50/50 Core + Growth Blend</button>`;
    document.getElementById("btn-try-blend")?.addEventListener("click", callbacks.onPreviewBestBlend);
    return;
  }

  const wtEach = Math.round(100 / STATE.pinned.length);
  const pills = STATE.pinned
    .map(
      (sid) => `<span class="pin-pill">
        <span class="bm-dot" style="background:${PALETTE[sid] || "#0F3D5E"}"></span>
        ${escapeHtml(SHORT[sid] || sid)}
        <button type="button" class="pin-x" data-unpin="${escapeHtml(sid)}" aria-label="Unpin ${escapeHtml(sid)}">×</button>
      </span>`
    )
    .join("");

  let blendHtml = "";
  if (STATE.pinned.length >= 2) {
    let summary = "";
    if (STATE.showBlend && blendObj?.stats?.valid) {
      const bs = blendObj.stats;
      const spLbl = snap.spPrimaryKey === "voo_tr" ? "VOO" : "SPY";
      const wSp = tripleWin(bs, snap.bmSp).isTriple;
      const wQ = tripleWin(bs, snap.bmQqq).isTriple;
      const badge = wSp && wQ
        ? `<span class="badge badge-pass">Beats ${spLbl} &amp; QQQ (All 3!)</span>`
        : wSp
        ? `<span class="badge badge-pass">Beats ${spLbl} (All 3)</span>`
        : "";
      summary = `<span class="blend-readout mono">${wtEach}% each: <strong>${fmtPct(bs.cagr, 2)}</strong> CAGR · <strong>${fmtNum(bs.sh, 2)}</strong> Sh · <strong class="txt-neg">${fmtPct(bs.dd, 1)}</strong> DD</span> ${badge}`;
    }
    blendHtml = `
      <button type="button" class="btn-chip ${STATE.showBlend ? "active" : ""}" id="btn-toggle-blend">
        ${STATE.showBlend ? "Equal-Weight Blend: ON" : "+ Preview Equal-Weight Blend"}
      </button>
      ${summary}`;
  }

  el.innerHTML = `
    <div class="pin-pills-wrap">
      <span class="pin-label">Pinned (${STATE.pinned.length}/4):</span>
      ${pills}
      <button type="button" class="btn-link-pill" id="btn-clear-pins">Clear</button>
    </div>
    <div class="pin-blend-wrap">${blendHtml}</div>`;

  el.querySelectorAll("[data-unpin]").forEach((b) =>
    b.addEventListener("click", () => callbacks.onTogglePin(b.dataset.unpin))
  );
  document.getElementById("btn-clear-pins")?.addEventListener("click", callbacks.onClearPins);
  document.getElementById("btn-toggle-blend")?.addEventListener("click", callbacks.onToggleBlend);
}

function renderFocusedChart(snap, filteredRows, blendObj) {
  const isPhone = getViewportTier() === "phone";
  const isDd = STATE.eqMode === "drawdown";
  const traces = [];

  // Choose <=5 strategy lines: pinned first, else Top-3 Verdict picks (or filtered top 4)
  let plotSids = [];
  if (STATE.pinned.length) {
    plotSids = [...STATE.pinned];
  } else {
    const picks = selectTop3Verdicts(snap, STATE.includeLate).map((p) => p.item.sid);
    if (filteredRows.length && filteredRows.length <= 4) {
      plotSids = filteredRows.map((r) => r.sid);
    } else {
      plotSids = picks.length ? picks : filteredRows.slice(0, 3).map((r) => r.sid);
    }
  }

  // Determine common start date so every plotted curve (including late-starting ETFs/XBRL like Hybrid 3x)
  // trims benchmarks cleanly and rebases dynamically to $100 at the earliest common available date.
  const rfArr = STORE.core?.series_meta?.rf_daily || null;
  const activeSids = plotSids.filter((sid) => snap.strategies[sid]?.stats?.valid);
  const commonStartIdx =
    activeSids.length && !STATE.showBlend
      ? Math.max(
          snap.startIdx,
          ...activeSids.map((sid) => snap.strategies[sid]?.matchStartIdx ?? snap.startIdx)
        )
      : snap.startIdx;
  const needsTrim = commonStartIdx > snap.startIdx;
  const xDates = needsTrim ? snap.dates.slice(commonStartIdx - snap.startIdx) : snap.dates;
  const oosStart = STORE.core.config?.oos_start || "2021-01-04";
  const chartStartDate = xDates[0] || snap.startDate;

  // Optional Equal-Weight Blend curve (bold primary highlight)
  if (STATE.showBlend && blendObj?.stats?.valid) {
    traces.push({
      x: xDates,
      y: isDd ? blendObj.stats.drawdown : blendObj.stats.rebased,
      name: `${blendObj.label} (${fmtPct(blendObj.stats.cagr, 1)})`,
      mode: "lines",
      line: { color: PALETTE.__blend__, width: 3.1 },
    });
  }

  activeSids.forEach((sid, idx) => {
    const row = snap.strategies[sid];
    const eqArr = STORE.core?.strategies?.[sid]?.series?.equity_100;
    const st = needsTrim && eqArr ? computeSliceStats(eqArr, rfArr, commonStartIdx, null, true) : row.stats;
    if (!st?.valid) return;
    traces.push({
      x: xDates,
      y: isDd ? st.drawdown : st.rebased,
      name: `${SHORT[sid] || sid} (${fmtPct(st.cagr, 1)})`,
      mode: "lines",
      line: {
        color: PALETTE[sid] || "#0F3D5E",
        width: idx === 0 && !STATE.showBlend ? 2.6 : 1.9,
      },
    });
  });

  // Always show matched S&P benchmark (VOO when covered, else SPY) + QQQ (keeps total <=7 lines!)
  const benchKeys = STATE.benchOverlay === "all"
    ? ["sp500_tr", "voo_tr", "nasdaq_tr", "sp500_eq"]
    : snap.benchmarks.voo_tr?.coversStart
    ? ["voo_tr", "nasdaq_tr"]
    : ["sp500_tr", "nasdaq_tr"];

  for (const bk of benchKeys) {
    const b = snap.benchmarks[bk];
    if (!b?.valid || !b.coversStart) continue;
    const bEq = STORE.core?.benchmarks?.[bk]?.series?.equity_100;
    const bSt = needsTrim && bEq ? computeSliceStats(bEq, rfArr, commonStartIdx, null, true) : b;
    if (!bSt?.valid) continue;
    traces.push({
      x: xDates,
      y: isDd ? bSt.drawdown : bSt.rebased,
      name: `${SHORT[bk]} (${fmtPct(bSt.cagr, 1)})`,
      mode: "lines",
      line: { color: PALETTE[bk], width: 2.0, dash: bk === "nasdaq_tr" ? "dot" : "dash" },
    });
  }

  const chartSubEl = document.querySelector("#chart-focused")?.closest(".card")?.querySelector(".card-subtitle");
  if (chartSubEl) {
    if (!chartSubEl.dataset.defaultSubtitle) {
      chartSubEl.dataset.defaultSubtitle = chartSubEl.textContent;
    }
    chartSubEl.textContent = needsTrim
      ? isDd
        ? `Underwater drawdown from common start ${chartStartDate} (plotted strategies overlap)`
        : `Trimmed & dynamically rebased to $100 at ${chartStartDate} (common start for plotted strategies)`
      : chartSubEl.dataset.defaultSubtitle;
  }

  const shapes = [];
  const annotations = [];
  if (snap.startDate <= oosStart) {
    shapes.push({
      type: "rect",
      xref: "x",
      yref: "paper",
      x0: oosStart,
      x1: snap.endDate,
      y0: 0,
      y1: 1,
      fillcolor: "rgba(15, 61, 94, 0.05)",
      line: { width: 0 },
    });
    annotations.push({
      x: oosStart,
      y: 0.98,
      xref: "x",
      yref: "paper",
      text: "OOS 2021+",
      showarrow: false,
      xanchor: "left",
      yanchor: "top",
      font: { size: 10, color: "#0F3D5E" },
    });
  }

  const yTitle = isDd
    ? "Drawdown (%)"
    : STATE.eqScale === "log"
    ? "Growth of $100 (Log)"
    : "Growth of $100";

  const scaleToggle = document.getElementById("scale-toggle");
  if (scaleToggle) scaleToggle.style.display = isDd ? "none" : "inline-flex";

  const yAxisCfg = isDd
    ? { type: "linear", title: { text: yTitle, standoff: 10 }, ticksuffix: "%" }
    : STATE.eqScale === "log"
    ? { title: { text: yTitle, standoff: 10 }, ...buildLogDollarTicks(traces) }
    : { type: "linear", title: { text: yTitle, standoff: 10 }, tickprefix: "$" };

  plotChart(
    "chart-focused",
    traces,
    {
      yaxis: yAxisCfg,
      margin: { t: 24, r: isPhone ? 10 : 18, b: isPhone ? 40 : 64, l: isPhone ? 58 : 70 },
      shapes,
      annotations,
    },
    {
      touchLine: {
        valueFmt: isDd ? "pct" : "usd",
        xType: "date",
      },
    }
  );
}

function renderScorecardTable(snap, filteredRows, callbacks) {
  const wrap = document.getElementById("scorecard-table");
  if (!wrap) return;
  const isPhone = getViewportTier() === "phone";
  const spLbl = snap.spPrimaryKey === "voo_tr" ? "VOO" : "SPY";
  const families = STORE.core.canonical_families || [];

  const sorted = [...filteredRows].sort((a, b) => {
    const dir = STATE.sortDir === "asc" ? 1 : -1;
    const getVal = (r) => {
      switch (STATE.sortCol) {
        case "cagr": return r.stats.cagr ?? -999;
        case "sh": return r.stats.sh ?? -999;
        case "dd": return r.stats.dd ?? -999;
        case "calmar": return r.stats.calmar ?? -999;
        case "regimes": return r.activeRegWinPct ?? -1;
        case "dsr": return r.dsrPct ?? -1;
        case "active": return r.meta.first_active_date || "";
        case "name": return SHORT[r.sid] || r.sid;
        default: return r.decisionScore ?? -1;
      }
    };
    const av = getVal(a), bv = getVal(b);
    if (typeof av === "string") return dir * av.localeCompare(bv);
    return dir * (av - bv);
  });

  // Mobile Card Layout: clean scannable performance cards with >=44px touch targets
  if (isPhone) {
    const sortBar = `
      <div class="sc-mob-sort-bar">
        <span class="ctrl-label">Sort:</span>
        ${[
          ["decisionScore", "Score"],
          ["cagr", "CAGR"],
          ["sh", "Sharpe"],
          ["dd", "Max DD"],
          ["calmar", "Calmar"],
        ]
          .map(
            ([col, lbl]) =>
              `<button type="button" class="btn-chip sc-mob-sort-btn ${STATE.sortCol === col ? "active" : ""}" data-sort="${col}">${lbl}${STATE.sortCol === col ? (STATE.sortDir === "asc" ? " ▲" : " ▼") : ""}</button>`
          )
          .join("")}
      </div>`;

    const renderMobCard = (r, opts = {}) => {
      const { isChild = false, famId = null, siblingCount = 0 } = opts;
      const isPinned = STATE.pinned.includes(r.sid);
      const isExpanded = Boolean(STATE.expandedFamilies[famId]);
      const s = r.stats;
      const scoreCls = r.decisionScore >= 65 ? "score-hi" : r.decisionScore >= 45 ? "score-mid" : "score-lo";
      const levTag = r.meta.is_leveraged ? `<span class="mini-tag mini-warn">2×/3×</span>` : "";
      const effDate = r.meta.effective_start_date || r.meta.data_complete_date || r.meta.first_active_date || "";
      const bnLbl = bottleneckHumanLabel(r.bottleneckInput);
      const corrBadge = isChild
        ? `<span class="corr-pill mono">r=${fmtNum(r.meta.corr_to_leader, 2)}</span>`
        : "";
      const expandBtn =
        famId && siblingCount > 0 && STATE.cohort === "family_leaders" && !STATE.searchQuery
          ? `<button type="button" class="fam-expand-btn fam-expand-mob" data-fam-toggle="${escapeHtml(famId)}">${isExpanded ? "▾ Hide" : "▸"} +${siblingCount} variants</button>`
          : "";

      return `<article class="sc-mob-card ${isChild ? "sc-mob-card-child" : ""}">
        <div class="sc-mob-card-top">
          <div class="sc-mob-title-wrap">
            <button type="button" class="link-btn sc-mob-card-title" data-inspect="${escapeHtml(r.sid)}">${escapeHtml(SHORT[r.sid] || r.sid)}</button>
            <div class="sc-mob-subline">
              <span>${escapeHtml(r.meta.family_short || "")}</span>
              <span title="All mandatory tickers/panels live since ${escapeHtml(effDate)}">· Since ${escapeHtml(effDate.slice(0, 7))}${bnLbl ? ` (${escapeHtml(bnLbl)})` : ""}</span>
              ${levTag}${corrBadge}
            </div>
          </div>
          <span class="score-pill ${scoreCls} mono">${Math.round(r.decisionScore)}</span>
        </div>
        <div class="sc-mob-kpis mono">
          <div><span class="sc-mob-kl">CAGR</span><strong class="${pctClass(s.cagr)}">${fmtPct(s.cagr, 1)}</strong></div>
          <div><span class="sc-mob-kl">Sharpe</span><strong>${fmtNum(s.sh, 2)}</strong></div>
          <div><span class="sc-mob-kl">Max DD</span><strong class="txt-neg">${fmtPct(s.dd, 1)}</strong></div>
          <div><span class="sc-mob-kl">Calmar</span><strong>${fmtNum(s.calmar, 2)}</strong></div>
        </div>
        <div class="sc-mob-meta mono">
          <span>Δ ${spLbl}: ${fmtPct(r.dCagrSp, 1, true)}</span>
          <span>Regimes: ${r.macroWinsSpy}/${r.macroActive} SPY · ${r.macroWinsQqq}/${r.macroActive} QQQ</span>
          <span>DSR: ${fmtPct(r.dsrPct, 0)}</span>
        </div>
        <div class="sc-mob-actions">
          <button type="button" class="btn-chip ${isPinned ? "active" : ""}" data-pin="${escapeHtml(r.sid)}">${isPinned ? "Pinned ✓" : "Pin"}</button>
          <button type="button" class="btn-chip" data-trade="${escapeHtml(r.sid)}">Blotter →</button>
          <button type="button" class="btn-inspect" data-inspect="${escapeHtml(r.sid)}">Deep Dive →</button>
          ${expandBtn}
        </div>
      </article>`;
    };

    const cards = [];
    for (const r of sorted) {
      const fam = families.find((f) => f.id === r.meta.family_id);
      const siblings = fam
        ? fam.members
            .filter((sid) => sid !== r.sid && snap.strategies[sid]?.stats?.valid)
            .map((sid) => snap.strategies[sid])
            .sort((a, b) => b.decisionScore - a.decisionScore)
        : [];
      cards.push(renderMobCard(r, { famId: r.meta.family_id, siblingCount: siblings.length }));
      if (STATE.cohort === "family_leaders" && !STATE.searchQuery && STATE.expandedFamilies[r.meta.family_id]) {
        for (const sib of siblings) cards.push(renderMobCard(sib, { isChild: true }));
      }
    }

    const bmCards = [
      ["sp500_tr", "S&P 500 TR (SPY)"],
      ...(snap.benchmarks.voo_tr?.coversStart ? [["voo_tr", "Vanguard S&P 500 (VOO)"]] : []),
      ["nasdaq_tr", "Nasdaq-100 TR (QQQ)"],
    ]
      .map(([bk, lbl]) => {
        const b = snap.benchmarks[bk];
        if (!b?.valid) return "";
        return `<div class="sc-mob-bm-row mono"><strong>${lbl}</strong><span>${fmtPct(b.cagr, 1)} CAGR · ${fmtNum(b.sh, 2)} Sh · <span class="txt-neg">${fmtPct(b.dd, 1)}</span> DD</span></div>`;
      })
      .join("");

    wrap.innerHTML = `${sortBar}<div class="sc-mob-list">${cards.join("")}</div><div class="sc-mob-bm-box">${bmCards}</div>`;

    wrap.querySelectorAll("[data-sort]").forEach((el) =>
      el.addEventListener("click", () => {
        const col = el.dataset.sort;
        if (STATE.sortCol === col) STATE.sortDir = STATE.sortDir === "desc" ? "asc" : "desc";
        else {
          STATE.sortCol = col;
          STATE.sortDir = "desc";
        }
        renderScorecardTable(snap, filteredRows, callbacks);
      })
    );
    wrap.querySelectorAll("[data-pin]").forEach((btn) =>
      btn.addEventListener("click", () => callbacks.onTogglePin(btn.dataset.pin))
    );
    wrap.querySelectorAll("[data-inspect]").forEach((btn) =>
      btn.addEventListener("click", () => callbacks.onInspect(btn.dataset.inspect))
    );
    wrap.querySelectorAll("[data-trade]").forEach((btn) =>
      btn.addEventListener("click", () => callbacks.onOpenInBlotter(btn.dataset.trade))
    );
    wrap.querySelectorAll("[data-fam-toggle]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const fid = btn.dataset.famToggle;
        STATE.expandedFamilies[fid] = !STATE.expandedFamilies[fid];
        renderScorecardTable(snap, filteredRows, callbacks);
      })
    );
    return;
  }

  const th = (col, label, helpKey = null, cls = "num") => {
    const arrow = STATE.sortCol === col ? (STATE.sortDir === "asc" ? " ▲" : " ▼") : "";
    return `<th class="${cls} sortable" data-sort="${col}">${label}${arrow} ${helpKey ? helpIcon(helpKey) : ""}</th>`;
  };

  const renderDataRow = (r, opts = {}) => {
    const { isChild = false, famId = null, siblingCount = 0 } = opts;
    const isPinned = STATE.pinned.includes(r.sid);
    const isExpanded = Boolean(STATE.expandedFamilies[famId]);
    const s = r.stats;

    const expandBtn =
      famId && siblingCount > 0 && STATE.cohort === "family_leaders" && !STATE.searchQuery
        ? `<button type="button" class="fam-expand-btn" data-fam-toggle="${escapeHtml(famId)}" title="Expand ${siblingCount} related family variants">${isExpanded ? "▾" : "▸"} +${siblingCount}</button>`
        : "";
    const corrBadge = isChild
      ? `<span class="corr-pill mono" title="Daily return correlation vs family leader (post-2010)">r=${fmtNum(r.meta.corr_to_leader, 2)}</span>`
      : "";
    const levTag = r.meta.is_leveraged ? `<span class="mini-tag mini-warn">2×/3×</span>` : "";
    const partialDot = r.isPartialHistory
      ? `<span class="mini-tag mini-warn" title="Partial history in window (${r.pctInactiveInWindow}% inactive)">Late</span>`
      : "";
    const scoreCls = r.decisionScore >= 65 ? "score-hi" : r.decisionScore >= 45 ? "score-mid" : "score-lo";

    return `<tr class="${isChild ? "row-child" : ""}">
      <td>
        <div class="sc-name-cell">
          <button type="button" class="pin-star ${isPinned ? "active" : ""}" data-pin="${escapeHtml(r.sid)}" title="${isPinned ? "Unpin" : "Pin to chart & blend"}">${isPinned ? "★" : "☆"}</button>
          <div>
            <div class="sc-title-line">
              <button type="button" class="link-btn" data-inspect="${escapeHtml(r.sid)}">${escapeHtml(SHORT[r.sid] || r.sid)}</button>
              ${levTag}${partialDot}${corrBadge}${expandBtn}
            </div>
            <div class="sc-fam-sub">${escapeHtml(r.meta.family_short || "")}</div>
          </div>
        </div>
      </td>
      <td class="mono sc-active-col" title="All mandatory tickers/panels live since ${escapeHtml(r.meta.effective_start_date || r.meta.first_active_date || "")}${r.bottleneckInput && r.bottleneckInput !== "floor" ? ` (bottleneck: ${escapeHtml(r.bottleneckInput)})` : ""}">
        <div>${escapeHtml((r.meta.effective_start_date || r.meta.first_active_date || "").slice(0, 7))}</div>
        ${bottleneckHumanLabel(r.bottleneckInput) ? `<div class="sc-delta">${escapeHtml(bottleneckHumanLabel(r.bottleneckInput))}</div>` : ""}
      </td>
      <td class="num"><span class="score-pill ${scoreCls} mono">${Math.round(r.decisionScore)}</span></td>
      <td class="num">
        <div class="mono ${pctClass(s.cagr)}"><strong>${fmtPct(s.cagr, 1)}</strong></div>
        <div class="sc-delta mono">${fmtPct(r.dCagrSp, 1, true)} ${spLbl} · ${fmtPct(r.dCagrQqq, 1, true)} QQQ</div>
      </td>
      <td class="num mono ${r.dShSp >= 0 ? "txt-pos" : ""}">${fmtNum(s.sh, 2)}</td>
      <td class="num">
        <div class="mono txt-neg">${fmtPct(s.dd, 1)}</div>
        <div class="sc-delta mono">Cal ${fmtNum(s.calmar, 2)}</div>
      </td>
      <td class="num mono">
        <div>${r.macroWinsSpy}/${r.macroActive} <span class="txt-muted">SPY</span> · ${r.macroWinsQqq}/${r.macroActive} <span class="txt-muted">QQQ</span></div>
        <div class="sc-delta">${r.r3?.n_windows ? `3Y: ${fmtPct(r.r3.spy_3w_pct, 0)} SPY / ${fmtPct(r.r3.qqq_3w_pct, 0)} QQQ` : "—"}</div>
      </td>
      <td class="num mono ${r.dsrPct >= 90 ? "txt-pos" : r.dsrPct < 50 ? "txt-warn" : "txt-muted"}">${fmtPct(r.dsrPct, 0)}</td>
    </tr>`;
  };

  const rowsHtml = [];
  for (const r of sorted) {
    const fam = families.find((f) => f.id === r.meta.family_id);
    const siblings = fam
      ? fam.members
          .filter((sid) => sid !== r.sid && snap.strategies[sid]?.stats?.valid)
          .map((sid) => snap.strategies[sid])
          .sort((a, b) => b.decisionScore - a.decisionScore)
      : [];
    rowsHtml.push(renderDataRow(r, { famId: r.meta.family_id, siblingCount: siblings.length }));
    if (STATE.cohort === "family_leaders" && !STATE.searchQuery && STATE.expandedFamilies[r.meta.family_id]) {
      for (const sib of siblings) {
        rowsHtml.push(renderDataRow(sib, { isChild: true }));
      }
    }
  }

  // Append matched benchmark reference rows
  const bmRows = [
    ["sp500_tr", "S&P 500 TR (SPY)"],
    ...(snap.benchmarks.voo_tr?.coversStart ? [["voo_tr", "Vanguard S&P 500 (VOO)"]] : []),
    ["nasdaq_tr", "Nasdaq-100 TR (QQQ)"],
  ]
    .map(([bk, lbl]) => {
      const b = snap.benchmarks[bk];
      if (!b?.valid) return "";
      return `<tr class="row-bench-ref">
        <td><strong>${lbl}</strong></td>
        <td class="mono txt-muted">${bk === "voo_tr" ? "2010-09" : "2000-01"}</td>
        <td class="num txt-muted">—</td>
        <td class="num mono"><strong>${fmtPct(b.cagr, 1)}</strong></td>
        <td class="num mono">${fmtNum(b.sh, 2)}</td>
        <td class="num">
          <div class="mono txt-neg">${fmtPct(b.dd, 1)}</div>
          <div class="sc-delta mono">Cal ${fmtNum(b.calmar, 2)}</div>
        </td>
        <td class="num txt-muted">Benchmark</td>
        <td class="num txt-muted">—</td>
      </tr>`;
    })
    .join("");

  const thead = `<tr>
    ${th("name", "Strategy (Family)", null, "")}
    ${th("active", "Effective Start", "inception", "")}
    ${th("decisionScore", "Score", "score")}
    ${th("cagr", `CAGR (Δ ${spLbl}/QQQ)`, "cagr")}
    ${th("sh", "Sharpe", "sharpe")}
    ${th("dd", "Max DD / Cal", "maxdd")}
    ${th("regimes", "Active Regimes", "rolling3y")}
    ${th("dsr", "DSR%", "dsr")}
  </tr>`;

  wrap.innerHTML = `<table class="sc-table"><thead>${thead}</thead><tbody>${rowsHtml.join("")}${bmRows}</tbody></table>`;

  wrap.querySelectorAll("th.sortable").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.closest(".help-btn")) return;
      const col = el.dataset.sort;
      if (STATE.sortCol === col) STATE.sortDir = STATE.sortDir === "desc" ? "asc" : "desc";
      else {
        STATE.sortCol = col;
        STATE.sortDir = col === "name" || col === "active" ? "asc" : "desc";
      }
      renderScorecardTable(snap, filteredRows, callbacks);
    });
  });
  wrap.querySelectorAll("[data-pin]").forEach((btn) =>
    btn.addEventListener("click", () => callbacks.onTogglePin(btn.dataset.pin))
  );
  wrap.querySelectorAll("[data-inspect]").forEach((btn) =>
    btn.addEventListener("click", () => callbacks.onInspect(btn.dataset.inspect))
  );
  wrap.querySelectorAll("[data-fam-toggle]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const fid = btn.dataset.famToggle;
      STATE.expandedFamilies[fid] = !STATE.expandedFamilies[fid];
      renderScorecardTable(snap, filteredRows, callbacks);
    })
  );
}

export function renderDecisionHub(callbacks) {
  const snap = getActiveSnapshot();

  // Compute true strategy counts dynamically from metadata (zero stale hardcoded "32"!)
  const allStrats = Object.values(snap.strategies).filter((s) => s.stats?.valid);
  const totalCount = allStrats.length;
  const fullHistCount = allStrats.filter(
    (s) => s.meta.is_full_history && (s.meta.data_complete_date || "2000-01-03") <= "2000-06-01"
  ).length;
  const partialInWindowCount = allStrats.filter((s) => s.isPartialHistory).length;
  const famCount = (STORE.core?.canonical_families || []).length || 9;
  const spLbl = snap.spPrimaryKey === "voo_tr" ? "VOO" : "SPY";

  const p2010Btn = document.getElementById("preset-2010-btn");
  if (p2010Btn) p2010Btn.textContent = `2010-09+ (All ${totalCount} + VOO)`;
  const leadersBtn = document.getElementById("cohort-leaders-btn");
  if (leadersBtn) leadersBtn.textContent = `Family Leaders (${famCount})`;
  const fhBtn = document.getElementById("cohort-full-history-btn");
  if (fhBtn) fhBtn.textContent = `Full-History (${fullHistCount})`;
  const allBtn = document.getElementById("cohort-all-btn");
  if (allBtn) allBtn.textContent = `All ${totalCount}`;
  const scSub = document.getElementById("scorecard-subtitle");
  if (scSub) {
    scSub.innerHTML = `Grouped by ${famCount} canonical families — click <code>▸ +N</code> to expand correlated variants, or any strategy name for Deep Dive`;
  }
  const p2000Btn = document.getElementById("preset-2000-btn");
  if (p2000Btn) p2000Btn.textContent = `2000+ (Full History ${fullHistCount})`;
  const lateLbl = document.getElementById("late-optin-label");
  if (lateLbl) lateLbl.textContent = `Include ${partialInWindowCount} Post-2000 Starters`;

  // Dynamically match S&P benchmark ticker (VOO vs SPY) on qualification chips
  const chipLabels = {
    beatSpyCagr: `CAGR > ${spLbl}`,
    beatSpySh: `Sharpe > ${spLbl}`,
    beatSpyDd: `Max DD < ${spLbl}`,
  };
  for (const [k, txt] of Object.entries(chipLabels)) {
    const el = document.querySelector(`#qual-chips .filter-chip[data-chip="${k}"]`);
    if (el) el.textContent = txt;
  }

  // Sync collapsible Refine panel state (desktop + mobile)
  const ctrlBody = document.getElementById("control-bar-body");
  const refineBtn = document.getElementById("refine-filter-toggle");
  const refineLbl = document.getElementById("refine-toggle-label");
  const refineCaret = document.getElementById("mob-filter-caret");
  if (ctrlBody) ctrlBody.classList.toggle("is-open", Boolean(STATE.filtersExpanded));
  if (refineBtn) refineBtn.setAttribute("aria-expanded", STATE.filtersExpanded ? "true" : "false");
  if (refineLbl) refineLbl.textContent = STATE.filtersExpanded ? "Hide" : "Customize";
  if (refineCaret) refineCaret.textContent = STATE.filtersExpanded ? "▴" : "▾";

  // Sync window display pill & slider
  const disp = document.getElementById("start-year-display");
  if (disp) {
    disp.textContent = STATE.startDateOverride
      ? `${STATE.startDateOverride.slice(0, 7)} → ${STATE.endYear}`
      : `${STATE.startYear} → ${STATE.endYear}`;
  }
  const slider = document.getElementById("start-year-slider");
  if (slider) slider.value = String(STATE.startYear);

  // Sync preset buttons
  document.querySelectorAll("#year-presets .preset-btn").forEach((b) => {
    const pDate = b.dataset.date || null;
    const pYr = b.dataset.year ? Number(b.dataset.year) : null;
    const active = pDate
      ? STATE.startDateOverride === pDate
      : !STATE.startDateOverride && STATE.startYear === pYr;
    b.classList.toggle("active", active);
  });

  // Sync late-starter opt-in visibility
  const lateWrap = document.getElementById("late-optin-wrap");
  if (lateWrap) {
    lateWrap.style.display = partialInWindowCount > 0 ? "inline-flex" : "none";
  }
  const lateCb = document.getElementById("include-late-toggle");
  if (lateCb) lateCb.checked = STATE.includeLate;

  // Sync cohort pills
  document.querySelectorAll("#cohort-toggle .seg-btn").forEach((b) => {
    b.classList.toggle("active", !STATE.searchQuery && b.dataset.cohort === STATE.cohort);
  });

  // Sync search input & clear button
  const searchInput = document.getElementById("strategy-search-input");
  if (searchInput && searchInput.value !== STATE.searchQuery) {
    searchInput.value = STATE.searchQuery;
  }
  const searchClear = document.getElementById("strategy-search-clear");
  if (searchClear) searchClear.style.display = STATE.searchQuery ? "inline-flex" : "none";

  // Sync filter chips & Triple-Win preset active state
  const activeChipCount = Object.values(STATE.chips).filter(Boolean).length;
  document.querySelectorAll("#qual-chips .filter-chip[data-chip]").forEach((b) => {
    b.classList.toggle("active", Boolean(STATE.chips[b.dataset.chip]));
  });
  const strictOn =
    STATE.chips.beatSpyCagr &&
    STATE.chips.beatQqqCagr &&
    STATE.chips.beatSpySh &&
    STATE.chips.beatQqqSh &&
    STATE.chips.beatSpyDd &&
    STATE.chips.beatQqqDd;
  const strictBtn = document.getElementById("btn-strict-preset");
  if (strictBtn) {
    strictBtn.classList.toggle("active", Boolean(strictOn));
    strictBtn.textContent = `Triple-Win (${spLbl} + QQQ)`;
  }
  const resetBtn = document.getElementById("btn-reset-chips");
  if (resetBtn) {
    const showReset = activeChipCount > 0 || Boolean(STATE.searchQuery);
    resetBtn.style.display = showReset ? "inline-flex" : "none";
    resetBtn.textContent = activeChipCount > 0 ? `Reset (${activeChipCount})` : "Reset";
  }

  // Sync unified Refine summary pill
  const mobBadge = document.getElementById("mob-filter-summary");
  if (mobBadge) {
    const cohortLbl = STATE.searchQuery
      ? `"${STATE.searchQuery.slice(0, 14)}"`
      : STATE.cohort === "family_leaders"
      ? `${famCount} Families`
      : STATE.cohort === "full_history"
      ? `Full (${fullHistCount})`
      : STATE.cohort === "qualified"
      ? `${activeChipCount} Filters`
      : `All ${totalCount}`;
    mobBadge.textContent = `${STATE.startDateOverride ? STATE.startDateOverride.slice(0, 7) : STATE.startYear}+ · ${cohortLbl}`;
  }

  const filteredRows = getFilteredStrategies(snap, STORE.core, {
    cohort: STATE.cohort,
    chips: STATE.chips,
    includeLate: STATE.includeLate,
    searchQuery: STATE.searchQuery,
  });

  const blendObj =
    STATE.showBlend && STATE.pinned.length >= 2
      ? computeEqualWeightBlend(STORE.core, STATE.pinned, snap.startIdx)
      : null;

  renderBaselineStrip(snap, filteredRows.length);
  document.getElementById("btn-show-all-inline")?.addEventListener("click", callbacks.onShowAll);
  renderEmptyFallback(snap, filteredRows.length, callbacks);
  renderVerdictCards(snap, callbacks);
  renderScorecardTable(snap, filteredRows, callbacks);
  renderPinBar(snap, blendObj, callbacks);
  renderFocusedChart(snap, filteredRows, blendObj);
  renderRegimeMatrix(snap, filteredRows, blendObj, callbacks.onInspect);
}
