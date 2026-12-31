/* QuantLab Prime — Centralized Reactive State, URL Hash Sync & Lazy Data Loaders */

export const STATE = {
  tab: "overview", // "overview" | "decision" | "deepdive" | "audit" | "tools"
  startYear: 2010,
  startDateOverride: "2010-09-10", // Exact VOO-matched / All-Active default!
  minYear: 2000,
  maxYear: 2025,
  endYear: 2026,
  cohort: "family_leaders", // "family_leaders" | "qualified" | "full_history" | "all"
  includeLate: false,
  chips: {
    beatSpyCagr: false,
    beatQqqCagr: false,
    beatSpySh: false,
    beatQqqSh: false,
    beatSpyDd: false,
    beatQqqDd: false,
    regime50: false,
  },
  eqMode: "equity", // "equity" | "drawdown"
  eqScale: "log", // "log" | "linear"
  benchOverlay: "tr", // "tr" | "all"
  pinned: [], // up to 4 strategy IDs pinned by user
  showBlend: false,
  matrixView: "macro", // "macro" | "rolling3y" | "calendar" | "quant"
  matrixMetric: "triple_both", // "triple_both" | "triple_spy" | "triple_qqq" | "cagr" | "maxdd"
  expandedFamilies: {},
  expandedMobileRows: {},
  sortCol: "decisionScore",
  sortDir: "desc",
  // Strategy Deep Dive Tab state
  deepDiveStrategy: null,
  ddBench: "voo_tr", // "voo_tr" | "sp500_tr" | "nasdaq_tr" | "sp500_eq" | "russell1000_tr"
  ddPerfMode: "equity", // "equity" | "drawdown" | "relative"
  ddPerfScale: "log", // "log" | "linear"
  ddRollingMetric: "sharpe", // "sharpe" | "volatility_pct" | "beta" | "correlation" | "alpha_pct"
  ddRollingBench: "spy", // "spy" | "qqq"
  ddDiagMode: "auto", // "auto" | "exposure" | "turnover" | "positions"
  ddFf5Mode: "betas", // "betas" | "contrib"
  ddParamMetric: "z_sharpe", // "z_sharpe" | "z_cagr"
  ddMobileOptsOpen: false,
  bmBench: "voo_tr", // Matches active #bm-toggle button
  corrScope: "leaders", // "leaders" | "all"
  searchQuery: "",
  auditSort: {
    bench: { col: "cagr_spread_pct", dir: "desc" },
    ff5: { col: "alpha_ann_pct", dir: "desc" },
    dsr: { col: "dsr_pct", dir: "desc" },
  },
  heatmapStrategy: "momentum_12_1",
  wfoFoldStrategy: "momentum_12_1",
  execStrategy: "dual_momentum",
  mobileFiltersOpen: false,
  filtersExpanded: false,
  auditShowAll: {
    bench: false,
    ff5: false,
    dsr: false,
    leakage: false,
  },
};

export const STORE = {
  core: null,
  details: null,
  detailsPromise: null,
  exportsManifest: null,
  exportsManifestPromise: null,
  blotters: null,
  blottersPromise: null,
  dossiers: null,
  staticMode: false,
  windowCache: {},
  renderedTabs: new Set(),
};

export function getViewportTier() {
  const w = typeof window !== "undefined" ? window.innerWidth || 1280 : 1280;
  if (w <= 640) return "phone";
  if (w <= 1024) return "tablet";
  return "desktop";
}

export function primaryId() {
  const top3 = STORE.core?.top_3_strategies || [];
  if (top3.length && STORE.core?.strategies?.[top3[0]]) return top3[0];
  for (const k of [
    "core_sy_taa_overlay",
    "return_stacked_quality_2x",
    "alpha_flagship_composite",
    "composite_holdings",
  ]) {
    if (STORE.core?.strategies?.[k]) return k;
  }
  return Object.keys(STORE.core?.strategies || {})[0];
}

function preferStaticUrls() {
  const host = window.location.hostname || "";
  return host.endsWith("github.io") || window.location.protocol === "file:";
}

