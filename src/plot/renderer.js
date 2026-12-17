import { generateTicks, formatLabelParts } from './axes.js';
import { axisTicks, thinLabels, decimalsFor, commonPower, titleWithFactor, factorMark, logAxisTicks, niceTicks } from './ticks.js';
import { sizesPx, figureLimits, PT_TO_PX } from './sizes.js';
import { InkGrid, placeLegend, placeLabels, labelDecimals } from './layout.js';
import { state, defaultStyleFor, drawnStyle, dashArrayOf } from './state.js';
import { t, getLanguage } from '../i18n.js';
import { timeTicks } from './timeTicks.js';
import { downsampleMinMaxLTTB } from './downsampler.js';
import { setSvgRichText, plainRichText } from './richText.js';
import { topAxisPlan, topTicks } from './topAxis.js';
import { drawColorBar, colorBarWidth } from './colorBar.js';
import { resolveBreaks, brokenScale, gapAtBreaks } from './breaks.js';
import { isFaded } from '../services/recipe.js';
import { textShade } from '../util/color.js';
import { resolveLegend, layoutLegend, isOutside } from './legendLayout.js';
import { drawAnnotations } from './annotations.js';
import { markerFor, markerIndices, markerPath, LINE_SHAPES, MARKER_SHAPES } from './markers.js';
import { SVG_NS } from '../util/dom.js';
import { colorScale, scaleSwatch } from './colormap.js';


export const getFontStack = (family) => {
  if (family === 'cm') return "'KaTeX_Main', 'Latin Modern Roman', 'CMU Serif', 'Computer Modern', 'Times New Roman', Times, serif";
  if (family === 'serif') return "'Times New Roman', Times, serif";
  if (family === 'sans') return "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  return "'KaTeX_Main', serif";
};

/**
 * Style of a plotted column: a data series (state.seriesConfig) or a
 * curve added by the scientific pipeline, e.g. a baseline
 * (state.overlayConfig, filled by ui.js on every redraw).
 */
/**
 * A series' style, complete. Many places keep a few keys of a series
 * (its name, its time, its sample, a YAML), so color, width or style may
 * be missing: they come from the series' place in the palette, never as
 * "undefined" in the drawing (a PDF refuses a line width that is not a
 * number).
 */
// The colour scale of this drawing (graph.colorBy, plot/colormap.js), set
// at the start of render(); null when off.
let activeScale = null;
// Each data series' place among those drawn (graph.styleCycle 'with': its dash pattern).
let styleRank = new Map();
// Series a highlight fades (services/recipe.js isFaded) stay grey under a colour scale.
/** The colour a data series takes from the scale, or null. */
function scaledColor(index) {
  const own = state.seriesConfig[index];
  if (!activeScale || !own || isFaded(own)) return null;
  return activeScale.color(own[activeScale.by]);
}

function seriesConf(index) {
  const base = baseConf(index);
  const c = base && scaledColor(index);
  if (!c) {
    // A dash pattern along with each colour (not for faded curves, nor curves drawn from others).
    if (!base || isFaded(base) || !styleRank.has(index)) return base;
    const style = drawnStyle(base.style, styleRank.get(index));
    return style === base.style ? base : { ...base, style };
  }
  // Ordered by their colour: one solid line each (the dashes that follow
  // the palette's end would say nothing here).
  return { ...base, color: c, style: ['dashed', 'dotted', 'dashdot'].includes(base.style) ? 'solid' : base.style };
}

function baseConf(index) {
  const conf = state.seriesConfig[index] || state.overlayConfig?.[index];
  if (!conf) return conf;
  const okColor = typeof conf.color === 'string' && conf.color !== '';
  const width = Number(conf.width);
  const okWidth = Number.isFinite(width) && width > 0;
  if (okColor && okWidth && conf.style) return conf;
  const n = state.defaultColors.length;
  const i = Number.isInteger(Number(index)) ? Number(index) : 0;
  return {
    ...conf,
    color: okColor ? conf.color : state.defaultColors[i % n],
    width: okWidth ? width : 1.5,
    style: conf.style || defaultStyleFor(i),
  };
}

/**
 * The labels a figure with direct labels draws: one per legend entry, at
 * the end of its series' curve. Curves coloured by a value are labelled at
 * the two ends of the scale (the smallest and the largest value), with
 * their own names; faded curves (a highlight's "others") are not labelled.
 * → [{ j, label, color }]
 */
function directLabelEntries(entries, ySeries, yIndices) {
  const out = [];
  for (const e of entries) {
    if (e.j === null) continue;
    if (e.scale) {
      const scaled = ySeries.map((_, j) => j).filter((j) => scaledColor(yIndices[j]));
      const val = (j) => Number(state.seriesConfig[yIndices[j]]?.[activeScale.by]);
      const ok = scaled.filter((j) => Number.isFinite(val(j))).sort((a, b) => val(a) - val(b));
      for (const j of ok.length > 1 ? [ok[0], ok[ok.length - 1]] : ok) {
        const conf = seriesConf(yIndices[j]);
        out.push({ j, label: conf?.label || `Col ${yIndices[j]}`, color: conf.color });
      }
      continue;
    }
    const conf = seriesConf(yIndices[e.j]);
    if (!conf || isFaded(conf)) continue;
    out.push({ j: e.j, label: e.label, color: conf.color });
  }
  return out;
}

/** A colour dark enough for text on white (util/color.js). */
export { textShade };

/**
 * Where direct labels go: each at the height of its curve's rightmost
 * point inside the plot, then spread so that none overlaps the next
 * (`h` apart, kept between top and bottom). → the same items with y.
 */
export function spreadLabels(items, h, top, bottom) {
  const out = items.map((d) => ({ ...d, y: d.target })).sort((a, b) => a.y - b.y);
  for (let i = 0; i < out.length; i++) out[i].y = Math.max(out[i].y, i ? out[i - 1].y + h : top);
  for (let i = out.length - 1; i >= 0; i--) out[i].y = Math.min(out[i].y, i < out.length - 1 ? out[i + 1].y - h : bottom);
  for (let i = 0; i < out.length; i++) out[i].y = Math.max(out[i].y, i ? out[i - 1].y + h : top);
  return out;
}

function drawDirectLabels(svg, labels, { points, mapX, mapY, isLogX, isLogY, plot, size, gap, fontStack, kG, hair = 0.5 }) {
  const items = [];
  for (const d of labels) {
    let best = null;
    for (const p of points) {
      const v = p.ys[d.j];
      if (v == null || (isLogY && v <= 0) || (isLogX && p.x <= 0)) continue;
      const px = mapX(p.x), py = mapY(v);
      if (px < plot.left - 0.5 || px > plot.right + 0.5 || py < plot.top - 0.5 || py > plot.bottom + 0.5) continue;
      if (!best || px > best[0]) best = [px, py];
    }
    if (best) items.push({ ...d, end: best[0], target: best[1] });
  }
  const h = size * 1.15;
  const placed = spreadLabels(items, h, plot.top + size * 0.4, plot.bottom - size * 0.2);
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'direct-labels');
  const x = plot.right + gap;
  for (const d of placed) {
    // A leader from the curve's end when the label had to move away from it.
    if (Math.abs(d.y - d.target) > h * 0.4 || d.end < plot.right - gap) {
      const line = document.createElementNS(SVG_NS, 'polyline');
      line.setAttribute('points', `${d.end + 1.5 * kG},${d.target} ${plot.right + 1},${d.target} ${x - 1},${d.y}`);
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', d.color);
      line.setAttribute('stroke-width', String(Math.max(hair, 0.6 * kG)));
      g.appendChild(line);
    }
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', x);
    text.setAttribute('y', d.y + size * 0.35);
    text.setAttribute('font-size', `${size}px`);
    text.setAttribute('font-family', fontStack);
    text.setAttribute('fill', textShade(d.color));
    setSvgRichText(text, d.label);
    g.appendChild(text);
  }
  svg.appendChild(g);
}

/** A colour bar's title: "Time (min)". */
function scaleTitle(scale) {
  const unit = { time: state.science?.timeUnit, conc: state.science?.concUnit, temp: state.science?.tempUnit || 'K' }[scale.by] || '';
  return `${t(`colorby_${scale.by}`)}${unit ? ` (${unit})` : ''}`;
}

/** The legend's line for a colour scale: "Time: 0 – 30 min". */
function scaleLabel(scale) {
  const unit = { time: state.science?.timeUnit, conc: state.science?.concUnit, temp: state.science?.tempUnit || 'K' }[scale.by] || '';
  const f = (v) => String(Number(v.toPrecision(4)));
  return `${t(`colorby_${scale.by}`)}: ${f(scale.min)} – ${f(scale.max)}${unit ? ` ${unit}` : ''}`;
}

// Width of a label as drawn (its marks left out); an estimate without a canvas.
let measureCtx = null;
export function textWidth(text, sizePx, fontStack, weight = '') {
  const plain = plainRichText(String(text ?? ''));
  try {
    measureCtx ||= document.createElement('canvas').getContext('2d');
    measureCtx.font = `${weight} ${sizePx}px ${fontStack}`.trim();
    return measureCtx.measureText(plain).width;
  } catch { return plain.length * sizePx * 0.55; }
}

/**
 * opts.segment: drawing one segment of a stacked figure (plot/stack.js):
 *   { index, first, last, pruneTop, gap, allSeries }. Its clip has its own id, curves are
 *   always SVG (no shared canvas), the X title is drawn only on the last,
 *   and pruneTop makes room over the top Y number (it would touch the
 *   lowest number of the segment above, `gap` px higher).
 */
