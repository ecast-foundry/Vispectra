// ============================================================
// SCIENCE — CORE — GRID
// ============================================================
// Checks on the abscissa that several operations require.
// ============================================================

import { ScienceError } from './errors.js';

/** Relative tolerance for treating a grid as evenly spaced. */
export const UNIFORM_TOLERANCE = 0.01;

/** Mean step of `x` and the largest relative deviation of any step from it. */
export function gridDeviation(x) {
  const n = x.length;
  const step = (x[n - 1] - x[0]) / (n - 1);
  let worst = 0;
  for (let i = 1; i < n; i++) {
    const dev = Math.abs((x[i] - x[i - 1]) - step) / Math.abs(step);
    if (dev > worst) worst = dev;
  }
  return { step, deviation: worst };
}

/** Returns the mean step if `x` is evenly spaced, else throws. */
export function requireUniform(x, op) {
  const n = x.length;
  if (n < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n, required: 2 });
  const { step, deviation: worst } = gridDeviation(x);
  if (worst > UNIFORM_TOLERANCE) {
    throw new ScienceError('SCI_NONUNIFORM_GRID', { op, maxRelativeDeviation: worst });
  }
  return step;
}

/** Throws if any y value is missing (policy `require-complete`, ADR-0108). */
export function requireComplete(y, op) {
  let missing = 0;
  for (let i = 0; i < y.length; i++) if (!Number.isFinite(y[i])) missing++;
  if (missing) throw new ScienceError('SCI_MISSING_DATA', { op, missing });
}

/** Indices [i0, i1] (inclusive) of x values inside [lo, hi]. */
export function rangeIndices(x, lo, hi) {
  const a = Math.min(lo, hi), b = Math.max(lo, hi);
  let i0 = -1, i1 = -1;
  for (let i = 0; i < x.length; i++) {
    if (x[i] >= a && x[i] <= b) {
      if (i0 < 0) i0 = i;
      i1 = i;
    }
  }
  if (i0 < 0) throw new ScienceError('SCI_EMPTY_RANGE', { from: lo, to: hi });
  return [i0, i1];
}
