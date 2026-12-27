/* QuantLab Prime — Application Entrypoint, Event Wiring, Hash Routing & Popovers */

import {
  STATE,
  STORE,
  ensureDetailsBundle,
  getViewportTier,
  loadCoreBundle,
  parseUrlHash,
  syncUrlHash,
} from "./state.js";
import { METRIC_HELP, escapeHtml } from "./metrics.js";
import { resizeVisibleCharts, waitForPlotly } from "./charts.js";
import { renderDecisionHub } from "./decision_hub.js";
import { closeStrategyDrawer, openStrategyDrawer, renderDrawerContent } from "./drawer.js";
import { renderDeepDiveTab } from "./deep_dive.js";
import {
  copyBlotterTicket,
  downloadBlotterCsv,
  handleCustomRun,
  loadLiveBlotter,
  populateRunnerSelect,
  renderAuditTab,
  renderBenchmarkTable,
  renderCorrelationChart,
  renderRunnerDynamicParams,
  renderToolsTab,
  resetRunnerDefaults,
} from "./audit_tools.js";

let _lastTier = getViewportTier();
let _resizeTimer = null;
let _capitalTimer = null;

function getCallbacks() {
  return {
    onInspect: (sid) => openStrategyDrawer(sid, getCallbacks(), true),
    onOpenInDeepDive: (sid) => {
      STATE.deepDiveStrategy = sid;
      switchTab("deepdive", true);
    },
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
      STATE.searchQuery = "";
      Object.keys(STATE.chips).forEach((k) => { STATE.chips[k] = false; });
      renderDecisionHub(getCallbacks());
    },
    onResetFilters: () => {
      STATE.cohort = "family_leaders";
      STATE.searchQuery = "";
      Object.keys(STATE.chips).forEach((k) => { STATE.chips[k] = false; });
      renderDecisionHub(getCallbacks());
    },
    onPreviewBestBlend: () => {
      STATE.cohort = "family_leaders";
      STATE.searchQuery = "";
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
    onOpenInRunner: async (sid) => {
      await switchTab("tools");
      if (!STORE.staticMode) {
        await ensureDetailsBundle();
        populateRunnerSelect(sid);
        document.getElementById("sec-runner")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
  };
}

async function switchTab(tab, pushHash = true) {
  const changed = STATE.tab !== tab;
  STATE.tab = tab;
  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll(".tab-panel").forEach((p) =>
    p.classList.toggle("active", p.id === `tab-${tab}`)
  );
  if (changed) {
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (pushHash) syncUrlHash(false);
  await renderActiveTab();
}

async function renderActiveTab() {
  const cbs = getCallbacks();
  if (STATE.tab === "decision") {
    renderDecisionHub(cbs);
  } else if (STATE.tab === "deepdive") {
    await renderDeepDiveTab(cbs);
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
    bMode.textContent = STORE.staticMode ? "Static Pages" : "Local Engine Live";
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
    const tag = (e.target?.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select";

    if (e.key === "Escape") {
      closePop();
      if (STATE.drawerStrategy) {
        closeStrategyDrawer(true);
      } else if (STATE.searchQuery) {
        STATE.searchQuery = "";
        renderDecisionHub(getCallbacks());
      }
      return;
    }

    // "/" quick-focuses strategy search on Decision Hub
    if (e.key === "/" && !typing && STATE.tab === "decision" && !STATE.drawerStrategy) {
      e.preventDefault();
      if (getViewportTier() === "phone" && !STATE.mobileFiltersOpen) {
        STATE.mobileFiltersOpen = true;
        document.getElementById("control-bar-body")?.classList.add("mob-open");
      }
      document.getElementById("strategy-search-input")?.focus();
      return;
    }

    // "[" / "]" step Prev / Next while Strategy Drawer is open or on Strategy Deep Dive tab
    if (!typing) {
      if (STATE.drawerStrategy) {
        if (e.key === "[") document.getElementById("drawer-prev-btn")?.click();
        else if (e.key === "]") document.getElementById("drawer-next-btn")?.click();
      } else if (STATE.tab === "deepdive") {
        if (e.key === "[") document.getElementById("dd-prev-btn")?.click();
        else if (e.key === "]") document.getElementById("dd-next-btn")?.click();
      }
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
  const mobToggle = document.getElementById("mob-filter-toggle");
  mobToggle?.addEventListener("click", () => {
    STATE.mobileFiltersOpen = !STATE.mobileFiltersOpen;
    document.getElementById("control-bar-body")?.classList.toggle("mob-open", STATE.mobileFiltersOpen);
    mobToggle.setAttribute("aria-expanded", STATE.mobileFiltersOpen ? "true" : "false");
    const caret = document.getElementById("mob-filter-caret");
    if (caret) caret.textContent = STATE.mobileFiltersOpen ? "▴" : "▾";
  });

  // Quick search input
  const searchInput = document.getElementById("strategy-search-input");
  searchInput?.addEventListener("input", () => {
    STATE.searchQuery = searchInput.value;
    renderDecisionHub(cbs);
  });
  document.getElementById("strategy-search-clear")?.addEventListener("click", () => {
    STATE.searchQuery = "";
    renderDecisionHub(cbs);
    searchInput?.focus();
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
      STATE.searchQuery = "";
      if (STATE.cohort !== "qualified") {
        Object.keys(STATE.chips).forEach((k) => { STATE.chips[k] = false; });
      }
      renderDecisionHub(cbs);
    })
  );

  // Composite qualification chips
  document.querySelectorAll("#qual-chips .filter-chip[data-chip]").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.chip;
      STATE.chips[k] = !STATE.chips[k];
      STATE.cohort = Object.values(STATE.chips).some(Boolean) ? "qualified" : "family_leaders";
      renderDecisionHub(cbs);
    })
  );

  // One-click strict Triple-Win preset (toggles cleanly on/off)
  document.getElementById("btn-strict-preset")?.addEventListener("click", () => {
    const alreadyStrict =
      STATE.chips.beatSpyCagr &&
      STATE.chips.beatQqqCagr &&
      STATE.chips.beatSpySh &&
      STATE.chips.beatQqqSh &&
      STATE.chips.beatSpyDd &&
      STATE.chips.beatQqqDd;
    if (alreadyStrict) {
      cbs.onResetFilters();
      return;
    }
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

  // Audit tab benchmark & correlation scope toggles
  document.querySelectorAll("#bm-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.bmBench = b.dataset.bench;
      renderBenchmarkTable();
    })
  );
  document.querySelectorAll("#corr-scope-toggle .seg-btn").forEach((b) =>
    b.addEventListener("click", () => {
      STATE.corrScope = b.dataset.scope;
      renderCorrelationChart();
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

  // Blotter controls (instant debounced capital updates + preset buttons + Copy Ticket)
  document.getElementById("blotter-strategy")?.addEventListener("change", loadLiveBlotter);
  document.getElementById("blotter-capital")?.addEventListener("input", () => {
    clearTimeout(_capitalTimer);
    _capitalTimer = setTimeout(loadLiveBlotter, 180);
  });
  document.querySelectorAll("#blotter-cap-presets .preset-btn").forEach((b) =>
    b.addEventListener("click", () => {
      const inp = document.getElementById("blotter-capital");
      if (inp) inp.value = b.dataset.cap;
      loadLiveBlotter();
    })
  );
  document.getElementById("blotter-copy-btn")?.addEventListener("click", (e) => copyBlotterTicket(e.currentTarget));
  document.getElementById("blotter-csv-btn")?.addEventListener("click", downloadBlotterCsv);

  // Custom Runner controls
  document.getElementById("run-strategy")?.addEventListener("change", (e) => renderRunnerDynamicParams(e.target.value));
  document.getElementById("runner-form")?.addEventListener("submit", handleCustomRun);
  document.getElementById("run-reset-btn")?.addEventListener("click", resetRunnerDefaults);
  document.querySelectorAll("#runner-date-presets .preset-btn").forEach((b) =>
    b.addEventListener("click", () => {
      const startEl = document.getElementById("run-start");
      if (startEl) startEl.value = b.dataset.runStart;
      document.querySelectorAll("#runner-date-presets .preset-btn").forEach((x) => x.classList.toggle("active", x === b));
    })
  );

  // Responsive resize relayout (re-renders active tab on tier change)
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
    await switchTab(STATE.tab, false);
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
