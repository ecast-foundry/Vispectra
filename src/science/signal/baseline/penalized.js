// ============================================================
// SCIENCE — SIGNAL — BASELINE — PENALIZED LEAST SQUARES
// ============================================================
// Whittaker smoothers with asymmetric, iteratively updated weights:
// points above the curve (peaks) lose weight, so the curve passes
// underneath them.
//
//   AsLS   w = p if y > z else 1 − p
//   arPLS  w = logistic on residuals, scaled by the negative-residual
//          mean and std (ddof = 1)
//   airPLS w = exp(t·|r|/‖r⁻‖₁) for r < 0, else 0  (t = iteration)
//
// Iteration and convergence follow pybaselines 1.2 exactly
// (ADR-0106 parity). Missing points always get weight 0.
//
// Refs.: Eilers & Boelens, Leiden Univ. Med. Centre report (2005);
//        Baek et al., Analyst 140 (2015) 250;
//        Zhang, Chen & Liang, Analyst 135 (2010) 1138.
// ============================================================

import { differencePenaltyBand, solvePenalized } from '../../core/linalg/banded.js';
import { mean, std, relativeDifference } from '../../core/stats.js';
import { ScienceError } from '../../core/errors.js';

function prepare(y) {
  const n = y.length;
  const valid = new Uint8Array(n);
  const yy = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (Number.isFinite(y[i])) { valid[i] = 1; yy[i] = y[i]; }
  }
  return { n, valid, yy };
}

function solver(n, order) {
  const P = differencePenaltyBand(n, order);
  return (w, y, lambda) => solvePenalized(w, y, lambda, P, order);
}

export function aslsArray(y, { lambda = 1e6, p = 0.01, order = 2, maxIter = 50, tol = 1e-3 } = {}) {
  if (!(p > 0 && p < 1)) throw new ScienceError('SCI_BAD_PARAM', { param: 'p', value: p, expected: '0 < p < 1' });
  const { n, valid, yy } = prepare(y);
  const solve = solver(n, order);
  let w = Float64Array.from(valid);
  let z, iterations = 0, converged = false;
  for (let i = 0; i <= maxIter; i++) {
    iterations = i + 1;
    z = solve(w, yy, lambda);
    const nw = new Float64Array(n);
    for (let k = 0; k < n; k++) nw[k] = valid[k] ? (yy[k] > z[k] ? p : 1 - p) : 0;
    if (relativeDifference(w, nw) < tol) { converged = true; break; }
    w = nw;
  }
  return { baseline: z, iterations, converged, maxIter };
}

export function arplsArray(y, { lambda = 1e5, order = 2, maxIter = 50, tol = 1e-3 } = {}) {
  const { n, valid, yy } = prepare(y);
  const solve = solver(n, order);
  let w = Float64Array.from(valid);
  let z, iterations = 0, converged = false;
  for (let i = 0; i <= maxIter; i++) {
    iterations = i + 1;
    z = solve(w, yy, lambda);
    const neg = [];
    for (let k = 0; k < n; k++) if (valid[k] && yy[k] - z[k] < 0) neg.push(yy[k] - z[k]);
    if (neg.length < 2) break; // pybaselines exit_early
    const m = mean(neg), s = std(neg, 1) || Number.EPSILON;
    const nw = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      if (!valid[k]) continue;
      const r = yy[k] - z[k];
      nw[k] = 1 / (1 + Math.exp((2 / s) * (r - (2 * s - m))));
    }
    if (relativeDifference(w, nw) < tol) { converged = true; break; }
    w = nw;
  }
  return { baseline: z, iterations, converged, maxIter };
}

export function airplsArray(y, { lambda = 1e6, order = 2, maxIter = 50, tol = 1e-3 } = {}) {
  const { n, valid, yy } = prepare(y);
  const solve = solver(n, order);
  let yL1 = 0;
  for (let k = 0; k < n; k++) yL1 += Math.abs(yy[k]);
  const logMax = Math.log(Number.MAX_VALUE);
  let w = Float64Array.from(valid);
  let z, iterations = 0, converged = false;
  for (let t = 1; t <= maxIter + 1; t++) {
    iterations = t;
    z = solve(w, yy, lambda);
    let negSum = 0, negCount = 0;
    for (let k = 0; k < n; k++) {
      const r = yy[k] - z[k];
      if (valid[k] && r < 0) { negSum += r; negCount++; }
    }
    if (negCount < 2) break;
    const nw = new Float64Array(n);
    const it = Math.min(t, 50);
    for (let k = 0; k < n; k++) {
      const r = yy[k] - z[k];
      if (valid[k] && r < 0) nw[k] = Math.exp(Math.min(Math.max((it / negSum) * r, 0), logMax - 1e-12));
    }
    if (Math.abs(negSum) / yL1 < tol) { converged = true; break; }
    w = nw;
  }
  return { baseline: z, iterations, converged, maxIter };
}

function wrap(fn) {
  return (s, params) => {
    const { baseline, iterations, converged, maxIter } = fn(s.y, params);
    const y = new Float64Array(s.y.length);
    for (let i = 0; i < y.length; i++) y[i] = Number.isFinite(s.y[i]) ? s.y[i] - baseline[i] : NaN;
    const diagnostics = converged ? [] : [{ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter } }];
    return { y, overlays: [{ name: 'baseline', y: baseline }], report: { iterations, converged }, diagnostics };
  };
}

export const asls = wrap(aslsArray);
export const arpls = wrap(arplsArray);
export const airpls = wrap(airplsArray);
