// ============================================================
// SCIENCE — MODEL — SPECTRUM (ADR-0103)
// ============================================================
// A Spectrum is the unit every transform consumes and returns:
//
//   { x: Float64Array, y: Float64Array, xUnit, yQuantity, meta }
//
// Invariants enforced by createSpectrum():
//   - x is strictly ascending and finite.
//   - y has the same length; NaN marks a missing value (ADR-0108).
//   - meta.order maps each point back to its row in the source
//     columns, so adapters can restore the original row order.
// Spectra are treated as immutable: operations build new ones
// with withY() / withXY().
// ============================================================

import { ScienceError } from '../core/errors.js';

export const X_UNITS = ['nm', 'eV', 'cm-1', 'deg2theta', 'V', 'unknown'];
export const Y_QUANTITIES = [
  'absorbance', 'transmittance_pct', 'transmittance', 'reflectance_pct',
  'reflectance', 'kubelka_munk', 'alpha', 'epsilon', 'intensity',
  'derivative', 'tauc', 'current', 'unknown',
];

const toNum = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));

/**
 * Builds a Spectrum from x/y arrays (plain arrays with nulls are fine).
 * Rows with a missing x are dropped and counted in meta.droppedRows.
 */
export function createSpectrum({ x, y, xUnit = 'unknown', yQuantity = 'unknown', meta = {} }) {
  if (!x || !y || x.length !== y.length) {
    throw new ScienceError('SCI_LENGTH_MISMATCH', { x: x?.length, y: y?.length });
  }
  if (!X_UNITS.includes(xUnit)) throw new ScienceError('SCI_UNKNOWN_UNIT', { xUnit });
  if (!Y_QUANTITIES.includes(yQuantity)) throw new ScienceError('SCI_UNKNOWN_QUANTITY', { yQuantity });

  const rows = [];
  let dropped = 0;
  for (let i = 0; i < x.length; i++) {
    const xv = toNum(x[i]);
    if (!Number.isFinite(xv)) { dropped++; continue; }
    const yv = toNum(y[i]);
    rows.push([xv, Number.isFinite(yv) ? yv : NaN, i]);
  }
  const descending = rows.length > 1 && rows[0][0] > rows[rows.length - 1][0];
  rows.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === rows[i - 1][0]) {
      throw new ScienceError('SCI_DUPLICATE_X', { x: rows[i][0] });
    }
  }

  const n = rows.length;
  const xs = new Float64Array(n), ys = new Float64Array(n);
  const order = new Int32Array(n);
  for (let i = 0; i < n; i++) { xs[i] = rows[i][0]; ys[i] = rows[i][1]; order[i] = rows[i][2]; }

  return freeze({
    x: xs, y: ys, xUnit, yQuantity,
    meta: { ...meta, order, sourceLength: x.length, droppedRows: dropped, sourceDescending: descending },
  });
}

/** New spectrum with the same x and metadata, different y. */
export function withY(s, y, changes = {}) {
  if (y.length !== s.x.length) throw new ScienceError('SCI_LENGTH_MISMATCH', { x: s.x.length, y: y.length });
  return freeze({ ...s, y: Float64Array.from(y), ...changes, meta: { ...s.meta, ...(changes.meta || {}) } });
}

/**
 * New spectrum with a new x (e.g. after an axis conversion). The
 * points are re-sorted ascending and meta.order follows them.
 */
export function withXY(s, x, y, changes = {}) {
  const n = x.length;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => x[a] - x[b]);
  const xs = new Float64Array(n), ys = new Float64Array(n), order = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    xs[k] = x[idx[k]]; ys[k] = y[idx[k]];
    order[k] = s.meta.order ? s.meta.order[idx[k]] : idx[k];
  }
  return freeze({ ...s, x: xs, y: ys, ...changes, meta: { ...s.meta, ...(changes.meta || {}), order } });
}

/**
 * Back to a column in the source row order, with NaN → null (R100).
 * Rows that were dropped (missing x) come back as null.
 */
export function toSourceColumn(s) {
  const out = new Array(s.meta.sourceLength ?? s.y.length).fill(null);
  for (let i = 0; i < s.y.length; i++) {
    const row = s.meta.order ? s.meta.order[i] : i;
    out[row] = Number.isFinite(s.y[i]) ? s.y[i] : null;
  }
  return out;
}

/** The x values back in source row order (null for dropped rows). */
export function toSourceXColumn(s) {
  const out = new Array(s.meta.sourceLength ?? s.x.length).fill(null);
  for (let i = 0; i < s.x.length; i++) {
    const row = s.meta.order ? s.meta.order[i] : i;
    out[row] = s.x[i];
  }
  return out;
}

function freeze(s) {
  return Object.freeze(s);
}
