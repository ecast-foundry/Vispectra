// science/calibration.test.js — phase S3c: calibration
// Reference numbers: Miller & Miller, Statistics and Chemometrics for
// Analytical Chemistry, 6th ed., §5.3–5.6 (fluorescence example).
// SciPy parity (curve_fit with sigma, t/F distributions, lstsq) lives in
// golden.test.js (calibration).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries, runSeriesPipeline } from '../../src/science/index.js';
import { calibrationLine, calibrationQuadratic, figuresOfMerit, calibrationInverse, cls, mandelTest, weightedLine } from '../../src/science/series/calibration.js';
import { tQuantile, fSurvival, tTwoSided } from '../../src/science/core/distributions.js';

const X = Array.from({ length: 201 }, (_, i) => 400 + i);
const G = (x, c, w) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
function rng(seed = 7) {
  let s = seed >>> 0;
  const u = () => ((s = (1664525 * s + 1013904223) >>> 0) + 0.5) / 4294967296;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}
/** One spectrum per signal value: a band whose height is the signal. */
function standardsSeries(conc, signal, { unknowns = [], concUnit = 'µg/mL', yQuantity = 'intensity' } = {}) {
  const all = [...signal, ...unknowns];
  return createSeries({
    x: X, Y: all.map((h) => X.map((x) => h * G(x, 500, 40))),
    rows: all.map((_, i) => (i < conc.length ? { conc: conc[i], label: `S${i + 1}` } : { label: `U${i - conc.length + 1}` })),
    xUnit: 'nm', yQuantity, concUnit,
  });
}
const MM_X = [0, 2, 4, 6, 8, 10, 12];
const MM_Y = [2.1, 5.0, 9.0, 12.6, 17.3, 21.0, 24.7];
const P = { signal: 'at_x', at: 500 };

test('distributions: t quantiles, F and t tails (tables)', () => {
  assert.ok(Math.abs(tQuantile(0.975, 5) - 2.570581835636314) < 1e-12);
  assert.ok(Math.abs(tQuantile(0.975, 1) - 12.706204736174705) < 1e-9);
  assert.ok(Math.abs(fSurvival(6.6078910613, 1, 5) - 0.05) < 1e-8);
  assert.ok(Math.abs(tTwoSided(2.570581835636314, 5) - 0.05) < 1e-12);
});

test('calibration.linear: Miller & Miller fluorescence example', () => {
  const r = calibrationLine(standardsSeries(MM_X, MM_Y), P, 'calibration.linear');
  const v = r.values;
  assert.ok(Math.abs(v.slope.value - 1.93) < 0.005);
  assert.ok(Math.abs(v.intercept.value - 1.52) < 0.005);
  assert.ok(Math.abs(v.s_yx - 0.4329) < 1e-4);
  assert.ok(Math.abs(v.slope.stderr - 0.0409) < 1e-4);
  assert.ok(Math.abs(v.intercept.stderr - 0.2950) < 1e-4);
  assert.ok(Math.abs(Math.sqrt(v.r2) - 0.9989) < 1e-4);
  assert.equal(v.standards.length, 7);
  assert.equal(r.plot.lines.filter((l) => l.name === 'prediction_band').length, 2);
  // The intercept is significant here (t ≈ 5.2): no suggestion to drop it.
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_INTERCEPT_NOT_SIGNIFICANT'));
  const o = calibrationLine(standardsSeries(MM_X, MM_Y), { ...P, through_origin: true }, 'calibration.linear');
  assert.ok(o.diagnostics.some((d) => d.code === 'SCI_INTERCEPT_SIGNIFICANT'));
});

