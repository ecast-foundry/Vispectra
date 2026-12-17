// ============================================================
// SCIENCE — XRD — WHAT A DIFFRACTOGRAM REPORTS
// ============================================================
// On a 2θ axis (deg2theta), for an X-ray tube anode (Kα1 wavelength):
//
//   xrd.d_spacing      Bragg: d = λ / (2 sin θ) for each reflection, and
//                      q = 4π sin θ / λ. SE(d) = d · cot θ · SE(θ).
//   xrd.scherrer       crystallite size per reflection:
//                      D = K λ / (β cos θ), β the FWHM in radians, the
//                      instrument's width removed (Gaussian: β² = βo² − βi²;
//                      Lorentzian: β = βo − βi). Scherrer (1918);
//                      Langford & Wilson, J. Appl. Cryst. 11, 102 (1978).
//   xrd.williamson_hall β cos θ = K λ / D + 4 ε sin θ over all reflections:
//                      size from the intercept, strain from the slope.
//                      Williamson & Hall, Acta Metall. 1, 22 (1953).
//   xrd.anatase_rutile TiO₂ phase fractions from anatase (101) and
//                      rutile (110) (and brookite (121)):
//                      Zhang & Banfield, J. Phys. Chem. B 104, 3481 (2000),
//                      integrated areas, W_R = A_R / (0.886 A_A + A_R);
//                      or Spurr & Myers, Anal. Chem. 29, 760 (1957),
//                      heights, f_A = 1 / (1 + 1.26 I_R / I_A).
//   correct.kalpha2   removes the Kα2 doublet (Rachinger, J. Sci.
//                      Instrum. 25, 254 (1948)): I₁(2θ) = I(2θ) −
//                      R · I₁(2θ₁), where Kα1 at 2θ₁ diffracts Kα2 at 2θ.
//
// Each reflection is fitted (pseudo-Voigt + a straight background, with
// every found peak inside its window fitted too), so position and width
// come with their standard errors (fit/deconvolve.js).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { estimate, makeResult } from '../model/result.js';
import { findPeaks } from '../features/peaks.js';
import { deconvolve } from '../fit/deconvolve.js';
import { faddeeva } from '../core/special.js';

/** Kα1 and Kα2 wavelengths (Å) of the usual anodes (Hölzer et al., Phys. Rev. A 56, 4554 (1997); International Tables C). */
export const ANODES = {
  Cu: { ka1: 1.540562, ka2: 1.544390 },
  Co: { ka1: 1.788965, ka2: 1.792850 },
  Mo: { ka1: 0.709300, ka2: 0.713590 },
  Cr: { ka1: 2.289700, ka2: 2.293606 },
  Fe: { ka1: 1.936042, ka2: 1.939980 },
  Ag: { ka1: 0.559407, ka2: 0.563798 },
};

/** d-spacings (Å) of the TiO₂ reflections used for phase fractions (ICDD 21-1272, 21-1276, 29-1360). */
export const TIO2_D = { anatase_101: 3.5169, rutile_110: 3.2475, brookite_121: 2.9001 };

const RAD = Math.PI / 180;

/** λ (Å) from the step: a wavelength given wins over the anode. */
export function wavelengthOf(p = {}, op = 'xrd') {
  if (p.wavelength > 0) return p.wavelength;
  const a = ANODES[p.anode ?? 'Cu'];
  if (!a) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'anode', value: p.anode, expected: Object.keys(ANODES) });
  return a.ka1;
}

/** 2θ (degrees) of a d-spacing for λ, or NaN beyond the Bragg limit. */
export const twoThetaOf = (d, lambda) => (lambda / (2 * d) <= 1 ? (2 * Math.asin(lambda / (2 * d))) / RAD : NaN);

