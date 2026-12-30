/* QuantLab Prime — Cross-Strategy Regime Win-Rate Matrix (Macro 7, Rolling 3Y, Calendar, Quant 8) */

import { STATE, STORE } from "./state.js?v=983054f93f";
import {
  QUANT_SPECS,
  SHORT,
  escapeHtml,
  fmtNum,
  fmtPct,
  tripleWin,
} from "./metrics.js?v=983054f93f";

function renderScoreCell(st, bmSpy, bmQqq, metricMode, regimeLabel) {
  if (!st || !st.valid) {
    return `<td class="rm-cell rm-na" title="${escapeHtml(regimeLabel)}: Not in selected window">—</td>`;
  }
  if (st.is_cash) {
    const tip = `${regimeLabel} — CASH (${st.pct_cash}% risk-free cash; excluded from win-rate math)`;
    return `<td class="rm-cell rm-cash" title="${escapeHtml(tip)}"><span class="pill-cash">CASH</span></td>`;
  }
  if (st.is_pre_inception) {
    const tip = `${regimeLabel} — Pre-Inception (mandatory SEC XBRL or ETF assets not yet live; excluded from win-rate math)`;
    return `<td class="rm-cell rm-cash" title="${escapeHtml(tip)}"><span class="pill-cash">Pre-Start</span></td>`;
  }

  const wS = tripleWin(st, bmSpy);
  const wQ = tripleWin(st, bmQqq);
  const tip = [
    `${regimeLabel} (${st.days}d)`,
    `Strategy: ${fmtPct(st.cagr)} CAGR | ${fmtNum(st.sh)} Sh | ${fmtPct(st.dd)} DD`,
    bmSpy?.valid ? `SPY: ${fmtPct(bmSpy.cagr)} CAGR | ${fmtNum(bmSpy.sh)} Sh | ${fmtPct(bmSpy.dd)} DD (${wS.score3}/3)` : "",
    bmQqq?.valid ? `QQQ: ${fmtPct(bmQqq.cagr)} CAGR | ${fmtNum(bmQqq.sh)} Sh | ${fmtPct(bmQqq.dd)} DD (${wQ.score3}/3)` : "",
  ]
    .filter(Boolean)
    .join("\n");

  if (metricMode === "cagr") {
    const cls = st.cagr >= (bmSpy?.cagr ?? 0) && st.cagr >= (bmQqq?.cagr ?? 0)
      ? "rm-win3"
      : st.cagr >= (bmSpy?.cagr ?? 0)
      ? "rm-win2"
      : st.cagr < 0
      ? "rm-loss"
      : "rm-mid";
    return `<td class="rm-cell mono ${cls}" title="${escapeHtml(tip)}">${fmtPct(st.cagr, 1, true)}</td>`;
  }

  if (metricMode === "maxdd") {
    const betterBoth = Math.abs(st.dd) < Math.abs(bmSpy?.dd ?? 100) && Math.abs(st.dd) < Math.abs(bmQqq?.dd ?? 100);
    const cls = betterBoth ? "rm-win3" : Math.abs(st.dd) < Math.abs(bmSpy?.dd ?? 100) ? "rm-win2" : "rm-loss";
    return `<td class="rm-cell mono ${cls}" title="${escapeHtml(tip)}">${fmtPct(st.dd, 1)}</td>`;
  }

  let pts = 0;
  let maxPts = 3;
  if (metricMode === "triple_spy") {
    pts = wS.score3;
  } else if (metricMode === "triple_qqq") {
    pts = wQ.score3;
  } else {
    // triple_both: full triple win vs BOTH = 3 stars, triple win vs either = 2 stars, >=3/6 = 1 star
    if (wS.isTriple && wQ.isTriple) pts = 3;
    else if (wS.isTriple || wQ.isTriple) pts = 2;
    else if (wS.score3 + wQ.score3 >= 3) pts = 1;
    else pts = 0;
  }

  const stars = pts === 3 ? "★★★" : pts === 2 ? "★★" : pts === 1 ? "★" : "—";
  const cls = pts === 3 ? "rm-win3" : pts === 2 ? "rm-win2" : pts === 1 ? "rm-win1" : "rm-win0";
  return `<td class="rm-cell ${cls}" title="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}"><span class="rm-stars">${stars}</span></td>`;
}

