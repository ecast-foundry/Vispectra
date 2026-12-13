import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinchAxes, pinchEdges, isDoubleTap } from '../../src/plot/touchGestures.js';

test('a pinch across zooms X, up and down Y, slanted both', () => {
  assert.equal(pinchAxes(200, 20), 'x');
  assert.equal(pinchAxes(-30, 180), 'y');
  assert.equal(pinchAxes(100, 90), 'xy');
});

test('spreading the fingers to twice the distance halves the view around them', () => {
  const edges = { left: 0, right: 400, top: 0, bottom: 200 };
  const m = { x: 100, y: 100 };
  const e = pinchEdges(edges, m, m, 2, 1);
  assert.deepEqual(e, { left: 50, right: 250, top: 0, bottom: 200 });
  // Moving the midpoint without spreading pans.
  const p = pinchEdges(edges, { x: 100, y: 100 }, { x: 150, y: 90 }, 1, 1);
  assert.deepEqual(p, { left: -50, right: 350, top: 10, bottom: 210 });
});

test('double tap: close in time and place', () => {
  assert.ok(isDoubleTap({ t: 0, x: 10, y: 10 }, { t: 250, x: 20, y: 15 }));
  assert.ok(!isDoubleTap({ t: 0, x: 10, y: 10 }, { t: 500, x: 10, y: 10 }));
  assert.ok(!isDoubleTap({ t: 0, x: 10, y: 10 }, { t: 100, x: 90, y: 10 }));
  assert.ok(!isDoubleTap(null, { t: 0, x: 0, y: 0 }));
});

test('the x reading shows the decimals one screen pixel resolves', async () => {
  const { formatReading } = await import('../../src/plot/interaction.js');
  assert.equal(formatReading(412.3456, 200, 800, 640), '412.3');
  assert.equal(formatReading(0.041234, 0, 0.1, 500), '0.0412');
  assert.equal(formatReading(1500, 0, 3000, 300), '1500');
  assert.equal(formatReading(2.5e-7, 0, 1e-6, 400), '2.500e-7');
});

test('two fingers moving together pan without zooming; spreading them zooms', async () => {
  const { pinchLock } = await import('../../src/plot/touchGestures.js');
  assert.equal(pinchLock(null, 1.03, 5), null, 'undecided at first');
  assert.equal(pinchLock(null, 1.05, 30), 'pan', 'travel first: a pan');
  assert.equal(pinchLock('pan', 1.2, 80), 'pan', 'a pan stays a pan with some wobble');
  assert.equal(pinchLock('pan', 1.5, 80), 'zoom', 'a clear spread becomes a zoom');
  assert.equal(pinchLock(null, 1.2, 3), 'zoom', 'spread first: a zoom');
  assert.equal(pinchLock(null, 0.8, 3), 'zoom', 'pinching in too');
  assert.equal(pinchLock('zoom', 1, 200), 'zoom');
});
