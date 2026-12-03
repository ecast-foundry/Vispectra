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
// AsLS and arPLS are fixed-point iterations on the weights and can
// fall into a limit cycle (seen on real Cary 60 scans: the criterion
// repeats 3.1e-3, 1.1e-3, 4.2e-3, … forever). When the exact iteration
// has not converged after max_iter, up to max_iter more *damped*
// steps follow, w ← (w + w_new)/2, which break the cycle; the result
// then says so (info SCI_CONVERGED_DAMPED). Runs that converge within
// max_iter are untouched, so parity holds (damp: false gives the
// exact pybaselines iteration also when it does not converge).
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

/**
 * Fixed-point iteration on the weights (pybaselines order: solve, new
 * weights, compare, replace), then damped steps if it did not converge.
 * update(z) returns the new weights, or null to stop early.
 */
function iterate(n, valid, yy, solveW, update, maxIter, tol, damp = true) {
  let w = Float64Array.from(valid);
  let z, iterations = 0, converged = false, damped = false;
  for (let i = 0; i <= maxIter; i++) {
    iterations = i + 1;
    z = solveW(w);
    const nw = update(z);
    if (!nw) return { baseline: z, iterations, converged, maxIter, damped };
    if (relativeDifference(w, nw) < tol) { converged = true; break; }
    w = nw;
  }
  if (!converged && damp) {
    for (let i = 0; i < maxIter; i++) {
      iterations++;
      z = solveW(w);
      const nw = update(z);
      if (!nw) break;
      for (let k = 0; k < n; k++) nw[k] = 0.5 * (w[k] + nw[k]);
      if (relativeDifference(w, nw) < tol) { converged = true; damped = true; w = nw; z = solveW(w); break; }
      w = nw;
    }
  }
  return { baseline: z, iterations, converged, maxIter, damped };
}

export function aslsArray(y, { lambda = 1e6, p = 0.01, order = 2, maxIter = 50, tol = 1e-3, damp = true } = {}) {
  if (!(p > 0 && p < 1)) throw new ScienceError('SCI_BAD_PARAM', { param: 'p', value: p, expected: '0 < p < 1' });
  const { n, valid, yy } = prepare(y);
  const solve = solver(n, order);
  const update = (z) => {
    const nw = new Float64Array(n);
    for (let k = 0; k < n; k++) nw[k] = valid[k] ? (yy[k] > z[k] ? p : 1 - p) : 0;
    return nw;
  };
  return iterate(n, valid, yy, (w) => solve(w, yy, lambda), update, maxIter, tol, damp);
}

export function arplsArray(y, { lambda = 1e5, order = 2, maxIter = 50, tol = 1e-3, damp = true } = {}) {
  const { n, valid, yy } = prepare(y);
  const solve = solver(n, order);
  const update = (z) => {
    const neg = [];
    for (let k = 0; k < n; k++) if (valid[k] && yy[k] - z[k] < 0) neg.push(yy[k] - z[k]);
    if (neg.length < 2) return null; // pybaselines exit_early
    const m = mean(neg), s = std(neg, 1) || Number.EPSILON;
    const nw = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      if (!valid[k]) continue;
      const r = yy[k] - z[k];
      nw[k] = 1 / (1 + Math.exp((2 / s) * (r - (2 * s - m))));
    }
    return nw;
  };
  return iterate(n, valid, yy, (w) => solve(w, yy, lambda), update, maxIter, tol, damp);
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
    const { baseline, iterations, converged, maxIter, damped } = fn(s.y, params);
    const y = new Float64Array(s.y.length);
    for (let i = 0; i < y.length; i++) y[i] = Number.isFinite(s.y[i]) ? s.y[i] - baseline[i] : NaN;
    const diagnostics = !converged
      ? [{ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter } }]
      : damped ? [{ severity: 'info', code: 'SCI_CONVERGED_DAMPED', params: { iterations } }] : [];
    return { y, overlays: [{ name: 'baseline', y: baseline }], report: { iterations, converged, damped: !!damped }, diagnostics };
  };
}

export const asls = wrap(aslsArray);
export const arpls = wrap(arplsArray);
export const airpls = wrap(airplsArray);
