// Design of experiments (science/doe): models checked against the worked
// examples of the textbooks they come from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelTerms, fitModel, effectsOf, reduceModel } from '../../src/science/doe/models.js';
import { analyzeDesign, designValues } from '../../src/science/doe/index.js';
import { resolveDesignSpec, findColumn } from '../../src/science/doe/table.js';
import { desirability, overall, bestDesirability } from '../../src/science/doe/desirability.js';
import * as D from '../../src/science/doe/designs.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

// Montgomery, Design and Analysis of Experiments (8th ed.), Example 6.2:
// filtration rate of a 2⁴ pilot-plant experiment, standard order.
const FILTRATION = [45, 71, 48, 65, 68, 60, 80, 65, 43, 100, 45, 104, 75, 86, 70, 96];
const cube = (k, n) => Array.from({ length: n }, (_, i) => [...Array(k).keys()].map((b) => ((i >> b) & 1 ? 1 : -1)));

test('2⁴ factorial: the effects of Montgomery Ex. 6.2 and the reduced model', () => {
  const rows = cube(4, 16);
  const names = ['A', 'B', 'C', 'D'];
  const all = [{ name: 'Intercept', vars: [] }];
  for (let m = 1; m < 16; m++) { const v = [0, 1, 2, 3].filter((b) => (m >> b) & 1); all.push({ name: v.map((i) => names[i]).join(''), vars: v }); }
  const { effects, pse } = effectsOf(fitModel(rows, FILTRATION, all));
  const e = Object.fromEntries(effects.map((x) => [x.term, x.effect]));
  for (const [k, v] of Object.entries({ A: 21.625, B: 3.125, C: 9.875, D: 14.625, AB: 0.125, AC: -18.125, AD: 16.625, BC: 2.375, BD: -0.375, CD: -1.125, ABC: 1.875, ABD: 4.125, ACD: -1.625, BCD: -2.625, ABCD: 1.375 })) close(e[k], v, 1e-9, k);
  close(pse, 2.625, 1e-9, 'Lenth PSE');
  // Backward elimination at 5 %, hierarchy kept: A, C, D, AC, AD.
  const red = reduceModel(rows, FILTRATION, modelTerms('interactions', names), { alpha: 0.05 });
  assert.deepEqual(red.terms.map((t) => t.name), ['Intercept', 'A', 'C', 'D', 'A·C', 'A·D']);
  const b = Object.fromEntries(red.coefficients.map((c) => [c.term, c.estimate]));
  close(b.Intercept, 70.0625, 1e-9); close(b.A, 10.8125, 1e-9); close(b['A·C'], -9.0625, 1e-9); close(b['A·D'], 8.3125, 1e-9);
  close(red.r2, 0.9660, 5e-4, 'R²'); close(red.adjR2, 0.9489, 5e-4, 'adj R²');
  close(red.anova.residual.ss, 195.125, 1e-9);
});

test('central composite: Montgomery Ex. 11.2, coefficients, pure error and lack of fit', () => {
  const a = Math.SQRT2;
  const X = [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [a, 0], [-a, 0], [0, a], [0, -a]];
  const Y = [76.5, 77.0, 78.0, 79.5, 79.9, 80.3, 80.0, 79.7, 79.8, 78.4, 75.6, 78.5, 77.0];
  const f = fitModel(X, Y, modelTerms('quadratic', ['x1', 'x2']));
  const b = f.coefficients.map((c) => c.estimate);
  [79.94, 0.995, 0.515, 0.25, -1.376, -1.001].forEach((v, i) => close(b[i], v, 1e-3, f.terms[i].name));
  close(f.anova.pureError.ss, 0.2120, 1e-4, 'pure error');
  assert.equal(f.anova.pureError.df, 4);
  close(f.anova.lackOfFit.ss, 0.2833, 1e-4, 'lack of fit');
  assert.equal(f.anova.lackOfFit.df, 3);
  assert.ok(f.anova.lackOfFit.p > 0.05, 'no significant lack of fit');
  // The interval at the centre is narrower than for a new run there.
  const iv = f.interval([0, 0]);
  close(iv.y, 79.94, 1e-3);
  assert.ok(iv.ci > 0 && iv.pi > iv.ci);
});