function heatClass(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return "rm-na";
  if (pct >= 60) return "rm-win3";
  if (pct >= 40) return "rm-win2";
  if (pct >= 20) return "rm-win1";
  return "rm-win0";
}

function renderMacroOrQuantTable(snap, rows, blendRow, isQuant) {
  const metric = STATE.matrixMetric;
  const cols = isQuant
    ? QUANT_SPECS.map((q) => ({ key: q.key, label: q.short, full: q.label }))
    : snap.macroRanges
        .filter((m) => m.inWindow)
        .map((m) => ({ index: m.index, label: m.label, full: `${m.label} (${m.start} → ${m.end})`, kind: m.kind }));

  const headerCells = cols
    .map((c) => `<th class="rm-th" title="${escapeHtml(c.full)}">${escapeHtml(c.label)}</th>`)
    .join("");

  const renderRow = (label, sid, isBlend, dataObj) => {
    let active = 0;
    let wins = 0;
    const cells = cols
      .map((c) => {
        const st = isQuant ? dataObj.quant?.[c.key] : dataObj.macro?.[c.index];
        const bmS = isQuant ? snap.bmQuantSpy[c.key] : snap.bmMacroSpy[c.index];
        const bmQ = isQuant ? snap.bmQuantQqq[c.key] : snap.bmMacroQqq[c.index];
        if (st?.valid && !st.is_cash && !st.is_pre_inception) {
          active += 1;
          const ws = tripleWin(st, bmS);
          const wq = tripleWin(st, bmQ);
          const won =
            metric === "triple_spy"
              ? ws.isTriple
              : metric === "triple_qqq"
              ? wq.isTriple
              : metric === "cagr"
              ? st.cagr > (bmS?.cagr ?? 0) && st.cagr > (bmQ?.cagr ?? 0)
              : metric === "maxdd"
              ? Math.abs(st.dd) < Math.abs(bmS?.dd ?? 100) && Math.abs(st.dd) < Math.abs(bmQ?.dd ?? 100)
              : ws.isTriple && wq.isTriple;
          if (won) wins += 1;
        }
        return renderScoreCell(st, bmS, bmQ, metric, c.full);
      })
      .join("");

    const ratioCls = active > 0 && wins / active >= 0.5 ? "txt-pos" : "";
    const nameHtml = isBlend
      ? `<span class="rm-blend-tag">BLEND</span> ${escapeHtml(label)}`
      : `<button class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(label)}</button>`;
    return `<tr class="${isBlend ? "row-blend" : ""}">
      <td class="rm-sticky">${nameHtml}</td>
      ${cells}
      <td class="rm-cell mono rm-summary ${ratioCls}"><strong>${wins}/${active}</strong></td>
    </tr>`;
  };

  // Benchmark reference rows
  const renderBmRef = (bmLabel, isQqq) => {
    const cells = cols
      .map((c) => {
        const bm = isQuant
          ? isQqq
            ? snap.bmQuantQqq[c.key]
            : snap.bmQuantSpy[c.key]
          : isQqq
          ? snap.bmMacroQqq[c.index]
          : snap.bmMacroSpy[c.index];
        if (!bm?.valid) return `<td class="rm-cell rm-na">—</td>`;
        const val = metric === "maxdd" ? fmtPct(bm.dd, 1) : fmtPct(bm.cagr, 1, true);
        const tip = `${bmLabel} — ${c.full}\nCAGR: ${fmtPct(bm.cagr)} | Sharpe: ${fmtNum(bm.sh)} | MaxDD: ${fmtPct(bm.dd)}`;
        return `<td class="rm-cell mono rm-bm-ref" title="${escapeHtml(tip)}">${val}</td>`;
      })
      .join("");
    return `<tr class="row-bench-ref"><td class="rm-sticky">${escapeHtml(bmLabel)}</td>${cells}<td class="rm-cell rm-na">Ref</td></tr>`;
  };

  const body = [
    blendRow ? renderRow(blendRow.label, "__blend__", true, blendRow) : "",
    ...rows.map((r) => renderRow(SHORT[r.sid] || r.sid, r.sid, false, r)),
    renderBmRef("SPY (Ref)", false),
    renderBmRef("QQQ (Ref)", true),
  ]
    .filter(Boolean)
    .join("");

  const note = isQuant
    ? `<div class="rm-footnote">Lagged <code>t-1</code> regimes (${escapeHtml(STORE.core?.series_meta?.regime_schema?.vol_source || "vix_daily")}). Uses geometric CAGR and <strong>conditional drawdown stress</strong> across stitched days (non-contiguous). <code>CASH</code> regimes (≥80% cash) are excluded from the denominator.</div>`
    : `<div class="rm-footnote"><code>★★★</code> = Triple Win (beats CAGR, Sharpe &amp; lower MaxDD vs BOTH SPY &amp; QQQ in <em>Triple Win (BOTH)</em> mode). <code>★★</code> = Triple Win vs either SPY or QQQ. <code>CASH</code> = ≥80% cash (excluded from Active Wins). Hover or tap any cell for exact numbers.</div>`;

  return `<div class="table-wrap rm-scroll">
    <table class="rm-table">
      <thead><tr><th class="rm-sticky">Strategy</th>${headerCells}<th class="rm-th">Active Wins</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>${note}`;
}

