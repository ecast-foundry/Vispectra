import { generateTicks, formatLabelParts } from './axes.js';
import { sizesPx } from './sizes.js';
import { InkGrid, placeLegend, legendBox, placeLabels, labelDecimals, legendGrid, legendSlots } from './layout.js';
import { state } from './state.js';
import { t } from '../i18n.js';
import { downsampleMinMaxLTTB } from './downsampler.js';
import { setSvgRichText } from './richText.js';
import { drawAnnotations } from './annotations.js';
import { markerFor, markerIndices, markerPath, LINE_SHAPES, MARKER_SHAPES } from './markers.js';
import { SVG_NS } from '../util/dom.js';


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
function seriesConf(index) {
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
    style: conf.style || state.defaultStyles[Math.floor(i / n) % state.defaultStyles.length],
  };
}

export function render(svg, dataPoints, ySeries, viewLimits, margin, baseWidth, baseHeight, yIndices) {
  const plotWidth = baseWidth - margin.left - margin.right;
  const plotHeight = baseHeight - margin.top - margin.bottom;

  const legendCfg = state.graphConfig.legend;
  const showLegend = legendCfg.show && ySeries.length > 0;

  // Legend entries: one per series, except curves that share a
  // `legendGroup` (e.g. the bands of one fit), which share one entry.
  const legendEntries = [];
  {
    const seen = new Set();
    ySeries.forEach((_, j) => {
      const conf = seriesConf(yIndices[j]);
      if (conf?.legendGroup) {
        if (seen.has(conf.legendGroup)) return;
        seen.add(conf.legendGroup);
        legendEntries.push({ j, label: conf.legendGroupLabel || conf.label, grouped: true });
      } else {
        legendEntries.push({ j, label: conf?.sampleLabel || conf?.label || `Col ${yIndices[j]}`, grouped: false });
      }
    });
  }

  // ── Style tokens ──
  const fontStack = getFontStack(state.graphConfig.fontFamily);
  const tickDir = state.graphConfig.tickDirection || 'in';
  const mirror = state.graphConfig.mirrorTicks !== false;
  const drawFrame = state.graphConfig.frame !== false;
  const gridMode = state.graphConfig.grid || 'none';
  const legendFrame = state.graphConfig.legendFrame || 'thin';
  const useSuper = state.graphConfig.useSuperExponent !== false;
  // Sizes (S4 templates): px from the pt sizes in graphConfig.sizes.
  // kT/kL/kG scale the offsets that used to be fixed for 12/14/12 px text.
  const SZ = sizesPx(state.graphConfig.sizes);
  const TICK_LEN = SZ.tickLength;
  const AXIS_W = String(SZ.axis);
  const kT = SZ.tick / 12, kL = SZ.label / 14, kG = SZ.legend / 12, kTitle = SZ.title / 16;
  // Point markers scale with the text and the axis lines (3.8 px radius,
  // 1.5 px stroke at the default sizes).
  const markerR = (w) => (3 + (w || 1.5)) * kT;
  const MARKER_W = 1.5 * SZ.axis;

  // Shapes along the data curves (plot/markers.js): one per series when
  // the figure asks for them, in the order the series are plotted.
  const graph = state.graphConfig;
  const dataOrder = [];
  ySeries.forEach((_, j) => { if (state.seriesConfig[yIndices[j]]) dataOrder.push(j); });
  const shapeOf = ySeries.map((_, j) => {
    const conf = state.seriesConfig[yIndices[j]];
    if (!conf || conf.style === 'markers') return null;
    const k = dataOrder.indexOf(j);
    // Points without a line always carry a shape: theirs, else one per series.
    if (conf.style === 'points') return markerFor(conf, k, graph) || (conf.marker === 'none' ? 'circle' : conf.sampleMarker || MARKER_SHAPES[k % MARKER_SHAPES.length]);
    return markerFor(conf, k, graph);
  });
  const shapeR = (w) => (3.4 + 0.7 * (w || 1)) * kT;
  const shapeStroke = (w) => Math.max(0.8, Math.min(2, w || 1));
  const shapeFill = (shape, color) => (LINE_SHAPES.has(shape) ? 'none' : graph.markerFill === 'open' ? '#ffffff' : color);

  // ── Extra space for legend ──
  let extraW = 0, extraH = 0;
  let legendMeta = null;
  if (showLegend) {
    if (legendCfg.position === 'right') {
      const ROW_H = 22 * kG, COL_W = 170 * kG;
      const itemsPerCol = Math.max(1, Math.floor(plotHeight / ROW_H));
      // Up to two columns; more series than that: the short form (legendSlots).
      const n = legendEntries.length;
      const slots = legendSlots(n, n <= 2 * itemsPerCol ? n : itemsPerCol);
      const numCols = Math.ceil(slots.length / itemsPerCol);
      extraW = 30 * kG + numCols * COL_W;
      legendMeta = { itemsPerCol, numCols, ROW_H, COL_W, slots };
    } else if (legendCfg.position === 'bottom') {
      const ROW_H = 22 * kG, ITEM_W = 170 * kG;
      const itemsPerRow = Math.max(1, Math.floor(plotWidth / ITEM_W));
      // Up to three rows; more series than that: the short form.
      const slots = legendSlots(legendEntries.length, 3 * itemsPerRow);
      const numRows = Math.ceil(slots.length / itemsPerRow);
      extraH = 30 * kG + numRows * ROW_H;
      legendMeta = { itemsPerRow, numRows, ROW_H, ITEM_W, slots };
    }
  }

  const totalWidth = baseWidth + extraW;
  const totalHeight = baseHeight + extraH;

  svg.setAttribute('viewBox', `0 0 ${totalWidth} ${totalHeight}`);
  const wrapper = svg.parentNode;
  // Its width is set by the page (ui.js fitPlot) to fill the plot pane.
  wrapper.style.aspectRatio = `${totalWidth} / ${totalHeight}`;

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

  // ── Scales & limits ──
  const configX = state.axisConfig.x;
  const configY = state.axisConfig.y;
  const isLogX = configX.scale === 'log10';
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
    if (yIndices.some((i) => seriesConf(i)?.style === 'points')) {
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
  const drawableDataPoints = dataPoints.slice(drawStart, drawEnd + 1);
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

  if (viewLimits.minY === null && !isLogY) {
    const yRange = maxY - minY || 1;
    minY -= yRange * 0.05;
    maxY += yRange * 0.05;
  }

  const tMinX = transformX(minX), tMaxX = transformX(maxX);
  const tMinY = transformY(minY), tMaxY = transformY(maxY);

  const mapX = invertX
    ? (x) => margin.left + plotWidth - (tMaxX === tMinX ? 0.5 : (transformX(x) - tMinX) / (tMaxX - tMinX)) * plotWidth
    : (x) => margin.left + (tMaxX === tMinX ? 0.5 : (transformX(x) - tMinX) / (tMaxX - tMinX)) * plotWidth;

  const mapY = invertY
    ? (y) => margin.top + (tMaxY === tMinY ? 0.5 : (transformY(y) - tMinY) / (tMaxY - tMinY)) * plotHeight
    : (y) => margin.top + plotHeight - (tMaxY === tMinY ? 0.5 : (transformY(y) - tMinY) / (tMaxY - tMinY)) * plotHeight;

  const unmapX = invertX
    ? (px) => inverseTransformX(tMinX + ((margin.left + plotWidth - px) / plotWidth) * (tMaxX - tMinX))
    : (px) => inverseTransformX(tMinX + ((px - margin.left) / plotWidth) * (tMaxX - tMinX));

  const unmapY = invertY
    ? (py) => inverseTransformY(tMinY + ((py - margin.top) / plotHeight) * (tMaxY - tMinY))
    : (py) => inverseTransformY(tMaxY - ((py - margin.top) / plotHeight) * (tMaxY - tMinY));

  // ── Clip ──
  const clipId = "plot-clip-area";
  const defs = document.createElementNS(SVG_NS, 'defs');
  defs.innerHTML = `<clipPath id="${clipId}"><rect x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" /></clipPath>`;
  svg.appendChild(defs);

  const clippedGroup = document.createElementNS(SVG_NS, 'g');
  clippedGroup.setAttribute('clip-path', `url(#${clipId})`);
  svg.appendChild(clippedGroup);

  const xTicksData = generateTicks(tMinX, tMaxX, configX, isLogX);
  const yTicksData = generateTicks(tMinY, tMaxY, configY, isLogY);

  // ── Helpers ──
  const createLabel = (val, ticksData, isXAxis, isLog, pos) => {
    const activeConfig = isXAxis ? configX : configY;
    // `val` is the data value; on a log axis the label of a decade is
    // written from its exponent (100 → 10²), any other value as a number.
    const exp = isLog ? Math.log10(val) : NaN;
    const decade = isLog && Math.abs(exp - Math.round(exp)) < 1e-9;
    const parts = isLog
      ? (decade
        ? formatLabelParts(Math.round(exp), ticksData.decimals, activeConfig.format, true, useSuper)
        : formatLabelParts(Number(val.toPrecision(3)), val < 1 ? Math.ceil(-Math.log10(val)) : 0, activeConfig.format === 'auto' ? 'fixed' : activeConfig.format, false, useSuper))
      : formatLabelParts(val, ticksData.decimals, activeConfig.format, isLog, useSuper);
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('font-size', `${SZ.tick}px`);
    text.setAttribute('font-family', fontStack);
    text.setAttribute('fill', '#333');

    if (isXAxis) {
      text.setAttribute('x', pos);
      text.setAttribute('y', baseHeight - margin.bottom + 8 * kT + SZ.tick);
      text.setAttribute('text-anchor', 'middle');
    } else {
      text.setAttribute('x', margin.left - 10 * kT);
      text.setAttribute('y', pos + SZ.tick / 3);
      text.setAttribute('text-anchor', 'end');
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
        const baseX = mirrorSide ? (baseWidth - margin.right) : margin.left;
        t.setAttribute('y1', pos); t.setAttribute('y2', pos);
        if (s === 'in') {
          t.setAttribute('x1', baseX);
          t.setAttribute('x2', mirrorSide ? baseX - TICK_LEN : baseX + TICK_LEN);
        } else {
          t.setAttribute('x1', baseX - TICK_LEN);
          t.setAttribute('x2', baseX);
        }
      }
      t.setAttribute('stroke', '#000');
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
    line.setAttribute('stroke', isMinor ? '#EEEEEE' : '#DDDDDD');
    line.setAttribute('stroke-width', String(Math.max(0.4, SZ.axis * (isMinor ? 0.5 : 0.75))));
    clippedGroup.appendChild(line);
  };

  // ── Minor ticks ──
  xTicksData.minorTicks.forEach(val => {
    const actualVal = inverseTransformX(val);
    const p = mapX(actualVal);
    if (p < margin.left - 1 || p > baseWidth - margin.right + 1) return;
    if (gridMode === 'both') drawGridLine(true, p, true);
    drawTickAt(true, p, false);
    if (mirror) drawTickAt(true, p, true);
    if (configX.showMinorLabels) {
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

  // ── Major ticks ──
  xTicksData.ticks.forEach(val => {
    const actualVal = inverseTransformX(val);
    const p = mapX(actualVal);
    if (p < margin.left - 1 || p > baseWidth - margin.right + 1) return;
    if (gridMode === 'major' || gridMode === 'both') drawGridLine(true, p, false);
    drawTickAt(true, p, false);
    if (mirror) drawTickAt(true, p, true);
    svg.appendChild(createLabel(actualVal, xTicksData, true, isLogX, p));
  });
  yTicksData.ticks.forEach(val => {
    const actualVal = inverseTransformY(val);
    const p = mapY(actualVal);
    if (p < margin.top - 1 || p > baseHeight - margin.bottom + 1) return;
    if (gridMode === 'major' || gridMode === 'both') drawGridLine(false, p, false);
    drawTickAt(false, p, false);
    if (mirror) drawTickAt(false, p, true);
    svg.appendChild(createLabel(actualVal, yTicksData, false, isLogY, p));
  });

  // ── Frame (4 sides) ──
  const axisGroup = document.createElementNS(SVG_NS, 'g');
  const bottomAxis = document.createElementNS(SVG_NS, 'line');
  bottomAxis.setAttribute('x1', margin.left); bottomAxis.setAttribute('y1', baseHeight - margin.bottom);
  bottomAxis.setAttribute('x2', baseWidth - margin.right); bottomAxis.setAttribute('y2', baseHeight - margin.bottom);
  bottomAxis.setAttribute('stroke', '#000'); bottomAxis.setAttribute('stroke-width', AXIS_W);
  axisGroup.appendChild(bottomAxis);

  const leftAxis = document.createElementNS(SVG_NS, 'line');
  leftAxis.setAttribute('x1', margin.left); leftAxis.setAttribute('y1', margin.top);
  leftAxis.setAttribute('x2', margin.left); leftAxis.setAttribute('y2', baseHeight - margin.bottom);
  leftAxis.setAttribute('stroke', '#000'); leftAxis.setAttribute('stroke-width', AXIS_W);
  axisGroup.appendChild(leftAxis);

  if (drawFrame) {
    const topAxis = document.createElementNS(SVG_NS, 'line');
    topAxis.setAttribute('x1', margin.left); topAxis.setAttribute('y1', margin.top);
    topAxis.setAttribute('x2', baseWidth - margin.right); topAxis.setAttribute('y2', margin.top);
    topAxis.setAttribute('stroke', '#000'); topAxis.setAttribute('stroke-width', AXIS_W);
    axisGroup.appendChild(topAxis);

    const rightAxis = document.createElementNS(SVG_NS, 'line');
    rightAxis.setAttribute('x1', baseWidth - margin.right); rightAxis.setAttribute('y1', margin.top);
    rightAxis.setAttribute('x2', baseWidth - margin.right); rightAxis.setAttribute('y2', baseHeight - margin.bottom);
    rightAxis.setAttribute('stroke', '#000'); rightAxis.setAttribute('stroke-width', AXIS_W);
    axisGroup.appendChild(rightAxis);
  }

  svg.appendChild(axisGroup);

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
  setSvgRichText(xLabel, configX.label || state.axisDefaults?.x || t('axis_x'), { subscripts: !!configX.label });
  // What can be edited on the figure itself (plot/directEdit.js).
  xLabel.dataset.edit = 'x-label';
  svg.appendChild(xLabel);

  const yLabel = document.createElementNS(SVG_NS, 'text');
  yLabel.setAttribute('x', -margin.top - plotHeight / 2);
  yLabel.setAttribute('y', 20 * kL);
  yLabel.setAttribute('transform', 'rotate(-90)');
  yLabel.setAttribute('text-anchor', 'middle');
  yLabel.setAttribute('font-size', `${SZ.label}px`);
  yLabel.setAttribute('font-family', fontStack);
  yLabel.setAttribute('font-weight', 'bold');
  yLabel.setAttribute('fill', '#222');
  setSvgRichText(yLabel, configY.label || state.axisDefaults?.y || t('axis_y'), { subscripts: !!configY.label });
  yLabel.dataset.edit = 'y-label';
  svg.appendChild(yLabel);

  if (state.graphConfig.title) {
    const titleEl = document.createElementNS(SVG_NS, 'text');
    titleEl.setAttribute('x', margin.left + plotWidth / 2);
    titleEl.setAttribute('y', 25 * kTitle);
    titleEl.setAttribute('text-anchor', 'middle');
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
    const r = shapeR(sConf.width);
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
  const errorStroke = (w) => Math.max(0.6, Math.min(1.2, w || 1));

  // ── Lines ──
  const MAX_POINTS_FOR_SVG_INTERACTIVE = 2000;
  const MAX_POINTS_FOR_SVG_EXPORT = 10000;
  const isExportMode = state.exportMode === true;
  const useCanvas = !isExportMode && (drawableDataPoints.length > MAX_POINTS_FOR_SVG_INTERACTIVE);

  if (!useCanvas) {
    let sourceData = drawableDataPoints;
    if (isExportMode && sourceData.length > MAX_POINTS_FOR_SVG_EXPORT) {
      sourceData = downsampleForCanvas(sourceData, ySeries, MAX_POINTS_FOR_SVG_EXPORT);
    }
    for (let j = 0; j < ySeries.length; j++) {
      const originalIndex = yIndices[j];
      const colorIdx = originalIndex % state.defaultColors.length;
      const styleIdx = Math.floor(originalIndex / state.defaultColors.length) % state.defaultStyles.length;
      const sConf = seriesConf(originalIndex) || { color: state.defaultColors[colorIdx], style: state.defaultStyles[styleIdx], width: 1.5 };
      let dashArray = 'none';
      if (sConf.style === 'dashed') dashArray = '6 4';
      if (sConf.style === 'dotted') dashArray = '2 4';
      if (sConf.style === 'dashdot') dashArray = '6 4 2 4';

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

      const bars = errorBarsPath(j);
      if (bars) {
        const eb = document.createElementNS(SVG_NS, 'path');
        eb.setAttribute('d', bars);
        eb.setAttribute('fill', 'none');
        eb.setAttribute('stroke', sConf.color);
        eb.setAttribute('stroke-width', errorStroke(sConf.width));
        eb.setAttribute('class', 'series-errorbars');
        clippedGroup.appendChild(eb);
      }
      let pathData = '';
      let penDown = false;
      // Points without a line: no path. A row this series has no sample
      // in (undefined: the fine grid of a trendline) does not break it.
      for (let i = 0; sConf.style !== 'points' && i < sourceData.length; i++) {
        const xVal = sourceData[i].x;
        const yVal = sourceData[i].ys[j];
        if (yVal === undefined) continue;
        if (yVal === null || (isLogY && yVal <= 0) || (isLogX && xVal <= 0)) { penDown = false; continue; }
        const px = mapX(xVal);
        const py = mapY(yVal);
        if (!penDown) { pathData += ` M ${px.toFixed(2)} ${py.toFixed(2)}`; penDown = true; }
        else { pathData += ` L ${px.toFixed(2)} ${py.toFixed(2)}`; }
      }
      if (pathData !== '') {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', pathData.trim());
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', sConf.color);
        path.setAttribute('stroke-width', sConf.width);
        path.setAttribute('stroke-dasharray', dashArray);
        path.setAttribute('stroke-linejoin', 'round');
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
        const styleIdx = Math.floor(originalIndex / state.defaultColors.length) % state.defaultStyles.length;
        const sConf = seriesConf(originalIndex) || { color: state.defaultColors[colorIdx], style: state.defaultStyles[styleIdx], width: 1.5 };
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
        const bars = errorBarsPath(j);
        if (bars && typeof Path2D !== 'undefined') {
          ctx.save();
          ctx.setLineDash([]);
          ctx.lineWidth = errorStroke(sConf.width);
          ctx.stroke(new Path2D(bars));
          ctx.restore();
        }
        let penDown = false;
        for (let i = 0; sConf.style !== 'points' && i < displayDataPoints.length; i++) {
          const xVal = displayDataPoints[i].x;
          const yVal = displayDataPoints[i].ys[j];
          if (yVal === undefined) continue;
          if (yVal === null || (isLogY && yVal <= 0) || (isLogX && xVal <= 0)) { penDown = false; continue; }
          const px = mapX(xVal);
          const py = mapY(yVal);
          if (!penDown) { ctx.moveTo(px, py); penDown = true; }
          else { ctx.lineTo(px, py); }
        }
        ctx.stroke();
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
      for (let i = 0; i < drawableDataPoints.length; i += conf.style === 'markers' || conf.style === 'points' ? 1 : stride) {
        const p = drawableDataPoints[i];
        const yv = p.ys[j];
        if (yv === undefined) continue;
        if (yv === null || (isLogY && yv <= 0) || (isLogX && p.x <= 0)) { prev = null; continue; }
        const px = mapX(p.x), py = mapY(yv);
        if (conf.style === 'markers') grid.disc(px, py, markerR(conf.width));
        else if (conf.style === 'points') grid.disc(px, py, shapeR(conf.width));
        else if (prev) grid.segment(prev[0], prev[1], px, py);
        else grid.mark(px, py);
        prev = [px, py];
      }
    }
    return grid.freeze();
  };
  let legendRect = null;

  // What the legend shows, resolved (a mosaic draws one legend for
  // several figures from these: services/mosaic.js).
  state.lastLegendEntries = legendEntries.map((e) => {
    const conf = seriesConf(yIndices[e.j]) || {};
    const marker = shapeOf[e.j] || null;
    return {
      label: e.label, color: conf.color, style: conf.style || 'solid', width: conf.width || 1.5,
      marker, fill: marker ? shapeFill(marker, conf.color) : null, sample: conf.linkedSample || null,
      // A fit, peaks…: drawn from a series; a shared legend leaves it out.
      derived: conf.derivedFrom !== undefined,
    };
  });

  // ── Legend ──
  if (showLegend) {
    const legendGroup = document.createElementNS(SVG_NS, 'g');
    const labels = legendEntries.map((e) => e.label);

    // k: legend entry; its series (for the line style) is legendEntries[k].j
    const drawItem = (group, x, y, k) => {
      const index = legendEntries[k].j;
      const origIdx = yIndices[index];
      const colorIdx = origIdx % state.defaultColors.length;
      const styleIdx = Math.floor(origIdx / state.defaultColors.length) % state.defaultStyles.length;
      const conf = seriesConf(origIdx) || { color: state.defaultColors[colorIdx], style: state.defaultStyles[styleIdx], width: 1.5 };
      let dashArray = 'none';
      if (conf.style === 'dashed') dashArray = '6 4';
      if (conf.style === 'dotted') dashArray = '2 4';
      if (conf.style === 'dashdot') dashArray = '6 4 2 4';

      if (conf.style === 'markers') {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', x + 12.5 * kG); c.setAttribute('cy', y);
        c.setAttribute('r', markerR(conf.width));
        c.setAttribute('fill', 'none'); c.setAttribute('stroke', conf.color); c.setAttribute('stroke-width', MARKER_W);
        group.appendChild(c);
      } else if (conf.style === 'points' && shapeOf[index]) {
        const m = document.createElementNS(SVG_NS, 'path');
        m.setAttribute('d', markerPath(shapeOf[index], x + 12.5 * kG, y, shapeR(conf.width)));
        m.setAttribute('fill', shapeFill(shapeOf[index], conf.color));
        m.setAttribute('stroke', conf.color);
        m.setAttribute('stroke-width', shapeStroke(conf.width));
        group.appendChild(m);
      } else {
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', x); line.setAttribute('y1', y);
        line.setAttribute('x2', x + 25 * kG); line.setAttribute('y2', y);
        line.setAttribute('stroke', conf.color); line.setAttribute('stroke-width', conf.width);
        line.setAttribute('stroke-dasharray', dashArray);
        group.appendChild(line);
        const shape = shapeOf[index];
        if (shape) {
          const m = document.createElementNS(SVG_NS, 'path');
          m.setAttribute('d', markerPath(shape, x + 12.5 * kG, y, shapeR(conf.width)));
          m.setAttribute('fill', shapeFill(shape, conf.color));
          m.setAttribute('stroke', conf.color);
          m.setAttribute('stroke-width', shapeStroke(conf.width));
          group.appendChild(m);
        }
      }

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', x + 30 * kG); text.setAttribute('y', y + 4 * kG);
      text.setAttribute('font-size', `${SZ.legend}px`);
      text.setAttribute('font-family', fontStack);
      text.setAttribute('fill', '#222');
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
      dots.setAttribute('x', x + 12.5 * kG); dots.setAttribute('y', y + 4 * kG);
      dots.setAttribute('text-anchor', 'middle');
      dots.setAttribute('font-size', `${SZ.legend}px`);
      dots.setAttribute('font-family', fontStack);
      dots.setAttribute('fill', '#555');
      dots.textContent = '⋮';
      group.appendChild(dots);
      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', x + 30 * kG); text.setAttribute('y', y + 4 * kG);
      text.setAttribute('font-size', `${SZ.legend}px`);
      text.setAttribute('font-family', fontStack);
      text.setAttribute('font-style', 'italic');
      text.setAttribute('fill', '#555');
      text.textContent = t('legend_more', { n: count });
      group.appendChild(text);
    };
    const drawSlot = (group, x, y, slot) => (typeof slot === 'number' ? drawItem(group, x, y, slot) : drawMore(group, x, y, slot.more));

    const drawLegendRect = (group, boxX, boxY, boxWidth, boxHeight) => {
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', boxX); rect.setAttribute('y', boxY);
      rect.setAttribute('width', boxWidth); rect.setAttribute('height', boxHeight);
      // Square, as the axes frame; the line is the axes' own (thin: 60 %).
      if (legendFrame === 'none') {
        rect.setAttribute('fill', 'rgba(255, 255, 255, 0.8)');
        rect.setAttribute('stroke', 'none');
      } else if (legendFrame === 'thin') {
        rect.setAttribute('fill', 'rgba(255, 255, 255, 0.92)');
        rect.setAttribute('stroke', '#000');
        rect.setAttribute('stroke-width', String(Math.max(0.4, SZ.axis * 0.6)));
      } else {
        rect.setAttribute('fill', 'rgba(255, 255, 255, 0.92)');
        rect.setAttribute('stroke', '#000');
        rect.setAttribute('stroke-width', AXIS_W);
      }
      group.appendChild(rect);
    };

    const pos = legendCfg.position;

    if (pos === 'right' && legendMeta) {
      const sepX = baseWidth + 12 * kG;
      const sep = document.createElementNS(SVG_NS, 'line');
      sep.setAttribute('x1', sepX); sep.setAttribute('y1', margin.top);
      sep.setAttribute('x2', sepX); sep.setAttribute('y2', baseHeight - margin.bottom);
      sep.setAttribute('stroke', '#ddd'); sep.setAttribute('stroke-width', '1');
      sep.setAttribute('stroke-dasharray', '4 4');
      svg.appendChild(sep);

      const { itemsPerCol, ROW_H, COL_W, slots } = legendMeta;
      const startX = baseWidth + 30 * kG;
      slots.forEach((slot, j) => {
        const col = Math.floor(j / itemsPerCol);
        const row = j % itemsPerCol;
        drawSlot(legendGroup, startX + col * COL_W, margin.top + row * ROW_H + 15 * kG, slot);
      });
    } else if (pos === 'bottom' && legendMeta) {
      const sepY = baseHeight + 12 * kG;
      const sep = document.createElementNS(SVG_NS, 'line');
      sep.setAttribute('x1', margin.left); sep.setAttribute('y1', sepY);
      sep.setAttribute('x2', baseWidth - margin.right); sep.setAttribute('y2', sepY);
      sep.setAttribute('stroke', '#ddd'); sep.setAttribute('stroke-width', '1');
      sep.setAttribute('stroke-dasharray', '4 4');
      svg.appendChild(sep);

      const { itemsPerRow, ROW_H, ITEM_W, slots } = legendMeta;
      const startY = baseHeight + 30 * kG;
      slots.forEach((slot, j) => {
        const row = Math.floor(j / itemsPerRow);
        const col = j % itemsPerRow;
        drawSlot(legendGroup, margin.left + col * ITEM_W, startY + row * ROW_H, slot);
      });
    } else {
      const itemHeight = 20 * kG;
      const padding = 10 * kG;
      const n = legendEntries.length;
      const width = (texts) => Math.max(120, Math.max(...texts.map((s) => s.length)) * 7 + 60) * kG;
      // A row fits the plot only so many times; past 10 series, two
      // columns, then the short form (plot/layout.js legendGrid).
      const rowsFit = Math.floor((plotHeight - 2 * padding - 10 * kG) / itemHeight);
      const oneRow = Math.floor((plotWidth - 2 * padding - 20 * kG) / width(labels));
      const layout = (legendCfg.layout || 'vertical') === 'horizontal' && n <= oneRow ? 'horizontal' : 'vertical';
      const grid = layout === 'horizontal'
        ? { columns: n, rows: 1, slots: legendSlots(n, n) }
        : legendGrid(n, { rowsFit, twoColumns: 2 * width(labels) <= 0.6 * plotWidth });
      const shown = grid.slots.map((sl) => (typeof sl === 'number' ? labels[sl] : t('legend_more', { n: sl.more }) + '   '));
      const maxLabelWidth = width(shown);

      let boxWidth, boxHeight;
      if (layout === 'horizontal') {
        boxWidth = n * maxLabelWidth + 20 * kG;
        boxHeight = itemHeight + 10 * kG;
      } else {
        boxWidth = grid.columns * maxLabelWidth;
        boxHeight = grid.rows * itemHeight + 10 * kG;
      }

      let boxX = 0, boxY = 0;
      // 'auto': the position whose box covers the least drawn data
      // (curves traced segment by segment, markers, plot/layout.js).
      const box = pos === 'auto'
        ? placeLegend(inkGrid(), plotRect, boxWidth, boxHeight, { pad: padding })
        : legendBox(pos, plotRect, boxWidth, boxHeight, padding);
      boxX = box.x; boxY = box.y;
      legendRect = { x: boxX, y: boxY, w: boxWidth, h: boxHeight };

      drawLegendRect(legendGroup, boxX, boxY, boxWidth, boxHeight);

      grid.slots.forEach((slot, j) => {
        let x, y;
        if (layout === 'horizontal') {
          x = boxX + 10 * kG + j * maxLabelWidth;
          y = boxY + 15 * kG;
        } else {
          // Column by column: the order reads down, then across.
          x = boxX + 10 * kG + Math.floor(j / grid.rows) * maxLabelWidth;
          y = boxY + 15 * kG + (j % grid.rows) * itemHeight;
        }
        drawSlot(legendGroup, x, y, slot);
      });
    }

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
          line.setAttribute('stroke-width', String(Math.max(0.5, SZ.axis * 0.6)));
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

  return {
    mapX, mapY, unmapX, unmapY,
    plotWidth, plotHeight,
    minX, maxX, minY, maxY,
    margin, baseWidth, baseHeight,
    totalWidth, totalHeight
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
