// science/fit.test.js — phase S2: band fitting, convolution, stick spectra
// SciPy curve_fit parity lives in golden.test.js (bands_ev).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectrum, runPipeline } from '../../src/science/index.js';
import { deconvolve } from '../../src/science/fit/deconvolve.js';
import { instrumentConvolve, sticks } from '../../src/science/fit/convolve.js';
import { PROFILES, shapeStats } from '../../src/science/fit/profiles.js';
import { erf } from '../../src/science/core/special.js';
import { HC_EV_NM } from '../../src/science/core/constants.js';

function rng(seed = 11) {
  let s = seed >>> 0;
  const u = () => ((s = (1664525 * s + 1013904223) >>> 0) + 0.5) / 4294967296;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}
const G = (u, c, w) => Math.exp(-4 * Math.LN2 * ((u - c) / w) ** 2);
const grid = (a, b, step) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step);

// Two Gaussian bands in energy, sampled on an nm grid (as a UV-Vis file).
function twoBands({ c = [2.30, 2.62], w = [0.28, 0.30], h = [0.9, 0.45], noise = 0.003, seed = 11 } = {}) {
  const n = rng(seed);
  const x = grid(380, 700, 1);
  const y = x.map((l) => {
    const E = HC_EV_NM / l;
    return h[0] * G(E, c[0], w[0]) + h[1] * G(E, c[1], w[1]) + noise * n();
  });
  return createSpectrum({ x, y, xUnit: 'nm', yQuantity: 'absorbance' });
}

test('fit.deconvolve: fits in eV from nm data and reports both axes with SEs', () => {
  const r = deconvolve(twoBands(), { profile: 'gaussian', seeds: [{ center: 535 }, { center: 470 }] });
  assert.ok(r.values.converged);
  assert.equal(r.values.domain, 'eV');
  const [a, b] = r.values.components.sort((p, q) => p.center.value - q.center.value);
  for (const [comp, c, w] of [[a, 2.30, 0.28], [b, 2.62, 0.30]]) {
    assert.ok(Math.abs(comp.center.value - c) < 4 * comp.center.stderr + 2e-3, `center ${comp.center.value} ± ${comp.center.stderr}`);
    assert.ok(Math.abs(comp.fwhm.value - w) < 4 * comp.fwhm.stderr + 3e-3, `fwhm ${comp.fwhm.value}`);
    assert.ok(Math.abs(comp.center_nm.value - HC_EV_NM / comp.center.value) < 1e-9);
    assert.ok(comp.area.stderr > 0);
  }
  assert.ok(Math.abs(a.area_fraction + b.area_fraction - 1) < 1e-12);
  assert.ok(r.values.metrics.r2 > 0.999);
  assert.ok(Math.abs(r.values.metrics.reduced_chi2 - 0.003 ** 2) < 0.3 * 0.003 ** 2);
  assert.equal(r.overlays.filter((o) => o.name === 'fit_component').length, 2);
  assert.equal(r.residuals.y.length, 321);
});

test('fit.deconvolve: two components beat one by AIC and BIC', () => {
  const s = twoBands();
  const one = deconvolve(s, { seeds: [{ center: 520 }] }).values.metrics;
  const two = deconvolve(s, { seeds: [{ center: 535 }, { center: 470 }] }).values.metrics;
  assert.ok(two.aic < one.aic && two.bic < one.bic);
});

test('fit.deconvolve: fix_centers and share_width reduce the free parameters', () => {
  const s = twoBands({ w: [0.29, 0.29] });
  const fixed = deconvolve(s, { seeds: [{ center: HC_EV_NM / 2.30 }, { center: HC_EV_NM / 2.62 }], fix_centers: true, share_width: true });
  assert.equal(fixed.values.metrics.k, 3); // one shared width + two heights
  const [a, b] = fixed.values.components;
  assert.equal(a.fwhm.value, b.fwhm.value);
  assert.equal(a.center.stderr, null);
  assert.ok(Math.abs(a.fwhm.value - 0.29) < 0.005);
});

