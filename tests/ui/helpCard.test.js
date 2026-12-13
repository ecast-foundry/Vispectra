import { test } from 'node:test';
import assert from 'node:assert/strict';
import { helpTextOf } from '../../src/ui/helpCard.js';

test('help text: a locale key first, else the adopted title, else nothing', () => {
  const tr = (k) => ({ help_x: 'Does x.' }[k] || k);
  assert.equal(helpTextOf({ dataset: { help: 'help_x' } }, tr), 'Does x.');
  assert.equal(helpTextOf({ dataset: { help: 'missing_key' } }, tr), '', 'an unknown key is no help');
  assert.equal(helpTextOf({ dataset: { helpText: 'From the title.' } }, tr), 'From the title.');
  assert.equal(helpTextOf({ dataset: {} }, tr), '');
  assert.equal(helpTextOf(null, tr), '');
});