/** d (Å) of 2θ (degrees), with its SE from SE(2θ). */
export function bragg(twoTheta, lambda, se2t = null) {
  const th = (twoTheta / 2) * RAD;
  const d = lambda / (2 * Math.sin(th));
  const se = se2t === null || se2t === undefined ? null : d * (Math.cos(th) / Math.sin(th)) * ((se2t / 2) * RAD);
  return { d, se };
}

function requireTwoTheta(s, op) {
  if (s.xUnit !== 'deg2theta') throw new ScienceError('SCI_UNIT_REQUIRED', { op, xUnit: s.xUnit, expected: ['deg2theta'] });
}

/** The reflections to measure: given positions, or those peaks.find finds. */
function positionsOf(s, p, op) {
  let rows = [];
  try {
    rows = findPeaks(s, { range: p.range, prominence: p.prominence, prominence_sigma: p.prominence_sigma ?? 10 }).values.peaks;
  } catch (e) {
    if (!(e instanceof ScienceError) || !(Array.isArray(p.peaks) && p.peaks.length)) throw e;
  }
  if (Array.isArray(p.peaks) && p.peaks.length) {
    // Given positions take the rough width of the peak found nearest
    // (within 0.5°), so a broad reflection gets a window that holds it.
    return {
      list: p.peaks.map((x) => {
        const near = rows.reduce((best, r) => (Math.abs(r.x - x) < 0.5 && (!best || Math.abs(r.x - x) < Math.abs(best.x - x)) ? r : best), null);
        return { x, fwhm: near ? near.fwhm : null };
      }),
      // Peaks found but not asked for still share a window with those asked.
      neighbours: rows.filter((r) => !p.peaks.some((x) => Math.abs(r.x - x) < 0.5)).map((r) => ({ x: r.x, fwhm: r.fwhm })),
    };
  }
  if (!rows.length) throw new ScienceError('SCI_NO_PEAKS', { op });
  return { list: rows.map((r) => ({ x: r.x, fwhm: r.fwhm })), neighbours: [] };
}

/**
 * Fits one reflection at `center` with a pseudo-Voigt and a straight
 * background, in a window of ± half (default: 2.5 × its rough FWHM, at
 * least 0.4°). Peaks of `all` inside the window are fitted with it.
 */
export function fitReflection(s, center, { all = [], fwhm = null, half = null, op = 'xrd' } = {}) {
  const w = half > 0 ? half : Math.max(0.4, 2.5 * (fwhm > 0 ? fwhm : 0.3));
  const lo = center - w, hi = center + w;
  const inside = all.filter((q) => q.x > lo && q.x < hi && Math.abs(q.x - center) > 1e-9);
  const seeds = [{ center, fwhm: fwhm > 0 ? fwhm : undefined }, ...inside.map((q) => ({ center: q.x, fwhm: q.fwhm > 0 ? q.fwhm : undefined }))];
  let r;
  try {
    r = deconvolve(s, { profile: 'pseudo_voigt', seeds, baseline: 'linear', domain: 'native', range: [lo, hi] });
  } catch (e) {
    if (e instanceof ScienceError) throw new ScienceError(e.code, { ...e.params, op });
    throw e;
  }
  const c = r.values.components[0];
  return {
    center: c.center, fwhm: c.fwhm, height: c.height, area: c.area, eta: c.eta,
    r2: r.values.metrics?.r2, overlay: r.overlays?.find((o) => o.name === 'fit_total'),
    others: inside.length,
  };
}

// ── xrd.d_spacing ───────────────────────────────────────────

