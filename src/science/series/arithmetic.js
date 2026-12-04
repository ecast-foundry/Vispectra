// ============================================================
// SCIENCE — SERIES — ARITHMETIC (series.subtract, series.mean)
// ============================================================
// series.subtract: difference spectra yᵢ − y_ref. With the first
// spectrum as reference they show only what changes during the
// reaction, the clearest view of intermediates appearing.
// series.mean: mean ± standard deviation of the spectra (replicates),
// point by point; missing points drop out of their own column.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { withRows } from '../model/series.js';
import { makeResult } from '../model/result.js';

export function seriesSubtract(series, { reference = 'first', index = 1 } = {}) {
  const op = 'series.subtract';
  const m = series.Y.length;
  let ref;
  if (reference === 'first') ref = series.Y[0];
  else if (reference === 'last') ref = series.Y[m - 1];
  else if (reference === 'index') {
    if (!(index >= 1 && index <= m)) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'index', value: index, expected: `1–${m}` });
    ref = series.Y[index - 1];
  } else throw new ScienceError('SCI_BAD_PARAM', { op, param: 'reference', value: reference, expected: ['first', 'last', 'index'] });
  return { series: withRows(series, series.Y.map((y) => Float64Array.from(y, (v, i) => v - ref[i]))) };
}

/**
 * Stacked plot: each spectrum moved up so they do not overlap — the
 * usual way to compare diffractograms or Raman spectra of several
 * samples. Spectrum k (from the top, or from the bottom) is raised by
 * k · gap · R, R the largest range (max − min) among the spectra. The
 * values are no longer comparable in y: hide its numbers (axis format
 * "no numbers") and say "a.u., offset" in its label.
 */
export function seriesStack(series, { gap = 1, order = 'first_top' } = {}) {
  const op = 'series.stack';
  if (!(gap >= 0)) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'gap', value: gap, expected: '≥ 0' });
  if (!['first_top', 'first_bottom'].includes(order)) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'order', value: order, expected: ['first_top', 'first_bottom'] });
  const m = series.Y.length;
  let range = 0;
  for (const y of series.Y) {
    let lo = Infinity, hi = -Infinity;
    for (const v of y) if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi > lo) range = Math.max(range, hi - lo);
  }
  const step = gap * range;
  return {
    series: withRows(series, series.Y.map((y, k) => {
      const shift = (order === 'first_top' ? m - 1 - k : k) * step;
      return Float64Array.from(y, (v) => v + shift);
    })),
  };
}

export function seriesMean(series) {
  const n = series.x.length;
  const mean = new Float64Array(n), sd = new Float64Array(n), count = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (const y of series.Y) if (Number.isFinite(y[i])) { s += y[i]; c++; }
    mean[i] = c ? s / c : NaN;
    let q = 0;
    for (const y of series.Y) if (Number.isFinite(y[i])) q += (y[i] - mean[i]) ** 2;
    sd[i] = c > 1 ? Math.sqrt(q / (c - 1)) : NaN;
    count[i] = c;
  }
  const x = Array.from(series.x);
  return makeResult('table', { spectra: series.Y.length }, {
    overlays: [
      { name: 'series_mean', x, y: Array.from(mean) },
      { name: 'series_mean_plus_sd', x, y: Array.from(mean, (v, i) => v + sd[i]) },
      { name: 'series_mean_minus_sd', x, y: Array.from(mean, (v, i) => v - sd[i]) },
    ],
  });
}