export function render(svg, dataPoints, ySeries, viewLimits, marginIn, baseWidth, baseHeight, yIndices, opts = {}) {
  const segment = opts.segment || null;
  // A segment's Y title drawn inside its plot: the box an automatic legend avoids.
  let insideTitleBox = null;
  // The margins may grow to hold the axis numbers (below), so a copy.
  const margin = { ...marginIn };
  let plotWidth = baseWidth - margin.left - margin.right;
  let plotHeight = baseHeight - margin.top - margin.bottom;

  const legendCfg = resolveLegend(state.graphConfig.legend);
  // Direct labels: each series' name at the right end of its curve, in
  // its colour, instead of a box (a stacked figure keeps the box).
  const direct = legendCfg.show && legendCfg.position === 'direct' && ySeries.length > 0;
  let showLegend = legendCfg.show && ySeries.length > 0 && !direct;
  // Colour by a value: its range over the data series drawn.
  // In a stacked figure, the order, styles and colour range are the whole figure's.
  const figureSeries = segment?.allSeries || yIndices;
  activeScale = colorScale(state.graphConfig.colorBy, figureSeries.map((i) => state.seriesConfig[i]).filter(Boolean));
  // In a stacked figure the bar goes beside the top segment (the others list nothing for it).
  const sideBar = !!activeScale && activeScale.bar === 'side';
  const barHere = sideBar && (!segment || segment.first);
  styleRank = new Map(figureSeries.filter((i) => state.overlayConfig?.[i]?.derivedFrom === undefined).map((i, k) => [i, k]));

  // Legend entries: one per series, except curves that share a
  // `legendGroup` (e.g. the bands of one fit), which share one entry, and
  // the curves coloured by a value, which share the scale's bar.
  // segment.legendExtra: the curves of the other segments, in the one
  // legend of a stacked figure (stack.legends 'one'); j: null for them.
  const legendEntries = [];
  {
    const seen = new Set();
    const listed = [...ySeries.map((_, j) => [j, yIndices[j]]), ...(segment?.legendExtra || []).map((idx) => [null, idx])];
    if (segment?.legendExtra) listed.sort((a, b) => figureSeries.indexOf(a[1]) - figureSeries.indexOf(b[1]));
    listed.forEach(([j, idx]) => {
      const conf = seriesConf(idx);
      if (scaledColor(idx)) {
        // A bar beside the plot says the scale: no legend entry for it.
        if (seen.has('colorBy') || sideBar) return;
        seen.add('colorBy');
        legendEntries.push({ j, idx, label: scaleLabel(activeScale), grouped: true, scale: true });
      } else if (conf?.legendGroup) {
        if (seen.has(conf.legendGroup)) return;
        seen.add(conf.legendGroup);
        legendEntries.push({ j, idx, label: conf.legendGroupLabel || conf.label, grouped: true });
      } else {
        legendEntries.push({ j, idx, label: conf?.sampleLabel || conf?.label || `Col ${idx}`, grouped: false });
      }
    });
  }

  // Nothing left to list (every curve said by a colour bar): no box.
  if (!legendEntries.length) showLegend = false;

  // ── Style tokens ──
  const fontStack = getFontStack(state.graphConfig.fontFamily);
  const tickDir = state.graphConfig.tickDirection || 'in';
  const mirror = state.graphConfig.mirrorTicks !== false;
  // Which sides of the plot are drawn (graph.frameSides; without it, the
  // box or the two axes, as graph.frame says), their colour, the colour
  // behind the data and of the grid.
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const SIDES = { box: ['left', 'bottom', 'top', 'right'], left_bottom: ['left', 'bottom'], left: ['left'], bottom: ['bottom'], none: [] };
  const sides = new Set(SIDES[state.graphConfig.frameSides] || (state.graphConfig.frame !== false ? SIDES.box : SIDES.left_bottom));
  const AXIS_C = HEX.test(state.graphConfig.axisColor || '') ? state.graphConfig.axisColor : '#000';
  const NUM_C = AXIS_C === '#000' ? '#333' : AXIS_C;
  const PLOT_BG = HEX.test(state.graphConfig.plotBackground || '') ? state.graphConfig.plotBackground : null;
  const GRID_C = HEX.test(state.graphConfig.gridColor || '') ? state.graphConfig.gridColor : null;
  // The minor grid: the same colour, halfway to white.
  const lighter = (hex) => `#${[1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) + 255) / 2).toString(16).padStart(2, '0')).join('')}`;
  const gridMode = state.graphConfig.grid || 'none';
  const legendFrame = state.graphConfig.legendFrame || 'thin';
  const useSuper = state.graphConfig.useSuperExponent !== false;
  // Sizes (S4 templates): px from the pt sizes in graphConfig.sizes.
  // kT/kL/kG scale the offsets that used to be fixed for 12/14/12 px text.
  const SZ = sizesPx(state.graphConfig.sizes);
  const TICK_LEN = SZ.tickLength;
  // The thinnest line drawn (grid, thin frames, leaders): never under what the template's journal accepts.
  const HAIR = Math.max(0.4, figureLimits(state.graphConfig.template).minLine * PT_TO_PX);
  const AXIS_W = String(SZ.axis);
  const kT = SZ.tick / 12, kL = SZ.label / 14, kG = SZ.legend / 12, kTitle = SZ.title / 16;
  // Point markers scale with the text and the axis lines (3.8 px radius,
  // 1.5 px stroke at the default sizes).
  const markerR = (w) => (3 + (w || 1.5)) * kT;
  const MARKER_W = 1.5 * SZ.axis;

  // Shapes along the data curves (plot/markers.js): one per series when
  // the figure asks for them, in the order the series are plotted.
  const graph = state.graphConfig;
  const dataOrder = figureSeries.filter((i) => state.seriesConfig[i]);
  const shapeFor = (idx) => {
    const conf = state.seriesConfig[idx];
    if (!conf || conf.style === 'markers') return null;
    const k = dataOrder.indexOf(idx);
    // Points without a line always carry a shape: theirs, else one per series.
    if (conf.style === 'points') return markerFor(conf, k, graph) || (conf.marker === 'none' ? 'circle' : conf.sampleMarker || MARKER_SHAPES[k % MARKER_SHAPES.length]);
    return markerFor(conf, k, graph);
  };
  const shapeOf = ySeries.map((_, j) => shapeFor(yIndices[j]));
  const shapeR = (w) => (3.4 + 0.7 * (w || 1)) * kT;
  // A curve's own marker size (px across at the usual text size; 0: none,
  // the error bars alone), else one that follows its line width.
  const shapeRadius = (conf) => (Number.isFinite(conf?.markerSize) && conf.markerSize >= 0 ? (conf.markerSize / 2) * kT : shapeR(conf?.width));
  // Drawn without a line joining the samples.
  const noLine = (conf) => conf?.style === 'points' || conf?.style === 'sticks';
  const shapeStroke = (w) => Math.max(0.8, Math.min(2, w || 1));
  const shapeFill = (shape, color) => (LINE_SHAPES.has(shape) ? 'none' : graph.markerFill === 'open' ? '#ffffff' : color);

  // ── Extra space for a legend outside the plot (plot/legendLayout.js) ──
  const legendLabels = legendEntries.map((e) => e.label);
  const legendArgs = () => ({
    n: legendEntries.length,
    widths: legendLabels.map((l) => textWidth(l, SZ.legend, fontStack)),
    moreWidth: textWidth(t('legend_more', { n: 99 }), SZ.legend, fontStack, 'italic'),
    titleWidth: legendCfg.title ? textWidth(legendCfg.title, SZ.legend, fontStack, 'bold') : 0,
    opts: legendCfg, k: kG,
    plot: { left: margin.left, top: margin.top, width: plotWidth, height: plotHeight },
    base: { width: baseWidth, height: baseHeight },
  });
  // The labels drawn next to the curves (direct): which series, and the
  // room they need right of the plot.
  const directLabels = direct ? directLabelEntries(legendEntries, ySeries, yIndices) : [];
  const directGap = 4 * kG;
  const directW = directLabels.length ? Math.max(...directLabels.map((d) => textWidth(d.label, SZ.legend, fontStack))) + directGap + 2 : 0;
  let outsideLegend, totalWidth, totalHeight, barX = 0;
  const frameFigure = () => {
    outsideLegend = showLegend && isOutside(legendCfg.position) ? layoutLegend(legendArgs()) : null;
    totalWidth = baseWidth + (outsideLegend?.extraW || 0) + Math.max(0, directW - margin.right);
    // The colour bar right of everything else (the plot, its direct labels, a legend outside).
    if (barHere) {
      const plotRight = baseWidth - margin.right;
      const used = Math.max(plotRight + directW, outsideLegend ? baseWidth + outsideLegend.extraW : 0);
      barX = used + 14 * kG;
      const w = colorBarWidth({ min: activeScale.min, max: activeScale.max, height: plotHeight, size: SZ.tick, titleSize: SZ.legend, k: kG, title: scaleTitle(activeScale), measure: (s, px) => textWidth(s, px, fontStack) });
      totalWidth = Math.max(totalWidth, barX + w + 10 * kG);
    }
    totalHeight = baseHeight + (outsideLegend?.extraH || 0);
    svg.setAttribute('viewBox', `0 0 ${totalWidth} ${totalHeight}`);
    // Its width is set by the page (ui.js fitPlot) to fill the plot pane;
    // a segment's box is set by the stacked figure (plot/index.js).
    if (!segment) svg.parentNode.style.aspectRatio = `${totalWidth} / ${totalHeight}`;
  };
  frameFigure();

  // ── Canvas ──
  let canvas = document.getElementById('plotCanvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'plotCanvas';
    canvas.style.position = 'absolute';
    canvas.style.top = '0'; canvas.style.left = '0';
    canvas.style.width = '100%'; canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '1';
    svg.parentNode.appendChild(canvas);
  } else {
    const ctx0 = canvas.getContext('2d');
    ctx0.clearRect(0, 0, canvas.width, canvas.height);
  }
  // A stacked figure hides it (plot/index.js); a single plot shows it.
  if (!segment) canvas.style.display = '';

  // ── Scales & limits ──
  const configX = state.axisConfig.x;
  const configY = state.axisConfig.y;
  const isLogX = configX.scale === 'log10';
  // An X of dates or times (compiler/dates.js): calendar ticks, unless the
  // axis asks for the plain numbers (axis.x.dates: number).
  const xDates = state.xDates && !isLogX && configX.dates !== 'number' ? { ...state.xDates, mode: configX.dates === 'elapsed' ? 'elapsed' : 'auto' } : null;
  const isLogY = configY.scale === 'log10';
  const invertX = configX.invert === true;
  const invertY = configY.invert === true;

  const transformX = (v) => isLogX ? Math.log10(Math.max(v, 1e-15)) : v;
  const transformY = (v) => isLogY ? Math.log10(Math.max(v, 1e-15)) : v;
  const inverseTransformX = (v) => isLogX ? Math.pow(10, v) : v;
  const inverseTransformY = (v) => isLogY ? Math.pow(10, v) : v;

  let minX = viewLimits.minX, maxX = viewLimits.maxX;
  if (minX === null || maxX === null) {
    minX = dataPoints[0].x;
    maxX = dataPoints[dataPoints.length - 1].x;
    // Measured points (no line) are not cut in half by the frame.
    // In a stacked figure every segment asks about all the curves, so they share one X.
    if ((segment?.allSeries || yIndices).some((i) => seriesConf(i)?.style === 'points')) {
      if (isLogX && minX > 0) { const f = (maxX / minX) ** 0.04; minX /= f; maxX *= f; }
      else if (!isLogX) {
        // A small margin, out to the next round value so the ends of the
        // axis fall on ticks.
        const range = maxX - minX || 1;
        const raw = range / 8, mag = 10 ** Math.floor(Math.log10(raw));
        const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
        minX = Math.floor((minX - range * 0.02) / step) * step;
        maxX = Math.ceil((maxX + range * 0.02) / step) * step;
      }
    }
  }

  const strictStart = findFirstIndexGreaterThan(dataPoints, minX);
  const strictEnd = findLastIndexLessThan(dataPoints, maxX);
  const drawStart = Math.max(0, strictStart - 1);
  const drawEnd = Math.min(dataPoints.length - 1, strictEnd + 1);
  // An X that goes and comes back (a voltammogram, a hysteresis loop): the
  // lines follow the rows as recorded (opts.pathPoints, all of them: the
  // plot clips); limits and the pointer keep the sorted points.
  const pathPoints = opts.pathPoints || null;
  // A broken X axis (plot/breaks.js): no sample inside a break, and the line stops at it.
  const xBreaksAsked = !isLogX && !xDates ? resolveBreaks(configX.breaks) : [];
  const drawableDataPoints = gapAtBreaks(pathPoints || dataPoints.slice(drawStart, drawEnd + 1), xBreaksAsked);
  const pointsForLimits = dataPoints.slice(strictStart, strictEnd + 1);
  const limitsForY = pointsForLimits.length > 0 ? pointsForLimits : drawableDataPoints;

  let minY = viewLimits.minY, maxY = viewLimits.maxY;
  if (minY === null || maxY === null) {
    minY = Infinity; maxY = -Infinity;
    for (let i = 0; i < limitsForY.length; i++) {
      const p = limitsForY[i];
      for (let j = 0; j < ySeries.length; j++) {
        const y = p.ys[j];
        if (y != null && (!isLogY || y > 0)) {
          const e = p.es?.[j] ?? 0;
          if (y - e < minY) minY = isLogY && y - e <= 0 ? y : y - e;
          if (y + e > maxY) maxY = y + e;
        }
      }
    }
    if (minY === Infinity) { minY = 0; maxY = 1; }
  }

  if (isLogX && minX <= 0) minX = 1e-10;
  if (isLogY && minY <= 0) minY = 1e-10;

  // A margin around the data, unless the axis keeps the data's own limits.
  if (viewLimits.minY === null && !isLogY && configY.limits !== 'data') {
    const yRange = maxY - minY || 1;
    // Data that never go below zero do not get an axis that does.
    const nonNegative = minY >= 0;
    minY -= yRange * 0.05;
    maxY += yRange * 0.05;
    if (nonNegative && minY < 0) minY = 0;
  }

  // ── The numbers of the axes (plot/ticks.js) ──
  // On a linear axis in automatic mode the numbers are chosen knowing
  // their widths and the axis length, so they never touch; the corner
  // always says its value (the axis widened to round numbers, or its
  // ends labelled). Y first: its numbers set the left margin, and the
  // width left sets the X numbers.
  // A number as drawn; with a common factor (×10ⁿ, `power`), divided by it.
  const tickWidth = (cfg, power = 0) => (v, d) => {
    const parts = formatLabelParts(power ? v / 10 ** power : v, d, cfg.format, false, useSuper);
    return textWidth(parts.pre, SZ.tick, fontStack) + (parts.sup ? 0.7 * textWidth(parts.sup, SZ.tick, fontStack) : 0);
  };
  // The width of a log axis's number at t (log10): a decade 10ⁿ, else the
  // value written with three figures (as createLabel draws it).
  const logWidth = (cfg) => (tv, plain = false) => {
    const decade = !plain && Math.abs(tv - Math.round(tv)) < 1e-9;
    const val = 10 ** tv;
    const parts = decade
      ? formatLabelParts(Math.round(tv), 2, cfg.format, true, useSuper)
      : formatLabelParts(Number(val.toPrecision(3)), val < 1 ? Math.ceil(-Math.log10(val)) : 0, cfg.format === 'auto' ? 'fixed' : cfg.format, false, useSuper);
    return textWidth(parts.pre, SZ.tick, fontStack) + (parts.sup ? 0.7 * textWidth(parts.sup, SZ.tick, fontStack) : 0);
  };
  // p: the common factor 10^p written once for the axis; the numbers are
  // chosen, measured and given decimals as they are drawn (divided by it).
  const planOnce = (cfg, lo, hi, isLog, auto, axis, length, p) => {
    const f = 10 ** p;
    const up = (v) => (p ? Number((v * f).toPrecision(12)) : v);
    if (isLog && cfg.format !== 'none') {
      // Decades labelled; the corner says its value (plot/ticks.js).
      const t = logAxisTicks({
        min: lo, max: hi, length, axis, fontPx: SZ.tick, auto, limits: cfg.limits === 'data' ? 'data' : 'loose',
        gap: Number.isFinite(cfg.labelGap) ? cfg.labelGap : null, minor: cfg.minor, measure: logWidth(cfg),
        between: cfg.logNumbers === 'decades' ? 'none' : 'auto',
      });
      return { ...t, decimals: 2, power: 0 };
    }
    if (isLog || (cfg.mode && cfg.mode !== 'auto')) {
      // The user's ticks stay; their numbers are thinned if they would touch.
      const t = generateTicks(lo, hi, cfg, isLog);
      if (isLog || cfg.format === 'none') return { ...t, min: lo, max: hi, labelled: t.ticks, every: 1, power: 0 };
      const scaled = t.ticks.map((v) => v / f);
      const byHand = Number.isInteger(cfg.decimals) ? cfg.decimals : null;
      const decimals = byHand ?? (p ? decimalsFor(scaled) : Math.min(t.decimals, decimalsFor(scaled)));
      const thin = thinLabels(scaled, lo / f, hi / f, {
        axis, length, fontPx: SZ.tick, measure: tickWidth(cfg), gap: Number.isFinite(cfg.labelGap) ? cfg.labelGap : null, decimals,
      });
      // No more decimals than the numbers shown need (a count gives
      // values such as 461.579: those keep the usual ones).
      return {
        ...t, min: lo, max: hi, labelled: thin.labelled.map((s) => t.ticks[scaled.indexOf(s)]), every: thin.every,
        decimals: byHand ?? Math.min(decimals, decimalsFor(thin.labelled)), power: p,
      };
    }
    const t = axisTicks({
      min: lo / f, max: hi / f, length, axis, fontPx: SZ.tick, measure: tickWidth(cfg),
      limits: cfg.limits === 'data' ? 'data' : 'loose', auto,
      gap: Number.isFinite(cfg.labelGap) ? cfg.labelGap : null,
      maxTicks: Number.isInteger(cfg.maxTicks) ? cfg.maxTicks : 0, minor: cfg.minor,
      decimals: Number.isInteger(cfg.decimals) ? cfg.decimals : null,
    });
    if (!p) return { ...t, power: 0 };
    return { ...t, min: up(t.min), max: up(t.max), step: up(t.step), ticks: t.ticks.map(up), labelled: t.labelled.map(up), minorTicks: t.minorTicks.map(up), power: p };
  };
  // The common factor: off, the user's power, or chosen from the numbers
  // (from the data's range, then from the numbers the axis ends up with).
  const planAxis = (cfg, lo, hi, isLog, auto, axis, length) => {
    if (axis === 'x' && xDates && cfg.format !== 'none') {
      return timeTicks({
        min: lo, max: hi, length, fontPx: SZ.tick, measure: (s) => textWidth(s, SZ.tick, fontStack),
        kind: xDates.kind, mode: xDates.mode, origin: xDates.origin, lang: getLanguage(),
        gap: Number.isFinite(cfg.labelGap) ? cfg.labelGap : null,
      });
    }
    if (isLog || cfg.format !== 'auto' || cfg.factor === 'off') return planOnce(cfg, lo, hi, isLog, auto, axis, length, 0);
    if (Number.isInteger(cfg.factorPower)) return planOnce(cfg, lo, hi, isLog, auto, axis, length, cfg.factorPower);
    const p = commonPower([lo, hi]);
    const t = planOnce(cfg, lo, hi, isLog, auto, axis, length, p);
    const p2 = commonPower([...t.labelled, t.min, t.max]);
    return p2 === p ? t : planOnce(cfg, lo, hi, isLog, auto, axis, length, p2);
  };
  // The distance of the numbers from their axis (axis labelPad, px; null:
  // 8 px under X, 10 px beside Y, at the template's scale). Farther X
  // numbers take room from the plot, not from the X title.
  const padX = Number.isFinite(configX.labelPad) ? configX.labelPad : 8 * kT;
  const padY = Number.isFinite(configY.labelPad) ? configY.labelPad : 10 * kT;
  if (padX > 8 * kT && configX.format !== 'none' && (!segment || segment.last)) {
    const d = padX - 8 * kT;
    margin.bottom += d;
    plotHeight -= d;
  }
  // A second X scale on the top axis (plot/topAxis.js): room above the
  // plot for its numbers and its title.
  const topScale = (!segment || segment.first) && !isLogX ? topAxisPlan(state.graphConfig.topAxis, state.axisDefaults?.xUnit) : null;
  const topOut = tickDir === 'in' ? 0 : TICK_LEN;
  if (topScale) {
    const d = topOut + padX + SZ.tick + 6 * kL + SZ.label;
    margin.top += d;
    plotHeight -= d;
  }
  const yTicksData = planAxis(configY, transformY(minY), transformY(maxY), isLogY, viewLimits.minY === null || viewLimits.maxY === null, 'y', plotHeight);
  if (!isLogY) { minY = yTicksData.min; maxY = yTicksData.max; }
  else { minY = inverseTransformY(yTicksData.min); maxY = inverseTransformY(yTicksData.max); }
  // A segment under another: its top number would touch the bottom number
  // of the one above. Room is made over it (a line of text), so it keeps
  // its number and its scale.
  if (segment?.pruneTop && !isLogY && yTicksData.labelled.length > 1 && SZ.tick * 1.6 > (segment.gap || 0)) {
    const top = Math.max(...yTicksData.labelled);
    // 1.6 lines (a number with an exponent, ×10⁴, stands higher), less
    // the space already between the segments.
    const room = SZ.tick * 1.6 - (segment.gap || 0);
    const span = maxY - minY || 1;
    if (((maxY - top) / span) * plotHeight < room && plotHeight > room * 3) {
      // maxY such that the top number sits `room` px below the top.
      maxY = top + (room * (top - minY)) / (plotHeight - room);
      yTicksData.max = maxY;
    }
  }
  // Room for the widest Y number between the axis and its title.
  if (configY.format !== 'none') {
    const wides = yTicksData.labelled.map((v) => (isLogY ? logWidth(configY)(v) : tickWidth(configY, yTicksData.power)(v, yTicksData.decimals)));
    // A segment whose title goes inside its plot needs no room for it.
    const titleRoom = segment?.titleInside ? 4 * kL : 20 * kL + SZ.label * 0.6;
    const need = titleRoom + 6 * kT + Math.max(0, ...wides) + padY;
    // A segment with its Y axis on the right (stack.alternate) takes the room there.
    const side = segment?.yRight ? 'right' : 'left';
    if (need > margin[side]) { plotWidth -= need - margin[side]; margin[side] = need; }
  }
  let xTicksData = planAxis(configX, transformX(minX), transformX(maxX), isLogX, viewLimits.minX === null || viewLimits.maxX === null, 'x', plotWidth);
  // The last X number must not leave the figure.
  if (!isLogX && !xDates && configX.format !== 'none' && xTicksData.labelled.length) {
    const end = invertX ? xTicksData.labelled[0] : xTicksData.labelled[xTicksData.labelled.length - 1];
    const half = tickWidth(configX, xTicksData.power)(end, xTicksData.decimals) / 2 + 2 * kT;
    if (Math.abs(end - (invertX ? xTicksData.min : xTicksData.max)) < 1e-9 * Math.abs(xTicksData.max - xTicksData.min) && half > margin.right) {
      plotWidth -= half - margin.right; margin.right = half;
      xTicksData = planAxis(configX, transformX(minX), transformX(maxX), isLogX, viewLimits.minX === null || viewLimits.maxX === null, 'x', plotWidth);
    }
  }
  if (!isLogX) { minX = xTicksData.min; maxX = xTicksData.max; }
  else { minX = inverseTransformX(xTicksData.min); maxX = inverseTransformX(xTicksData.max); }
  // The breaks inside the range shown; their ticks go (a number inside a gap says nothing).
  const xBreaks = resolveBreaks(xBreaksAsked, minX, maxX);
  const BREAK_GAP = 8 * kT;
  if (xBreaks.length) {
    const out = (v) => !xBreaks.some(([a, b]) => v >= a && v <= b);
    xTicksData = { ...xTicksData, ticks: xTicksData.ticks.filter(out), labelled: xTicksData.labelled.filter(out), minorTicks: (xTicksData.minorTicks || []).filter(out) };
    // A piece with fewer than two numbers gets round numbers of its own.
    const edges = [minX, ...xBreaks.flat(), maxX];
    const span = edges.reduce((sum, v, k) => (k % 2 ? sum + v - edges[k - 1] : sum), 0) || 1;
    for (let k = 0; k < edges.length; k += 2) {
      const [a, b] = [edges[k], edges[k + 1]];
      const inside = xTicksData.labelled.filter((v) => v >= a && v <= b);
      if (inside.length >= 2) continue;
      const w = (plotWidth * (b - a)) / span;
      const nt = niceTicks(a + (b - a) * 0.02, b - (b - a) * 0.02, Math.max(2, Math.round(w / 70)));
      const add = nt.values.filter((v) => !inside.includes(v));
      xTicksData.ticks = [...xTicksData.ticks, ...add].sort((p, q) => p - q);
      xTicksData.labelled = [...xTicksData.labelled, ...add].sort((p, q) => p - q);
      xTicksData.decimals = Math.max(xTicksData.decimals || 0, nt.decimals);
    }
  }
  // A segment's Y title inside its plot (decided on the previous drawing):
  // the axis goes up enough that the curves under the title pass below it.
  if (segment?.titleInside && !isLogY && !isLogX && plotHeight > 0) {
    const raw = configY.label || state.axisDefaults?.y || t('axis_y');
    const boxW = textWidth(raw, SZ.label, fontStack) + SZ.label * 4 + 12 * kL;
    const boxH = SZ.label + 10 * kL;
    const frac = Math.min(1, boxW / Math.max(1, plotWidth));
    // The title sits on the side of its axis: X from that edge.
    const atLow = !segment.yRight !== invertX;
    const span = maxX - minX;
    const x0 = atLow ? minX : maxX - frac * span, x1 = atLow ? minX + frac * span : maxX;
    let d = -Infinity;
    for (const p of dataPoints) {
      if (p.x < x0 || p.x > x1) continue;
      for (const v of p.ys) if (v != null && v > d) d = v;
    }
    const r = boxH / plotHeight;
    if (Number.isFinite(d) && r < 0.6) {
      const need = (d - r * minY) / (1 - r);
      if (need > maxY) { maxY = need; yTicksData.max = maxY; }
    }
  }
  if (margin.left !== marginIn.left || margin.right !== marginIn.right) frameFigure();
  // What the axes look like now, for the panel's warnings.
  // How many of the user's ticks carry a number (1: all), for the axes panel.
  state.axisThinned = { x: xTicksData.every || 1, y: yTicksData.every || 1 };
  try { document.dispatchEvent(new CustomEvent('vispectra:axes')); } catch { /* no page */ }

  const tMinX = transformX(minX), tMaxX = transformX(maxX);
  const tMinY = transformY(minY), tMaxY = transformY(maxY);

  const broken = xBreaks.length ? brokenScale(minX, maxX, xBreaks, { left: margin.left, width: plotWidth, gap: BREAK_GAP, invert: invertX }) : null;
  const mapX = broken ? broken.map : invertX
    ? (x) => margin.left + plotWidth - (tMaxX === tMinX ? 0.5 : (transformX(x) - tMinX) / (tMaxX - tMinX)) * plotWidth
    : (x) => margin.left + (tMaxX === tMinX ? 0.5 : (transformX(x) - tMinX) / (tMaxX - tMinX)) * plotWidth;

  const mapY = invertY
    ? (y) => margin.top + (tMaxY === tMinY ? 0.5 : (transformY(y) - tMinY) / (tMaxY - tMinY)) * plotHeight
    : (y) => margin.top + plotHeight - (tMaxY === tMinY ? 0.5 : (transformY(y) - tMinY) / (tMaxY - tMinY)) * plotHeight;

  const unmapX = broken ? broken.unmap : invertX
    ? (px) => inverseTransformX(tMinX + ((margin.left + plotWidth - px) / plotWidth) * (tMaxX - tMinX))
    : (px) => inverseTransformX(tMinX + ((px - margin.left) / plotWidth) * (tMaxX - tMinX));

  const unmapY = invertY
    ? (py) => inverseTransformY(tMinY + ((py - margin.top) / plotHeight) * (tMaxY - tMinY))
    : (py) => inverseTransformY(tMaxY - ((py - margin.top) / plotHeight) * (tMaxY - tMinY));

  // ── Clip ──
  const clipId = segment ? `plot-clip-area-${segment.index}` : 'plot-clip-area';
  const defs = document.createElementNS(SVG_NS, 'defs');
  defs.innerHTML = `<clipPath id="${clipId}"><rect x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" /></clipPath>`;
  svg.appendChild(defs);

  if (PLOT_BG) {
    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('x', margin.left); bg.setAttribute('y', margin.top);
    bg.setAttribute('width', plotWidth); bg.setAttribute('height', plotHeight);
    bg.setAttribute('fill', PLOT_BG);
    bg.setAttribute('class', 'plot-background');
    svg.appendChild(bg);
  }

  const clippedGroup = document.createElementNS(SVG_NS, 'g');
  clippedGroup.setAttribute('clip-path', `url(#${clipId})`);
  svg.appendChild(clippedGroup);


  // ── Helpers ──
  const createLabel = (val, ticksData, isXAxis, isLog, pos) => {
    const activeConfig = isXAxis ? configX : configY;
    // `val` is the data value; on a log axis the label of a decade is
    // written from its exponent (100 → 10²), any other value as a number.
    const exp = isLog ? Math.log10(val) : NaN;
    // Beside numbers between the decades (1, 2, 5, 10…) a decade is a plain number.
    const decade = isLog && !ticksData.plain && Math.abs(exp - Math.round(exp)) < 1e-9;
    const parts = isLog
      ? (decade
        ? formatLabelParts(Math.round(exp), ticksData.decimals, activeConfig.format, true, useSuper)
        : formatLabelParts(Number(val.toPrecision(3)), val < 1 ? Math.ceil(-Math.log10(val)) : 0, activeConfig.format === 'auto' ? 'fixed' : activeConfig.format, false, useSuper))
      : ticksData.labels?.has(val) ? { pre: ticksData.labels.get(val), sup: null }
        : formatLabelParts(ticksData.power ? val / 10 ** ticksData.power : val, ticksData.decimals, activeConfig.format, isLog, useSuper);
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('font-size', `${SZ.tick}px`);
    text.setAttribute('font-family', fontStack);
    text.setAttribute('fill', NUM_C);

    if (isXAxis) {
      text.setAttribute('x', pos);
      text.setAttribute('y', baseHeight - margin.bottom + padX + SZ.tick);
      text.setAttribute('text-anchor', 'middle');
    } else {
      const onRight = !!segment?.yRight;
      text.setAttribute('x', onRight ? baseWidth - margin.right + padY : margin.left - padY);
      text.setAttribute('y', pos + SZ.tick / 3);
      text.setAttribute('text-anchor', onRight ? 'start' : 'end');
    }

    if (parts.sup === null) {
      text.textContent = parts.pre;
    } else {
      const ts1 = document.createElementNS(SVG_NS, 'tspan');
      ts1.textContent = parts.pre;
      text.appendChild(ts1);
      const ts2 = document.createElementNS(SVG_NS, 'tspan');
      ts2.setAttribute('baseline-shift', 'super');
      ts2.setAttribute('font-size', '0.7em');
      ts2.textContent = parts.sup;
      text.appendChild(ts2);
    }
    return text;
  };

  const drawTickAt = (isXAxis, pos, mirrorSide = false) => {
    // Mirrored ticks only on a side that is drawn (graph.frameSides).
    if (mirrorSide && !sides.has(isXAxis ? 'top' : (segment?.yRight ? 'left' : 'right'))) return;
    const segments = [];
    if (!mirrorSide) {
      if (tickDir === 'in' || tickDir === 'inout') segments.push('in');
      if (tickDir === 'out' || tickDir === 'inout') segments.push('out');
    } else {
      segments.push('in');
    }

    for (const s of segments) {
      const t = document.createElementNS(SVG_NS, 'line');
      if (isXAxis) {
        const baseY = mirrorSide ? margin.top : (baseHeight - margin.bottom);
        t.setAttribute('x1', pos); t.setAttribute('x2', pos);
        if (s === 'in') {
          t.setAttribute('y1', baseY);
          t.setAttribute('y2', mirrorSide ? baseY + TICK_LEN : baseY - TICK_LEN);
        } else {
          t.setAttribute('y1', baseY);
          t.setAttribute('y2', baseY + TICK_LEN);
        }
      } else {
        // The Y axis of a segment may be on the right (stack.alternate).
        const right = mirrorSide !== !!segment?.yRight;
        const baseX = right ? (baseWidth - margin.right) : margin.left;
        const inward = right ? -1 : 1;
        t.setAttribute('y1', pos); t.setAttribute('y2', pos);
        t.setAttribute('x1', baseX);
        // Mirrored ticks point inward either way.
        t.setAttribute('x2', s === 'in' || mirrorSide ? baseX + inward * TICK_LEN : baseX - inward * TICK_LEN);
      }
      t.setAttribute('stroke', AXIS_C);
      t.setAttribute('stroke-width', AXIS_W);
      svg.appendChild(t);
    }
  };

  const drawGridLine = (isXAxis, pos, isMinor) => {
    const line = document.createElementNS(SVG_NS, 'line');
    if (isXAxis) {
      line.setAttribute('x1', pos); line.setAttribute('x2', pos);
      line.setAttribute('y1', margin.top); line.setAttribute('y2', baseHeight - margin.bottom);
    } else {
      line.setAttribute('y1', pos); line.setAttribute('y2', pos);
      line.setAttribute('x1', margin.left); line.setAttribute('x2', baseWidth - margin.right);
    }
    // Quiet, solid hairlines: the grid helps reading, never competes with the data.
    const gd = state.graphConfig.gridDash;
    if (gd === 'dashed') line.setAttribute('stroke-dasharray', '4 3');
    else if (gd === 'dotted') { line.setAttribute('stroke-dasharray', '1 2.5'); line.setAttribute('stroke-linecap', 'round'); }
    line.setAttribute('stroke', GRID_C ? (isMinor ? lighter(GRID_C) : GRID_C) : (isMinor ? '#EEEEEE' : '#DDDDDD'));
    line.setAttribute('stroke-width', String(Math.max(HAIR, SZ.axis * (isMinor ? 0.5 : 0.75))));
    clippedGroup.appendChild(line);
  };

  // ── Minor ticks ──
  xTicksData.minorTicks.forEach(val => {
    const actualVal = inverseTransformX(val);
    const p = mapX(actualVal);
    if (p < margin.left - 1 || p > baseWidth - margin.right + 1) return;
    if (gridMode === 'both') drawGridLine(true, p, true);
    drawTickAt(true, p, false);
    if (mirror && !topScale) drawTickAt(true, p, true);
    if (configX.showMinorLabels && (!segment || segment.last)) {
      const t = createLabel(actualVal, xTicksData, true, isLogX, p);
      t.setAttribute('font-size', `${SZ.minor}px`);
      t.setAttribute('fill', '#999');
      svg.appendChild(t);
    }
  });
  yTicksData.minorTicks.forEach(val => {
    const actualVal = inverseTransformY(val);
    const p = mapY(actualVal);
    if (p < margin.top - 1 || p > baseHeight - margin.bottom + 1) return;
    if (gridMode === 'both') drawGridLine(false, p, true);
    drawTickAt(false, p, false);
    if (mirror) drawTickAt(false, p, true);
    if (configY.showMinorLabels) {
      const t = createLabel(actualVal, yTicksData, false, isLogY, p);
      t.setAttribute('font-size', `${SZ.minor}px`);
      t.setAttribute('fill', '#999');
      svg.appendChild(t);
    }
  });

  // ── Major ticks (a tick too close to a labelled end keeps no number) ──
  const xLabelled = new Set(xTicksData.labelled);
  const yLabelled = new Set(yTicksData.labelled);
  xTicksData.ticks.forEach(val => {
    const actualVal = inverseTransformX(val);
    const p = mapX(actualVal);
    if (p < margin.left - 1 || p > baseWidth - margin.right + 1) return;
    if (gridMode === 'major' || gridMode === 'both') drawGridLine(true, p, false);
    drawTickAt(true, p, false);
    if (mirror && !topScale) drawTickAt(true, p, true);
    // Segments above the bottom one share its X ticks but not its numbers.
    if (xLabelled.has(val) && (!segment || segment.last)) svg.appendChild(createLabel(actualVal, xTicksData, true, isLogX, p));
  });
  yTicksData.ticks.forEach(val => {
    const actualVal = inverseTransformY(val);
    const p = mapY(actualVal);
    if (p < margin.top - 1 || p > baseHeight - margin.bottom + 1) return;
    if (gridMode === 'major' || gridMode === 'both') drawGridLine(false, p, false);
    drawTickAt(false, p, false);
    if (mirror) drawTickAt(false, p, true);
    if (yLabelled.has(val)) svg.appendChild(createLabel(actualVal, yTicksData, false, isLogY, p));
  });

  // ── Frame: the sides asked for (a segment's Y axis on the right always) ──
  const axisGroup = document.createElementNS(SVG_NS, 'g');
  const side = (x1, y1, x2, y2) => {
    const l = document.createElementNS(SVG_NS, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    l.setAttribute('stroke', AXIS_C); l.setAttribute('stroke-width', AXIS_W);
    axisGroup.appendChild(l);
  };
  const L = margin.left, R = baseWidth - margin.right, T = margin.top, B = baseHeight - margin.bottom;
  if (sides.has('bottom')) side(L, B, R, B);
  if (sides.has('left') || (segment && !segment.yRight)) side(L, T, L, B);
  if (sides.has('top')) side(L, T, R, T);
  if (sides.has('right') || segment?.yRight) side(R, T, R, B);

  svg.appendChild(axisGroup);

  // ── Breaks of the X axis: the gap cleared, two slanted strokes on each axis drawn ──
  if (broken) {
    const bg = PLOT_BG || '#ffffff';
    const marks = document.createElementNS(SVG_NS, 'g');
    marks.setAttribute('class', 'axis-breaks');
    const h = 3.5 * kT, d = BREAK_GAP / 2;
    for (const gx of broken.gaps) {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', (gx - d).toFixed(2)); r.setAttribute('y', (T - 1).toFixed(2));
      r.setAttribute('width', (2 * d).toFixed(2)); r.setAttribute('height', (B - T + 2).toFixed(2));
      r.setAttribute('fill', bg);
      marks.appendChild(r);
      for (const y of [B, ...(sides.has('top') ? [T] : [])]) {
        for (const x of [gx - d, gx + d]) {
          const l = document.createElementNS(SVG_NS, 'line');
          l.setAttribute('x1', (x - h * 0.5).toFixed(2)); l.setAttribute('y1', (y + h).toFixed(2));
          l.setAttribute('x2', (x + h * 0.5).toFixed(2)); l.setAttribute('y2', (y - h).toFixed(2));
          l.setAttribute('stroke', AXIS_C); l.setAttribute('stroke-width', AXIS_W);
          marks.appendChild(l);
        }
      }
    }
    svg.appendChild(marks);
  }

  // ── The common factor of an axis (×10ⁿ) ──
  // At the axis (Y: over its numbers; X: under its last number) or in its
  // title, joined to its unit: "Current (×10⁻³ A)", or "(×10⁻³)" when the
  // title has no unit. In the title when asked, in a segment of a stacked
  // figure (each segment is its own quantity; a factor shared by every
  // segment is written once, over the first: segment.sharedPower, the
  // others hideFactor), or when the figure's title or the X title would
  // take its place.
  const factorWidth = (power, size) => textWidth('×10', size, fontStack) + 0.7 * textWidth(String(power), size, fontStack);
  const titleWidth = state.graphConfig.title ? textWidth(state.graphConfig.title, SZ.title, fontStack) : 0;
  const yRight = !!segment?.yRight;
  // A time axis says its date once (within a day), its year, or the unit of the time elapsed.
  const xTitleBase = configX.label || state.axisDefaults?.x || (xDates ? t(`axis_time_${xDates.mode === 'elapsed' ? 'elapsed' : xDates.kind}`) : t('axis_x'));
  const xTitleRaw = xDates && xTicksData.unit ? `${xTitleBase.replace(/\s*\([^)]*\)\s*$/, '')} (${xTicksData.unit})`
    : xDates && xTicksData.context ? `${xTitleBase} (${xTicksData.context})` : xTitleBase;
  const yTitleRaw = configY.label || state.axisDefaults?.y || t('axis_y');
  let yFactor = null;   // 'axis' | 'title' | null
  if (yTicksData.power && configY.format !== 'none' && !segment?.hideFactor) {
    const edge = yRight ? baseWidth - margin.right + padY : margin.left - padY;
    const w = factorWidth(yTicksData.power, SZ.tick);
    const titleLeft = margin.left + plotWidth / 2 - titleWidth / 2;
    const atAxis = configY.factorAt !== 'title' && (!segment || (segment.first && segment.sharedPower))
      && margin.top >= SZ.tick * 1.9 && (!titleWidth || titleLeft > edge + SZ.tick) && (yRight || edge - w > 2);
    yFactor = atAxis ? 'axis' : 'title';
  }
  let xFactor = null;
  const xFactorY = baseHeight - margin.bottom + padX + SZ.tick * 2.3;
  if (xTicksData.power && configX.format !== 'none' && (!segment || segment.last)) {
    const right = margin.left + plotWidth;
    const xTitleRight = margin.left + plotWidth / 2 + textWidth(xTitleRaw, SZ.label, fontStack) / 2;
    const atAxis = configX.factorAt !== 'title' && xTitleRight + SZ.tick < right - factorWidth(xTicksData.power, SZ.tick)
      && xFactorY < baseHeight - 15 * kL - SZ.label * 0.8;
    xFactor = atAxis ? 'axis' : 'title';
  }
  const factorAtAxis = (power, x, y, anchor) => {
    const el = document.createElementNS(SVG_NS, 'text');
    el.setAttribute('font-size', `${SZ.tick}px`);
    el.setAttribute('font-family', fontStack);
    el.setAttribute('fill', '#333');
    el.setAttribute('x', x);
    el.setAttribute('y', y);
    el.setAttribute('text-anchor', anchor);
    el.classList.add('axis-factor');
    setSvgRichText(el, factorMark(power));
    svg.appendChild(el);
  };

  // ── The top X scale: round numbers of its unit where they fall ──
  if (topScale) {
    const { ticks, decimals } = topTicks(topScale, minX, maxX, { length: plotWidth });
    const items = ticks.map((tk) => ({ ...tk, p: mapX(tk.x) }))
      .filter((tk) => tk.p >= margin.left - 1 && tk.p <= margin.left + plotWidth + 1)
      .sort((a, b) => a.p - b.p);
    let edge = -Infinity;
    for (const tk of items) {
      for (const dir of tickDir === 'inout' ? [1, -1] : [tickDir === 'out' ? -1 : 1]) {
        const l = document.createElementNS(SVG_NS, 'line');
        l.setAttribute('x1', tk.p); l.setAttribute('x2', tk.p);
        l.setAttribute('y1', margin.top); l.setAttribute('y2', margin.top + dir * TICK_LEN);
        l.setAttribute('stroke', AXIS_C); l.setAttribute('stroke-width', AXIS_W);
        svg.appendChild(l);
      }
      // A number that would touch the previous one is left out (its tick stays).
      const label = formatLabelParts(tk.value, decimals, 'fixed', false, useSuper).pre;
      const w = textWidth(label, SZ.tick, fontStack);
      if (tk.p - w / 2 < edge + 4 * kT) continue;
      edge = tk.p + w / 2;
      const num = document.createElementNS(SVG_NS, 'text');
      num.setAttribute('x', tk.p);
      num.setAttribute('y', margin.top - topOut - padX);
      num.setAttribute('text-anchor', 'middle');
      num.setAttribute('font-size', `${SZ.tick}px`);
      num.setAttribute('font-family', fontStack);
      num.setAttribute('fill', NUM_C);
      num.textContent = label;
      svg.appendChild(num);
    }
    const title = document.createElementNS(SVG_NS, 'text');
    title.setAttribute('x', margin.left + plotWidth / 2);
    title.setAttribute('y', margin.top - topOut - padX - SZ.tick - 6 * kL);
    title.setAttribute('text-anchor', 'middle');
    title.setAttribute('font-size', `${SZ.label}px`);
    title.setAttribute('font-family', fontStack);
    title.setAttribute('font-weight', 'bold');
    title.setAttribute('fill', '#222');
    setSvgRichText(title, topScale.label || t(`sci.unit.${topScale.unit}`), { subscripts: true });
    svg.appendChild(title);
  }

  // ── Axis labels ──
  const xLabel = document.createElementNS(SVG_NS, 'text');
  xLabel.setAttribute('x', margin.left + plotWidth / 2);
  xLabel.setAttribute('y', baseHeight - 15 * kL);
  xLabel.setAttribute('text-anchor', 'middle');
  xLabel.setAttribute('font-size', `${SZ.label}px`);
  xLabel.setAttribute('font-family', fontStack);
  xLabel.setAttribute('font-weight', 'bold');
  xLabel.setAttribute('fill', '#222');
  // Typed titles (and the figure's title) take subscripts too: E_{g}. A
  // title from the file's header does not ('_' in a column name).
  setSvgRichText(xLabel, xFactor === 'title' ? titleWithFactor(xTitleRaw, xTicksData.power, configX.factorForm) : xTitleRaw, { subscripts: !!configX.label });
  // What can be edited on the figure itself (plot/directEdit.js).
  xLabel.dataset.edit = 'x-label';
  // In a stacked figure only the bottom segment names X.
  if (!segment || segment.last) svg.appendChild(xLabel);
  if (xFactor === 'axis') factorAtAxis(xTicksData.power, margin.left + plotWidth, xFactorY, 'end');

  const yText = yFactor === 'title' ? titleWithFactor(yTitleRaw, yTicksData.power, configY.factorForm) : yTitleRaw;
  // A segment of a stacked figure: its Y title beside its own plot when it
  // fits (smaller if need be), else inside the plot, at its top, level
  // (segment.titleInside: 'auto' | 'side' | 'inside'); segment.labelSize:
  // the size every segment's title takes, so they match.
  let yLabelSize = SZ.label;
  let yInside = false;
  if (segment) {
    const w = textWidth(yText, SZ.label, fontStack, 'bold');
    // One em clear between the titles of two neighbouring segments.
    const room = plotHeight + 2 * Math.min(margin.top, margin.bottom) - SZ.label;
    yInside = segment.titles === 'inside' || (segment.titles !== 'side' && w * 0.8 > room);
    if (!yInside) {
      if (w > room) yLabelSize = Math.max(SZ.tick * 0.8, (SZ.label * room) / w);
      if (segment.labelSize) yLabelSize = Math.min(yLabelSize, segment.labelSize);
    }
  } else {
    // A single plot: its Y title no longer than the plot and half of each
    // margin, so it does not run into the corners (a panel's letter sits
    // there in a mosaic). Smaller if need be, never under the numbers' 0.8.
    const w = textWidth(yText, SZ.label, fontStack, 'bold');
    const room = plotHeight + Math.min(margin.top, margin.bottom);
    if (w > room) yLabelSize = Math.max(SZ.tick * 0.8, (SZ.label * room) / w);
  }
  const yLabel = document.createElementNS(SVG_NS, 'text');
  if (yInside) {
    // Level, at the top of the plot on the side of its axis, over a white
    // halo so a curve under it does not hide it.
    yLabel.setAttribute('x', yRight ? margin.left + plotWidth - 6 * kL : margin.left + 6 * kL);
    yLabel.setAttribute('y', margin.top + SZ.label + 3 * kL);
    yLabel.setAttribute('text-anchor', yRight ? 'end' : 'start');
    yLabel.setAttribute('paint-order', 'stroke');
    yLabel.setAttribute('stroke', '#fff');
    yLabel.setAttribute('stroke-width', String(3 * kL));
    yLabel.setAttribute('stroke-linejoin', 'round');
    yLabel.classList.add('y-title-inside');
    const w = textWidth(yText, SZ.label, fontStack, 'bold') + 6 * kL;
    insideTitleBox = { x: yRight ? margin.left + plotWidth - w - 6 * kL : margin.left, y: margin.top, w: w + 6 * kL, h: SZ.label + 8 * kL };
  } else if (yRight) {
    // Read top to bottom, on the right of its numbers.
    yLabel.setAttribute('x', margin.top + plotHeight / 2);
    yLabel.setAttribute('y', -(baseWidth - 20 * kL));
    yLabel.setAttribute('transform', 'rotate(90)');
    yLabel.setAttribute('text-anchor', 'middle');
  } else {
    yLabel.setAttribute('x', -margin.top - plotHeight / 2);
    yLabel.setAttribute('y', 20 * kL);
    yLabel.setAttribute('transform', 'rotate(-90)');
    yLabel.setAttribute('text-anchor', 'middle');
  }
  yLabel.setAttribute('font-size', `${yLabelSize}px`);
  yLabel.setAttribute('font-family', fontStack);
  yLabel.setAttribute('font-weight', 'bold');
  yLabel.setAttribute('fill', '#222');
  setSvgRichText(yLabel, yText, { subscripts: !!configY.label });
  yLabel.dataset.edit = 'y-label';
  if (yFactor === 'axis') factorAtAxis(yTicksData.power, yRight ? baseWidth - margin.right + padY : margin.left - padY, margin.top - SZ.tick * 0.9, yRight ? 'start' : 'end');
  const yFactorAtAxis = yFactor === 'axis';

  // Inside the plot it goes over the curves (appended at the end).
  if (!yInside) svg.appendChild(yLabel);

  if (state.graphConfig.title) {
    const titleEl = document.createElementNS(SVG_NS, 'text');
    // Over the plot: centred, or flush with its left or right side.
    const tAlign = ['left', 'right'].includes(state.graphConfig.titleAlign) ? state.graphConfig.titleAlign : 'center';
    titleEl.setAttribute('x', tAlign === 'left' ? margin.left : tAlign === 'right' ? margin.left + plotWidth : margin.left + plotWidth / 2);
    titleEl.setAttribute('y', 25 * kTitle);
    titleEl.setAttribute('text-anchor', tAlign === 'left' ? 'start' : tAlign === 'right' ? 'end' : 'middle');
    titleEl.setAttribute('font-size', `${SZ.title}px`);
    titleEl.setAttribute('font-family', fontStack);
    titleEl.setAttribute('font-weight', 'bold');
    titleEl.setAttribute('fill', '#222');
    setSvgRichText(titleEl, state.graphConfig.title, { subscripts: true });
    titleEl.dataset.edit = 'title';
    svg.appendChild(titleEl);
  }

  /** The markers of series j as one SVG path ('' when it has none). */
  function shapesPath(j, sConf) {
    const shape = shapeOf[j];
    if (!shape) return '';
    const ys = drawableDataPoints.map((p) => {
      const v = p.ys[j];
      return v == null || (isLogY && v <= 0) || (isLogX && p.x <= 0) ? null : v;
    });
    const r = shapeRadius(sConf);
    if (!(r > 0)) return '';
    const at = sConf.style === 'points'
      ? ys.flatMap((v, i) => (v === null ? [] : [i]))
      : markerIndices(ys, dataOrder.indexOf(j), dataOrder.length, graph.markerCount || 10);
    return at.map((i) => markerPath(shape, mapX(drawableDataPoints[i].x), mapY(ys[i]), r)).join('');
  }

  /** Error bars of series j (± a column of the file) as one SVG path. */
  function errorBarsPath(j) {
    let d = '';
    const cap = 2.5 * kT;
    for (const p of drawableDataPoints) {
      const y = p.ys[j], e = p.es?.[j];
      if (y == null || !(e > 0) || (isLogX && p.x <= 0) || (isLogY && y <= 0)) continue;
      const px = mapX(p.x);
      const open = isLogY && y - e <= 0;
      const lo = open ? margin.top + plotHeight + 1 : mapY(y - e);
      const hi = mapY(y + e);
      d += `M${px.toFixed(2)} ${lo.toFixed(2)}V${hi.toFixed(2)}`;
      d += `M${(px - cap).toFixed(2)} ${hi.toFixed(2)}H${(px + cap).toFixed(2)}`;
      if (!open) d += `M${(px - cap).toFixed(2)} ${lo.toFixed(2)}H${(px + cap).toFixed(2)}`;
    }
    return d;
  }
  const errorStroke = (w) => Math.max(0.6, HAIR, Math.min(1.2, w || 1));

  /**
   * The band y ± e of series j (errorStyle 'band') as one path: a closed
   * shape per run of samples that have both, broken where one is missing.
   */
  function errorBandPath(j) {
    let d = '';
    let run = [];
    const close = () => {
      if (run.length > 1) {
        d += `M${run.map(([x, hi]) => `${x.toFixed(2)} ${hi.toFixed(2)}`).join('L')}`;
        d += `L${run.slice().reverse().map(([x, , lo]) => `${x.toFixed(2)} ${lo.toFixed(2)}`).join('L')}Z`;
      }
      run = [];
    };
    for (const p of drawableDataPoints) {
      const y = p.ys[j], e = p.es?.[j];
      if (y == null || !(e > 0) || (isLogX && p.x <= 0) || (isLogY && y - e <= 0)) { close(); continue; }
      run.push([mapX(p.x), mapY(y + e), mapY(y - e)]);
    }
    close();
    return d;
  }
  const BAND_OPACITY = 0.2; // the legend's swatch uses the same

  /**
   * The line of series j as SVG path data. Points: none. Sticks: a vertical
   * line from zero (the bottom of a log axis, or the nearest edge when zero
   * is outside) to each sample. join 'runs': the line breaks where X turns
   * back, so repeated measurements (1…5, 1…5) are not joined end to start.
   */
  function linePath(points, j, conf) {
    if (conf.style === 'points') return '';
    let d = '';
    if (conf.style === 'sticks') {
      const y0 = isLogY ? margin.top + plotHeight : Math.min(margin.top + plotHeight, Math.max(margin.top, mapY(0)));
      for (const p of points) {
        const v = p.ys[j];
        if (v == null || (isLogY && v <= 0) || (isLogX && p.x <= 0)) continue;
        const px = mapX(p.x).toFixed(2);
        d += `M${px} ${y0.toFixed(2)}V${mapY(v).toFixed(2)}`;
      }
      return d;
    }
    const runs = conf.join === 'runs';
    let penDown = false, prevX = null, dir = 0;
    for (const p of points) {
      const xVal = p.x, yVal = p.ys[j];
      if (yVal === undefined) continue;
      if (yVal === null || (isLogY && yVal <= 0) || (isLogX && xVal <= 0)) { penDown = false; continue; }
      if (runs && penDown && prevX !== null) {
        const step = Math.sign(xVal - prevX);
        if (dir === 0) dir = step;
        else if (step !== 0 && step !== dir) { penDown = false; dir = 0; }
      }
      if (!penDown) dir = 0;
      prevX = xVal;
      const px = mapX(xVal).toFixed(2), py = mapY(yVal).toFixed(2);
      d += `${penDown ? 'L' : 'M'}${px} ${py}`;
      penDown = true;
    }
    return d;
  }

  // ── Lines ──
  const MAX_POINTS_FOR_SVG_INTERACTIVE = 2000;
  const MAX_POINTS_FOR_SVG_EXPORT = 10000;
  const isExportMode = state.exportMode === true;
  // A segment of a stacked figure is always SVG (the canvas is shared),
  // thinned as for the screen.
  const useCanvas = !segment && !isExportMode && (drawableDataPoints.length > MAX_POINTS_FOR_SVG_INTERACTIVE);

  if (!useCanvas) {
    let sourceData = drawableDataPoints;
    if (isExportMode && sourceData.length > MAX_POINTS_FOR_SVG_EXPORT) {
      sourceData = downsampleForCanvas(sourceData, ySeries, MAX_POINTS_FOR_SVG_EXPORT);
    } else if (segment && !isExportMode && sourceData.length > MAX_POINTS_FOR_SVG_INTERACTIVE) {
      sourceData = downsampleForCanvas(sourceData, ySeries, MAX_POINTS_FOR_SVG_INTERACTIVE);
    }
    for (let j = 0; j < ySeries.length; j++) {
      const originalIndex = yIndices[j];
      const colorIdx = originalIndex % state.defaultColors.length;
      const sConf = seriesConf(originalIndex) || { color: state.defaultColors[colorIdx], style: defaultStyleFor(originalIndex), width: 1.5 };
      const dashArray = dashArrayOf(sConf.style);

      if (sConf.style === 'markers') {
        // Point marks (peaks, onsets…): open circles, no line.
        const r = markerR(sConf.width);
        // Markers are sparse: never downsample them away.
        for (let i = 0; i < drawableDataPoints.length; i++) {
          const xVal = drawableDataPoints[i].x;
          const yVal = drawableDataPoints[i].ys[j];
          if (yVal == null || (isLogY && yVal <= 0) || (isLogX && xVal <= 0)) continue;
          const c = document.createElementNS(SVG_NS, 'circle');
          c.setAttribute('cx', mapX(xVal).toFixed(2));
          c.setAttribute('cy', mapY(yVal).toFixed(2));
          c.setAttribute('r', r);
          c.setAttribute('fill', 'none');
          c.setAttribute('stroke', sConf.color);
          c.setAttribute('stroke-width', MARKER_W);
          clippedGroup.appendChild(c);
        }
        continue;
      }

      const band = sConf.errorStyle === 'band' ? errorBandPath(j) : '';
      if (band) {
        const eb = document.createElementNS(SVG_NS, 'path');
        eb.setAttribute('d', band);
        eb.setAttribute('fill', sConf.color);
        eb.setAttribute('fill-opacity', String(BAND_OPACITY));
        eb.setAttribute('stroke', 'none');
        eb.setAttribute('class', 'series-errorband');
        clippedGroup.appendChild(eb);
      }
      const bars = band || sConf.errorStyle === 'band' ? '' : errorBarsPath(j);
      if (bars) {
        const eb = document.createElementNS(SVG_NS, 'path');
        eb.setAttribute('d', bars);
        eb.setAttribute('fill', 'none');
        eb.setAttribute('stroke', sConf.color);
        eb.setAttribute('stroke-width', errorStroke(sConf.width));
        eb.setAttribute('class', 'series-errorbars');
        clippedGroup.appendChild(eb);
      }
      const pathData = linePath(sourceData, j, sConf);
      if (pathData !== '') {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', pathData);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', sConf.color);
        path.setAttribute('stroke-width', sConf.width);
        path.setAttribute('stroke-dasharray', sConf.style === 'sticks' ? 'none' : dashArray);
        path.setAttribute('stroke-linejoin', 'round');
        if (Number.isFinite(sConf.opacity) && sConf.opacity < 1) path.setAttribute('stroke-opacity', String(Math.max(0, sConf.opacity)));
        path.dataset.series = String(originalIndex);
        clippedGroup.appendChild(path);
      }
      const d = shapesPath(j, sConf);
      if (d) {
        const m = document.createElementNS(SVG_NS, 'path');
        m.setAttribute('d', d);
        m.setAttribute('fill', shapeFill(shapeOf[j], sConf.color));
        m.setAttribute('stroke', sConf.color);
        m.setAttribute('stroke-width', shapeStroke(sConf.width));
        m.setAttribute('stroke-linejoin', 'round');
        m.setAttribute('class', 'series-markers');
        clippedGroup.appendChild(m);
      }
    }
  } else {
    const displayDataPoints = downsampleForCanvas(drawableDataPoints, ySeries, ySeries.length > 10 ? 1000 : 2000);
    requestAnimationFrame(() => {
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale((rect.width / totalWidth) * dpr, (rect.height / totalHeight) * dpr);
      ctx.beginPath();
      ctx.rect(margin.left, margin.top, plotWidth, plotHeight);
      ctx.clip();

      for (let j = 0; j < ySeries.length; j++) {
        const originalIndex = yIndices[j];
        const colorIdx = originalIndex % state.defaultColors.length;
        const sConf = seriesConf(originalIndex) || { color: state.defaultColors[colorIdx], style: defaultStyleFor(originalIndex), width: 1.5 };
        if (sConf.style === 'markers') {
          ctx.setLineDash([]);
          ctx.strokeStyle = sConf.color;
          ctx.lineWidth = MARKER_W;
          const r = markerR(sConf.width);
          // Markers are sparse: use the full data, not the downsampled one.
          for (let i = 0; i < drawableDataPoints.length; i++) {
            const xVal = drawableDataPoints[i].x;
            const yVal = drawableDataPoints[i].ys[j];
            if (yVal == null || (isLogY && yVal <= 0) || (isLogX && xVal <= 0)) continue;
            ctx.beginPath();
            ctx.arc(mapX(xVal), mapY(yVal), r, 0, 2 * Math.PI);
            ctx.stroke();
          }
          continue;
        }
        ctx.beginPath();
        ctx.strokeStyle = sConf.color;
        ctx.lineWidth = sConf.width;
        ctx.lineJoin = 'round';
        if (sConf.style === 'dashed') ctx.setLineDash([6, 4]);
        else if (sConf.style === 'dotted') ctx.setLineDash([2, 4]);
        else if (sConf.style === 'dashdot') ctx.setLineDash([6, 4, 2, 4]);
        else ctx.setLineDash([]);
        const band = sConf.errorStyle === 'band' ? errorBandPath(j) : '';
        if (band && typeof Path2D !== 'undefined') {
          ctx.save();
          ctx.fillStyle = sConf.color;
          ctx.globalAlpha = BAND_OPACITY;
          ctx.fill(new Path2D(band));
          ctx.restore();
        }
        const bars = sConf.errorStyle === 'band' ? '' : errorBarsPath(j);
        if (bars && typeof Path2D !== 'undefined') {
          ctx.save();
          ctx.setLineDash([]);
          ctx.lineWidth = errorStroke(sConf.width);
          ctx.stroke(new Path2D(bars));
          ctx.restore();
        }
        const lp = linePath(displayDataPoints, j, sConf);
        if (sConf.style === 'sticks') ctx.setLineDash([]);
        if (Number.isFinite(sConf.opacity) && sConf.opacity < 1) ctx.globalAlpha = Math.max(0, sConf.opacity);
        if (lp && typeof Path2D !== 'undefined') ctx.stroke(new Path2D(lp));
        ctx.globalAlpha = 1;
        const d = shapesPath(j, sConf);
        if (d && typeof Path2D !== 'undefined') {
          const shape = new Path2D(d);
          ctx.setLineDash([]);
          const fill = shapeFill(shapeOf[j], sConf.color);
          if (fill !== 'none') { ctx.fillStyle = fill; ctx.fill(shape); }
          ctx.lineWidth = shapeStroke(sConf.width);
          ctx.stroke(shape);
        }
      }
    });
  }

  // ── Ink map for the automatic layout (built on first use) ──
  const plotRect = { left: margin.left, top: margin.top, width: plotWidth, height: plotHeight };
  let grid = null;
  const inkGrid = () => {
    if (grid) return grid;
    grid = new InkGrid(baseWidth, baseHeight, 3);
    const stride = Math.max(1, Math.floor(drawableDataPoints.length / 4000));
    for (let j = 0; j < ySeries.length; j++) {
      const conf = seriesConf(yIndices[j]) || {};
      let prev = null;
      const stickBase = conf.style === 'sticks' ? (isLogY ? margin.top + plotHeight : Math.min(margin.top + plotHeight, Math.max(margin.top, mapY(0)))) : null;
      for (let i = 0; i < drawableDataPoints.length; i += conf.style === 'markers' || noLine(conf) ? 1 : stride) {
        const p = drawableDataPoints[i];
        const yv = p.ys[j];
        if (yv === undefined) continue;
        if (yv === null || (isLogY && yv <= 0) || (isLogX && p.x <= 0)) { prev = null; continue; }
        const px = mapX(p.x), py = mapY(yv);
        if (conf.style === 'markers') grid.disc(px, py, markerR(conf.width));
        else if (conf.style === 'points') grid.disc(px, py, Math.max(1, shapeRadius(conf)));
        else if (stickBase !== null) grid.segment(px, stickBase, px, py);
        else if (prev) grid.segment(prev[0], prev[1], px, py);
        else grid.mark(px, py);
        prev = [px, py];
      }
    }
    if (insideTitleBox) {
      const b = insideTitleBox;
      for (let x = b.x; x <= b.x + b.w; x += 2) for (let y = b.y; y <= b.y + b.h; y += 2) grid.mark(x, y);
    }
    return grid.freeze();
  };
  let legendRect = null;

  // What the legend shows, resolved (a mosaic draws one legend for
  // several figures from these: services/mosaic.js).
  state.lastLegendEntries = legendEntries.map((e) => {
    const conf = seriesConf(e.idx) || {};
    const marker = shapeFor(e.idx) || null;
    return {
      label: e.label, color: conf.color, style: conf.style || 'solid', width: conf.width || 1.5,
      marker, fill: marker ? shapeFill(marker, conf.color) : null, sample: conf.linkedSample || null,
      // A fit, peaks…: drawn from a series; a shared legend leaves it out.
      derived: conf.derivedFrom !== undefined,
    };
  });

  // ── Direct labels ──
  if (directLabels.length) drawDirectLabels(svg, directLabels, {
    points: drawableDataPoints, mapX, mapY, isLogX, isLogY,
    plot: { left: margin.left, top: margin.top, right: margin.left + plotWidth, bottom: margin.top + plotHeight },
    size: SZ.legend, gap: directGap, fontStack, kG, hair: Math.max(0.5, HAIR),
  });

  // ── Colour bar (colorBy.bar: side) ──
  if (barHere) {
    drawColorBar(svg, {
      x: barX, top: margin.top, height: plotHeight, min: activeScale.min, max: activeScale.max, color: activeScale.color,
      title: scaleTitle(activeScale), size: SZ.tick, titleSize: SZ.legend, k: kG, fontStack, numColor: NUM_C, axisColor: AXIS_C, axisWidth: AXIS_W,
      format: (v, d) => formatLabelParts(v, d, 'fixed', false, useSuper).pre,
      setText: (el, s) => setSvgRichText(el, s),
    });
  }

  // ── Legend ──
  if (showLegend) {
    const legendGroup = document.createElementNS(SVG_NS, 'g');
    const labels = legendLabels;
    // Where each entry goes (plot/legendLayout.js); 'auto' looks for the
    // box that covers the least drawn data (plot/layout.js).
    const L = outsideLegend || layoutLegend({
      ...legendArgs(),
      place: (w, h) => placeLegend(inkGrid(), plotRect, w, h, { pad: (legendCfg.gap ?? 10) * kG }),
    });
    const symMid = L.symbol / 2;

    // k: legend entry; its series (for the line style) is legendEntries[k].j
    const drawItem = (group, x, y, k) => {
      const origIdx = legendEntries[k].idx;
      const shape = shapeFor(origIdx);
      const colorIdx = origIdx % state.defaultColors.length;
      const conf = seriesConf(origIdx) || { color: state.defaultColors[colorIdx], style: defaultStyleFor(origIdx), width: 1.5 };
      const dashArray = dashArrayOf(conf.style);

      if (legendEntries[k].scale) {
        // The scale as a bar, smallest value on the left: small rectangles,
        // so every export (SVG, PDF, PNG) draws it the same.
        const cells = scaleSwatch(activeScale, 12);
        const w = L.symbol / cells.length, hgt = 6 * kG;
        cells.forEach((color, q) => {
          const r = document.createElementNS(SVG_NS, 'rect');
          r.setAttribute('x', x + q * w); r.setAttribute('y', y - hgt / 2);
          r.setAttribute('width', w + 0.3); r.setAttribute('height', hgt);
          r.setAttribute('fill', color);
          group.appendChild(r);
        });
      } else if (conf.style === 'markers') {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', x + symMid); c.setAttribute('cy', y);
        c.setAttribute('r', markerR(conf.width));
        c.setAttribute('fill', 'none'); c.setAttribute('stroke', conf.color); c.setAttribute('stroke-width', MARKER_W);
        group.appendChild(c);
      } else if (conf.style === 'sticks' && !shape) {
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', x + symMid); line.setAttribute('x2', x + symMid);
        line.setAttribute('y1', y + 5 * kG); line.setAttribute('y2', y - 5 * kG);
        line.setAttribute('stroke', conf.color); line.setAttribute('stroke-width', conf.width);
        group.appendChild(line);
      } else if (conf.style === 'points' && shape) {
        const m = document.createElementNS(SVG_NS, 'path');
        m.setAttribute('d', markerPath(shape, x + symMid, y, shapeRadius(conf) || 2 * kG));
        m.setAttribute('fill', shapeFill(shape, conf.color));
        m.setAttribute('stroke', conf.color);
        m.setAttribute('stroke-width', shapeStroke(conf.width));
        group.appendChild(m);
      } else {
        // A band behind the line when its error is drawn as one.
        if (conf.errorStyle === 'band' && state.errorValues?.[origIdx]) {
          const r = document.createElementNS(SVG_NS, 'rect');
          r.setAttribute('x', x); r.setAttribute('y', y - 4 * kG);
          r.setAttribute('width', L.symbol); r.setAttribute('height', 8 * kG);
          r.setAttribute('fill', conf.color); r.setAttribute('fill-opacity', '0.2');
          group.appendChild(r);
        }
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', x); line.setAttribute('y1', y);
        line.setAttribute('x2', x + L.symbol); line.setAttribute('y2', y);
        line.setAttribute('stroke', conf.color); line.setAttribute('stroke-width', conf.width);
        line.setAttribute('stroke-dasharray', dashArray);
        group.appendChild(line);
        if (shape) {
          const m = document.createElementNS(SVG_NS, 'path');
          m.setAttribute('d', markerPath(shape, x + symMid, y, shapeRadius(conf) || 2 * kG));
          m.setAttribute('fill', shapeFill(shape, conf.color));
          m.setAttribute('stroke', conf.color);
          m.setAttribute('stroke-width', shapeStroke(conf.width));
          group.appendChild(m);
        }
      }

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', x + L.textX); text.setAttribute('y', y + 4 * kG);
      text.setAttribute('font-size', `${SZ.legend}px`);
      text.setAttribute('font-family', fontStack);
      text.setAttribute('fill', legendCfg.textColor);
      // Live values on hover only for single curves, not for groups.
      if (!legendEntries[k].grouped) {
        text.setAttribute('data-legend-col', String(origIdx));
        text.setAttribute('data-legend-label', labels[k]);
      }
      setSvgRichText(text, labels[k]);
      group.appendChild(text);
    };

    // The row that stands for the series left out of a long legend.
    const drawMore = (group, x, y, count) => {
      const dots = document.createElementNS(SVG_NS, 'text');
      dots.setAttribute('x', x + symMid); dots.setAttribute('y', y + 4 * kG);
      dots.setAttribute('text-anchor', 'middle');
      dots.setAttribute('font-size', `${SZ.legend}px`);
      dots.setAttribute('font-family', fontStack);
      dots.setAttribute('fill', '#555');
      dots.textContent = '⋮';
      group.appendChild(dots);
      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', x + L.textX); text.setAttribute('y', y + 4 * kG);
      text.setAttribute('font-size', `${SZ.legend}px`);
      text.setAttribute('font-family', fontStack);
      text.setAttribute('font-style', 'italic');
      text.setAttribute('fill', '#555');
      text.textContent = t('legend_more', { n: count });
      group.appendChild(text);
    };
    const drawSlot = (group, x, y, slot) => (typeof slot === 'number' ? drawItem(group, x, y, slot) : drawMore(group, x, y, slot.more));

    const drawLegendRect = (group, { x, y, w, h }) => {
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', x); rect.setAttribute('y', y);
      rect.setAttribute('width', w); rect.setAttribute('height', h);
      // Square, as the axes frame; the line is the axes' own (thin: 60 %).
      rect.setAttribute('fill', legendCfg.background);
      rect.setAttribute('fill-opacity', String(legendCfg.opacity ?? (legendFrame === 'none' ? 0.8 : 0.92)));
      if (legendFrame === 'none') {
        rect.setAttribute('stroke', 'none');
      } else {
        rect.setAttribute('stroke', '#000');
        rect.setAttribute('stroke-width', legendFrame === 'thin' ? String(Math.max(HAIR, SZ.axis * 0.6)) : AXIS_W);
      }
      group.appendChild(rect);
    };

    if (L.separator) {
      const sep = document.createElementNS(SVG_NS, 'line');
      sep.setAttribute('x1', L.separator.x1); sep.setAttribute('y1', L.separator.y1);
      sep.setAttribute('x2', L.separator.x2); sep.setAttribute('y2', L.separator.y2);
      sep.setAttribute('stroke', '#ddd'); sep.setAttribute('stroke-width', '1');
      sep.setAttribute('stroke-dasharray', '4 4');
      svg.appendChild(sep);
    }
    if (L.box) {
      drawLegendRect(legendGroup, L.box);
      // Inside the plot, labels of marked points keep clear of it.
      if (!outsideLegend) legendRect = { ...L.box };
    }
    if (L.title) {
      const title = document.createElementNS(SVG_NS, 'text');
      title.setAttribute('x', L.title.x); title.setAttribute('y', L.title.y + 4 * kG);
      title.setAttribute('font-size', `${SZ.legend}px`);
      title.setAttribute('font-family', fontStack);
      title.setAttribute('font-weight', 'bold');
      title.setAttribute('fill', legendCfg.textColor);
      setSvgRichText(title, legendCfg.title);
      legendGroup.appendChild(title);
    }
    for (const it of L.items) drawSlot(legendGroup, it.x, it.y, it.slot);

    legendGroup.dataset.edit = 'legend';
    svg.appendChild(legendGroup);
  }

  // ── Labels of marked points (peaks, shoulders, onsets) ──
  // Placed where they cover the least data, never over each other or
  // the legend; far ones get a leader line; the rest are left out.
  if (state.graphConfig.pointLabels !== false) {
    const items = [];
    const fontPx = SZ.tick * 0.9;
    const dec = labelDecimals(maxX - minX);
    ySeries.forEach((_, j) => {
      const conf = seriesConf(yIndices[j]);
      if (!conf || conf.style !== 'markers' || !conf.pointLabels) return;
      const r = markerR(conf.width);
      for (const p of drawableDataPoints) {
        const yv = p.ys[j];
        if (yv == null || p.x < Math.min(minX, maxX) || p.x > Math.max(minX, maxX)) continue;
        const text = `${p.x.toFixed(dec)}${conf.labelUnit ? ` ${conf.labelUnit}` : ''}`;
        const px = mapX(p.x), py = mapY(yv);
        if (py < margin.top || py > margin.top + plotHeight) continue;
        items.push({ x: px, y: py, r, w: text.length * fontPx * 0.62 + 3, h: fontPx * 1.15, priority: -py, text, color: conf.color || '#333' });
      }
    });
    // The same position on several spectra (a peak shared by a series)
    // is one label, on the topmost marker, in a neutral colour.
    items.sort((a, b) => a.y - b.y);
    for (let a = 0; a < items.length; a++) {
      for (let b = items.length - 1; b > a; b--) {
        if (items[b].text === items[a].text && Math.abs(items[b].x - items[a].x) <= 8) {
          if (items[b].color !== items[a].color) items[a].color = '#333';
          items.splice(b, 1);
        }
      }
    }
    // Real widths: an estimate from the number of characters misses
    // superscripts (cm⁻¹) and the font, and then the label spills out of
    // the frame or its leader line ends beside it.
    if (items.length && items.length <= 60) {
      const probe = document.createElementNS(SVG_NS, 'text');
      probe.setAttribute('font-size', `${fontPx}px`);
      probe.setAttribute('font-family', fontStack);
      probe.setAttribute('visibility', 'hidden');
      svg.appendChild(probe);
      probe.setAttribute('x', '0'); probe.setAttribute('y', '0');
      for (const it of items) {
        probe.textContent = it.text;
        let bb = null;
        try { bb = probe.getBBox(); } catch { bb = null; }
        if (bb && bb.width > 0) {
          // Box of the glyphs as drawn; the text's baseline sits `ascent` below its top.
          it.w = bb.width + 3;
          it.h = bb.height + 1;
          it.ascent = -bb.y + 0.5;
        } else {
          it.w = it.text.length * fontPx * 0.62 + 3;
        }
      }
      probe.remove();
    }
    if (items.length && items.length <= 60) {
      const spots = placeLabels(inkGrid(), plotRect, items, { obstacles: legendRect ? [legendRect] : [] });
      const group = document.createElementNS(SVG_NS, 'g');
      group.setAttribute('class', 'point-labels');
      spots.forEach((b, k) => {
        if (!b) return;
        const it = items[k];
        if (b.leader) {
          // From the marker's edge to the nearest point of the label box.
          const tx = Math.max(b.x, Math.min(it.x, b.x + b.w)), ty = Math.max(b.y, Math.min(it.y, b.y + b.h));
          const d = Math.hypot(tx - it.x, ty - it.y) || 1;
          const line = document.createElementNS(SVG_NS, 'line');
          line.setAttribute('x1', (it.x + ((tx - it.x) * it.r) / d).toFixed(2));
          line.setAttribute('y1', (it.y + ((ty - it.y) * it.r) / d).toFixed(2));
          line.setAttribute('x2', tx.toFixed(2)); line.setAttribute('y2', ty.toFixed(2));
          // In the colour of its series: the link to its mark reads at a glance.
          line.setAttribute('stroke', it.color); line.setAttribute('stroke-opacity', '0.7');
          line.setAttribute('stroke-width', String(Math.max(HAIR, 0.5, SZ.axis * 0.6)));
          group.appendChild(line);
        }
        const text = document.createElementNS(SVG_NS, 'text');
        text.setAttribute('x', (b.x + 1.5).toFixed(2));
        text.setAttribute('y', (b.y + (it.ascent ?? b.h * 0.8)).toFixed(2));
        text.setAttribute('font-size', `${fontPx}px`);
        text.setAttribute('font-family', fontStack);
        text.setAttribute('fill', it.color);
        text.textContent = it.text;
        group.appendChild(text);
      });
      svg.appendChild(group);
    }
  }

  // ── Annotations (plot/annotations.js): over everything, exported too ──
  // ink and legend: where a box of molecules placed 'auto' can go.
  const annotationView = { mapX, mapY, unmapX, unmapY, plot: plotRect, ink: inkGrid, legend: legendRect };
  state.annotationView = annotationView;
  state.annotationHits = drawAnnotations(svg, state.annotations, annotationView, {
    fontStack,
    selectedId: isExportMode ? null : state.annotationSelected,
    editing: !isExportMode && state.annotationEditing,
    clipId,
    under: clippedGroup,
  });

  if (yInside) svg.appendChild(yLabel);

  return {
    mapX, mapY, unmapX, unmapY,
    plotWidth, plotHeight,
    minX, maxX, minY, maxY,
    margin, baseWidth, baseHeight,
    totalWidth, totalHeight,
    // For a stacked figure (plot/index.js): the Y factor and title size.
    yPower: yTicksData.power || 0, yFactorAtAxis, yLabelSize, yInside,
  };
}

