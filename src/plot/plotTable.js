// ============================================================
// PLOT — THE TABLE A FIGURE DRAWS: data plus what the steps drew
// ============================================================
// What analysis steps drew (a baseline, fitted bands, marked peaks, a
// trendline) becomes extra columns of the figure, styled from the series
// it belongs to, with one legend entry per fit or per kind of mark.
// The app (ui.js) and the drawing without a browser (headless.js) build
// the figure's table here, so both draw the same.
// Pure: no DOM; texts through `t`.
// ============================================================

/** Line style of curves drawn by pipeline steps (markers are separate). */
export const OVERLAY_STYLE = {
  baseline: 'dashed',
  fit_total: 'dotted',
  fit_component: 'dashed',
  fit_baseline: 'dashdot',
  tangent: 'dashed',
  trend: 'solid',
  trend_band: 'dotted',
  edge_baseline: 'dashdot',
  sticks_spectrum: 'dashdot',
};

/**
 * @param {object} o
 *   columns, xIndex, yIndices   the treated table and what is plotted
 *   overlays                    applyPipelineDetailed().figureOverlays (or more)
 *   results, steps              to name trendlines and bands
 *   seriesConfig                the series' styles (colour, width)
 *   seriesLabel(i), t(key, p), labelUnit ('' or the X unit's symbol)
 * @returns {{ columns, yIndices, overlayConfig }}
 */
/**
 * The error of each series (± another column of the file, seriesConfig
 * errorColumn), drawn only on values no step has changed: a normalized or
 * smoothed curve is not what they measured.
 * → { values: { series: column }, off: [series whose error is left out] }
 */
export function errorColumns(columns, yIndices, seriesConfig = {}, changed = []) {
  const values = {}, off = [];
  for (const i of yIndices) {
    const e = seriesConfig[i]?.errorColumn;
    if (!Number.isInteger(e) || !columns[e]) continue;
    if (changed.includes(i)) off.push(i);
    else values[i] = columns[e];
  }
  return { values, off };
}

export function plotTable({ columns, xIndex, yIndices, overlays = [], results = [], steps = [], seriesConfig = {}, seriesLabel = (i) => `Col ${i}`, t = (k) => k, labelUnit = '' }) {
  const plotColumns = [...columns];
  const plotY = [...yIndices];
  const denseCurves = [];
  const overlayConfig = {};
  for (const o of overlays) {
    const index = plotColumns.length;
    plotColumns.push(o.values);
    plotY.push(index);
    if (o.curve) denseCurves.push([index, o.curve]);
    const parent = seriesConfig[o.column] || {};
    overlayConfig[index] = {
      color: parent.color || '#888888',
      style: o.marker ? 'markers' : (OVERLAY_STYLE[o.name] || 'dashed'),
      width: parent.width || 1,
      label: t(`sci.overlay.${o.name}`, { series: seriesLabel(o.column), index: o.index ?? '' }),
      derivedFrom: o.column,
    };
    // A trendline is named by its equation; its band shares one entry.
    if (o.name === 'trend' || o.name === 'trend_band') {
      const res = results.find((r) => r.step === o.step && r.column === o.column)?.result?.values;
      if (o.name === 'trend' && res) {
        overlayConfig[index].label = t('sci.overlay.trend', {
          equation: res.equation, r2: res.r2 === null || res.r2 === undefined ? '—' : res.r2.toFixed(4), series: seriesLabel(o.column),
        });
      }
      if (o.name === 'trend_band') {
        const band = steps[o.step]?.band || 'confidence';
        overlayConfig[index].legendGroup = `${o.step}:${o.column}:trend_band`;
        overlayConfig[index].legendGroupLabel = t(`sci.overlay.trend_band_${band}`, {
          level: Math.round((res?.level ?? 0.95) * 100), series: seriesLabel(o.column),
        });
      }
    }
    // Marked points (peaks, shoulders, onsets) carry their position as a
    // label, and share one legend entry per step and kind.
    if (o.marker) {
      overlayConfig[index].pointLabels = true;
      overlayConfig[index].labelUnit = labelUnit;
      const same = overlays.filter((q) => q.marker && q.step === o.step && q.name === o.name).length;
      if (same > 1) {
        overlayConfig[index].legendGroup = `${o.step}:${o.name}:markers`;
        overlayConfig[index].legendGroupLabel = t('sci.overlay.markers_group', { name: t(`sci.overlay_kind.${o.name}`), n: same });
      }
    }
    // The bands of one fit share a single legend entry.
    if (o.name === 'fit_component') {
      overlayConfig[index].legendGroup = `${o.step}:${o.column}:${o.name}`;
      overlayConfig[index].legendGroupLabel = t('sci.overlay.fit_components', {
        series: seriesLabel(o.column), n: overlays.filter((q) => q.name === o.name && q.column === o.column).length,
      });
    }
  }
  // Curves with a fine grid of their own (trendlines over a few points)
  // get rows of their own: undefined in every other column (no sample
  // there, the lines go on), and undefined in theirs on the data rows.
  if (denseCurves.length) {
    const R = (plotColumns[xIndex] || []).length;
    const extra = denseCurves.reduce((n, [, c]) => n + c.x.length, 0);
    const none = (n) => new Array(n).fill(undefined);
    for (let c = 0; c < plotColumns.length; c++) {
      const base = Array.from({ length: R }, (_, r) => plotColumns[c]?.[r] ?? null);
      plotColumns[c] = base.concat(none(extra));
    }
    plotColumns[xIndex] = plotColumns[xIndex].slice(0, R).concat(denseCurves.flatMap(([, c]) => c.x));
    let at = R;
    for (const [index, c] of denseCurves) {
      const col = none(R + extra);
      c.y.forEach((v, k) => { col[at + k] = Number.isFinite(v) ? v : null; });
      plotColumns[index] = col;
      at += c.x.length;
    }
  }
  return { columns: plotColumns, yIndices: plotY, overlayConfig };
}
