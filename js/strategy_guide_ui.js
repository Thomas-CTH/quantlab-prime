/* QuantLab Prime — Shared Strategy Rules, Rebalancing Timing, Allocation & Excel Export UI Helpers */

import { escapeHtml, fmtNum, fmtPct, formatSectorLabel, humanizeParamName } from "./metrics.js?v=03075ebcf9";

export function fmtParamValue(v) {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.join(", ");
  if (v && typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function fmtSizeKb(kb) {
  const n = Number(kb);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n >= 1024 ? `${(n / 1024).toFixed(1)} MB` : `${Math.round(n)} KB`;
}

export function latexToFallbackPlain(expr) {
  let out = String(expr || "");
  const map = [
    ["\\left", ""], ["\\right", ""], ["\\big", ""],
    ["\\quad", " "], ["\\qquad", "  "], ["\\;", " "], ["\\,", " "], ["\\!", ""],
    ["\\bar{\\sigma}", "σ̄"], ["\\hat{\\sigma}", "σ̂"],
    ["\\hat{\\Sigma}", "Σ̂"], ["\\hat{\\beta}", "β̂"],
    ["\\sigma", "σ"], ["\\Sigma", "Σ"], ["\\gamma", "γ"], ["\\alpha", "α"],
    ["\\beta", "β"], ["\\omega", "ω"], ["\\lambda", "λ"], ["\\varepsilon", "ε"],
    ["\\epsilon", "ε"], ["\\mathbb{I}", "I"], ["\\mathbf{1}", "1"],
    ["\\operatorname{clip}", "clip"], ["\\mathrm{SMA}", "SMA"], ["\\mathrm{RSI}", "RSI"],
    ["\\mathrm{LW}", "LW"], ["\\cdot", "·"], ["\\times", "×"],
    ["\\forall", "∀"], ["\\sum", "Σ"], ["\\min", "min"], ["\\max", "max"],
    ["\\ln", "ln"], ["\\top", "ᵀ"], ["\\tfrac{1}{2}", "½"], ["\\mathcal{U}", "U"],
    ["\\%", "%"],
  ];
  for (const [k, v] of map) out = out.replaceAll(k, v);
  out = out.replace(/\\ge(?![a-zA-Z])/g, "≥");
  out = out.replace(/\\le(?![a-zA-Z])/g, "≤");
  out = out.replace(/\\in(?![a-zA-Z])/g, "∈");
  const readBraced = (s, pos) => {
    if (pos >= s.length || s[pos] !== "{") return null;
    let depth = 0;
    for (let i = pos; i < s.length; i++) {
      if (s[i] === "{") depth++;
      else if (s[i] === "}") {
        depth--;
        if (depth === 0) return [s.slice(pos + 1, i), i + 1];
      }
    }
    return null;
  };
  const cmds = [
    ["\\dfrac", 2], ["\\frac", 2], ["\\sqrt", 1], ["\\text", 1], ["\\bar", 1], ["\\hat", 1],
  ];
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (const [cmd, nArgs] of cmds) {
      let res = "";
      let idx = 0;
      while (idx < out.length) {
        const hit = out.indexOf(cmd, idx);
        if (hit === -1) {
          res += out.slice(idx);
          break;
        }
        const after = hit + cmd.length;
        if ((after < out.length && /[a-zA-Z]/.test(out[after]))) {
          res += out.slice(idx, after);
          idx = after;
          continue;
        }
        res += out.slice(idx, hit);
        const a1 = readBraced(out, after);
        if (!a1) {
          res += cmd;
          idx = after;
          continue;
        }
        if (nArgs === 1) {
          changed = true;
          if (cmd === "\\sqrt") res += `√(${a1[0]})`;
          else if (cmd === "\\text") res += a1[0];
          else if (cmd === "\\bar") res += `${a1[0]}\u0304`;
          else res += `${a1[0]}\u0302`;
          idx = a1[1];
        } else {
          const a2 = readBraced(out, a1[1]);
          if (!a2) {
            res += cmd;
            idx = after;
            continue;
          }
          changed = true;
          res += `(${a1[0]})/(${a2[0]})`;
          idx = a2[1];
        }
      }
      out = res;
    }
    if (!changed) break;
  }
  out = out.replace(/\\/g, "");
  return out.replace(/\s+/g, " ").trim();
}

export function renderMathLatex(latex, displayMode = false) {
  const expr = String(latex || "").trim();
  if (!expr) return "";
  const katexLib = typeof globalThis !== "undefined" ? globalThis.katex : null;
  if (katexLib && typeof katexLib.renderToString === "function") {
    try {
      return katexLib.renderToString(expr, {
        displayMode: Boolean(displayMode),
        throwOnError: false,
        strict: "ignore",
        trust: false,
      });
    } catch (_) {
      // fall through to clean Unicode text fallback
    }
  }
  const fb = escapeHtml(latexToFallbackPlain(expr));
  return displayMode ? `<span class="math-fallback math-fallback-block">${fb}</span>` : `<span class="math-fallback">${fb}</span>`;
}

/**
 * Safely render mixed prose containing inline LaTeX ($...$), display LaTeX ($$...$$),
 * and inline code spans (`...`) while strictly preserving currency amounts like "$5M" or "$100".
 */
export function renderRichText(val) {
  const raw = String(val ?? "");
  if (!raw) return "";
  const tokens = [];
  const stash = (html) => {
    const idx = tokens.length;
    tokens.push(html);
    return `\u0000QLTOK${idx}\u0000`;
  };

  // 1. Stash code spans first so $ inside code is untouched
  let tmp = raw.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
  // 2. Stash display math $$...$$
  tmp = tmp.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => stash(`<div class="math-block">${renderMathLatex(tex, true)}</div>`));
  // 3. Stash inline math $...$ (strict guard: never match currency like "$5M ... $500M")
  tmp = tmp.replace(/(?<![\\$\d])\$([^\s$](?:[^$]*?[^\s$])?)\$(?!\d)/g, (full, inner) => {
    // Reject obvious currency-to-currency spans (e.g. "5M ADV, ≥")
    if (/^\d+(?:\.\d+)?[KMBTkmbt]?\b/.test(inner) && !/[\\^_=<>{}]/.test(inner)) {
      return full;
    }
    return stash(renderMathLatex(inner, false));
  });

  // 4. Escape remaining prose and restore rendered tokens
  return escapeHtml(tmp).replace(/\u0000QLTOK(\d+)\u0000/g, (_, i) => tokens[Number(i)] || "");
}

