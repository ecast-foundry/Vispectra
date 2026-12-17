// ============================================================
// SCIENCE — CORE — INTERP
// ============================================================
// Interpolation on ascending abscissae.
//   - linear(xs, ys, xq)            piecewise linear, linear extrapolation
//   - naturalCubicSpline(xs, ys)    C² spline with zero end curvature
//   - pchip(xs, ys)                 monotone cubic (Fritsch–Carlson): no
//                                   overshoot between points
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

/**
 * Monotone piecewise cubic Hermite (Fritsch & Carlson, SIAM J. Numer.
 * Anal. 17 (1980) 238; end slopes as in MATLAB/SciPy pchip). Between two
 * points it never goes beyond them: no ringing next to a sharp band.
 * Returns an evaluator; outside [xs[0], xs[n−1]] it holds the end slope.
 */
export function pchip(xs, ys) {
  const n = xs.length;
  if (n < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { n, required: 2 });
  const h = new Float64Array(n - 1), del = new Float64Array(n - 1), d = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; del[i] = (ys[i + 1] - ys[i]) / h[i]; }
  if (n === 2) { d[0] = d[1] = del[0]; }
  else {
    for (let i = 1; i < n - 1; i++) {
      if (del[i - 1] * del[i] <= 0) d[i] = 0;
      else {
        const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
        d[i] = (w1 + w2) / (w1 / del[i - 1] + w2 / del[i]);
      }
    }
    const end = (h0, h1, d0, d1) => {
      let v = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (Math.sign(v) !== Math.sign(d0)) v = 0;
      else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(v) > Math.abs(3 * d0)) v = 3 * d0;
      return v;
    };
    d[0] = end(h[0], h[1], del[0], del[1]);
    d[n - 1] = end(h[n - 2], h[n - 3], del[n - 2], del[n - 3]);
  }
  const one = (x) => {
    if (x < xs[0]) return ys[0] + d[0] * (x - xs[0]);
    if (x > xs[n - 1]) return ys[n - 1] + d[n - 1] * (x - xs[n - 1]);
    const i = bracket(xs, x);
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * d[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * d[i + 1];
  };
  return (xq) => {
    if (typeof xq === 'number') return one(xq);
    const out = new Float64Array(xq.length);
    for (let k = 0; k < xq.length; k++) out[k] = one(xq[k]);
    return out;
  };
}
