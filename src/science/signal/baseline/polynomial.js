// ============================================================
// SCIENCE — SIGNAL — BASELINE — POLYNOMIAL (ModPoly / IModPoly)
// ============================================================
// ModPoly: fit, clip the working signal to the fit, refit, until the
//   baseline stops changing (relative difference < tol).
// IModPoly: like ModPoly but clips to fit + num_std·σ(residual),
//   masks initial peaks, and converges on σ.
// Iteration and convergence follow pybaselines 1.2 (ADR-0106).
//
// Refs.: Lieber & Mahadevan-Jansen, Appl. Spectrosc. 57 (2003) 1363;
//        Zhao et al., Appl. Spectrosc. 61 (2007) 1225.
// ============================================================

import { polyfit } from '../../core/poly.js';
import { relativeDifference } from '../../core/stats.js';

/** Population standard deviation (numpy default) over finite values. */
function npStd(a) {
  let s = 0, n = 0;
  for (const v of a) if (Number.isFinite(v)) { s += v; n++; }
  const m = s / n;
  let q = 0;
  for (const v of a) if (Number.isFinite(v)) q += (v - m) ** 2;
  return Math.sqrt(q / n);
}

export function modpolyArray(x, y, { order = 2, tol = 1e-3, maxIter = 250 } = {}) {
  let yw = Float64Array.from(y);
  let fit = polyfit(x, yw, order);
  let baseline = fit.evaluate(x);
  let iterations = 0, converged = false;
  for (let i = 0; i < maxIter; i++) {
    iterations = i + 1;
    const old = baseline;
    for (let k = 0; k < yw.length; k++) if (Number.isFinite(yw[k])) yw[k] = Math.min(yw[k], baseline[k]);
    fit = polyfit(x, yw, order);
    baseline = fit.evaluate(x);
    if (relativeDifference(old, baseline) < tol) { converged = true; break; }
  }
  return { baseline, iterations, converged, maxIter };
}

export function imodpolyArray(x, y, { order = 2, tol = 1e-3, maxIter = 250, numStd = 1 } = {}) {
  let yw = Float64Array.from(y);
  let fit = polyfit(x, yw, order);
  let baseline = fit.evaluate(x);
  const resid = (b) => yw.map((v, k) => v - b[k]);
  let deviation = npStd(resid(baseline));
  // Mask initial peaks: points above baseline + σ never enter the fit.
  const mask = new Uint8Array(yw.length);
  for (let k = 0; k < yw.length; k++) mask[k] = baseline[k] + deviation < yw[k] ? 0 : 1;

  let iterations = 0, converged = false;
  for (let i = 0; i < maxIter; i++) {
    iterations = i + 1;
    for (let k = 0; k < yw.length; k++) {
      if (Number.isFinite(yw[k])) yw[k] = Math.min(yw[k], baseline[k] + numStd * deviation);
    }
    fit = polyfit(x, yw, order, mask);
    baseline = fit.evaluate(x);
    const nd = npStd(resid(baseline));
    // pybaselines divides by the *new* deviation here.
    if (Math.abs(nd - deviation) / Math.max(Math.abs(nd), Number.MIN_VALUE) < tol) { converged = true; break; }
    deviation = nd;
  }
  return { baseline, iterations, converged, maxIter };
}

function wrap(fn) {
  return (s, params) => {
    const { baseline, iterations, converged, maxIter } = fn(s.x, s.y, params);
    const y = s.y.map((v, i) => v - baseline[i]);
    const diagnostics = converged ? [] : [{ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter } }];
    return { y, overlays: [{ name: 'baseline', y: baseline }], report: { iterations, converged }, diagnostics };
  };
}

export const modpoly = wrap(modpolyArray);
export const imodpoly = wrap(imodpolyArray);