export function dSpacing(s, p = {}) {
  const op = 'xrd.d_spacing';
  requireTwoTheta(s, op);
  const lambda = wavelengthOf(p, op);
  let rows;
  if (Array.isArray(p.peaks) && p.peaks.length) {
    rows = p.peaks.map((x) => ({ x, x_se: null, height: null }));
  } else {
    rows = findPeaks(s, { range: p.range, prominence: p.prominence, prominence_sigma: p.prominence_sigma ?? 10 }).values.peaks;
    if (!rows.length) throw new ScienceError('SCI_NO_PEAKS', { op });
  }
  const out = rows.map((r, i) => {
    const b = bragg(r.x, lambda, r.x_se);
    const th = (r.x / 2) * RAD;
    return {
      index: i + 1,
      two_theta: r.x, two_theta_se: r.x_se ?? null,
      d_spacing: b.d, d_spacing_se: b.se,
      q: (4 * Math.PI * Math.sin(th)) / lambda,
      ...(r.height !== null ? { height: r.height } : {}),
    };
  });
  const result = makeResult('table', {
    reflections: out,
    count: out.length,
    wavelength: estimate(lambda, { unit: 'Å', method: p.wavelength > 0 ? 'given' : `${p.anode ?? 'Cu'} Kα1` }),
  });
  result.markers = out.map((r) => ({ x: r.two_theta, y: r.height ?? null, kind: 'peak' }));
  result.xUnit = s.xUnit;
  return result;
}

// ── xrd.scherrer ────────────────────────────────────────────

/** β (rad) without the instrument's width, with its SE; null if nothing is left. */
export function physicalBreadth(fwhmDeg, seDeg, instDeg = 0, correction = 'gaussian') {
  const bo = fwhmDeg * RAD, bi = (instDeg || 0) * RAD, so = (seDeg ?? 0) * RAD;
  if (!(bi > 0) || correction === 'none') return { beta: bo, se: so };
  if (correction === 'lorentzian') return bo > bi ? { beta: bo - bi, se: so } : null;
  if (bo <= bi) return null;
  const beta = Math.sqrt(bo * bo - bi * bi);
  return { beta, se: (bo * so) / beta };
}

/**
 * A Voigt's Lorentzian and Gaussian integral breadths from its FWHM and
 * integral breadth, φ = FWHM/β, valid for 2/π ≤ φ ≤ 0.9394 (de Keijser,
 * Langford, Mittemeijer & Vogels, J. Appl. Cryst. 15 (1982) 308).
 */
export function voigtParts(fwhm, beta) {
  const phi = Math.min(Math.max(fwhm / beta, 2 / Math.PI), 0.9394);
  const L = beta * (2.0207 - 0.4803 * phi - 1.7756 * phi * phi);
  const G = beta * (0.6420 + 1.4187 * Math.sqrt(Math.max(phi - 2 / Math.PI, 0)) - 2.2043 * phi + 1.8706 * phi * phi);
  return { L: Math.max(L, 0), G: Math.max(G, 0) };
}

/** Integral breadth of a Voigt from its parts: β = βG / erfcx(k), k = βL/(√π βG). */
export function voigtBreadth(L, G) {
  if (!(G > 0)) return L;
  const k = L / (Math.sqrt(Math.PI) * G);
  return G / faddeeva(0, k)[0];
}

/**
 * The Voigt correction: the sample's and the instrument's profiles split
 * into Lorentzian and Gaussian parts; Lorentzian breadths subtract, Gaussian
 * ones in quadrature; the physical profile's integral breadth (deg) and
 * FWHM (Olivero & Longbothum, 1977). Null if a part is left negative.
 */
export function voigtCorrection(obs, inst) {
  const o = voigtParts(obs.fwhm, obs.beta), i = voigtParts(inst.fwhm, inst.beta);
  const L = o.L - i.L, G2 = o.G * o.G - i.G * i.G;
  if (L < 0 && G2 <= 0) return null;
  const Lf = Math.max(L, 0), Gf = Math.sqrt(Math.max(G2, 0));
  const beta = voigtBreadth(Lf, Gf);
  const fL = (2 / Math.PI) * Lf, fG = 2 * Math.sqrt(Math.LN2 / Math.PI) * Gf;
  return { beta, fwhm: 0.5346 * fL + Math.sqrt(0.2166 * fL * fL + fG * fG), L: Lf, G: Gf };
}

