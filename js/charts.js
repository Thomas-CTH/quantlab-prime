/* QuantLab Prime — Responsive Plotly Layout & Touch-Friendly Mobile Line Chart Engine */

import { getViewportTier } from "./state.js?v=1500b0867f";

export const HOLD_DELAY_MS = 200;
export const MOVE_CANCEL_PX = 8;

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

const _TOUCH_STATE = new WeakMap();

/* ==================== PURE HELPERS (SHARED WITH NODE UNIT TESTS) ==================== */

export function shouldCancelHold(dx, dy, thresholdPx = MOVE_CANCEL_PX) {
  return Math.hypot(dx, dy) > thresholdPx;
}

export function isQuickTap(dx, dy, elapsedMs, holdMs = HOLD_DELAY_MS, thresholdPx = MOVE_CANCEL_PX) {
  return elapsedMs < holdMs && Math.hypot(dx, dy) <= thresholdPx;
}

export function shortSeriesLabel(name) {
  return String(name || "")
    .replace(/\s*\([^)]*%[^)]*\)\s*$/, "")
    .trim();
}

export function formatReadoutValue(val, fmt = "usd") {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  const n = Number(val);
  if (fmt === "pct") {
    return `${n.toFixed(1)}%`;
  }
  if (fmt === "cagr") {
    return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
  }
  if (fmt === "num") {
    return n.toFixed(2);
  }
  if (fmt === "int") {
    return String(Math.round(n));
  }
  if (fmt === "idx") {
    return n.toFixed(1);
  }
  if (Math.abs(n) >= 1000) {
    return `$${Math.round(n).toLocaleString("en-US")}`;
  }
  if (Math.abs(n) >= 100) {
    return `$${n.toFixed(1)}`;
  }
  return `$${n.toFixed(2)}`;
}

function parseDateMs(s) {
  if (typeof s !== "string" || s.length < 8) return NaN;
  const t = Date.parse(s.length === 10 ? `${s}T00:00:00Z` : s);
  return Number.isFinite(t) ? t : NaN;
}

export function findNearestXIndex(xs, targetFrac, xType = "date") {
  if (!Array.isArray(xs) || xs.length === 0) return -1;
  const n = xs.length;
  if (n === 1) return 0;
  const frac = Math.max(0, Math.min(1, Number(targetFrac) || 0));

  if (xType === "number") {
    const first = Number(xs[0]);
    const last = Number(xs[n - 1]);
    if (Number.isFinite(first) && Number.isFinite(last) && last !== first) {
      const target = first + frac * (last - first);
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < n; i++) {
        const d = Math.abs(Number(xs[i]) - target);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    }
  }

  if (xType === "date") {
    const t0 = parseDateMs(xs[0]);
    const t1 = parseDateMs(xs[n - 1]);
    if (Number.isFinite(t0) && Number.isFinite(t1) && t1 > t0) {
      const targetT = t0 + frac * (t1 - t0);
      let lo = 0;
      let hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        const tm = parseDateMs(xs[mid]);
        if (tm < targetT) lo = mid + 1;
        else hi = mid;
      }
      if (lo > 0) {
        const dCur = Math.abs(parseDateMs(xs[lo]) - targetT);
        const dPrev = Math.abs(parseDateMs(xs[lo - 1]) - targetT);
        if (dPrev < dCur) return lo - 1;
      }
      return lo;
    }
  }

  return Math.round(frac * (n - 1));
}

export function isTouchChartMode() {
  if (typeof window === "undefined") return false;
  const tier = getViewportTier();
  if (tier === "phone") return true;
  const coarse = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  const hasTouch = typeof navigator !== "undefined" && Number(navigator.maxTouchPoints || 0) > 0;
  return tier === "tablet" && (coarse || hasTouch);
}

