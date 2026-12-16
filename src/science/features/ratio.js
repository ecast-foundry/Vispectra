// ============================================================
// SCIENCE — FEATURES — RATIO OF TWO BANDS
// ============================================================
// peaks.ratio: band A over band B, each measured in its own range,
// above the straight line joining the ends of that range (or above
// zero), by height (the maximum) or area (trapezoid). Common uses:
// I_D/I_G of carbons (Raman), A260/A280 (UV), two IR bands.
//
// SE from the noise σ (core/stats noiseSigma): height ± σ, area ±
// σ·√Σwᵢ²; ratio by the delta method, the two bands independent.
//
// measure: bands — both bands fitted together over both ranges (a
// profile each, pseudo-Voigt by default, and a straight background), the
// ratio of their areas: what papers on carbons use, since Lorentzian
// tails reach far beyond any range.
//
// With laser_nm (Raman of carbons, A = D, B = G, by area), the in-plane
// crystallite size La = 2.4×10⁻¹⁰ · λ⁴ · (A_D/A_G)⁻¹ nm (λ in nm):
// Cançado et al., Appl. Phys. Lett. 88, 163106 (2006). Valid for
// nanographite (La above ~ 10 nm); for more defective carbon the
// ratio falls again (Ferrari & Robertson, Phys. Rev. B 61, 14095 (2000)).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { noiseSigma } from '../core/stats.js';
import { rangeIndices, requireComplete } from '../core/grid.js';
import { estimate, makeResult } from '../model/result.js';
import { trapezoidWeights } from './integrate.js';
import { deconvolve } from '../fit/deconvolve.js';

/** One band: { height, height_se, area, area_se, at } over the range. */
export function measureBand(s, range, { baseline = 'linear', sigma = NaN, op = 'peaks.ratio' } = {}) {
  const [i0, i1] = rangeIndices(s.x, range[0], range[1]);
  if (i1 - i0 < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: i1 - i0 + 1, required: 3 });
  const x = s.x.subarray(i0, i1 + 1), y = s.y.subarray(i0, i1 + 1);
  requireComplete(y, op);
  const n = x.length;
  const line = baseline === 'linear'
    ? (xx) => y[0] + ((y[n - 1] - y[0]) * (xx - x[0])) / (x[n - 1] - x[0] || 1)
    : () => 0;
  const above = Float64Array.from(x, (xx, i) => y[i] - line(xx));
  let k = 0;
  for (let i = 1; i < n; i++) if (above[i] > above[k]) k = i;
  const w = trapezoidWeights(x);
  let area = 0, w2 = 0;
  for (let i = 0; i < n; i++) { area += w[i] * above[i]; w2 += w[i] * w[i]; }
  const sg = Number.isFinite(sigma) ? sigma : null;
  return { height: above[k], height_se: sg, area, area_se: sg === null ? null : sg * Math.sqrt(w2), at: x[k] };
}

const ratioOf = (a, sa, b, sb) => {
  const r = a / b;
  const se = sa === null || sb === null ? null : Math.abs(r) * Math.hypot(sa / a, sb / b);
  return { r, se };
};

export function bandRatio(s, p = {}) {
  const op = 'peaks.ratio';
  if (!Array.isArray(p.band_a) || !Array.isArray(p.band_b)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: !Array.isArray(p.band_a) ? 'band_a' : 'band_b' });
  const measure = p.measure ?? 'height';
  const baseline = p.baseline ?? 'linear';
  const sigma = noiseSigma(s.y);
  const A = measureBand(s, p.band_a, { baseline, sigma, op });
  const B = measureBand(s, p.band_b, { baseline, sigma, op });
  const diagnostics = [];
  let overlays = [];
  if (measure === 'bands') {
    const lo = Math.min(...p.band_a, ...p.band_b), hi = Math.max(...p.band_a, ...p.band_b);
    const r = deconvolve(s, { profile: p.profile ?? 'pseudo_voigt', seeds: [{ center: A.at }, { center: B.at }], baseline: 'linear', domain: 'native', range: [lo, hi] });
    const [ca, cb] = r.values.components;
    Object.assign(A, { fit: ca.area.value, fit_se: ca.area.stderr, at: ca.center.value, at_se: ca.center.stderr });
    Object.assign(B, { fit: cb.area.value, fit_se: cb.area.stderr, at: cb.center.value, at_se: cb.center.stderr });
    diagnostics.push(...(r.diagnostics || []));
    overlays = r.overlays || [];
  }
  const key = measure === 'area' ? 'area' : measure === 'bands' ? 'fit' : 'height';
  if (!(B[key] > 0)) throw new ScienceError('SCI_BAND_NOT_ABOVE', { op, band: 'B' });
  if (!(A[key] > 0)) diagnostics.push({ severity: 'warn', code: 'SCI_BAND_NOT_ABOVE', params: { op, band: 'A' } });
  const q = ratioOf(A[key], A[`${key}_se`], B[key], B[`${key}_se`]);
  const how = measure === 'bands'
    ? `areas of ${p.profile ?? 'pseudo_voigt'} bands fitted together with a straight background`
    : `${measure === 'area' ? 'areas' : 'heights'} above ${baseline === 'linear' ? 'the line joining each range’s ends' : 'zero'}`;
  const values = {
    ratio: estimate(q.r, { stderr: q.se, method: `A/B, ${how}; bands independent` }),
    a_position: estimate(A.at, { stderr: A.at_se ?? null, unit: s.xUnit, method: measure === 'bands' ? 'fitted center' : 'maximum in range' }),
    b_position: estimate(B.at, { stderr: B.at_se ?? null, unit: s.xUnit, method: measure === 'bands' ? 'fitted center' : 'maximum in range' }),
    a_value: estimate(A[key], { stderr: A[`${key}_se`], unit: measure === 'height' ? s.yQuantity : `${s.yQuantity}·${s.xUnit}` }),
    b_value: estimate(B[key], { stderr: B[`${key}_se`], unit: measure === 'height' ? s.yQuantity : `${s.yQuantity}·${s.xUnit}` }),
  };
  if (p.laser_nm > 0) {
    if (measure === 'height') diagnostics.push({ severity: 'info', code: 'SCI_RAMAN_LA_AREAS', params: {} });
    const La = (2.4e-10 * p.laser_nm ** 4) / q.r;
    values.la = estimate(La, { stderr: q.se === null ? null : (La * q.se) / q.r, unit: 'nm', method: `Cançado et al. (2006), λ = ${p.laser_nm} nm` });
  }
  const result = makeResult('scalar', values, { diagnostics, overlays });
  result.markers = [{ x: A.at, y: null, kind: 'peak' }, { x: B.at, y: null, kind: 'peak' }];
  result.xUnit = s.xUnit;
  return result;
}
