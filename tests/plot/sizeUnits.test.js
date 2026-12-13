import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pxToUnit, unitToPx, scaleTextSizes, resolveSizes, CM_TO_PX } from '../../src/plot/sizes.js';

test('frame sizes convert between px, cm and inches', () => {
  assert.equal(pxToUnit(Math.round(8.5 * CM_TO_PX), 'cm'), 8.5);
  assert.equal(unitToPx(8.5, 'cm'), 321);
  assert.equal(unitToPx(3.5, 'in'), 336);
  assert.equal(pxToUnit(336, 'in'), 3.5);
  assert.equal(pxToUnit(800.4, 'px'), 800);
  assert.ok(Number.isNaN(unitToPx('abc', 'cm')));
});

test('one base size scales every text size and keeps their proportions', () => {
  const s = scaleTextSizes({}, 18);
  const d = resolveSizes({});
  assert.equal(s.tick, 18);
  assert.equal(s.label, d.label * 2);
  assert.equal(s.title, d.title * 2);
  assert.equal(s.axis, d.axis, 'line width stays');
  assert.equal(s.tickLength, d.tickLength, 'tick length stays');
  assert.deepEqual(scaleTextSizes(d, 'x'), d);
});
