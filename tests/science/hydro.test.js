import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectrum } from '../../src/science/model/spectrum.js';
import { cottrell, kouteckyLevich } from '../../src/science/electrochem/hydro.js';

const F = 96485.33212;
let seed = 5;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };

test('Cottrell: D of ferricyanide back from a step with charging at the start', () => {
  // 5 mM, D = 7.2e-6 cm²/s, A = 0.0707 cm² (3 mm disk), n = 1; charging decays in 2 ms.
  const D = 7.2e-6, A = 0.0707, C = 5e-6, n = 1;
  const t = Array.from({ length: 2000 }, (_, i) => 0.001 + i * 0.0025); // 1 ms – 5 s
  const i = t.map((s) => (n * F * A * C * Math.sqrt(D)) / Math.sqrt(Math.PI * s) + 2e-4 * Math.exp(-s / 0.002) + 2e-8 * noise());
  const s = createSpectrum({ x: t, y: i.map((v) => v * 1e6), xUnit: 'unknown', yQuantity: 'current' }); // in µA
  const r = cottrell(s, { range: [0.05, 5], current_unit: 'µA', area_cm2: A, conc_mm: 5, n_electrons: n });
  assert.ok(Math.abs(r.values.diffusion.value / D - 1) < 0.01, String(r.values.diffusion.value));
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_COTTRELL_OFFSET'));
  assert.ok(Math.abs(r.values.it_half_drift_pct) < 2);
  // From t = 0 the charging spike bends i·√t: said.
  const all = cottrell(s, { current_unit: 'µA', area_cm2: A, conc_mm: 5 });
  assert.ok(all.diagnostics.some((d) => d.code === 'SCI_COTTRELL_NOT_FLAT' || d.code === 'SCI_COTTRELL_OFFSET'), JSON.stringify(all.diagnostics));
  // A steady background current: an intercept, said.
  const bg = createSpectrum({ x: t, y: i.map((v) => (v + 2e-6) * 1e6), xUnit: 'unknown', yQuantity: 'current' });
  assert.ok(cottrell(bg, { range: [0.05, 5], current_unit: 'µA' }).diagnostics.some((d) => d.code === 'SCI_COTTRELL_OFFSET'));
});

test('Koutecký–Levich: n = 4 for oxygen in 0.1 M KOH, and the limiting current the textbooks give', () => {
  // ORR on a 5 mm disk (0.196 cm²): C = 1.2 mM, D = 1.9e-5 cm²/s, ν = 0.01 cm²/s.
  const A = 0.196, C = 1.2e-6, D = 1.9e-5, nu = 0.01, n = 4;
  const Bper = 0.62 * n * F * A * C * D ** (2 / 3) * nu ** (-1 / 6); // A·(rad/s)^-½
  const rpms = [400, 900, 1600, 2500];
  const E = Array.from({ length: 201 }, (_, k) => 1.0 - k * 0.004); // 1.0 → 0.2 V, cathodic sweep
  const ik = (e) => 0.05 * Math.exp(-(e - 0.4) / 0.04); // kinetic current, A (Tafel-like)
  const traces = rpms.map((r) => {
    const w = (2 * Math.PI * r) / 60;
    return { label: `${r} rpm`, x: E, y: E.map((e) => -1 / (1 / ik(e) + 1 / (Bper * Math.sqrt(w))) * 1e3) }; // mA, cathodic negative
  });
  const r = kouteckyLevich({ traces, xUnit: 'V', yQuantity: 'current' }, {
    rotation_rpm: rpms, potentials: [0.3, 0.5, 0.7], current_unit: 'mA', area_cm2: A, conc_mm: 1.2, diffusion_cm2s: D,
  });
  for (const row of r.values.potentials) {
    assert.ok(Math.abs(row.electrons.value - 4) < 0.02, `${row.potential}: ${row.electrons.value}`);
    assert.ok(Math.abs(row.kinetic_current.value / -ik(row.potential) - 1) < 0.01, `${row.potential}: ik ${row.kinetic_current.value}`);
  }
  // Textbook: 4e⁻ ORR in 0.1 M KOH at 1600 rpm, about 5.7 mA/cm² limiting.
  const jL = (Bper * Math.sqrt((2 * Math.PI * 1600) / 60) * 1e3) / A;
  assert.ok(Math.abs(jL - 5.7) < 0.1, String(jL));
  assert.throws(() => kouteckyLevich({ traces, xUnit: 'V' }, { rotation_rpm: [400, 900], potentials: [0.5] }), /SCI_ECHEM_ROTATION_RATES/);
});