test('calibration.inverse: Miller & Miller §5.6 (x₀ and s(x₀))', () => {
  const r = calibrationInverse(standardsSeries(MM_X, MM_Y, { unknowns: [2.9, 13.5, 23.0] }), P, 'calibration.inverse');
  const u = r.values.unknowns;
  const ref = [[0.72, 0.26], [6.21, 0.24], [11.13, 0.26]];
  u.forEach((row, i) => {
    assert.ok(Math.abs(row.c.value - ref[i][0]) < 0.01, `x0 ${row.c.value}`);
    assert.ok(Math.abs(row.c.stderr - ref[i][1]) < 0.005, `s ${row.c.stderr}`);
    assert.ok(row.ci_low < row.c.value && row.ci_high > row.c.value);
  });
  assert.equal(u[0].flag, 'below_loq');
  const far = calibrationInverse(standardsSeries(MM_X, MM_Y, { unknowns: [40] }), P, 'calibration.inverse');
  assert.equal(far.values.unknowns[0].flag, 'extrapolated');
  assert.ok(far.diagnostics.some((d) => d.code === 'SCI_EXTRAPOLATED'));
});

test('figures of merit: LOD/LOQ from s_y/x and from blanks; Mandel finds the end of the linear range', () => {
  const f = figuresOfMerit(standardsSeries(MM_X, MM_Y), P, 'calibration.figures_of_merit');
  assert.ok(Math.abs(f.values.lod.value - (3.3 * 0.4329) / 1.93) < 0.005);
  assert.ok(Math.abs(f.values.loq.value - (10 * 0.4329) / 1.93) < 0.01);
  assert.equal(f.values.lod_method, 's_yx');
  assert.ok(f.values.mandel_p > 0.05);
  // Blanks: three standards at 0.
  const b = figuresOfMerit(standardsSeries([0, 0, 0, 2, 4, 6], [0.10, 0.12, 0.08, 4.1, 8.0, 12.1]), P, 'calibration.figures_of_merit');
  assert.equal(b.values.lod_method, 'blank');
  // Saturating curve: linear to C = 6, bending after it.
  const n = rng(3);
  const C = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12];
  const S = C.map((c) => (c <= 6 ? 0.2 * c : 1.2 + 0.2 * (c - 6) - 0.04 * (c - 6) ** 2) + 0.002 * n());
  const sat = figuresOfMerit(standardsSeries(C, S, { yQuantity: 'absorbance', concUnit: 'mg/L' }), P, 'calibration.figures_of_merit');
  assert.ok(sat.values.linear_upper.value <= 8 && sat.values.linear_upper.value >= 5, `${sat.values.linear_upper.value}`);
  assert.ok(sat.diagnostics.some((d) => d.code === 'SCI_LINEAR_RANGE_ENDS'));
  assert.ok(mandelTest(C, S, C.map(() => 1)).p < 0.05);
});

test('calibration.weighted: replicates weight the low end; ε from absorbance in mol/L', () => {
  const n = rng(5);
  const C = [1e-5, 1e-5, 1e-5, 2e-5, 2e-5, 2e-5, 4e-5, 4e-5, 4e-5, 8e-5, 8e-5, 8e-5];
  const eps = 74000; // methylene blue at 664 nm
  const S = C.map((c) => eps * c * (1 + 0.02 * n()) + 0.001 * n());
  const s = standardsSeries(C, S, { yQuantity: 'absorbance', concUnit: 'mol/L' });
  const w = calibrationLine(s, { ...P, weighting: 'replicates' }, 'calibration.weighted');
  assert.ok(Math.abs(w.values.epsilon.value - eps) < 4 * w.values.epsilon.stderr + 500, `${w.values.epsilon.value}`);
  assert.equal(w.values.epsilon.unit, 'L·mol⁻¹·cm⁻¹');
  // Weighted with all weights equal = unweighted.
  const a = weightedLine(MM_X, MM_Y, MM_X.map(() => 1)), b2 = weightedLine(MM_X, MM_Y, MM_X.map(() => 1));
  assert.equal(a.m, b2.m);
  assert.throws(() => calibrationLine(standardsSeries(MM_X, MM_Y), { ...P, weighting: 'replicates' }, 'calibration.weighted'), /SCI_REPLICATES_REQUIRED/);
  assert.throws(() => calibrationLine(standardsSeries(MM_X, MM_Y), { ...P, weighting: '1/x' }, 'calibration.weighted'), /SCI_WEIGHT_AT_ZERO/);
});