test('mixture: Cornell\'s yarn elongation, simplex-lattice {3, 2}, Scheffé quadratic', () => {
  const pts = [[1, 0, 0], [1, 0, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 0, 1], [0.5, 0.5, 0], [0.5, 0.5, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, 0.5], [0, 0.5, 0.5], [0, 0.5, 0.5], [0, 0.5, 0.5]];
  const y = [11.0, 12.4, 8.8, 10.0, 16.8, 16.0, 15.0, 14.8, 16.1, 17.7, 16.4, 16.6, 10.0, 9.7, 11.8];
  const f = fitModel(pts, y, modelTerms('scheffe_quadratic', ['x1', 'x2', 'x3']), { mixture: true });
  [11.7, 9.4, 16.4, 19.0, 11.4, -9.6].forEach((v, i) => close(f.coefficients[i].estimate, v, 1e-9, f.terms[i].name));
  close(f.anova.residual.ss, 6.56, 1e-9, 'SSE');
  assert.equal(f.anova.model.df, 5, 'p − 1: the intercept is within the linear terms');
  close(f.coefficients[0].se, 0.6037, 1e-3);
  close(f.coefficients[3].se, 2.6082, 1e-3);
});

test('the table: roles by name, ranges from the columns, categorical factors, pseudo-components', () => {
  assert.equal(findColumn('temp', ['Run', 'Temp (°C)', 'Y']), 1);
  assert.equal(findColumn('Te', ['Run', 'Temp (°C)']), -1, 'a prefix must end the word');
  const spec = resolveDesignSpec({ factors: { Temp: [100, 200], Lamp: null }, responses: { Y: { goal: 'maximize' } } });
  assert.equal(spec.model, 'quadratic');
  const columns = [[100, 200, 100, 200, 150, 150], ['UV', 'UV', 'Vis', 'Vis', 'UV', 'Vis'], [1, 3, 2, 5, 2.4, 3.6]];
  const a = analyzeDesign({ factors: { Temp: [100, 200], Lamp: null }, responses: { Y: {} }, model: 'interactions' }, { columns, names: ['Temp', 'Lamp', 'Y'] });
  assert.deepEqual(a.table.factors.map((f) => f.type), ['numeric', 'categorical']);
  assert.deepEqual(a.table.coded[0], [-1, -1]);
  assert.deepEqual(a.table.coded[3], [1, 1]);
  assert.equal(a.fits[0].fit.terms.length, 4);
  // Mixture with lower bounds: L-pseudo-components.
  const m = analyzeDesign({ components: { A: [0.6, 1], B: [0, 0.2], C: [0, 0.2] }, responses: ['y'], model: 'scheffe_linear' },
    { columns: [[1, 0.8, 0.8, 0.6], [0, 0.2, 0, 0.2], [0, 0, 0.2, 0.2], [3, 4, 5, 6]], names: ['A', 'B', 'C', 'y'] });
  assert.equal(m.table.total, 1);
  m.table.coded[3].forEach((v, i) => close(v, [0, 0.5, 0.5][i], 1e-12));
  m.table.toReal([0, 0.5, 0.5]).forEach((v, i) => close(v, [0.6, 0.2, 0.2][i], 1e-12));
  assert.ok(m.problems.length === 0, JSON.stringify(m.problems));
  // A column that is not there is said.
  const bad = analyzeDesign({ factors: ['Nope'], responses: ['y'] }, { columns: [[1, 2]], names: ['y'] });
  assert.ok(bad.problems.some((p) => p.key === 'doe.problem.no_column'));
});