function renderRolling3YTable(snap, rows, blendRow) {
  const renderRow = (label, sid, isBlend, r3) => {
    const n = r3?.n_windows || 0;
    if (!n) {
      return `<tr><td class="rm-sticky">${escapeHtml(label)}</td><td colspan="9" class="rm-cell rm-na">Insufficient active history (&lt;3 years in selected window)</td></tr>`;
    }
    const nameHtml = isBlend
      ? `<span class="rm-blend-tag">BLEND</span> ${escapeHtml(label)}`
      : `<button class="link-btn" data-inspect="${escapeHtml(sid)}">${escapeHtml(label)}</button>`;
    return `<tr class="${isBlend ? "row-blend" : ""}">
      <td class="rm-sticky">${nameHtml}</td>
      <td class="rm-cell mono">${n}</td>
      <td class="rm-cell mono ${heatClass(r3.spy_cagr_pct)}">${fmtPct(r3.spy_cagr_pct, 0)}</td>
      <td class="rm-cell mono ${heatClass(r3.spy_sh_pct)}">${fmtPct(r3.spy_sh_pct, 0)}</td>
      <td class="rm-cell mono ${heatClass(r3.spy_dd_pct)}">${fmtPct(r3.spy_dd_pct, 0)}</td>
      <td class="rm-cell mono ${heatClass(r3.spy_3w_pct)}"><strong>${fmtPct(r3.spy_3w_pct, 0)}</strong></td>
      <td class="rm-cell mono ${heatClass(r3.qqq_cagr_pct)}">${fmtPct(r3.qqq_cagr_pct, 0)}</td>
      <td class="rm-cell mono ${heatClass(r3.qqq_sh_pct)}">${fmtPct(r3.qqq_sh_pct, 0)}</td>
      <td class="rm-cell mono ${heatClass(r3.qqq_dd_pct)}">${fmtPct(r3.qqq_dd_pct, 0)}</td>
      <td class="rm-cell mono ${heatClass(r3.qqq_3w_pct)}"><strong>${fmtPct(r3.qqq_3w_pct, 0)}</strong></td>
    </tr>`;
  };

  const body = [
    blendRow ? renderRow(blendRow.label, "__blend__", true, blendRow.r3) : "",
    ...rows.map((r) => renderRow(SHORT[r.sid] || r.sid, r.sid, false, r.r3)),
  ]
    .filter(Boolean)
    .join("");

  return `<div class="table-wrap rm-scroll">
    <table class="rm-table">
      <thead><tr>
        <th class="rm-sticky">Strategy</th>
        <th class="rm-th">3Y Windows</th>
        <th class="rm-th">CAGR &gt; SPY</th>
        <th class="rm-th">Sharpe &gt; SPY</th>
        <th class="rm-th">DD &lt; SPY</th>
        <th class="rm-th">3W vs SPY</th>
        <th class="rm-th">CAGR &gt; QQQ</th>
        <th class="rm-th">Sharpe &gt; QQQ</th>
        <th class="rm-th">DD &lt; QQQ</th>
        <th class="rm-th">3W vs QQQ</th>
      </tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>
  <div class="rm-footnote">Non-arbitrary consistency test: share of all active rolling 3-year (756-trading-day, monthly-step) windows since ${escapeHtml(snap.startDate)} beating SPY or QQQ on each metric and all 3 simultaneously (<strong>3W</strong>).</div>`;
}