function escapeAttr(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* ==================== LAYOUT MERGER ==================== */

export function mergeLayout(overrides = {}, opts = {}) {
  const tier = getViewportTier();
  const isPhone = tier === "phone";
  const isTablet = tier === "tablet";
  const { touchScrub = false, hideSvgLegend = false } = opts;

  const baseMargin = isPhone
    ? { t: 16, r: 10, b: hideSvgLegend ? 38 : 74, l: 50 }
    : isTablet
    ? { t: 20, r: 16, b: hideSvgLegend ? 44 : 64, l: 58 }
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
        r: Math.min(ovMargin.r ?? baseMargin.r, 20),
        b: hideSvgLegend ? Math.min(ovMargin.b ?? 38, 46) : Math.max(ovMargin.b ?? baseMargin.b, 64),
        l: Math.min(Math.max(ovMargin.l ?? baseMargin.l, 46), 118),
      }
    : { ...baseMargin, ...ovMargin };

  const normAxisTitle = (axisObj) => {
    if (!axisObj || !axisObj.title) return axisObj || {};
    if (typeof axisObj.title === "string") {
      return { ...axisObj, title: { text: axisObj.title, standoff: 10, font: { size: isPhone ? 10.5 : 11.5 } } };
    }
    return { ...axisObj, title: { standoff: 10, ...axisObj.title } };
  };

  const xaxisBase = { ...BASE_LAYOUT.xaxis, ...(overrides.xaxis || {}) };
  const yaxisBase = { ...BASE_LAYOUT.yaxis, ...(overrides.yaxis || {}) };
  if (touchScrub) {
    xaxisBase.fixedrange = true;
    yaxisBase.fixedrange = true;
  }

  const out = {
    ...BASE_LAYOUT,
    ...overrides,
    font: { ...BASE_LAYOUT.font, size: isPhone ? 10 : isTablet ? 11 : 11.5, ...(overrides.font || {}) },
    margin: mergedMargin,
    xaxis: normAxisTitle(xaxisBase),
    yaxis: normAxisTitle(yaxisBase),
    legend: { ...baseLegend, ...(overrides.legend || {}) },
    showlegend: hideSvgLegend ? false : (overrides.showlegend ?? true),
    dragmode: touchScrub ? false : (overrides.dragmode ?? "zoom"),
    hovermode: touchScrub
      ? false
      : isPhone && (!overrides.hovermode || overrides.hovermode === "x unified")
      ? "closest"
      : (overrides.hovermode ?? BASE_LAYOUT.hovermode),
  };
  if (overrides.yaxis2) {
    const y2 = { ...BASE_LAYOUT.yaxis, ...overrides.yaxis2 };
    if (touchScrub) y2.fixedrange = true;
    out.yaxis2 = normAxisTitle(y2);
  }
  return out;
}

/* ==================== TOUCH SCRUBBER + HTML LEGEND ENGINE ==================== */

function ensureTouchShell(el) {
  let state = _TOUCH_STATE.get(el);
  if (state && state.shell && state.shell.isConnected) return state;

  const shell = document.createElement("div");
  shell.className = "chart-shell";
  el.parentNode.insertBefore(shell, el);

  const touchBar = document.createElement("div");
  touchBar.className = "chart-touch-bar";

  const stage = document.createElement("div");
  stage.className = "chart-stage";

  const scrubLine = document.createElement("div");
  scrubLine.className = "chart-scrub-line";
  scrubLine.style.display = "none";

  const htmlLegend = document.createElement("div");
  htmlLegend.className = "chart-html-legend";
  htmlLegend.style.display = "none";

  shell.appendChild(touchBar);
  shell.appendChild(stage);
  stage.appendChild(el);
  stage.appendChild(scrubLine);
  shell.appendChild(htmlLegend);

  state = {
    shell,
    touchBar,
    stage,
    scrubLine,
    htmlLegend,
    mode: "scrub", // "scrub" | "zoom"
    traces: [],
    visMask: [],
    opts: {},
    lockedIdx: null,
    legendExpanded: false,
    holdTimer: null,
    scrubActive: false,
    movedBeforeHold: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    startTime: 0,
    rafId: null,
  };
  _TOUCH_STATE.set(el, state);
  bindTouchListeners(el, state);
  return state;
}

function getPrimaryXArray(traces) {
  let best = [];
  for (const t of traces) {
    if (Array.isArray(t?.x) && t.x.length > best.length) best = t.x;
  }
  return best;
}

function getPlotMetrics(el) {
  const fl = el?._fullLayout;
  const rect = el.getBoundingClientRect();
  if (fl && fl._size) {
    return {
      rect,
      plotLeft: Number(fl._size.l || 0),
      plotTop: Number(fl._size.t || 0),
      plotWidth: Math.max(1, Number(fl._size.w || rect.width)),
      plotHeight: Math.max(1, Number(fl._size.h || rect.height)),
    };
  }
  return {
    rect,
    plotLeft: 48,
    plotTop: 16,
    plotWidth: Math.max(1, rect.width - 60),
    plotHeight: Math.max(1, rect.height - 56),
  };
}

