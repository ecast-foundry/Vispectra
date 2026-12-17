// ============================================================
// SCIENCE — MODEL — SERIES (ADR-0103)
// ============================================================
//   Series {
//     x:     Float64Array      shared grid, ascending
//     Y:     Float64Array[]    one row per spectrum (matrix D)
//     rows:  meta[]            per spectrum: { label, column, time, conc, temp, … }
//     xUnit, yQuantity, timeUnit, concUnit, tempUnit
//   }
// Rows keep the order they were given (usually time order); kinetics
// sorts by time where it matters. Missing values are NaN (ADR-0108).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { createSpectrum } from './spectrum.js';

export function createSeries({ x, Y, rows = [], xUnit = 'unknown', yQuantity = 'unknown', timeUnit = null, concUnit = null, tempUnit = null }) {
  const n = x.length;
  if (!Y.length) throw new ScienceError('SCI_TOO_FEW_POINTS', { op: 'series', n: 0, required: 1 });
  Y.forEach((y, i) => {
    if (y.length !== n) throw new ScienceError('SCI_LENGTH_MISMATCH', { op: 'series', x: n, y: y.length, row: i });
  });
  let xs = Float64Array.from(x, Number);
  let Ys = Y.map((y) => Float64Array.from(y, (v) => (v === null || v === undefined || v === '' ? NaN : Number(v))));
  if (n > 1 && xs[0] > xs[n - 1]) {
    xs = xs.reverse();
    Ys = Ys.map((y) => y.reverse());
  }
  return Object.freeze({
    x: xs,
    Y: Ys,
    rows: Ys.map((_, i) => ({ ...(rows[i] || {}) })),
    xUnit, yQuantity, timeUnit, concUnit, tempUnit,
  });
}

/** Builds a series from spectra on the same grid (tolerance 1e-9 of the range). */
export function seriesFromSpectra(spectra, { timeUnit = null } = {}) {
  if (!spectra.length) throw new ScienceError('SCI_TOO_FEW_POINTS', { op: 'series', n: 0, required: 1 });
  const ref = spectra[0];
  const tol = 1e-9 * Math.abs(ref.x[ref.x.length - 1] - ref.x[0] || 1);
  for (const s of spectra) {
    if (s.x.length !== ref.x.length || s.x.some((v, i) => Math.abs(v - ref.x[i]) > tol)) {
      throw new ScienceError('SCI_GRIDS_DIFFER', { op: 'series' });
    }
  }
  return createSeries({
    x: ref.x, Y: spectra.map((s) => s.y), rows: spectra.map((s) => ({ ...s.meta })),
    xUnit: ref.xUnit, yQuantity: ref.yQuantity, timeUnit,
  });
}

/** Row i as a Spectrum (for single-spectrum code). */
export function rowSpectrum(series, i) {
  return createSpectrum({ x: series.x, y: series.Y[i], xUnit: series.xUnit, yQuantity: series.yQuantity, meta: series.rows[i] });
}

/** Same series with new rows of y (same grid, same metadata). */
export function withRows(series, Y, changes = {}) {
  return createSeries({ ...series, ...changes, Y, rows: changes.rows || series.rows });
}

/** Times of the rows; throws when any is missing (kinetics needs them all). */
export function requireTimes(series, op) {
  const t = series.rows.map((r) => Number(r.time));
  const missing = t.map((v, i) => (Number.isFinite(v) ? null : series.rows[i].label ?? i)).filter((v) => v !== null);
  if (missing.length) throw new ScienceError('SCI_TIME_REQUIRED', { op, rows: missing });
  return t;
}

/** The same series over x inside [lo, hi] only (range null: unchanged). */
export function seriesInRange(series, range) {
  if (!Array.isArray(range) || range.length !== 2) return series;
  const lo = Math.min(...range), hi = Math.max(...range);
  const keep = [];
  series.x.forEach((v, i) => { if (v >= lo && v <= hi) keep.push(i); });
  if (keep.length < 2) throw new ScienceError('SCI_EMPTY_RANGE', { op: 'series', from: lo, to: hi });
  return createSeries({ ...series, x: keep.map((i) => series.x[i]), Y: series.Y.map((y) => keep.map((i) => y[i])) });
}
