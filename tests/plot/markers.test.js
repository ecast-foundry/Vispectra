// plot/markers.test.js — shapes along the curves (plot/markers.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARKER_SHAPES, markerFor, markerIndices, markerPath } from '../../src/plot/markers.js';

test('markerFor: the series own shape wins; "auto" gives one shape per series in order; none by default', () => {
  assert.equal(markerFor({}, 0, {}), null);
  assert.equal(markerFor({}, 0, { markers: 'none' }), null);
  assert.deepEqual([0, 1, 2].map((k) => markerFor({}, k, { markers: 'auto' })), MARKER_SHAPES.slice(0, 3));
  assert.equal(markerFor({}, MARKER_SHAPES.length, { markers: 'auto' }), MARKER_SHAPES[0]);
  assert.equal(markerFor({ marker: 'star' }, 0, { markers: 'none' }), 'star');
  assert.equal(markerFor({ marker: 'none' }, 0, { markers: 'auto' }), null);
  assert.equal(markerFor({ marker: 'bogus' }, 0, { markers: 'auto' }), null);
});

test('markerIndices: about `count` points, evenly spread, shifted per series, holes skipped', () => {
  const ys = Array.from({ length: 1000 }, (_, i) => (i >= 300 && i < 400 ? null : i));
  const a = markerIndices(ys, 0, 2, 10);
  const b = markerIndices(ys, 1, 2, 10);
  assert.equal(a.length, 10);
  assert.ok(a.every((i) => ys[i] !== null));
  assert.ok(a.every((i, k) => k === 0 || i > a[k - 1]));
  assert.notDeepEqual(a, b, 'two series do not share positions');
  assert.deepEqual(markerIndices([1, null, 3], 0, 1, 10), [0, 2]);
  assert.deepEqual(markerIndices([], 0, 1, 10), []);
});

test('markerPath: every shape is a closed or stroked SVG path around its centre', () => {
  for (const shape of MARKER_SHAPES) {
    const d = markerPath(shape, 50, 40, 4);
    assert.match(d, /^M/, shape);
    const nums = d.match(/-?\d+\.\d+/g).map(Number);
    assert.ok(nums.every((v) => Math.abs(v) < 60), shape);
  }
});

test('markerFor: a series of a sample keeps the sample shape when the figure draws shapes', () => {
  assert.equal(markerFor({ sampleMarker: 'diamond' }, 0, { markers: 'auto' }), 'diamond');
  assert.equal(markerFor({ sampleMarker: 'diamond' }, 0, { markers: 'none' }), null, 'no shapes on curves unless asked');
  assert.equal(markerFor({ sampleMarker: 'diamond', marker: 'star' }, 0, { markers: 'auto' }), 'star', 'the series own choice wins');
});
