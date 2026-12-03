import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deduplicateColumns } from '../../src/services/columns.js';

test('deduplicateColumns: identical columns', () => {
  const cols = [[1, 2, 3], [1, 2, 3], [4, 5, 6]];
  const { unique, originalIndices } = deduplicateColumns(cols);
  assert.equal(unique.length, 2);
  assert.deepEqual(originalIndices, [0, 2]);
});

test('deduplicateColumns: distinct columns', () => {
  const cols = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  const { unique } = deduplicateColumns(cols);
  assert.equal(unique.length, 3);
});

test('deduplicateColumns: within epsilon', () => {
  const cols = [[1.0, 2.0], [1.0000001, 2.0000001]];
  const { unique } = deduplicateColumns(cols, 1e-6);
  assert.equal(unique.length, 1);
});

test('deduplicateColumns: null === null', () => {
  const cols = [[1, null, 3], [1, null, 3]];
  const { unique } = deduplicateColumns(cols);
  assert.equal(unique.length, 1);
});

test('deduplicateColumns: null !== number', () => {
  const cols = [[1, null, 3], [1, 2, 3]];
  const { unique } = deduplicateColumns(cols);
  assert.equal(unique.length, 2);
});

test('deduplicateColumns: different lengths never duplicate', () => {
  const cols = [[1, 2], [1, 2, 3]];
  const { unique } = deduplicateColumns(cols);
  assert.equal(unique.length, 2);
});

test('deduplicateColumns: empty input', () => {
  const { unique, originalIndices } = deduplicateColumns([]);
  assert.deepEqual(unique, []);
  assert.deepEqual(originalIndices, []);
});

// ── columnProfile ──
import { columnProfile, isUninformative } from '../../src/services/columns.js';

test('columnProfile: empty, sparse, constant, flag, index, data', () => {
  const n = 601;
  const fill = (f) => Array.from({ length: n }, (_, i) => f(i));
  assert.equal(columnProfile(fill(() => null)).kind, 'empty');
  assert.equal(columnProfile(fill((i) => (i === n - 1 ? -1 : null))).kind, 'sparse');
  assert.equal(columnProfile(fill(() => 0)).kind, 'constant');
  assert.equal(columnProfile(fill((i) => (i === n - 1 ? -1 : 0))).kind, 'flag'); // Cary "Visible"
  assert.equal(columnProfile(fill((i) => i + 1)).kind, 'index');
  assert.equal(columnProfile(fill((i) => 800 - i)).kind, 'index'); // 1 nm grid looks like an index too
  assert.equal(columnProfile(fill((i) => Math.sin(i / 30))).kind, 'data');
  assert.equal(columnProfile(fill((i) => 200 + i * 0.5)).kind, 'data');
  // A real spectrum that is flat with a few points off is not a flag at 2 %.
  assert.equal(columnProfile(fill((i) => (i < 15 ? i : 0))).kind, 'data');
  assert.ok(isUninformative({ kind: 'flag' }) && !isUninformative({ kind: 'index' }));
});
