// The web pages' Content-Security-Policy is current (tools/csp.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES, metaFor, DOWNLOAD_HOSTS } from '../../tools/csp.mjs';

test('each page carries its policy, with the hashes of its inline scripts (run node tools/csp.mjs if this fails)', () => {
  for (const page of PAGES) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    assert.ok(html.includes(metaFor(html)), `${page}: run node tools/csp.mjs`);
    // Nothing inline but the scripts hashed: no handlers in the markup.
    assert.doesNotMatch(html, /\son[a-z]+="/, `${page}: an inline handler`);
  }
  // Downloads only from https repositories.
  assert.ok(DOWNLOAD_HOSTS.every((h) => h.startsWith('https://')));
});
