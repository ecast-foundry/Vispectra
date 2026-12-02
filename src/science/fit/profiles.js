// ============================================================
// SCIENCE — FIT — BAND PROFILES
// ============================================================
// Every profile is parametrized by its peak height (easy to guess
// from the data) and widths; the area is derived.
//
//   gaussian       h · exp(−4 ln2 (u/w)²)                  w = FWHM
//   lorentzian     h / (1 + 4 (u/w)²)                      w = FWHM
//   pseudo_voigt   η·L + (1 − η)·G, same w                 η ∈ [0, 1]
//   voigt          h · V(u; σ, γ) / V(0; σ, γ)             exact (Faddeeva)
//   skew_gaussian  h · exp(−u²/2σ²) · (1 + erf(α u / σ√2)) α = skew
// with u = x − center.
//
// Areas:  G  h·w·√(π / 4 ln2)      L  h·w·π/2
//         pV η·L-area + (1 − η)·G-area
//         V  h / V(0)               skewG  h·σ·√(2π)  (the erf term is odd)
// ============================================================

import { voigtProfile, voigtFwhm, erf } from '../core/special.js';

const G_AREA = Math.sqrt(Math.PI / (4 * Math.LN2));
const FOUR_LN2 = 4 * Math.LN2;
const SIGMA_PER_FWHM = 1 / (2 * Math.sqrt(2 * Math.LN2));

const gauss = (u, w) => Math.exp(-FOUR_LN2 * (u / w) ** 2);
const lorentz = (u, w) => 1 / (1 + 4 * (u / w) ** 2);

/**
 * name → { params, value(u, P), area(P), fwhm(P), guess(w, h), bounds(span) }
 * P is an object { center, height, fwhm | sigma, gamma, eta, skew }.
 */
export const PROFILES = {
  gaussian: {
    params: ['center', 'fwhm', 'height'],
    widths: ['fwhm'],
    value: (u, P) => P.height * gauss(u, P.fwhm),
    area: (P) => P.height * P.fwhm * G_AREA,
    fwhm: (P) => P.fwhm,
    guess: (w) => ({ fwhm: w }),
  },
  lorentzian: {
    params: ['center', 'fwhm', 'height'],
    widths: ['fwhm'],
    value: (u, P) => P.height * lorentz(u, P.fwhm),
    area: (P) => (P.height * P.fwhm * Math.PI) / 2,
    fwhm: (P) => P.fwhm,
    guess: (w) => ({ fwhm: w }),
  },
  pseudo_voigt: {
    params: ['center', 'fwhm', 'height', 'eta'],
    widths: ['fwhm'],
    value: (u, P) => P.height * (P.eta * lorentz(u, P.fwhm) + (1 - P.eta) * gauss(u, P.fwhm)),
    area: (P) => P.height * P.fwhm * (P.eta * Math.PI / 2 + (1 - P.eta) * G_AREA),
    fwhm: (P) => P.fwhm,
    guess: (w) => ({ fwhm: w, eta: 0.5 }),
  },
  voigt: {
    params: ['center', 'sigma', 'gamma', 'height'],
    widths: ['sigma', 'gamma'],
    value: (u, P) => (P.height * voigtProfile(u, P.sigma, P.gamma)) / voigtProfile(0, P.sigma, P.gamma),
    area: (P) => P.height / voigtProfile(0, P.sigma, P.gamma),
    fwhm: (P) => voigtFwhm(P.sigma, P.gamma),
    guess: (w) => ({ sigma: 0.7 * w * SIGMA_PER_FWHM, gamma: w / 4 }),
  },
  skew_gaussian: {
    params: ['center', 'sigma', 'height', 'skew'],
    widths: ['sigma'],
    value: (u, P) => P.height * Math.exp(-(u * u) / (2 * P.sigma * P.sigma)) * (1 + erf((P.skew * u) / (P.sigma * Math.SQRT2))),
    area: (P) => P.height * P.sigma * Math.sqrt(2 * Math.PI),
    fwhm: null, // measured numerically (see shapeStats)
    guess: (w) => ({ sigma: w * SIGMA_PER_FWHM, skew: 0 }),
  },
};

export const PROFILE_NAMES = Object.keys(PROFILES);

/** Box limits for one parameter, given the x span of the fit window. */
export function paramBounds(name, span, [xmin, xmax]) {
  switch (name) {
    case 'center': return [xmin, xmax];
    case 'height': return [0, Infinity];
    case 'eta': return [0, 1];
    case 'skew': return [-20, 20];
    case 'gamma': return [0, span];
    default: return [span * 1e-4, span]; // fwhm, sigma
  }
}

/**
 * Position of the maximum and FWHM measured on the profile itself
 * (needed for skewed shapes, where `center` is not the maximum).
 */
export function shapeStats(profile, P, span) {
  const def = PROFILES[profile];
  const f = (u) => def.value(u, P);
  const n = 4001;
  const half = span;
  let best = 0, ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    const u = -half + (2 * half * i) / (n - 1);
    const v = f(u);
    if (v > ymax) { ymax = v; best = u; }
  }
  // Refine the maximum by golden-section search on the bracketing cell.
  let a = best - (2 * half) / (n - 1), b = best + (2 * half) / (n - 1);
  const gr = (Math.sqrt(5) - 1) / 2;
  for (let it = 0; it < 80; it++) {
    const c = b - gr * (b - a), d = a + gr * (b - a);
    if (f(c) > f(d)) b = d; else a = c;
  }
  const umax = (a + b) / 2;
  ymax = f(umax);
  const crossing = (dir) => {
    let lo = umax, hi = umax;
    const stepU = span / 200;
    while (f(hi) > ymax / 2 && Math.abs(hi - umax) < 2 * span) { lo = hi; hi += dir * stepU; }
    for (let it = 0; it < 80; it++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > ymax / 2) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };
  return { maxAt: umax, maxHeight: ymax, fwhm: crossing(1) - crossing(-1) };
}
