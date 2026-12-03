// science/signal.test.js — behaviour of S1 transforms beyond golden parity
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSpectrum, runPipeline } from '../../src/science/index.js';
import { noiseSigma } from '../../src/science/signal/noise.js';

const gauss = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) ** 2);
const grid = (a, b, h = 1) => Array.from({ length: Math.round((b - a) / h) + 1 }, (_, i) => a + i * h);
const synthetic = JSON.parse(readFileSync(new URL('../fixtures/golden/synthetic.json', import.meta.url), 'utf8'));
const cary = JSON.parse(readFileSync(new URL('../fixtures/golden/cary60_t0.json', import.meta.url), 'utf8'));

function run(spec, steps) {
  const r = runPipeline(createSpectrum(spec), steps);
  return r;
}

test('noise: σ estimate recovers the synthetic noise level within 15 %', () => {
  const sigma = noiseSigma(Float64Array.from(synthetic.y));
  assert.ok(Math.abs(sigma - synthetic.noise_sigma) / synthetic.noise_sigma < 0.15, `σ̂ = ${sigma}`);
});

test('smooth.savgol: refuses missing data, and uneven grids when grid = strict (ADR-0108)', () => {
  const x = grid(0, 20), y = x.map(Math.sin);
  y[5] = null;
  let r = run({ x, y }, [{ type: 'smooth.savgol', window: 5, order: 2 }]);
  assert.equal(r.ok, false);
  assert.equal(r.diagnostics[0].code, 'SCI_MISSING_DATA');
  r = run({ x: cary.x, y: cary.y }, [{ type: 'smooth.savgol', window: 11, order: 3, grid: 'strict' }]);
  assert.equal(r.diagnostics[0].code, 'SCI_NONUNIFORM_GRID');
});

test('smooth.savgol on the uneven Cary 60 grid: resampled internally, said so, original x kept', () => {
  const r = run({ x: cary.x, y: cary.y, xUnit: 'nm' }, [{ type: 'smooth.savgol', window: 11, order: 3 }]);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.deepEqual([...r.spectrum.x], [...cary.x].sort((a, b) => a - b));
  const info = r.diagnostics.find((d) => d.code === 'SCI_GRID_RESAMPLED');
  assert.ok(info && info.severity === 'info');
  assert.ok(info.params.maxRelativeDeviation > 0.01);
});

test('smooth.savgol auto grid: same result as on an even grid when x is even, close to it when x jitters', () => {
  const even = grid(0, 200).map((v) => v * 0.1);
  const f = (v) => Math.sin(v) + 0.3 * Math.cos(3 * v);
  const a = run({ x: even, y: even.map(f) }, [{ type: 'smooth.savgol', window: 9, order: 3 }]);
  assert.equal(a.diagnostics.length, 0);
  const jit = even.map((v, i) => (i % 2 ? v + 0.003 : v - 0.003)); // ±3 % of the step
  const b = run({ x: jit, y: jit.map(f) }, [{ type: 'smooth.savgol', window: 9, order: 3 }]);
  assert.equal(b.ok, true);
  let worst = 0;
  for (let i = 0; i < jit.length; i++) worst = Math.max(worst, Math.abs(b.spectrum.y[i] - f(jit[i])));
  assert.ok(worst < 0.02, `max |smoothed − true| = ${worst}`);
});

test('derivative.savgol on an uneven grid: resampled internally, derivative in x units', () => {
  const x = grid(0, 200).map((v, i) => v * 0.05 + (i % 3 === 0 ? 0.001 : -0.001));
  const r = run({ x, y: x.map((v) => v * v) }, [{ type: 'derivative.savgol', window: 7, order: 3, deriv: 1 }]);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_GRID_RESAMPLED'));
  for (let i = 10; i < x.length - 10; i++) assert.ok(Math.abs(r.spectrum.y[i] - 2 * x[i]) < 0.02, `i=${i}`);
});

test('interpolate.uniform makes the Cary 60 export usable by Savitzky–Golay', () => {
  const r = run({ x: cary.x, y: cary.y, xUnit: 'nm' }, [
    { type: 'interpolate.uniform', step: 1 },
    { type: 'smooth.savgol', window: 11, order: 3 },
  ]);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.equal(r.spectrum.x[1] - r.spectrum.x[0], 1);
});

