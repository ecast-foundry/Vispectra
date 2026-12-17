// ============================================================
// SCIENCE — XPS — BACKGROUND, CHARGE, COMPOSITION
// ============================================================
// On a binding-energy axis (x_unit eV, increasing to the left or right):
//
//   baseline.shirley   the background of inelastically scattered
//                      electrons: at each energy, proportional to the
//                      peak area at lower binding energy, iterated to
//                      self-consistency (Shirley, Phys. Rev. B 5, 4709
//                      (1972); Proctor & Sherwood, Anal. Chem. 54, 13
//                      (1982)). B(E) = I₁ + (I₂ − I₁)·Q(E)/(Q(E) + P(E)),
//                      Q the area above B between E₁ and E, P between E
//                      and E₂; E₁ < E₂, the ends averaged over a few points.
//   correct.x_shift    moves the x axis: by a given amount, or so that the
//                      maximum inside a range lands on a value (charge
//                      correction: adventitious C 1s to 284.8 eV; also an
//                      XRD zero shift or a Raman calibration line).
//   xps.atomic_percent atomic % from the core-level areas of a survey,
//                      each above its own Shirley background, divided by
//                      its relative sensitivity factor: x_i = (A_i/S_i) /
//                      Σ (A_j/S_j). RSFs depend on the instrument: take
//                      them from its library.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { noiseSigma } from '../core/stats.js';
import { rangeIndices, requireComplete } from '../core/grid.js';
import { estimate, makeResult } from '../model/result.js';
import { capVertex } from '../core/vertex.js';

/** Common core levels (binding energy, eV), to name a survey's peaks. */
export const CORE_LEVELS = [
  ['Au 4f', 84.0], ['Si 2p', 99.4], ['Al 2p', 74.0], ['Pt 4f', 71.2], ['S 2p', 164.0], ['Cl 2p', 199.0],
  ['C 1s', 284.8], ['Ag 3d', 368.3], ['N 1s', 400.0], ['Ti 2p', 458.8], ['O 1s', 531.0],
  ['F 1s', 685.0], ['Fe 2p', 710.8], ['Ni 2p', 852.6], ['Ce 3d', 882.0], ['Cu 2p', 932.7], ['Zn 2p', 1021.8], ['Na 1s', 1071.5],
];

/** The core level nearest to e within 3 eV, or null. */
export function nameOf(e) {
  let best = null;
  for (const [name, at] of CORE_LEVELS) if (Math.abs(at - e) <= 3 && (!best || Math.abs(at - e) < Math.abs(best[1] - e))) best = [name, at];
  return best ? best[0] : null;
}

/** x ascending (with the permutation back), whichever way the file runs. */
function ascending(x, y) {
  const n = x.length;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => x[a] - x[b]);
  return { X: Float64Array.from(order, (i) => x[i]), Y: Float64Array.from(order, (i) => y[i]), order };
}

/**
 * Shirley background over X[i0..i1] (X ascending). Returns B on that
 * stretch, the end levels, and the iterations it took.
 */
export function shirleyBackground(X, Y, i0, i1, { average = 3, maxIter = 50 } = {}) {
  const k = Math.max(1, Math.min(average, Math.floor((i1 - i0 + 1) / 4)));
  let I1 = 0, I2 = 0;
  for (let j = 0; j < k; j++) { I1 += Y[i0 + j]; I2 += Y[i1 - j]; }
  I1 /= k; I2 /= k;
  const m = i1 - i0 + 1;
  let B = new Float64Array(m).fill(I1);
  const span = Math.abs(I2 - I1) || 1;
  let it = 0, converged = false;
  for (; it < maxIter; it++) {
    // Q(E): cumulative area above B from E₁ up to E (trapezoid).
    const Q = new Float64Array(m);
    for (let j = 1; j < m; j++) {
      const a = Y[i0 + j - 1] - B[j - 1], b = Y[i0 + j] - B[j];
      Q[j] = Q[j - 1] + 0.5 * (X[i0 + j] - X[i0 + j - 1]) * (a + b);
    }
    const total = Q[m - 1];
    if (!(Math.abs(total) > 0)) break;
    const next = Float64Array.from(Q, (q) => I1 + (I2 - I1) * (q / total));
    let change = 0;
    for (let j = 0; j < m; j++) change = Math.max(change, Math.abs(next[j] - B[j]));
    B = next;
    if (change < 1e-7 * span) { converged = true; it++; break; }
  }
  return { B, I1, I2, iterations: it, converged };
}

