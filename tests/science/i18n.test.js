// science/i18n.test.js — every scientific string exists in every language
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { t, setLanguage, availableLanguages, localeTable } from '../../src/i18n.js';
import { listOperations, X_UNITS, Y_QUANTITIES } from '../../src/science/index.js';

function sourceFiles(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...sourceFiles(p));
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

function requiredKeys() {
  const ops = listOperations();
  const keys = new Set();
  for (const op of ops) {
    keys.add(`sci.op.${op.id}`);
    keys.add(`sci.op.${op.id}.help`);
    keys.add(`sci.group.${op.id.split('.')[0]}`);
    for (const [name, spec] of Object.entries(op.params)) {
      keys.add(`sci.param.${name}`);
      for (const v of spec.values || []) keys.add(`sci.enum.${v}`);
    }
    for (const o of op.overlays) keys.add(`sci.overlay.${o}`);
  }
  X_UNITS.forEach((u) => keys.add(`sci.unit.${u}`));
  Y_QUANTITIES.forEach((q) => keys.add(`sci.qty.${q}`));
  // Every diagnostic code emitted by the module or the adapter.
  const files = [...sourceFiles('src/science'), 'src/services/pipeline.js'];
  for (const f of files) {
    for (const m of readFileSync(f, 'utf8').matchAll(/'(SCI_[A-Z_]+)'/g)) keys.add(`sci.diag.${m[1]}`);
  }
  return [...keys];
}

for (const lang of availableLanguages()) {
  test(`i18n ${lang}: every scientific key exists`, () => {
    const table = localeTable(lang);
    const missing = requiredKeys().filter((k) => !(k in table));
    assert.deepEqual(missing, []);
  });
}

test('i18n: all languages have the same sci.* keys and the same placeholders', () => {
  const en = localeTable('en');
  const enKeys = Object.keys(en).filter((k) => k.startsWith('sci.')).sort();
  const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const lang of availableLanguages()) {
    const table = localeTable(lang);
    assert.deepEqual(Object.keys(table).filter((k) => k.startsWith('sci.')).sort(), enKeys, `${lang} key set`);
    for (const k of enKeys) assert.equal(ph(table[k]), ph(en[k]), `${lang} ${k} placeholders`);
  }
});

test('t(): interpolation, arrays, fallback to English, visible missing keys', () => {
  setLanguage('es');
  assert.equal(t('sci.diag.SCI_EMPTY_RANGE', { from: 1, to: 2 }), 'No hay datos entre 1 y 2.');
  assert.equal(t('sci.diag.SCI_UNIT_REQUIRED', { expected: ['nm', 'eV'], xUnit: 'x' }).startsWith('Requiere x en nm, eV'), true);
  assert.equal(t('sci.ui.unit_hint', { min: 1 }), 'X va de 1 a {max}: parece {unit}.');
  assert.equal(t('no.such.key'), 'no.such.key');
  setLanguage('en');
});
