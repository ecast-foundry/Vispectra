// XRD and band ratios checked against known values: Si (111) with Cu Kα1,
// synthetic reflections of known size and strain, a known TiO₂ mixture,
// a Kα1 + Kα2 doublet, and a D/G pair.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectrum } from '../../src/science/model/spectrum.js';
import { ANODES, TIO2_D, bragg, twoThetaOf, dSpacing, scherrer, williamsonHall, anataseRutile, kalpha2Strip, physicalBreadth, instrumentProfile, caglioti } from '../../src/science/xrd/xrd.js';
import { bandRatio } from '../../src/science/features/ratio.js';

const RAD = Math.PI / 180;
const L = ANODES.Cu.ka1;
const gauss = (x, c, w, h) => h * Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
/** A seeded tiny noise so the fits have errors to report. */
function noise(n, amp, seed = 7) {
  let s = seed;
  return Array.from({ length: n }, () => { s = (s * 16807) % 2147483647; return amp * ((s / 2147483647) - 0.5); });
}
function pattern(peaks, { from = 20, to = 80, step = 0.01, bg = 5, amp = 0.2 } = {}) {
  const x = [];
  for (let v = from; v <= to + 1e-9; v += step) x.push(Number(v.toFixed(4)));
  const e = noise(x.length, amp);
  const y = x.map((v, i) => bg + e[i] + peaks.reduce((a, p) => a + gauss(v, p.c, p.w, p.h), 0));
  return createSpectrum({ x, y, xUnit: 'deg2theta', yQuantity: 'intensity' });
}
const widthFor = (D_nm, twoTheta, K = 0.9, strain = 0) => {
  const th = (twoTheta / 2) * RAD;
  return ((K * L) / (D_nm * 10 * Math.cos(th)) + 4 * strain * Math.tan(th)) / RAD;
};

test('Bragg: Si (111) at 28.443° with Cu Kα1 is d = 3.1356 Å (a = 5.43102 Å / √3)', () => {
  assert.ok(Math.abs(bragg(28.443, L).d - 5.43102 / Math.sqrt(3)) < 2e-4);
  assert.ok(Math.abs(twoThetaOf(TIO2_D.anatase_101, L) - 25.30) < 0.02);
  assert.ok(Math.abs(twoThetaOf(TIO2_D.rutile_110, L) - 27.44) < 0.02);
  const s = pattern([{ c: 28.443, w: 0.15, h: 1000 }]);
  const r = dSpacing(s, {});
  assert.equal(r.values.count, 1);
  assert.ok(Math.abs(r.values.reflections[0].d_spacing - 3.1356) < 1e-3);
  assert.ok(r.values.reflections[0].d_spacing_se > 0);
});

test('Scherrer gives back the size the widths were made from (20 nm), with and without the instrument', () => {
  const at = [25.3, 37.8, 48.05];
  const s = pattern(at.map((c) => ({ c, w: widthFor(20, c), h: 800 })));
  const r = scherrer(s, {});
  assert.equal(r.values.count, 3);
  for (const row of r.values.reflections) assert.ok(Math.abs(row.size - 20) < 0.6, `${row.two_theta}: ${row.size}`);
  assert.ok(Math.abs(r.values.mean_size.value - 20) < 0.5);
  // Broadened by a Gaussian instrument of 0.08°: removing it gives 20 nm again.
  const inst = 0.08;
  const s2 = pattern(at.map((c) => ({ c, w: Math.hypot(widthFor(20, c), inst), h: 800 })));
  const r2 = scherrer(s2, { instrument_fwhm: inst });
  assert.ok(Math.abs(r2.values.mean_size.value - 20) < 0.6, String(r2.values.mean_size.value));
  assert.equal(physicalBreadth(0.05, 0.001, 0.08), null);
});

test('Williamson–Hall separates size (25 nm) and strain (0.002)', () => {
  const at = [25.3, 37.8, 48.05, 53.9, 62.7, 75.0];
  const s = pattern(at.map((c) => ({ c, w: widthFor(25, c, 0.9, 0.002), h: 900 })), { to: 80 });
  const r = williamsonHall(s, {});
  assert.ok(Math.abs(r.values.size.value - 25) < 2, String(r.values.size.value));
  assert.ok(Math.abs(r.values.strain.value - 0.002) < 0.0002, String(r.values.strain.value));
  assert.ok(r.values.r2 > 0.98);
});

