import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legendPlaceAt, placeNear } from '../../src/plot/directEdit.js';

test('a dragged legend goes to the nearest place', () => {
  assert.equal(legendPlaceAt(0.1, 0.1), 'top-left');
  assert.equal(legendPlaceAt(0.9, 0.2), 'top-right');
  assert.equal(legendPlaceAt(0.2, 0.8), 'bottom-left');
  assert.equal(legendPlaceAt(0.7, 0.9), 'bottom-right');
  assert.equal(legendPlaceAt(1.1, 0.5), 'right');
  assert.equal(legendPlaceAt(0.5, 1.1), 'bottom');
});

test('the curve editor stays inside the window', () => {
  // Room right and below: beside the click.
  assert.deepEqual(placeNear(100, 100, 240, 200, 1440, 900), { left: 112, top: 112 });
  // Near the right edge: flipped to the left.
  assert.equal(placeNear(1400, 100, 240, 200, 1440, 900).left, 1400 - 12 - 240);
  // Near the bottom: flipped above.
  assert.equal(placeNear(100, 850, 240, 200, 1440, 900).top, 850 - 12 - 200);
  // A window smaller than the box: pinned to the margin, never negative.
  assert.deepEqual(placeNear(50, 50, 240, 200, 200, 150), { left: 8, top: 8 });
});
