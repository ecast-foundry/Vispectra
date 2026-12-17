import { state } from './state.js';
import { attachDirectEdit } from './directEdit.js';
import { render } from './renderer.js';
import { drawDoeFigure } from './doe.js';
import { plainRichText } from './richText.js';
import { t } from '../i18n.js';
import { marginsFor } from './sizes.js';
import { resolveStack, segmentsFor, stackLayout } from './stack.js';
import { SVG_NS } from '../util/dom.js';
import { attachInteraction } from './interaction.js';
import { attachAnnotationEditor } from './annotationEditor.js';
import { updateRangePanel } from '../ui/rangePanel.js';

/**
 * Whether X, in the order of the rows, turns back by more than a tenth of
 * its range at least once (a voltammogram, a hysteresis loop): drawn
 * sorted, its branches would interleave. Noise and small steps back (an
 * uneven grid, a Nyquist arc) keep the sorted drawing.
 */
export function turnsBack(points) {
  let lo = Infinity, hi = -Infinity;
  for (const p of points) { if (p.x < lo) lo = p.x; if (p.x > hi) hi = p.x; }
  const tol = 0.1 * (hi - lo);
  if (!(tol > 0)) return false;
  const start = points[0].x;
  let dir = 0, ext = start;
  for (const { x } of points) {
    if (dir === 0) {
      if (x - start > tol) { dir = 1; ext = x; } else if (start - x > tol) { dir = -1; ext = x; }
    } else if (dir > 0) {
      if (x > ext) ext = x; else if (ext - x > tol) return true;
    } else if (x < ext) ext = x; else if (x - ext > tol) return true;
  }
  return false;
}

export function drawPlot(columns, xIndex = 0, yIndices = [1]) {
  const svg = document.getElementById('spectrumSvg');
  if (!svg) return;
  // A designed experiment on: its figure instead of the X–Y one (plot/doe.js).
  if (state.doe?.active && state.doeAnalysis && drawDoeOnPage(svg)) return;
  svg.onpointerdown = null;
  svg.ondblclick = null;
  svg.style.cursor = '';
  document.getElementById('rangePanel')?.removeAttribute('hidden');
  drawFigure(svg, columns, xIndex, yIndices, { interactive: true });
}

/**
 * The design's figure on the page: the shared canvas hidden, and on the
 * 3D surface a drag turns the view (double click: back to the start).
 */
function drawDoeOnPage(svg) {
  const cfg = state.doe.spec?.figure || {};
  const ctx = drawDoeFigure(svg, state.doeAnalysis, cfg);
  if (!ctx) return false;
  const canvas = document.getElementById('plotCanvas');
  if (canvas) canvas.style.display = 'none';
  // The X–Y range has nothing to do here.
  document.getElementById('rangePanel')?.setAttribute('hidden', '');
  const title = document.createElementNS(SVG_NS, 'title');
  title.textContent = `${t(`doe_fig_${ctx.kind}`)}: ${ctx.fig.fit?.response.name || ''}`;
  svg.insertBefore(title, svg.firstChild);
  svg.onpointerdown = null;
  svg.ondblclick = null;
  if (ctx.kind === 'surface3d') {
    svg.style.cursor = 'grab';
    svg.onpointerdown = (e) => {
      const start = { x: e.clientX, y: e.clientY, az: ctx.fig.azimuth, el: ctx.fig.elevation };
      svg.setPointerCapture?.(e.pointerId);
      svg.style.cursor = 'grabbing';
      let frame = 0;
      const move = (ev) => {
        const fig = { ...(state.doe.spec.figure || {}), azimuth: start.az + (ev.clientX - start.x) * 0.5, elevation: Math.max(5, Math.min(85, start.el + (ev.clientY - start.y) * 0.3)) };
        state.doe.spec = { ...state.doe.spec, figure: fig };
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => drawDoeOnPage(svg));
      };
      const up = () => { svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up); svg.style.cursor = 'grab'; };
      svg.addEventListener('pointermove', move);
      svg.addEventListener('pointerup', up);
    };
    svg.ondblclick = () => {
      const fig = { ...(state.doe.spec.figure || {}) };
      delete fig.azimuth; delete fig.elevation;
      state.doe.spec = { ...state.doe.spec, figure: fig };
      drawDoeOnPage(svg);
    };
  } else svg.style.cursor = '';
  return true;
}