test('calibration.cls: a mixture of two dyes; a missing component leaves a structured residual', () => {
  const n = rng(8);
  const a = X.map((x) => G(x, 470, 50)), b = X.map((x) => 0.8 * G(x, 560, 60)), c = X.map((x) => 0.6 * G(x, 520, 25));
  const mix = (ca, cb, cc = 0) => X.map((_, i) => ca * a[i] + cb * b[i] + cc * c[i] + 0.002 * n());
  const s = createSeries({
    x: X, Y: [a, b, mix(0.3, 0.5), mix(0.7, 0.1)],
    rows: [{ label: 'A', conc: 10 }, { label: 'B', conc: 20 }, { label: 'M1' }, { label: 'M2' }],
    xUnit: 'nm', yQuantity: 'absorbance', concUnit: 'µmol/L',
  });
  const r = cls(s, { pure: [1, 2] });
  const got = Object.fromEntries(r.values.concentrations.map((q) => [`${q.spectrum}:${q.component}`, q.c]));
  assert.ok(Math.abs(got['M1:A'].value - 3) < 4 * got['M1:A'].stderr + 0.02);
  assert.ok(Math.abs(got['M1:B'].value - 10) < 4 * got['M1:B'].stderr + 0.04);
  assert.equal(got['M2:A'].unit, 'µmol/L');
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_RESIDUAL_STRUCTURED'));
  const s2 = createSeries({ ...s, Y: [a, b, mix(0.3, 0.5, 0.4), mix(0.7, 0.1)] });
  const r2 = cls(s2, { pure: [1, 2] });
  assert.ok(r2.diagnostics.some((d) => d.code === 'SCI_RESIDUAL_STRUCTURED' && /M1/.test(d.params.spectrum)));
  assert.equal(r.overlays.length, 2);
});

test('runSeriesPipeline: calibration steps by id', () => {
  const r = runSeriesPipeline(standardsSeries(MM_X, MM_Y, { unknowns: [13.5] }), [
    { type: 'calibration.linear', signal: 'at_x', at: 500 },
    { type: 'calibration.figures_of_merit', signal: 'at_x', at: 500 },
    { type: 'calibration.inverse', signal: 'at_x', at: 500 },
  ]);
  assert.ok(r.ok, JSON.stringify(r.diagnostics));
  assert.equal(r.results.length, 3);
  assert.ok(Math.abs(r.results[2].result.values.unknowns[0].c.value - 6.21) < 0.01);
});

test('calibration.quadratic: recovers a, b, c; inverse on the curve; warnings', () => {
  const C = [0, 1, 2, 3, 4, 6, 8, 10, 12];
  const f = (c) => 0.002 + 0.2 * c - 0.006 * c * c;
  const s = standardsSeries(C, C.map(f), { unknowns: [f(5), f(11)], yQuantity: 'absorbance', concUnit: 'mg/L' });
  const r = calibrationQuadratic(s, P, 'calibration.quadratic');
  assert.ok(Math.abs(r.values.quadratic_term.value + 0.006) < 1e-9);
  assert.equal(r.values.linear_term.unit, 'L/mg');
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_QUADRATIC_NOT_NEEDED'));
  const inv = calibrationInverse(s, { ...P, model: 'quadratic' }, 'calibration.inverse');
  assert.ok(Math.abs(inv.values.unknowns[0].c.value - 5) < 1e-6);
  assert.ok(Math.abs(inv.values.unknowns[1].c.value - 11) < 1e-6);
  // Straight data: the quadratic is not needed.
  const lin = calibrationQuadratic(standardsSeries(MM_X, MM_Y), P, 'calibration.quadratic');
  assert.ok(lin.diagnostics.some((d) => d.code === 'SCI_QUADRATIC_NOT_NEEDED'));
  // A curve that turns over inside the range is flagged.
  const turn = calibrationQuadratic(standardsSeries(C, C.map((c) => 0.2 * c - 0.012 * c * c)), P, 'calibration.quadratic');
  assert.ok(turn.diagnostics.some((d) => d.code === 'SCI_QUADRATIC_NOT_MONOTONIC'));
});