test('desirability: each goal, the overall, the best point of two responses', () => {
  assert.equal(desirability(5, { goal: 'maximize', low: 0, high: 10 }), 0.5);
  assert.equal(desirability(12, { goal: 'maximize', low: 0, high: 10 }), 1);
  assert.equal(desirability(2, { goal: 'minimize', low: 0, high: 10 }), 0.8);
  assert.equal(desirability(5, { goal: 'target', low: 0, high: 10, target: 5 }), 1);
  assert.equal(desirability(11, { goal: 'target', low: 0, high: 10 }), 0);
  close(overall([0.25, 1]), 0.5, 1e-12);
  assert.equal(overall([0, 1]), 0);
  // y1 = x1 (maximize), y2 = x2 (minimize): the best corner is (1, −1).
  const best = bestDesirability([
    { predict: (x) => x[0], goal: 'maximize', low: -1, high: 1 },
    { predict: (x) => x[1], goal: 'minimize', low: -1, high: 1 },
  ], 2);
  assert.deepEqual(best.point, [1, -1]);
  close(best.D, 1, 1e-12);
  // In a mixture, the best blend of a linear response.
  const mb = bestDesirability([{ predict: (x) => 2 * x[0] + x[1] + 3 * x[2], goal: 'maximize', low: 1, high: 3 }], 3, { mixture: true });
  mb.point.forEach((v, i) => close(v, [0, 0, 1][i], 1e-9));
});

test('analysis values: coefficients ± SE, R², the best point in real units', () => {
  const rows = D.factorial(2);
  const columns = [rows.map((r) => 150 + 50 * r[0]), rows.map((r) => 3 + 2 * r[1]), rows.map((r) => 10 + 2 * r[0] - r[1] + 0.1 * r[0] * r[1])];
  columns.forEach((c) => c.push(c === columns[2] ? 10.05 : c === columns[0] ? 150 : 3));
  const a = analyzeDesign({ factors: { T: [100, 200], t: [1, 5] }, responses: { Y: { goal: 'maximize', low: 5, high: 20 } }, model: 'linear' }, { columns, names: ['T', 't', 'Y'] });
  const v = designValues(a);
  close(v.Y.T.value, 2, 0.05);
  assert.ok(Number.isFinite(v.Y.T.stderr));
  close(v.best.T, 200, 1e-9); close(v.best.t, 1, 1e-9);
});

test('designs: fractions with resolution and aliases, composite, Box–Behnken, mixtures, vertices, the sheet', () => {
  const f = D.fractional(5, D.DEFAULT_GENERATORS['5-2']);
  assert.equal(f.runs.length, 8);
  assert.equal(f.resolution, 3);
  assert.deepEqual(f.aliases.D, ['AB', 'BCE']);
  assert.equal(D.fractional(4, ['D=ABC']).resolution, 4);
  assert.equal(D.fractional(5, ['E=ABCD']).resolution, 5);
  // Every column of a fraction is balanced and orthogonal to the others.
  for (let i = 0; i < 5; i++) assert.equal(f.runs.reduce((s, r) => s + r[i], 0), 0);
  const c = D.ccd(3);
  assert.equal(c.runs.length, 8 + 6 + 6);
  close(c.alpha, 8 ** 0.25, 1e-12);
  assert.ok(D.ccd(2, { alpha: 'inscribed' }).runs.every((r) => r.every((v) => Math.abs(v) <= 1 + 1e-12)));
  assert.deepEqual([3, 4, 5].map((k) => D.boxBehnken(k).runs.length), [15, 27, 46]);
  assert.equal(D.simplexLattice(3, 2).length, 6);
  assert.equal(D.simplexLattice(4, 3).length, 20);
  assert.ok(D.simplexLattice(3, 3).every((r) => Math.abs(r.reduce((a, v) => a + v, 0) - 1) < 1e-12));
  assert.equal(D.simplexCentroid(4).length, 15);
  const ev = D.extremeVertices([0.6, 0, 0], [1, 0.2, 0.2]);
  assert.equal(ev.vertices.length, 4);
  assert.equal(ev.edges.length, 4);
  ev.centroid.forEach((v, i) => close(v, [0.8, 0.1, 0.1][i], 1e-12));
  const sheet = D.runSheet(D.factorial(2), { factors: [{ name: 'T', low: 100, high: 200 }, { name: 't', low: 1, high: 5 }], responses: ['Y'], seed: 3 });
  const lines = sheet.trim().split('\n');
  assert.equal(lines[0], 'Run,Std,T,t,Y');
  assert.equal(lines.length, 5);
  assert.deepEqual(lines.slice(1).map((l) => l.split(',')[1]).sort(), ['1', '2', '3', '4']);
  assert.equal(D.runSheet(D.factorial(2), { factors: [{ name: 'T', low: 0, high: 1 }, { name: 't', low: 0, high: 1 }], seed: 3 }), D.runSheet(D.factorial(2), { factors: [{ name: 'T', low: 0, high: 1 }, { name: 't', low: 0, high: 1 }], seed: 3 }), 'the same seed, the same order');
});