export function shirley(s, p = {}) {
  const op = 'baseline.shirley';
  requireComplete(s.y, op);
  const { X, Y, order } = ascending(s.x, s.y);
  let i0 = 0, i1 = X.length - 1;
  if (p.range) [i0, i1] = rangeIndices(X, p.range[0], p.range[1]);
  if (i1 - i0 < 5) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: i1 - i0 + 1, required: 6 });
  const r = shirleyBackground(X, Y, i0, i1, { average: p.average ?? 3, maxIter: p.max_iter ?? 50 });
  // Outside the range the background stays at the level of its nearer end.
  const Bfull = Float64Array.from(X, (_, j) => (j < i0 ? r.I1 : j > i1 ? r.I2 : r.B[j - i0]));
  const back = new Float64Array(X.length), y = new Float64Array(X.length);
  order.forEach((orig, j) => { back[orig] = Bfull[j]; y[orig] = Y[j] - Bfull[j]; });
  const diagnostics = r.converged ? [] : [{ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter: p.max_iter ?? 50 } }];
  if (r.I2 < r.I1) diagnostics.push({ severity: 'info', code: 'SCI_XPS_SHIRLEY_DIRECTION', params: {} });
  return { y, overlays: [{ name: 'baseline', y: Array.from(back) }], report: { iterations: r.iterations, converged: r.converged }, diagnostics };
}

export function xShift(s, p = {}) {
  const op = 'correct.x_shift';
  let shift, seShift = null;
  if (Number.isFinite(p.by)) shift = p.by;
  else if (Array.isArray(p.reference) && Number.isFinite(p.to)) {
    const [i0, i1] = rangeIndices(s.x, p.reference[0], p.reference[1]);
    let k = i0;
    for (let i = i0; i <= i1; i++) if (s.y[i] > s.y[k]) k = i;
    // A parabola over the top of the peak (the points within 10 % of its
    // height), as peaks.find does: finer than the grid, steadier than three
    // points on a noisy or asymmetric top.
    let lo = Infinity;
    for (let i = i0; i <= i1; i++) lo = Math.min(lo, s.y[i]);
    const v = k > i0 && k < i1 ? capVertex(s.x, s.y, k, s.y[k] - lo, 0.1, noiseSigma(s.y)) : null;
    const at = v ? v.x : s.x[k];
    shift = p.to - at;
    seShift = v?.se ?? null;
  } else {
    throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'by' });
  }
  return {
    x: Float64Array.from(s.x, (v) => v + shift), y: s.y,
    report: { shift, shift_se: seShift },
    diagnostics: [{ severity: 'info', code: 'SCI_X_SHIFTED', params: { shift: Number(shift.toFixed(3)) } }],
  };
}

export function atomicPercent(s, p = {}) {
  const op = 'xps.atomic_percent';
  const peaks = p.peaks, rsf = p.rsf;
  if (!Array.isArray(peaks) || !peaks.length) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'peaks' });
  if (!Array.isArray(rsf) || rsf.length !== peaks.length || rsf.some((v) => !(v > 0))) throw new ScienceError('SCI_XPS_RSF', { op, n: peaks.length });
  requireComplete(s.y, op);
  const { X, Y } = ascending(s.x, s.y);
  const half = p.window ?? 6;
  const sigma = noiseSigma(Y);
  const overlays = [];
  const rows = peaks.map((e, k) => {
    const [i0, i1] = rangeIndices(X, e - half, e + half);
    if (i1 - i0 < 5) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: i1 - i0 + 1, required: 6 });
    const r = shirleyBackground(X, Y, i0, i1);
    let area = 0, w2 = 0, top = i0;
    for (let j = i0; j < i1; j++) {
      const h = 0.5 * (X[j + 1] - X[j]);
      area += h * (Y[j] - r.B[j - i0] + Y[j + 1] - r.B[j + 1 - i0]);
      w2 += 2 * h * h;
    }
    for (let j = i0; j <= i1; j++) if (Y[j] - r.B[j - i0] > Y[top] - r.B[top - i0]) top = j;
    overlays.push({ name: 'baseline', index: k + 1, x: Array.from(X.subarray(i0, i1 + 1)), y: Array.from(r.B) });
    return { peak: e, line: nameOf(X[top]) ?? '', at: X[top], area, area_se: Number.isFinite(sigma) ? sigma * Math.sqrt(w2) : null, rsf: rsf[k] };
  });
  const norm = rows.map((r) => r.area / r.rsf);
  const total = norm.reduce((a, b) => a + b, 0);
  const diagnostics = [];
  rows.forEach((r, k) => {
    const x = norm[k] / total;
    // ∂x_k/∂n_j = (δkj − x_k)/total, n_j = A_j/S_j independent.
    const v = rows.reduce((acc, q, j) => acc + (((j === k ? 1 : 0) - x) / total) ** 2 * ((q.area_se ?? NaN) / q.rsf) ** 2, 0);
    r.atomic_pct = 100 * x;
    r.atomic_pct_se = Number.isFinite(v) ? 100 * Math.sqrt(v) : null;
    if (!(r.area > 0)) diagnostics.push({ severity: 'warn', code: 'SCI_XPS_NO_PEAK', params: { at: r.peak } });
  });
  const result = makeResult('table', { lines: rows, count: rows.length }, { diagnostics, overlays });
  result.markers = rows.map((r) => ({ x: r.at, y: null, kind: 'peak' }));
  result.xUnit = s.xUnit;
  return result;
}