function getTraceValueAtX(trace, xVal, idxHint, xType) {
  const xs = trace?.x;
  const ys = trace?.y;
  if (!Array.isArray(xs) || !Array.isArray(ys) || !xs.length) return null;
  if (idxHint >= 0 && idxHint < xs.length && xs[idxHint] === xVal) {
    return ys[idxHint];
  }
  if (xType === "number") {
    const target = Number(xVal);
    if (Number.isFinite(target)) {
      let bestIdx = 0;
      let bestD = Infinity;
      for (let i = 0; i < xs.length; i++) {
        const d = Math.abs(Number(xs[i]) - target);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
      return ys[bestIdx];
    }
  }
  if (idxHint >= 0 && idxHint < ys.length && xs.length === ys.length) {
    return ys[Math.min(idxHint, ys.length - 1)];
  }
  return ys[ys.length - 1];
}

function renderTouchBar(el, state) {
  const { touchBar, traces, visMask, opts, mode, lockedIdx } = state;
  const xs = getPrimaryXArray(traces);
  const fmt = opts.valueFmt || "usd";
  const xType = opts.xType || "date";
  const xSuffix = opts.xSuffix || "";

  let leftHtml = "";
  if (mode === "zoom") {
    leftHtml = `<span class="chart-touch-hint">Zoom/Pan active — pinch or drag chart</span>`;
  } else if (lockedIdx !== null && lockedIdx >= 0 && lockedIdx < xs.length) {
    const xVal = xs[lockedIdx];
    const xLabel = xType === "number" ? `${xVal}${xSuffix}` : String(xVal);
    const items = traces
      .map((t, i) => {
        if (!visMask[i]) return "";
        const val = getTraceValueAtX(t, xVal, lockedIdx, xType);
        const color = t.line?.color || t.marker?.color || "#0F3D5E";
        return `<span class="chart-readout-item">
          <span class="chart-readout-dot" style="background:${escapeAttr(color)}"></span>
          <span class="chart-readout-name">${escapeAttr(shortSeriesLabel(t.name))}</span>
          <strong class="mono">${escapeAttr(formatReadoutValue(val, fmt))}</strong>
        </span>`;
      })
      .filter(Boolean)
      .join("");
    leftHtml = `
      <div class="chart-readout-active">
        <span class="chart-readout-date mono">${escapeAttr(xLabel)}</span>
        <button type="button" class="chart-readout-clear" data-action="clear-scrub" aria-label="Clear crosshair">×</button>
        <div class="chart-readout-vals">${items}</div>
      </div>`;
  } else {
    leftHtml = `<span class="chart-touch-hint">Tap or <strong>press &amp; hold</strong> chart to scrub values</span>`;
  }

  const resetBtn = mode === "zoom"
    ? `<button type="button" class="chart-mode-btn" data-action="reset-zoom">Reset</button>`
    : "";

  touchBar.innerHTML = `
    <div class="chart-touch-left">${leftHtml}</div>
    <div class="chart-touch-controls">
      ${resetBtn}
      <div class="chart-mode-seg" role="group" aria-label="Chart Touch Mode">
        <button type="button" class="chart-mode-btn ${mode === "scrub" ? "active" : ""}" data-action="mode-scrub">Scrub</button>
        <button type="button" class="chart-mode-btn ${mode === "zoom" ? "active" : ""}" data-action="mode-zoom">Zoom</button>
      </div>
    </div>`;

  touchBar.querySelector('[data-action="clear-scrub"]')?.addEventListener("click", () => {
    clearScrubState(el, state);
  });
  touchBar.querySelector('[data-action="mode-scrub"]')?.addEventListener("click", () => {
    if (state.mode !== "scrub") setTouchChartMode(el, state, "scrub");
  });
  touchBar.querySelector('[data-action="mode-zoom"]')?.addEventListener("click", () => {
    if (state.mode !== "zoom") setTouchChartMode(el, state, "zoom");
  });
  touchBar.querySelector('[data-action="reset-zoom"]')?.addEventListener("click", () => {
    if (typeof window.Plotly !== "undefined") {
      window.Plotly.relayout(el, { "xaxis.autorange": true, "yaxis.autorange": true });
    }
  });
}

function clearScrubState(el, state) {
  state.lockedIdx = null;
  state.scrubLine.style.display = "none";
  state.shell.classList.remove("is-scrubbing");
  renderTouchBar(el, state);
}

function updateScrubAtClientX(el, state, clientX) {
  const xs = getPrimaryXArray(state.traces);
  if (!xs.length) return;
  const { rect, plotLeft, plotTop, plotWidth, plotHeight } = getPlotMetrics(el);
  const relX = clientX - rect.left - plotLeft;
  const frac = Math.max(0, Math.min(1, relX / plotWidth));
  const idx = findNearestXIndex(xs, frac, state.opts.xType || "date");
  if (idx < 0) return;

  // Position lightweight hairline inside plot box
  let lineX = plotLeft + frac * plotWidth;
  if (xs.length > 1) {
    if (state.opts.xType === "number") {
      const x0 = Number(xs[0]);
      const x1 = Number(xs[xs.length - 1]);
      if (Number.isFinite(x0) && Number.isFinite(x1) && x1 !== x0) {
        lineX = plotLeft + ((Number(xs[idx]) - x0) / (x1 - x0)) * plotWidth;
      }
    } else if (state.opts.xType === "date") {
      const t0 = parseDateMs(xs[0]);
      const t1 = parseDateMs(xs[xs.length - 1]);
      const ti = parseDateMs(xs[idx]);
      if (Number.isFinite(t0) && Number.isFinite(t1) && Number.isFinite(ti) && t1 > t0) {
        lineX = plotLeft + ((ti - t0) / (t1 - t0)) * plotWidth;
      }
    }
  }

  state.scrubLine.style.display = "block";
  state.scrubLine.style.top = `${plotTop}px`;
  state.scrubLine.style.height = `${plotHeight}px`;
  state.scrubLine.style.transform = `translate3d(${Math.round(lineX)}px, 0, 0)`;

  if (state.lockedIdx !== idx) {
    state.lockedIdx = idx;
    renderTouchBar(el, state);
  }
}

function setTouchChartMode(el, state, nextMode) {
  state.mode = nextMode;
  const isScrub = nextMode === "scrub";
  el.classList.toggle("touch-scrub-active", isScrub);
  el.classList.toggle("touch-zoom-active", !isScrub);
  if (!isScrub) {
    state.lockedIdx = null;
    state.scrubLine.style.display = "none";
    state.shell.classList.remove("is-scrubbing");
  }
  if (typeof window.Plotly !== "undefined") {
    window.Plotly.relayout(el, {
      dragmode: isScrub ? false : "pan",
      "xaxis.fixedrange": isScrub,
      "yaxis.fixedrange": isScrub,
      hovermode: false,
    });
  }
  renderTouchBar(el, state);
}

function renderHtmlLegend(el, state) {
  const { htmlLegend, traces, visMask, opts } = state;
  const isPhone = getViewportTier() === "phone";
  if (!isPhone || !traces.length) {
    htmlLegend.style.display = "none";
    htmlLegend.innerHTML = "";
    return;
  }

  const collapseHidden = Boolean(opts.collapseHiddenLegend);
  let hiddenCount = 0;
  const chips = [];
  traces.forEach((t, idx) => {
    const isVis = Boolean(visMask[idx]);
    if (collapseHidden && !state.legendExpanded && !isVis) {
      hiddenCount += 1;
      return;
    }
    const color = t.line?.color || t.marker?.color || "#0F3D5E";
    const dash = t.line?.dash || "solid";
    const swatchCls = dash === "dot" ? "swatch-dot" : dash === "dash" ? "swatch-dash" : "swatch-solid";
    chips.push(
      `<button type="button" class="chart-leg-chip ${isVis ? "" : "is-hidden"}" data-trace-idx="${idx}" aria-pressed="${isVis ? "true" : "false"}">
        <span class="chart-leg-swatch ${swatchCls}" style="border-color:${escapeAttr(color)}"></span>
        <span>${escapeAttr(t.name || `Series ${idx + 1}`)}</span>
      </button>`
    );
  });

  if (collapseHidden && hiddenCount > 0) {
    chips.push(
      `<button type="button" class="chart-leg-chip chart-leg-more" data-leg-expand="1">+${hiddenCount} more</button>`
    );
  } else if (collapseHidden && state.legendExpanded) {
    chips.push(
      `<button type="button" class="chart-leg-chip chart-leg-more" data-leg-expand="0">Show fewer</button>`
    );
  }

  htmlLegend.style.display = "flex";
  htmlLegend.innerHTML = chips.join("");

  htmlLegend.querySelectorAll("[data-trace-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.traceIdx);
      const nextVis = !state.visMask[idx];
      state.visMask[idx] = nextVis;
      if (typeof window.Plotly !== "undefined") {
        window.Plotly.restyle(el, { visible: nextVis ? true : "legendonly" }, [idx]);
      }
      renderHtmlLegend(el, state);
      if (state.lockedIdx !== null) renderTouchBar(el, state);
    });
  });

  htmlLegend.querySelectorAll("[data-leg-expand]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.legendExpanded = btn.dataset.legExpand === "1";
      renderHtmlLegend(el, state);
    });
  });
}

