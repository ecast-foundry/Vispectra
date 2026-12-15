// science/series.test.js — phase S3: series and photocatalytic kinetics
// SciPy/NumPy parity (curve_fit, svd) lives in golden.test.js (kinetics).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries, runSeriesPipeline, createSpectrum, runPipeline } from '../../src/science/index.js';
import { trackMaximum } from '../../src/science/series/track.js';
import { isosbestic } from '../../src/science/series/isosbestic.js';
import { seriesSvd } from '../../src/science/series/svd.js';
import { kineticsFit, conversion, langmuirHinshelwood } from '../../src/science/series/kinetics.js';
import { symmetricEigen } from '../../src/science/core/linalg/eig.js';

function rng(seed = 7) {
  let s = seed >>> 0;
  const u = () => ((s = (1664525 * s + 1013904223) >>> 0) + 0.5) / 4294967296;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}
const G = (x, c, w) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
const grid = (a, b, step) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step);
const X = grid(400, 750, 1);

/** Methylene-blue-like band whose height follows c(t). */
function dyeSeries(times, conc, { noise = 0.002, seed = 3, timeUnit = 'min' } = {}) {
  const n = rng(seed);
  const Y = times.map((_, i) => X.map((x) => conc[i] * (G(x, 664, 60) + 0.45 * G(x, 612, 50)) + noise * n()));
  return createSeries({ x: X, Y, rows: times.map((t) => ({ time: t, label: `t=${t}` })), xUnit: 'nm', yQuantity: 'absorbance', timeUnit });
}

test('core: Jacobi eigenvalues of a symmetric matrix', () => {
  const A = [4, 1, 2, 1, 3, 0, 2, 0, 5];
  const { values, vectors } = symmetricEigen(A, 3);
  // A·v = λ·v for every column
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      let av = 0;
      for (let k = 0; k < 3; k++) av += A[i * 3 + k] * vectors[k * 3 + j];
      assert.ok(Math.abs(av - values[j] * vectors[i * 3 + j]) < 1e-12);
    }
  }
  assert.ok(values[0] >= values[1] && values[1] >= values[2]);
  assert.ok(Math.abs(values[0] + values[1] + values[2] - 12) < 1e-12); // trace
});

test('series.track_maximum: follows a band that shifts (Rhodamine B de-ethylation)', () => {
  const times = [0, 10, 20, 30, 40, 50, 60];
  const centers = times.map((t) => 554 - (56 * t) / 60);
  const n = rng(5);
  const Y = centers.map((c) => X.map((x) => G(x, c, 60) + 0.002 * n()));
  const s = createSeries({ x: X, Y, rows: times.map((t) => ({ time: t })), xUnit: 'nm', yQuantity: 'absorbance', timeUnit: 'min' });
  const r = trackMaximum(s, { range: [430, 650] });
  r.values.maxima.forEach((row, i) => {
    assert.ok(Math.abs(row.x - centers[i]) < Math.max(4 * row.x_se, 0.5), `${row.x} vs ${centers[i]} ± ${row.x_se}`);
  });
  assert.ok(Math.abs(r.values.shift.value + 56) < 1);
  assert.equal(r.plot.x[3], 30);
});

test('series.isosbestic: finds the crossing of A → B and flags when it is lost', () => {
  const eA = X.map((x) => G(x, 520, 70)), eB = X.map((x) => 0.8 * G(x, 640, 70));
  const times = [0, 5, 10, 20, 30, 45, 60];
  const n = rng(9);
  const make = (extra) => times.map((t, i) => {
    const f = 1 - Math.exp(-0.04 * t);
    return X.map((x, j) => (1 - f) * eA[j] + f * eB[j] + (extra ? extra(i, x) : 0) + 0.001 * n());
  });
  // Exact crossing of εA and εB between the bands
  let iso = null;
  for (let j = 0; j < X.length - 1; j++) {
    const d0 = eA[j] - eB[j], d1 = eA[j + 1] - eB[j + 1];
    if (X[j] > 540 && X[j] < 640 && Math.sign(d0) !== Math.sign(d1)) iso = X[j] + d0 / (d0 - d1);
  }
  const rows = times.map((t) => ({ time: t }));
  const clean = isosbestic(createSeries({ x: X, Y: make(), rows, xUnit: 'nm', yQuantity: 'absorbance' }));
  assert.equal(clean.values.count, 1);
  const p = clean.values.points[0];
  assert.ok(Math.abs(p.x.value - iso) < 1.5, `${p.x.value} vs ${iso}`);
  assert.equal(p.lost_from, null);
  // From t = 30 an intermediate absorbing at the crossing appears.
  const withIntermediate = make((i, x) => (times[i] >= 30 ? 0.05 * G(x, iso, 40) : 0));
  const lost = isosbestic(createSeries({ x: X, Y: withIntermediate, rows, xUnit: 'nm', yQuantity: 'absorbance' }));
  assert.equal(lost.values.points[0].lost_from, 30);
  assert.ok(lost.diagnostics.some((d) => d.code === 'SCI_ISOSBESTIC_LOST'));
});

