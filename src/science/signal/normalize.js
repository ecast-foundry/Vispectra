// ============================================================
// SCIENCE — SIGNAL — NORMALIZATION
// ============================================================
// All variants mark meta.normalized so later quantitative steps
// (calibration, kinetics) can warn: normalizing removes the
// concentration information.
// Missing data: propagate.
// ============================================================

import { minMax, mean, std } from '../core/stats.js';
import { rangeIndices } from '../core/grid.js';
import { valueAt } from './baseline/geometric.js';
import { ScienceError } from '../core/errors.js';

const divide = (y, d, op) => {
  if (!Number.isFinite(d) || d === 0) throw new ScienceError('SCI_ZERO_NORM', { op });
  return y.map((v) => v / d);
};

const out = (y, method, factor) => ({
  y,
  changes: { meta: { normalized: method } },
  report: { method, factor },
});

export function normMax(s) {
  const [, hi] = minMax(s.y);
  return out(divide(s.y, hi, 'normalize.max'), 'max', hi);
}

export function normMinMax(s) {
  const [lo, hi] = minMax(s.y);
  if (!(hi > lo)) throw new ScienceError('SCI_ZERO_NORM', { op: 'normalize.minmax' });
  return out(s.y.map((v) => (v - lo) / (hi - lo)), 'minmax', hi - lo);
}

export function normAt(s, { at }) {
  const v = valueAt(s.x, s.y, at);
  return out(divide(s.y, v, 'normalize.at'), 'at', v);
}

/** Divides by |∫ y dx| over `range` (default: whole spectrum), trapezoid rule. */
export function normArea(s, { range = null }) {
  const [i0, i1] = range ? rangeIndices(s.x, range[0], range[1]) : [0, s.x.length - 1];
  let area = 0;
  for (let i = i0; i < i1; i++) {
    const a = s.y[i], b = s.y[i + 1];
    if (Number.isFinite(a) && Number.isFinite(b)) area += 0.5 * (a + b) * (s.x[i + 1] - s.x[i]);
  }
  return out(divide(s.y, Math.abs(area), 'normalize.area'), 'area', Math.abs(area));
}

export function normVector(s) {
  let q = 0;
  for (const v of s.y) if (Number.isFinite(v)) q += v * v;
  const norm = Math.sqrt(q);
  return out(divide(s.y, norm, 'normalize.vector'), 'vector', norm);
}

/** Standard normal variate: (y − mean) / sd. Barnes et al. (1989). */
export function normSnv(s) {
  const m = mean(s.y), sd = std(s.y, 1);
  if (!(sd > 0)) throw new ScienceError('SCI_ZERO_NORM', { op: 'normalize.snv' });
  return out(s.y.map((v) => (v - m) / sd), 'snv', sd);
}
