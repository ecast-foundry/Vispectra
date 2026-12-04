// services/yaml.test.js — the small YAML reader and writer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseYAML, stringifyYAML } from '../../src/services/yaml.js';

test('quoted strings: escapes in double quotes, doubled quotes in single quotes', () => {
  const back = parseYAML(stringifyYAML({ a: 'two\nlines', b: 'say "hi"', c: 'back\\slash: x' }));
  assert.deepEqual(back, { a: 'two\nlines', b: 'say "hi"', c: 'back\\slash: x' });
  assert.equal(parseYAML("d: 'it''s'").d, "it's");
});

test('a quoted list item with ": " inside stays a string', () => {
  assert.deepEqual(parseYAML(`notes:\n  - 'DRX: uno'\n  - "b: \\"dos\\""\n  - k: v\n  - plain\n`), { notes: ['DRX: uno', 'b: "dos"', { k: 'v' }, 'plain'] });
});