/**
 * Build the Excel (.xlsx) Export bar HTML.
 * Uses ``idPrefix`` (default ``"dd"``) so DOM IDs stay cleanly scoped.
 */
export function buildExportBarHtml(sid, snap, staticMode, exportMeta, idPrefix = "dd") {
  const p = escapeHtml(idPrefix);
  const windowTag = `${snap.startDate} → ${snap.endDate}`;
  const playbookBtn = `<button type="button" class="btn btn-sm" id="${p}-playbook-btn" title="Download standalone offline Light-theme HTML Strategy Playbook">Playbook (.html) ↓</button>`;
  if (staticMode) {
    if (exportMeta?.download_url) {
      const sz = fmtSizeKb(exportMeta.size_kb);
      return `
        <div class="drawer-export-bar" id="${p}-export-bar">
          <div class="drawer-export-copy">
            <div class="drawer-export-title">Export Strategy Playbook &amp; Audit Workbook</div>
            <div class="drawer-export-sub">Offline Light HTML Guide · Excel (.xlsx): Rules, Weights (ET), Prices &amp; Equity</div>
          </div>
          <div class="drawer-export-controls">
            ${playbookBtn}
            <a class="btn btn-primary btn-sm" id="${p}-xlsx-link" href="${escapeHtml(exportMeta.download_url)}" download="${escapeHtml(exportMeta.filename || `${sid}.xlsx`)}">Export .xlsx${sz ? ` (${sz})` : ""} ↓</a>
          </div>
        </div>`;
    }
    return `
      <div class="drawer-export-bar" id="${p}-export-bar">
        <div class="drawer-export-copy">
          <div class="drawer-export-title">Export Strategy Playbook &amp; Audit Workbook</div>
          <div class="drawer-export-sub">Offline Light HTML guide available · Static .xlsx not bundled in this build (run <code>quantlab serve</code>).</div>
        </div>
        <div class="drawer-export-controls">
          ${playbookBtn}
        </div>
      </div>`;
  }

  return `
    <div class="drawer-export-bar" id="${p}-export-bar">
      <div class="drawer-export-copy">
        <div class="drawer-export-title">Export Strategy Playbook &amp; Audit Workbook</div>
        <div class="drawer-export-sub">Window <code>${escapeHtml(windowTag)}</code> · Light HTML Guide · Excel (.xlsx): Weights (ET), Prices &amp; Equity</div>
      </div>
      <div class="drawer-export-controls">
        ${playbookBtn}
        <select id="${p}-xlsx-mode" class="select-input drawer-xlsx-select" aria-label="Excel price granularity">
          <option value="auto" selected>Auto Prices (Fast · Rebalance + Matrix)</option>
          <option value="daily">Full Daily Prices (Adj Close &amp; Open)</option>
        </select>
        <button type="button" class="btn btn-primary btn-sm" id="${p}-xlsx-btn">Export .xlsx ↓</button>
      </div>
      <div class="drawer-export-status" id="${p}-export-status" aria-live="polite"></div>
    </div>`;
}