/** D (nm) = K λ / (β cos θ) with its SE (β and θ independent). */
export function scherrerSize(twoTheta, beta, lambda, K = 0.9, { seBeta = 0, se2t = 0 } = {}) {
  const th = (twoTheta / 2) * RAD;
  const D = (K * lambda) / (beta * Math.cos(th)) / 10;
  const rel = Math.hypot(seBeta / beta, Math.tan(th) * ((se2t || 0) / 2) * RAD);
  return { size: D, se: D * rel };
}

function measureReflections(s, p, op) {
  requireTwoTheta(s, op);
  const lambda = wavelengthOf(p, op);
  const K = p.k ?? 0.9;
  const { list, neighbours } = positionsOf(s, p, op);
  const diagnostics = [];
  const overlays = [];
  const rows = [];
  list.forEach((q, i) => {
    const f = fitReflection(s, q.x, { all: [...list, ...neighbours], fwhm: q.fwhm, half: p.window, op });
    if (f.overlay) overlays.push({ ...f.overlay, name: 'fit_total', index: i + 1 });
    // Integral breadth (area / height): the width that gives the
    // volume-weighted size with K = 1, independent of the profile's shape
    // (Stokes & Wilson; Langford). FWHM by default.
    const ib = f.area.value / f.height.value;
    const ibSe = ib * Math.hypot((f.area.stderr ?? 0) / f.area.value, (f.height.stderr ?? 0) / f.height.value);
    const integral = p.breadth === 'integral';
    let b;
    if (p.correction === 'voigt') {
      if (!(p.instrument_fwhm > 0 && p.instrument_breadth > 0)) throw new ScienceError('SCI_XRD_VOIGT_NEEDS', { op });
      const v = voigtCorrection({ fwhm: f.fwhm.value, beta: ib }, { fwhm: p.instrument_fwhm, beta: p.instrument_breadth });
      const w = v && (integral ? v.beta : v.fwhm);
      const seObs = integral ? ibSe : f.fwhm.stderr ?? 0;
      b = w > 0 ? { beta: w * RAD, se: (seObs * RAD * (integral ? ib : f.fwhm.value)) / w } : null;
    } else {
      b = physicalBreadth(integral ? ib : f.fwhm.value, integral ? ibSe : f.fwhm.stderr, p.instrument_fwhm, p.correction ?? 'gaussian');
    }
    const row = {
      index: i + 1,
      two_theta: f.center.value, two_theta_se: f.center.stderr,
      d_spacing: bragg(f.center.value, lambda).d,
      fwhm: f.fwhm.value, fwhm_se: f.fwhm.stderr,
      integral_breadth: ib, integral_breadth_se: ibSe,
      eta: f.eta?.value ?? null,
    };
    if (!b) {
      diagnostics.push({ severity: 'warn', code: 'SCI_XRD_NARROWER_THAN_INSTRUMENT', params: { at: Number(f.center.value.toFixed(2)), fwhm: f.fwhm.value, instrument: p.instrument_fwhm } });
      row.size = null;
    } else {
      const D = scherrerSize(f.center.value, b.beta, lambda, K, { seBeta: b.se, se2t: f.center.stderr });
      row.beta_rad = b.beta; row.beta_rad_se = b.se;
      row.size = D.size; row.size_se = D.se;
    }
    if (f.others) row.fitted_with = f.others;
    rows.push(row);
  });
  if (!(p.instrument_fwhm > 0)) diagnostics.push({ severity: 'info', code: 'SCI_XRD_NO_INSTRUMENT', params: {} });
  return { lambda, K, rows, diagnostics, overlays };
}