test('series.svd: rank counts the species that change', () => {
  const eA = X.map((x) => G(x, 520, 60)), eB = X.map((x) => G(x, 640, 50)), eC = X.map((x) => G(x, 450, 30));
  const times = grid(0, 90, 10);
  const n = rng(4);
  const build = (fn) => createSeries({ x: X, Y: times.map((t) => X.map((_, j) => fn(t, j) + 0.002 * n())), xUnit: 'nm', yQuantity: 'absorbance' });
  const k1 = 0.05, k2 = 0.02;
  const one = seriesSvd(build((t, j) => Math.exp(-k1 * t) * eA[j]));
  const two = seriesSvd(build((t, j) => Math.exp(-k1 * t) * eA[j] + (1 - Math.exp(-k1 * t)) * eB[j]));
  const three = seriesSvd(build((t, j) => {
    const a = Math.exp(-k1 * t), b = (k1 / (k2 - k1)) * (Math.exp(-k1 * t) - Math.exp(-k2 * t));
    return a * eA[j] + b * eB[j] + (1 - a - b) * eC[j];
  }));
  assert.deepEqual([one.values.rank, two.values.rank, three.values.rank], [1, 2, 3]);
  assert.equal(two.values.singular_values.length, times.length);
});

test('kinetics: first-order decay with a dark phase — k ± SE, C₀ at light-on, adsorption', () => {
  const times = [-30, -20, -10, 0, 10, 20, 30, 45, 60, 90, 120];
  const k = 0.018;
  const conc = times.map((t) => (t < 0 ? 0.8 + 0.2 * Math.exp((-(t + 30)) / 4) : 0.8 * Math.exp(-k * t)));
  const s = dyeSeries(times, conc, { noise: 0.002 });
  const r = kineticsFit(s, { signal: 'max', range: [600, 720], light_on: 0 }, 'first_order', 'kinetics.pseudo_first_order');
  const v = r.values;
  assert.ok(Math.abs(v.k_app.value - k) < 4 * v.k_app.stderr + 2e-4, `k ${v.k_app.value} ± ${v.k_app.stderr}`);
  assert.equal(v.k_app.unit, 'min⁻¹');
  assert.ok(Math.abs(v.half_life.value - Math.LN2 / v.k_app.value) < 1e-9);
  assert.equal(v.best_model, 'first_order');
  assert.equal(v.points, 8);
  assert.ok(Math.abs(v.k_app_linear.value - k) < 1e-3);
  const c = conversion(s, { signal: 'max', range: [600, 720], light_on: 0 });
  assert.ok(Math.abs(c.values.adsorption_pct - 20) < 2, `${c.values.adsorption_pct}`);
  assert.equal(c.values.adsorption_equilibrated, true);
  assert.ok(Math.abs(c.values.degradation_pct - 100 * (1 - Math.exp(-k * 120))) < 2);
});

