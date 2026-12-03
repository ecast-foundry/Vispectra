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

// --- Row numbers with holes, and which column is X ---

import { guessXColumn, isMonotonic } from '../../src/services/columns.js';

test('columnProfile: row numbers stay an index with empty rows in between', () => {
  const col = Array.from({ length: 50 }, (_, i) => (i === 13 || i === 14 ? null : i + 1));
  assert.equal(columnProfile(col).kind, 'index');
  // Integers that do not follow the row are data.
  assert.equal(columnProfile(Array.from({ length: 50 }, (_, i) => (i === 13 ? null : 2 * i))).kind, 'data');
});

test('guessXColumn: an x-like name beats a row number; shape decides without names', () => {
  const n = 60;
  const rows = Array.from({ length: n }, (_, i) => i + 1);
  const nm = Array.from({ length: n }, (_, i) => 300 + i);          // whole nm: looks like an index
  const y = Array.from({ length: n }, (_, i) => Math.sin(i / 5));
  assert.equal(guessXColumn([rows, nm, y], { 0: 'No.', 1: 'Wavelength' }), 1);
  assert.equal(guessXColumn([rows, nm.map((v) => v + 0.5), y]), 1);   // not a row number
  assert.equal(guessXColumn([y, nm.map((v) => v * 1.5)]), 1);          // first column not monotonic
  assert.equal(guessXColumn([nm, y]), 0);
  assert.equal(guessXColumn([rows, nm, y], {}, new Set([1])), 0);
  assert.ok(isMonotonic([3, null, 2, 1]) && !isMonotonic([1, 3, 2]));
});
