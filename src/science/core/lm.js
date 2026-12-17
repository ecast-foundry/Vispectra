// ============================================================
// SCIENCE — CORE — LEVENBERG–MARQUARDT
// ============================================================
// Minimizes F(p) = ½‖r(p)‖² for a residual function r: ℝᵏ → ℝᵐ.
//
//   (JᵀJ + μ D) δ = −Jᵀr        D = running max of diag(JᵀJ)
//                               (Marquardt scaling, as MINPACK)
//   gain ρ = (F − F_new) / (½ δᵀ(μ D δ − Jᵀr))
//   ρ > 0: accept, μ ← μ · max(⅓, 1 − (2ρ − 1)³)      (Nielsen 1999)
//   ρ ≤ 0: reject, μ ← μ ν, ν ← 2ν
// Bounds: a parameter sitting on a bound with the gradient pushing it
// outwards is frozen for that iteration (active set), the rest take
// the LM step, and the trial point is projected onto the box.
// Convergence uses the projected gradient.
// The Jacobian is by central differences unless one is given.
//
// At the solution: Cov = s² (JᵀJ)⁻¹ with s² = ‖r‖² / (m − k), the
// same convention as scipy.optimize.curve_fit (absolute_sigma=False).
//
// Ref.: Madsen, Nielsen & Tingleff, "Methods for non-linear least
// squares problems", IMM-DTU (2004); Moré, LNM 630 (1978).
// ============================================================

import { covarianceFromJacobian } from './linalg/qr.js';

const CBRT_EPS = Math.cbrt(Number.EPSILON);

function numericJacobian(fn, p, r0, lower, upper) {
  const k = p.length, m = r0.length;
  const J = new Float64Array(m * k);
  for (let j = 0; j < k; j++) {
    const h = CBRT_EPS * (Math.abs(p[j]) + 1e-3);
    let a = p[j] - h, b = p[j] + h;
    if (a < lower[j]) a = p[j];
    if (b > upper[j]) b = p[j];
    const pa = Float64Array.from(p); pa[j] = a;
    const pb = Float64Array.from(p); pb[j] = b;
    const ra = fn(pa), rb = fn(pb);
    const d = b - a;
    for (let i = 0; i < m; i++) J[i * k + j] = (rb[i] - ra[i]) / d;
  }
  return J;
}

/** Solves the k×k SPD system A x = b by Cholesky; null if not SPD. */
function choleskySolve(A, k, b) {
  const Lm = new Float64Array(k * k);
  for (let i = 0; i < k; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i * k + j];
      for (let l = 0; l < j; l++) s -= Lm[i * k + l] * Lm[j * k + l];
      if (i === j) {
        if (!(s > 0)) return null;
        Lm[i * k + i] = Math.sqrt(s);
      } else {
        Lm[i * k + j] = s / Lm[j * k + j];
      }
    }
  }
  const y = new Float64Array(k);
  for (let i = 0; i < k; i++) {
    let s = b[i];
    for (let l = 0; l < i; l++) s -= Lm[i * k + l] * y[l];
    y[i] = s / Lm[i * k + i];
  }
  const x = new Float64Array(k);
  for (let i = k - 1; i >= 0; i--) {
    let s = y[i];
    for (let l = i + 1; l < k; l++) s -= Lm[l * k + i] * x[l];
    x[i] = s / Lm[i * k + i];
  }
  return x;
}

const sumSq = (r) => { let s = 0; for (let i = 0; i < r.length; i++) s += r[i] * r[i]; return s; };

/**
 * @param {(p: Float64Array) => Float64Array} fn  residuals
 * @param {number[]} p0
 * @param {object} [o] { lower, upper, maxIter = 200, ftol = 1e-12, xtol = 1e-12, gtol = 1e-12, jacobian }
 * @returns {{ p, cov, residuals, chi2, iterations, converged, jacobian }}
 */
/**
 * Every parameter moved by less than tol of its own size. Per parameter,
 * not on the norm of all of them: with heights of 10⁵ counts, a norm test
 * took a first, heavily damped step of 10⁻⁸° in a centre for convergence.
 */
function smallStep(step, p, tol) {
  for (let a = 0; a < p.length; a++) if (Math.abs(step[a]) > tol * (Math.abs(p[a]) + tol)) return false;
  return true;
}

