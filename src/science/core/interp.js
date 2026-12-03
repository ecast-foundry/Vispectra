// ============================================================
// SCIENCE — CORE — INTERP
// ============================================================
// Interpolation on ascending abscissae.
//   - linear(xs, ys, xq)            piecewise linear, linear extrapolation
//   - naturalCubicSpline(xs, ys)    C² spline with zero end curvature
// ============================================================

import { ScienceError } from './errors.js';

/** Index i such that xs[i] ≤ x < xs[i+1], clamped to [0, n−2]. */
export function bracket(xs, x) {
  let lo = 0, hi = xs.length - 1;
  if (x <= xs[0]) return 0;
  if (x >= xs[hi]) return hi - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid; else hi = mid;
  }
  return lo;
}

/** Linear interpolation at one or many query points. */
export function linear(xs, ys, xq) {
  if (xs.length < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { n: xs.length, required: 2 });
  const one = (x) => {
    const i = bracket(xs, x);
    const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
    return ys[i] + t * (ys[i + 1] - ys[i]);
  };
  if (typeof xq === 'number') return one(xq);
  const out = new Float64Array(xq.length);
  for (let k = 0; k < xq.length; k++) out[k] = one(xq[k]);
  return out;
}

/**
 * Natural cubic spline through (xs, ys). Returns an evaluator.
 * Outside [xs[0], xs[n−1]] it extrapolates linearly (natural ends
 * have zero curvature, so this is C²-continuous).
 */
export function naturalCubicSpline(xs, ys) {
  const n = xs.length;
  if (n < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { n, required: 2 });
  const M = new Float64Array(n); // second derivatives
  if (n > 2) {
    // Tridiagonal system for M[1..n−2] (Thomas algorithm).
    const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) {
      const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i];
      a[i] = h0; b[i] = 2 * (h0 + h1); c[i] = h1;
      d[i] = 6 * ((ys[i + 1] - ys[i]) / h1 - (ys[i] - ys[i - 1]) / h0);
    }
    for (let i = 2; i < n - 1; i++) {
      const f = a[i] / b[i - 1];
      b[i] -= f * c[i - 1];
      d[i] -= f * d[i - 1];
    }
    M[n - 2] = d[n - 2] / b[n - 2];
    for (let i = n - 3; i >= 1; i--) M[i] = (d[i] - c[i] * M[i + 1]) / b[i];
  }

  const slopeAt = (i, atRight) => {
    const h = xs[i + 1] - xs[i];
    const base = (ys[i + 1] - ys[i]) / h;
    return atRight
      ? base + h * (M[i] / 6 + M[i + 1] / 3)
      : base - h * (M[i] / 3 + M[i + 1] / 6);
  };

  const one = (x) => {
    if (x < xs[0]) return ys[0] + slopeAt(0, false) * (x - xs[0]);
    if (x > xs[n - 1]) return ys[n - 1] + slopeAt(n - 2, true) * (x - xs[n - 1]);
    const i = bracket(xs, x);
    const h = xs[i + 1] - xs[i];
    const A = (xs[i + 1] - x) / h, B = (x - xs[i]) / h;
    return A * ys[i] + B * ys[i + 1]
      + ((A ** 3 - A) * M[i] + (B ** 3 - B) * M[i + 1]) * (h * h) / 6;
  };

  return (xq) => {
    if (typeof xq === 'number') return one(xq);
    const out = new Float64Array(xq.length);
    for (let k = 0; k < xq.length; k++) out[k] = one(xq[k]);
    return out;
  };
}
