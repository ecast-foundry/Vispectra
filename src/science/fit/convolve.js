// ============================================================
// SCIENCE — FIT — CONVOLUTION
// ============================================================
// fit.convolve (transform): blurs a spectrum with an instrument
// line shape of FWHM `bandwidth` (x units), on any spacing:
//
//   y′(xᵢ) = Σⱼ K(xᵢ − xⱼ) yⱼ wⱼ / Σⱼ K(xᵢ − xⱼ) wⱼ
//
// wⱼ are trapezoid weights; missing points drop out of both sums
// and the normalization keeps edges unbiased.
//   triangular (spectrometer slit):  K(d) = max(0, 1 − |d| / bandwidth)
//   gaussian:                        FWHM = bandwidth
//
// fit.sticks (analyze): turns calculated transitions (energies in
// eV, oscillator strengths f) into a band spectrum with Gaussian or
// Lorentzian lines in wavenumber, then on the data's x:
//   ε(ν̃) = Σ fₖ / 4.32×10⁻⁹ · gₖ(ν̃)     (gₖ has unit area in cm⁻¹)
// scale `epsilon` keeps that absolute ε (L mol⁻¹ cm⁻¹); scale `fit`
// multiplies it by the least-squares factor that best matches the
// data, reported ± SE, for shape comparison.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { axisValue, SPECTRAL_UNITS } from '../core/constants.js';
import { estimate, makeResult } from '../model/result.js';

const EV_TO_CM1 = 1e7 / 1239.841984; // 8065.54…
const FOUR_LN2 = 4 * Math.LN2;
const OSC = 4.32e-9;

const KERNELS = {
  triangular: (d, w) => Math.max(0, 1 - Math.abs(d) / w),
  gaussian: (d, w) => Math.exp(-FOUR_LN2 * (d / w) ** 2),
};
const REACH = { triangular: 1, gaussian: 2 }; // kernel support in units of FWHM

export function instrumentConvolve(s, { bandwidth, shape = 'triangular' }) {
  const op = 'fit.convolve';
  if (!(bandwidth > 0)) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'bandwidth', value: bandwidth, expected: '> 0' });
  const K = KERNELS[shape];
  if (!K) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'shape', value: shape, expected: Object.keys(KERNELS) });
  const { x, y } = s;
  const n = x.length;
  const w = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) { const h = (x[i + 1] - x[i]) / 2; w[i] += h; w[i + 1] += h; }
  if (n === 1) w[0] = 1;
  const reach = REACH[shape] * bandwidth;
  const out = new Float64Array(n);
  let lo = 0;
  for (let i = 0; i < n; i++) {
    while (x[lo] < x[i] - reach) lo++;
    let num = 0, den = 0;
    for (let j = lo; j < n && x[j] <= x[i] + reach; j++) {
      if (!Number.isFinite(y[j])) continue;
      const kw = K(x[i] - x[j], bandwidth) * w[j];
      num += kw * y[j]; den += kw;
    }
    out[i] = Number.isFinite(y[i]) && den > 0 ? num / den : NaN;
  }
  return { y: out, report: { bandwidth, shape } };
}

const LINES = {
  gaussian: (d, w) => (Math.sqrt(FOUR_LN2 / Math.PI) / w) * Math.exp(-FOUR_LN2 * (d / w) ** 2),
  lorentzian: (d, w) => (2 / (Math.PI * w)) / (1 + 4 * (d / w) ** 2),
};

export function sticks(s, p) {
  const op = 'fit.sticks';
  const E = p.energies, f = p.strengths;
  if (!Array.isArray(E) || !Array.isArray(f) || E.length !== f.length) {
    throw new ScienceError('SCI_LENGTH_MISMATCH', { op, x: E?.length, y: f?.length });
  }
  if (!SPECTRAL_UNITS.includes(s.xUnit)) throw new ScienceError('SCI_UNIT_REQUIRED', { op, xUnit: s.xUnit, expected: SPECTRAL_UNITS });
  const line = LINES[p.shape ?? 'gaussian'];
  const wNu = (p.fwhm ?? 0.3) * EV_TO_CM1;
  const nuSticks = E.map((e) => e * EV_TO_CM1);
  const model = Array.from(s.x, (xv) => {
    const nu = axisValue(xv, s.xUnit, 'cm-1');
    let v = 0;
    for (let k = 0; k < nuSticks.length; k++) v += (f[k] / OSC) * line(nu - nuSticks[k], wNu);
    return v;
  });

  const values = { scale: null, sticks: E.map((e, k) => ({ energy_eV: e, wavelength_nm: axisValue(e, 'eV', 'nm'), strength: f[k] })) };
  let curve = model;
  if ((p.scale ?? 'fit') === 'fit') {
    let num = 0, den = 0, n = 0;
    for (let i = 0; i < model.length; i++) {
      if (!Number.isFinite(s.y[i])) continue;
      num += model[i] * s.y[i]; den += model[i] * model[i]; n++;
    }
    if (!(den > 0)) throw new ScienceError('SCI_ZERO_NORM', { op });
    const a = num / den;
    let ssr = 0, sst = 0, my = 0;
    for (let i = 0; i < model.length; i++) if (Number.isFinite(s.y[i])) my += s.y[i];
    my /= n;
    for (let i = 0; i < model.length; i++) {
      if (!Number.isFinite(s.y[i])) continue;
      ssr += (s.y[i] - a * model[i]) ** 2; sst += (s.y[i] - my) ** 2;
    }
    values.scale = estimate(a, { stderr: n > 1 ? Math.sqrt(ssr / (n - 1) / den) : null, method: 'least squares' });
    values.r2 = sst > 0 ? 1 - ssr / sst : null;
    curve = model.map((v) => a * v);
  }
  return makeResult('fit', values, { overlays: [{ name: 'sticks_spectrum', x: Array.from(s.x), y: curve }] });
}