/**
 * Attach live FastAPI .xlsx download handler to an export bar rendered with ``idPrefix``.
 */
export function wireXlsxExportButton(sid, snap, idPrefix = "dd") {
  const btn = document.getElementById(`${idPrefix}-xlsx-btn`);
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const statusEl = document.getElementById(`${idPrefix}-export-status`);
    const modeEl = document.getElementById(`${idPrefix}-xlsx-mode`);
    const priceMode = modeEl?.value || "auto";

    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Generating .xlsx…";
    if (statusEl) {
      statusEl.textContent = "Building Excel workbook (historical weights, constituent prices, timestamps & rules)…";
      statusEl.className = "drawer-export-status";
    }
    try {
      const params = new URLSearchParams({
        start_date: snap.startDate,
        end_date: snap.endDate,
        price_mode: priceMode,
      });
      const url = `/api/strategy/${encodeURIComponent(sid)}/export.xlsx?${params.toString()}`;
      const resp = await fetch(url);
      if (!resp.ok) {
        let detail = `HTTP ${resp.status}`;
        try {
          const j = await resp.json();
          if (j?.detail) detail = j.detail;
        } catch (_) {}
        throw new Error(detail);
      }
      const blob = await resp.blob();
      const cd = resp.headers.get("content-disposition") || "";
      const mFn = cd.match(/filename="?([^";]+)"?/i);
      const filename = mFn ? mFn[1] : `${sid}_${snap.startDate}_${snap.endDate}.xlsx`;
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      const sz = fmtSizeKb(blob.size / 1024);
      if (statusEl) {
        statusEl.textContent = `Downloaded ${filename}${sz ? ` (${sz})` : ""} ✓`;
        statusEl.className = "drawer-export-status txt-pos";
      }
      btn.textContent = "Exported ✓";
      setTimeout(() => {
        btn.textContent = origText;
        btn.disabled = false;
      }, 2200);
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = `Export failed: ${err.message}`;
        statusEl.className = "drawer-export-status txt-neg";
      }
      btn.textContent = origText;
      btn.disabled = false;
    }
  });
}

function pbToneClass(tone) {
  if (tone === "growth") return "pb-seg-growth";
  if (tone === "defense") return "pb-seg-defense";
  return "pb-seg-core";
}

function pbBadgeClass(tone) {
  if (tone === "pos") return "badge-pass";
  if (tone === "warn") return "badge-warn";
  if (tone === "def") return "badge-fail";
  return "badge";
}

function buildInstrumentTableCard(title, rows, noteTxt) {
  if (!Array.isArray(rows) || !rows.length) return "";
  const hasExposure = Object.prototype.hasOwnProperty.call(rows[0], "exposure");
  const col2 = hasExposure ? "Exposure" : "Intended Role";
  const body = rows
    .map(
      (r) => `<tr>
        <td><strong>${escapeHtml(r.ticker || "—")}</strong></td>
        <td>${escapeHtml((hasExposure ? r.exposure : r.role) || "—")}</td>
        <td>${renderRichText(r.gate || "—")}</td>
        <td>${renderRichText(r.risk || "—")}</td>
      </tr>`
    )
    .join("");
  return `
    <div class="card pb-sub-card">
      <div class="card-header">
        <h4 class="card-title">${escapeHtml(title)}</h4>
        <span class="swipe-hint">← Swipe table →</span>
      </div>
      <div class="table-wrap">
        <table class="pb-table">
          <thead><tr><th>Ticker</th><th>${col2}</th><th>Code-Verified Gate</th><th>Key Risk</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      ${noteTxt ? `<p class="pb-table-note">${renderRichText(noteTxt)}</p>` : ""}
    </div>`;
}

/**
 * Build the Always-Light Visual Strategy Playbook:
 * Architecture split bar, slow/fast sleeve breakdown, code-verified instrument tables,
 * regime decision tree, KaTeX equations, rules, rebalancing schedule, strengths vs. risks,
 * and sibling comparison matrix.
 */