test('anatase/rutile: a mixture made with W_R = 0.20 reads 0.20 (Zhang & Banfield)', () => {
  // Same widths: areas are in the ratio of heights. A_R/A_A = 0.2215 → W_R = 0.2.
  const cA = twoThetaOf(TIO2_D.anatase_101, L), cR = twoThetaOf(TIO2_D.rutile_110, L);
  const s = pattern([{ c: cA, w: 0.35, h: 1000 }, { c: cR, w: 0.35, h: 221.52 }], { from: 22, to: 31 });
  const r = anataseRutile(s, {});
  assert.ok(Math.abs(r.values.rutile_fraction.value - 0.2) < 0.01, String(r.values.rutile_fraction.value));
  assert.ok(Math.abs(r.values.anatase_fraction.value + r.values.rutile_fraction.value - 1) < 1e-9);
  // Spurr–Myers with the same heights: f_A = 1 / (1 + 1.26 · 0.22152) = 0.7818.
  const sm = anataseRutile(s, { method: 'spurr_myers' });
  assert.ok(Math.abs(sm.values.anatase_fraction.value - 0.7818) < 0.01, String(sm.values.anatase_fraction.value));
});

test('Kα2 stripping leaves the Kα1 peak alone', () => {
  const c1 = 40;
  const c2 = (2 * Math.asin(Math.sin((c1 / 2) * RAD) * (ANODES.Cu.ka2 / ANODES.Cu.ka1))) / RAD;
  const x = []; for (let v = 35; v <= 45; v += 0.005) x.push(v);
  const y = x.map((v) => gauss(v, c1, 0.12, 1000) + 0.5 * gauss(v, c2, 0.12, 1000));
  const out = kalpha2Strip(createSpectrum({ x, y, xUnit: 'deg2theta', yQuantity: 'intensity' }), {});
  const maxErr = Math.max(...x.map((v, i) => Math.abs(out.y[i] - gauss(v, c1, 0.12, 1000))));
  assert.ok(maxErr < 15, `max error ${maxErr} of 1000`);
  assert.throws(() => kalpha2Strip(createSpectrum({ x, y, xUnit: 'nm', yQuantity: 'intensity' }), {}), /SCI_UNIT_REQUIRED/);
});

test('band ratio: D/G by height and by area, and La from Cançado', () => {
  const x = []; for (let v = 1000; v <= 1800; v += 1) x.push(v);
  const e = noise(x.length, 0.5);
  const y = x.map((v, i) => 10 + e[i] + gauss(v, 1350, 60, 400) + gauss(v, 1590, 40, 500));
  const s = createSpectrum({ x, y, xUnit: 'cm-1', yQuantity: 'intensity' });
  const h = bandRatio(s, { band_a: [1200, 1480], band_b: [1500, 1700] });
  assert.ok(Math.abs(h.values.ratio.value - 0.8) < 0.03, String(h.values.ratio.value));
  assert.ok(h.values.ratio.stderr > 0);
  const a = bandRatio(s, { band_a: [1150, 1500], band_b: [1500, 1750], measure: 'area', baseline: 'none', laser_nm: 532 });
  // Areas ∝ h·w: 400·60 / (500·40) = 1.2 (tails cut by the ranges move it a little).
  assert.ok(Math.abs(a.values.ratio.value - 1.2) < 0.08, String(a.values.ratio.value));
  const la = (2.4e-10 * 532 ** 4) / a.values.ratio.value;
  assert.ok(Math.abs(a.values.la.value - la) < 1e-9 && a.values.la.value > 15 && a.values.la.value < 17);
});

test('no strain: a flat Williamson–Hall line is not a bad fit; a missing phase is said, not 0 ± 0', () => {
  const at = [25.3, 48.05, 53.9, 62.7, 75.0];
  const r = williamsonHall(pattern(at.map((c) => ({ c, w: widthFor(15, c), h: 900 })), { amp: 2 }), {});
  assert.ok(Math.abs(r.values.size.value - 15) < 0.5, String(r.values.size.value));
  assert.ok(Math.abs(r.values.strain.value) < 3 * r.values.strain.stderr + 1e-5);
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_XRD_WH_SCATTER'));
  const cA = twoThetaOf(TIO2_D.anatase_101, L);
  const pure = anataseRutile(pattern([{ c: cA, w: 0.4, h: 1000 }], { from: 22, to: 31 }), {});
  assert.ok(pure.diagnostics.some((d) => d.code === 'SCI_XRD_PHASE_NOT_FOUND' && d.params.phase === 'rutile'));
  assert.ok(pure.values.rutile_fraction.value < 0.01);
});

