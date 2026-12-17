import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries } from '../../src/science/model/series.js';
import { compareRuns, apparentQuantumYield, runOfLabel } from '../../src/science/series/photocatalysis.js';

const X = Array.from({ length: 101 }, (_, i) => 500 + i * 3); // 500–800 nm
const band = (c) => X.map((x) => c * Math.exp(-(((x - 664) / 25) ** 2)));
let seed = 3;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const TIMES = [-30, 0, 10, 20, 30, 45, 60, 90];

/** One run: dark until 0 (5 % adsorbed), then e^(−k·t); A = 0.1 per mg/L. */
function run(name, k, { rep = null, c0 = 10, scatter = 0 } = {}) {
  const kk = k * (1 + scatter);
  return TIMES.map((t) => {
    const c = t < 0 ? c0 : 0.95 * c0 * Math.exp(-kk * t);
    return { y: band(0.1 * c).map((v) => v + 0.0005 * noise()), row: { label: `${name}_${t}min`, time: t, sample: name, ...(rep ? { replicate: rep } : {}) } };
  });
}

test('runOfLabel takes the time off the name', () => {
  assert.equal(runOfLabel('P25_t30min'), 'P25');
  assert.equal(runOfLabel('TiO2-N 45 min'), 'TiO2-N');
  assert.equal(runOfLabel('photolysis_90'), 'photolysis');
});

test('compare: k of each catalyst back, photolysis subtracted, replicates as mean ± SD/√n, the difference tested', () => {
  const spectra = [
    ...[1, 2, 3].flatMap((r) => run('P25', 0.03, { rep: r, scatter: [-0.03, 0, 0.03][r - 1] })),
    ...[1, 2, 3].flatMap((r) => run('N-TiO2', 0.045, { rep: r, scatter: [-0.03, 0, 0.03][r - 1] })),
    ...[1, 2, 3].flatMap((r) => run('B', 0.031, { rep: r, scatter: [-0.04, 0, 0.04][r - 1] })),
    ...run('photolysis', 0.003),
    ...run('dark', 0.0002),
  ];
  const s = createSeries({ x: X, Y: spectra.map((q) => q.y), rows: spectra.map((q) => q.row), xUnit: 'nm', yQuantity: 'absorbance', timeUnit: 'min' });
  const r = compareRuns(s, { signal: 'at_x', at: 664, light_on: 0, reference: 'P25', photolysis: 'photolysis', dark: 'dark', illumination: 'visible' });
  const by = Object.fromEntries(r.values.runs.map((q) => [q.run, q]));
  assert.ok(Math.abs(by.P25.k_app.value - 0.03) < 0.0005, String(by.P25.k_app.value));
  assert.equal(by.P25.replicates, 3);
  assert.ok(by.P25.k_app.stderr > 0.0003 && by.P25.k_app.stderr < 0.001, String(by.P25.k_app.stderr)); // SD of ±3 % / √3
  assert.ok(Math.abs(by['N-TiO2'].k_catalytic.value - 0.042) < 0.001);
  assert.ok(Math.abs(by['N-TiO2'].ratio_to_reference - 0.042 / 0.027) < 0.05);
  assert.ok(by['N-TiO2'].p_vs_reference < 0.01);
  assert.ok(by.B.p_vs_reference > 0.3, String(by.B.p_vs_reference)); // 0.031 against 0.030: not different
  assert.equal(r.values.best, 'N-TiO2');
  const codes = r.diagnostics.map((d) => d.code);
  assert.ok(codes.includes('SCI_DYE_SENSITIZATION'));
  assert.ok(!codes.includes('SCI_COMPARE_NO_PHOTOLYSIS'));
  assert.equal(r.plot.bars.length, 5);
});

test('compare: groups from the names when nothing else says; a single run is an error', () => {
  const spectra = [...run('A', 0.02), ...run('Bcat', 0.04)].map((q) => ({ ...q, row: { label: q.row.label, time: q.row.time } }));
  const s = createSeries({ x: X, Y: spectra.map((q) => q.y), rows: spectra.map((q) => q.row), xUnit: 'nm', yQuantity: 'absorbance', timeUnit: 'min' });
  const r = compareRuns(s, { signal: 'at_x', at: 664 });
  assert.deepEqual(r.values.runs.map((q) => q.run), ['A', 'Bcat']);
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_COMPARE_NO_PHOTOLYSIS'));
  const one = createSeries({ x: X, Y: run('A', 0.02).map((q) => q.y), rows: run('A', 0.02).map((q) => q.row), xUnit: 'nm', yQuantity: 'absorbance', timeUnit: 'min' });
  assert.throws(() => compareRuns(one, { signal: 'at_x', at: 664 }), /SCI_COMPARE_ONE_RUN/);
});

test('apparent quantum yield: by hand', () => {
  // 50 mL of 10 µmol/L, k = 0.02 min⁻¹ → r₀ = k·C₀·V = 0.02/60 · 1e-5 · 0.05 = 1.667e-10 mol/s.
  // 10 mW at 365 nm: q = P·λ/(h·c·N_A) = 3.051e-8 mol/s → AQY = 0.546 %.
  const k = 0.02, C0 = 10;
  const T = [0, 2, 4, 6, 8, 10, 15, 20, 30, 45, 60];
  const Y = T.map((t) => band(0.05 * C0 * Math.exp(-k * t))); // slope: 0.05 A per µmol/L
  const s = createSeries({ x: X, Y, rows: T.map((t) => ({ label: `t${t}`, time: t })), xUnit: 'nm', yQuantity: 'absorbance', timeUnit: 'min', concUnit: 'µmol/L' });
  const r = apparentQuantumYield(s, { signal: 'at_x', at: 664, calibration_slope: 0.05, volume_ml: 50, power_mw: 10, wavelength: 365 });
  const q = (10e-3 * 365e-9) / (6.62607015e-34 * 2.99792458e8 * 6.02214076e23);
  const expected = (100 * k / 60 * 1e-5 * 0.05) / q;
  assert.ok(Math.abs(r.values.aqy_first_order_pct.value / expected - 1) < 0.005, `${r.values.aqy_first_order_pct.value} vs ${expected}`);
  assert.ok(Math.abs(r.values.aqy_pct.value / expected - 1) < 0.02, `${r.values.aqy_pct.value} vs ${expected}`); // slope at t = 0, ≤ 20 % conversion
  assert.ok(Math.abs(r.values.photon_flux.value - q * 1e9) < 1e-6);
  assert.throws(() => apparentQuantumYield(s, { signal: 'at_x', at: 664, volume_ml: 50, power_mw: 10, wavelength: 365 }), /SCI_AQY_NEEDS_CONCENTRATION/);
});

test('run and replicate from a column name', async () => {
  const { parseRunLabel } = await import('../../src/science/series/photocatalysis.js');
  const { parseTimeLabel } = await import('../../src/services/seriesTimes.js');
  assert.deepEqual(parseRunLabel('P25_r2_30min'), { run: 'P25', replicate: '2' });
  assert.deepEqual(parseRunLabel('photolysis_90min'), { run: 'photolysis', replicate: null });
  assert.deepEqual(parseTimeLabel('P25_r2_30min'), { value: 30, unit: 'min' });
  assert.equal(parseTimeLabel('sample_2'), null);
  assert.equal(parseTimeLabel('Cs2NaCrF6_VTPL_300K'), null);
});
