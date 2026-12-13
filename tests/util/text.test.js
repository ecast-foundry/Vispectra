import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, toNumber, clamp } from '../../src/util/text.js';

test('escapeHtml: text and both quote kinds', () => {
  assert.equal(escapeHtml(`a<b>&"c"'d'`), 'a&lt;b&gt;&amp;&quot;c&quot;&#39;d&#39;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(3.5), '3.5');
});

test('toNumber: a missing cell is NaN, never 0', () => {
  assert.ok(Number.isNaN(toNumber(null)));
  assert.ok(Number.isNaN(toNumber(undefined)));
  assert.ok(Number.isNaN(toNumber('')));
  assert.equal(toNumber(0), 0);
  assert.equal(toNumber('2.5'), 2.5);
});

test('clamp: inside, outside, and not a number', () => {
  assert.equal(clamp(5, 1, 10), 5);
  assert.equal(clamp(-3, 1, 10), 1);
  assert.equal(clamp(42, 1, 10), 10);
  assert.equal(clamp(NaN, 200, 3000, 800), 800);
  assert.equal(clamp(Infinity, 1, 10, 7), 7);
});