function renderCalendarTable(snap, rows) {
  const spyAnn = STORE.core.benchmarks.sp500_tr.annual_returns || {};
  const qqqAnn = STORE.core.benchmarks.nasdaq_tr.annual_returns || {};
  const buckets = STORE.core.benchmarks_regimes_v2?.calendar_buckets || { bear: [], flat: [], bull: [] };
  const startYr = parseInt(snap.startDate.slice(0, 4), 10);

  const filterYrs = (yrs) => yrs.filter((y) => parseInt(y, 10) >= startYr);
  const bBear = filterYrs(buckets.bear);
  const bFlat = filterYrs(buckets.flat);
  const bBull = filterYrs(buckets.bull);

  const body = rows
    .map((r) => {
      const sAnn = STORE.core.strategies[r.sid]?.annual_returns || {};
      const firstYr = parseInt((r.meta.first_active_date || "2000-01-01").slice(0, 4), 10);
      const calcBucket = (yrs) => {
        let act = 0, wSpy = 0, wQqq = 0, wBoth = 0;
        for (const y of yrs) {
          if (parseInt(y, 10) < firstYr) continue;
          const sv = sAnn[y];
          const bv = spyAnn[y];
          const qv = qqqAnn[y];
          if (sv === undefined || sv === null || bv === undefined || qv === undefined) continue;
          act += 1;
          if (sv > bv) wSpy += 1;
          if (sv > qv) wQqq += 1;
          if (sv > bv && sv > qv) wBoth += 1;
        }
        return { act, wSpy, wQqq, wBoth };
      };
      const rb = calcBucket(bBear);
      const rf = calcBucket(bFlat);
      const ru = calcBucket(bBull);
      const cell = (o) => {
        if (!o.act) return `<td class="rm-cell rm-cash"><span class="pill-cash">CASH</span></td>`;
        const pctB = (100 * o.wBoth) / o.act;
        const tip = `Beat SPY: ${o.wSpy}/${o.act} yrs | Beat QQQ: ${o.wQqq}/${o.act} yrs | Beat BOTH: ${o.wBoth}/${o.act} yrs`;
        return `<td class="rm-cell mono ${heatClass(pctB)}" title="${escapeHtml(tip)}">${o.wSpy}/${o.act} <span class="rm-sub">(${o.wBoth} both)</span></td>`;
      };
      const totAct = rb.act + rf.act + ru.act;
      const totBoth = rb.wBoth + rf.wBoth + ru.wBoth;
      return `<tr>
        <td class="rm-sticky"><button class="link-btn" data-inspect="${escapeHtml(r.sid)}">${escapeHtml(SHORT[r.sid] || r.sid)}</button></td>
        ${cell(rb)}${cell(rf)}${cell(ru)}
        <td class="rm-cell mono rm-summary"><strong>${totBoth}/${totAct}</strong></td>
      </tr>`;
    })
    .join("");

  return `<div class="table-wrap rm-scroll">
    <table class="rm-table">
      <thead><tr>
        <th class="rm-sticky">Strategy</th>
        <th class="rm-th">Bear Years (${bBear.length}y, SPY&lt;0%)</th>
        <th class="rm-th">Flat Years (${bFlat.length}y, 0–10%)</th>
        <th class="rm-th">Bull Years (${bBull.length}y, ≥10%)</th>
        <th class="rm-th">Beat BOTH Yrs</th>
      </tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>
  <div class="rm-footnote">Calendar-year return hit rates since ${startYr} (excluding years before a strategy's Effective Start date). Format: <code>Beat SPY / Active Yrs (Beat Both)</code>.</div>`;
}