export function scherrer(s, p = {}) {
  const op = 'xrd.scherrer';
  const { lambda, K, rows, diagnostics, overlays } = measureReflections(s, p, op);
  const sizes = rows.filter((r) => Number.isFinite(r.size));
  const values = { reflections: rows, count: rows.length };
  if (sizes.length) {
    const m = sizes.reduce((a, r) => a + r.size, 0) / sizes.length;
    const sd = sizes.length > 1 ? Math.sqrt(sizes.reduce((a, r) => a + (r.size - m) ** 2, 0) / (sizes.length - 1)) : null;
    values.mean_size = estimate(m, { stderr: sd === null ? null : sd / Math.sqrt(sizes.length), unit: 'nm', method: `Scherrer, ${p.breadth === 'integral' ? 'integral breadth' : 'FWHM'}, K = ${K}; mean of ${sizes.length} reflection(s), SE from their spread` });
    if (sd !== null) values.size_sd = estimate(sd, { unit: 'nm', method: 'spread between reflections' });
  }
  values.wavelength = estimate(lambda, { unit: 'Å', method: p.wavelength > 0 ? 'given' : `${p.anode ?? 'Cu'} Kα1` });
  values.shape_factor = K;
  const result = makeResult('table', values, { diagnostics, overlays });
  result.markers = rows.map((r) => ({ x: r.two_theta, y: null, kind: 'peak' }));
  result.xUnit = s.xUnit;
  return result;
}

// ── xrd.williamson_hall ─────────────────────────────────────

/**
 * y = a·x + b weighted by 1/σ² (plain least squares when any σ is
 * missing). The covariance is scaled by χ²/(n − 2), so it does not trust
 * the σ more than the scatter allows.
 */
export function weightedLine(X, Y, S) {
  const n = X.length;
  const w = S.every((v) => v > 0) ? S.map((v) => 1 / (v * v)) : X.map(() => 1);
  let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sw += w[i]; sx += w[i] * X[i]; sy += w[i] * Y[i]; sxx += w[i] * X[i] * X[i]; sxy += w[i] * X[i] * Y[i]; }
  const D = sw * sxx - sx * sx;
  if (!(D > 0) || n < 3) return null;
  const a = (sw * sxy - sx * sy) / D, b = (sxx * sy - sx * sxy) / D;
  let chi2 = 0, ss = 0, my = 0;
  for (let i = 0; i < n; i++) my += Y[i] / n;
  for (let i = 0; i < n; i++) { const r = Y[i] - (a * X[i] + b); chi2 += w[i] * r * r; ss += r * r; }
  const scale = chi2 / (n - 2);
  let tot = 0;
  for (let i = 0; i < n; i++) tot += (Y[i] - my) ** 2;
  return { a, b, varA: (sw / D) * scale, varB: (sxx / D) * scale, r2: tot > 0 ? 1 - ss / tot : 1, rms: Math.sqrt(ss / (n - 2)), meanY: my };
}

