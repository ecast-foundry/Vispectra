// science/suggest.test.js — parameter suggestions (ADR-0107)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectrum, runPipeline, suggest, SUGGESTIONS } from '../../src/science/index.js';

function rng(seed = 7) {
  let s = seed >>> 0;
  const u = () => ((s = (1664525 * s + 1013904223) >>> 0) + 0.5) / 4294967296;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}
const G = (x, c, w) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
const X = Array.from({ length: 601 }, (_, i) => 300 + i * 0.5);
const n = rng(3);
const bands = X.map((x) => G(x, 400, 20) + 0.6 * G(x, 450, 30) + 0.8 * G(x, 520, 12));
const noisy = createSpectrum({ x: X, y: bands.map((v) => v + 0.01 * n()), xUnit: 'nm', yQuantity: 'absorbance' });

test('suggest: savgol window keeps the residual at the noise level and the bands intact', () => {
  const s = suggest('smooth.savgol', noisy, { order: 3 });
  assert.equal(s.param, 'window');
  assert.ok(s.value >= 9 && s.value <= 61, `window ${s.value}`);
  assert.ok(Math.abs(s.details.sigma - 0.01) < 0.002);
  const sm = runPipeline(noisy, [{ type: 'smooth.savgol', window: s.value, order: 3 }]).spectrum.y;
  const err = Math.sqrt(sm.reduce((a, v, i) => a + (v - bands[i]) ** 2, 0) / sm.length);
  assert.ok(err < 0.006, `error vs truth ${err}`); // well below the noise (0.01)
  const wh = suggest('smooth.whittaker', noisy, {});
  assert.ok(wh.value > 1 && wh.value < 1e6, `${wh.value}`);
});

test('suggest: arPLS λ under bands on a curved baseline', () => {
  const base = X.map((x) => 0.3 + 0.4 * ((x - 300) / 300) ** 2);
  const s0 = createSpectrum({ x: X, y: bands.map((v, i) => v + base[i] + 0.003 * n()), xUnit: 'nm', yQuantity: 'absorbance' });
  const s = suggest('baseline.arpls', s0, {});
  assert.equal(s.param, 'lambda');
  const r = runPipeline(s0, [{ type: 'baseline.arpls', lambda: s.value }]);
  const b = r.overlays[0].spectrum.y;
  const err = Math.sqrt(b.reduce((a, v, i) => a + (v - base[i]) ** 2, 0) / b.length);
  assert.ok(err < 0.06, `baseline error ${err} at λ=${s.value}`);
  assert.ok(s.curve.x.length > 5);
});

test('suggest: peak threshold on the count plateau; bands by AIC; Tauc region', () => {
  const p = suggest('peaks.find', noisy, {});
  assert.equal(p.details.count, 3);
  const two = createSpectrum({ x: X, y: X.map((x) => G(x, 430, 40) + 0.7 * G(x, 480, 45) + 0.003 * n()), xUnit: 'nm', yQuantity: 'absorbance' });
  const d = suggest('fit.deconvolve', two, { profile: 'gaussian', domain: 'native' });
  assert.equal(d.value, 2, JSON.stringify(d.curve));
  assert.equal(suggest('normalize.max', noisy, {}), null);
  assert.ok(Object.keys(SUGGESTIONS).every((id) => typeof id === 'string'));
});

test('suggest: Tauc region = the window the operation finds, made explicit', () => {
  const E = Array.from({ length: 301 }, (_, i) => 2 + i * 0.01);
  const s = createSpectrum({ x: E, y: E.map((e) => (e > 3.1 ? Math.sqrt(e - 3.1) / e : 0) + 0.02), xUnit: 'eV', yQuantity: 'absorbance' });
  const sg = suggest('optical.tauc', s, { transition: 'direct' });
  const auto = runPipeline(s, [{ type: 'optical.tauc', transition: 'direct' }]).results[0].result.values;
  assert.deepEqual(sg.value, auto.fit_range.map((v) => Number(v.toPrecision(4))));
  const fixed = runPipeline(s, [{ type: 'optical.tauc', transition: 'direct', fit_range: sg.value }]).results[0].result.values;
  assert.ok(Math.abs(fixed.band_gap.value - auto.band_gap.value) < 0.02);
});
