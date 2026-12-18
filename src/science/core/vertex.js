// ============================================================
// SCIENCE — CORE — VERTEX OF A PEAK
// ============================================================
// Position of a maximum with sub-grid precision: the vertex of a
// least-squares parabola over the cap of the peak, with its standard
// error. Shared by peaks.find and series.track_maximum.
// ============================================================

import { lstsq, covarianceFromJacobian } from './linalg/qr.js';

/**
 * Least-squares parabola over the contiguous cap y ≥ y[i] − frac·prominence
 * (at least one neighbour on each side). Returns { x, se } or null.
 *
 * The error comes from the residuals of the fit. A cap of three points
 * (a sharp band, coarsely sampled) is fitted exactly and has none: then
 * `sigma`, the noise of y measured on the whole spectrum (noiseSigma),
 * is propagated instead, when given (ADR-0112). Widening the cap down
 * the flanks would give residuals too, but biases the vertex 2–4×.
 */
export function capVertex(x, y, i, prominence, frac = 0.1, sigma = NaN) {
  const level = y[i] - frac * prominence;
  let a = i, b = i;
  while (a > 0 && y[a - 1] >= level) a--;
  while (b < x.length - 1 && y[b + 1] >= level) b++;
  a = Math.min(a, i - 1); b = Math.max(b, i + 1);
  if (a < 0 || b > x.length - 1) return null;
  const m = b - a + 1;
  const J = new Float64Array(m * 3), t = new Float64Array(m);
  const sx = (x[b] - x[a]) / 2 || 1, cx = x[i];
  for (let k = 0; k < m; k++) {
    const u = (x[a + k] - cx) / sx;
    J[k * 3] = 1; J[k * 3 + 1] = u; J[k * 3 + 2] = u * u;
    t[k] = y[a + k];
  }
  let c;
  try { c = lstsq(J, m, 3, t); } catch { return null; }
  const [, c1, c2] = c;
  if (!(c2 < 0)) return null;
  const uv = -c1 / (2 * c2);
  const xv = cx + sx * uv;
  if (!(xv >= x[a] && xv <= x[b])) return null;
  let se = null;
  let s2 = NaN;
  if (m > 3) {
    let ssr = 0;
    for (let k = 0; k < m; k++) {
      const u = J[k * 3 + 1];
      ssr += (t[k] - (c[0] + c1 * u + c2 * u * u)) ** 2;
    }
    s2 = ssr / (m - 3);
  } else if (Number.isFinite(sigma) && sigma >= 0) {
    s2 = sigma * sigma;
  }
  if (Number.isFinite(s2)) {
    const C = covarianceFromJacobian(J, m, 3, s2);
    // ∂uv/∂c1 = −1/(2c2), ∂uv/∂c2 = c1/(2c2²)
    const g1 = -1 / (2 * c2), g2 = c1 / (2 * c2 * c2);
    const v = g1 * g1 * C[4] + g2 * g2 * C[8] + 2 * g1 * g2 * C[5];
    se = v >= 0 ? sx * Math.sqrt(v) : null;
  }
  // The height at the vertex: the parabola through the top points, not
  // the highest one (which noise lifts: the maximum of a noisy band is
  // biased up by about a standard deviation of the noise).
  const yv = c[0] + c1 * uv + c2 * uv * uv;
  return { x: xv, se, y: yv };
}

