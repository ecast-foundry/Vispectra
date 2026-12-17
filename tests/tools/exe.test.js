// The single executable (tools/build-exe.mjs): what it reads comes from
// the files put inside it, and what it writes is written whole.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { embedded, writeWhole } from '../../src/cli/common.js';

test('inside the executable the embedded files are used; outside, the repository', () => {
  assert.equal(embedded('llms.txt'), null);
  globalThis.__VISPECTRA_FILES = { 'llms.txt': '/$bunfs/root/llms.txt' };
  try { assert.equal(embedded('llms.txt'), '/$bunfs/root/llms.txt'); } finally { delete globalThis.__VISPECTRA_FILES; }
  const build = fs.readFileSync(new URL('../../tools/build-exe.mjs', import.meta.url), 'utf8');
  for (const name of ['docs/operations.md', 'docs/recipe-keys.md', 'llms.txt', 'fonts/']) assert.ok(build.includes(`'${name}`) || build.includes(`\`${name}`), name);
});

test('a file written whole: text, bytes, a view into a larger buffer', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-exe-'));
  try {
    writeWhole(path.join(dir, 'a.txt'), 'Eg ≈ 3.0 eV');
    assert.equal(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8'), 'Eg ≈ 3.0 eV');
    const big = new Uint8Array([9, 1, 2, 3, 9]);
    writeWhole(path.join(dir, 'b.bin'), big.subarray(1, 4));
    assert.deepEqual([...fs.readFileSync(path.join(dir, 'b.bin'))], [1, 2, 3]);
    writeWhole(path.join(dir, 'b.bin'), new Uint8Array([7]));
    assert.deepEqual([...fs.readFileSync(path.join(dir, 'b.bin'))], [7], 'replaced, not appended');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