test('kinetics: second-order data are flagged when fitted as first order', () => {
  const times = grid(0, 150, 10);
  const conc = times.map((t) => 1 / (1 / 1.0 + 0.05 * t));
  const s = dyeSeries(times, conc, { noise: 0.001 });
  const r = kineticsFit(s, { signal: 'at_x', at: 664 }, 'first_order', 'kinetics.pseudo_first_order');
  assert.equal(r.values.best_model, 'second_order');
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_OTHER_MODEL_FITS_BETTER'));
  const r2 = kineticsFit(s, { signal: 'at_x', at: 664 }, 'second_order', 'kinetics.pseudo_second_order');
  const peak = 1 + 0.45 * G(664, 612, 50); // band height per unit C at 664 nm
  assert.ok(Math.abs(r2.values.k_app.value - 0.05 / peak) < 4 * r2.values.k_app.stderr + 1e-4, `${r2.values.k_app.value}`);
});

test('kinetics: missing times and calibration', () => {
  const s = dyeSeries([0, 10, 20], [1, 0.8, 0.6]);
  const noTime = createSeries({ ...s, rows: [{ time: 0 }, {}, { time: 20 }] });
  assert.throws(() => conversion(noTime, { signal: 'max' }), /SCI_TIME_REQUIRED/);
  const cal = conversion(s, { signal: 'at_x', at: 664, calibration_slope: 2, calibration_intercept: 0.01 });
  assert.ok(Math.abs(cal.values.rows[0].c - (s.Y[0][264] - 0.01) / 2) < 1e-12);
});

test('kinetics.langmuir_hinshelwood: recovers k_r and K', () => {
  const kr = 0.8, K = 0.15;
  const C = [2, 5, 10, 20, 40, 60];
  const n = rng(2);
  const R = C.map((c) => (kr * K * c) / (1 + K * c) * (1 + 0.01 * n()));
  const r = langmuirHinshelwood({ c0: C, r0: R });
  assert.ok(Math.abs(r.values.k_r.value - kr) < 4 * r.values.k_r.stderr + 0.01);
  assert.ok(Math.abs(r.values.K.value - K) < 4 * r.values.K.stderr + 0.01);
  assert.ok(r.values.r2 > 0.99);
});

test('runSeriesPipeline: transforms per spectrum, then series steps; difference spectra', () => {
  const times = [0, 10, 20, 30, 40, 50];
  const s = dyeSeries(times, times.map((t) => Math.exp(-0.03 * t)));
  const r = runSeriesPipeline(s, [
    { type: 'smooth.savgol', window: 9, order: 3 },
    { type: 'peaks.find' },
    { type: 'kinetics.pseudo_first_order', signal: 'max', range: [600, 720] },
    { type: 'series.subtract' },
  ]);
  assert.ok(r.ok, JSON.stringify(r.diagnostics.filter((d) => d.severity === 'error')));
  assert.equal(r.results.filter((q) => q.op === 'peaks.find').length, times.length);
  const kin = r.results.find((q) => q.op === 'kinetics.pseudo_first_order').result;
  assert.ok(Math.abs(kin.values.k_app.value - 0.03) < 0.002);
  assert.ok(r.series.Y[0].every((v) => v === 0)); // first minus itself
  // SVD on raw data: rank 1. After smoothing the noise is correlated: warned.
  assert.equal(runSeriesPipeline(s, [{ type: 'series.svd' }]).results[0].result.values.rank, 1);
  const smoothed = runSeriesPipeline(s, [{ type: 'smooth.savgol', window: 9, order: 3 }, { type: 'series.svd' }]).results[0].result;
  assert.ok(smoothed.diagnostics.some((d) => d.code === 'SCI_NOISE_CORRELATED'));
  // A series step outside a series is refused with a clear code.
  const single = runPipeline(createSpectrum({ x: X, y: s.Y[0], xUnit: 'nm' }), [{ type: 'series.svd' }]);
  assert.equal(single.diagnostics.at(-1).code, 'SCI_SERIES_STEP_NEEDS_SERIES');
});

test('series.stack: each spectrum raised by k · gap · the largest range; first on top by default', async () => {
  const { seriesStack } = await import('../../src/science/series/arithmetic.js');
  const s = { x: Float64Array.from([0, 1, 2]), Y: [Float64Array.from([0, 2, 0]), Float64Array.from([0, 4, 1]), Float64Array.from([1, 1, 1])] };
  const top = seriesStack(s).series.Y.map((y) => Array.from(y));
  assert.deepEqual(top, [[8, 10, 8], [4, 8, 5], [1, 1, 1]]);
  const bottom = seriesStack(s, { gap: 0.5, order: 'first_bottom' }).series.Y.map((y) => Array.from(y));
  assert.deepEqual(bottom, [[0, 2, 0], [2, 6, 3], [5, 5, 5]]);
});