test('D-optimal designs: the known optima, a constrained region, a bounded mixture', async () => {
  const D = await import('../../src/science/doe/designs.js');
  const { modelTerms } = await import('../../src/science/doe/models.js');
  const { parseConstraints } = await import('../../src/ui/doePanel.js');
  const f3 = ['A', 'B', 'C'].map((name) => ({ name, low: 0, high: 1 }));
  // Linear in 3 factors, 4 runs: a half fraction, orthogonal (100 %).
  const half = D.dOptimal(D.processCandidates(f3, { model: 'linear' }), modelTerms('linear', ['A', 'B', 'C']), 4);
  assert.ok(Math.abs(half.efficiency - 100) < 1e-9);
  assert.ok(half.runs.every((r) => r.every((v) => Math.abs(v) === 1)));
  // Two-factor interactions in 3 factors, 8 runs: the full factorial.
  assert.ok(Math.abs(D.dOptimal(D.processCandidates(f3, { model: 'interactions' }), modelTerms('interactions', ['A', 'B', 'C']), 8).efficiency - 100) < 1e-9);
  // Scheffé quadratic, 3 components, 6 runs: the simplex-lattice {3, 2} (Kiefer).
  const lat = D.dOptimal(D.mixtureCandidates([0, 0, 0], [1, 1, 1]), modelTerms('scheffe_quadratic', ['a', 'b', 'c']), 6);
  const key = (r) => r.map((v) => v.toFixed(3)).join(',');
  assert.deepEqual(lat.runs.map(key).sort(), D.simplexLattice(3, 2).map(key).sort());
  // Quadratic in 2 factors, 6 runs: the exchange finds the best of all
  // 593 775 choices of the 5-level grid (checked by brute force: ln|XᵀX| = 5.545177).
  const q = D.dOptimal(D.processCandidates(f3.slice(0, 2)), modelTerms('quadratic', ['A', 'B']), 6);
  assert.ok(Math.abs(q.logdet - 5.545177) < 1e-5, String(q.logdet));
  // A constrained region: no run where A + B > 1.5 (real units).
  const cons = parseConstraints('A + B <= 1.5', ['A', 'B']);
  assert.deepEqual(cons.list, [{ terms: { A: 1, B: 1 }, max: 1.5 }]);
  const c = D.dOptimal(D.processCandidates(f3.slice(0, 2), { constraints: cons.list }), modelTerms('quadratic', ['A', 'B']), 8);
  assert.ok(c.runs.every(([a, b]) => (a + 1) / 2 + (b + 1) / 2 <= 1.5 + 1e-9));
  assert.equal(parseConstraints('A + Z <= 1', ['A', 'B']).error, 'A + Z <= 1');
  // A bounded mixture: every run inside the bounds, summing to 1, and
  // the design estimates the model.
  const lo = [0.6, 0, 0], hi = [1, 0.2, 0.2];
  const m = D.dOptimal(D.mixtureCandidates(lo, hi), modelTerms('scheffe_quadratic', ['T', 'N', 'C']), 9);
  for (const r of m.runs) {
    assert.ok(Math.abs(r.reduce((a, v) => a + v, 0) - 1) < 1e-9);
    r.forEach((v, i) => assert.ok(v >= lo[i] - 1e-9 && v <= hi[i] + 1e-9));
  }
  assert.ok(Number.isFinite(m.logdet));
  // The same seed, the same design.
  assert.deepEqual(D.dOptimal(D.mixtureCandidates(lo, hi), modelTerms('scheffe_quadratic', ['T', 'N', 'C']), 9).runs, m.runs);
  assert.throws(() => D.dOptimal(D.mixtureCandidates(lo, hi), modelTerms('scheffe_quadratic', ['T', 'N', 'C']), 5), /Fewer runs/);
});