export function buildStrategyGuideHtml(s, options = {}) {
  const { layout = "two-col", idPrefix = "dd", siblings = [] } = options;
  const p = escapeHtml(idPrefix);
  const guide = s.strategy_guide || {};
  const pb = guide.playbook_ui || {};
  const rs = guide.rebalance_schedule || {};
  const rules =
    Array.isArray(guide.entry_ranking_rules) && guide.entry_ranking_rules.length
      ? guide.entry_ranking_rules
      : s.description
      ? [s.description]
      : [];
  const formulas = Array.isArray(guide.key_formulas) ? guide.key_formulas : [];
  const paramEntries = Object.entries(guide.params || s.params || {});

  const freqCode = rs.frequency_code || s.rebalance_frequency || "M";
  const freqLabel = rs.frequency_label || freqCode;
  const driftText =
    rs.drift_band_pct > 0
      ? `Drift-gated (D): checks daily; executes full target vector if max |target − current| ≥ ${rs.drift_band_pct}%`
      : "Scheduled full rebalance (no drift deadband)";
  const capsText = `Max single asset ${rs.max_weight_pct ?? 20}% · Max sector ${rs.max_sector_pct ?? 35}%`;

  const sleeves = Array.isArray(pb.sleeves) && pb.sleeves.length
    ? pb.sleeves
    : [{ label: s.meta_v2?.is_leveraged ? "Leveraged Strategy Allocation" : "1× Equity Portfolio", weight_pct: 100, tone: s.meta_v2?.is_leveraged ? "growth" : "core" }];

  const heroBarHtml = sleeves
    .map(
      (sl) => `<div class="${pbToneClass(sl.tone)}" style="width:${Number(sl.weight_pct) || 0}%" title="${escapeHtml(sl.label)}: ${Number(sl.weight_pct) || 0}%"></div>`
    )
    .join("");
  const heroLegendHtml = sleeves
    .map(
      (sl) => `<span><i class="pb-dot ${pbToneClass(sl.tone)}"></i>${escapeHtml(sl.label)} <strong>${Number(sl.weight_pct) || 0}%</strong></span>`
    )
    .join("");

  const heroCard = `
    <div class="drawer-section pb-hero-card">
      <div class="pb-hero-top">
        <div class="pb-eyebrow">${escapeHtml(pb.eyebrow || `Strategy Guide · ${s.category || "QuantLab"}`)}</div>
        <span class="badge">${escapeHtml(s.meta_v2?.family_label || s.category || "Strategy")}</span>
      </div>
      <p class="pb-lead">${renderRichText(pb.lead || guide.thesis || s.description || "Systematic long-only strategy.")}</p>
      <div class="pb-bar" role="img" aria-label="Portfolio architecture allocation split">${heroBarHtml}</div>
      <div class="pb-legend">${heroLegendHtml}</div>
      ${pb.notional_callout ? `<div class="pb-note">${renderRichText(pb.notional_callout)}</div>` : ""}
      ${
        pb.slow_card || pb.fast_card
          ? `<div class="pb-arch-grid">
               <div class="pb-arch-box">
                 <div class="pb-arch-title">${escapeHtml(pb.slow_card?.title || "Core Sleeve")}</div>
                 <p>${renderRichText(pb.slow_card?.body || guide.universe || "")}</p>
               </div>
               <div class="pb-arch-box">
                 <div class="pb-arch-title">${escapeHtml(pb.fast_card?.title || "Execution & Risk Discipline")}</div>
                 <p>${renderRichText(pb.fast_card?.body || guide.risk_and_exit_rules || "")}</p>
               </div>
             </div>`
          : ""
      }
    </div>`;

  const growthTableHtml = buildInstrumentTableCard("Growth & Leveraged ETFs", pb.growth_instruments, "");
  const defTableHtml = buildInstrumentTableCard("Defensive Safe-Haven Instruments", pb.defensive_instruments, pb.defensive_note || "");
  const instrumentsHtml =
    growthTableHtml || defTableHtml
      ? `<div class="pb-instruments-grid">${growthTableHtml}${defTableHtml}</div>`
      : "";

  const treeSteps = Array.isArray(pb.decision_tree) ? pb.decision_tree : [];
  const decisionTreeHtml = treeSteps.length
    ? `<div class="drawer-section pb-tree-card">
         <div class="drawer-section-head">
           <h4>Regime &amp; Execution Decision Tree</h4>
           <span class="badge">${treeSteps.length} rules</span>
         </div>
         <div class="pb-tree">
           ${treeSteps
             .map(
               (st, i) => `<div class="pb-tree-step">
                 <div class="pb-tree-head">
                   <span class="pb-tree-num">${i + 1}</span>
                   <span class="badge ${pbBadgeClass(st.tone)}">${escapeHtml(st.badge || "RULE")}</span>
                   <span class="pb-tree-cond">${renderRichText(st.condition || "")}</span>
                 </div>
                 <div class="pb-tree-action">${renderRichText(st.action || "")}</div>
               </div>`
             )
             .join("")}
         </div>
       </div>`
    : "";

  const rulesHtml = rules.map((r) => `<li>${renderRichText(r)}</li>`).join("");

  const formulasHtml = formulas.length
    ? `<div class="formula-section">
         <div class="drawer-subhead">Key Mathematical Formulation</div>
         <div class="formula-grid">
           ${formulas
             .map(
               (f) => `<div class="formula-card">
                 <div class="formula-label">${escapeHtml(f.label || "Equation")}</div>
                 <div class="formula-math">${renderMathLatex(f.latex, true)}</div>
               </div>`
             )
             .join("")}
         </div>
       </div>`
    : "";

  const paramsHtml = paramEntries.length
    ? paramEntries.length > 4
      ? `<details class="dd-params-details">
           <summary class="dd-params-summary">
             <span class="drawer-param-label">Canonical Parameters (${paramEntries.length})</span>
             <span class="dd-collapse-hint">Show parameters ▾</span>
           </summary>
           <div class="drawer-param-pills">
             ${paramEntries
               .map(
                 ([k, v]) =>
                   `<span class="param-pill" title="${escapeHtml(k)}"><span class="param-k">${escapeHtml(humanizeParamName(k))}</span><span class="param-v mono">${escapeHtml(fmtParamValue(v))}</span></span>`
               )
               .join("")}
           </div>
         </details>`
      : `<div class="drawer-param-row">
           <span class="drawer-param-label">Canonical Parameters:</span>
           <div class="drawer-param-pills">
             ${paramEntries
               .map(
                 ([k, v]) =>
                   `<span class="param-pill" title="${escapeHtml(k)}"><span class="param-k">${escapeHtml(humanizeParamName(k))}</span><span class="param-v mono">${escapeHtml(fmtParamValue(v))}</span></span>`
               )
               .join("")}
           </div>
         </div>`
    : "";

  const subScheduleHtml = rs.sub_schedule_note
    ? `<div class="drawer-sub-note"><strong>Multi-Sleeve Timing:</strong> ${renderRichText(rs.sub_schedule_note)}</div>`
    : "";

  const rulesCard = `
    <div class="drawer-section drawer-rules-card" id="${p}-strategy-rules">
      <div class="drawer-section-head">
        <h4>Strategy Explanation &amp; Trading Rules</h4>
        <span class="badge">${escapeHtml(s.meta_v2?.family_label || s.category || "Strategy")}</span>
      </div>
      <p class="drawer-thesis">${renderRichText(guide.thesis || s.description || "Systematic long-only strategy.")}</p>
      <div class="drawer-meta-line">
        <span class="drawer-meta-tag">Eligible Universe</span>
        <span>${renderRichText(guide.universe || "PIT S&P 500 liquid US equities / live tactical ETFs.")}</span>
      </div>
      ${formulasHtml}
      ${
        rulesHtml
          ? `<div class="drawer-subhead">Entry, Filtering &amp; Ranking Rules</div>
             <ol class="drawer-rule-list">${rulesHtml}</ol>`
          : ""
      }
      <div class="drawer-rules-subgrid">
        <div class="drawer-rule-box">
          <div class="drawer-subhead">Weighting &amp; Position Sizing</div>
          <p>${renderRichText(guide.weighting_rules || "Long-only constrained portfolio weights summing ≤ 100%.")}</p>
        </div>
        <div class="drawer-rule-box">
          <div class="drawer-subhead">Risk Controls &amp; Exit Gates</div>
          <p>${renderRichText(guide.risk_and_exit_rules || "Strictly causal signals (data ≤ t), t+1 open execution, uninvested cash earns 3M T-bills.")}</p>
        </div>
      </div>
      ${paramsHtml}
    </div>`;

  const scheduleCard = `
    <div class="drawer-section drawer-schedule-card" id="${p}-rebalance-schedule">
      <div class="drawer-section-head">
        <h4>Rebalancing Frequency &amp; Exact Timing</h4>
        <span class="badge badge-freq">${escapeHtml(freqLabel)} (${escapeHtml(freqCode)})</span>
      </div>
      <div class="drawer-schedule-grid">
        <div class="drawer-sched-item">
          <div class="sched-label">Rebalancing Frequency</div>
          <div class="sched-val">${escapeHtml(freqLabel)} <span class="mono txt-muted">(${escapeHtml(freqCode)})</span></div>
          <div class="sched-sub">${escapeHtml(rs.calendar_rule || "Standard US trading calendar schedule")}</div>
        </div>
        <div class="drawer-sched-item">
          <div class="sched-label">Signal Observation Time Point</div>
          <div class="sched-val">${escapeHtml(rs.signal_time_point || "Rebalance trading day at 16:00 ET (US Market Close)")}</div>
          <div class="sched-sub">Strictly causal — uses only prices &amp; filings available ≤ t</div>
        </div>
        <div class="drawer-sched-item">
          <div class="sched-label">Trade Execution Time Point</div>
          <div class="sched-val">${escapeHtml(rs.execution_time_point || "Next US trading day (t+1) at 09:30 ET (US Market Open)")}</div>
          <div class="sched-sub">Includes commission, slippage &amp; square-root market impact</div>
        </div>
        <div class="drawer-sched-item">
          <div class="sched-label">Drift Band &amp; Portfolio Caps</div>
          <div class="sched-val">${escapeHtml(driftText)}</div>
          <div class="sched-sub">${escapeHtml(capsText)}</div>
        </div>
        <div class="drawer-sched-item">
          <div class="sched-label">Latest Rebalance Signal Date</div>
          <div class="sched-val mono">${escapeHtml(rs.last_rebalance_date || "—")} <span class="txt-muted">16:00 ET</span></div>
          <div class="sched-sub">${escapeHtml(rs.holding_cadence || "Scheduled holding period")}</div>
        </div>
        <div class="drawer-sched-item">
          <div class="sched-label">Next Scheduled Window</div>
          <div class="sched-val">${escapeHtml(rs.next_rebalance_hint || "Next scheduled trading close → t+1 09:30 ET open")}</div>
          <div class="sched-sub">All timestamps anchored to US Eastern Time (NYSE / Nasdaq)</div>
        </div>
      </div>
      ${subScheduleHtml}
    </div>`;

  const hasDiagnostics = Boolean(guide.diagnostics);
  const includeDiag = options?.includeDiagnostics !== false;
  const includeSib = options?.includeSiblings !== false;

  const prosList = Array.isArray(pb.strengths) ? pb.strengths : [];
  const consList = Array.isArray(pb.implementation_risks) ? pb.implementation_risks : [];
  const fallbackProsConsHtml =
    !hasDiagnostics && (prosList.length || consList.length)
      ? `<div class="drawer-section pb-proscons-card">
           <div class="drawer-section-head">
             <h4>Strengths &amp; Implementation Risks</h4>
             <span class="badge">Design Trade-Offs</span>
           </div>
           <div class="pb-proscons-grid">
             <div class="pb-pc-box pb-pc-pos">
               <div class="drawer-subhead">What the Design Attempts</div>
               <ul>${prosList.map((t) => `<li>${renderRichText(t)}</li>`).join("")}</ul>
             </div>
             <div class="pb-pc-box pb-pc-warn">
               <div class="drawer-subhead">What Needs Monitoring</div>
               <ul>${consList.map((t) => `<li>${renderRichText(t)}</li>`).join("")}</ul>
             </div>
           </div>
         </div>`
      : "";

  const diagHtml = hasDiagnostics && includeDiag ? buildDiagnosticNotesHtml(s, idPrefix) : "";
  const siblingHtml = includeSib ? buildSiblingMatrixHtml(s, siblings) : "";
  const showEnhancedBlocks = Boolean(guide.playbook_ui);

  if (layout === "two-col") {
    return `
      ${diagHtml}
      ${showEnhancedBlocks ? heroCard : ""}
      ${showEnhancedBlocks ? decisionTreeHtml : ""}
      ${showEnhancedBlocks ? instrumentsHtml : ""}
      <div class="dd-guide-grid">${rulesCard}${scheduleCard}</div>
      ${showEnhancedBlocks ? fallbackProsConsHtml : ""}
      ${showEnhancedBlocks ? siblingHtml : ""}`;
  }
  return `${diagHtml}${rulesCard}${scheduleCard}`;
}

