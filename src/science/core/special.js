// ============================================================
// SCIENCE — CORE — SPECIAL FUNCTIONS
// ============================================================
// Faddeeva function w(z) = exp(−z²) erfc(−iz) for Im z ≥ 0, by
// Weideman's rational expansion (SIAM J. Numer. Anal. 31 (1994) 1497)
// with N = 40 terms; coefficients come from one small DFT at load.
// From it:
//   voigtProfile(x, σ, γ) = Re w((x + iγ)/(σ√2)) / (σ√(2π))
//       (same definition as scipy.special.voigt_profile; area 1)
//   erfc(x) = exp(−x²) · Re w(i·x) for x ≥ 0;  erf = 1 − erfc
// Accuracy is checked against SciPy in tests/science/golden.test.js.
// ============================================================

const N = 40;
const M = 2 * N;
const M2 = 2 * M;
const L = Math.sqrt(N / Math.SQRT2);
const INV_SQRT_PI = 1 / Math.sqrt(Math.PI);

// a = real(fft(fftshift(f))) / M2, f sampled at t = L tan(θ/2), θ = kπ/M
const COEF = (() => {
  const f = new Float64Array(M2); // f[0] = 0 at k = −M, then k = −M+1 … M−1
  for (let k = -M + 1; k <= M - 1; k++) {
    const t = L * Math.tan((k * Math.PI) / M / 2);
    f[k + M] = Math.exp(-t * t) * (L * L + t * t);
  }
  // fftshift: rotate by M2/2
  const g = new Float64Array(M2);
  for (let i = 0; i < M2; i++) g[i] = f[(i + M2 / 2) % M2];
  const a = new Float64Array(N + 1);
  for (let j = 0; j <= N; j++) {
    let re = 0;
    for (let i = 0; i < M2; i++) re += g[i] * Math.cos((2 * Math.PI * i * j) / M2);
    a[j] = re / M2;
  }
  // a(2:N+1) reversed → polynomial coefficients, highest degree first
  const c = new Float64Array(N);
  for (let j = 0; j < N; j++) c[j] = a[N - j];
  return c;
})();

/** Faddeeva w(z) for Im z ≥ 0. Returns [re, im]. */
export function faddeeva(x, y) {
  // Z = (L + i z) / (L − i z), z = x + i y  →  i z = −y + i x
  const nr = L - y, ni = x;            // L + i z
  const dr = L + y, di = -x;           // L − i z
  const dd = dr * dr + di * di;
  const zr = (nr * dr + ni * di) / dd, zi = (ni * dr - nr * di) / dd;
  // Horner: p = polyval(COEF, Z)
  let pr = 0, pi = 0;
  for (let j = 0; j < N; j++) {
    const tr = pr * zr - pi * zi + COEF[j];
    pi = pr * zi + pi * zr;
    pr = tr;
  }
  // w = 2p / (L − iz)² + (1/√π) / (L − iz)
  const sr = dr * dr - di * di, si = 2 * dr * di;
  const ss = sr * sr + si * si;
  const qr = (2 * (pr * sr + pi * si)) / ss, qi = (2 * (pi * sr - pr * si)) / ss;
  const ur = (INV_SQRT_PI * dr) / dd, ui = (-INV_SQRT_PI * di) / dd;
  return [qr + ur, qi + ui];
}

/** Normalized Voigt profile (area 1); σ Gaussian sd, γ Lorentzian HWHM. */
export function voigtProfile(x, sigma, gamma) {
  if (sigma === 0) return gamma / (Math.PI * (x * x + gamma * gamma));
  if (gamma === 0) return Math.exp(-(x * x) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));
  const s = sigma * Math.SQRT2;
  return faddeeva(x / s, gamma / s)[0] / (sigma * Math.sqrt(2 * Math.PI));
}

export function erfc(x) {
  if (x < 0) return 2 - erfc(-x);
  if (x > 27) return 0;
  return Math.exp(-x * x) * faddeeva(0, x)[0];
}

export function erf(x) {
  // Series near 0 avoids cancellation in 1 − erfc.
  if (Math.abs(x) < 0.5) {
    let term = x, sum = x;
    const x2 = x * x;
    for (let n = 1; n < 30; n++) {
      term *= -x2 / n;
      sum += term / (2 * n + 1);
    }
    return (2 / Math.sqrt(Math.PI)) * sum;
  }
  return 1 - erfc(x);
}

/** FWHM of a Voigt profile, Olivero & Longbothum (1977), ±0.02 %. */
export function voigtFwhm(sigma, gamma) {
  const fG = 2 * sigma * Math.sqrt(2 * Math.LN2), fL = 2 * gamma;
  return 0.5346 * fL + Math.sqrt(0.2166 * fL * fL + fG * fG);
}
