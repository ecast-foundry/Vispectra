// ============================================================
// SCIENCE — CORE — t AND F DISTRIBUTIONS
// ============================================================
// What calibration statistics need: Student t quantiles (confidence
// and prediction bands, intervals of an unknown) and F tail
// probabilities (Mandel's linearity test), plus the two-sided p-value
// of a t statistic. Built on the regularized incomplete beta function
// I_x(a, b) (continued fraction, Lentz; Numerical Recipes §6.4) and
// ln Γ (Lanczos, g = 7). Golden-tested against scipy.stats.
// ============================================================

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012,
  9.9843695780195716e-6, 1.5056327351493116e-7,
];

/** ln Γ(x), x > 0. */
export function lnGamma(x) {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1;
  let a = LANCZOS[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

function betaContinuedFraction(x, a, b) {
  const TINY = 1e-300;
  let c = 1, d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 500; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d; h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return h;
}

/** Regularized incomplete beta I_x(a, b). */
export function betaInc(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnFront = lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log1p(-x);
  if (x < (a + 1) / (a + b + 2)) return (Math.exp(lnFront) * betaContinuedFraction(x, a, b)) / a;
  return 1 - (Math.exp(lnFront) * betaContinuedFraction(1 - x, b, a)) / b;
}

/** P(T ≤ t) for Student t with ν degrees of freedom. */
export function tCdf(t, nu) {
  const tail = 0.5 * betaInc(nu / (nu + t * t), nu / 2, 0.5);
  return t >= 0 ? 1 - tail : tail;
}

/** Two-sided p-value of a t statistic. */
export function tTwoSided(t, nu) {
  return betaInc(nu / (nu + t * t), nu / 2, 0.5);
}

/** t such that P(T ≤ t) = p (0 < p < 1), by bisection. */
export function tQuantile(p, nu) {
  if (!(p > 0 && p < 1)) return NaN;
  if (p === 0.5) return 0;
  if (p < 0.5) return -tQuantile(1 - p, nu);
  // On the upper tail q = 1 − p (no cancellation for p near 1).
  const q = 1 - p;
  const tail = (t) => 0.5 * tTwoSided(t, nu);
  let lo = 0, hi = 1;
  while (tail(hi) > q) { lo = hi; hi *= 2; if (hi > 1e12) break; }
  for (let i = 0; i < 200 && hi - lo > 1e-15 * hi; i++) {
    const mid = 0.5 * (lo + hi);
    if (tail(mid) > q) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/** P(F > f) for the F distribution with (d1, d2) degrees of freedom. */
export function fSurvival(f, d1, d2) {
  if (!(f > 0)) return 1;
  return betaInc(d2 / (d2 + d1 * f), d2 / 2, d1 / 2);
}
