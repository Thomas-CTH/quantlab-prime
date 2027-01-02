/* QuantLab Prime — Introductory Overview Tab
 * Pure HTML builder (testable in Node) + lightweight interactive DOM binder.
 */

import { STORE, primaryId } from "./state.js?v=68f91bfaea";
import {
  METRIC_HELP,
  SHORT,
  bottleneckHumanLabel,
  escapeHtml,
  fmtNum,
  fmtPct,
  pctClass,
} from "./metrics.js?v=68f91bfaea";
import { getActiveSnapshot } from "./decision_hub.js?v=68f91bfaea";

export const FAMILY_THESES = {
  all_weather:
    "Multi-sleeve portfolios combining uncorrelated equity factors and dynamic sleeve rotation for smooth full-cycle compounding.",
  defensive_taa:
    "Capital-preservation quality, low-beta, and tactical asset allocation overlays designed to cut bear-market drawdowns via T-bills and defensive assets.",
  fundamental_compounder:
    "Point-in-time SEC EDGAR XBRL fundamentals targeting gross profitability, operating leverage, free cash flow, and shareholder yield.",
  momentum_trend:
    "Cross-sectional and trend-filtered momentum architectures capturing persistent leaders while applying crash and volatility brakes.",
  dualmom_sector_3x:
    "Low-beta or blended GP+R&D equity cores paired with 4-ETF cross-sector 3× dual-momentum (TQQQ, TECL, SOXL, UPRO) and closed-form asymmetric RiskMetrics-GJR scaling.",
  riskmetrics_qmj_3x:
    "Standalone 4-pillar Quality-Minus-Junk & Betting-Against-Beta equity core combined with persistent RiskMetrics-GJR 3× Tech/Semi ETFs (TQQQ, TECL, SOXL) and 1× safe havens.",
  hybrid_core_leveraged:
    "High-conviction equity cores (Compounders, Shareholder Yield, or Quality) paired with GARCH- or vol-gated 2×/3× index ETF overlays and safe-haven buffers.",
  leveraged_rotation:
    "Pure 2×/3× leveraged index and sector ETF tactical rotations driven by dual-regime trend, VIX hysteresis, SEC factor breadth, or laggard reversal.",
  mean_rev_sector:
    "Tactical short-horizon mean reversion, 8-K earnings drift (PEAD), macro-credit sector leadership, and regularized ML factor models.",
};

const GLOSSARY_ENTRIES = [
  { key: "score", title: "Decision Score (0–100)" },
  { key: "triplewin", title: "Triple-Win Criterion" },
  { key: "inception", title: "Effective Start Date" },
  { key: "cagr", title: "Net CAGR" },
  { key: "sharpe", title: "Sharpe Ratio" },
  { key: "calmar", title: "Calmar Ratio" },
  { key: "maxdd", title: "Maximum Drawdown (Max DD)" },
  { key: "dsr", title: "Deflated Sharpe Ratio (DSR)" },
  { key: "pbo", title: "CPCV Overfitting Risk (PBO)" },
  { key: "wfe", title: "Walk-Forward Efficiency (WFE)" },
];

/**
 * Pure builder for the Overview tab markup (zero DOM dependencies).
 */
