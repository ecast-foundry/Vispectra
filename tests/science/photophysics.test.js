// Fluorescence: Stern–Volmer and the relative quantum yield, on spectra
// made with known values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries } from '../../src/science/model/series.js';
import { sternVolmer, relativeQuantumYield, thermalQuenching } from '../../src/science/series/photophysics.js';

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

test('Stern–Volmer: a concentration made wrong is named; a series that bends down is said so', async () => {
  const { sternVolmer } = await import('../../src/science/series/photophysics.js');
  const x = Array.from({ length: 101 }, (_, i) => 500 + i);
  const band = (h) => x.map((v) => h * Math.exp(-(((v - 550) / 20) ** 2)));
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.004;
  const make = (concs, f0OverF) => {
    const Y = [], rows = [];
    concs.forEach((c) => { for (let k = 0; k < 3; k++) { Y.push(band(1000 / (f0OverF(c) * (1 + noise())))); rows.push({ label: `${c}-${k}`, conc: c }); } });
    return { x, Y, rows, xUnit: 'nm', yQuantity: 'intensity', concUnit: 'mol/L' };
  };
  const concs = [0, 0.001, 0.005, 0.01, 0.025, 0.05, 0.1];
  // Linear K = 100, but the 0.05 solution made 40 % too strong.
  const wrong = sternVolmer(make(concs, (c) => 1 + 100 * (c === 0.05 ? 0.07 : c)), { signal: 'area' });
  const lof = wrong.diagnostics.find((d) => d.code === 'SCI_SV_LACK_OF_FIT');
  assert.ok(lof && lof.params.c === 0.05, JSON.stringify(wrong.diagnostics));
  // Saturating: part of the fluorophore out of reach (Lehrer, fa = 0.6).
  const fa = 0.6, Ka = 200;
  const down = sternVolmer(make(concs, (c) => 1 / (1 - fa + fa / (1 + Ka * c))), { signal: 'area' });
  assert.ok(down.diagnostics.some((d) => d.code === 'SCI_SV_CURVED_DOWN'), JSON.stringify(down.diagnostics));
  // A clean line with replicates: no warning about the fit.
  const clean = sternVolmer(make(concs, (c) => 1 + 100 * c), { signal: 'area' });
  assert.ok(!clean.diagnostics.some((d) => /LACK_OF_FIT|CURVED/.test(d.code)), JSON.stringify(clean.diagnostics));
});

test('thermal quenching: Eₐ and A back, temperatures from the names; two channels when the drop has two steps', () => {
  const kB = 8.617333262e-5;
  const T = Array.from({ length: 21 }, (_, i) => 10 + 20 * i);
  const one = (t) => 1000 / (1 + 60 * Math.exp(-0.06 / (kB * t)));
  const s = createSeries({ x: X, Y: T.map((t) => emission(one(t))), rows: T.map((t) => ({ label: `T=${t}K` })), xUnit: 'nm', yQuantity: 'intensity' });
  const r = thermalQuenching(s, { signal: 'area', range: [400, 580] });
  const v = r.values;
  assert.ok(Math.abs(v.activation_energy.value - 60) < 1.5, String(v.activation_energy.value));
  assert.ok(Math.abs(v.prefactor.value / 60 - 1) < 0.15, String(v.prefactor.value));
  // T½: 60·exp(−E/kT) = 1.
  assert.ok(Math.abs(v.t_half.value - 0.06 / (kB * Math.log(60))) < 5, String(v.t_half.value));
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_TQ_SECOND_CHANNEL'));

  // Two steps: 10 meV (A = 5) and 100 meV (A = 3000).
  const two = (t) => 1000 / (1 + 5 * Math.exp(-0.01 / (kB * t)) + 3000 * Math.exp(-0.1 / (kB * t)));
  const s2 = createSeries({ x: X, Y: T.map((t) => emission(two(t))), rows: T.map((t) => ({ label: `${t} K` })), xUnit: 'nm', yQuantity: 'intensity' });
  const hint = thermalQuenching(s2, { signal: 'area', range: [400, 700] });
  assert.ok(hint.diagnostics.some((d) => d.code === 'SCI_TQ_SECOND_CHANNEL'), JSON.stringify(hint.diagnostics));
  const r2 = thermalQuenching(s2, { signal: 'area', range: [400, 700], channels: 2 }).values;
  const E = [r2.activation_energy.value, r2.activation_energy_2.value].sort((a, b) => a - b);
  assert.ok(Math.abs(E[0] - 10) < 2 && Math.abs(E[1] - 100) < 8, JSON.stringify(E));

  // No temperatures anywhere: said.
  const bare = createSeries({ x: X, Y: [emission(1), emission(2), emission(3), emission(4)], rows: [{}, {}, {}, {}], xUnit: 'nm', yQuantity: 'intensity' });
  assert.throws(() => thermalQuenching(bare, {}), (e) => e.code === 'SCI_TQ_NO_TEMPERATURES');
});