function bindTouchListeners(el, state) {
  const stage = state.stage;

  const cancelHoldTimer = () => {
    if (state.holdTimer) {
      clearTimeout(state.holdTimer);
      state.holdTimer = null;
    }
  };

  let lastTouchTs = 0;

  stage.addEventListener(
    "touchstart",
    (e) => {
      if (state.mode !== "scrub" || !state.enabled) return;
      lastTouchTs = Date.now();
      if (e.touches.length !== 1) {
        cancelHoldTimer();
        state.scrubActive = false;
        state.shell.classList.remove("is-scrubbing");
        return;
      }
      const t = e.touches[0];
      state.startX = t.clientX;
      state.startY = t.clientY;
      state.lastX = t.clientX;
      state.startTime = Date.now();
      state.scrubActive = false;
      state.movedBeforeHold = false;

      cancelHoldTimer();
      state.holdTimer = setTimeout(() => {
        state.holdTimer = null;
        if (state.movedBeforeHold || state.mode !== "scrub") return;
        state.scrubActive = true;
        state.shell.classList.add("is-scrubbing");
        try {
          if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
            navigator.vibrate(10);
          }
        } catch (_) {
          // Ignore unsupported haptics
        }
        updateScrubAtClientX(el, state, state.lastX);
      }, HOLD_DELAY_MS);
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchmove",
    (e) => {
      if (state.mode !== "scrub" || !state.enabled || e.touches.length !== 1) return;
      lastTouchTs = Date.now();
      const t = e.touches[0];
      state.lastX = t.clientX;
      const dx = t.clientX - state.startX;
      const dy = t.clientY - state.startY;

      if (!state.scrubActive) {
        if (shouldCancelHold(dx, dy)) {
          state.movedBeforeHold = true;
          cancelHoldTimer();
        }
        // Never preventDefault before hold engages -> native page scroll is 100% smooth!
        return;
      }

      // Hold engaged -> lock scroll and scrub crosshair at 60fps
      e.preventDefault();
      if (!state.rafId) {
        state.rafId = requestAnimationFrame(() => {
          state.rafId = null;
          updateScrubAtClientX(el, state, state.lastX);
        });
      }
    },
    { passive: false }
  );

  const onTouchDone = (e) => {
    if (state.mode !== "scrub" || !state.enabled) return;
    lastTouchTs = Date.now();
    cancelHoldTimer();
    const wasScrubbing = state.scrubActive;
    state.scrubActive = false;
    state.shell.classList.remove("is-scrubbing");

    if (!wasScrubbing && !state.movedBeforeHold && e.changedTouches?.length) {
      const t = e.changedTouches[0];
      const dx = t.clientX - state.startX;
      const dy = t.clientY - state.startY;
      const elapsed = Date.now() - state.startTime;
      if (isQuickTap(dx, dy, elapsed)) {
        updateScrubAtClientX(el, state, t.clientX);
      }
    }
  };

  stage.addEventListener("touchend", onTouchDone, { passive: true });
  stage.addEventListener("touchcancel", () => {
    cancelHoldTimer();
    state.scrubActive = false;
    state.shell.classList.remove("is-scrubbing");
  }, { passive: true });

  // Hybrid pointer/mouse support on narrow viewports & styluses (ignored right after real touch)
  let ptrDown = false;
  const onWinPtrMove = (e) => {
    if (!ptrDown || state.mode !== "scrub" || !state.enabled || e.pointerType === "touch") return;
    state.lastX = e.clientX;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.scrubActive) {
      if (shouldCancelHold(dx, dy)) {
        state.movedBeforeHold = true;
        cancelHoldTimer();
      }
      return;
    }
    if (!state.rafId) {
      state.rafId = requestAnimationFrame(() => {
        state.rafId = null;
        updateScrubAtClientX(el, state, state.lastX);
      });
    }
  };

  const onWinPtrUp = (e) => {
    if (!ptrDown || e.pointerType === "touch") return;
    ptrDown = false;
    window.removeEventListener("pointermove", onWinPtrMove);
    window.removeEventListener("pointerup", onWinPtrUp);
    window.removeEventListener("pointercancel", onWinPtrUp);
    cancelHoldTimer();
    const wasScrubbing = state.scrubActive;
    state.scrubActive = false;
    state.shell.classList.remove("is-scrubbing");
    if (!wasScrubbing && !state.movedBeforeHold) {
      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;
      if (isQuickTap(dx, dy, Date.now() - state.startTime)) {
        updateScrubAtClientX(el, state, e.clientX);
      }
    }
  };

  stage.addEventListener("pointerdown", (e) => {
    if (state.mode !== "scrub" || !state.enabled || e.pointerType === "touch") return;
    if (Date.now() - lastTouchTs < 600) return;
    ptrDown = true;
    state.startX = e.clientX;
    state.startY = e.clientY;
    state.lastX = e.clientX;
    state.startTime = Date.now();
    state.scrubActive = false;
    state.movedBeforeHold = false;
    window.addEventListener("pointermove", onWinPtrMove);
    window.addEventListener("pointerup", onWinPtrUp);
    window.addEventListener("pointercancel", onWinPtrUp);
    cancelHoldTimer();
    state.holdTimer = setTimeout(() => {
      state.holdTimer = null;
      if (!ptrDown || state.movedBeforeHold || state.mode !== "scrub") return;
      state.scrubActive = true;
      state.shell.classList.add("is-scrubbing");
      updateScrubAtClientX(el, state, state.lastX);
    }, HOLD_DELAY_MS);
  });

  // Prevent long-press browser context menu on mobile while holding to scrub
  stage.addEventListener("contextmenu", (e) => {
    if (state.enabled && state.mode === "scrub") {
      e.preventDefault();
    }
  });
}