test('interpolate.uniform leaves wide gaps missing', () => {
  const x = [0, 1, 2, 10, 11, 12], y = [0, 1, 2, 10, 11, 12];
  const r = run({ x, y }, [{ type: 'interpolate.uniform', step: 1, max_gap: 3 }]);
  assert.ok(Number.isNaN(r.spectrum.y[5]));
  assert.equal(r.spectrum.y[11], 11);
});

test('smooth.whittaker: bridges a gap smoothly', () => {
  const x = grid(0, 50), y = x.map((v) => 0.02 * v);
  for (let i = 20; i < 25; i++) y[i] = null;
  const r = run({ x, y }, [{ type: 'smooth.whittaker', lambda: 10 }]);
  for (let i = 20; i < 25; i++) assert.ok(Math.abs(r.spectrum.y[i] - 0.02 * i) < 1e-6);
});

test('smooth.median: removes a one-point spike, keeps the rest', () => {
  const x = grid(0, 20), y = x.map(() => 1);
  y[10] = 50;
  const r = run({ x, y }, [{ type: 'smooth.median', window: 3 }]);
  assert.ok([...r.spectrum.y].every((v) => v === 1));
});

test('smooth.gaussian: matches the legacy processor on the same input', async () => {
  const { smoothGaussian } = await import('../../src/processor.js');
  const x = grid(0, 30), y = x.map((v, i) => (i === 7 ? null : Math.sin(v / 3)));
  const legacy = smoothGaussian(y, 7);
  const r = run({ x, y }, [{ type: 'smooth.gaussian', window: 7 }]);
  r.spectrum.y.forEach((v, i) => {
    if (legacy[i] === null) assert.ok(Number.isNaN(v));
    else assert.ok(Math.abs(v - legacy[i]) < 1e-14);
  });
});

test('derivative.savgol: first derivative of a line and of a Gaussian maximum', () => {
  const x = grid(0, 100, 0.5);
  let r = run({ x, y: x.map((v) => 3 * v + 1) }, [{ type: 'derivative.savgol', deriv: 1, window: 7, order: 2 }]);
  assert.ok([...r.spectrum.y].every((v) => Math.abs(v - 3) < 1e-9));
  assert.equal(r.spectrum.yQuantity, 'derivative');
  r = run({ x, y: x.map((v) => gauss(v, 50, 8)) }, [{ type: 'derivative.savgol', deriv: 1, window: 9, order: 3 }]);
  assert.ok(Math.abs(r.spectrum.y[100]) < 1e-6); // zero crossing at the maximum (x = 50)
});

test('baseline.arpls recovers a known baseline under broad bands', () => {
  const x = Float64Array.from(synthetic.x), y = Float64Array.from(synthetic.y);
  const truth = synthetic.true_baseline;
  const range = Math.max(...y) - Math.min(...y);
  const b = run({ x, y }, [{ type: 'baseline.arpls', lambda: 1e7 }]).overlays[0].spectrum.y;
  for (const at of [210, 380, 690, 790]) {
    const i = at - 200;
    assert.ok(Math.abs(b[i] - truth[i]) / range < 0.03, `@${at}: ${b[i]} vs ${truth[i]}`);
  }
});

test('baseline.polynomial recovers a quadratic baseline under narrow bands', () => {
  const x = grid(200, 800), truth = x.map((v) => 0.1 + 2e-4 * (v - 200) + 4e-7 * (v - 500) ** 2);
  const y = x.map((v, i) => truth[i] + 0.5 * gauss(v, 350, 6) + 0.8 * gauss(v, 520, 8) + 0.3 * gauss(v, 680, 5));
  // ModPoly is known to sag near the ends; IModPoly (Zhao 2007) fixes it.
  for (const [method, limit] of [['imodpoly', 1e-3], ['modpoly', 0.04]]) {
    const b = run({ x, y }, [{ type: 'baseline.polynomial', method, order: 2 }]).overlays[0].spectrum.y;
    const worst = Math.max(...b.map((v, i) => Math.abs(v - truth[i])));
    assert.ok(worst < limit, `${method}: worst error ${worst}`);
  }
});

test('baseline.rubberband: subtracts the convex lower envelope', () => {
  const x = grid(0, 100), y = x.map((v) => 0.001 * (v - 50) ** 2 + gauss(v, 50, 5));
  const r = run({ x, y }, [{ type: 'baseline.rubberband' }]);
  assert.ok(Math.min(...r.spectrum.y) >= -1e-12);
  assert.equal(r.overlays[0].name, 'baseline');
});

