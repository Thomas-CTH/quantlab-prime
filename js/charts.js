/* QuantLab Prime — Responsive Plotly Layout & Chart Rendering Helpers */

import { getViewportTier } from "./state.js";

export const PLOTLY_CFG = {
  responsive: true,
  displaylogo: false,
  modeBarButtonsToRemove: ["lasso2d", "select2d"],
};

export const BASE_LAYOUT = {
  font: { family: "Inter, -apple-system, sans-serif", size: 11.5, color: "#334155" },
  paper_bgcolor: "#FFFFFF",
  plot_bgcolor: "#FAFBFC",
  margin: { t: 22, r: 18, b: 44, l: 58 },
  xaxis: { gridcolor: "#E2E8F0", linecolor: "#CBD5E1", zeroline: false },
  yaxis: { gridcolor: "#E2E8F0", linecolor: "#CBD5E1", zeroline: false },
  legend: { orientation: "h", y: -0.22, x: 0, font: { size: 11 } },
  hovermode: "x unified",
};

export function mergeLayout(overrides = {}) {
  const tier = getViewportTier();
  const isPhone = tier === "phone";
  const isTablet = tier === "tablet";

  const baseMargin = isPhone
    ? { t: 18, r: 10, b: 64, l: 48 }
    : isTablet
    ? { t: 20, r: 14, b: 52, l: 54 }
    : BASE_LAYOUT.margin;

  const baseLegend = isPhone
    ? { orientation: "h", y: -0.32, x: 0, font: { size: 9.5 } }
    : isTablet
    ? { orientation: "h", y: -0.26, x: 0, font: { size: 10.5 } }
    : BASE_LAYOUT.legend;

  const ovMargin = overrides.margin || {};
  const mergedMargin = isPhone
    ? {
        t: Math.min(ovMargin.t ?? baseMargin.t, 24),
        r: Math.min(ovMargin.r ?? baseMargin.r, 44),
        b: Math.max(ovMargin.b ?? baseMargin.b, 56),
        l: Math.min(ovMargin.l ?? baseMargin.l, 52),
      }
    : { ...baseMargin, ...ovMargin };

  const out = {
    ...BASE_LAYOUT,
    ...overrides,
    font: { ...BASE_LAYOUT.font, size: isPhone ? 10 : isTablet ? 11 : 11.5, ...(overrides.font || {}) },
    margin: mergedMargin,
    xaxis: { ...BASE_LAYOUT.xaxis, ...(overrides.xaxis || {}) },
    yaxis: { ...BASE_LAYOUT.yaxis, ...(overrides.yaxis || {}) },
    legend: { ...baseLegend, ...(overrides.legend || {}) },
    hovermode: isPhone && (!overrides.hovermode || overrides.hovermode === "x unified")
      ? "closest"
      : (overrides.hovermode ?? BASE_LAYOUT.hovermode),
  };
  if (overrides.yaxis2) {
    out.yaxis2 = { ...BASE_LAYOUT.yaxis, ...overrides.yaxis2 };
  }
  return out;
}

export function plotChart(elId, traces, layoutOverrides = {}, extraCfg = {}) {
  const el = typeof elId === "string" ? document.getElementById(elId) : elId;
  if (!el || typeof window.Plotly === "undefined") return;
  window.Plotly.react(el, traces, mergeLayout(layoutOverrides), { ...PLOTLY_CFG, ...extraCfg });
}

export function resizeVisibleCharts() {
  if (typeof window.Plotly === "undefined") return;
  document.querySelectorAll(".js-plotly-plot").forEach((el) => {
    if (el.offsetParent !== null) {
      try {
        window.Plotly.Plots.resize(el);
      } catch (_) {
        // Ignore hidden or uninitialized chart nodes
      }
    }
  });
}

export function waitForPlotly(timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    if (typeof window.Plotly !== "undefined") return resolve();
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (typeof window.Plotly !== "undefined") {
        clearInterval(timer);
        resolve();
      } else if (Date.now() - t0 > timeoutMs) {
        clearInterval(timer);
        reject(new Error("Plotly.js failed to load from CDN within 15s."));
      }
    }, 60);
  });
}
