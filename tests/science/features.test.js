// science/features.test.js — phase S2: peaks, integration, edges, Tauc, Urbach, K–M
// Synthetic spectra with known answers; SciPy parity lives in golden.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSpectrum, runPipeline } from '../../src/science/index.js';
import { findPeaks, findShoulders } from '../../src/science/features/peaks.js';
import { integrateArea } from '../../src/science/features/integrate.js';
import { absorptionOnset } from '../../src/science/features/edge.js';
import { tauc, taucBaselineCorrected } from '../../src/science/optical/tauc.js';
import { urbach } from '../../src/science/optical/urbach.js';
import { kubelkaMunk } from '../../src/science/optical/kubelka-munk.js';
import { HC_EV_NM } from '../../src/science/core/constants.js';

// Deterministic N(0, 1) (Box–Muller on a linear congruential generator).
function rng(seed = 7) {
  let s = seed >>> 0;
  const u = () => ((s = (1664525 * s + 1013904223) >>> 0) + 0.5) / 4294967296;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}
const gauss = (x, mu, sd) => Math.exp(-0.5 * ((x - mu) / sd) ** 2);
const grid = (a, b, step) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step);
const spec = (x, y, xUnit = 'nm', yQuantity = 'absorbance') => createSpectrum({ x, y, xUnit, yQuantity });

test('peaks.find: three bands, threshold from noise, sub-grid positions, FWHM', () => {
  const n = rng(1);
  const x = grid(200, 800, 1);
  const y = x.map((v) => 0.3 * gauss(v, 300.4, 15) + 0.8 * gauss(v, 450.3, 25) + 0.5 * gauss(v, 560.7, 40) + 0.002 * n());
  const r = findPeaks(spec(x, y), {});
  assert.equal(r.values.count, 3);
  const pos = r.values.peaks.map((p) => p.x);
  // Overlapping bands shift the maxima of the sum: compare with those, found on a 0.01 nm grid.
  const fine = grid(200, 800, 0.01);
  const clean = (v) => 0.3 * gauss(v, 300.4, 15) + 0.8 * gauss(v, 450.3, 25) + 0.5 * gauss(v, 560.7, 40);
  const maxima = fine.filter((v, i) => i > 0 && i < fine.length - 1 && clean(v) > clean(fine[i - 1]) && clean(v) >= clean(fine[i + 1]));
  assert.equal(maxima.length, 3);
  maxima.forEach((m, k) => assert.ok(Math.abs(pos[k] - m) < 0.6, `peak ${k} at ${pos[k]} vs ${m}`));
  // The 300 nm band is nearly isolated: FWHM = 2√(2 ln 2) σ. (The 450 nm one
  // is widened by its neighbour, as it should be when measured at half prominence.)
  assert.ok(Math.abs(r.values.peaks[0].fwhm - 2.3548 * 15) < 1, `fwhm ${r.values.peaks[0].fwhm}`);
  assert.ok(r.values.peaks.every((p) => p.x_se > 0 && p.x_se < 1));
  assert.ok(Math.abs(r.values.peaks[1].energy_eV - HC_EV_NM / pos[1]) < 1e-12);
  assert.equal(r.diagnostics[0].code, 'SCI_PROMINENCE_FROM_NOISE');
  assert.equal(r.markers.length, 3);
});

test('peaks.find: height, distance and width filters (x units)', () => {
  const x = grid(0, 100, 0.5);
  const y = x.map((v) => gauss(v, 30, 2) + 0.6 * gauss(v, 36, 2) + 0.4 * gauss(v, 70, 0.6));
  const all = findPeaks(spec(x, y, 'unknown'), { prominence: 0.05 });
  assert.equal(all.values.count, 3);
  assert.equal(findPeaks(spec(x, y, 'unknown'), { prominence: 0.05, height: 0.5 }).values.count, 2);
  const near = findPeaks(spec(x, y, 'unknown'), { prominence: 0.05, distance: 10 }).values.peaks.map((p) => Math.round(p.x));
  assert.deepEqual(near, [30, 70]);
  // Widths are measured at half the prominence: 5.6, 2.1 and 1.45 here.
  assert.equal(findPeaks(spec(x, y, 'unknown'), { prominence: 0.05, width: 2 }).values.count, 2);
});

test('peaks.find: area above the chord between bases matches the band area', () => {
  const x = grid(0, 200, 0.25);
  const y = x.map((v) => 0.1 + 2 * gauss(v, 100, 8));
  const [p] = findPeaks(spec(x, y, 'unknown'), { prominence: 0.1 }).values.peaks;
  assert.ok(Math.abs(p.area - 2 * 8 * Math.sqrt(2 * Math.PI)) < 1e-3, `area ${p.area}`);
});