function teardownTouchChrome(el) {
  const state = _TOUCH_STATE.get(el);
  if (!state) return;
  state.enabled = false;
  state.lockedIdx = null;
  state.scrubLine.style.display = "none";
  state.touchBar.style.display = "none";
  state.htmlLegend.style.display = "none";
  state.shell.classList.remove("is-scrubbing");
  el.classList.remove("touch-scrub-active", "touch-zoom-active");
}

/* ==================== PUBLIC CHART RENDER API ==================== */

export function plotChart(elId, traces, layoutOverrides = {}, extraCfg = {}) {
  const el = typeof elId === "string" ? document.getElementById(elId) : elId;
  if (!el || typeof window.Plotly === "undefined") return;

  const { touchLine = null, ...plotlyExtraCfg } = extraCfg;
  const enableTouch = Boolean(touchLine) && isTouchChartMode();

  if (!enableTouch) {
    teardownTouchChrome(el);
    window.Plotly.react(el, traces, mergeLayout(layoutOverrides), { ...PLOTLY_CFG, ...plotlyExtraCfg });
    return;
  }

  const state = ensureTouchShell(el);
  state.enabled = true;
  state.opts = touchLine;
  state.traces = traces;
  state.visMask = traces.map((t) => t.visible !== "legendonly" && t.visible !== false);
  state.lockedIdx = null;
  state.scrubLine.style.display = "none";
  state.touchBar.style.display = "flex";

  const isPhone = getViewportTier() === "phone";
  const isScrub = state.mode === "scrub";
  el.classList.toggle("touch-scrub-active", isScrub);
  el.classList.toggle("touch-zoom-active", !isScrub);

  // Boost mobile line stroke slightly for crisp high-DPI readability
  const plotTraces = isPhone
    ? traces.map((t) =>
        t.line
          ? { ...t, line: { ...t.line, width: Math.min(3.5, Number(t.line.width || 1.8) + 0.35) } }
          : t
      )
    : traces;

  const layout = mergeLayout(layoutOverrides, {
    touchScrub: isScrub,
    hideSvgLegend: isPhone,
  });

  const cfg = {
    ...PLOTLY_CFG,
    displayModeBar: false,
    scrollZoom: false,
    doubleClick: isScrub ? false : "reset",
    ...plotlyExtraCfg,
  };

  window.Plotly.react(el, plotTraces, layout, cfg);
  renderTouchBar(el, state);
  renderHtmlLegend(el, state);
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
