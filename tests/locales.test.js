// A key written twice in a locale file: the later one silently wins, so
// one of the two texts is never seen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('no locale file has a key twice', () => {
  for (const f of readdirSync(new URL('../locales/', import.meta.url)).filter((n) => n.endsWith('.js'))) {
    const text = readFileSync(new URL(`../locales/${f}`, import.meta.url), 'utf8');
    const seen = new Map(), twice = [];
    for (const m of text.matchAll(/^\s*(?:'([^']+)'|"([^"]+)"|([A-Za-z_][\w]*))\s*:/gm)) {
      const k = m[1] ?? m[2] ?? m[3];
      if (seen.has(k)) twice.push(k); else seen.set(k, true);
    }
    assert.deepEqual(twice, [], f);
  }
});