/**
 * The figure into `svg`. interactive: the page's own (zoom, hover, editing
 * on the figure, the range panel); without it, only the drawing (the
 * command line: plot/headless.js). Returns the render context, or null.
 */
/**
 * A text alternative inside the SVG (WCAG 1.1.1), read by screen readers
 * and kept in the exported file (and, in a PDF, as its title and subject):
 * <title> the figure's title, or "Absorbance against Wavelength (nm)";
 * <desc> what is plotted and the names of the series.
 */
export function textAlternative(svg, yIndices) {
  const plain = (s) => plainRichText(String(s ?? '')).trim();
  const x = plain(state.axisConfig?.x?.label || state.axisDefaults?.x || t('axis_x'));
  const y = plain(state.axisConfig?.y?.label || state.axisDefaults?.y || t('axis_y'));
  const names = yIndices.filter((i) => state.overlayConfig?.[i]?.derivedFrom === undefined)
    .map((i) => plain(state.seriesConfig?.[i]?.label)).filter(Boolean);
  const shown = names.slice(0, 8).join(', ') + (names.length > 8 ? ', …' : '');
  const title = document.createElementNS(SVG_NS, 'title');
  title.textContent = plain(state.graphConfig?.title) || t('figure_alt_title', { y, x });
  const desc = document.createElementNS(SVG_NS, 'desc');
  desc.textContent = t('figure_alt_desc', { y, x, n: names.length, series: shown });
  svg.insertBefore(desc, svg.firstChild);
  svg.insertBefore(title, svg.firstChild);
}