export function williamsonHall(s, p = {}) {
  const op = 'xrd.williamson_hall';
  const { lambda, K, rows, diagnostics, overlays } = measureReflections(s, p, op);
  const use = rows.filter((r) => Number.isFinite(r.beta_rad));
  if (use.length < 3) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: use.length, required: 3 });
  const X = Float64Array.from(use, (r) => 4 * Math.sin((r.two_theta / 2) * RAD));
  const Y = Float64Array.from(use, (r) => r.beta_rad * Math.cos((r.two_theta / 2) * RAD));
  const S = use.map((r) => (r.beta_rad_se > 0 ? r.beta_rad_se * Math.cos((r.two_theta / 2) * RAD) : 0));
  const f = weightedLine(X, Y, S);
  if (!f) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: use.length, required: 3 });
  const values = {};
  if (f.b > 0) {
    const D = (K * lambda) / f.b / 10;
    values.size = estimate(D, { stderr: (D * Math.sqrt(f.varB)) / f.b, unit: 'nm', method: `Williamson–Hall intercept, K = ${K}, weighted by each reflection's error` });
  } else {
    values.size = estimate(null, { unit: 'nm', method: 'Williamson–Hall intercept ≤ 0: no size' });
    diagnostics.push({ severity: 'warn', code: 'SCI_XRD_WH_INTERCEPT', params: { intercept: f.b } });
  }
  values.strain = estimate(f.a, { stderr: Math.sqrt(f.varA), method: 'Williamson–Hall slope (ε)' });
  values.strain_pct = estimate(100 * f.a, { stderr: 100 * Math.sqrt(f.varA), unit: '%' });
  values.r2 = f.r2;
  values.count = use.length;
  values.reflections = rows;
  values.wavelength = estimate(lambda, { unit: 'Å' });
  // The points scatter about the line by more than a tenth of β cos θ:
  // anisotropic broadening or overlapped reflections. (R² is no guide: with
  // no strain the line is flat and R² is near zero however good the fit.)
  if (f.rms > 0.1 * f.meanY) diagnostics.push({ severity: 'warn', code: 'SCI_XRD_WH_SCATTER', params: { pct: Math.round((100 * f.rms) / f.meanY) } });
  const result = makeResult('fit', values, { diagnostics, overlays });
  const xs = Array.from(X);
  const x0 = Math.min(0, ...xs), x1 = Math.max(...xs);
  result.plot = { x: xs, y: Array.from(Y), xUnit: '4 sin θ', yLabel: 'β cos θ', points: true, lines: [{ name: 'fit', x: [x0, x1], y: [f.b + f.a * x0, f.b + f.a * x1] }] };
  result.xUnit = s.xUnit;
  return result;
}

// ── xrd.anatase_rutile ──────────────────────────────────────

const ratioSe = (a, sa, b, sb) => (a && b ? Math.abs(a / b) * Math.hypot((sa ?? 0) / a, (sb ?? 0) / b) : null);

export function anataseRutile(s, p = {}) {
  const op = 'xrd.anatase_rutile';
  requireTwoTheta(s, op);
  const lambda = wavelengthOf(p, op);
  const method = p.method ?? 'zhang_banfield';
  const phases = [['anatase', TIO2_D.anatase_101], ['rutile', TIO2_D.rutile_110], ...(p.brookite ? [['brookite', TIO2_D.brookite_121]] : [])];
  const at = phases.map(([name, d]) => ({ name, x: twoThetaOf(d, lambda) }));
  const lo = Math.min(...at.map((q) => q.x)) - (p.window ?? 1.2), hi = Math.max(...at.map((q) => q.x)) + (p.window ?? 1.2);
  if (!(s.x.some((v) => v <= lo + 0.5) && s.x.some((v) => v >= hi - 0.5))) {
    throw new ScienceError('SCI_OUT_OF_RANGE', { op, value: `${lo.toFixed(1)}–${hi.toFixed(1)}`, from: s.x[0], to: s.x[s.x.length - 1] });
  }
  const r = deconvolve(s, { profile: 'pseudo_voigt', seeds: at.map((q) => ({ center: q.x, fwhm: 0.3 })), baseline: 'linear', domain: 'native', range: [lo, hi] });
  const comp = Object.fromEntries(at.map((q, i) => [q.name, r.values.components[i]]));
  const diagnostics = [...(r.diagnostics || [])];
  at.forEach((q) => {
    const c = comp[q.name];
    if (Math.abs(c.center.value - q.x) > 0.5) diagnostics.push({ severity: 'warn', code: 'SCI_XRD_PEAK_MOVED', params: { phase: q.name, expected: Number(q.x.toFixed(2)), found: Number(c.center.value.toFixed(2)) } });
  });
  const values = {};
  if (method === 'spurr_myers') {
    const IA = comp.anatase.height.value, IR = comp.rutile.height.value;
    const fA = 1 / (1 + 1.26 * (IR / IA));
    const rr = ratioSe(IR, comp.rutile.height.stderr, IA, comp.anatase.height.stderr);
    const se = rr === null ? null : 1.26 * fA * fA * rr;
    values.anatase_fraction = estimate(fA, { stderr: se, method: 'Spurr–Myers (1957), peak heights; heights as independent' });
    values.rutile_fraction = estimate(1 - fA, { stderr: se, method: 'Spurr–Myers (1957)' });
  } else {
    const kA = 0.886, kB = 2.721;
    const A = comp.anatase.area, R = comp.rutile.area, B = comp.brookite?.area;
    const terms = { anatase: kA * A.value, rutile: R.value, ...(B ? { brookite: kB * B.value } : {}) };
    const tse = { anatase: kA * (A.stderr ?? NaN), rutile: R.stderr ?? NaN, ...(B ? { brookite: kB * (B.stderr ?? NaN) } : {}) };
    const sum = Object.values(terms).reduce((a, b) => a + b, 0);
    for (const name of Object.keys(terms)) {
      const w = terms[name] / sum;
      // ∂w_i/∂t_j = (δij − w_i) / sum; terms independent.
      const v = Object.keys(terms).reduce((acc, j) => acc + (((j === name ? 1 : 0) - w) / sum) ** 2 * tse[j] ** 2, 0);
      values[`${name}_fraction`] = estimate(w, { stderr: Number.isFinite(v) ? Math.sqrt(v) : null, method: 'Zhang & Banfield (2000), integrated areas; areas as independent' });
    }
  }
  // A phase whose reflection fitted to nothing is not there: say so
  // rather than give 0 ± 0 (the fit sits on its bound, with no error).
  for (const q of at) {
    const c = comp[q.name];
    const noise = Math.max(...at.map((o) => comp[o.name].area.value)) * 0.002;
    if (!(c.area.value > noise)) {
      diagnostics.push({ severity: 'info', code: 'SCI_XRD_PHASE_NOT_FOUND', params: { phase: q.name, at: Number(q.x.toFixed(2)) } });
      for (const key of Object.keys(values)) if (values[key]?.stderr === 0) values[key] = estimate(values[key].value, { stderr: null, method: values[key].method });
    }
    values[`${q.name}_position`] = c.center;
    values[`${q.name}_area`] = c.area;
  }
  values.r2 = r.values.metrics?.r2;
  const result = makeResult('fit', values, { diagnostics, overlays: r.overlays });
  result.xUnit = s.xUnit;
  return result;
}