function diagStatusBadgeClass(status) {
  const k = String(status || "").toLowerCase();
  if (k === "pass") return "badge-pass";
  if (k === "fail") return "badge-fail";
  return "badge-warn";
}

/**
 * Render the Research Diagnostic Notes & Empirical Validation Verdict card.
 * Replaces generic Strengths & Implementation Risks with strategy-specific
 * economic prose + live 10 bps friction, post-tax CAGR, worst stress regime,
 * and WFO / Bootstrap / Anti-Leakage telemetry.
 */
export function buildDiagnosticNotesHtml(s, idPrefix = "dd", opts = {}) {
  const diag = s?.strategy_guide?.diagnostics;
  if (!diag || typeof diag !== "object") return "";
  const p = escapeHtml(idPrefix);
  const f = diag.friction || {};
  const ws = diag.worst_stress || {};
  const st = diag.stability || {};

  const beTxt =
    f.breakeven_bps_vs_spy === null || f.breakeven_bps_vs_spy === undefined
      ? "Below SPY at 5 bp"
      : Number(f.breakeven_bps_vs_spy) >= 50
        ? ">50 bp vs SPY"
        : `${fmtNum(f.breakeven_bps_vs_spy, 1)} bp vs SPY`;
  const dragTxt =
    f.drag_5_to_10_bps !== null && f.drag_5_to_10_bps !== undefined
      ? `−${fmtNum(f.drag_5_to_10_bps, 0)} bp drag`
      : "";

  const stressSubParts = [];
  if (ws.spy_dd_pct !== null && ws.spy_dd_pct !== undefined) {
    stressSubParts.push(`SPY ${fmtPct(ws.spy_dd_pct, 1)}`);
  }
  if (ws.worst_year_pct !== null && ws.worst_year_pct !== undefined) {
    stressSubParts.push(`Worst Yr ${fmtPct(ws.worst_year_pct, 1)}`);
  }
  if (ws.max_recovery_days !== null && ws.max_recovery_days !== undefined) {
    stressSubParts.push(`Rec ${ws.max_recovery_days}d`);
  }

  const wfoMain =
    st.wfo_oos_sharpe !== null && st.wfo_oos_sharpe !== undefined
      ? `WFO OOS SR ${fmtNum(st.wfo_oos_sharpe, 2)}`
      : "Fixed-Rule Spec";
  const bootTxt =
    st.boot_sharpe_ci && st.boot_sharpe_ci.p05 !== undefined
      ? `Boot 90% SR [${fmtNum(st.boot_sharpe_ci.p05, 2)}..${fmtNum(st.boot_sharpe_ci.p95, 2)}]`
      : st.leakage_passed !== false
        ? "5/5 Anti-Leakage PASS"
        : "Check Anti-Leakage";

  const caveatHtml =
    !opts.hideCaveat && st.pre_inception_caveat
      ? `<div class="dd-diag-caveat"><strong>Active-History Caveat:</strong> ${escapeHtml(st.pre_inception_caveat)}</div>`
      : "";

  return `
    <div class="drawer-section dd-diag-card" id="${p}-diagnostics-card">
      <div class="drawer-section-head">
        <div>
          <h4>Research Diagnostic Notes &amp; Validation Verdict</h4>
          <div class="dd-diag-summary">${escapeHtml(diag.verdict_summary || "")}</div>
        </div>
        <span class="badge ${diagStatusBadgeClass(diag.overall_status)}">${escapeHtml(diag.overall_label || "Verified")}</span>
      </div>

      <div class="dd-diag-prose-grid">
        <div class="dd-diag-box dd-diag-pos">
          <div class="drawer-subhead">Why It Works</div>
          <p>${renderRichText(diag.why_it_works || "")}</p>
        </div>
        <div class="dd-diag-box dd-diag-warn">
          <div class="drawer-subhead">Worst Failure Mode</div>
          <p>${renderRichText(diag.worst_failure_mode || "")}</p>
        </div>
      </div>

      <div class="dd-diag-metrics">
        <div class="dd-diag-tile">
          <div class="dd-diag-tile-top">
            <span class="sched-label">10 bps Friction (Full Cycle)</span>
            <span class="badge ${diagStatusBadgeClass(f.status)}">${escapeHtml(f.status === "pass" ? "PASS" : f.status === "fail" ? "FRAGILE" : "WATCH")}</span>
          </div>
          <div class="dd-diag-tile-val mono">${f.cagr_10bp !== null && f.cagr_10bp !== undefined ? fmtPct(f.cagr_10bp, 2) : "—"} <span class="dd-diag-dim">Cal ${fmtNum(f.calmar_10bp, 2)}</span></div>
          <div class="dd-diag-tile-sub mono">${escapeHtml(beTxt)}${dragTxt ? ` · ${escapeHtml(dragTxt)}` : ""}</div>
        </div>

        <div class="dd-diag-tile">
          <div class="dd-diag-tile-top">
            <span class="sched-label">Est. Post-Tax CAGR (Full)</span>
            <span class="badge">US ST/LT</span>
          </div>
          <div class="dd-diag-tile-val mono">${f.post_tax_cagr_5bp !== null && f.post_tax_cagr_5bp !== undefined ? fmtPct(f.post_tax_cagr_5bp, 2) : "—"}</div>
          <div class="dd-diag-tile-sub mono">TO ${fmtPct(f.ann_turnover_pct, 0)}/yr · Hold ${fmtNum(f.avg_hold_days, 0)}d</div>
        </div>

        <div class="dd-diag-tile">
          <div class="dd-diag-tile-top">
            <span class="sched-label">Worst Active Stress</span>
            <span class="badge badge-warn">Regime</span>
          </div>
          <div class="dd-diag-tile-val mono txt-neg">${ws.regime_dd_pct !== null && ws.regime_dd_pct !== undefined ? fmtPct(ws.regime_dd_pct, 1) : fmtPct(ws.max_dd_pct, 1)} <span class="dd-diag-dim">${escapeHtml(ws.regime_label || "Full Cycle")}</span></div>
          <div class="dd-diag-tile-sub mono">${escapeHtml(stressSubParts.join(" · ") || "—")}</div>
        </div>

        <div class="dd-diag-tile">
          <div class="dd-diag-tile-top">
            <span class="sched-label">Stability &amp; Causality</span>
            <span class="badge ${diagStatusBadgeClass(st.status)}">${st.leakage_passed !== false ? "5/5 PASS" : "CHECK"}</span>
          </div>
          <div class="dd-diag-tile-val mono">${escapeHtml(wfoMain)}</div>
          <div class="dd-diag-tile-sub mono">${escapeHtml(bootTxt)}</div>
        </div>
      </div>

      ${caveatHtml}
    </div>`;
}

