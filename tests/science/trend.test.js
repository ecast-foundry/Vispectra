// science/trend.test.js — regression on the curve (fit.trend)
//
// References: SciPy 1.17.1 / NumPy 2.4.6 on the same data —
// stats.linregress (linear), lstsq with C = s²(XᵀX)⁻¹ and Student t
// bands (cubic), optimize.curve_fit (exponential, power; absolute_sigma
// False), lstsq on [1, ln x] and Durbin–Watson by its definition (log).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trend, runsTest, durbinWatson, equationText } from '../../src/science/fit/trend.js';
import { createSpectrum } from '../../src/science/model/spectrum.js';
import { applyPipelineDetailed } from '../../src/services/pipeline.js';

const REF = {
  "linear": {
    "a": 1.2022727272727272,
    "b": 0.8031468531468532,
    "a_se": 0.06409952578093016,
    "b_se": 0.017418821025913595,
    "r2": 0.9953182356454857
  },
  "poly3": {
    "c": [
      1.2106060606060518,
      0.8117071817071835,
      -0.008924408924410071,
      0.0013364413364413963
    ],
    "se": [
      0.18898481618731225,
      0.24169362235673517,
      0.084665399169801,
      0.008586200620111985
    ],
    "ci_half_at_3_3": 0.11611100374732017,
    "pi_half_at_3_3": 0.2905745127954225
  },
  "exp": {
    "a": 1.9707503501411145,
    "b": 0.35463634940591027,
    "a_se": 0.06722232463800228,
    "b_se": 0.006746020143367767
  },
  "power": {
    "a": 1.456726859898432,
    "b": 1.7232410167742294,
    "a_se": 0.08330243789529009,
    "b_se": 0.03527589752232228
  },
  "log": {
    "a": 2.056017290618076,
    "b": 1.8062372717573965,
    "dw": 0.6426907744532798
  }
};

const x = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0];
const noise = [0.03, -0.05, 0.02, 0.04, -0.03, -0.01, 0.05, -0.04, 0.01, 0.02, -0.02, 0.03];
const yl = x.map((v, i) => 1.2 + 0.8 * v + noise[i] * 3);
const ye = x.map((v, i) => 2.0 * Math.exp(0.35 * v) * (1 + noise[i]));
const yp = x.map((v, i) => 1.5 * v ** 1.7 * (1 + noise[i]));
const S = (y) => createSpectrum({ x, y });
const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= rel * Math.max(Math.abs(b), 1e-12), `${msg}: ${a} vs ${b}`);
const par = (r, name) => r.values.parameters.find((q) => q.parameter === name);

test('linear: slope, intercept, their SE and R² as scipy.stats.linregress', () => {
  const r = trend(S(yl), { model: 'linear' });
  close(par(r, 'a').value, REF.linear.a, 1e-10, 'a');
  close(par(r, 'b').value, REF.linear.b, 1e-10, 'b');
  close(par(r, 'a').value_se, REF.linear.a_se, 1e-9, 'SE a');
  close(par(r, 'b').value_se, REF.linear.b_se, 1e-9, 'SE b');
  close(r.values.r2, REF.linear.r2, 1e-10, 'R²');
  assert.equal(r.values.n, 12);
  assert.equal(r.values.dof, 10);
});

test('cubic: coefficients, SE, and the confidence and prediction bands at x = 3.3', () => {
  const r = trend(S(yl), { model: 'polynomial', degree: 3, draw_range: [3.3, 6] });
  REF.poly3.c.forEach((c, j) => close(par(r, `c${j}`).value, c, 1e-8, `c${j}`));
  REF.poly3.se.forEach((se, j) => close(par(r, `c${j}`).value_se, se, 1e-8, `SE c${j}`));
  const [curve, upper] = r.overlays;
  assert.equal(curve.x[0], 3.3);
  close(upper.y[0] - curve.y[0], REF.poly3.ci_half_at_3_3, 1e-8, 'CI half-width');
  const rp = trend(S(yl), { model: 'polynomial', degree: 3, draw_range: [3.3, 6], band: 'prediction' });
  close(rp.overlays[1].y[0] - rp.overlays[0].y[0], REF.poly3.pi_half_at_3_3, 1e-8, 'PI half-width');
});