test('fit.deconvolve: strongly overlapping bands are flagged as correlated', () => {
  const s = twoBands({ c: [2.40, 2.44], w: [0.30, 0.30], h: [0.6, 0.6] });
  const r = deconvolve(s, { seeds: [{ center: HC_EV_NM / 2.38 }, { center: HC_EV_NM / 2.46 }] });
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_CORRELATED_PARAMETERS'));
});

test('fit.deconvolve: linear baseline, native domain notice, unit required for energy', () => {
  const base = twoBands();
  const y = Array.from(base.y, (v, i) => v + 0.1 + 2e-4 * (base.x[i] - 500));
  const s = createSpectrum({ x: base.x, y, xUnit: 'nm', yQuantity: 'absorbance' });
  const r = deconvolve(s, { seeds: [{ center: 535 }, { center: 470 }], baseline: 'linear' });
  assert.ok(r.values.metrics.r2 > 0.999);
  assert.ok(r.values.baseline.b0.stderr > 0);
  const native = deconvolve(s, { seeds: [{ center: 535 }, { center: 470 }], baseline: 'linear', domain: 'native' });
  assert.equal(native.diagnostics[0].code, 'SCI_FIT_IN_NATIVE_AXIS');
  assert.ok(native.values.components[0].center_eV);
  const unknown = createSpectrum({ x: base.x, y });
  assert.throws(() => deconvolve(unknown, { seeds: [{ center: 500 }] }), /SCI_UNIT_REQUIRED/);
});

test('fit.deconvolve: skewed band, maximum measured on the shape', () => {
  const x = grid(1.8, 3.4, 0.004);
  const P = { center: 2.5, sigma: 0.15, height: 1, skew: 3 };
  const y = x.map((u) => PROFILES.skew_gaussian.value(u - 2.5, P));
  const s = createSpectrum({ x, y, xUnit: 'eV', yQuantity: 'absorbance' });
  const r = deconvolve(s, { profile: 'skew_gaussian', seeds: [{ center: 2.6, fwhm: 0.3 }] });
  const [c] = r.values.components;
  assert.ok(Math.abs(c.skew.value - 3) < 1e-3, `skew ${c.skew.value}`);
  const st = shapeStats('skew_gaussian', P, 1.6);
  assert.ok(Math.abs(c.maximum_at.value - (2.5 + st.maxAt)) < 1e-4);
  assert.ok(c.maximum_at.value > 2.5);
  assert.ok(Math.abs(c.area.value - 0.15 * Math.sqrt(2 * Math.PI)) < 1e-4);
  assert.ok(Math.abs(erf(1) - 0.8427007929497149) < 1e-15);
});

test('fit.deconvolve through the pipeline: suggested seeds are reported', () => {
  const s = twoBands({ c: [2.30, 2.75], w: [0.25, 0.25], noise: 0.001 });
  const r = runPipeline(s, [{ type: 'fit.deconvolve' }]);
  assert.ok(r.ok, JSON.stringify(r.diagnostics));
  const res = r.results[0].result;
  assert.equal(res.diagnostics[0].code, 'SCI_COMPONENTS_SUGGESTED');
  assert.equal(res.diagnostics[0].params.centers.length, 2);
  assert.equal(res.values.components.length, 2);
  assert.ok(res.values.metrics.r2 > 0.999);
});

