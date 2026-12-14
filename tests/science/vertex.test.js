// science/vertex.test.js — the position of a peak and its standard error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capVertex } from '../../src/science/core/vertex.js';
import { findPeaks } from '../../src/science/features/peaks.js';
import { createSpectrum } from '../../src/science/index.js';

// A sharp band: only three points within 10 % of its prominence.
const x = Array.from({ length: 61 }, (_, i) => i);
const sharp = x.map((v) => Math.exp(-0.5 * ((v - 30.3) / 0.9) ** 2) + 0.003 * Math.sin(2.7 * v));

test('vertex: three points fit exactly — the error comes from the noise, when it is given', () => {
  const bare = capVertex(x, sharp, 30, 1);
  assert.ok(bare);
  assert.equal(bare.se, null, 'no residuals and no noise: nothing to estimate it from');
  const v = capVertex(x, sharp, 30, 1, 0.1, 0.003);
  assert.equal(v.x, bare.x, 'the position does not change');
  assert.ok(v.se > 0 && v.se < 0.05, String(v.se));
});

test('peaks.find: a sharp band gets its standard error from the noise of the spectrum', () => {
  const s = createSpectrum({ x, y: sharp, xUnit: 'cm-1', yQuantity: 'intensity' });
  const p = findPeaks(s, { prominence: 0.5 }).values.peaks[0];
  assert.ok(Math.abs(p.x - 30.3) < 0.1, String(p.x));
  assert.ok(Number.isFinite(p.x_se) && p.x_se > 0);
});

test('peaks.find: a flat top is placed on the grid, with the resolution as its error', () => {
  const g = Array.from({ length: 81 }, (_, i) => 1000 + 0.5 * i);
  const y = g.map((v) => Math.max(0, 1 - Math.abs(v - 1020) / 6));
  y[39] = y[40] = y[41] = 1;
  const s = createSpectrum({ x: g, y, xUnit: 'cm-1', yQuantity: 'intensity' });
  const p = findPeaks(s, { prominence: 0.5 }).values.peaks[0];
  assert.equal(p.x, 1020);
  assert.ok(Math.abs(p.x_se - 0.5 / Math.sqrt(12)) < 1e-12, String(p.x_se));
});
