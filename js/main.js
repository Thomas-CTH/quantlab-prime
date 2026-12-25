/* QuantLab Prime — Application Entrypoint, Event Wiring, Hash Routing & Popovers */

import {
  STATE,
  STORE,
  getViewportTier,
  loadCoreBundle,
  parseUrlHash,
  syncUrlHash,
} from "./state.js";
import { METRIC_HELP, escapeHtml } from "./metrics.js";
import { resizeVisibleCharts, waitForPlotly } from "./charts.js";
import { renderDecisionHub } from "./decision_hub.js";
import { closeStrategyDrawer, openStrategyDrawer, renderDrawerContent } from "./drawer.js";
import {
  downloadBlotterCsv,
  handleCustomRun,
  loadLiveBlotter,
  renderAuditTab,
  renderBenchmarkTable,
  renderRunnerDynamicParams,
  renderToolsTab,
} from "./audit_tools.js";

let _lastTier = getViewportTier();
let _resizeTimer = null;

function getCallbacks() {
  return {
    onInspect: (sid) => openStrategyDrawer(sid, getCallbacks(), true),
    onTogglePin: (sid) => {
      const idx = STATE.pinned.indexOf(sid);
      if (idx >= 0) {
        STATE.pinned.splice(idx, 1);
        if (STATE.pinned.length < 2) STATE.showBlend = false;
      } else if (STATE.pinned.length < 4) {
        STATE.pinned.push(sid);
      } else {
        STATE.pinned.shift();
        STATE.pinned.push(sid);
      }
      renderDecisionHub(getCallbacks());
    },
    onClearPins: () => {
      STATE.pinned = [];
      STATE.showBlend = false;
      renderDecisionHub(getCallbacks());
    },
    onToggleBlend: () => {
      STATE.showBlend = !STATE.showBlend;
      renderDecisionHub(getCallbacks());
    },
    onShowAll: () => {
      STATE.cohort = "all";
      Object.keys(STATE.chips).forEach((k) => { STATE.chips[k] = false; });
      renderDecisionHub(getCallbacks());
    },
    onResetFilters: () => {
      STATE.cohort = "family_leaders";
      Object.keys(STATE.chips).forEach((k) => { STATE.chips[k] = false; });
      renderDecisionHub(getCallbacks());
    },
    onPreviewBestBlend: () => {
      STATE.cohort = "family_leaders";
      Object.keys(STATE.chips).forEach((k) => { STATE.chips[k] = false; });
      STATE.pinned = ["core_sy_taa_overlay", "hybrid_compounder_3x_rotation"];
      STATE.showBlend = true;
      renderDecisionHub(getCallbacks());
    },
    onOpenInBlotter: (sid) => {
      switchTab("tools");
      const sel = document.getElementById("blotter-strategy");
      if (sel) {
        sel.value = sid;
        loadLiveBlotter();
      }
    },
  };
}

function switchTab(tab, pushHash = true) {
  STATE.tab = tab;
  document.querySelectorAll(".tab-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.tab === tab)
  );
  document.querySelectorAll(".tab-panel").forEach((p) =>
    p.classList.toggle("active", p.id === `tab-${tab}`)
  );
  if (pushHash) syncUrlHash(false);
  renderActiveTab();
}

async function renderActiveTab() {
  const cbs = getCallbacks();
  if (STATE.tab === "decision") {
    renderDecisionHub(cbs);
  } else if (STATE.tab === "audit") {
    await renderAuditTab(cbs.onInspect);
  } else if (STATE.tab === "tools") {
    await renderToolsTab();
  }
  setTimeout(resizeVisibleCharts, 40);
}