async function fetchFirstOk(urls) {
  let lastErr = null;
  for (const url of urls) {
    try {
      const resp = await fetch(url);
      if (resp.ok) {
        const json = await resp.json();
        return { json, url };
      }
      lastErr = new Error(`HTTP ${resp.status} (${url})`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Unable to fetch resource");
}

export async function loadCoreBundle() {
  const urls = preferStaticUrls()
    ? ["./data/study_core.json?v=f9c877fd95", "/api/study/core", "/api/study"]
    : ["/api/study/core", "./data/study_core.json?v=f9c877fd95", "/api/study"];
  const { json, url } = await fetchFirstOk(urls);
  STORE.staticMode = url.includes("./data/");
  STORE.core = json;
  return json;
}

export async function ensureDetailsBundle() {
  if (STORE.details) return STORE.details;
  if (STORE.detailsPromise) return STORE.detailsPromise;
  const urls = STORE.staticMode
    ? ["./data/study_details.json?v=f9c877fd95", "/api/study/details"]
    : ["/api/study/details", "./data/study_details.json?v=f9c877fd95"];
  STORE.detailsPromise = fetchFirstOk(urls)
    .then(({ json }) => {
      STORE.details = json;
      return json;
    })
    .catch((err) => {
      STORE.detailsPromise = null;
      throw err;
    });
  return STORE.detailsPromise;
}

export async function ensureBlotters() {
  if (STORE.blotters) return STORE.blotters;
  if (STORE.blottersPromise) return STORE.blottersPromise;
  const urls = STORE.staticMode
    ? ["./data/blotters.json?v=f9c877fd95", "/api/blotters"]
    : ["/api/blotters", "./data/blotters.json?v=f9c877fd95"];
  STORE.blottersPromise = fetchFirstOk(urls)
    .then(({ json }) => {
      STORE.blotters = json || {};
      return STORE.blotters;
    })
    .catch(() => {
      STORE.blottersPromise = null;
      return null;
    });
  return STORE.blottersPromise;
}

export async function ensureExportsManifest() {
  if (!STORE.staticMode) return {};
  if (STORE.exportsManifest) return STORE.exportsManifest;
  if (STORE.exportsManifestPromise) return STORE.exportsManifestPromise;
  STORE.exportsManifestPromise = fetch("./data/exports_manifest.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((json) => {
      STORE.exportsManifest = json || {};
      return STORE.exportsManifest;
    })
    .catch(() => {
      STORE.exportsManifest = {};
      return STORE.exportsManifest;
    });
  return STORE.exportsManifestPromise;
}

export function getMergedStrategy(sid) {
  const base = STORE.core?.strategies?.[sid];
  if (!base) return null;
  const det = STORE.details?.strategies?.[sid];
  if (!det) return base;
  return {
    ...base,
    ...det,
    series: {
      ...(base.series || {}),
      ...(det.series || {}),
    },
  };
}

export function syncUrlHash(push = false) {
  const params = new URLSearchParams();
  if (STATE.tab && STATE.tab !== "overview") params.set("tab", STATE.tab);
  if (STATE.startDateOverride) params.set("from", STATE.startDateOverride);
  else params.set("from", String(STATE.startYear));
  if (STATE.tab === "deepdive" && STATE.deepDiveStrategy) {
    params.set("strategy", STATE.deepDiveStrategy);
  }
  const next = `#${params.toString()}`;
  if (window.location.hash === next) return;
  if (push && window.history?.pushState) {
    window.history.pushState(null, "", next);
  } else if (window.history?.replaceState) {
    window.history.replaceState(null, "", next);
  }
}

export function parseUrlHash() {
  const raw = (window.location.hash || "").replace(/^#/, "");
  if (!raw) {
    STATE.tab = "overview";
    return;
  }
  // Ignore plain section anchor hashes so accidental links never reset active tab
  if (/^(?:dd-)?sec-[a-z0-9-]+$/i.test(raw)) {
    return;
  }
  const params = new URLSearchParams(raw);
  const rawTab = params.get("tab");
  const tab = rawTab === "leaderboard" ? "decision" : rawTab;
  const sid = params.get("strategy");
  const validSid = sid && STORE.core?.strategies?.[sid] ? sid : null;

  if (tab && ["overview", "decision", "deepdive", "audit", "tools"].includes(tab)) {
    STATE.tab = tab;
  } else if (validSid) {
    // Backward compatibility: legacy #from=...&strategy=... drawer bookmarks open Deep Dive tab
    STATE.tab = "deepdive";
  } else if (params.has("from")) {
    // Existing #from=YYYY-MM-DD bookmarks without explicit tab stay on Overview unless tab specified
    STATE.tab = "overview";
  } else {
    STATE.tab = "overview";
  }

  const from = params.get("from");
  if (from) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      STATE.startDateOverride = from;
      STATE.startYear = parseInt(from.slice(0, 4), 10);
    } else if (/^\d{4}$/.test(from)) {
      STATE.startDateOverride = null;
      STATE.startYear = Math.max(STATE.minYear, Math.min(STATE.maxYear, parseInt(from, 10)));
    }
  }

  if (STATE.tab === "deepdive" && validSid) {
    STATE.deepDiveStrategy = validSid;
  }
}
