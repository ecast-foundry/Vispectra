import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory, historySnapshot } from '../../src/ui/history.js';

test('history: record, undo, redo, and a new change drops the redo branch', () => {
  const h = createHistory();
  h.record('a'); h.record('b'); h.record('c');
  assert.equal(h.record('c'), false, 'the same state twice is one step');
  assert.equal(h.undo(), 'b');
  assert.equal(h.undo(), 'a');
  assert.equal(h.undo(), null);
  assert.equal(h.redo(), 'b');
  h.record('d');
  assert.equal(h.canRedo(), false);
  assert.equal(h.undo(), 'b');
});

test('history: keeps the last `limit` steps; reset starts over', () => {
  const h = createHistory({ limit: 3 });
  for (const s of ['1', '2', '3', '4', '5']) h.record(s);
  assert.equal(h.size, 3);
  assert.equal(h.undo(), '4');
  assert.equal(h.undo(), '3');
  assert.equal(h.undo(), null);
  h.reset('x');
  assert.equal(h.canUndo(), false);
  assert.equal(h.size, 1);
});

test('historySnapshot leaves the zoom out', () => {
  assert.equal(historySnapshot({ a: 1, view: { minX: 1 } }), historySnapshot({ a: 1, view: { minX: 2 } }));
  assert.notEqual(historySnapshot({ a: 1 }), historySnapshot({ a: 2 }));
});