function findFirstIndexGreaterThan(arr, val) {
  let low = 0, high = arr.length - 1, result = arr.length;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (arr[mid].x >= val) { result = mid; high = mid - 1; }
    else { low = mid + 1; }
  }
  return result;
}

function findLastIndexLessThan(arr, val) {
  let low = 0, high = arr.length - 1, result = -1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (arr[mid].x <= val) { result = mid; low = mid + 1; }
    else { high = mid - 1; }
  }
  return result;
}

function downsampleForCanvas(dataPoints, ySeries, targetPoints) {
  if (dataPoints.length <= targetPoints) return dataPoints;
  // In row order (X turning back), every k-th row: the min-max thinning
  // below needs X sorted and unique.
  if (dataPoints.inRowOrder) {
    const k = Math.ceil(dataPoints.length / targetPoints);
    const out = dataPoints.filter((_, i) => i % k === 0);
    if (out[out.length - 1] !== dataPoints[dataPoints.length - 1]) out.push(dataPoints[dataPoints.length - 1]);
    return out;
  }
  const selectedIndices = new Set();
  const xToIndex = new Map();
  dataPoints.forEach((p, idx) => xToIndex.set(p.x, idx));

  for (let j = 0; j < ySeries.length; j++) {
    const seriesPoints = [];
    for (let i = 0; i < dataPoints.length; i++) {
      if (dataPoints[i].ys[j] != null) {
        seriesPoints.push({ x: dataPoints[i].x, y: dataPoints[i].ys[j] });
      }
    }
    if (seriesPoints.length > targetPoints) {
      const down = downsampleMinMaxLTTB(seriesPoints, targetPoints, 4);
      down.forEach(dp => {
        const origIdx = xToIndex.get(dp.x);
        if (origIdx !== undefined) selectedIndices.add(origIdx);
      });
    } else {
      for (let i = 0; i < dataPoints.length; i++) {
        if (dataPoints[i].ys[j] != null) selectedIndices.add(i);
      }
    }
  }
  const sortedIndices = Array.from(selectedIndices).sort((a, b) => a - b);
  return sortedIndices.map(idx => dataPoints[idx]);
}