function hydrateHeader() {
  const core = STORE.core;
  const dates = core.series_meta.dates;
  const nStrats = Object.keys(core.strategies).length;
  const nDays = dates.length;
  const sub = document.getElementById("brand-subtitle");
  if (sub) {
    sub.textContent = `${nStrats} Strategies • ${dates[0]} → ${dates[nDays - 1]} (${nDays.toLocaleString()} trading days)`;
  }

  const leakAll = Boolean(core.leakage_summary?.all_passed);
  const bLeak = document.getElementById("badge-leakage");
  if (bLeak) {
    bLeak.className = `badge ${leakAll ? "badge-pass" : "badge-fail"}`;
    bLeak.textContent = leakAll
      ? `Anti-Leakage: ${core.leakage_summary.n_strategies_audited}/${core.leakage_summary.n_strategies_audited} PASS`
      : "Anti-Leakage: CHECK";
  }

  const bMode = document.getElementById("badge-mode");
  if (bMode) {
    bMode.textContent = STORE.staticMode ? "Static Pages (Fast Split)" : "Local Engine Connected";
  }

  const foot = document.getElementById("footer-meta");
  if (foot) {
    foot.textContent = `Execution: ${core.config?.execution_price || "next_open"} • Comm ${core.config?.commission_bps ?? 1}bp + Slip ${core.config?.slippage_bps ?? 4}bp • Regimes: lagged t-1 (${core.series_meta?.regime_schema?.vol_source || "vix_daily"})`;
  }
}

function bindGlobalPopovers() {
  let activePop = null;
  const closePop = () => {
    if (activePop) {
      activePop.remove();
      activePop = null;
    }
  };
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".help-btn");
    if (!btn) {
      if (!e.target.closest(".help-popover")) closePop();
      return;
    }
    e.stopPropagation();
    const key = btn.dataset.help;
    const text = METRIC_HELP[key];
    if (!text) return;
    if (activePop && activePop.dataset.key === key) {
      closePop();
      return;
    }
    closePop();
    const pop = document.createElement("div");
    pop.className = "help-popover";
    pop.dataset.key = key;
    pop.innerHTML = `<div class="help-pop-body">${escapeHtml(text)}</div><button type="button" class="help-pop-close" aria-label="Close">×</button>`;
    document.body.appendChild(pop);
    const rect = btn.getBoundingClientRect();
    const popW = Math.min(290, window.innerWidth - 24);
    pop.style.width = `${popW}px`;
    const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.left - popW / 2 + 10));
    const top = Math.min(window.innerHeight - 130, rect.bottom + 8);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    pop.querySelector(".help-pop-close").addEventListener("click", closePop);
    activePop = pop;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closePop();
      if (STATE.drawerStrategy) closeStrategyDrawer(true);
    }
  });
}

