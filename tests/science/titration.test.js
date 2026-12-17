// series/titration.js: K back from a simulated 1:1 titration (not in
// guest excess, where Benesi–Hildebrand fails); the Job maximum at the
// stoichiometry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries } from '../../src/science/model/series.js';
import { bindingTitration, jobPlot, complex11 } from '../../src/science/series/titration.js';

const X = Array.from({ length: 201 }, (_, i) => 350 + i);
const band = (c, w) => X.map((x) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2));
let seed = 3;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
// Host 400 nm (ε 10000), complex 450 nm (ε 15000), 1 cm; concentrations in mol/L.
const spectrum = (H0, G0, K) => {
  const HG = complex11(H0, G0, K), H = H0 - HG;
  const h = band(400, 40), c = band(450, 40);
  return X.map((_, i) => 10000 * H * h[i] + 15000 * HG * c[i] + 0.0005 * noise());
};

test('binding: K and Δε back from the exact isotherm; Benesi–Hildebrand off when the guest is not in excess', () => {
  const H0 = 5e-5, K = 2e4;
  const G = [0, 1e-5, 2e-5, 4e-5, 6e-5, 8e-5, 1.2e-4, 1.6e-4, 2.4e-4, 3.2e-4, 5e-4];
  const s = createSeries({ x: X, Y: G.map((g) => spectrum(H0, g, K)), rows: G.map((g, i) => ({ label: `a${i}`, conc: g })), xUnit: 'nm', yQuantity: 'absorbance', concUnit: 'mol/L' });
  const r = bindingTitration(s, { host_conc: H0, signal: 'at_x', at: 470 });
  const v = r.values;
  assert.ok(Math.abs(v.k_assoc.value / K - 1) < 0.05, String(v.k_assoc.value));
  assert.ok(v.k_assoc.stderr > 0);
  // Δ at 470 nm: 15000·b(470) − 10000·a(470) per mol/L.
  const at = (c) => Math.exp(-4 * Math.LN2 * ((470 - c) / 40) ** 2);
  assert.ok(Math.abs(v.delta_signal.value / (15000 * at(450) - 10000 * at(400)) - 1) < 0.03, String(v.delta_signal.value));
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_TITRATION_NO_EXCESS'));
  assert.ok(v.bound_fraction_range[1] > 0.8);
});

test('Job plot: the maximum at x = 0.5 for 1:1; endpoints subtracted', () => {
  const total = 1e-4, K = 1e5;
  const x = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
  const s = createSeries({ x: X, Y: x.map((f) => spectrum(f * total, (1 - f) * total, K)), rows: x.map((f) => ({ label: `x=${f}` })), xUnit: 'nm', yQuantity: 'absorbance' });
  const r = jobPlot(s, { mole_fractions: x, signal: 'at_x', at: 470 });
  assert.ok(Math.abs(r.values.x_max.value - 0.5) < 0.02, String(r.values.x_max.value));
  assert.equal(r.values.stoichiometry, '1:1');
});

test('binding, global: K back with the guest absorbing and the host diluted; no binding shown when there is none', () => {
  const K = 5e4;
  const G = Array.from({ length: 16 }, (_, i) => i * 2e-5);
  const H = G.map((_, i) => 5e-5 * (1 - 0.005 * i));
  const guest = band(360, 30);
  const make = (k) => G.map((g, i) => {
    const HG = k > 0 ? complex11(H[i], g, k) : 0;
    const h = band(400, 40), c = band(450, 40);
    return X.map((_, j) => 10000 * (H[i] - HG) * h[j] + 15000 * HG * c[j] + 4000 * (g - HG) * guest[j] + 0.0005 * noise());
  });
  const rows = G.map((g, i) => ({ label: `a${i}`, conc: g }));
  const s = createSeries({ x: X, Y: make(K), rows, xUnit: 'nm', yQuantity: 'absorbance', concUnit: 'mol/L' });
  const r = bindingTitration(s, { host_concs: H, signal: 'spectrum', guest_signal: true });
  assert.ok(Math.abs(Math.log10(r.values.k_assoc.value / K)) < 0.05, String(r.values.k_assoc.value));
  assert.ok(r.values.p_binding < 1e-6);
  // The same without a complex: no K, and said.
  const none = bindingTitration(createSeries({ x: X, Y: make(0), rows, xUnit: 'nm', yQuantity: 'absorbance', concUnit: 'mol/L' }), { host_concs: H, signal: 'spectrum', guest_signal: true });
  assert.equal(none.values.k_assoc.value, null);
  assert.ok(none.diagnostics.some((d) => d.code === 'SCI_TITRATION_BINDING_NOT_SHOWN' || d.code === 'SCI_TITRATION_K_UNDEFINED'), JSON.stringify(none.diagnostics));
});
