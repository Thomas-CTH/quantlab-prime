/* QuantLab Prime — Responsive Plotly Layout & Chart Rendering Helpers */

import { getViewportTier } from "./state.js";

export const PLOTLY_CFG = {
  responsive: true,
  displaylogo: false,
  modeBarButtonsToRemove: ["lasso2d", "select2d"],
};

export const BASE_LAYOUT = {
  font: { family: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", size: 11.5, color: "#334155" },
  paper_bgcolor: "#FFFFFF",
  plot_bgcolor: "#FAFBFC",
  margin: { t: 24, r: 20, b: 56, l: 64 },
  xaxis: { gridcolor: "#E2E8F0", linecolor: "#CBD5E1", zeroline: false, automargin: true },
  yaxis: { gridcolor: "#E2E8F0", linecolor: "#CBD5E1", zeroline: false, automargin: true },
  legend: { orientation: "h", y: -0.24, x: 0, font: { size: 11 }, itemclick: "toggle", itemdoubleclick: "toggleothers" },
  hovermode: "x unified",
};

export function mergeLayout(overrides = {}) {
  const tier = getViewportTier();
  const isPhone = tier === "phone";
  const isTablet = tier === "tablet";

  const baseMargin = isPhone
    ? { t: 20, r: 12, b: 74, l: 52 }
    : isTablet
    ? { t: 22, r: 16, b: 64, l: 60 }
    : BASE_LAYOUT.margin;

  const baseLegend = isPhone
    ? { orientation: "h", y: -0.34, x: 0, font: { size: 9.5 } }
    : isTablet
    ? { orientation: "h", y: -0.28, x: 0, font: { size: 10.5 } }
    : BASE_LAYOUT.legend;

  const ovMargin = overrides.margin || {};
  const mergedMargin = isPhone
    ? {
        t: Math.min(ovMargin.t ?? baseMargin.t, 54),
        r: Math.min(ovMargin.r ?? baseMargin.r, 24),
        b: Math.max(ovMargin.b ?? baseMargin.b, 64),
        l: Math.min(Math.max(ovMargin.l ?? baseMargin.l, 48), 118),
      }
    : { ...baseMargin, ...ovMargin };

  const normAxisTitle = (axisObj) => {
    if (!axisObj || !axisObj.title) return axisObj || {};
    if (typeof axisObj.title === "string") {
      return { ...axisObj, title: { text: axisObj.title, standoff: 10, font: { size: isPhone ? 10.5 : 11.5 } } };
    }
    return { ...axisObj, title: { standoff: 10, ...axisObj.title } };
  };

  const out = {
    ...BASE_LAYOUT,
    ...overrides,
    font: { ...BASE_LAYOUT.font, size: isPhone ? 10 : isTablet ? 11 : 11.5, ...(overrides.font || {}) },
    margin: mergedMargin,
    xaxis: normAxisTitle({ ...BASE_LAYOUT.xaxis, ...(overrides.xaxis || {}) }),
    yaxis: normAxisTitle({ ...BASE_LAYOUT.yaxis, ...(overrides.yaxis || {}) }),
    legend: { ...baseLegend, ...(overrides.legend || {}) },
    hovermode: isPhone && (!overrides.hovermode || overrides.hovermode === "x unified")
      ? "closest"
      : (overrides.hovermode ?? BASE_LAYOUT.hovermode),
  };
  if (overrides.yaxis2) {
    out.yaxis2 = normAxisTitle({ ...BASE_LAYOUT.yaxis, ...overrides.yaxis2 });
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
