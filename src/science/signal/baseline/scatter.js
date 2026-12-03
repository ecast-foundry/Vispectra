// ============================================================
// SCIENCE — SIGNAL — BASELINE — SCATTERING (λ⁻ⁿ)
// ============================================================
// Fits  A_scat(λ) = a·λ⁻ⁿ (+ c)  over a region where the solute does
// not absorb, extrapolates it over the whole spectrum and subtracts
// it. Rayleigh scattering by small particles gives n ≈ 4; larger
// particles give smaller n.
//
// Method: variable projection. For a given n the model is linear in
// (a, c), so it is solved exactly; n is found by a coarse grid over
// [nMin, nMax] refined by golden-section search. Standard errors
// come from the Jacobian at the optimum (ADR-0112).
//
// Requires: x in nm.
// ============================================================

import { lstsq, covarianceFromJacobian } from '../../core/linalg/qr.js';
import { rangeIndices } from '../../core/grid.js';
import { estimate } from '../../model/result.js';
import { ScienceError } from '../../core/errors.js';

export function scatter(s, { region, offset = false, nMin = 0, nMax = 8 }) {
  const [i0, i1] = rangeIndices(s.x, region[0], region[1]);
  const xs = [], ys = [];
  for (let i = i0; i <= i1; i++) if (Number.isFinite(s.y[i])) { xs.push(s.x[i]); ys.push(s.y[i]); }
  const k = offset ? 3 : 2; // parameters: a, n, (c)
  if (xs.length < k + 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { n: xs.length, required: k + 2 });
  const m = xs.length;
  const xRef = Math.max(...xs);
  const r = xs.map((x) => x / xRef); // scaled abscissa for conditioning

  // For fixed n: linear LS in (a', c); returns { rss, a', c }.
  const project = (n) => {
    const cols = offset ? 2 : 1;
    const A = new Float64Array(m * cols);
    for (let i = 0; i < m; i++) {
      A[i * cols] = r[i] ** -n;
      if (offset) A[i * cols + 1] = 1;
    }
    const coef = lstsq(A, m, cols, Float64Array.from(ys));
    let rss = 0;
    for (let i = 0; i < m; i++) {
      const f = coef[0] * A[i * cols] + (offset ? coef[1] : 0);
      rss += (ys[i] - f) ** 2;
    }
    return { rss, a: coef[0], c: offset ? coef[1] : 0 };
  };

  // Coarse grid, then golden-section refinement.
  const step = 0.05;
  let best = nMin, bestRss = Infinity;
  for (let n = nMin; n <= nMax + 1e-9; n += step) {
    const { rss } = project(n);
    if (rss < bestRss) { bestRss = rss; best = n; }
  }
  let lo = Math.max(nMin, best - step), hi = Math.min(nMax, best + step);
  const g = (Math.sqrt(5) - 1) / 2;
  let c1 = hi - g * (hi - lo), c2 = lo + g * (hi - lo);
  let f1 = project(c1).rss, f2 = project(c2).rss;
  for (let it = 0; it < 60 && hi - lo > 1e-9; it++) {
    if (f1 < f2) { hi = c2; c2 = c1; f2 = f1; c1 = hi - g * (hi - lo); f1 = project(c1).rss; }
    else { lo = c1; c1 = c2; f1 = f2; c2 = lo + g * (hi - lo); f2 = project(c2).rss; }
  }
  const n = 0.5 * (lo + hi);
  const { rss, a: aScaled, c } = project(n);

  // Jacobian in (a', n, c) for the scaled model a'·r⁻ⁿ + c.
  const J = new Float64Array(m * k);
  for (let i = 0; i < m; i++) {
    const f = r[i] ** -n;
    J[i * k] = f;
    J[i * k + 1] = -aScaled * f * Math.log(r[i]);
    if (offset) J[i * k + 2] = 1;
  }
  const dof = m - k;
  let C = null;
  try { C = covarianceFromJacobian(J, m, k, rss / dof); } catch { C = null; }
  const se = (j) => (C ? Math.sqrt(C[j * k + j]) : null);

  const baseline = Float64Array.from(s.x, (x) => aScaled * (x / xRef) ** -n + c);
  const diagnostics = [];
  if (n <= nMin + 1e-6 || n >= nMax - 1e-6) {
    diagnostics.push({ severity: 'warn', code: 'SCI_SCATTER_EXPONENT_AT_BOUND', params: { n, nMin, nMax } });
  }
  return {
    y: s.y.map((v, i) => v - baseline[i]),
    overlays: [{ name: 'baseline', y: baseline }],
    report: {
      // a is reported for λ in nm: a = a'·xRefⁿ (its SE is reported for a').
      exponent: estimate(n, { stderr: se(1), method: 'variable projection' }),
      amplitudeAtRef: estimate(aScaled, { stderr: se(0), method: `a·(λ/${xRef} nm)^−n` }),
      offset: offset ? estimate(c, { stderr: se(2) }) : null,
      referenceWavelength: xRef,
      rss,
      points: m,
    },
    diagnostics,
  };
}
