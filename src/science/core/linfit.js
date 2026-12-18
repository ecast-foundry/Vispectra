// ============================================================
// SCIENCE — CORE — STRAIGHT-LINE FITS
// ============================================================
// Ordinary least squares y = a·x + b with the parameter covariance
// (same numbers as scipy.stats.linregress), plus a search for the
// "best linear window" used by Tauc, Urbach and edge methods.
//
// Covariance: s² = SSR / (n − 2),
//   var(a) = s² / Sxx,  var(b) = s² (1/n + x̄²/Sxx),  cov(a,b) = −x̄ s² / Sxx
// Sums are centred for numerical stability.
//
// Noise that grows along x (a current read on a scale that follows it,
// counts): with 20 points or more and the squared residuals rising or
// falling with x (Breusch–Pagan, Koenker's form, p < 0.01), robustFit
// gives the heteroscedasticity-consistent HC3 variances (MacKinnon & White
// 1985) when larger, marked hetero: p. The value is the same, and linfit
// itself stays linregress.
// On simulated Cottrell transients with 1 % noise the ± covered D 35 % of
// the time before, 94 % after.
// ============================================================

import { tTwoSided } from './distributions.js';

/**
 * HC3 variances of a straight line fitted by ordinary least squares, when
 * the residuals' spread changes with x; null when it does not (or n < 20).
 * pts: [[x, y], …]; m, b the line (b = 0 and origin = true: through 0).
 */
export function heteroscedastic(xs, ys, m, b, { origin = false, minN = 20, alpha = 0.01 } = {}) {
  const n = xs.length;
  if (n < minN) return null;
  const e = xs.map((x, i) => ys[i] - (m * x + b));
  // Exact data: residuals of rounding only, whatever pattern they make.
  const scale = ys.reduce((a, v) => a + v * v, 0) / n;
  if (!(e.reduce((a, v) => a + v * v, 0) / n > 1e-20 * scale)) return null;
  // Koenker's Breusch–Pagan: n·R² of e² on x, χ²₁ (= Z² two-sided).
  const e2 = e.map((v) => v * v);
  const mx = xs.reduce((a, v) => a + v, 0) / n, me = e2.reduce((a, v) => a + v, 0) / n;
  let sxx = 0, sxe = 0, see = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, de = e2[i] - me; sxx += dx * dx; sxe += dx * de; see += de * de; }
  if (!(sxx > 0 && see > 0)) return null;
  const lm = (n * sxe * sxe) / (sxx * see);
  const p = tTwoSided(Math.sqrt(lm), 1e9);
  if (!(p < alpha)) return null;
  let varA = 0, varB = 0, covAB = 0;
  if (origin) {
    const S = xs.reduce((a, v) => a + v * v, 0);
    for (let i = 0; i < n; i++) { const h = (xs[i] * xs[i]) / S; const u = e2[i] / (1 - h) ** 2; varA += (xs[i] / S) ** 2 * u; }
  } else {
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - mx, h = 1 / n + (dx * dx) / sxx;
      const u = e2[i] / Math.max(1 - h, 1e-12) ** 2;
      const a = dx / sxx, c = 1 / n - (mx * dx) / sxx;
      varA += a * a * u; varB += c * c * u; covAB += a * c * u;
    }
  }
  return { varA, varB, covAB, p };
}

/**
 * Fits points i0..i1 (inclusive) of x, y; NaN points are skipped.
 * Returns null when fewer than 3 finite points or x has no spread.
 */
export function linfit(x, y, i0 = 0, i1 = x.length - 1) {
  let n = 0, sx = 0, sy = 0;
  for (let i = i0; i <= i1; i++) {
    if (Number.isFinite(x[i]) && Number.isFinite(y[i])) { n++; sx += x[i]; sy += y[i]; }
  }
  if (n < 3) return null;
  const mx = sx / n, my = sy / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = i0; i <= i1; i++) {
    if (!(Number.isFinite(x[i]) && Number.isFinite(y[i]))) continue;
    const dx = x[i] - mx, dy = y[i] - my;
    sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
  }
  if (!(sxx > 0)) return null;
  const a = sxy / sxx;
  const b = my - a * mx;
  const ssr = Math.max(syy - a * sxy, 0);
  const s2 = ssr / (n - 2);
  const varA = s2 / sxx;
  const varB = s2 * (1 / n + (mx * mx) / sxx);
  const covAB = (-mx * s2) / sxx;
  const r2 = syy > 0 ? 1 - ssr / syy : 1;
  return { a, b, varA, varB, covAB, r2, n, s: Math.sqrt(s2), i0, i1 };
}

/**
 * linfit's result with HC3 variances when the noise changes along x (see
 * heteroscedastic), marked hetero: p; else the same object. linfit itself
 * stays scipy's linregress.
 */
export function robustFit(x, y, fit) {
  if (!fit || fit.n < 20) return fit;
  const xs = [], ys = [];
  for (let i = fit.i0; i <= fit.i1; i++) if (Number.isFinite(x[i]) && Number.isFinite(y[i])) { xs.push(x[i]); ys.push(y[i]); }
  const h = heteroscedastic(xs, ys, fit.a, fit.b);
  return h && h.varA > fit.varA ? { ...fit, varA: h.varA, varB: Math.max(h.varB, fit.varB), covAB: h.covAB, hetero: h.p } : fit;
}

