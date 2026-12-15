// ui/resultsPanel.test.js — formatting helpers and the adapter's overlay alignment
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatNumber, unitSymbol } from '../../src/ui/resultsPanel.js';
import { applyPipelineDetailed, alignCurve, alignMarkers } from '../../src/services/pipeline.js';

test('formatNumber: SE to 2 significant figures, value to the same place', () => {
  assert.equal(formatNumber(3.204871, 0.012345), '3.205 ± 0.012');
  assert.equal(formatNumber(452.0839, 0.4), '452.08 ± 0.40');
  assert.equal(formatNumber(1234.5, 87), '1235 ± 87');
  assert.equal(formatNumber(420.3, 251), '420 ± 250');
  assert.equal(formatNumber(0.5), '0.5');
  assert.equal(formatNumber(7), '7');
  assert.equal(formatNumber(1.23456e-6), '1.2346e-6');
  assert.equal(formatNumber(NaN), '—');
  assert.ok(formatNumber(12345678, 4321).includes('±'));
});

test('unitSymbol: compact symbols for units and quantities', () => {
  assert.equal(unitSymbol('absorbance·nm'), 'A·nm');
  assert.equal(unitSymbol('cm-1'), 'cm⁻¹');
  assert.equal(unitSymbol('unknown'), '');
});

test('alignCurve and alignMarkers place analysis curves on table rows', () => {
  const xcol = [500, 400, null, 300, 200];
  assert.deepEqual(alignCurve(xcol, [250, 450], [1, 3]), [null, 2.5, null, 1.5, null]);
  assert.deepEqual(alignMarkers(xcol, [{ x: 310, y: 9 }]), [null, null, null, 9, null]);
});

test('adapter: analyses return results per column and leave the table unchanged', () => {
  const x = Array.from({ length: 301 }, (_, i) => 300 + i);
  const g = (v, c, w) => Math.exp(-0.5 * ((v - c) / w) ** 2);
  const y1 = x.map((v) => g(v, 400, 20) + 0.5 * g(v, 500, 25));
  const y2 = x.map((v) => 0.8 * g(v, 450, 15));
  const cols = [x, y1, y2];
  const r = applyPipelineDetailed(cols, 0, [1, 2], [{ type: 'peaks.find', prominence: 0.05 }], { xUnit: 'nm', yQuantity: 'absorbance' });
  assert.deepEqual(r.columns, cols);
  assert.equal(r.results.length, 2);
  assert.deepEqual(r.results.map((q) => q.result.values.count), [2, 1]);
  const marks = r.overlays.filter((o) => o.marker);
  assert.equal(marks.length, 2);
  assert.equal(marks[0].values.filter((v) => v !== null).length, 2);
});

test('unitSymbol: a unit to a power takes its symbol; parentheses keep a compound unit whole', () => {
  assert.equal(unitSymbol('(absorbance)⁻¹·min⁻¹'), 'A⁻¹·min⁻¹');
  assert.equal(unitSymbol('absorbance·min⁻¹'), 'A·min⁻¹');
  assert.equal(unitSymbol('(mg/L)⁻¹·min⁻¹'), '(mg/L)⁻¹·min⁻¹');
  assert.equal(unitSymbol('min⁻¹'), 'min⁻¹');
});
