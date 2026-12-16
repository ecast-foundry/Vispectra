// Fluorescence: Stern–Volmer and the relative quantum yield, on spectra
// made with known values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries } from '../../src/science/model/series.js';
import { sternVolmer, relativeQuantumYield } from '../../src/science/series/photophysics.js';

const gauss = (x, c, w, h) => h * Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
const X = Array.from({ length: 301 }, (_, i) => 400 + i);
let seed = 3;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const emission = (h) => X.map((x) => gauss(x, 480, 40, h) + 2 * noise());

test('Stern–Volmer gives back K_SV = 120 M⁻¹ (0.12 per mmol/L), and k_q from τ₀', () => {
  const K = 0.12, F0 = 1000;
  const c = [0, 0, 0, 2, 4, 6, 8, 10];
  const s = createSeries({ x: X, Y: c.map((q) => emission(F0 / (1 + K * q))), rows: c.map((q, i) => ({ label: `s${i}`, conc: q })), xUnit: 'nm', yQuantity: 'intensity', concUnit: 'mmol/L' });
  const r = sternVolmer(s, { range: [440, 520], lifetime_ns: 10 });
  assert.ok(Math.abs(r.values.k_sv.value - 0.12) < 0.003, String(r.values.k_sv.value));
  assert.ok(Math.abs(r.values.intercept.value - 1) < 0.02);
  assert.ok(Math.abs(r.values.k_q.value - 1.2e10) < 0.05e10, String(r.values.k_q.value));
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_SV_CURVED' || d.code === 'SCI_SV_ABOVE_DIFFUSION'));
  // τ₀ = 2 ns: k_q = 6×10¹⁰, faster than diffusion.
  assert.ok(sternVolmer(s, { range: [440, 520], lifetime_ns: 2 }).diagnostics.some((d) => d.code === 'SCI_SV_ABOVE_DIFFUSION'));
});

test('Stern–Volmer: static + dynamic quenching curves upward, and is said', () => {
  const c = [0, 0, 2, 4, 6, 8, 10, 12, 14];
  const s = createSeries({ x: X, Y: c.map((q) => emission(1000 / ((1 + 0.1 * q) * (1 + 0.08 * q)))), rows: c.map((q) => ({ conc: q })), xUnit: 'nm', yQuantity: 'intensity', concUnit: 'mmol/L' });
  assert.ok(sternVolmer(s, { range: [440, 520] }).diagnostics.some((d) => d.code === 'SCI_SV_CURVED'));
});

test('Stern–Volmer at one concentration per spectrum (a screen), with concentrations in the step', () => {
  const s = createSeries({ x: X, Y: [emission(1000), emission(1000), emission(500)], rows: [{}, {}, {}], xUnit: 'nm', yQuantity: 'intensity', concUnit: 'mol/L' });
  const r = sternVolmer(s, { range: [440, 520], concentrations: [0, 0, 0.05] });
  // F₀/F = 2 at 0.05 M: K = 20 M⁻¹.
  assert.ok(Math.abs(r.values.k_sv.value - 20) < 0.5, String(r.values.k_sv.value));
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_SV_SINGLE_POINT'));
  assert.throws(() => sternVolmer(s, { range: [440, 520], concentrations: [0.01, 0.02, 0.05] }), /SCI_SV_NO_BLANK/);
});

test('relative quantum yield: half the emission at the same absorbance is half the yield; absorptance and n² enter', () => {
  const s = createSeries({ x: X, Y: [emission(1000), emission(500)], rows: [{ label: 'ref' }, { label: 'dye' }], xUnit: 'nm', yQuantity: 'intensity' });
  const r = relativeQuantumYield(s, { reference_qy: 0.546, absorbance: [0.05, 0.05], range: [400, 700] });
  assert.ok(Math.abs(r.values.quantum_yield.value - 0.273) < 0.003, String(r.values.quantum_yield.value));
  // Twice the absorbance (absorptance, not A) and ethanol (1.361) against water (1.333).
  const r2 = relativeQuantumYield(s, { reference_qy: 0.546, absorbance: [0.05, 0.1], range: [400, 700], n_sample: 1.361, n_reference: 1.333 });
  const expect = 0.546 * 0.5 * ((1 - 10 ** -0.05) / (1 - 10 ** -0.1)) * (1.361 ** 2 / 1.333 ** 2);
  assert.ok(Math.abs(r2.values.quantum_yield.value - expect) < 0.003, `${r2.values.quantum_yield.value} vs ${expect}`);
  assert.ok(relativeQuantumYield(s, { reference_qy: 0.546, absorbance: [0.05, 0.2] }).diagnostics.some((d) => d.code === 'SCI_QY_HIGH_ABSORBANCE'));
});

test('Stern–Volmer with two concentrations (no curvature test) and no quenching', () => {
  const c = [0, 0, 0, 0.05, 0.05, 0.05, 0.1, 0.1, 0.1];
  const s = createSeries({ x: X, Y: c.map(() => emission(1000)), rows: c.map((q) => ({ conc: q })), xUnit: 'nm', yQuantity: 'intensity', concUnit: 'mol/L' });
  const r = sternVolmer(s, { signal: 'area', range: [440, 520] });
  assert.ok(Math.abs(r.values.k_sv.value) < 0.05, String(r.values.k_sv.value));
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_SV_NO_QUENCHING'));
  assert.equal(r.values.mandel_p, undefined);
});
