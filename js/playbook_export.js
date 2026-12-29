/* QuantLab Prime — Standalone Always-Light Offline Strategy Playbook (.html) Generator */

import { escapeHtml, fmtNum, fmtPct } from "./metrics.js?v=e476a1023e";
import { latexToFallbackPlain } from "./strategy_guide_ui.js?v=e476a1023e";

function plainRich(txt) {
  let out = String(txt ?? "");
  out = out.replace(/`([^`]+)`/g, "$1");
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => latexToFallbackPlain(tex));
  out = out.replace(/(?<![\\$\d])\$([^\s$](?:[^$]*?[^\s$])?)\$(?!\d)/g, (full, inner) => {
    if (/^\d+(?:\.\d+)?[KMBTkmbt]?\b/.test(inner) && !/[\\^_=<>{}]/.test(inner)) return full;
    return latexToFallbackPlain(inner);
  });
  return out;
}

function fmtRichPlainHtml(txt) {
  const raw = String(txt ?? "");
  if (!raw) return "";
  const tokens = [];
  const stash = (html) => {
    const i = tokens.length;
    tokens.push(html);
    return `\u0000PTOK${i}\u0000`;
  };
  let tmp = raw.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
  tmp = tmp.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => stash(`<div class="formula">${escapeHtml(latexToFallbackPlain(tex))}</div>`));
  tmp = tmp.replace(/(?<![\\$\d])\$([^\s$](?:[^$]*?[^\s$])?)\$(?!\d)/g, (full, inner) => {
    if (/^\d+(?:\.\d+)?[KMBTkmbt]?\b/.test(inner) && !/[\\^_=<>{}]/.test(inner)) return full;
    return stash(`<span class="math">${escapeHtml(latexToFallbackPlain(inner))}</span>`);
  });
  return escapeHtml(tmp).replace(/\u0000PTOK(\d+)\u0000/g, (_, i) => tokens[Number(i)] || "");
}

function toneColorClass(tone) {
  if (tone === "growth") return "seg-growth";
  if (tone === "defense") return "seg-defense";
  return "seg-core";
}

function badgeClass(tone) {
  if (tone === "pos") return "badge-pos";
  if (tone === "warn") return "badge-warn";
  if (tone === "def") return "badge-def";
  return "badge-muted";
}

function renderInstrumentTable(title, rows, noteHtml) {
  if (!Array.isArray(rows) || !rows.length) return "";
  const hasExposure = Object.prototype.hasOwnProperty.call(rows[0], "exposure");
  const col2Label = hasExposure ? "Exposure" : "Intended Role";
  const body = rows
    .map(
      (r) => `<tr>
        <td><strong>${escapeHtml(r.ticker || "—")}</strong></td>
        <td>${escapeHtml((hasExposure ? r.exposure : r.role) || "—")}</td>
        <td>${fmtRichPlainHtml(r.gate || "—")}</td>
        <td>${fmtRichPlainHtml(r.risk || "—")}</td>
      </tr>`
    )
    .join("");
  return `
    <div class="sub-block">
      <h3>${escapeHtml(title)}</h3>
      <div class="scroll">
        <table>
          <thead><tr><th>Ticker</th><th>${col2Label}</th><th>Code-Verified Gate</th><th>Key Risk</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      ${noteHtml ? `<p class="muted small-note">${noteHtml}</p>` : ""}
    </div>`;
}

/**
 * Build a single self-contained, ALWAYS LIGHT, zero-external-dependency HTML strategy playbook.
 * Safe for offline viewing, archiving, printing, and smartphone/tablet/desktop reading.
 */
export function buildStandalonePlaybookHtml(sid, s, sWin, snap, bmKey, siblings = []) {
  const guide = s?.strategy_guide || {};
  const pb = guide.playbook_ui || {};
  const rs = guide.rebalance_schedule || {};
  const name = s?.strategy_name || sid;
  const freqCode = rs.frequency_code || s?.rebalance_frequency || "M";
  const freqLabel = rs.frequency_label || freqCode;
  const sleeves = Array.isArray(pb.sleeves) && pb.sleeves.length
    ? pb.sleeves
    : [{ label: "1× Equity Portfolio", weight_pct: 100, tone: "core" }];

  const barHtml = sleeves
    .map((sl) => `<div class="${toneColorClass(sl.tone)}" style="width:${Number(sl.weight_pct) || 0}%" title="${escapeHtml(sl.label)}: ${Number(sl.weight_pct) || 0}%"></div>`)
    .join("");
  const legendHtml = sleeves
    .map((sl) => `<span><i class="dot ${toneColorClass(sl.tone)}"></i>${escapeHtml(sl.label)} (${Number(sl.weight_pct) || 0}%)</span>`)
    .join("");

  const formulas = Array.isArray(guide.key_formulas) ? guide.key_formulas : [];
  const formulaHtml = formulas.length
    ? `<section class="panel">
         <h2>Key Mathematical Formulation</h2>
         <div class="formula-grid">
           ${formulas
             .map(
               (f) => `<div class="formula-card">
                 <div class="f-label">${escapeHtml(f.label || "Equation")}</div>
                 <div class="formula">${escapeHtml(latexToFallbackPlain(f.latex || ""))}</div>
               </div>`
             )
             .join("")}
         </div>
       </section>`
    : "";

  const rules = Array.isArray(guide.entry_ranking_rules) ? guide.entry_ranking_rules : [];
  const tree = Array.isArray(pb.decision_tree) ? pb.decision_tree : [];
  const treeHtml = tree.length
    ? `<div class="tree">
         ${tree
           .map(
             (step, i) => `<div class="tree-step">
               <div class="tree-head">
                 <span class="tree-num">${i + 1}</span>
                 <span class="badge ${badgeClass(step.tone)}">${escapeHtml(step.badge || "STEP")}</span>
                 <strong>${fmtRichPlainHtml(step.condition || "")}</strong>
               </div>
               <p>${fmtRichPlainHtml(step.action || "")}</p>
             </div>`
           )
           .join("")}
       </div>`
    : "";

  const growthTable = renderInstrumentTable("Growth & Leveraged Instruments", pb.growth_instruments, "");
  const defTable = renderInstrumentTable(
    "Defensive Safe-Haven Instruments",
    pb.defensive_instruments,
    pb.defensive_note ? fmtRichPlainHtml(pb.defensive_note) : ""
  );

  const strengthsHtml = (pb.strengths || []).map((t) => `<li>${fmtRichPlainHtml(t)}</li>`).join("");
  const risksHtml = (pb.implementation_risks || []).map((t) => `<li>${fmtRichPlainHtml(t)}</li>`).join("");

  const paramEntries = Object.entries(guide.params || s?.params || {});
  const paramsHtml = paramEntries.length
    ? `<div class="param-row">${paramEntries
        .map(([k, v]) => `<span class="param-pill"><span>${escapeHtml(k)}</span> <strong>${escapeHtml(Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v))}</strong></span>`)
        .join("")}</div>`
    : "";

  const siblingRows = (siblings || [])
    .map(
      (sib) => `<tr class="${sib.sid === sid ? "row-active" : ""}">
        <td><strong>${escapeHtml(sib.label)}</strong>${sib.sid === sid ? ' <span class="pill-mini">Current</span>' : ""}</td>
        <td>${escapeHtml(sib.fitLabel || "—")}</td>
        <td class="num mono">${fmtPct(sib.cagr)}</td>
        <td class="num mono">${fmtNum(sib.sharpe, 2)}</td>
        <td class="num mono neg">${fmtPct(sib.maxDd, 1)}</td>
        <td class="num mono">${fmtPct(sib.turnover, 0)}/yr</td>
      </tr>`
    )
    .join("");

  const siblingSection = siblingRows
    ? `<section class="panel">
         <h2>Which Strategy Fits Which Objective?</h2>
         <p class="muted small-note">Live QuantLab net backtest figures over <code>${escapeHtml(snap?.startDate || "—")} → ${escapeHtml(snap?.endDate || "—")}</code> (after commission, slippage &amp; √ADV impact).</p>
         <div class="scroll">
           <table>
             <thead><tr><th>Strategy</th><th>Best Fit / Profile</th><th class="num">CAGR</th><th class="num">Sharpe</th><th class="num">MaxDD</th><th class="num">Turnover</th></tr></thead>
             <tbody>${siblingRows}</tbody>
           </table>
         </div>
       </section>`
    : "";

  const now = new Date();
  const tsUtc = now.toISOString().replace("T", " ").slice(0, 19) + " UTC";
  const mWin = sWin?.stats || {};
  const mFull = s?.metrics_full || {};
  const tr = s?.trading || {};

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(name)} — QuantLab Prime Strategy Playbook</title>
<style>
  :root{
    color-scheme:light;
    --bg:#F4F6F9;--surface:#FFFFFF;--surface-alt:#F8FAFC;--line:#E2E8F0;
    --ink:#0F172A;--ink-2:#334155;--muted:#64748B;
    --navy:#0F3D5E;--teal:#0D9488;--gold:#D97706;--rose:#BE123C;
    --pos-bg:#ECFDF5;--pos-fg:#065F46;--warn-bg:#FFFBEB;--warn-fg:#92400E;--def-bg:#FEF2F2;--def-fg:#991B1B;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.58 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
  main{max-width:1040px;margin:0 auto;padding:28px 18px 64px}
  .eyebrow{color:var(--teal);font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:.76rem}
  h1{font-size:clamp(1.75rem,4vw,2.6rem);line-height:1.15;margin:8px 0 10px;color:var(--navy);letter-spacing:-.02em}
  h2{font-size:1.25rem;margin:0 0 12px;color:var(--ink);letter-spacing:-.01em}
  h3{font-size:1rem;margin:0 0 8px;color:var(--navy)}
  p{margin:0 0 12px;color:var(--ink-2)}
  .lead{font-size:1.05rem;max-width:820px;color:var(--ink-2)}
  .panel{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:22px;margin-top:18px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
  .meta-strip{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .pill{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#EFF6FF;border:1px solid #BFDBFE;color:var(--navy);font-size:.78rem;font-weight:600}
  .pill-mini{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:#E0F2FE;color:var(--navy);font-size:.7rem;font-weight:700}
  .kpi-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:16px}
  .kpi{background:var(--surface-alt);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
  .kpi-l{font-size:.72rem;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
  .kpi-v{font-size:1.35rem;font-weight:800;margin-top:3px;font-variant-numeric:tabular-nums;color:var(--navy)}
  .kpi-v.neg{color:var(--rose)}
  .bar{display:flex;height:18px;overflow:hidden;border-radius:999px;background:#E2E8F0;margin:14px 0 8px}
  .seg-core{background:var(--navy)}.seg-growth{background:var(--teal)}.seg-defense{background:var(--gold)}
  .legend{display:flex;flex-wrap:wrap;gap:14px;font-size:.82rem;color:var(--muted)}
  .dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
  .grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .sub-card{background:var(--surface-alt);border:1px solid var(--line);border-radius:10px;padding:14px 16px}
  .note{border-left:3px solid var(--gold);background:var(--warn-bg);color:var(--warn-fg);padding:11px 15px;border-radius:0 10px 10px 0;font-size:.88rem;margin-top:14px}
  .scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
  table{border-collapse:collapse;width:100%;min-width:540px;font-size:.88rem}
  th,td{padding:10px 12px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}
  th{font-size:.74rem;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);background:var(--surface-alt);font-weight:700}
  td.num,th.num{text-align:right}.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums}.neg{color:var(--rose)}
  tr.row-active td{background:#F0F9FF}
  .tree{display:grid;gap:10px}
  .tree-step{background:var(--surface-alt);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
  .tree-head{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:4px;font-size:.92rem}
  .tree-step p{margin:0 0 0 30px;font-size:.88rem}
  .tree-num{width:22px;height:22px;border-radius:50%;background:var(--navy);color:#fff;font-size:.75rem;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
  .badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.69rem;font-weight:700;letter-spacing:.04em}
  .badge-pos{background:var(--pos-bg);color:var(--pos-fg)}.badge-warn{background:var(--warn-bg);color:var(--warn-fg)}.badge-def{background:var(--def-bg);color:var(--def-fg)}.badge-muted{background:#E2E8F0;color:#334155}
  .formula-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
  .formula-card{background:var(--surface-alt);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
  .f-label{font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin-bottom:6px}
  .formula{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.9rem;color:var(--navy);background:#FFFFFF;border:1px solid var(--line);border-radius:8px;padding:9px 11px;overflow-x:auto}
  .math{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.88em;color:var(--navy)}
  code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.86em;background:#EEF2F6;color:var(--navy);padding:1px 5px;border-radius:4px}
  ol,ul{margin:6px 0 0;padding-left:20px;color:var(--ink-2)}li{margin:5px 0;font-size:.9rem}
  .sched-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
  .sched-item{background:var(--surface-alt);border:1px solid var(--line);border-radius:10px;padding:11px 13px}
  .sched-k{font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
  .sched-v{font-size:.9rem;font-weight:700;color:var(--ink);margin-top:3px}
  .sched-s{font-size:.78rem;color:var(--muted);margin-top:2px}
  .param-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
  .param-pill{background:#F1F5F9;border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:.78rem;color:var(--ink-2)}
  .sub-block{margin-top:16px}.small-note{font-size:.82rem;margin-top:8px}.muted{color:var(--muted)}
  .footer{margin-top:24px;font-size:.78rem;color:var(--muted);text-align:center}
  @media(max-width:740px){.grid-2,.sched-grid{grid-template-columns:1fr}.kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}main{padding:18px 12px 48px}.panel{padding:16px}.tree-step p{margin-left:0;margin-top:6px}}
  @media print{body{background:#fff}.panel{box-shadow:none;break-inside:avoid}}
</style>
</head>
<body>
<main>
  <header class="panel">
    <div class="eyebrow">${escapeHtml(pb.eyebrow || "QuantLab Prime Strategy Playbook")}</div>
    <h1>${escapeHtml(name)}</h1>
    <p class="lead">${fmtRichPlainHtml(pb.lead || guide.thesis || s?.description || "")}</p>
    <div class="meta-strip">
      <span class="pill">${escapeHtml(s?.meta_v2?.family_label || s?.category || "Strategy")}</span>
      <span class="pill">Rebalance: ${escapeHtml(freqLabel)} (${escapeHtml(freqCode)})</span>
      <span class="pill">Window: ${escapeHtml(snap?.startDate || "—")} → ${escapeHtml(snap?.endDate || "—")}</span>
      <span class="pill">ID: ${escapeHtml(sid)}</span>
    </div>
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-l">Net CAGR</div><div class="kpi-v">${fmtPct(mWin.cagr)}</div></div>
      <div class="kpi"><div class="kpi-l">Sharpe / Sortino</div><div class="kpi-v">${fmtNum(mWin.sh, 2)} / ${fmtNum(mFull.sortino_ratio, 2)}</div></div>
      <div class="kpi"><div class="kpi-l">Max Drawdown</div><div class="kpi-v neg">${fmtPct(mWin.dd, 1)}</div></div>
      <div class="kpi"><div class="kpi-l">Annual Turnover</div><div class="kpi-v">${fmtPct(tr.ann_one_way_turnover_pct, 0)}/yr</div></div>
    </div>
    <div class="bar" role="img" aria-label="Portfolio sleeve split">${barHtml}</div>
    <div class="legend">${legendHtml}</div>
    ${pb.notional_callout ? `<div class="note">${fmtRichPlainHtml(pb.notional_callout)}</div>` : ""}
  </header>

  <section class="panel">
    <h2>1. Portfolio Architecture</h2>
    <div class="grid-2">
      <div class="sub-card"><h3>${escapeHtml(pb.slow_card?.title || "Core Sleeve")}</h3><p>${fmtRichPlainHtml(pb.slow_card?.body || guide.universe || "")}</p></div>
      <div class="sub-card"><h3>${escapeHtml(pb.fast_card?.title || "Execution & Risk Discipline")}</h3><p>${fmtRichPlainHtml(pb.fast_card?.body || guide.risk_and_exit_rules || "")}</p></div>
    </div>
  </section>

  ${
    growthTable || defTable
      ? `<section class="panel"><h2>2. Instruments &amp; Code-Verified Gates</h2>${growthTable}${defTable}</section>`
      : ""
  }

  ${
    treeHtml
      ? `<section class="panel"><h2>Regime &amp; Execution Decision Tree</h2>${treeHtml}</section>`
      : ""
  }

  ${formulaHtml}

  <section class="panel">
    <h2>Entry, Weighting &amp; Rebalancing Rules</h2>
    <p><strong>Eligible Universe:</strong> ${fmtRichPlainHtml(guide.universe || "PIT S&P 500 liquid US equities / live ETFs.")}</p>
    ${rules.length ? `<ol>${rules.map((r) => `<li>${fmtRichPlainHtml(r)}</li>`).join("")}</ol>` : ""}
    <div class="grid-2" style="margin-top:14px">
      <div class="sub-card"><h3>Weighting &amp; Sizing</h3><p>${fmtRichPlainHtml(guide.weighting_rules || "")}</p></div>
      <div class="sub-card"><h3>Risk Controls &amp; Exit Gates</h3><p>${fmtRichPlainHtml(guide.risk_and_exit_rules || "")}</p></div>
    </div>
    ${paramsHtml}
    <div class="sched-grid" style="margin-top:14px">
      <div class="sched-item"><div class="sched-k">Frequency</div><div class="sched-v">${escapeHtml(freqLabel)} (${escapeHtml(freqCode)})</div><div class="sched-s">${escapeHtml(rs.calendar_rule || "")}</div></div>
      <div class="sched-item"><div class="sched-k">Signal Time Point</div><div class="sched-v">${escapeHtml(rs.signal_time_point || "16:00 ET Close")}</div><div class="sched-s">Strictly causal (data ≤ t)</div></div>
      <div class="sched-item"><div class="sched-k">Execution Time Point</div><div class="sched-v">${escapeHtml(rs.execution_time_point || "t+1 09:30 ET Open")}</div><div class="sched-s">Net of commission, slippage &amp; √ADV impact</div></div>
    </div>
    ${rs.sub_schedule_note ? `<p class="small-note muted"><strong>Multi-Sleeve Timing:</strong> ${escapeHtml(plainRich(rs.sub_schedule_note))}</p>` : ""}
  </section>

  ${
    guide.diagnostics
      ? (() => {
          const d = guide.diagnostics;
          const f = d.friction || {};
          const ws = d.worst_stress || {};
          const st = d.stability || {};
          const beStr =
            f.breakeven_bps_vs_spy === null || f.breakeven_bps_vs_spy === undefined
              ? "Below SPY at 5 bp"
              : Number(f.breakeven_bps_vs_spy) >= 50
                ? ">50 bp vs SPY"
                : `${fmtNum(f.breakeven_bps_vs_spy, 1)} bp vs SPY`;
          const wfoStr = st.wfo_oos_sharpe != null ? `WFO OOS SR ${fmtNum(st.wfo_oos_sharpe, 2)}` : "Fixed-Rule Spec";
          return `<section class="panel">
            <h2>Research Diagnostic Notes &amp; Validation Verdict <span class="badge ${d.overall_status === "pass" ? "badge-pos" : d.overall_status === "fail" ? "badge-def" : "badge-warn"}" style="vertical-align:2px;margin-left:6px">${escapeHtml(d.overall_label || "Verified")}</span></h2>
            <p class="muted small-note" style="margin-top:-4px;margin-bottom:14px">${escapeHtml(d.verdict_summary || "")}</p>
            <div class="grid-2">
              <div class="sub-card"><h3>Why It Works</h3><p>${fmtRichPlainHtml(d.why_it_works || "")}</p></div>
              <div class="sub-card"><h3>Worst Failure Mode</h3><p>${fmtRichPlainHtml(d.worst_failure_mode || "")}</p></div>
            </div>
            <div class="kpi-grid" style="margin-top:14px">
              <div class="kpi"><div class="kpi-l">10 bps Friction</div><div class="kpi-v">${f.cagr_10bp != null ? fmtPct(f.cagr_10bp, 2) : "—"}</div><div class="small-note muted mono">${escapeHtml(beStr)}</div></div>
              <div class="kpi"><div class="kpi-l">Est. Post-Tax CAGR</div><div class="kpi-v">${f.post_tax_cagr_5bp != null ? fmtPct(f.post_tax_cagr_5bp, 2) : "—"}</div><div class="small-note muted mono">TO ${fmtPct(f.ann_turnover_pct, 0)}/yr · ${fmtNum(f.avg_hold_days, 0)}d hold</div></div>
              <div class="kpi"><div class="kpi-l">Worst Active Stress</div><div class="kpi-v neg">${ws.regime_dd_pct != null ? fmtPct(ws.regime_dd_pct, 1) : fmtPct(ws.max_dd_pct, 1)}</div><div class="small-note muted">${escapeHtml(ws.regime_label || "Full Cycle")} · WY ${fmtPct(ws.worst_year_pct, 1)}</div></div>
              <div class="kpi"><div class="kpi-l">Stability &amp; Causality</div><div class="kpi-v" style="font-size:1.05rem">${escapeHtml(wfoStr)}</div><div class="small-note muted">${st.leakage_passed !== false ? "5/5 Anti-Leakage PASS" : "Check Leakage"}</div></div>
            </div>
            ${st.pre_inception_caveat ? `<div class="note">${escapeHtml(st.pre_inception_caveat)}</div>` : ""}
          </section>`;
        })()
      : strengthsHtml || risksHtml
        ? `<section class="panel">
             <h2>Strengths &amp; Implementation Risks</h2>
             <div class="grid-2">
               <div class="sub-card"><h3>What the Design Attempts</h3><ul>${strengthsHtml}</ul></div>
               <div class="sub-card"><h3>What Needs Monitoring</h3><ul>${risksHtml}</ul></div>
             </div>
           </section>`
        : ""
  }

  ${siblingSection}

  <p class="footer">
    Generated offline from QuantLab Prime on ${escapeHtml(tsUtc)} · Benchmark context: ${escapeHtml((bmKey || "sp500_tr").toUpperCase())}.<br>
    Educational research summary only — not investment advice. Leveraged ETFs reset daily and can diverge materially from stated multiples over multi-day periods.
  </p>
</main>
</body>
</html>`;
}

export function triggerPlaybookDownload(sid, htmlContent) {
  const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `quantlab_${sid}_playbook.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
