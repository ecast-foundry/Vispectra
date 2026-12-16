// The search of Ctrl+K: an operation is found by the number, the symbol
// or the name its tile shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fold, scoreEntry, searchEntries } from '../../src/ui/commandPalette.js';

const OPS = [
  { key: 'smooth.savgol', number: 9, symbol: 'Sg', name: 'Savitzky–Golay', help: 'Suaviza con un polinomio local', keywords: 'smooth.savgol' },
  { key: 'baseline.asls', number: 15, symbol: 'As', name: 'AsLS', help: 'Línea base por mínimos cuadrados asimétricos', keywords: 'baseline.asls' },
  { key: 'baseline.arpls', number: 16, symbol: 'Ar', name: 'arPLS (recomendado)', help: 'Línea base', keywords: 'baseline.arpls' },
  { key: 'optical.tauc', number: 30, symbol: 'Tc', name: 'Tauc: brecha de energía', help: 'Band gap', keywords: 'optical.tauc' },
  { key: 'series.isosbestic', number: 45, symbol: 'Is', name: 'Puntos isosbésticos', help: 'Donde las curvas se cruzan', keywords: 'series.isosbestic' },
  { key: 'open', name: 'Abrir archivo', keywords: 'open file' },
];
const keys = (q) => searchEntries(q, OPS).map((e) => e.key);

test('a number finds its tile, and only it', () => {
  assert.deepEqual(keys('16'), ['baseline.arpls']);
  assert.deepEqual(keys('99'), []);
});

test('a symbol finds its tile first, in either case', () => {
  assert.equal(keys('Ar')[0], 'baseline.arpls');
  assert.equal(keys('ar')[0], 'baseline.arpls');
  assert.equal(keys('sg')[0], 'smooth.savgol');
  assert.equal(keys('As')[0], 'baseline.asls');
});

test('names match by their start, a word, the id\'s English words, then anywhere; accents do not matter', () => {
  assert.equal(keys('savit')[0], 'smooth.savgol');
  assert.equal(keys('isosbestico')[0], 'series.isosbestic');
  assert.equal(keys('golay')[0], 'smooth.savgol');
  assert.equal(keys('baseline')[0], 'baseline.asls');
  assert.equal(keys('smooth')[0], 'smooth.savgol');
  assert.equal(keys('abrir')[0], 'open');
  assert.equal(keys('energia')[0], 'optical.tauc');
});

test('several words each start a word; the name of the family finds its members first', () => {
  const withFamily = [...OPS, { key: 'optical.tauc_baseline_corrected', number: 34, symbol: 'Tb', name: 'Tauc con línea base sub-gap', keywords: '' }]
    .map((e) => (e.key.startsWith('baseline.') ? { ...e, family: 'Línea base Baseline Limpiar' } : e));
  const found = searchEntries('linea base', withFamily).map((e) => e.key);
  assert.deepEqual(found, ['baseline.asls', 'baseline.arpls', 'optical.tauc_baseline_corrected']);
  assert.equal(searchEntries('puntos iso', OPS)[0].key, 'series.isosbestic');
});

test('loose letters in order still find a name; nonsense finds nothing', () => {
  assert.equal(keys('svtzk')[0], 'smooth.savgol');
  assert.deepEqual(keys('qqqqzz'), []);
});

test('an empty query lists the table in order', () => {
  assert.deepEqual(keys('').slice(0, 3), ['smooth.savgol', 'baseline.asls', 'baseline.arpls']);
  assert.equal(fold('  Señal ÁRBOL '), 'senal arbol');
  assert.equal(scoreEntry('', OPS[0]), 0);
});