test('exponential and power: fitted on y, as scipy.optimize.curve_fit', () => {
  const e = trend(S(ye), { model: 'exponential' });
  close(par(e, 'a').value, REF.exp.a, 1e-6, 'exp a');
  close(par(e, 'b').value, REF.exp.b, 1e-6, 'exp b');
  close(par(e, 'a').value_se, REF.exp.a_se, 1e-4, 'exp SE a');
  close(par(e, 'b').value_se, REF.exp.b_se, 1e-4, 'exp SE b');
  const p = trend(S(yp), { model: 'power' });
  close(par(p, 'a').value, REF.power.a, 1e-6, 'pow a');
  close(par(p, 'b').value, REF.power.b, 1e-6, 'pow b');
  close(par(p, 'a').value_se, REF.power.a_se, 1e-4, 'pow SE a');
  close(par(p, 'b').value_se, REF.power.b_se, 1e-4, 'pow SE b');
});

test('logarithmic fit and Durbin–Watson of its residuals', () => {
  const r = trend(S(yl), { model: 'logarithmic' });
  close(par(r, 'a').value, REF.log.a, 1e-10, 'a');
  close(par(r, 'b').value, REF.log.b, 1e-10, 'b');
  close(r.values.durbin_watson, REF.log.dw, 1e-9, 'DW');
});

test('a straight line through a curved set: high R², and the runs test says the shape is wrong', () => {
  const xs = Array.from({ length: 40 }, (_, i) => i / 4);
  const ys = xs.map((v) => v * v);
  const r = trend(createSpectrum({ x: xs, y: ys }), { model: 'linear' });
  assert.ok(r.values.r2 > 0.9);
  assert.ok(r.values.runs_p < 0.01);
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_TREND_RESIDUAL_PATTERN'));
  const q = trend(createSpectrum({ x: xs, y: ys.map((v, i) => v + 0.01 * Math.sin(i * 2.3)) }), { model: 'polynomial', degree: 2 });
  assert.ok(!q.diagnostics.some((d) => d.code === 'SCI_TREND_RESIDUAL_PATTERN'));
});

test('runs test and Durbin–Watson on simple sequences', () => {
  assert.equal(runsTest([1, -1, 1]), null, 'too short');
  const alt = runsTest(Array.from({ length: 20 }, (_, i) => (i % 2 ? 1 : -1)));
  assert.ok(alt.z > 0 && alt.runs === 20);
  const blocks = runsTest([...Array(10).fill(1), ...Array(10).fill(-1)]);
  assert.ok(blocks.z < 0 && blocks.runs === 2);
  assert.equal(durbinWatson([1, 1, 1, 1]), 0);
});

test('equation text', () => {
  assert.equal(equationText('linear', [0.5, -2]), 'y = −2·x + 0.5');
  assert.equal(equationText('polynomial', [1, 0, -3]), 'y = −3·x^2 + 0·x + 1');
  assert.equal(equationText('exponential', [2, 0.35]), 'y = 2·e^(0.35·x)');
  assert.equal(equationText('linear_origin', [1.2e-5]), 'y = 1.200×10^−5·x');
});

test('range, x ≤ 0 for log models, too few points, extrapolation note', () => {
  const r = trend(S(yl), { model: 'linear', range: [2, 4] });
  assert.equal(r.values.n, 5);
  assert.deepEqual(r.values.range, [2, 4]);
  const neg = trend(createSpectrum({ x: [-1, 0, 1, 2, 3, 4], y: [0, 0, 1, 2, 3, 4] }), { model: 'logarithmic' });
  assert.ok(neg.diagnostics.some((d) => d.code === 'SCI_TREND_NONPOSITIVE_X' && d.params.points === 2));
  assert.throws(() => trend(S(yl), { model: 'polynomial', degree: 6, range: [0, 3] }), /SCI_TOO_FEW_POINTS/);
  const ex = trend(S(yl), { model: 'linear', draw_range: [0, 10] });
  assert.ok(ex.diagnostics.some((d) => d.code === 'SCI_TREND_EXTRAPOLATED'));
  assert.equal(ex.overlays[0].x.at(-1), 10);
});

test('through the pipeline: the curve keeps its own fine grid for the plot', () => {
  const r = applyPipelineDetailed([x, yl], 0, [1], [{ type: 'fit.trend' }]);
  const curve = r.figureOverlays.find((o) => o.name === 'trend');
  assert.ok(curve.curve && curve.curve.x.length === 256);
  assert.equal(r.figureOverlays.filter((o) => o.name === 'trend_band').length, 2);
  assert.equal(r.results[0].result.values.model, 'linear');
});
