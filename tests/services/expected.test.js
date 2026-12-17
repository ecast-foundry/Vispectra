import { test } from 'node:test';
import assert from 'node:assert/strict';

test('folders: names with their folder, matched by path, then by name, then by SHA-256', async () => {
  const { matchExpected, isExpectedName, globTakes, cleanPath, pathOf } = await import('../../src/services/expected.js');
  assert.equal(cleanPath('/deposit\\drs/./../blanco.csv'), 'deposit/drs/blanco.csv');
  assert.equal(pathOf({ name: 'a.csv', path: '/x/a.csv' }), 'x/a.csv');
  assert.equal(pathOf({ name: 'a.csv' }), 'a.csv');
  // Two blanks with the same name in two folders: each goes to its own.
  const expected = [{ name: 'drs/blanco.csv' }, { name: 'xrd/blanco.csv' }, { match: 'drs/m_*.csv' }];
  const got = [
    { name: 'blanco.csv', path: 'deposit/xrd/blanco.csv', size: 1 },
    { name: 'm_01.csv', path: 'deposit/drs/m_01.csv', size: 1 },
    { name: 'blanco.csv', path: 'deposit/drs/blanco.csv', size: 1 },
    { name: 'm_02.csv', path: 'deposit/xrd/m_02.csv', size: 1 },
  ];
  const m = matchExpected(expected, got);
  assert.equal(m.entries[0].files[0].index, 2);
  assert.equal(m.entries[1].files[0].index, 0);
  assert.deepEqual(m.entries[2].files.map((f) => f.index), [1]);
  assert.deepEqual(m.extra, ['m_02.csv']);
  // A file downloaded on its own (no folder) is still found by its name.
  const alone = matchExpected([{ name: 'drs/blanco.csv' }], [{ name: 'blanco.csv', size: 1 }]);
  assert.ok(alone.complete);
  assert.ok(isExpectedName(expected, 'blanco.csv', 'z/drs/blanco.csv'));
  assert.ok(globTakes('drs/*.csv', 'a.csv', 'top/drs/a.csv'));
  assert.ok(!globTakes('drs/*.csv', 'a.csv', 'top/xrd/a.csv'));
  assert.ok(globTakes('*.csv', 'a.csv', 'top/xrd/a.csv'));
});
