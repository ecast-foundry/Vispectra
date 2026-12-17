// What Vispectra carries from others (libraries, fonts) is listed with
// its version, licence and SHA-256, and the files are the ones listed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const files = (dir, re) => fs.readdirSync(dir, { recursive: true }).filter((n) => re.test(n)).map((n) => n.split(path.sep).join('/')).sort();

/** Each file named in a README next to a SHA-256 (a table row, or `sum  name`). */
function listed(readme) {
  const out = new Map();
  for (const line of fs.readFileSync(readme, 'utf8').split('\n')) {
    const sum = /\b([0-9a-f]{64})\b/.exec(line)?.[1];
    if (!sum) continue;
    const name = /^\|\s*`([^`]+)`/.exec(line)?.[1] || /^[0-9a-f]{64}\s+(\S+)$/.exec(line.trim())?.[1];
    if (name) out.set(name, sum);
  }
  return out;
}

for (const [dir, re] of [['assets/vendor', /\.(m?js)$/], ['assets/fonts/pdf', /\.ttf$/], ['assets/fonts', /^[^/]+\.woff2$/]]) {
  test(`${dir}: every file listed with its SHA-256, and the sums match`, () => {
    const abs = path.join(ROOT, dir);
    const list = listed(path.join(abs, 'README.md'));
    const have = files(abs, re);
    assert.ok(have.length > 0);
    assert.deepEqual([...list.keys()].sort(), have, 'listed = present');
    for (const f of have) assert.equal(sha(path.join(abs, f)), list.get(f), `${dir}/${f}: its SHA-256 is not the one listed`);
  });
}

test('every font carries its licence', () => {
  const fonts = path.join(ROOT, 'assets/fonts');
  for (const d of fs.readdirSync(path.join(fonts, 'pdf'), { withFileTypes: true }).filter((e) => e.isDirectory())) {
    assert.match(fs.readFileSync(path.join(fonts, 'pdf', d.name, 'OFL.txt'), 'utf8'), /SIL Open Font License, Version 1\.1/, d.name);
  }
  assert.match(fs.readFileSync(path.join(fonts, 'OFL-Archivo.txt'), 'utf8'), /^Copyright 2020 The Archivo Project Authors[\s\S]*SIL Open Font License, Version 1\.1/);
});
