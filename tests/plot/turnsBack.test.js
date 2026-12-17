// plot/index.js turnsBack: an X that goes and comes back is drawn in the
// order of the rows; a spectrum, noisy or uneven, is drawn sorted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { turnsBack } from '../../src/plot/index.js';

const pts = (xs) => xs.map((x) => ({ x }));

test('a voltammogram turns back; a spectrum, either direction or with jitter, does not', () => {
  const up = Array.from({ length: 101 }, (_, i) => i / 100);
  assert.equal(turnsBack(pts([...up, ...up.slice(0, -1).reverse()])), true);
  assert.equal(turnsBack(pts(up)), false);
  assert.equal(turnsBack(pts([...up].reverse())), false);
  // Steps back of 2 % of the range (an uneven grid, a noisy Nyquist arc).
  assert.equal(turnsBack(pts(up.map((x, i) => x + (i % 2 ? -0.02 : 0)))), false);
  assert.equal(turnsBack(pts([1, 1, 1])), false);
});
