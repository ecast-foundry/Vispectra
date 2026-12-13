import { state } from './state.js';
import { attachDirectEdit } from './directEdit.js';
import { render } from './renderer.js';
import { marginsFor } from './sizes.js';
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