test('optical.tauc_plot: x in eV, y = (F·E)^(1/n); optical.tauc before it still measures Eg', async () => {
  const { applyPipelineDetailed } = await import('../../src/services/pipeline.js');
  const nm = Array.from({ length: 300 }, (_, i) => 300 + i);
  const F = nm.map((l) => { const E = 1239.84 / l; return E > 3 ? (E - 3) ** 2 / E : 0; });
  const full = applyPipelineDetailed([nm, F], 0, [1], [{ type: 'optical.tauc', transition: 'indirect' }, { type: 'optical.tauc_plot', transition: 'indirect' }], { xUnit: 'nm', yQuantity: 'kubelka_munk' });
  assert.equal(full.units.xUnit, 'eV');
  assert.equal(full.units.yQuantity, 'tauc');
  assert.ok(Math.abs(full.columns[0][0] - 1239.84 / 300) < 1e-3);
  assert.ok(Math.abs(full.columns[1][0] - (1239.84 / 300 - 3)) < 1e-6, 'sqrt(F·E) = E − Eg');
  assert.ok(Math.abs(full.results[0].result.values.band_gap.value - 3) < 0.01);
});

test('kinetics: k carries the units of its order (per time; signal per time; per signal per time)', () => {
  const times = [0, 10, 20, 30, 45, 60];
  const s = dyeSeries(times, times.map((t) => 0.8 * Math.exp(-0.02 * t)));
  const P = { signal: 'at_x', at: 664 };
  assert.equal(kineticsFit(s, P, 'first_order', 'kinetics.pseudo_first_order').values.k_app.unit, 'min⁻¹');
  assert.equal(kineticsFit(s, P, 'zero_order', 'kinetics.zero_order').values.k_app.unit, 'absorbance·min⁻¹');
  const second = kineticsFit(s, P, 'second_order', 'kinetics.pseudo_second_order').values;
  assert.equal(second.k_app.unit, '(absorbance)⁻¹·min⁻¹');
  assert.equal(second.k_app_linear.unit, '(absorbance)⁻¹·min⁻¹');
  // With a calibration, the concentration's unit.
  const cal = createSeries({ ...s, concUnit: 'mg/L' });
  const z = kineticsFit(cal, { ...P, calibration_slope: 0.2, calibration_intercept: 0 }, 'zero_order', 'kinetics.zero_order').values;
  assert.equal(z.k_app.unit, 'mg/L·min⁻¹');
});

test('track_maximum: a series by temperature is tracked against it (time first, then temperature, then index)', () => {
  const x = Array.from({ length: 101 }, (_, i) => 700 + i);
  const band = (c) => x.map((v) => Math.exp(-(((v - c) / 12) ** 2)));
  const Y = [band(760), band(770), band(780)];
  const temps = createSeries({ x, Y, rows: [{ temp: 4 }, { temp: 150 }, { temp: 300 }], xUnit: 'nm', yQuantity: 'intensity', tempUnit: 'K' });
  const r = runSeriesPipeline(temps, [{ type: 'series.track_maximum' }]).results[0].result;
  assert.deepEqual(r.plot.x, [4, 150, 300]);
  assert.equal(r.plot.xUnit, 'K');
  assert.deepEqual(r.values.maxima.map((m) => m.temp), [4, 150, 300]);
  // Times win over temperatures; with neither, the index.
  const both = createSeries({ x, Y, rows: [{ time: 0, temp: 4 }, { time: 5, temp: 150 }, { time: 10, temp: 300 }], xUnit: 'nm', timeUnit: 'min' });
  const rb = runSeriesPipeline(both, [{ type: 'series.track_maximum' }]).results[0].result;
  assert.deepEqual(rb.plot.x, [0, 5, 10]);
  assert.equal(rb.values.maxima[0].temp, undefined);
  const none = runSeriesPipeline(createSeries({ x, Y, xUnit: 'nm' }), [{ type: 'series.track_maximum' }]).results[0].result;
  assert.equal(none.plot.xUnit, 'index');
});