/**
 * Build the family peer comparison matrix ("Which Strategy Fits Which Objective?").
 */
export function buildSiblingMatrixHtml(s, siblings = []) {
  const sibRows = (siblings || [])
    .map(
      (sib) => `<tr class="${sib.sid === s.strategy_id ? "pb-row-active" : ""}">
        <td>
          ${
            sib.sid === s.strategy_id
              ? `<strong>${escapeHtml(sib.label)}</strong> <span class="badge badge-pass">Current</span>`
              : `<button type="button" class="pb-sib-link" data-dd-switch="${escapeHtml(sib.sid)}">${escapeHtml(sib.label)} →</button>`
          }
        </td>
        <td>${escapeHtml(sib.fitLabel || "—")}</td>
        <td class="num mono">${fmtPct(sib.cagr)}</td>
        <td class="num mono">${fmtNum(sib.sharpe, 2)}</td>
        <td class="num mono txt-neg">${fmtPct(sib.maxDd, 1)}</td>
        <td class="num mono">${fmtPct(sib.turnover, 0)}/yr</td>
      </tr>`
    )
    .join("");
  if (!sibRows || siblings.length <= 1) return "";
  return `<div class="card pb-sib-card">
       <div class="card-header">
         <div>
           <h4 class="card-title">Which Strategy Fits Which Objective?</h4>
           <div class="card-subtitle">Net backtest metrics across peer strategies in the same risk tier (click any peer to switch)</div>
         </div>
         <span class="swipe-hint">← Swipe table →</span>
       </div>
       <div class="table-wrap">
         <table class="pb-table">
           <thead><tr><th>Strategy</th><th>Objective / Best Fit</th><th class="num">CAGR</th><th class="num">Sharpe</th><th class="num">MaxDD</th><th class="num">Turnover</th></tr></thead>
           <tbody>${sibRows}</tbody>
         </table>
       </div>
     </div>`;
}

