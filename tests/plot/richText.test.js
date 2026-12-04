// plot/richText.test.js — superscripts written with ^ in labels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSuperscripts } from '../../src/plot/richText.js';

test('parseSuperscripts: powers of ten, grouped exponents, plain text untouched', () => {
  assert.deepEqual(parseSuperscripts('y = 2·x'), [{ text: 'y = 2·x' }]);
  assert.deepEqual(parseSuperscripts('8.6×10^−8·e^(0.04·x)'), [
    { text: '8.6×10' }, { sup: [{ text: '−8' }] }, { text: '·e' }, { sup: [{ text: '0.04·x' }] },
  ]);
  assert.deepEqual(parseSuperscripts('x^2 + x^b'), [{ text: 'x' }, { sup: [{ text: '2' }] }, { text: ' + x' }, { sup: [{ text: 'b' }] }]);
  assert.deepEqual(parseSuperscripts('e^(1.2×10^−5·x)')[1], { sup: [{ text: '1.2×10' }, { sup: [{ text: '−5' }] }, { text: '·x' }] });
  assert.deepEqual(parseSuperscripts('a ^ b'), [{ text: 'a ^ b' }], 'a lone caret stays');
});
