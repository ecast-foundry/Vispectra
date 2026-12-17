// What AI assistants read (tools/llms.mjs): current, and every link exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { OUTPUTS, EXAMPLES } from '../../tools/llms.mjs';
import { parseYAML } from '../../src/services/yaml.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('llms.txt, llms-full.txt and docs/operations.md are current (run node tools/llms.mjs if this fails)', () => {
  for (const [file, make] of Object.entries(OUTPUTS)) assert.equal(read(file), make(), `${file}: run node tools/llms.mjs`);
});

test('llms.txt follows the format, links only to files the site serves, and stays small', () => {
  const txt = read('llms.txt');
  assert.match(txt, /^# Vispectra\n\n> /);
  assert.match(txt, /^Base URL: https:\/\/ecast-foundry\.github\.io\/Vispectra\/$/m);
  // An index, read whole by an assistant: a few thousand tokens at most.
  assert.ok(txt.length < 17_000, `llms.txt is ${txt.length} bytes`);
  // H1 once; the rest H2 lists or H3 details.
  assert.equal((txt.match(/^# /gm) || []).length, 1);
  const served = read('.github/workflows/pages.yml');
  for (const [, href] of txt.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^https?:/.test(href)) continue;
    assert.ok(existsSync(new URL(href, root)), `missing: ${href}`);
    assert.ok(served.includes(href.split('/')[0]), `not published: ${href}`);
  }
  for (const page of ['index.html', 'docs.html']) assert.match(read(page), /rel="describedby" href="llms\.txt"/);
});

test('the recipes shown to assistants are valid, and every example is described', () => {
  for (const file of ['llms.txt', 'docs/operations.md']) {
    for (const [, y] of read(file).matchAll(/```yaml\n([\s\S]*?)```/g)) assert.deepEqual(validateRecipe(parseYAML(y)), [], file);
  }
  const files = readdirSync(new URL('examples/recipes/', root)).filter((f) => f.endsWith('.yaml'));
  assert.deepEqual(files.sort(), Object.keys(EXAMPLES).sort());
});