test('a mixture under process factors: KCV and fully crossed models, the generator recovered', async () => {
  const fs = await import('node:fs');
  const { analyzeDesign, mixtureProcessTerms } = await import('../../src/science/doe/index.js');
  const { parseRunTable } = await import('../../src/science/doe/table.js');
  const { reduceModel } = await import('../../src/science/doe/models.js');
  // Term counts: KCV with a linear process model is Scheffé + q·r; full
  // crossing is every mixture term times (1 + every process term).
  const comps = ['a', 'b', 'c'], facts = ['z1', 'z2'];
  assert.equal(mixtureProcessTerms('scheffe_quadratic', 'linear', comps, facts).length, 6 + 3 * 2);
  assert.equal(mixtureProcessTerms('scheffe_quadratic', 'interactions', comps, facts).length, 6 + 3 * 2 + 1);
  assert.equal(mixtureProcessTerms('scheffe_quadratic', 'quadratic', comps, facts).length, 6 + 3 * 2 + 1 + 2);
  assert.equal(mixtureProcessTerms('scheffe_quadratic', 'linear', comps, facts, { crossing: 'full' }).length, 6 * 3);
  const sq = mixtureProcessTerms('scheffe_linear', 'quadratic', comps, ['z'], { crossing: 'full' });
  assert.ok(sq.some((t) => t.name === 'a·z²' && t.vars.join() === '0,3,3'), 'a square crossed: its variable twice');

  const table = parseRunTable(fs.readFileSync(new URL('../../examples/doe/blend_process.csv', import.meta.url), 'utf8'));
  const spec = { components: { TiO2: [0, 1], ZnO: [0, 1], C3N4: [0, 1] }, total: 1, factors: { 'Calcination (°C)': [400, 500], pH: [5, 9] }, responses: { 'k (1/min)': { goal: 'maximize', low: 0.03, high: 0.05 } }, model: 'scheffe_quadratic', process_model: 'interactions' };
  const a = analyzeDesign(spec, table);
  assert.deepEqual(a.problems, []);
  const f = a.fits[0].fit;
  const b = Object.fromEntries(f.coefficients.map((c) => [c.term, c]));
  // The generator's model (examples/tools/generate_doe.mjs), noise 0.0005.
  const truth = {
    TiO2: 0.030, ZnO: 0.040, C3N4: 0.024, 'TiO2·ZnO': 0.050, 'TiO2·C3N4': 0.020, 'ZnO·C3N4': -0.010,
    'TiO2·Calcination (°C)': 0.004, 'TiO2·pH': -0.005, 'ZnO·Calcination (°C)': -0.003, 'ZnO·pH': 0.001,
    'C3N4·Calcination (°C)': 0.002, 'C3N4·pH': 0.003, 'Calcination (°C)·pH': 0.002,
  };
  for (const [k, v] of Object.entries(truth)) assert.ok(Math.abs(b[k].estimate - v) < 3 * b[k].se + 1e-4, `${k}: ${b[k].estimate} ± ${b[k].se}`);
  // The same numbers as an independent least squares (numpy, 2026-12-17).
  assert.ok(Math.abs(b['TiO2·pH'].estimate - -0.005443) < 1e-6 && Math.abs(b['TiO2·pH'].se - 0.000175) < 1e-6);
  assert.ok(Math.abs(b['Calcination (°C)·pH'].se - 0.000080) < 1e-6);
  assert.equal(f.anova.model.df, 12);
  assert.equal(f.anova.residual.df, 15);
  // The best point: a blend within bounds and real conditions.
  assert.equal(a.best.real.length, 5);
  assert.ok(Math.abs(a.best.real.slice(0, 3).reduce((s, v) => s + v, 0) - 1) < 1e-6);
  assert.ok(a.best.real[3] >= 400 && a.best.real[3] <= 500 && a.best.real[4] >= 5 && a.best.real[4] <= 9);
  // Dropping terms never takes a component's own term; a crossed term
  // stays while a higher one holding it stays.
  const rows = a.fits[0].rows, y = a.fits[0].y;
  const terms = mixtureProcessTerms('scheffe_quadratic', 'linear', ['TiO2', 'ZnO', 'C3N4'], ['Calcination (°C)', 'pH'], { crossing: 'full' });
  const red = reduceModel(rows, y, terms, { alpha: 0.05, mixture: true });
  for (const c of ['TiO2', 'ZnO', 'C3N4']) assert.ok(red.coefficients.some((x) => x.term === c));
  assert.ok(red.dropped.length > 0);
});