/**
 * Resolve clean Sector / ETF Asset-Class allocation slices from strategy details.
 */
export function buildAllocationEntries(s) {
  const secRaw = s?.sector_allocation;
  if (Array.isArray(secRaw) && secRaw.length) {
    const agg = new Map();
    const holdings = s.latest_holdings || [];
    const otherHoldings = holdings.filter((h) => !h.sector || h.sector === "Other" || h.sector === "Unknown");
    for (const row of secRaw) {
      const label = row?.sector || "Other";
      const wt = Number(row?.weight_pct ?? row?.weight ?? 0);
      if (!(wt > 0.05)) continue;
      if (label === "Other" && otherHoldings.length) {
        let accounted = 0;
        for (const oh of otherHoldings) {
          const ohW = Number(oh.weight_pct || 0);
          if (ohW <= 0.05) continue;
          const etfLbl = formatSectorLabel(oh.ticker, oh.sector);
          agg.set(etfLbl, (agg.get(etfLbl) || 0) + ohW);
          accounted += ohW;
        }
        const rem = wt - accounted;
        if (rem > 0.25) agg.set("Tactical ETFs / Cash", (agg.get("Tactical ETFs / Cash") || 0) + rem);
      } else {
        agg.set(label, (agg.get(label) || 0) + wt);
      }
    }
    return [...agg.entries()].filter(([, w]) => w > 0.05).sort((a, b) => b[1] - a[1]);
  }
  if (secRaw && typeof secRaw === "object") {
    return Object.entries(secRaw)
      .map(([k, v]) => [k, Number(v)])
      .filter(([, w]) => w > 0.05)
      .sort((a, b) => b[1] - a[1]);
  }
  return [];
}
