// ============================================================
// SCIENCE — CORE — POLY
// ============================================================
// Polynomial least-squares fitting with the abscissa mapped to
// [−1, 1] for conditioning. NaN points are excluded from the fit.
// ============================================================

import { lstsq } from './linalg/qr.js';
import { ScienceError } from './errors.js';

/**
 * Fits a polynomial of the given order to (x, y), ignoring points
 * where x or y is NaN or where `mask[i]` is false.
 * @returns {{ coef: Float64Array, evaluate: (x: ArrayLike<number>) => Float64Array }}
 */
export function polyfit(x, y, order, mask = null) {
  let lo = Infinity, hi = -Infinity, m = 0;
  for (let i = 0; i < x.length; i++) {
    if (!use(i)) continue;
    m++;
    if (x[i] < lo) lo = x[i];
    if (x[i] > hi) hi = x[i];
  }
  const n = order + 1;
  if (m < n) throw new ScienceError('SCI_TOO_FEW_POINTS', { n: m, required: n });
  const mid = 0.5 * (hi + lo);
  const half = hi > lo ? 0.5 * (hi - lo) : 1;

  const A = new Float64Array(m * n);
  const b = new Float64Array(m);
  let r = 0;
  for (let i = 0; i < x.length; i++) {
    if (!use(i)) continue;
    const u = (x[i] - mid) / half;
    let p = 1;
    for (let j = 0; j < n; j++) { A[r * n + j] = p; p *= u; }
    b[r++] = y[i];
  }
  const coef = lstsq(A, m, n, b);

  return {
    coef,
    evaluate(xs) {
      const out = new Float64Array(xs.length);
      for (let i = 0; i < xs.length; i++) {
        const u = (xs[i] - mid) / half;
        let s = 0;
        for (let j = n - 1; j >= 0; j--) s = s * u + coef[j];
        out[i] = s;
      }
      return out;
    },
  };

  function use(i) {
    return Number.isFinite(x[i]) && Number.isFinite(y[i]) && (!mask || mask[i]);
  }
}