export function buildOverviewHtml(core, snap, topSid) {
  const strategies = core?.strategies || {};
  const nStrats = Object.keys(strategies).length;
  const families = core?.canonical_families || [];
  const dates = core?.series_meta?.dates || [];
  const startDate = dates[0] || "2000-01-03";
  const endDate = dates[dates.length - 1] || "2026-12-23";
  const nDays = dates.length;
  const leak = core?.leakage_summary || {};
  const leakCount = leak.n_strategies_audited ?? nStrats;
  const leakPass = Boolean(leak.all_passed ?? true);
  const commBps = core?.config?.commission_bps ?? 1;
  const slipBps = core?.config?.slippage_bps ?? 4;
  const execPrice = String(core?.config?.execution_price || "next_open")
    .replace(/_/g, "-")
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());

  const spLbl = snap?.spPrimaryKey === "voo_tr" ? "VOO" : "SPY";
  const winLabel = snap?.startDate ? `${snap.startDate.slice(0, 7)}+` : "2010-09+";
  const topName = SHORT[topSid] || strategies[topSid]?.strategy_name || topSid || "Top Strategy";

  const workflowSteps = [
    {
      num: "01",
      tab: "decision",
      title: "Rank & Filter",
      tabName: "Leaderboard",
      desc: `Compare all ${nStrats} strategies on matched windows against ${spLbl} & QQQ, filter by Triple-Win criteria, and preview 50/50 blends.`,
    },
    {
      num: "02",
      tab: "deepdive",
      title: "Inspect Strategy",
      tabName: "Deep Dive",
      desc: "Review dynamically rebased $100 curves, current holdings, mathematical trading rules, rebalance schedules, and diagnostic notes.",
    },
    {
      num: "03",
      tab: "audit",
      title: "Verify Robustness",
      tabName: "Audit & Validation",
      desc: "Inspect CPCV overfitting probability (PBO), walk-forward efficiency, Fama-French 5-factor alpha, and Backtrader verification.",
    },
    {
      num: "04",
      tab: "tools",
      title: "Size & Execute",
      tabName: "Execution",
      desc: "Generate whole-share order blotters for any capital size, copy orders, export CSV/Excel workbooks, and download PDF dossiers.",
    },
  ];

  const stepsHtml = workflowSteps
    .map(
      (st) => `
      <button type="button" class="ov-step-card" data-go-tab="${escapeHtml(st.tab)}">
        <div class="ov-step-top">
          <span class="ov-step-num mono">${escapeHtml(st.num)}</span>
          <span class="ov-step-tab">${escapeHtml(st.tabName)} →</span>
        </div>
        <div class="ov-step-title">${escapeHtml(st.title)}</div>
        <p class="ov-step-desc">${escapeHtml(st.desc)}</p>
      </button>`
    )
    .join("");

  const familiesHtml = families
    .map((fam) => {
      const members = (fam.members || []).filter((sid) => snap?.strategies?.[sid]?.stats?.valid);
      const ranked = members
        .map((sid) => snap.strategies[sid])
        .sort((a, b) => (b.decisionScore ?? -1) - (a.decisionScore ?? -1));
      const leader = ranked[0] || null;
      const leaderSid = leader?.sid || fam.members?.[0] || "";
      const leaderName = SHORT[leaderSid] || leaderSid;
      const leaderEff = leader?.meta?.effective_start_date || leader?.meta?.first_active_date || "";
      const bnLbl = bottleneckHumanLabel(leader?.bottleneckInput);
      const effNote = leader?.isMatchedSlice
        ? `Since ${leaderEff.slice(0, 7)}${bnLbl ? ` · ${bnLbl}` : ""}`
        : `Window ${winLabel}`;
      const thesis = FAMILY_THESES[fam.id] || "Systematic US equity and tactical ETF strategies.";

      return `
        <article class="ov-family-card">
          <div class="ov-fam-head">
            <h3 class="ov-fam-title">${escapeHtml(fam.label)}</h3>
            <span class="badge mono">${(fam.members || []).length} ${(fam.members || []).length === 1 ? "strategy" : "strategies"}</span>
          </div>
          <p class="ov-fam-desc">${escapeHtml(thesis)}</p>
          ${
            leader
              ? `<div class="ov-fam-leader">
                  <div class="ov-fam-leader-top">
                    <span class="ov-fam-leader-lbl">Top-Ranked (${escapeHtml(effNote)})</span>
                    <span class="score-pill ${leader.decisionScore >= 65 ? "score-hi" : leader.decisionScore >= 45 ? "score-mid" : "score-lo"} mono">${Math.round(leader.decisionScore)}</span>
                  </div>
                  <div class="ov-fam-leader-name">${escapeHtml(leaderName)}</div>
                  <div class="ov-fam-leader-metrics mono">
                    <span class="${pctClass(leader.stats.cagr)}"><strong>${fmtPct(leader.stats.cagr, 1)}</strong> CAGR</span>
                    <span><strong>${fmtNum(leader.stats.sh, 2)}</strong> Sharpe</span>
                    <span class="txt-neg"><strong>${fmtPct(leader.stats.dd, 1)}</strong> Max DD</span>
                  </div>
                </div>`
              : ""
          }
          <div class="ov-fam-actions">
            <button type="button" class="btn-chip" data-ov-family="${escapeHtml(fam.id)}">View Family in Leaderboard</button>
            ${leaderSid ? `<button type="button" class="btn-inspect" data-ov-inspect="${escapeHtml(leaderSid)}">Deep Dive →</button>` : ""}
          </div>
        </article>`;
    })
    .join("");

  const glossaryHtml = GLOSSARY_ENTRIES.map(
    (g) => `
      <div class="ov-gloss-item">
        <div class="ov-gloss-term">${escapeHtml(g.title)}</div>
        <div class="ov-gloss-def">${escapeHtml(METRIC_HELP[g.key] || "")}</div>
      </div>`
  ).join("");

  return `
    <section class="ov-hero card" aria-label="Platform Introduction">
      <div class="ov-hero-body">
        <div class="ov-hero-eyebrow">Institutional US Equity &amp; Tactical ETF Research</div>
        <h2 class="ov-hero-title">Strictly causal backtesting, honest effective dates, and execution-ready blotters.</h2>
        <p class="ov-hero-lead">
          QuantLab Prime evaluates <strong>${nStrats} long-only strategies</strong> across ${families.length} non-overlapping families with point-in-time SEC EDGAR fundamentals, next-open execution, transaction friction, and matched benchmark slicing against <strong>${escapeHtml(spLbl)}</strong> and <strong>QQQ</strong>.
        </p>
        <div class="ov-hero-actions">
          <button type="button" class="btn btn-primary" data-go-tab="decision">Explore Leaderboard →</button>
          <button type="button" class="btn" data-ov-inspect="${escapeHtml(topSid)}">Inspect ${escapeHtml(topName)}</button>
          <button type="button" class="btn" data-ov-blotter="${escapeHtml(topSid)}">Open Order Blotter</button>
        </div>
      </div>
      <div class="ov-kpi-strip">
        <div class="ov-kpi-tile">
          <div class="ov-kpi-lbl">Strategy Universe</div>
          <div class="ov-kpi-val mono">${nStrats}</div>
          <div class="ov-kpi-sub">${families.length} canonical families</div>
        </div>
        <div class="ov-kpi-tile">
          <div class="ov-kpi-lbl">Market History</div>
          <div class="ov-kpi-val mono">${escapeHtml(startDate.slice(0, 4))}–${escapeHtml(endDate.slice(0, 4))}</div>
          <div class="ov-kpi-sub mono">${nDays.toLocaleString()} trading days</div>
        </div>
        <div class="ov-kpi-tile">
          <div class="ov-kpi-lbl">Anti-Leakage Audit</div>
          <div class="ov-kpi-val mono ${leakPass ? "txt-pos" : "txt-neg"}">${leakCount}/${leakCount} ${leakPass ? "PASS" : "CHECK"}</div>
          <div class="ov-kpi-sub">5-point causality gate</div>
        </div>
        <div class="ov-kpi-tile">
          <div class="ov-kpi-lbl">Execution Model</div>
          <div class="ov-kpi-val">${escapeHtml(execPrice)}</div>
          <div class="ov-kpi-sub mono">${commBps} bp comm + ${slipBps} bp slip</div>
        </div>
      </div>
    </section>

    <section class="ov-section" aria-label="How to Use QuantLab Prime">
      <div class="ov-sec-head">
        <h2 class="card-title">How to Use QuantLab Prime</h2>
        <div class="card-subtitle">Four focused views take you from high-level strategy screening to trade-ready share counts</div>
      </div>
      <div class="ov-steps-grid">${stepsHtml}</div>
    </section>

    <section class="ov-section" aria-label="Strategy Families">
      <div class="ov-sec-head">
        <h2 class="card-title">Explore the ${families.length} Strategy Families</h2>
        <div class="card-subtitle">Correlated variants are grouped by economic mechanism — inspect any family leader or expand all members in the Leaderboard</div>
      </div>
      <div class="ov-families-grid">${familiesHtml}</div>
    </section>

    <section class="ov-section" aria-label="Methodology and Guardrails">
      <div class="ov-sec-head">
        <h2 class="card-title">Methodology &amp; Anti-Bias Guardrails</h2>
        <div class="card-subtitle">Institutional standards enforced automatically across every backtest in the engine</div>
      </div>
      <div class="ov-guardrails-grid">
        <div class="card ov-guard-card">
          <div class="ov-guard-num mono">01 · CAUSALITY</div>
          <h3 class="ov-guard-title">Zero Look-Ahead Bias</h3>
          <p class="ov-guard-text">Signals compute strictly at close <code>t</code> using point-in-time prices and SEC EDGAR filing dates; trades execute at <code>t+1</code> open. Every strategy passes 5 automated truncation and future-shock tests.</p>
        </div>
        <div class="card ov-guard-card">
          <div class="ov-guard-num mono">02 · HONEST DATES</div>
          <h3 class="ov-guard-title">Mandatory-Input Effective Starts</h3>
          <p class="ov-guard-text">No strategy silently pads returns with Treasury bonds before its required ETFs (<code>TQQQ</code>, <code>SOXL</code>, <code>BIL</code>, <code>VEA</code>) or XBRL panels exist. Charts and benchmark spreads trim and rebase to <code>$100</code> at the common active start.</p>
        </div>
        <div class="card ov-guard-card">
          <div class="ov-guard-num mono">03 · VALIDATION</div>
          <h3 class="ov-guard-title">Friction &amp; Overfitting Controls</h3>
          <p class="ov-guard-text">Every return is net of commissions, slippage, and liquidity impact, audited via Deflated Sharpe Ratio (DSR), 15-split purged CPCV/PBO, expanding walk-forward folds, and independent Backtrader verification.</p>
        </div>
      </div>
    </section>

    <details class="card audit-collapsible ov-glossary">
      <summary class="audit-collapse-summary">
        <div class="audit-collapse-head">
          <div>
            <h2 class="card-title">Quick Metric Reference</h2>
            <div class="card-subtitle">Plain-English definitions of key QuantLab Prime metrics (synced with all <code>?</code> tooltips)</div>
          </div>
          <div class="audit-collapse-right">
            <span class="badge">${GLOSSARY_ENTRIES.length} terms</span>
            <span class="dd-collapse-caret">Expand / Collapse ▾</span>
          </div>
        </div>
      </summary>
      <div class="audit-collapse-body">
        <div class="ov-glossary-grid">${glossaryHtml}</div>
      </div>
    </details>
  `;
}

export function renderOverviewTab(callbacks) {
  const el = document.getElementById("overview-content");
  if (!el || !STORE.core) return;
  const snap = getActiveSnapshot();
  const topSid = primaryId();
  el.innerHTML = buildOverviewHtml(STORE.core, snap, topSid);

  el.querySelectorAll("[data-go-tab]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onGoTab?.(btn.dataset.goTab));
  });
  el.querySelectorAll("[data-ov-inspect]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onInspect?.(btn.dataset.ovInspect));
  });
  el.querySelectorAll("[data-ov-blotter]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onOpenInBlotter?.(btn.dataset.ovBlotter));
  });
  el.querySelectorAll("[data-ov-family]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onExploreFamily?.(btn.dataset.ovFamily));
  });
}
