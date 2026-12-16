import { state } from './state.js';
import { attachDirectEdit } from './directEdit.js';
import { render } from './renderer.js';
import { marginsFor } from './sizes.js';
import { resolveStack, segmentsFor, stackLayout } from './stack.js';
import { SVG_NS } from '../util/dom.js';
import { attachInteraction } from './interaction.js';
import { attachAnnotationEditor } from './annotationEditor.js';
import { updateRangePanel } from '../ui/rangePanel.js';

export function drawPlot(columns, xIndex = 0, yIndices = [1]) {
  const svg = document.getElementById('spectrumSvg');
  if (!svg) return;

  while (svg.firstChild) svg.removeChild(svg.firstChild);

  const canvas = document.getElementById('plotCanvas');
  if (canvas) {
    const ctx2d = canvas.getContext('2d');
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
  }

  if (!columns || !columns[xIndex] || columns[xIndex].length === 0) {
    state.viewLimits = { minX: null, maxX: null, minY: null, maxY: null };
    state.viewHistory = [{ limits: { minX: null, maxX: null, minY: null, maxY: null }, axis: 'xy' }];
    state.historyIndex = 0;
    return;
  }
  if (!yIndices || yIndices.length === 0) return;

  const xData = columns[xIndex];
  const ySeries = yIndices.map(i => columns[i]).filter(col => col !== undefined && col !== null);
  if (ySeries.length === 0) return;

  // Error bars: ± a column of the file, per series (state.errorValues,
  // set by the UI only where they still apply to the plotted values).
  const errCols = yIndices.map((i) => state.errorValues?.[i] || null);
  const hasErrors = errCols.some(Boolean);

  const dataPoints = [];
  for (let i = 0; i < xData.length; i++) {
    if (xData[i] === null || xData[i] === undefined) continue;
    const valX = Number(xData[i]);
    if (!Number.isFinite(valX)) continue;

    const ys = [];
    let hasValidY = false;
    for (let j = 0; j < ySeries.length; j++) {
      const rawY = ySeries[j][i];
      // undefined: this series has no sample in this row (a row added for
      // the fine grid of a trendline); the line goes on through it.
      // null: a real gap; the line breaks.
      if (rawY === undefined) {
        ys.push(undefined);
      } else if (rawY === null) {
        ys.push(null);
      } else {
        const valY = Number(rawY);
        if (Number.isFinite(valY)) { ys.push(valY); hasValidY = true; }
        else { ys.push(null); }
      }
    }
    if (!hasValidY) continue;
    const point = { x: valX, ys };
    if (hasErrors) {
      point.es = errCols.map((c) => {
        const e = c ? Number(c[i]) : NaN;
        return c && c[i] !== null && c[i] !== undefined && Number.isFinite(e) ? Math.abs(e) : null;
      });
    }
    dataPoints.push(point);
  }

  if (dataPoints.length === 0) return;
  dataPoints.sort((a, b) => a.x - b.x);
  dataPoints.forEach((p, k) => { p.k = k; });

  const baseWidth = state.frame.width;
  const baseHeight = state.frame.height;
  // Margins follow the text sizes (S4 templates); 40/40/60/70 at the defaults.
  const defaultMargin = marginsFor(state.graphConfig.sizes, { hasTitle: !!state.graphConfig.title });

  // The curves on screen, for the panels that list them (ui/stackPanel.js).
  state.lastYIndices = [...yIndices];
  // Several Y over one X (plot/stack.js): each segment drawn on its own.
  if (resolveStack(state.graphConfig.stack).enabled && yIndices.length > 1) {
    const ctx = drawStacked(svg, dataPoints, ySeries, yIndices, baseWidth, baseHeight, defaultMargin);
    if (ctx) updateRangePanel(ctx);
    return;
  }

  const renderCtx = render(svg, dataPoints, ySeries, state.viewLimits, defaultMargin, baseWidth, baseHeight, yIndices);

  // Update range panel
  updateRangePanel(renderCtx);

  // Attach interaction (hover, pin, box zoom, dblclick reset)
  attachInteraction({
    ...renderCtx,
    svg,
    dataPoints,
    yIndices,
    width: renderCtx.totalWidth,
    height: renderCtx.totalHeight,
    redraw: () => drawPlot(columns, xIndex, yIndices)
  });

  // Editing annotations: a layer over everything takes the pointer.
  attachAnnotationEditor({
    svg, width: renderCtx.totalWidth, height: renderCtx.totalHeight,
    redraw: () => drawPlot(columns, xIndex, yIndices),
  });

  // Figure mode: titles, legend and curves edited on the figure itself.
  attachDirectEdit({ svg, margin: renderCtx.margin, plotWidth: renderCtx.plotWidth, plotHeight: renderCtx.plotHeight });
}

