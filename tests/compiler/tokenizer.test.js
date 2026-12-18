// compiler/tokenizer.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '../../src/compiler/tokenizer.js';

test('tokenize: simple number', () => {
  const t = tokenize('42');
  assert.equal(t.length, 1);
  assert.equal(t[0].type, 'number');
  assert.equal(t[0].value, 42);
  assert.equal(t[0].hasDot, false);
});

test('tokenize: decimal number', () => {
  const t = tokenize('3.14');
  assert.equal(t[0].value, 3.14);
  assert.equal(t[0].hasDot, true);
});

test('tokenize: leading dot', () => {
  const t = tokenize('.5');
  assert.equal(t[0].type, 'number');
  assert.equal(t[0].value, 0.5);
  assert.equal(t[0].hasDot, true);
});

test('tokenize: signed with exponent', () => {
  const t = tokenize('-1.5e-3');
  assert.equal(t[0].value, -0.0015);
  assert.equal(t[0].hasDot, true);
});

test('tokenize: incomplete exponent falls back to separator', () => {
  const t = tokenize('1e 5');
  assert.equal(t.length, 3);
  assert.equal(t[0].type, 'number');
  assert.equal(t[0].value, 1);
  assert.equal(t[1].type, 'separator');
  assert.equal(t[1].raw, 'e ');
  assert.equal(t[2].type, 'number');
  assert.equal(t[2].value, 5);
});

test('tokenize: comma tokens', () => {
  const t = tokenize('1,2,3');
  assert.equal(t.length, 5);
  assert.equal(t[1].type, 'comma');
  assert.equal(t[3].type, 'comma');
});

test('tokenize: blanks between commas are one empty cell (R116)', () => {
  const t = tokenize('1, ,3');
  assert.deepEqual(t.map((k) => k.type), ['number', 'comma', 'gap', 'comma', 'number']);
});

// --- R12: blanks after a comma belong to the comma ---

test('tokenize: blanks after a comma are absorbed and the comma is marked spaced', () => {
  const t = tokenize('9.995e+3, 5.292e+1,\t-9.976e+0');
  assert.deepEqual(t.map((k) => k.type), ['number', 'comma', 'number', 'comma', 'number']);
  assert.equal(t[1].spaced, true);
  assert.equal(t[3].spaced, true);
  assert.equal(tokenize('1,5')[1].spaced, false);
});

test('tokenize: blanks between two commas stay an empty slot, and the comma separates', () => {
  const t = tokenize('1, ,3');
  assert.equal(t[1].spaced, true);
  assert.equal(t[2].type, 'gap');
  assert.equal(t[2].written, false);
});

test('tokenize: empty cells between tabs or semicolons, and written missing values (R116)', () => {
  assert.deepEqual(tokenize('1\t\t3').map((k) => k.type), ['number', 'separator', 'gap', 'separator', 'number']);
  assert.deepEqual(tokenize('1;--;3').map((k) => [k.type, k.raw]), [['number', '1'], ['separator', ';'], ['gap', '--'], ['separator', ';'], ['number', '3']]);
  assert.deepEqual(tokenize('1;NaN;NaN').map((k) => k.type), ['number', 'separator', 'gap', 'separator', 'gap']);
  // Not cells: aligned blanks, a word, trailing padding.
  assert.deepEqual(tokenize('1    3').map((k) => k.type), ['number', 'separator', 'number']);
  assert.deepEqual(tokenize('1\tVis\t3').map((k) => k.type), ['number', 'separator', 'number']);
  assert.deepEqual(tokenize('1;2;;;;').map((k) => k.type), ['number', 'separator', 'number', 'separator']);
});

// --- R112: digits inside a word are text ---

test('tokenize: digits inside a word are not numbers', () => {
  for (const word of ['Diesel_DE80_1', 'p0A1', 'H2O', 'Column_0', 'e549.0', 'Cs2NaCrF6']) {
    const t = tokenize(word);
    assert.deepEqual(t.map((k) => k.type), ['separator'], word);
  }
  const t = tokenize('Abs Diesel_DE80_1;400;0.5');
  assert.deepEqual(t.filter((k) => k.type === 'number').map((k) => k.value), [400, 0.5]);
});

test('tokenize: numbers after symbols and blanks still start, exponents still bind', () => {
  assert.deepEqual(tokenize('T=25C').filter((k) => k.type === 'number').map((k) => k.value), [25]);
  assert.deepEqual(tokenize('(nm) 400').filter((k) => k.type === 'number').map((k) => k.value), [400]);
  assert.deepEqual(tokenize('8.9E-4;1e5').filter((k) => k.type === 'number').map((k) => k.value), [8.9e-4, 1e5]);
});
