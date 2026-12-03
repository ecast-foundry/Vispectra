// ============================================================
// SCIENCE — CORE — STATS
// ============================================================
// Small, NaN-aware descriptive statistics on numeric arrays.
// Every function ignores NaN unless stated otherwise.
// ============================================================

/** Returns a new Float64Array with the finite values of `a`. */
export function finite(a) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i])) n++;
  const out = new Float64Array(n);
  let k = 0;
  for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i])) out[k++] = a[i];
  return out;
}

export function mean(a) {
  let s = 0, n = 0;
  for (let i = 0; i < a.length; i++) {
    if (Number.isFinite(a[i])) { s += a[i]; n++; }
  }
  return n ? s / n : NaN;
}

/** Sample standard deviation (ddof = 1 by default). */
export function std(a, ddof = 1) {
  const m = mean(a);
  let s = 0, n = 0;
  for (let i = 0; i < a.length; i++) {
    if (Number.isFinite(a[i])) { const d = a[i] - m; s += d * d; n++; }
  }
  return n - ddof > 0 ? Math.sqrt(s / (n - ddof)) : NaN;
}

export function median(a) {
  const v = finite(a).sort();
  const n = v.length;
  if (n === 0) return NaN;
  const h = n >> 1;
  return n % 2 ? v[h] : 0.5 * (v[h - 1] + v[h]);
}

/** Median absolute deviation (unscaled). */
export function mad(a) {
  const m = median(a);
  const dev = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) dev[i] = Math.abs(a[i] - m);
  return median(dev);
}

/** Scale factor that makes MAD a consistent estimator of σ for normal data. */
export const MAD_TO_SIGMA = 1.482602218505602;

export function minMax(a) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
  }
  return lo <= hi ? [lo, hi] : [NaN, NaN];
}

/**
 * Relative difference ‖a − b‖₂ / max(‖a‖₂, ε), the convergence
 * criterion used by pybaselines (ADR-0106 parity).
 */
export function relativeDifference(a, b) {
  let num = 0, den = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    num += d * d;
    den += a[i] * a[i];
  }
  return Math.sqrt(num) / Math.max(Math.sqrt(den), Number.EPSILON);
}

/**
 * Robust white-noise σ from second differences: Δ²y of white noise
 * has variance 6σ², a smooth signal contributes almost nothing, and
 * the MAD ignores peaks and spikes.  σ̂ = 1.4826 · MAD(Δ²y) / √6.
 * Returns NaN with fewer than 5 usable triples. Assumes even spacing.
 */
export function noiseSigma(y) {
  const d2 = [];
  for (let i = 1; i < y.length - 1; i++) {
    const a = y[i - 1], b = y[i], c = y[i + 1];
    if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) d2.push(a - 2 * b + c);
  }
  if (d2.length < 5) return NaN;
  return (MAD_TO_SIGMA * mad(Float64Array.from(d2))) / Math.sqrt(6);
}
