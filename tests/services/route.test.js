// Which recipe for each file (services/route.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeFiles, configForFile, rangeFit } from '../../src/services/route.js';

const recipes = [
  { id: 'xrd', files: [{ match: '*_xrd.csv' }], expect: { x_range: [5, 90] } },
  { id: 'raman', files: [{ match: '*_raman.*' }, { name: 'especial.csv' }], expect: { x_range: [100, 3500] } },
  { id: 'uv', files: [{ match: '*.csv' }], expect: { x_range: [190, 1100] } },
];

test('by name, then by the most specific pattern', () => {
  const r = routeFiles(recipes, [{ name: 'especial.csv' }, { name: 'm01_xrd.csv' }, { name: 'M02_RAMAN.txt' }, { name: 'otro.csv' }]);
  assert.deepEqual(r.map((x) => [x.recipe, x.by]), [['raman', 'name'], ['xrd', 'pattern'], ['raman', 'pattern'], ['uv', 'pattern']]);
});

test('a name that says nothing: by content; two that fit alike: a question', () => {
  const r = routeFiles(recipes, [
    { name: 'datos1.txt', x: [10, 80] },          // 2θ
    { name: 'datos2.txt', x: [200, 800] },        // nm: UV fits better than Raman
    { name: 'datos3.txt', x: [5000, 6000] },      // nothing fits
    { name: 'datos4.txt' },                       // not read
  ]);
  assert.deepEqual(r.map((x) => [x.recipe, x.by]), [['xrd', 'content'], ['uv', 'content'], [null, null], [null, null]]);
  const tie = routeFiles([{ id: 'a', expect: { x_range: [0, 100] } }, { id: 'b', expect: { x_range: [0, 100] } }], [{ name: 'x.dat', x: [10, 90] }]);
  assert.equal(tie[0].recipe, null);
  assert.deepEqual(tie[0].candidates, ['a', 'b']);
  // Two patterns alike: a question.
  const same = routeFiles([{ id: 'a', files: [{ match: 'm*.csv' }] }, { id: 'b', files: [{ match: 'm*.csv' }] }], [{ name: 'm1.csv' }]);
  assert.deepEqual(same[0].candidates, ['a', 'b']);
  // One recipe: every file.
  assert.equal(routeFiles([{ id: 'only' }], [{ name: 'z.dat' }])[0].by, 'only');
  assert.ok(Math.abs(rangeFit([0, 100], [50, 150]).ofFile - 0.5) < 1e-12);
});

test('per_file: the few keys that change for some files', () => {
  const config = {
    recipe: { name: 'DRX' },
    focus: { x: [20, 80] },
    axis: { x: { label: '2θ' } },
    per_file: { 'muestra_07*': { focus: { x: [10, 40] } }, '*_07_*': { axis: { y: { label: 'I' } } } },
  };
  assert.deepEqual(configForFile(config, 'muestra_01_xrd.csv'), { recipe: { name: 'DRX' }, focus: { x: [20, 80] }, axis: { x: { label: '2θ' } } });
  const c7 = configForFile(config, 'muestra_07_xrd.csv');
  assert.deepEqual(c7.focus, { x: [10, 40] });
  assert.deepEqual(c7.axis, { x: { label: '2θ' }, y: { label: 'I' } });
  assert.equal('per_file' in c7, false);
});

test('a pattern in quotes is a key without its quotes, and is written back so', async () => {
  const { parseYAML, stringifyYAML } = await import('../../src/services/yaml.js');
  const o = parseYAML("per_file:\n  'datos*': {axis: {y: {label: 'A'}}}\n  \"*_07*\":\n    focus: {x: [1, 2]}\n  m07*: {a: 1}\n");
  assert.deepEqual(Object.keys(o.per_file), ['datos*', '*_07*', 'm07*']);
  assert.deepEqual(parseYAML(stringifyYAML(o)), o);
  assert.equal(configForFile(o, 'datos1.txt').axis.y.label, 'A');
});