test('band ratio by fitted bands: the D/G areas of the example carbon give La = 20 nm', async () => {
  const { readFileSync } = await import('node:fs');
  const rows = readFileSync(new URL('../../examples/raman/synthetic/raman_carbon_DG_532nm.csv', import.meta.url), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',').map(Number));
  const s = createSpectrum({ x: rows.map((r) => r[0]), y: rows.map((r) => r[1]), xUnit: 'cm-1', yQuantity: 'intensity' });
  const r = bandRatio(s, { band_a: [1150, 1480], band_b: [1480, 1750], measure: 'bands', profile: 'lorentzian', laser_nm: 532 });
  assert.ok(Math.abs(r.values.la.value - 20) < 0.5, String(r.values.la.value));
  assert.ok(Math.abs(r.values.ratio.value - 0.9612) < 0.02);
});

test('Voigt correction: parts recovered from FWHM and integral breadth; a Voigt sample on a Voigt instrument gives its own breadth back', async () => {
  const { voigtParts, voigtBreadth, voigtCorrection } = await import('../../src/science/xrd/xrd.js');
  const fwhmOf = (L, G) => { const fL = (2 / Math.PI) * L, fG = 2 * Math.sqrt(Math.LN2 / Math.PI) * G; return 0.5346 * fL + Math.sqrt(0.2166 * fL * fL + fG * fG); };
  const L = 0.05, G = 0.08, b = voigtBreadth(L, G);
  const parts = voigtParts(fwhmOf(L, G), b);
  assert.ok(Math.abs(parts.L - L) < 0.002 && Math.abs(parts.G - G) < 0.002, JSON.stringify(parts));
  assert.ok(Math.abs(voigtBreadth(0.1, 0) - 0.1) < 1e-12 && Math.abs(voigtBreadth(0, 0.1) - 0.1) < 1e-12);
  // Convolution: Lorentzian breadths add, Gaussian ones in quadrature.
  const sample = { L: 0.30, G: 0.20 }, inst = { L: 0.03, G: 0.06 };
  const obsL = sample.L + inst.L, obsG = Math.hypot(sample.G, inst.G);
  const v = voigtCorrection({ fwhm: fwhmOf(obsL, obsG), beta: voigtBreadth(obsL, obsG) }, { fwhm: fwhmOf(inst.L, inst.G), beta: voigtBreadth(inst.L, inst.G) });
  const truth = voigtBreadth(sample.L, sample.G);
  assert.ok(Math.abs(v.beta - truth) / truth < 0.01, `${v.beta} vs ${truth}`);
});

test('xrd.instrument: U, V, W back from a standard; Scherrer then flat in angle where one width drifts', () => {
  const uvw = [0.006, -0.002, 0.004];
  const at = [25, 35, 45, 55, 65, 75, 85, 95, 105, 115];
  const inst = (tt) => Math.sqrt(caglioti(uvw, tt));
  // A standard, plus a spike (one point) that must not pull the fit.
  const std = pattern(at.map((c) => ({ c, w: inst(c), h: 1000 })), { from: 20, to: 120 });
  std.y[Math.round((60 - 20) / 0.01)] += 400;
  const r = instrumentProfile(std, {});
  const v = r.values;
  for (const tt of at) assert.ok(Math.abs(Math.sqrt(caglioti([v.caglioti_u.value, v.caglioti_v.value, v.caglioti_w.value], tt)) / inst(tt) - 1) < 0.02, String(tt));
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_XRD_INSTRUMENT_USE'));
  // A 60 nm sample (its width comparable to the instrument's), Gaussian widths in quadrature.
  const sample = pattern(at.map((c) => ({ c, w: Math.hypot(widthFor(60, c), inst(c)), h: 1000 })), { from: 20, to: 120 });
  const got = [v.caglioti_u.value, v.caglioti_v.value, v.caglioti_w.value];
  const byAngle = scherrer(sample, { instrument_uvw: got }).values;
  assert.ok(Math.abs(byAngle.mean_size.value - 60) < 2, String(byAngle.mean_size.value));
  const sizes = byAngle.reflections.map((q) => q.size);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) < 4, JSON.stringify(sizes));
  // One width for all (the first reflection's): the sizes drift with angle.
  const one = scherrer(sample, { instrument_fwhm: inst(25) }).values.reflections.map((q) => q.size);
  assert.ok(one[one.length - 1] - one[0] < -4, JSON.stringify(one));
});
