// science/model.test.js — Spectrum invariants (ADR-0103, ADR-0108)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectrum, withY, withXY, toSourceColumn } from '../../src/science/model/spectrum.js';

test('spectrum: descending scan is sorted ascending, order remembered', () => {
  const s = createSpectrum({ x: [800, 700, 600], y: [0.1, 0.2, 0.3], xUnit: 'nm', yQuantity: 'absorbance' });
  assert.deepEqual([...s.x], [600, 700, 800]);
  assert.deepEqual([...s.y], [0.3, 0.2, 0.1]);
  assert.equal(s.meta.sourceDescending, true);
  assert.deepEqual(toSourceColumn(s), [0.1, 0.2, 0.3]);
});

test('spectrum: null y → NaN inside, null again outside (R100)', () => {
  const s = createSpectrum({ x: [1, 2, 3], y: [1, null, 3] });
  assert.ok(Number.isNaN(s.y[1]));
  assert.deepEqual(toSourceColumn(s), [1, null, 3]);
});

test('spectrum: rows with missing x are dropped and come back as null', () => {
  const s = createSpectrum({ x: [1, null, 3], y: [10, 20, 30] });
  assert.equal(s.x.length, 2);
  assert.equal(s.meta.droppedRows, 1);
  assert.deepEqual(toSourceColumn(s), [10, null, 30]);
});

test('spectrum: duplicate x, bad unit and length mismatch are refused', () => {
  assert.throws(() => createSpectrum({ x: [1, 1], y: [0, 0] }), { code: 'SCI_DUPLICATE_X' });
  assert.throws(() => createSpectrum({ x: [1], y: [0], xUnit: 'furlong' }), { code: 'SCI_UNKNOWN_UNIT' });
  assert.throws(() => createSpectrum({ x: [1, 2], y: [0] }), { code: 'SCI_LENGTH_MISMATCH' });
});

test('spectrum: withY / withXY never mutate the input', () => {
  const s = createSpectrum({ x: [1, 2, 3], y: [1, 2, 3] });
  const a = withY(s, [4, 5, 6], { yQuantity: 'absorbance' });
  assert.deepEqual([...s.y], [1, 2, 3]);
  assert.equal(a.yQuantity, 'absorbance');
  const b = withXY(s, [3, 2, 1], [9, 8, 7]);
  assert.deepEqual([...b.x], [1, 2, 3]);
  assert.deepEqual([...b.y], [7, 8, 9]);
  assert.deepEqual(toSourceColumn(b), [9, 8, 7]);
  assert.ok(Object.isFrozen(s));
});

// ── suggestXUnit (ADR-0107: a suggestion, never applied silently) ──
import { suggestXUnit } from '../../src/science/index.js';

test('suggestXUnit: nm, eV, cm-1 and no guess', () => {
  assert.equal(suggestXUnit([200, 300, 415]).xUnit, 'nm');
  assert.equal(suggestXUnit([250, 2500]).xUnit, 'nm');
  assert.equal(suggestXUnit([1.5, 3.2, 6]).xUnit, 'eV');
  assert.equal(suggestXUnit([400, 4000]).xUnit, 'cm-1');
  assert.equal(suggestXUnit([0, 1, 2, 3]), null);
  assert.equal(suggestXUnit([null, null]), null);
  const s = suggestXUnit([null, 410, 200]);
  assert.deepEqual([s.min, s.max], [200, 410]);
});

// ── suggestYQuantity: only where the x unit makes it unambiguous ──
import { suggestYQuantity, looksLikeQuantityName } from '../../src/science/index.js';

test('suggestYQuantity: absorbance for nm or cm-1 and a 0–6 range, else nothing', () => {
  assert.equal(suggestYQuantity([[-0.08, 0.5, 1.61], [0, 0.3]], 'nm').yQuantity, 'absorbance');
  assert.equal(suggestYQuantity([0, 0.9], 'cm-1').yQuantity, 'absorbance');
  assert.equal(suggestYQuantity([0, 95], 'nm'), null, '0–100: %T or %R, no guess');
  assert.equal(suggestYQuantity([0, 1.2], 'unknown'), null);
  assert.equal(suggestYQuantity([0, 0.01], 'nm'), null);
  assert.equal(suggestYQuantity([null, null], 'nm'), null);
});

test('looksLikeQuantityName: quantities yes, sample names no', () => {
  for (const n of ['Absorbance', 'Abs', '%T', 'Intensity (a.u.)', 'Counts']) assert.ok(looksLikeQuantityName(n), n);
  for (const n of ['t_0s', 'Sample A', 'MB 10 ppm', null]) assert.ok(!looksLikeQuantityName(n), String(n));
});