/**
 * A stacked figure: one inner <svg> per segment, each drawn by render()
 * with its own curves and Y axis, all on the same X. Drawn twice when
 * their Y numbers need different room, so that every Y axis lines up on
 * the widest. Returns the bottom segment's context (for the range panel).
 * Zoom by box, hover and editing on the figure are for single plots; the
 * X range of the panel below applies to every segment.
 */
function drawStacked(svg, dataPoints, ySeries, yIndices, baseWidth, baseHeight, margin) {
  const st = resolveStack(state.graphConfig.stack);
  const segments = segmentsFor(st, yIndices);
  const boxes = stackLayout(segments, { height: baseHeight, top: margin.top, bottom: margin.bottom, gap: st.gap });
  svg.setAttribute('viewBox', `0 0 ${baseWidth} ${baseHeight}`);
  svg.parentNode.style.aspectRatio = `${baseWidth} / ${baseHeight}`;

  // What each segment changes of the figure, put back after drawing it.
  const saved = {
    x: state.axisConfig.x, y: state.axisConfig.y, title: state.graphConfig.title,
    legend: state.graphConfig.legend, annotations: state.annotations,
  };
  const pass = (left) => {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const out = [];
    segments.forEach((seg, i) => {
      const last = i === segments.length - 1;
      const inner = document.createElementNS(SVG_NS, 'svg');
      inner.setAttribute('x', '0');
      inner.setAttribute('y', String(boxes[i].y));
      inner.setAttribute('width', String(baseWidth));
      inner.setAttribute('height', String(boxes[i].h));
      inner.setAttribute('overflow', 'visible');
      inner.dataset.segment = String(i);
      svg.appendChild(inner);
      const cols = seg.series.map((idx) => yIndices.indexOf(idx));
      const pts = dataPoints.map((p) => ({ x: p.x, k: p.k, ys: cols.map((j) => p.ys[j]), ...(p.es ? { es: cols.map((j) => p.es[j]) } : {}) }));
      const one = seg.series.length === 1 ? state.seriesConfig?.[seg.series[0]]?.label : '';
      try {
        state.axisConfig.y = { ...saved.y, label: seg.label || one || saved.y.label };
        state.graphConfig.title = i === 0 ? saved.title : '';
        // A legend outside the plot would widen one segment only: inside.
        const lg = saved.legend || {};
        state.graphConfig.legend = ['right', 'bottom'].includes(lg.position) ? { ...lg, position: 'auto' } : lg;
        // Notes belong to the first segment.
        state.annotations = i === 0 ? saved.annotations : [];
        out.push(render(inner, pts, cols.map((j) => ySeries[j]),
          { ...state.viewLimits, minY: null, maxY: null },
          { ...margin, top: boxes[i].top, bottom: boxes[i].bottom, left },
          baseWidth, boxes[i].h, seg.series,
          { segment: { index: i, first: i === 0, last, pruneTop: i > 0, gap: st.gap, allSeries: yIndices } }));
      } finally {
        state.axisConfig.x = saved.x;
        state.axisConfig.y = saved.y;
        state.graphConfig.title = saved.title;
        state.graphConfig.legend = saved.legend;
        state.annotations = saved.annotations;
      }
    });
    return out;
  };
  let ctxs = pass(margin.left);
  const widest = Math.max(...ctxs.map((c) => c.margin.left));
  if (ctxs.some((c) => c.margin.left !== widest)) ctxs = pass(widest);
  // The segments are SVG: the shared canvas of single plots is hidden
  // (a single plot drawn just before may still paint it in a later frame).
  const canvas = document.getElementById('plotCanvas');
  if (canvas) canvas.style.display = 'none';
  return ctxs[ctxs.length - 1] || null;
}
