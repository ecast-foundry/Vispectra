import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAGUCHI_ARRAYS, orthogonalArray, chooseArray, taguchiDesign, snRatio, writerAdvice, designAdvice, analyzeDesign,
  designSummary, designMarkdown,
} from '../../src/science/doe/index.js';

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test('every array is orthogonal: each pair of columns holds every pair of levels equally often', () => {
  for (const name of TAGUCHI_ARRAYS) {
    const oa = orthogonalArray(name);
    const n = oa.runs.length;
    assert.equal(n, Number(name.slice(1)), name);
    for (let a = 0; a < oa.levels.length; a++) {
      for (let b = a + 1; b < oa.levels.length; b++) {
        const count = new Map();
        for (const r of oa.runs) count.set(`${r[a]}${r[b]}`, (count.get(`${r[a]}${r[b]}`) || 0) + 1);
        assert.equal(count.size, oa.levels[a] * oa.levels[b], `${name} columns ${a + 1},${b + 1}`);
        assert.ok([...count.values()].every((c) => c === n / (oa.levels[a] * oa.levels[b])), `${name} columns ${a + 1},${b + 1}`);
      }
    }
  }
});

test('L8 and L9 are the tables printed in the books (Taguchi; Phadke, App. C)', () => {
  const asText = (oa) => oa.runs.map((r) => r.map((v) => v + 1).join(''));
  assert.deepEqual(asText(orthogonalArray('L4')), ['111', '122', '212', '221']);
  assert.deepEqual(asText(orthogonalArray('L8')), ['1111111', '1112222', '1221122', '1222211', '2121212', '2122121', '2211221', '2212112']);
  assert.deepEqual(asText(orthogonalArray('L9')), ['1111', '1222', '1333', '2123', '2231', '2312', '3132', '3213', '3321']);
  const l27 = asText(orthogonalArray('L27'));
  assert.equal(l27[1], '1111222222222');
  assert.equal(l27[3], '1222111222333');
  assert.equal(l27[9], '2123123123123');
});

test('the smallest array for the factors', () => {
  assert.equal(chooseArray(3, 2), 'L4');
  assert.equal(chooseArray(4, 2), 'L8');
  assert.equal(chooseArray(9, 2), 'L12');
  assert.equal(chooseArray(4, 3), 'L9');
  assert.equal(chooseArray(6, 3), 'L18');
  assert.equal(chooseArray(10, 3), 'L27');
  assert.equal(chooseArray(5, 'mixed'), 'L18');
  assert.equal(chooseArray(14, 3), null);
});

test('four factors in an L8: columns 1, 2, 4, 7 (D = ABC, resolution IV), not 1–4 as often done', () => {
  const d = taguchiDesign('L8', 4);
  assert.deepEqual(d.columns, [1, 2, 4, 7]);
  assert.equal(d.resolution, 4);
  assert.deepEqual(d.confounded, []);
  // The two-factor interactions in pairs on the free columns.
  assert.deepEqual(d.free.map((f) => [f.column, f.holds]), [[3, ['A×B', 'C×D']], [5, ['A×C', 'B×D']], [6, ['A×D', 'B×C']]]);
  // Seven factors: saturated, every main effect on interactions.
  const sat = taguchiDesign('L8', 7);
  assert.equal(sat.resolution, 3);
  assert.ok(sat.confounded.some((c) => c.label === 'A×B' && c.column === 3));
});

test('L9 with three factors leaves A×B partly free; with four every interaction is on a factor', () => {
  const d3 = taguchiDesign('L9', 3);
  assert.deepEqual(d3.columns, [1, 2, 3]);
  assert.equal(d3.resolution, 3);
  assert.ok(d3.confounded.some((c) => c.label === 'A×B' && c.factor === 2));
  const d4 = taguchiDesign('L9', 4);
  assert.equal(d4.free.length, 0);
  assert.equal(d4.confounded.length, 12);
  // Runs in coded units.
  assert.deepEqual(d4.runs[0], [-1, -1, -1, -1]);
  assert.deepEqual(d4.runs[8], [1, 1, 0, -1]);
});

test('L18: the two-level factor on column 1; non-regular arrays say so', () => {
  const d = taguchiDesign('L18', 5);
  assert.deepEqual(d.columns, [1, 2, 3, 4, 5]);
  assert.deepEqual(d.levels, [2, 3, 3, 3, 3]);
  assert.equal(d.partial, true);
  assert.deepEqual(taguchiDesign('L18', 3, { twoLevelFirst: false }).levels, [3, 3, 3]);
  assert.throws(() => taguchiDesign('L9', 5), /too many/);
});

test('signal-to-noise ratios (dB), worked by hand', () => {
  // Larger is better: −10 log((1/10² + 1/20²)/2) = −10 log(0.00625) = 22.04
  close(snRatio([10, 20], 'larger'), -10 * Math.log10(0.00625));
  // Smaller is better: −10 log((1 + 9)/2) = −6.99
  close(snRatio([1, 3], 'smaller'), -10 * Math.log10(5));
  // Nominal is best: ȳ = 10, s² = 4 → 10 log(100/4) = 13.98
  close(snRatio([8, 10, 12], 'nominal'), 10 * Math.log10(25));
  assert.ok(Number.isNaN(snRatio([5], 'nominal')));
});