test('peaks.shoulders: finds the hidden band, flags the visible one', () => {
  const x = grid(400, 700, 1);
  const y = x.map((v) => gauss(v, 500, 18) + 0.35 * gauss(v, 545, 15));
  const r = findShoulders(spec(x, y), { window: 15, order: 3, min_sigma: 3 });
  const hidden = r.values.shoulders.filter((s) => !s.is_peak).map((s) => s.x);
  const visible = r.values.shoulders.filter((s) => s.is_peak).map((s) => s.x);
  assert.equal(hidden.length, 1);
  assert.ok(Math.abs(hidden[0] - 545) < 6, `shoulder at ${hidden[0]}`);
  assert.ok(visible.some((v) => Math.abs(v - 500) < 3));
});

test('integrate.area: Gaussian area, centroid, SE from noise, Simpson', () => {
  const x = grid(0, 100, 0.5);
  const clean = x.map((v) => 3 * gauss(v, 40, 5));
  const exact = 3 * 5 * Math.sqrt(2 * Math.PI);
  const t = integrateArea(spec(x, clean, 'unknown'));
  assert.ok(Math.abs(t.values.area.value - exact) < 1e-9);
  assert.ok(Math.abs(t.values.centroid.value - 40) < 1e-9);
  const sim = integrateArea(spec(x, clean, 'unknown'), { method: 'simpson' });
  assert.ok(Math.abs(sim.values.area.value - exact) < 1e-9);
  const n = rng(3);
  const noisy = clean.map((v) => v + 0.01 * n());
  const r = integrateArea(spec(x, noisy, 'unknown'));
  // SE = σ·√Σw² ≈ 0.01 · 0.5 · √201
  assert.ok(Math.abs(r.values.area.stderr - 0.01 * 0.5 * Math.sqrt(201)) < 0.03, `se ${r.values.area.stderr}`);
  assert.deepEqual(integrateArea(spec(x, clean, 'unknown'), { range: [30, 50] }).values.range, [30, 50]);
});

test('integrate.area: oscillator strength from ε in nm', () => {
  // Gaussian in wavenumber: ε_max = 10⁴, σ = 2000 cm⁻¹ → ∫ε dν̃ = 10⁴·2000·√(2π)
  const nu = grid(15000, 35000, 50);
  const x = nu.map((v) => 1e7 / v);
  const y = nu.map((v) => 1e4 * gauss(v, 25000, 2000));
  const r = integrateArea(spec(x, y, 'nm', 'epsilon'));
  const f = 4.32e-9 * 1e4 * 2000 * Math.sqrt(2 * Math.PI);
  assert.ok(Math.abs(r.values.oscillator_strength.value - f) / f < 1e-3, `f ${r.values.oscillator_strength.value} vs ${f}`);
});

test('optical.absorption_onset: tangent ∩ flat baseline of a logistic edge', () => {
  // y = 1 / (1 + exp((λ − 400)/10)): steepest at 400 with slope −1/40,
  // tangent y = 0.5 − (λ − 400)/40 meets y = 0 at λ = 420.
  const x = grid(300, 600, 0.5);
  const y = x.map((v) => 1 / (1 + Math.exp((v - 400) / 10)));
  const r = absorptionOnset(spec(x, y), { window: 5 });
  assert.ok(Math.abs(r.values.onset.value - 420) < 0.2, `onset ${r.values.onset.value}`);
  assert.ok(Math.abs(r.values.onset_eV.value - HC_EV_NM / r.values.onset.value) < 1e-9);
  assert.equal(r.overlays.length, 2);
});

// Direct allowed gap: α·E ∝ √(E − Eg) ⇒ (αE)² is linear in E.
function directGap(Eg, { subGap = 0, noise = 0, seed = 5 } = {}) {
  const n = rng(seed);
  const E = grid(2.2, 4.4, 0.005);
  const alpha = E.map((e) => (e > Eg ? Math.sqrt(e - Eg) / e : 0) + subGap * (e - 2.0) / e + noise * n());
  return spec(E.map((e) => HC_EV_NM / e), alpha, 'nm', 'absorbance');
}

test('optical.tauc: recovers Eg from nm data, suggests the region, SE covers the error', () => {
  const exact = tauc(directGap(3.2), { transition: 'direct' });
  assert.ok(Math.abs(exact.values.band_gap.value - 3.2) < 1e-6, `Eg ${exact.values.band_gap.value}`);
  assert.equal(exact.diagnostics[0].code, 'SCI_FIT_RANGE_SUGGESTED');
  assert.ok(Math.abs(exact.values.band_gap_nm.value - HC_EV_NM / 3.2) < 1e-3);

  const noisy = tauc(directGap(3.2, { noise: 0.002 }), { transition: 'direct', fit_range: [3.3, 3.8] });
  const { value, stderr } = noisy.values.band_gap;
  assert.ok(stderr > 0 && Math.abs(value - 3.2) < 4 * stderr + 1e-3, `Eg ${value} ± ${stderr}`);
  // Noise on α becomes noise on (α·E)² that grows with it: the robust ± is used, and said.
  assert.deepEqual(noisy.diagnostics.map((d) => d.code), ['SCI_SE_HETEROSCEDASTIC']);
  assert.equal(noisy.plot.xUnit, 'eV');
});