/** x where the line crosses zero (−b/a) with its standard error (delta method). */
export function xIntercept(f) {
  const x0 = -f.b / f.a;
  const v = (f.varB + x0 * x0 * f.varA + 2 * x0 * f.covAB) / (f.a * f.a);
  return { value: x0, stderr: v >= 0 ? Math.sqrt(v) : null };
}

/**
 * Intersection of two independently fitted lines, with its standard error.
 * x* = (b2 − b1) / (a1 − a2)
 */
export function intersect(f1, f2) {
  const da = f1.a - f2.a;
  const x0 = (f2.b - f1.b) / da;
  // ∂x/∂a1 = −x/da, ∂x/∂b1 = −1/da, ∂x/∂a2 = x/da, ∂x/∂b2 = 1/da
  const v1 = (x0 * x0 * f1.varA + f1.varB + 2 * x0 * f1.covAB) / (da * da);
  const v2 = (x0 * x0 * f2.varA + f2.varB + 2 * x0 * f2.covAB) / (da * da);
  const v = v1 + v2;
  return { value: x0, stderr: v >= 0 ? Math.sqrt(v) : null };
}

/**
 * How much a value read from a window found automatically depends on
 * where that window ends: refit with each edge moved in and out by a
 * third of its points, and the root mean square of the change. Added to
 * the fit's own error, it makes the ± cover the true value as often as it
 * says (simulated Tauc edges: 78 % → 97 %; Urbach tails 98 %).
 * valueOf(fit) → number.
 */
export function windowSpread(x, y, fit, valueOf, { frac = 1 / 3, minPoints = 5, sign = 1 } = {}) {
  const v0 = valueOf(fit);
  const d = Math.max(1, Math.round(frac * (fit.i1 - fit.i0 + 1)));
  const diffs = [];
  for (const [a, b] of [[-d, 0], [d, 0], [0, -d], [0, d]]) {
    const g = linfit(x, y, Math.max(0, fit.i0 + a), Math.min(x.length - 1, fit.i1 + b));
    if (!g || g.n < minPoints || Math.sign(g.a) !== sign) continue;
    const v = valueOf(g);
    if (Number.isFinite(v)) diffs.push(v - v0);
  }
  return diffs.length ? Math.sqrt(diffs.reduce((s, q) => s + q * q, 0) / diffs.length) : 0;
}

/**
 * Finds the linear window with the steepest slope of the chosen sign:
 *  1. slide windows of `minPoints` and keep those with R² ≥ minR2 and
 *     the right slope sign;
 *  2. pick the steepest as the seed;
 *  3. grow it one point at a time (the side whose new point fits
 *     better first) while the new point lies within `kSigma`·s of the
 *     current line and R² stays ≥ minR2. s is the residual standard
 *     deviation of the *seed* (floor: 1e-9 of the data range), kept
 *     fixed: the s of the growing window inflates over a curved region
 *     and would let it grow without end.
 * R² alone is not a growth criterion: it keeps rising as the window
 * lengthens, even across a curved region.
 * Indices are limited to [lo, hi]. Returns the fit or null.
 */
export function steepestLinearWindow(x, y, { minPoints = 5, minR2 = 0.99, sign = 1, lo = 0, hi = x.length - 1, kSigma = 3, stats = null } = {}) {
  // stats (optional, filled): windows tried, those straight enough, the seed, points added.
  let best = null, tried = 0, passing = 0, grown = 0;
  let vmin = Infinity, vmax = -Infinity;
  for (let i = lo; i <= hi; i++) if (Number.isFinite(y[i])) { vmin = Math.min(vmin, y[i]); vmax = Math.max(vmax, y[i]); }
  for (let i = lo; i + minPoints - 1 <= hi; i++) {
    const f = linfit(x, y, i, i + minPoints - 1);
    tried++;
    // minPoints counts points, not indices: below an edge, noise that goes
    // negative leaves holes (NaN) and a window of 8 could hold 3.
    if (!f || f.n < minPoints || f.r2 < minR2 || Math.sign(f.a) !== sign) continue;
    passing++;
    if (!best || sign * f.a > sign * best.a) best = f;
  }
  if (stats) Object.assign(stats, { tried, passing, seed: best ? [x[best.i0], x[best.i1]] : null });
  if (!best) return null;
  const s = Math.max(best.s, 1e-9 * (vmax - vmin));
  for (;;) {
    const miss = (j) => (j < lo || j > hi || !Number.isFinite(y[j]) ? Infinity : Math.abs(y[j] - (best.a * x[j] + best.b)));
    const left = miss(best.i0 - 1), right = miss(best.i1 + 1);
    const goLeft = left <= right;
    if (Math.min(left, right) > kSigma * s) break;
    const f = goLeft ? linfit(x, y, best.i0 - 1, best.i1) : linfit(x, y, best.i0, best.i1 + 1);
    if (!f || Math.sign(f.a) !== sign || f.r2 < minR2) break;
    best = f;
    grown++;
  }
  if (stats) stats.grown = grown;
  return best;
}
