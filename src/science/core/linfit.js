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
// ============================================================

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
    if (!f || f.r2 < minR2 || Math.sign(f.a) !== sign) continue;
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