test('optical.tauc_baseline_corrected: sub-gap absorption lowers the classic Eg; the correction restores it', () => {
  const s = directGap(3.2, { subGap: 0.05 });
  const r = taucBaselineCorrected(s, { transition: 'direct', fit_range: [3.4, 3.9], baseline_range: [2.4, 3.0] });
  const classic = r.values.band_gap_uncorrected.value;
  const corrected = r.values.band_gap.value;
  assert.ok(classic < corrected, `classic ${classic} vs corrected ${corrected}`);
  assert.ok(Math.abs(corrected - 3.2) < Math.abs(classic - 3.2));
  assert.equal(r.plot.lines.length, 2);
});

test('optical.urbach: Eu of an exponential tail', () => {
  const E = grid(2.0, 3.4, 0.01);
  const Eu = 0.05, Eg = 3.2;
  const y = E.map((e) => (e < Eg ? Math.exp((e - Eg) / Eu) : 1 + 0.2 * Math.sqrt(e - Eg)));
  const r = urbach(spec(E, y, 'eV', 'alpha'), { fit_range: [2.6, 3.1] });
  assert.ok(Math.abs(r.values.urbach_energy.value - Eu) < 1e-9);
  assert.ok(Math.abs(r.values.urbach_energy_meV.value - 50) < 1e-6);
  const auto = urbach(spec(E, y, 'eV', 'alpha'));
  assert.ok(Math.abs(auto.values.urbach_energy.value - Eu) < 1e-3);
});

test('optical.kubelka_munk: F(R), %R input, R ≤ 0 and R > 1 flagged', () => {
  const r = kubelkaMunk(spec([400, 500, 600, 700], [50, 20, 0, 110], 'nm', 'reflectance_pct'));
  assert.equal(r.y[0], 0.25);
  assert.ok(Math.abs(r.y[1] - 0.64 / 0.4) < 1e-12);
  assert.ok(Number.isNaN(r.y[2]));
  assert.deepEqual(r.diagnostics.map((d) => d.code), ['SCI_NONPOSITIVE_REFLECTANCE', 'SCI_REFLECTANCE_ABOVE_ONE']);
});

test('pipeline: analyses report results, need units, and never change the spectrum', () => {
  const s = directGap(3.2);
  const r = runPipeline(s, [{ type: 'optical.tauc', transition: 'direct' }, { type: 'peaks.find', prominence: 0.01 }]);
  assert.ok(r.ok);
  assert.equal(r.results.length, 2);
  assert.equal(r.spectrum, s);
  assert.equal(r.provenance[0].operation.params.min_r2, 0.99);
  const unknown = runPipeline(createSpectrum({ x: s.x, y: s.y }), [{ type: 'optical.tauc', transition: 'direct' }]);
  assert.equal(unknown.diagnostics[0].code, 'SCI_UNIT_REQUIRED');
  const noTransition = runPipeline(s, [{ type: 'optical.tauc' }]);
  assert.equal(noTransition.diagnostics[0].code, 'SCI_MISSING_PARAM');
});

test('real data: peaks and onset on the Cary 60 t₀ spectrum', () => {
  const doc = JSON.parse(readFileSync(new URL('../fixtures/golden/cary60_t0.json', import.meta.url), 'utf8'));
  const s = spec(doc.x, doc.y);
  // t₀ has one weak maximum (the GO/dye band at ~240 nm) on a steep UV rise.
  const peaks = findPeaks(s, {});
  assert.ok(peaks.values.count >= 1);
  assert.equal(findPeaks(s, { prominence: 0.02 }).values.count, 0);
  assert.ok(peaks.values.peaks.every((p) => p.x >= 200 && p.x <= 415 && p.fwhm > 0));
  const onset = absorptionOnset(s, { range: [250, 300] });
  assert.ok(onset.values.onset.value > 250 && onset.values.onset.value < 320, `onset ${onset.values.onset.value}`);
});

test('peaks.find: floor keeps smoothing ripples out; area is never negative on a convex slope', () => {
  // A steep convex decline with one small real band and fine ripples.
  const x = grid(200, 420, 1);
  const y = x.map((v) => 2 * Math.exp(-(v - 200) / 30) + 0.05 * gauss(v, 300, 6) + 2e-4 * Math.sin(v * 1.7));
  const r = findPeaks(spec(x, y), {});
  assert.deepEqual(r.values.peaks.map((p) => Math.round(p.x / 10) * 10), [300]);
  assert.ok(r.values.peaks.every((p) => p.area >= 0));
  assert.match(r.values.threshold.method, /% of range/);
});
