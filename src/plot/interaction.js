import { state, clearPin, pushHistory, resetView } from './state.js';
import { setSvgRichText } from './richText.js';
import { attachTouch } from './touchGestures.js';
import { SVG_NS } from '../util/dom.js';
import { formatTime } from './timeTicks.js';
import { getLanguage } from '../i18n.js';


export function attachInteraction(ctx) {
  const { svg, dataPoints, yIndices, mapX, unmapX, unmapY, plotWidth, plotHeight, margin, width, height, baseWidth, baseHeight, redraw } = ctx;
  // xOnly: a segment of a stacked figure; zoom sets X alone (each segment keeps its Y).
  const keepY = (lim) => (ctx.xOnly ? { ...lim, minY: state.viewLimits.minY ?? null, maxY: state.viewLimits.maxY ?? null } : lim);

  if (!svg || !Array.isArray(dataPoints) || dataPoints.length === 0) return;
  attachTouch(ctx);

  // Screen only (data-ui): left out of every export (services/export.js).
  const hoverGroup = document.createElementNS(SVG_NS, 'g');
  hoverGroup.dataset.ui = 'crosshair';
  hoverGroup.setAttribute('style', 'display: none; pointer-events: none;');
  // The reading line: ink, 1 px on screen whatever the drawing's scale.
  const crosshair = document.createElementNS(SVG_NS, 'line');
  crosshair.setAttribute('class', 'plot-readline');
  crosshair.setAttribute('y1', margin.top);
  crosshair.setAttribute('y2', baseHeight - margin.bottom);
  crosshair.setAttribute('stroke', '#14202B');
  crosshair.setAttribute('stroke-opacity', '0.6');
  crosshair.setAttribute('stroke-width', '1');
  crosshair.setAttribute('vector-effect', 'non-scaling-stroke');
  hoverGroup.appendChild(crosshair);
  svg.appendChild(hoverGroup);

  const xTooltip = document.createElementNS(SVG_NS, 'g');
  xTooltip.dataset.ui = 'x-readout';
  xTooltip.setAttribute('style', 'display: none; pointer-events: none;');
  // The x reading: an ink tag at the top of the plot, pointing at the line,
  // in the page's type and the same size on any screen.
  xTooltip.setAttribute('class', 'plot-readout');
  const xtBg = document.createElementNS(SVG_NS, 'path');
  xtBg.setAttribute('fill', '#14202B');
  const xtText = document.createElementNS(SVG_NS, 'text');
  xtText.setAttribute('fill', '#F4F5F2');
  xtText.setAttribute('font-weight', '600');
  xtText.setAttribute('text-anchor', 'middle');
  xtText.setAttribute('style', 'font-family: var(--f-sans, system-ui, sans-serif); font-variant-numeric: tabular-nums;');
  xTooltip.appendChild(xtBg);
  xTooltip.appendChild(xtText);
  svg.appendChild(xTooltip);

  const overlay = document.createElementNS(SVG_NS, 'rect');
  overlay.setAttribute('x', margin.left);
  overlay.setAttribute('y', margin.top);
  overlay.setAttribute('width', plotWidth);
  overlay.setAttribute('height', plotHeight);
  overlay.setAttribute('fill', 'transparent');
  overlay.dataset.ui = 'pointer';
  overlay.setAttribute('style', 'cursor: crosshair;');
  svg.appendChild(overlay);

  // ── Zoom rectangle: fixed-position div on body, NOT an SVG element.
  //    Mutating SVG attributes on every mousemove forces the browser to
  //    re-layout the whole SVG (hundreds of elements). A fixed div is
  //    composited independently and its style changes are cheap.
  let zoomRect = document.getElementById('plotZoomRect');
  if (!zoomRect) {
    zoomRect = document.createElement('div');
    zoomRect.id = 'plotZoomRect';
    zoomRect.style.cssText = 'position: fixed; pointer-events: none; display: none; background: rgba(0, 85, 204, 0.15); border: 1px dashed #0055cc; box-sizing: border-box; z-index: 9999;';
    document.body.appendChild(zoomRect);
  }

  let frozenRect = null;
  let dragStartClient = null;
  let pendingClientPos = null;
  let moveRafId = null;

  // Client → drawing units with the matrix the browser draws with, so a
  // drawing letterboxed in its box (another proportion) still maps right.
  const getMousePos = (e) => {
    const m = svg.getScreenCTM?.();
    if (m && typeof DOMPoint === 'function') {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    }
    const rect = frozenRect || svg.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (width / rect.width),
      y: (e.clientY - rect.top) * (height / rect.height),
    };
  };

  const inPlotArea = (pos) => pos.x >= margin.left && pos.x <= baseWidth - margin.right;

  // ── Full screen (src/ui.js): drag pans, the wheel zooms around the
  //    cursor (Shift: x only, Alt: y only), Shift+drag is the box zoom.
  //    Pixels map back to data with unmapX/unmapY, so log and inverted
  //    axes pan and zoom as drawn.
  const fullScreen = () => !!document.fullscreenElement && document.fullscreenElement.contains(svg);
  const edges = { left: margin.left, right: baseWidth - margin.right, top: margin.top, bottom: baseHeight - margin.bottom };
  const limitsFromPixels = (l, r, t, b) => {
    const x1 = unmapX(l), x2 = unmapX(r), y1 = unmapY(b), y2 = unmapY(t);
    return keepY({ minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minY: Math.min(y1, y2), maxY: Math.max(y1, y2) });
  };
  const finite = (lim) => (ctx.xOnly
    ? Number.isFinite(lim.minX) && Number.isFinite(lim.maxX) && lim.maxX > lim.minX
    : Object.values(lim).every(Number.isFinite) && lim.maxX > lim.minX && lim.maxY > lim.minY);

  // ── Binary search: dataPoints is sorted by x (done in drawPlot).
  //    Previously O(n) over the full dataset on every hover move; with
  //    zoom-out on a 100k file that's 100k iterations per mousemove.
  //    Now O(log n) ≈ 17 iterations regardless of file size.
  const findClosestPoint = (xReal) => {
    const n = dataPoints.length;
    if (n === 0) return null;
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (dataPoints[mid].x < xReal) lo = mid + 1;
      else hi = mid;
    }
    const a = dataPoints[lo];
    const b = lo > 0 ? dataPoints[lo - 1] : a;
    return Math.abs(a.x - xReal) < Math.abs(b.x - xReal) ? a : b;
  };

  // The value of series j at the hovered point; on a row it has no
  // sample in (the fine grid of a trendline), its nearest real sample.
  const sampled = (point, j) => {
    const v = point.ys[j];
    if (v !== undefined) return v;
    for (let d = 1; d < dataPoints.length; d++) {
      const a = dataPoints[point.k - d]?.ys[j], b = dataPoints[point.k + d]?.ys[j];
      if (a !== undefined && a !== null) return a;
      if (b !== undefined && b !== null) return b;
      if (point.k - d < 0 && point.k + d >= dataPoints.length) break;
    }
    return null;
  };

  const updateSidebarValues = (point, yIdxArray) => {
    document.querySelectorAll('.y-val-display').forEach(span => {
      const colIdx = parseInt(span.dataset.col);
      const yIdxInSeries = yIdxArray.indexOf(colIdx);
      if (yIdxInSeries !== -1) {
        const val = sampled(point, yIdxInSeries);
        span.textContent = val !== null ? `[${val.toFixed(3)}]` : '[-]';
      } else {
        span.textContent = '';
      }
    });
  };

  const updateLegendValues = (point, yIdxArray) => {
    document.querySelectorAll('[data-legend-col]').forEach(el => {
      const colIdx = parseInt(el.getAttribute('data-legend-col'));
      const yIdxInSeries = yIdxArray.indexOf(colIdx);
      if (yIdxInSeries !== -1) {
        const val = sampled(point, yIdxInSeries);
        el.textContent = val !== null ? val.toFixed(3) : '—';
      } else {
        setSvgRichText(el, el.getAttribute('data-legend-label') || '');
      }
    });
  };

  const clearLegendValues = () => {
    document.querySelectorAll('[data-legend-col]').forEach(el => {
      setSvgRichText(el, el.getAttribute('data-legend-label') || '');
    });
  };

  const showXTooltip = (mouseX, point) => {
    // Drawing units per screen pixel: the tag keeps its size on screen.
    const box = svg.getBoundingClientRect();
    const k = box.width > 0 ? width / box.width : 1;
    // An X of dates or times: the date and time, or the time elapsed.
    const dates = state.xDates && state.axisConfig.x.dates !== 'number' ? state.xDates : null;
    xtText.textContent = dates
      ? formatTime(point.x, { kind: dates.kind, lang: getLanguage(), mode: state.axisConfig.x.dates === 'elapsed' ? 'elapsed' : 'auto', origin: dates.origin })
      : formatReading(point.x, unmapX(margin.left), unmapX(baseWidth - margin.right), plotWidth / k);
    xtText.setAttribute('font-size', `${(12 * k).toFixed(2)}px`);
    xTooltip.setAttribute('style', 'display: block; pointer-events: none;');
    let textW = 0;
    try { textW = xtText.getComputedTextLength(); } catch { textW = 0; }
    if (!(textW > 0)) textW = xtText.textContent.length * 7 * k;
    const padX = 7 * k, h = 20 * k, notch = 4 * k;
    const w = textW + 2 * padX;
    const left = margin.left + 1, right = baseWidth - margin.right - 1;
    const bx = Math.max(left, Math.min(right - w, mouseX - w / 2));
    const by = margin.top + 1;
    const nx = Math.max(bx + notch, Math.min(bx + w - notch, mouseX));
    xtBg.setAttribute('d', `M${bx} ${by}h${w}v${h}H${nx + notch}l${-notch} ${notch}l${-notch} ${-notch}H${bx}z`);
    xtText.setAttribute('x', bx + w / 2);
    xtText.setAttribute('y', by + h / 2 + 4.2 * k);
  };

  const hideXTooltip = () => {
    xTooltip.setAttribute('style', 'display: none; pointer-events: none;');
  };

  const clearAll = () => {
    document.querySelectorAll('.y-val-display').forEach(span => (span.textContent = ''));
    clearLegendValues();
    hideXTooltip();
  };

  // Tells the page where the pinned point is ("plotpin" on the <svg>):
  // detail = { x, left, top } with left/top as fractions of the figure,
  // or null when nothing is pinned. Sent after every redraw too, so
  // whatever the page shows for the pin follows zoom and resize.
  const emitPin = () => {
    let detail = null;
    if (state.isPinned && state.pinnedX !== null) {
      const closest = findClosestPoint(state.pinnedX);
      if (closest) {
        // top: the top of the plot area (the x tag hangs from it).
        detail = { x: closest.x, left: mapX(closest.x) / width, top: margin.top / height };
      }
    }
    svg.dispatchEvent(new CustomEvent('plotpin', { detail }));
  };

  const updateCrosshair = (mouseX) => {
    crosshair.setAttribute('x1', mouseX);
    crosshair.setAttribute('x2', mouseX);
    const xReal = unmapX(mouseX);
    const closest = findClosestPoint(xReal);
    updateSidebarValues(closest, yIndices);
    updateLegendValues(closest, yIndices);
    showXTooltip(mouseX, closest);
    return closest;
  };

  if (state.isPinned && state.pinnedX !== null) {
    const closest = findClosestPoint(state.pinnedX);
    hoverGroup.setAttribute('style', 'display: block; pointer-events: none;');
    const px = mapX(closest.x);
    crosshair.setAttribute('x1', px);
    crosshair.setAttribute('x2', px);
    updateSidebarValues(closest, yIndices);
    updateLegendValues(closest, yIndices);
    showXTooltip(px, closest);
  }
  emitPin();

  // ── rAF-throttled zoom-rect update ──
  const applyZoomRect = () => {
    moveRafId = null;
    if (!pendingClientPos || !frozenRect || !dragStartClient) {
      pendingClientPos = null;
      return;
    }
    const cp = pendingClientPos;
    pendingClientPos = null;

    const scaleX = frozenRect.width / width;
    const scaleY = frozenRect.height / height;
    const plotLeftPx = frozenRect.left + margin.left * scaleX;
    const plotRightPx = frozenRect.left + (baseWidth - margin.right) * scaleX;
    const plotTopPx = frozenRect.top + margin.top * scaleY;
    const plotBottomPx = frozenRect.top + (baseHeight - margin.bottom) * scaleY;

    const cx = Math.max(plotLeftPx, Math.min(plotRightPx, cp.x));
    const cy = Math.max(plotTopPx, Math.min(plotBottomPx, cp.y));

    zoomRect.style.left = Math.min(dragStartClient.x, cx) + 'px';
    zoomRect.style.top = Math.min(dragStartClient.y, cy) + 'px';
    zoomRect.style.width = Math.abs(cx - dragStartClient.x) + 'px';
    zoomRect.style.height = Math.abs(cy - dragStartClient.y) + 'px';
  };

  const onMouseMoveWindow = (e) => {
    if (!state.isDragging) return;
    pendingClientPos = { x: e.clientX, y: e.clientY };
    if (moveRafId === null) {
      moveRafId = requestAnimationFrame(applyZoomRect);
    }
  };

  const onMouseUpWindow = (e) => {
    window.removeEventListener('mousemove', onMouseMoveWindow);
    window.removeEventListener('mouseup', onMouseUpWindow);
    if (moveRafId !== null) {
      cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
    pendingClientPos = null;
    frozenRect = null;

    if (!state.isDragging) { dragStartClient = null; return; }
    state.isDragging = false;

    zoomRect.style.display = 'none';

    const dxClient = Math.abs(e.clientX - dragStartClient.x);
    const dyClient = Math.abs(e.clientY - dragStartClient.y);

    if (dxClient < 5 && dyClient < 5) {
      // click → pin
      if (e.detail > 1) { dragStartClient = null; return; }
      const pos = getMousePos(e);
      if (!inPlotArea(pos)) { dragStartClient = null; return; }
      state.isPinned = !state.isPinned;
      if (state.isPinned) {
        hoverGroup.setAttribute('style', 'display: block; pointer-events: none;');
        const pt = updateCrosshair(pos.x);
        state.pinnedX = pt.x;
        state.pinnedBounds = { ...state.viewLimits };
      } else {
        clearPin();
        hoverGroup.setAttribute('style', 'display: none; pointer-events: none;');
        clearAll();
      }
      emitPin();
    } else {
      // drag → zoom
      const pos = getMousePos(e);
      pos.x = Math.max(margin.left, Math.min(baseWidth - margin.right, pos.x));
      pos.y = Math.max(margin.top, Math.min(baseHeight - margin.bottom, pos.y));
      const minPxX = Math.min(state.dragStart.x, pos.x), maxPxX = Math.max(state.dragStart.x, pos.x);
      const minPxY = Math.min(state.dragStart.y, pos.y), maxPxY = Math.max(state.dragStart.y, pos.y);
      const xA = unmapX(minPxX), xB = unmapX(maxPxX);
      const yA = unmapY(maxPxY), yB = unmapY(minPxY);
      const newLimits = keepY({
        minX: Math.min(xA, xB), maxX: Math.max(xA, xB),
        minY: Math.min(yA, yB), maxY: Math.max(yA, yB),
      });
      pushHistory(newLimits, 'xy');
      state.viewLimits = newLimits;
      clearPin();
      clearAll();
      redraw();
    }
    dragStartClient = null;
  };

  overlay.addEventListener('mousedown', (e) => {
    if (e.detail > 1) { e.preventDefault(); return; }
    const pos = getMousePos(e);
    if (!inPlotArea(pos)) return;
    if (fullScreen() && !e.shiftKey && e.button === 0) { startPan(e, pos); return; }

    state.isDragging = true;
    state.dragStart = pos;
    frozenRect = svg.getBoundingClientRect();
    dragStartClient = { x: e.clientX, y: e.clientY };

    zoomRect.style.left = e.clientX + 'px';
    zoomRect.style.top = e.clientY + 'px';
    zoomRect.style.width = '0px';
    zoomRect.style.height = '0px';
    zoomRect.style.display = 'block';
    hoverGroup.setAttribute('style', 'display: none; pointer-events: none;');
    hideXTooltip();

    window.addEventListener('mousemove', onMouseMoveWindow);
    window.addEventListener('mouseup', onMouseUpWindow);
    e.preventDefault();
  });

  overlay.addEventListener('mousemove', (e) => {
    if (state.isDragging) return;
    if (state.isPinned) return;
    const pos = getMousePos(e);

    if (!inPlotArea(pos)) {
      hoverGroup.setAttribute('style', 'display: none; pointer-events: none;');
      clearAll();
      return;
    }

    hoverGroup.setAttribute('style', 'display: block; pointer-events: none;');
    updateCrosshair(pos.x);
  });

  overlay.addEventListener('mouseleave', () => {
    if (!state.isPinned) {
      hoverGroup.setAttribute('style', 'display: none; pointer-events: none;');
      clearAll();
    }
  });

  // Pan: the limits come from where the drag started (this closure's
  // mapping), so redraws during the drag do not accumulate errors.
  function startPan(e, start) {
    e.preventDefault();
    clearPin();
    clearAll();
    hoverGroup.setAttribute('style', 'display: none; pointer-events: none;');
    frozenRect = svg.getBoundingClientRect();
    let last = null;
    let raf = null;
    svg.style.cursor = 'grabbing';
    const move = (ev) => {
      const p = getMousePos(ev);
      const dx = p.x - start.x, dy = p.y - start.y;
      const lim = limitsFromPixels(edges.left - dx, edges.right - dx, edges.top - dy, edges.bottom - dy);
      if (!finite(lim)) return;
      last = lim;
      if (raf === null) raf = requestAnimationFrame(() => { raf = null; state.viewLimits = last; redraw(); });
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      if (raf !== null) cancelAnimationFrame(raf);
      svg.style.cursor = '';
      frozenRect = null;
      if (last) { state.viewLimits = last; pushHistory(last, 'xy'); redraw(); }
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  }

  overlay.addEventListener('wheel', (e) => {
    if (!fullScreen()) return;
    const pos = getMousePos(e);
    if (!inPlotArea(pos)) return;
    e.preventDefault();
    const f = Math.exp(Math.max(-1, Math.min(1, e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015))));
    const zx = e.altKey ? 1 : f, zy = e.shiftKey ? 1 : f;
    const lim = limitsFromPixels(
      pos.x + (edges.left - pos.x) * zx, pos.x + (edges.right - pos.x) * zx,
      pos.y + (edges.top - pos.y) * zy, pos.y + (edges.bottom - pos.y) * zy,
    );
    if (!finite(lim)) return;
    state.viewLimits = lim;
    // One history entry per burst of wheel steps.
    clearTimeout(state.wheelTimer);
    state.wheelTimer = setTimeout(() => pushHistory(state.viewLimits, 'xy'), 350);
    clearPin();
    redraw();
  }, { passive: false });

  overlay.addEventListener('dblclick', (e) => {
    e.preventDefault();
    // Back to the home view (the one the user fixed, else all the data).
    resetView();
    state.isDragging = false;
    clearPin();
    clearAll();
    redraw();
  });
}

/**
 * The x of the reading line with as many decimals as one screen pixel of
 * the axis resolves (412.3 on 200…800 over 640 px; 0.0412 on a narrow range).
 */
export function formatReading(x, from, to, pixels) {
  const perPx = Math.abs(to - from) / Math.max(1, pixels);
  const decimals = !(perPx > 0) ? 2 : Math.max(0, Math.min(8, -Math.floor(Math.log10(perPx))));
  const a = Math.abs(x);
  if (a !== 0 && (a >= 1e6 || a < 1e-4)) return x.toExponential(3);
  return x.toFixed(decimals);
}
