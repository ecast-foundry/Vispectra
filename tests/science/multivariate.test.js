import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries } from '../../src/science/model/series.js';
import { mcrAls, globalFit, nnls } from '../../src/science/series/multivariate.js';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => { let u = 0; for (let i = 0; i < 12; i++) u += rnd(); return u - 6; };
const x = Array.from({ length: 301 }, (_, i) => 400 + i);
const G = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
const sA = x.map((v) => G(v, 500, 30)), sB = x.map((v) => 0.8 * G(v, 560, 40)), sC = x.map((v) => 0.6 * G(v, 620, 35));
const times = [0, 2, 4, 6, 8, 10, 13, 16, 20, 25, 30, 40, 50, 60, 80];
const abc = (t) => { const a = Math.exp(-0.12 * t), b = (0.12 / (0.04 - 0.12)) * (a - Math.exp(-0.04 * t)); return [a, b, 1 - a - b]; };
const seriesOf = (conc, specs, noise = 0.003) => createSeries({
  x, Y: times.map((t) => { const c = conc(t); return x.map((_, j) => c.reduce((s, v, a) => s + v * specs[a][j], 0) + noise * gauss()); }),
  rows: times.map((t) => ({ time: t })), xUnit: 'nm', timeUnit: 'min',
});

test('NNLS: the active-set solution, zero where the free one goes negative', () => {
  // A = [[1,0],[0,1],[1,1]], b = [2,-1,1]: free solution (5/3, -4/3); NNLS (1.5, 0).
  const x0 = nnls([[2, 1], [1, 2]], [3, 0]);
  assert.ok(Math.abs(x0[0] - 1.5) < 1e-12 && x0[1] === 0, String(x0));
});

test('global fit: A → B → C gives back both rate constants, and AIC prefers it', () => {
  const s = seriesOf(abc, [sA, sB, sC]);
  const r = globalFit(s, { model: 'a_to_b_to_c' });
  const [k1, k2] = r.values.rate_constants.map((q) => q.rate_constant);
  assert.ok(Math.abs(k1.value - 0.12) < 3 * k1.stderr, `${k1.value} ± ${k1.stderr}`);
  assert.ok(Math.abs(k2.value - 0.04) < 3 * k2.stderr, `${k2.value} ± ${k2.stderr}`);
  assert.equal(k1.unit, 'min⁻¹');
  assert.ok(!r.diagnostics.some((d) => d.code === 'SCI_GLOBAL_RESIDUAL_STRUCTURE'));
  const ab = globalFit(s, { model: 'a_to_b' });
  assert.ok(ab.diagnostics.some((d) => d.code === 'SCI_GLOBAL_RESIDUAL_STRUCTURE'));
  assert.ok(ab.values.aic > r.values.aic + 100);
  // The species spectra come out as overlays; B (made at 560 nm) within a few nm.
  const B = r.overlays.find((o) => o.name === 'global_B');
  assert.ok(Math.abs(B.x[B.y.indexOf(Math.max(...B.y))] - 560) <= 4);
});

test('MCR-ALS: three species with closure, profiles within a few % of the truth', () => {
  const s = seriesOf(abc, [sA, sB, sC]);
  const r = mcrAls(s, { components: 3, closure: true });
  assert.ok(r.values.lack_of_fit_pct < 1.05 * r.values.lack_of_fit_pca_pct + 0.01);
  const truth = times.map(abc);
  // Each true profile is matched by one recovered profile within 0.04.
  for (let w = 0; w < 3; w++) {
    const err = Math.min(...r.profiles.map((prof) => Math.max(...prof.map((v, i) => Math.abs(v - truth[i][w])))));
    assert.ok(err < 0.04, `species ${w}: ${err}`);
  }
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_MCR_AMBIGUITY_UNKNOWN'));
});

test('MCR-ALS, two species: the feasible band holds the true spectra; narrow where a species is pure at some time', () => {
  const s = seriesOf((t) => { const a = Math.exp(-0.12 * t); return [a, 1 - a]; }, [sA, sB]);
  const r = mcrAls(s, { components: 2 });
  const A = r.values.species.find((q) => Math.abs(q.spectrum_max_at - 500) < 5);
  assert.ok(A && A.ambiguity_pct < 2, JSON.stringify(r.values.species));
  for (const [name, truth] of [['mcr_1', sA], ['mcr_2', sB]]) {
    const lo = r.overlays.find((o) => o.name === `${name}_min`), hi = r.overlays.find((o) => o.name === `${name}_max`);
    if (!lo) continue;
    const scale = Math.max(...hi.y) / Math.max(...truth);
    // Within the band (normalized to the same height), allowing for noise.
    const tol = 0.03 * Math.max(...hi.y);
    const sp = truth.map((v) => v * scale);
    const inside = sp.filter((v, j) => v >= lo.y[j] - tol && v <= hi.y[j] + tol).length / sp.length;
    assert.ok(inside > 0.95, `${name}: ${inside}`);
  }
});