test('fit.convolve: constant stays constant, area of a line is kept, missing stays missing', () => {
  const x = grid(400, 500, 0.5);
  const flat = createSpectrum({ x, y: x.map(() => 2), xUnit: 'nm' });
  const r = instrumentConvolve(flat, { bandwidth: 2 });
  assert.ok(r.y.every((v) => Math.abs(v - 2) < 1e-12));
  const line = x.map((v) => (v === 450 ? 1 : 0));
  const blurred = instrumentConvolve(createSpectrum({ x, y: line, xUnit: 'nm' }), { bandwidth: 2 }).y;
  const area = blurred.reduce((a, v) => a + v * 0.5, 0);
  assert.ok(Math.abs(area - 0.5) < 1e-12, `area ${area}`); // the line's own area: 1 × 0.5
  assert.ok(Math.abs(blurred[100] - 0.25) < 1e-12 && Math.abs(blurred[102] - 0.125) < 1e-12);
  const gap = x.map((v, i) => (i === 50 ? NaN : 1));
  const g = instrumentConvolve(createSpectrum({ x, y: gap, xUnit: 'nm' }), { bandwidth: 3, shape: 'gaussian' }).y;
  assert.ok(Number.isNaN(g[50]) && Math.abs(g[51] - 1) < 1e-12);
});

test('fit.sticks: absolute ε integrates back to f; fitted scale recovers the factor', () => {
  const nu = grid(10000, 50000, 20);
  const x = nu.map((v) => 1e7 / v);
  const s0 = createSpectrum({ x, y: x.map(() => 0), xUnit: 'nm', yQuantity: 'epsilon' });
  const abs = sticks(s0, { energies: [3.0, 4.0], strengths: [0.2, 0.5], fwhm: 0.3, scale: 'epsilon' });
  const eps = abs.overlays[0].y; // in the spectrum's order: ascending nm
  const nuS = Array.from(s0.x, (l) => 1e7 / l);
  let integral = 0;
  for (let i = 0; i < nuS.length - 1; i++) integral += 0.5 * (nuS[i] - nuS[i + 1]) * (eps[i] + eps[i + 1]);
  assert.ok(Math.abs(4.32e-9 * integral - 0.7) < 1e-3, `f ${4.32e-9 * integral}`);
  const data = createSpectrum({ x: s0.x, y: eps.map((v) => 2e-4 * v), xUnit: 'nm', yQuantity: 'absorbance' });
  const fit = sticks(data, { energies: [3.0, 4.0], strengths: [0.2, 0.5], fwhm: 0.3, scale: 'fit' });
  assert.ok(Math.abs(fit.values.scale.value - 2e-4) < 1e-12);
  assert.ok(fit.values.r2 > 0.999999);
});

test('fit.deconvolve: fwhm_range, height_range and eta_range bound the fit, and a limit reached is said', () => {
  const s = twoBands();
  const seeds = [{ center: 535 }, { center: 470 }];
  const free = deconvolve(s, { profile: 'gaussian', seeds });
  assert.ok(!free.diagnostics.some((d) => d.code === 'SCI_FIT_AT_LIMIT'));
  // Widths held under the true 0.28–0.30 eV: they sit on the limit, and it is said.
  const tight = deconvolve(s, { profile: 'gaussian', seeds, fwhm_range: [0.1, 0.2] });
  tight.values.components.forEach((c) => assert.ok(c.fwhm.value <= 0.2 + 1e-9, String(c.fwhm.value)));
  assert.ok(tight.diagnostics.some((d) => d.code === 'SCI_FIT_AT_LIMIT' && /fwhm/.test(d.params.params)));
  // A range that holds the truth changes nothing.
  const loose = deconvolve(s, { profile: 'gaussian', seeds, fwhm_range: [0.1, 0.5], height_range: [0, 2] });
  loose.values.components.forEach((c, i) => assert.ok(Math.abs(c.fwhm.value - free.values.components[i].fwhm.value) < 1e-4));
  const pv = deconvolve(s, { profile: 'pseudo_voigt', seeds, eta_range: [0.2, 0.4] });
  pv.values.components.forEach((c) => assert.ok(c.eta.value >= 0.2 - 1e-9 && c.eta.value <= 0.4 + 1e-9));
  assert.throws(() => deconvolve(s, { profile: 'gaussian', seeds, fwhm_range: [50, 60] }), /SCI_BAD_PARAM/);
});
