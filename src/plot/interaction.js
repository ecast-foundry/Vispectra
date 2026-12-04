import { state, clearPin, pushHistory } from './state.js';
import { setSvgRichText } from './richText.js';

const SVG_NS = "http://www.w3.org/2000/svg";

export function attachInteraction(ctx) {
  const { svg, dataPoints, yIndices, mapX, unmapX, unmapY, plotWidth, plotHeight, margin, width, height, baseWidth, baseHeight, redraw } = ctx;

  if (!svg || !Array.isArray(dataPoints) || dataPoints.length === 0) return;

  const hoverGroup = document.createElementNS(SVG_NS, 'g');
  hoverGroup.setAttribute('style', 'display: none; pointer-events: none;');
  const crosshair = document.createElementNS(SVG_NS, 'line');
  crosshair.setAttribute('y1', margin.top);
  crosshair.setAttribute('y2', baseHeight - margin.bottom);
  crosshair.setAttribute('stroke', '#666');
  crosshair.setAttribute('stroke-width', '1');
  crosshair.setAttribute('stroke-dasharray', '4 4');
  hoverGroup.appendChild(crosshair);
  svg.appendChild(hoverGroup);

  const xTooltip = document.createElementNS(SVG_NS, 'g');
  xTooltip.setAttribute('style', 'display: none; pointer-events: none;');
  const xtBg = document.createElementNS(SVG_NS, 'rect');
  xtBg.setAttribute('fill', 'rgba(255, 255, 255, 0.95)');
  xtBg.setAttribute('stroke', '#999');
  xtBg.setAttribute('stroke-width', '1');
  xtBg.setAttribute('rx', '3');
  xtBg.setAttribute('height', '18');
  const xtText = document.createElementNS(SVG_NS, 'text');
  xtText.setAttribute('font-size', '11px');
  xtText.setAttribute('font-family', 'monospace');
  xtText.setAttribute('fill', '#222');
  xtText.setAttribute('y', '13');
  xTooltip.appendChild(xtBg);
  xTooltip.appendChild(xtText);
  svg.appendChild(xTooltip);

  const overlay = document.createElementNS(SVG_NS, 'rect');
  overlay.setAttribute('x', margin.left);
  overlay.setAttribute('y', margin.top);
  overlay.setAttribute('width', plotWidth);
  overlay.setAttribute('height', plotHeight);
  overlay.setAttribute('fill', 'transparent');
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

  const getMousePos = (e) => {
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
    return { minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minY: Math.min(y1, y2), maxY: Math.max(y1, y2) };
  };
  const finite = (lim) => Object.values(lim).every(Number.isFinite) && lim.maxX > lim.minX && lim.maxY > lim.minY;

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
    const label = `X = ${point.x.toFixed(2)}`;
    xtText.textContent = label;
    const textWidth = label.length * 7;
    const boxWidth = textWidth + 12;

    let boxX = mouseX - boxWidth / 2;
    if (boxX < margin.left + 2) boxX = margin.left + 2;
    if (boxX + boxWidth > baseWidth - margin.right - 2) boxX = baseWidth - margin.right - boxWidth - 2;

    const boxY = margin.top + 4;

    xtBg.setAttribute('x', boxX);
    xtBg.setAttribute('y', boxY);
    xtBg.setAttribute('width', boxWidth);
    xtText.setAttribute('x', boxX + 6);
    xtText.setAttribute('y', boxY + 13);

    xTooltip.setAttribute('style', 'display: block; pointer-events: none;');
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
        detail = { x: closest.x, left: mapX(closest.x) / width, top: (margin.top + 26) / height };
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
      const newLimits = {
        minX: Math.min(xA, xB), maxX: Math.max(xA, xB),
        minY: Math.min(yA, yB), maxY: Math.max(yA, yB),
      };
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
    state.viewHistory = [{ limits: { minX: null, maxX: null, minY: null, maxY: null }, axis: 'xy' }];
    state.historyIndex = 0;
    state.viewLimits = { minX: null, maxX: null, minY: null, maxY: null };
    state.isDragging = false;
    clearPin();
    clearAll();
    redraw();
  });
}