export function levenbergMarquardt(fn, p0, o = {}) {
  const k = p0.length;
  const lower = o.lower || new Array(k).fill(-Infinity);
  const upper = o.upper || new Array(k).fill(Infinity);
  const clip = (q) => q.map((v, j) => Math.min(Math.max(v, lower[j]), upper[j]));
  const maxIter = o.maxIter ?? 200, ftol = o.ftol ?? 1e-12, xtol = o.xtol ?? 1e-12, gtol = o.gtol ?? 1e-12;
  const jac = o.jacobian || ((p, r) => numericJacobian(fn, p, r, lower, upper));

  let p = clip(Float64Array.from(p0));
  let r = fn(p);
  const m = r.length;
  let F = 0.5 * sumSq(r);
  let J = jac(p, r);
  let mu = null, nu = 2;
  const D = new Float64Array(k);
  let iterations = 0, converged = false;

  const normal = () => {
    const A = new Float64Array(k * k), g = new Float64Array(k);
    for (let i = 0; i < m; i++) {
      for (let a = 0; a < k; a++) {
        const ja = J[i * k + a];
        g[a] += ja * r[i];
        for (let b = 0; b <= a; b++) A[a * k + b] += ja * J[i * k + b];
      }
    }
    for (let a = 0; a < k; a++) for (let b = 0; b < a; b++) A[b * k + a] = A[a * k + b];
    return { A, g };
  };
  let { A, g } = normal();

  while (iterations < maxIter) {
    iterations++;
    for (let a = 0; a < k; a++) D[a] = Math.max(D[a], A[a * k + a], 1e-300);
    if (mu === null) mu = 1e-3 * Math.max(...D);
    // Active set: on a bound and the descent direction (−g) points outside.
    const free = [];
    for (let a = 0; a < k; a++) {
      const atLow = p[a] <= lower[a] && g[a] > 0, atHigh = p[a] >= upper[a] && g[a] < 0;
      if (!atLow && !atHigh) free.push(a);
    }
    if (!free.length || Math.max(...free.map((a) => Math.abs(g[a]))) <= gtol) { converged = true; break; }

    const kf = free.length;
    const Am = new Float64Array(kf * kf), rhs = new Float64Array(kf);
    for (let a = 0; a < kf; a++) {
      rhs[a] = -g[free[a]];
      for (let b = 0; b < kf; b++) Am[a * kf + b] = A[free[a] * k + free[b]];
      Am[a * kf + a] += mu * D[free[a]];
    }
    const sub = choleskySolve(Am, kf, rhs);
    if (!sub) { mu *= nu; nu *= 2; continue; }
    const delta = new Float64Array(k);
    free.forEach((a, i) => { delta[a] = sub[i]; });
    const pNew = clip(Float64Array.from(p, (v, j) => v + delta[j]));
    const step = pNew.map((v, j) => v - p[j]);
    const rNew = fn(pNew);
    const FNew = 0.5 * sumSq(rNew);
    let pred = 0;
    for (let a = 0; a < k; a++) pred += step[a] * (mu * D[a] * step[a] - g[a]);
    pred *= 0.5;
    const rho = pred > 0 ? (F - FNew) / pred : -1;

    if (rho > 0 && Number.isFinite(FNew)) {
      const dF = F - FNew;
      p = pNew; r = rNew; F = FNew;
      J = jac(p, r);
      ({ A, g } = normal());
      mu *= Math.max(1 / 3, 1 - (2 * rho - 1) ** 3);
      nu = 2;
      if (dF <= ftol * F || smallStep(step, p, xtol)) { converged = true; break; }
    } else {
      // No step lowers χ², and the best one predicts a gain below rounding
      // (MINPACK's ftol test on the predicted reduction): this is the
      // minimum, to the precision of the numbers. Large counts (XPS, 10⁵)
      // hit this before any tolerance on the gradient.
      if (pred <= 1e-10 * F && smallStep(step, p, 1e-8)) { converged = true; break; }
      mu *= nu; nu *= 2;
      if (!Number.isFinite(mu) || mu > 1e300) break;
    }
  }

  const chi2 = 2 * F;
  let cov = null;
  if (m > k) {
    try { cov = covarianceFromJacobian(J, m, k, chi2 / (m - k)); } catch { cov = null; }
  }
  return { p: Array.from(p), cov, residuals: r, chi2, iterations, converged, jacobian: J };
}