export function drawFigure(svg, columns, xIndex = 0, yIndices = [1], { interactive = false } = {}) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);

  const canvas = interactive ? document.getElementById('plotCanvas') : null;
  if (canvas) {
    const ctx2d = canvas.getContext('2d');
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
  }

  if (!columns || !columns[xIndex] || columns[xIndex].length === 0) {
    state.viewLimits = { minX: null, maxX: null, minY: null, maxY: null };
    state.viewHistory = [{ limits: { minX: null, maxX: null, minY: null, maxY: null }, axis: 'xy' }];
    state.historyIndex = 0;
    return null;
  }
  if (!yIndices || yIndices.length === 0) return null;
  // X of dates or times (compiler/dates.js): only when it is the X drawn.
  {
    const d = state.xDatesFile;
    let lo = Infinity;
    if (d && d.column === xIndex) for (const v of columns[xIndex]) { const n = Number(v); if (v !== null && Number.isFinite(n) && n < lo) lo = n; }
    state.xDates = d && d.column === xIndex ? { kind: d.kind, zone: d.zone, origin: lo } : null;
    // Its choice in the Axes panel, shown only then.
    if (interactive) {
      const box = document.querySelector('.cfg-dates-only');
      if (box) {
        box.hidden = !state.xDates;
        const sel = document.getElementById('ax-x-dates');
        if (sel) sel.value = state.axisConfig.x.dates || 'auto';
      }
    }
  }

  const xData = columns[xIndex];
  const ySeries = yIndices.map(i => columns[i]).filter(col => col !== undefined && col !== null);
  if (ySeries.length === 0) return null;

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

  if (dataPoints.length === 0) return null;
  // X that goes and comes back: the lines are drawn in the order of the rows.
  const pathPoints = turnsBack(dataPoints) ? Object.assign([...dataPoints], { inRowOrder: true }) : null;
  dataPoints.sort((a, b) => a.x - b.x);
  dataPoints.forEach((p, k) => { p.k = k; });

  const baseWidth = state.frame.width;
  const baseHeight = state.frame.height;
  // Margins follow the text sizes (S4 templates); 40/40/60/70 at the defaults.
  const defaultMargin = marginsFor(state.graphConfig.sizes, { hasTitle: !!state.graphConfig.title });

  // The curves on screen, for the panels that list them (ui/stackPanel.js).
  state.lastYIndices = yIndices.filter((i) => state.overlayConfig?.[i]?.derivedFrom === undefined);
  // Several Y over one X (plot/stack.js): each segment drawn on its own.
  if (resolveStack(state.graphConfig.stack).enabled && yIndices.length > 1) {
    const ctx = drawStacked(svg, dataPoints, ySeries, yIndices, baseWidth, baseHeight, defaultMargin);
    if (ctx) textAlternative(svg, yIndices);
    if (ctx && interactive) {
      updateRangePanel(ctx);
      // Hover, pin and box zoom on each segment; a box sets the X range of
      // all of them (each keeps its own Y).
      for (const c of ctx.segments) {
        attachInteraction({
          ...c, dataPoints: c.points, yIndices: c.series, width: c.totalWidth, height: c.totalHeight, xOnly: true,
          redraw: () => drawPlot(columns, xIndex, yIndices),
        });
      }
    }
    return ctx;
  }

  const renderCtx = render(svg, dataPoints, ySeries, state.viewLimits, defaultMargin, baseWidth, baseHeight, yIndices, { pathPoints });
  if (renderCtx) textAlternative(svg, yIndices);
  if (!interactive) return renderCtx;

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
  return renderCtx;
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
  const segments = segmentsFor(st, yIndices, (i) => state.overlayConfig?.[i]?.derivedFrom ?? null);
  let boxes = stackLayout(segments, { height: baseHeight, top: margin.top, bottom: margin.bottom, gap: st.gap });
  svg.setAttribute('viewBox', `0 0 ${baseWidth} ${baseHeight}`);
  svg.parentNode.style.aspectRatio = `${baseWidth} / ${baseHeight}`;

  // What each segment changes of the figure, put back after drawing it.
  const saved = {
    x: state.axisConfig.x, y: state.axisConfig.y, title: state.graphConfig.title,
    legend: state.graphConfig.legend, annotations: state.annotations,
  };
  // opts: left (the Y axes line up on the widest), sharedPower (one
  // factor ×10ⁿ for every segment, written over the first) and labelSize
  // (one size for every Y title).
  const pass = ({ left, right = margin.right, sharedPower = 0, labelSize = 0, inside = [], titles = st.titles }) => {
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
      const oneName = seg.series.length === 1 ? state.seriesConfig?.[seg.series[0]]?.label : '';
      const yRight = st.alternate && i % 2 === 1;
      try {
        state.axisConfig.y = {
          ...saved.y, label: seg.label || oneName || saved.y.label,
          ...(sharedPower ? { factorPower: sharedPower } : {}),
          ...(seg.scale ? { scale: seg.scale } : {}),
          ...(seg.format ? { format: seg.format } : {}),
          ...(seg.factor ? { factor: seg.factor } : {}),
        };
        state.graphConfig.title = i === 0 ? saved.title : '';
        // A legend outside the plot would widen one segment only: inside.
        // One curve is named by its segment's title: no legend there
        // (stack.legends 'all': every segment keeps one).
        // stack.legends 'one': one legend for every curve, in the top
        // segment, or outside the figure: right of it (the plots keep their
        // width) or under it (held by the bottom segment).
        const lg = saved.legend || {};
        const one = st.legends === 'one';
        const holder = lg.position === 'bottom' ? segments.length - 1 : 0;
        const repeats = !one && seg.series.length === 1 && st.legends !== 'all';
        state.graphConfig.legend = {
          ...lg,
          ...(!one && ['right', 'bottom'].includes(lg.position) ? { position: 'auto' } : {}),
          ...(repeats || (one && i !== holder) ? { show: false } : {}),
        };
        const legendExtra = one && i === holder ? segments.filter((_, k) => k !== i).flatMap((s) => s.series) : null;
        // Notes go in their segment (annotation.segment), else in the top one.
        state.annotations = (saved.annotations || []).filter((a) => (a.segment ? a.segment === seg.number : i === 0));
        const c = render(inner, pts, cols.map((j) => ySeries[j]),
          { ...state.viewLimits, minY: seg.min ?? null, maxY: seg.max ?? null },
          { ...margin, top: boxes[i].top, bottom: boxes[i].bottom, left, right },
          baseWidth, boxes[i].h, seg.series,
          { segment: { index: i, first: i === 0, last, pruneTop: i > 0, gap: st.gap, allSeries: yIndices, sharedPower, hideFactor: !!sharedPower && i > 0, labelSize,
            yRight, titles, titleInside: !!inside[i], number: seg.number, legendExtra } });
        // What hover and zoom on this segment need (plot/interaction.js).
        if (c) {
          Object.assign(c, { svg: inner, points: pts, series: seg.series });
          // Wider or taller than its box (labels, a legend outside): drawn at its size, not shrunk.
          inner.setAttribute('width', String(c.totalWidth));
          inner.setAttribute('height', String(c.totalHeight));
        }
        out.push(c);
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
  // Drawn again until the segments agree (at most five times).
  // Titles inside the plots leave the left margin to the numbers alone
  // (it starts at 0 and grows to the widest number).
  let opts = { left: st.titles === 'inside' ? 0 : margin.left, right: margin.right, sharedPower: 0, labelSize: 0, inside: [] };
  let ctxs = pass(opts);
  // The top segment took room above its plot (a scale on the top axis):
  // the figure is shared again so every plot keeps its share.
  const grew = (ctxs[0]?.margin.top ?? margin.top) - boxes[0].top;
  if (grew > 0.5) {
    boxes = stackLayout(segments, { height: baseHeight, top: margin.top, bottom: margin.bottom, gap: st.gap, firstExtra: grew });
    ctxs = pass(opts);
  }
  // A factor shared by every segment is written once only when they are
  // the same quantity: no segment has a Y title of its own (with its unit).
  let sharedFailed = state.axisConfig.y?.factorAt === 'title' || st.segments.some((s) => s.label || s.format || s.factor);
  for (let n = 0; n < 4; n++) {
    if (opts.sharedPower && !ctxs[0]?.yFactorAtAxis) { sharedFailed = true; }
    const powers = new Set(ctxs.map((c) => c.yPower));
    const p = ctxs[0]?.yPower || 0;
    // One rule for the whole figure: when one title has to go inside its
    // plot (its segment is too short), every title goes inside.
    const mixed = ctxs.some((c) => c.yInside) && ctxs.some((c) => !c.yInside);
    const next = {
      titles: st.titles === 'auto' && (mixed || opts.titles === 'inside') ? 'inside' : st.titles,
      left: Math.max(...ctxs.map((c) => c.margin.left)),
      right: Math.max(...ctxs.map((c) => c.margin.right)),
      inside: ctxs.map((c) => !!c.yInside),
      sharedPower: !sharedFailed && powers.size === 1 && p ? p : 0,
      // The titles beside their axes take one size (those inside keep theirs).
      labelSize: Math.min(...ctxs.filter((c) => !c.yInside).map((c) => c.yLabelSize), Infinity),
    };
    if (!Number.isFinite(next.labelSize)) next.labelSize = 0;
    const sizesDiffer = ctxs.some((c) => !c.yInside && c.yLabelSize !== next.labelSize);
    const sameInside = next.inside.every((v, k) => v === !!opts.inside[k]);
    if (next.titles === (opts.titles || st.titles) && next.left === opts.left && next.right === opts.right
      && next.sharedPower === opts.sharedPower && sameInside && !sizesDiffer) break;
    // A new factor changes the titles: their size is looked at again.
    const factorChanged = next.sharedPower !== opts.sharedPower;
    if (next.titles === 'inside' && opts.titles !== 'inside' && st.titles !== 'inside') next.left = 0;
    opts = { ...next, labelSize: factorChanged ? 0 : (sizesDiffer ? next.labelSize : opts.labelSize) };
    ctxs = pass(opts);
  }
  // The segments are SVG: the shared canvas of single plots is hidden
  // (a single plot drawn just before may still paint it in a later frame).
  const canvas = document.getElementById('plotCanvas');
  if (canvas) canvas.style.display = 'none';
  // Labels at the curves' ends, a colour bar or a legend right of the
  // segments: the figure widens to hold them (the plots keep their width).
  const drawn = ctxs.filter(Boolean);
  const W = Math.max(baseWidth, ...drawn.map((c) => c.totalWidth || 0));
  const H = Math.max(baseHeight, ...ctxs.map((c, i) => (c ? boxes[i].y + c.totalHeight : 0)));
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.parentNode.style.aspectRatio = `${W} / ${H}`;
  const last = drawn[drawn.length - 1] || null;
  if (last) Object.assign(last, { segments: drawn, totalWidth: W, totalHeight: H });
  return last;
}
