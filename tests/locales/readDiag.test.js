// Every code the readers emit (compiler/, formats/, main.js) is said in
// words in every language, and every diagnostic uses one of the three
// severities the panels know.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readDiagText, PARSER_CODES } from '../../src/services/readDiag.js';

const ROOT = new URL('../../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, ROOT), 'utf8');
const jsIn = (dir) => fs.readdirSync(new URL(dir, ROOT)).filter((f) => f.endsWith('.js')).map((f) => path.posix.join(dir, f));
const SOURCES = [...jsIn('src/compiler/'), ...jsIn('src/formats/'), 'src/main.js'];

function emitted() {
  const codes = new Set();
  for (const f of SOURCES) {
    const s = read(f);
    for (const m of s.matchAll(/code: ['"]([A-Z][A-Z0-9_]{3,})['"]/g)) codes.add(m[1]);
    for (const m of s.matchAll(/\b(?:warn|fail)\(['"]([A-Z][A-Z0-9_]{3,})['"]/g)) codes.add(m[1]);
  }
  return [...codes].sort();
}

const LANGS = ['en', 'es', 'pt'];
const tables = Object.fromEntries(await Promise.all(LANGS.map(async (l) => [l, (await import(`../../locales/${l}.js`)).default])));

test('each code a reader emits has words in every language', () => {
  const codes = emitted();
  assert.ok(codes.length > 40, `${codes.length} codes found`);
  for (const l of LANGS) {
    const has = (k) => k in tables[l];
    const missing = codes.filter((c) => !PARSER_CODES.includes(c) && !has(`read.diag.${c}`) && !has(`read_error.${c}`));
    assert.deepEqual(missing, [], `${l}: ${missing.join(', ')}`);
  }
  for (const c of PARSER_CODES) assert.ok(codes.includes(c), `${c} is no longer emitted`);
  // The same keys in every language.
  const keys = (l) => Object.keys(tables[l]).filter((k) => /^read\.(diag|reason|policy)\./.test(k)).sort();
  assert.deepEqual(keys('es'), keys('en'));
  assert.deepEqual(keys('pt'), keys('en'));
});

test('the words fill every placeholder, rows and columns counted from 1', () => {
  for (const l of LANGS) {
    const tb = tables[l];
    const t = (k, p = {}) => String(tb[k]).replace(/\{(\w+)\}/g, (m, n) => (p[n] !== undefined ? String(p[n]) : m));
    const has = (k) => k in tb;
    const params = { index: 4, column: 1, value: 'abc', expected: 3, got: 2, gaps: 2, total: 9, sampled: 9, uniqueCount: 2, commas: 70, max: 64, declared: 10, read: 8, failed: 1, checks: 5, title: 'T', form: 'PEAKTABLE', sheet: 'S', sheets: 2, others: 'B', encoding: 'windows-1252', withTrailing: 1, withoutTrailing: 2, policy: 'trim', pattern: 'n,n', structure: 'n', reason: 'VERIFY_FAILED', example: '17/12/2026', n: 3, proposed: 'thousands', written: '--', part: 'DataSet/Data', count: 2, needed: 8736, have: 7000 };
    for (const c of emitted()) {
      const s = readDiagText({ code: c, params }, { t, has, name: 'f.csv' });
      assert.doesNotMatch(s, /\{\w+\}/, `${l} ${c}: ${s}`);
      assert.notEqual(s, c, `${l} ${c} has no words`);
    }
    for (const r of ['SEMANTIC_COUNT_MISMATCH', 'INVALID_NUMERIC_VALUE', 'VALUE_IN_EMPTY_COLUMN', 'EXPECTED_COMMA', 'PARSE_FAILED', 'VERIFY_FAILED']) {
      const s = readDiagText({ code: 'ROW_SKIPPED', params: { index: 4, reason: r } }, { t, has });
      assert.match(s, /5/, s);
      assert.doesNotMatch(s, /[A-Z]{3,}_[A-Z]/, `${l} ${r}: ${s}`);
    }
  }
  assert.equal(readDiagText({ code: 'NOT_A_CODE' }, { t: (k) => k, has: () => false }), 'NOT_A_CODE');
});

test('diagnostics use info, warn or error (what the panels filter on)', () => {
  const files = [...SOURCES, ...jsIn('src/services/'), ...jsIn('src/science/')];
  for (const f of files) assert.doesNotMatch(read(f), /severity: ['"]warning['"]/, f);
});