// ── correct.kalpha2 ───────────────────────────────────────

/** Rachinger: I₁(2θ) = I(2θ) − R · I₁(2θ₁), sin θ₁ = (λ1/λ2) sin θ. x ascending or descending. */
export function kalpha2Strip(s, p = {}) {
  const op = 'correct.kalpha2';
  requireTwoTheta(s, op);
  const a = ANODES[p.anode ?? 'Cu'];
  if (!a) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'anode', value: p.anode, expected: Object.keys(ANODES) });
  const R = p.ratio ?? 0.5;
  const n = s.x.length;
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => s.x[i] - s.x[j]);
  const x = Float64Array.from(order, (i) => s.x[i]);
  const y = Float64Array.from(order, (i) => s.y[i]);
  const out = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const sinT = Math.sin((x[i] / 2) * RAD) * (a.ka1 / a.ka2);
    const x1 = (2 * Math.asin(sinT)) / RAD;
    if (!Number.isFinite(y[i])) { out[i] = NaN; continue; }
    if (!(x1 >= x[0])) { out[i] = y[i]; continue; }
    while (j + 1 < i && x[j + 1] <= x1) j++;
    if (j >= i) { out[i] = y[i]; continue; }
    const k = j + 1;
    const w = k > j && x[k] !== x[j] ? (x[k] - x1) / (x[k] - x[j]) : 1; // weight of out[j]
    if (k === i) out[i] = (y[i] - R * w * out[j]) / (1 + R * (1 - w));
    else out[i] = y[i] - R * (w * out[j] + (1 - w) * out[k]);
  }
  const back = new Float64Array(n);
  order.forEach((orig, k) => { back[orig] = out[k]; });
  return { y: back, diagnostics: [] };
}
