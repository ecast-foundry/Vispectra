import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLS, symbolOf, stageOf, numberTable } from '../../src/ui/elements.js';
import { menuGroups } from '../../src/ui/sciencePanel.js';

const ids = menuGroups().flatMap(([, list]) => list);

test('every registered operation has its own curated symbol', () => {
  for (const id of ids) assert.ok(SYMBOLS[id], `no symbol for ${id}`);
  const symbols = ids.map(symbolOf);
  assert.equal(new Set(symbols).size, symbols.length, 'symbols repeat');
  for (const s of symbols) assert.match(s, /^[A-Z][a-z0-9]$/);
});

test('an unknown operation still gets two letters', () => {
  assert.equal(symbolOf('future.thing'), 'Ft');
  assert.equal(symbolOf('x'), 'X');
});

test('stageOf follows the stage order', () => {
  assert.equal(stageOf('baseline.arpls'), 'clean');
  assert.equal(stageOf('normalize.max'), 'scale');
  assert.equal(stageOf('peaks.find'), 'measure');
  assert.equal(stageOf('kinetics.zero_order'), 'series');
  assert.equal(stageOf('convert.axis'), 'prepare');
  assert.equal(stageOf('nope.op'), null);
});

test('numbers run 1..n in stage order, one per operation', () => {
  const numbers = numberTable(menuGroups());
  assert.equal(numbers.size, ids.length);
  assert.deepEqual([...numbers.values()].sort((a, b) => a - b), ids.map((_, i) => i + 1));
  assert.ok(numbers.get('convert.axis') < numbers.get('smooth.savgol'));
  assert.ok(numbers.get('smooth.savgol') < numbers.get('normalize.max'));
  assert.ok(numbers.get('peaks.find') < numbers.get('series.svd'));
});