function bindControls() {
  const cbs = getCallbacks();

  // Top nav tabs
  document.querySelectorAll(".tab-btn").forEach((b) =>
    b.addEventListener("click", () => switchTab(b.dataset.tab))
  );

  // Mobile filter drawer toggle
  document.getElementById("mob-filter-toggle")?.addEventListener("click", () => {
    STATE.mobileFiltersOpen = !STATE.mobileFiltersOpen;
    document.getElementById("control-bar-body")?.classList.toggle("mob-open", STATE.mobileFiltersOpen);
  });

  // Window slider
  const slider = document.getElementById("start-year-slider");
  slider?.addEventListener("input", () => {
    STATE.startDateOverride = null;
    STATE.startYear = Number(slider.value);
    syncUrlHash(false);
    renderDecisionHub(cbs);
  });

  // Window presets
  document.querySelectorAll("#year-presets .preset-btn").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.date) {
        STATE.startDateOverride = b.dataset.date;
        STATE.startYear = parseInt(b.dataset.date.slice(0, 4), 10);
      } else {
        STATE.startDateOverride = null;
        STATE.startYear = Number(b.dataset.year);
        if (STATE.startYear === 2000 && STATE.cohort === "family_leaders") {
          STATE.includeLate = false;
        }
      }
      syncUrlHash(false);
      renderDecisionHub(cbs);
    })
  );

  // Late-starter opt-in checkbox
  document.getElementById("include-late-toggle")?.addEventListener("change", (e) => {
    STATE.includeLate = Boolean(e.target.checked);
    renderDecisionHub(cbs);
  });

  // Cohort segmented toggle
  document.querySelectorAll("#cohort-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.cohort = b.dataset.cohort;
      if (STATE.cohort !== "qualified") {
        Object.keys(STATE.chips).forEach((k) => { STATE.chips[k] = false; });
      }
      renderDecisionHub(cbs);
    })
  );

  // Composite qualification chips
  document.querySelectorAll("#qual-chips .filter-chip").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.chip;
      STATE.chips[k] = !STATE.chips[k];
      STATE.cohort = Object.values(STATE.chips).some(Boolean) ? "qualified" : "family_leaders";
      renderDecisionHub(cbs);
    })
  );

  // One-click strict Triple-Win preset
  document.getElementById("btn-strict-preset")?.addEventListener("click", () => {
    STATE.chips.beatSpyCagr = true;
    STATE.chips.beatQqqCagr = true;
    STATE.chips.beatSpySh = true;
    STATE.chips.beatQqqSh = true;
    STATE.chips.beatSpyDd = true;
    STATE.chips.beatQqqDd = true;
    STATE.chips.regime50 = false;
    STATE.cohort = "qualified";
    renderDecisionHub(cbs);
  });

  document.getElementById("btn-reset-chips")?.addEventListener("click", cbs.onResetFilters);

  // Chart mode & scale toggles
  document.querySelectorAll("#eq-mode-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.eqMode = b.dataset.mode;
      document.querySelectorAll("#eq-mode-toggle .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderDecisionHub(cbs);
    })
  );
  document.querySelectorAll("#scale-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.eqScale = b.dataset.scale;
      document.querySelectorAll("#scale-toggle .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderDecisionHub(cbs);
    })
  );

  // Regime Matrix view & metric toggles
  document.querySelectorAll("#matrix-view-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.matrixView = b.dataset.view;
      document.querySelectorAll("#matrix-view-toggle .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderDecisionHub(cbs);
    })
  );
  document.querySelectorAll("#matrix-metric-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.matrixMetric = b.dataset.metric;
      document.querySelectorAll("#matrix-metric-toggle .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderDecisionHub(cbs);
    })
  );

  // Audit tab benchmark toggle
  document.querySelectorAll("#bm-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.bmBench = b.dataset.bench;
      renderBenchmarkTable();
    })
  );

  // Drawer close controls
  document.getElementById("drawer-close-btn")?.addEventListener("click", () => closeStrategyDrawer(true));
  document.getElementById("drawer-backdrop")?.addEventListener("click", () => closeStrategyDrawer(true));

  // Browser Back/Forward hash sync
  window.addEventListener("popstate", () => {
    const prevDrawer = STATE.drawerStrategy;
    parseUrlHash();
    switchTab(STATE.tab, false);
    if (STATE.drawerStrategy && STATE.drawerStrategy !== prevDrawer) {
      openStrategyDrawer(STATE.drawerStrategy, getCallbacks(), false);
    } else if (!STATE.drawerStrategy && prevDrawer) {
      closeStrategyDrawer(false);
    }
  });

  // Blotter & Runner controls
  document.getElementById("blotter-strategy")?.addEventListener("change", loadLiveBlotter);
  document.getElementById("blotter-refresh-btn")?.addEventListener("click", loadLiveBlotter);
  document.getElementById("blotter-csv-btn")?.addEventListener("click", downloadBlotterCsv);
  document.getElementById("run-strategy")?.addEventListener("change", (e) => renderRunnerDynamicParams(e.target.value));
  document.getElementById("runner-form")?.addEventListener("submit", handleCustomRun);

  // Responsive resize relayout (Bug 5 FIXED: re-renders active tab on tier change!)
  window.addEventListener("resize", () => {
    clearTimeout(_resizeTimer);
    _resizeTimer = setTimeout(() => {
      const nextTier = getViewportTier();
      if (nextTier !== _lastTier) {
        _lastTier = nextTier;
        renderActiveTab();
        if (STATE.drawerStrategy) renderDrawerContent(STATE.drawerStrategy, getCallbacks());
      } else {
        resizeVisibleCharts();
      }
    }, 150);
  });
}

async function init() {
  try {
    await Promise.all([loadCoreBundle(), waitForPlotly()]);
    parseUrlHash();
    hydrateHeader();
    bindGlobalPopovers();
    bindControls();
    switchTab(STATE.tab, false);
    if (STATE.drawerStrategy) {
      openStrategyDrawer(STATE.drawerStrategy, getCallbacks(), false);
    }
    const overlay = document.getElementById("loading-overlay");
    if (overlay) overlay.style.display = "none";
  } catch (err) {
    const overlay = document.getElementById("loading-overlay");
    if (overlay) {
      overlay.innerHTML = `<div class="callout callout-warn" style="max-width:520px;"><strong>Failed to initialize QuantLab Prime:</strong> ${escapeHtml(err.message)}</div>`;
    }
  }
}

window.addEventListener("DOMContentLoaded", init);