test('the writer says what a design cannot tell, and the better way', () => {
  const sat = writerAdvice('taguchi', 4, { design: taguchiDesign('L9', 4) });
  assert.deepEqual(sat.map((a) => a.key), ['doe.advice.res3', 'doe.advice.rsm_bbd', 'doe.advice.sn_dual']);
  const l8 = writerAdvice('taguchi', 7, { design: taguchiDesign('L8', 7) });
  assert.ok(l8.some((a) => a.key === 'doe.advice.res4_instead' && a.params.n === 16));
  assert.ok(writerAdvice('taguchi', 5, { design: taguchiDesign('L12', 5) }).some((a) => a.key === 'doe.advice.nonregular'));
  assert.ok(writerAdvice('factorial3', 3).some((a) => a.key === 'doe.advice.full3_bbd' && a.params.bbd === 15 && a.params.n === 27));
  assert.ok(writerAdvice('factorial2', 6).some((a) => a.key === 'doe.advice.full2_fraction' && a.params.half === 32));
});

// An L9 of a synthesis, three repeats per run (yield, %): the analysis by hand.
const L9 = taguchiDesign('L9', 4).runs;
const T = [400, 500, 600], P = [3, 5, 7], C = [0.1, 0.2, 0.3], S = ['A', 'B', 'C'];
const reps = [[61, 63, 62], [70, 72, 71], [75, 74, 76], [66, 64, 65], [79, 77, 78], [70, 72, 74], [71, 69, 70], [73, 76, 79], [80, 81, 79]];
const table = {
  names: ['Run', 'Temperature', 'pH', 'Catalyst', 'Solvent', 'Yield 1', 'Yield 2', 'Yield 3'],
  columns: [
    L9.map((_, i) => i + 1), L9.map((r) => T[r[0] + 1]), L9.map((r) => P[r[1] + 1]), L9.map((r) => C[r[2] + 1]), L9.map((r) => S[r[3] + 1]),
    reps.map((r) => r[0]), reps.map((r) => r[1]), reps.map((r) => r[2]),
  ],
};
const section = { factors: ['Temperature', 'pH', 'Catalyst', 'Solvent'], responses: { Yield: { goal: 'maximize', replicates: 3 } }, taguchi: { sn: 'larger' } };

test('Taguchi analysis of an L9: S/N per run and per level, delta, rank, best levels, additive prediction', () => {
  const a = analyzeDesign(section, table);
  assert.equal(a.model, 'linear');
  const tg = a.taguchi[0];
  assert.equal(tg.repeats, 3);
  assert.equal(tg.runs.length, 9);
  const sn = reps.map((r) => snRatio(r, 'larger'));
  tg.runs.forEach((r, i) => close(r.sn, sn[i], 1e-9));
  const temp = tg.factors[0];
  // Temperature 400: runs 1–3.
  close(temp.levels[0].sn, (sn[0] + sn[1] + sn[2]) / 3);
  close(temp.levels[2].sn, (sn[6] + sn[7] + sn[8]) / 3);
  assert.equal(temp.best, 600);
  const deltas = tg.factors.map((f) => f.delta);
  assert.equal(tg.factors.find((f) => f.rank === 1).delta, Math.max(...deltas));
  // Additive prediction: grand + Σ(best − grand).
  const grand = sn.reduce((x, y) => x + y, 0) / 9;
  close(tg.predictedSn, grand + tg.factors.reduce((acc, f) => acc + (Math.max(...f.levels.map((l) => l.sn)) - grand), 0));
  // The mean of the repeats is the response the model sees.
  close(a.fits[0].y[0], 62);
  // Dual response: the mean and ln s, each with main effects.
  assert.ok(tg.dual.mean && tg.dual.lnS);
  // The advice: S/N's additive model, the dual response done, a surface next.
  const keys = a.advice.map((x) => x.key);
  for (const k of ['doe.advice.sn_additive', 'doe.advice.sn_dual_done', 'doe.advice.rsm_follow']) assert.ok(keys.includes(k), k);
  const s = designSummary(a);
  assert.equal(s.taguchi[0].factors[0].best, 600);
  const md = designMarkdown(s, (k) => k);
  assert.match(md, /doe_md_taguchi: Yield/);
  assert.match(md, /doe\.advice\.sn_additive/);
});

test('advice on a table: a mixture taken as factors, one factor at a time, resolution III, no centre points', () => {
  const mix = { names: ['A', 'B', 'C', 'Y'], columns: [[50, 30, 20, 40, 34], [30, 40, 20, 30, 33], [20, 30, 60, 30, 33], [1, 2, 3, 4, 5]] };
  assert.ok(designAdvice(analyzeDesign({ factors: ['A', 'B', 'C'], responses: ['Y'], model: 'linear' }, mix).table).some((x) => x.key === 'doe.advice.mixture_as_factors'));
  const ofat = { names: ['T', 't', 'Y'], columns: [[400, 500, 600, 500, 500], [3, 3, 3, 1, 5], [1, 2, 3, 2, 4]] };
  assert.ok(analyzeDesign({ factors: ['T', 't'], responses: ['Y'], model: 'linear' }, ofat).advice.some((x) => x.key === 'doe.advice.ofat'));
  // A 2^(3−1) with C = AB: resolution III, and no centre points.
  const half = { names: ['A', 'B', 'C', 'Y'], columns: [[-1, 1, -1, 1], [-1, -1, 1, 1], [1, -1, -1, 1], [5, 7, 6, 9]] };
  const adv = analyzeDesign({ factors: { A: [-1, 1], B: [-1, 1], C: [-1, 1] }, responses: ['Y'], model: 'linear' }, half).advice.map((x) => x.key);
  assert.ok(adv.includes('doe.advice.res3_table'));
  assert.ok(adv.includes('doe.advice.no_centre'));
  assert.ok(adv.includes('doe.advice.no_repeats'));
});
