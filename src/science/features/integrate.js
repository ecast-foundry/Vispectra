// ============================================================
// SCIENCE — FEATURES — INTEGRATION
// ============================================================
// integrate.area: area under the curve over a range, its standard
// error from the noise, and the centroid.
//
//   trapezoid   Σ ½ Δxᵢ (yᵢ + yᵢ₊₁)
//   simpson     scipy.integrate.simpson (SciPy ≥ 1.11): composite
//               Simpson for uneven spacing; with an even number of
//               points the last interval uses Cartwright's 3-point
//               correction. Same numbers as SciPy (ADR-0106).
//
// Both are linear in y: area = Σ wᵢ yᵢ, so with white noise σ
//   SE(area) = σ · √(Σ wᵢ²)           (σ from core/stats noiseSigma)
// centroid = Σ wᵢ xᵢ yᵢ / Σ wᵢ yᵢ.
//
// Oscillator strength (ε only, ADR-0109): f ≈ 4.32×10⁻⁹ ∫ε dν̃,
// with ν̃ in cm⁻¹ (Atkins; Turro). Reported when x converts to cm⁻¹.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { noiseSigma } from '../core/stats.js';
import { rangeIndices, requireComplete } from '../core/grid.js';
import { axisValue } from '../core/constants.js';
import { estimate, makeResult } from '../model/result.js';

export const OSCILLATOR_STRENGTH_FACTOR = 4.32e-9;

/** Trapezoid weights for points x (any spacing, any order). */
export function trapezoidWeights(x) {
  const n = x.length;
  const w = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) {
    const h = (x[i + 1] - x[i]) / 2;
    w[i] += h; w[i + 1] += h;
  }
  return w;
}

/** Weights reproducing scipy.integrate.simpson(y, x=x). */
export function simpsonWeights(x) {
  const n = x.length;
  const w = new Float64Array(n);
  if (n < 2) return w;
  if (n === 2) return trapezoidWeights(x);
  // _basic_simpson over points 0..stop (stop = n−1 for odd n, n−2 for even n)
  const last = n % 2 === 1 ? n - 1 : n - 2;
  for (let i = 0; i + 2 <= last; i += 2) {
    const h0 = x[i + 1] - x[i], h1 = x[i + 2] - x[i + 1];
    const hsum = h0 + h1, hprod = h0 * h1, r = h0 / h1;
    w[i] += (hsum / 6) * (2 - 1 / r);
    w[i + 1] += (hsum / 6) * ((hsum * hsum) / hprod);
    w[i + 2] += (hsum / 6) * (2 - r);
  }
  if (n % 2 === 0) {
    // Cartwright correction for the last interval.
    const h0 = x[n - 2] - x[n - 3], h1 = x[n - 1] - x[n - 2];
    w[n - 1] += (2 * h1 * h1 + 3 * h0 * h1) / (6 * (h1 + h0));
    w[n - 2] += (h1 * h1 + 3 * h0 * h1) / (6 * h0);
    w[n - 3] += (-1 * h1 * h1 * h1) / (6 * h0 * (h1 + h0));
  }
  return w;
}

function integrate(x, y, method) {
  const w = method === 'simpson' ? simpsonWeights(x) : trapezoidWeights(x);
  let area = 0, moment = 0, w2 = 0;
  for (let i = 0; i < x.length; i++) {
    area += w[i] * y[i];
    moment += w[i] * x[i] * y[i];
    w2 += w[i] * w[i];
  }
  const sigma = noiseSigma(y);
  return { area, centroid: area !== 0 ? moment / area : NaN, stderr: Number.isFinite(sigma) ? sigma * Math.sqrt(w2) : null };
}

export function integrateArea(s, p = {}) {
  const op = 'integrate.area';
  let i0 = 0, i1 = s.x.length - 1;
  if (p.range) {
    const r = rangeIndices(s.x, p.range[0], p.range[1]);
    if (!r) throw new ScienceError('SCI_EMPTY_RANGE', { op, from: p.range[0], to: p.range[1] });
    [i0, i1] = r;
  }
  const x = s.x.subarray(i0, i1 + 1), y = s.y.subarray(i0, i1 + 1);
  if (x.length < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: x.length, required: 2 });
  requireComplete(y, op);
  const method = p.method ?? 'trapezoid';
  const r = integrate(x, y, method);

  const values = {
    area: estimate(r.area, { stderr: r.stderr, unit: `${s.yQuantity}·${s.xUnit}`, method }),
    centroid: estimate(r.centroid, { unit: s.xUnit, method: 'Σ x·y / Σ y' }),
    range: [x[0], x[x.length - 1]],
  };

  if (s.yQuantity === 'epsilon') {
    const nu = Float64Array.from(x, (v) => axisValue(v, s.xUnit, 'cm-1'));
    if (nu.every(Number.isFinite)) {
      const f = integrate(nu, y, method);
      const sign = Math.sign(f.area) || 1; // descending ν̃ when x is in nm
      values.oscillator_strength = estimate(OSCILLATOR_STRENGTH_FACTOR * sign * f.area, {
        stderr: f.stderr === null ? null : OSCILLATOR_STRENGTH_FACTOR * f.stderr,
        method: 'f = 4.32e-9 ∫ε dν̃',
      });
    }
  }
  return makeResult('scalar', values);
}