test('baseline.spline: two anchors give a straight line through them', () => {
  const x = grid(0, 10), y = x.map((v) => 1 + 0.5 * v + (v === 5 ? 2 : 0));
  const r = run({ x, y }, [{ type: 'baseline.spline', anchors: [0, 10] }]);
  assert.ok(Math.abs(r.spectrum.y[5] - 2) < 1e-12);
  assert.ok(Math.abs(r.spectrum.y[2]) < 1e-12);
});

test('baseline.offset: by point and by range; exactly one required', () => {
  const x = grid(0, 10), y = x.map(() => 0.3);
  assert.ok(Math.abs(run({ x, y }, [{ type: 'baseline.offset', at: 4.5 }]).spectrum.y[0]) < 1e-15);
  assert.ok(Math.abs(run({ x, y }, [{ type: 'baseline.offset', range: [8, 10] }]).spectrum.y[0]) < 1e-15);
  assert.equal(run({ x, y }, [{ type: 'baseline.offset' }]).diagnostics[0].code, 'SCI_BAD_PARAM');
});

test('baseline.scatter: recovers a Rayleigh exponent with its standard error', () => {
  // Dye band well away from the fitting region, as the method requires.
  const x = grid(250, 800);
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.002;
  const y = x.map((v) => 0.05 * (v / 800) ** -4 + 0.6 * gauss(v, 450, 25) + noise());
  const r = run({ x, y, xUnit: 'nm' }, [{ type: 'baseline.scatter', region: [650, 800] }]);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  const n = r.reports[0].report.exponent;
  assert.ok(n.stderr > 0 && n.stderr < 0.05, `SE = ${n.stderr}`);
  assert.ok(Math.abs(n.value - 4) < 3 * n.stderr, `n = ${n.value} ± ${n.stderr}`);
  // The band survives; the background (2.5 at 300 nm) is removed to within 2 %.
  assert.ok(Math.abs(r.spectrum.y[450 - 250] - 0.6) < 0.02);
  assert.ok(Math.abs(r.spectrum.y[300 - 250]) < 0.05);
});

test('baseline.scatter: a band tail inside the region biases n (documented pitfall)', () => {
  const x = grid(250, 800);
  const y = x.map((v) => 0.05 * (v / 800) ** -4 + 0.6 * gauss(v, 554, 30));
  const n = run({ x, y, xUnit: 'nm' }, [{ type: 'baseline.scatter', region: [650, 800] }]).reports[0].report.exponent;
  assert.ok(n.value > 4.02, `expected upward bias, got ${n.value}`);
});

test('baseline.scatter: requires x in nm', () => {
  const r = run({ x: grid(1, 5), y: [1, 1, 1, 1, 1] }, [{ type: 'baseline.scatter', region: [1, 5] }]);
  assert.equal(r.diagnostics[0].code, 'SCI_UNIT_REQUIRED');
});

test('correct.step: removes a changeover jump', () => {
  const x = grid(300, 400), y = x.map((v) => 0.5 + 0.001 * v + (v >= 350 ? 0.02 : 0));
  const r = run({ x, y }, [{ type: 'correct.step', at: 350, side: 'right' }]);
  assert.ok(Math.abs(r.reports[0].report.step - 0.02) < 1e-9);
  assert.ok(Math.abs(r.spectrum.y[60] - (0.5 + 0.001 * 360)) < 1e-9);
});

test('normalize: each variant and its meta flag', () => {
  const x = grid(0, 4), y = [1, 2, 4, 2, 1];
  const n = (type, extra = {}) => run({ x, y }, [{ type, ...extra }]).spectrum;
  assert.deepEqual([...n('normalize.max').y], [0.25, 0.5, 1, 0.5, 0.25]);
  assert.deepEqual([...n('normalize.minmax').y], [0, 1 / 3, 1, 1 / 3, 0]);
  assert.deepEqual([...n('normalize.at', { at: 1 }).y], [0.5, 1, 2, 1, 0.5]);
  const area = n('normalize.area').y; // trapezoid area of y = 9
  assert.ok(Math.abs(area[2] - 4 / 9) < 1e-15);
  const v = n('normalize.vector').y;
  assert.ok(Math.abs(v.reduce((a, b) => a + b * b, 0) - 1) < 1e-15);
  const snv = n('normalize.snv').y;
  assert.ok(Math.abs(snv.reduce((a, b) => a + b, 0)) < 1e-12);
  assert.equal(n('normalize.max').meta.normalized, 'max');
});