export function renderRegimeMatrix(snap, visibleRows, blendRow, onInspect) {
  const wrap = document.getElementById("regime-matrix-wrap");
  if (!wrap) return;
  const metricToggle = document.getElementById("matrix-metric-toggle");
  if (metricToggle) {
    metricToggle.style.display =
      STATE.matrixView === "macro" || STATE.matrixView === "quant" ? "inline-flex" : "none";
  }

  const legendBar = document.getElementById("rm-legend-bar");
  if (legendBar) {
    if (STATE.matrixView === "macro" || STATE.matrixView === "quant") {
      if (STATE.matrixMetric === "cagr") {
        legendBar.style.display = "flex";
        legendBar.innerHTML = `
          <span class="rm-leg-item"><span class="rm-swatch rm-win3"></span> Beats SPY &amp; QQQ</span>
          <span class="rm-leg-item"><span class="rm-swatch rm-win2"></span> Beats SPY</span>
          <span class="rm-leg-item"><span class="rm-swatch rm-loss"></span> Negative CAGR</span>
          <span class="rm-leg-item"><span class="pill-cash">Cash</span> / <span class="pill-cash">Pre-Start</span> Excluded</span>`;
      } else if (STATE.matrixMetric === "maxdd") {
        legendBar.style.display = "flex";
        legendBar.innerHTML = `
          <span class="rm-leg-item"><span class="rm-swatch rm-win3"></span> Lower Max DD than SPY &amp; QQQ</span>
          <span class="rm-leg-item"><span class="rm-swatch rm-win2"></span> Lower Max DD than SPY</span>
          <span class="rm-leg-item"><span class="rm-swatch rm-loss"></span> Deeper Max DD than SPY</span>
          <span class="rm-leg-item"><span class="pill-cash">Cash</span> / <span class="pill-cash">Pre-Start</span> Excluded</span>`;
      } else {
        const isSingle = STATE.matrixMetric === "triple_spy" || STATE.matrixMetric === "triple_qqq";
        const bmLbl = STATE.matrixMetric === "triple_spy" ? "SPY" : "QQQ";
        legendBar.style.display = "flex";
        legendBar.innerHTML = isSingle
          ? `<span class="rm-leg-item"><span class="rm-swatch rm-win3">★★★</span> Beats ${bmLbl} on all 3 (CAGR, Sharpe, Max DD)</span>
             <span class="rm-leg-item"><span class="rm-swatch rm-win2">★★</span> Beats 2/3</span>
             <span class="rm-leg-item"><span class="rm-swatch rm-win1">★</span> Beats 1/3</span>
             <span class="rm-leg-item"><span class="rm-swatch rm-win0">—</span> 0/3</span>
             <span class="rm-leg-item"><span class="pill-cash">Cash</span> / <span class="pill-cash">Pre-Start</span> Excluded</span>`
          : `<span class="rm-leg-item"><span class="rm-swatch rm-win3">★★★</span> Triple-Win vs Both SPY &amp; QQQ</span>
             <span class="rm-leg-item"><span class="rm-swatch rm-win2">★★</span> Triple-Win vs SPY or QQQ</span>
             <span class="rm-leg-item"><span class="rm-swatch rm-win1">★</span> Partial beat (≥3/6 metrics)</span>
             <span class="rm-leg-item"><span class="rm-swatch rm-win0">—</span> Underperformed (&lt;3/6)</span>
             <span class="rm-leg-item"><span class="pill-cash">Cash</span> / <span class="pill-cash">Pre-Start</span> Excluded</span>`;
      }
    } else {
      legendBar.style.display = "none";
      legendBar.innerHTML = "";
    }
  }

  if (!visibleRows.length) {
    wrap.innerHTML = `<div class="empty-inline">No strategies in the current filter selection. Relax a filter chip, clear search, or click <strong>Show Family Leaders</strong> above.</div>`;
    return;
  }

  // Cap matrix to visible rows
  const matrixRows = visibleRows;
  let html = "";
  if (STATE.matrixView === "macro") {
    html = renderMacroOrQuantTable(snap, matrixRows, blendRow, false);
  } else if (STATE.matrixView === "quant") {
    html = renderMacroOrQuantTable(snap, matrixRows, blendRow, true);
  } else if (STATE.matrixView === "rolling3y") {
    html = renderRolling3YTable(snap, matrixRows, blendRow);
  } else {
    html = renderCalendarTable(snap, matrixRows);
  }
  wrap.innerHTML = html;

  // Bind inspect buttons & tap-to-inspect cell tooltip readout
  wrap.querySelectorAll("[data-inspect]").forEach((btn) => {
    btn.addEventListener("click", () => onInspect(btn.dataset.inspect));
  });
  const readout = document.getElementById("rm-cell-readout");
  if (readout) {
    readout.style.display = "none";
    wrap.querySelectorAll("td[data-tip]").forEach((td) => {
      td.addEventListener("click", () => {
        readout.textContent = td.dataset.tip.replaceAll("\n", " • ");
        readout.style.display = "block";
      });
    });
  }
}
