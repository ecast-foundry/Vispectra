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

test('a poster panel names its recipe by file: the recipe owns the data, the poster the look', async () => {
  const { parseInfographic, layerRecipe } = await import('../../src/services/infographic.js');
  const xrd = {
    recipe: { name: 'DRX' }, files: [{ match: '*.xy' }], export: { auto: true },
    pipeline: [{ type: 'normalize.max' }], focus: { x: [20, 80] },
    graph: { fontFamily: 'arial', fontSize: 12 }, axis: { x: { label: '2θ (°)' } },
  };
  const info = parseInfographic({
    vispectra: 'infographic',
    style: { graph: { fontFamily: 'cm', fontSize: 9 }, frame: { width: 500 } },
    panels: [
      { file: '^xrd', recipe: 'XRD.yaml', override: { focus: { x: [20, 60] } } },
      { file: '^raman', recipe: 'raman.yaml' },
      { file: '^uv', recipe: { axis: { x: { label: 'nm' } } } },
    ],
  }, { recipeFiles: { 'xrd.yaml': xrd } });
  const [p1, p2] = info.panels;
  assert.equal(info.panels.length, 2);                 // raman.yaml is not in the folder
  assert.deepEqual(info.problems.map((x) => x.key), ['infographic.problem_recipe_missing']);
  assert.deepEqual(p1.recipe.pipeline, [{ type: 'normalize.max' }]);   // the data: the recipe's
  assert.equal(p1.recipe.graph.fontFamily, 'cm');                       // the look: the poster's
  assert.deepEqual(p1.recipe.focus, { x: [20, 60] });                   // override last
  assert.equal(p1.recipe.frame.width, 500);
  assert.equal('files' in p1.recipe || 'export' in p1.recipe, false);
  assert.equal(p1.recipeFile, 'XRD.yaml');
  assert.deepEqual(info.notes.map((n) => [n.panel, n.path, n.recipe, n.poster]), [[1, 'graph.fontFamily', 'arial', 'cm'], [1, 'graph.fontSize', 12, 9]]);
  assert.equal(p2.recipe.axis.x.label, 'nm');                          // inline recipes as before
  assert.deepEqual(layerRecipe({ a: 1 }, { a: 1 }).notes, []);
});

test('routing by folder: a recipe named per folder takes that folder\'s files', async () => {
  const { routeFiles, configForFile } = await import('../../src/services/route.js');
  const recipes = [{ id: 'drs', files: [{ match: 'drs/*.csv' }] }, { id: 'xrd', files: [{ match: 'xrd/*.csv' }] }];
  const r = routeFiles(recipes, [{ name: 'a.csv', path: 'w/drs/a.csv' }, { name: 'a.csv', path: 'w/xrd/a.csv' }]);
  assert.deepEqual(r.map((q) => q.recipe), ['drs', 'xrd']);
  const c = configForFile({ per_file: { 'xrd/*': { focus: { x: [10, 40] } } } }, 'a.csv', 'w/xrd/a.csv');
  assert.deepEqual(c.focus, { x: [10, 40] });
});

test('by more of the content: header words, X unit, Y quantity, columns, weighed', async () => {
  const fs = await import('node:fs');
  await import('../../src/science/index.js');
  const { compile } = await import('../../src/main.js');
  const { contentOf, contentScore, unitWords } = await import('../../src/services/route.js');
  const read = async (rel) => {
    const buf = fs.readFileSync(new URL(`../../${rel}`, import.meta.url));
    return contentOf(await compile({ name: 'x.csv', size: buf.length, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), text: async () => buf.toString('utf8') }, {}));
  };
  assert.deepEqual(unitWords('2theta (deg)'), { x: 'deg2theta', y: null });
  assert.deepEqual(unitWords('Raman shift (cm-1)'), { x: 'cm-1', y: null });
  assert.equal(unitWords('Wavelength (nm)').x, 'nm');
  assert.equal(unitWords('E vs. Ag/AgCl (V)').x, 'V');
  assert.equal(unitWords('%T').y, 'transmittance');
  assert.equal(unitWords('Intensity (counts)').y, 'intensity');
  const drs = await read('examples/batch/P25_drs.csv');
  const raman = await read('examples/batch/P25_raman.csv');
  const xrd = await read('examples/batch/P25_xrd.csv');
  const kin = await read('examples/batch/P25_cinetica.csv');
  assert.equal(drs.xUnit, 'nm');
  assert.equal(raman.xUnit, 'cm-1');
  assert.equal(xrd.xUnit, 'deg2theta');
  assert.equal(kin.columns, 3);
  // DRS 250–800 nm and Raman 100–800 cm⁻¹ overlap: the range alone cannot tell them.
  const byRange = [{ id: 'drs', expect: { x_range: [200, 900] } }, { id: 'raman', expect: { x_range: [100, 1000] } }];
  assert.equal(routeFiles(byRange, [{ name: 'a.csv', ...drs }])[0].recipe, null);
  const recipes = [
    { id: 'drs', expect: { x_range: [200, 900] }, config: { data: { x_unit: 'nm', y_quantity: 'reflectance_pct' } } },
    { id: 'raman', expect: { x_range: [100, 1000] }, config: { columns: { x: { match: 'raman|shift' } } } },
    { id: 'xrd', config: { axis: { x: { label: '2θ (°)' } } } },
    { id: 'kin', config: { expect: { header: '\\bt\\s*\\(min\\)', columns: [2, 4] } } },
  ];
  const r = routeFiles(recipes, [drs, raman, xrd, kin].map((c, k) => ({ name: `datos${k + 1}.csv`, ...c })));
  assert.deepEqual(r.map((x) => [x.recipe, x.by]), [['drs', 'content'], ['raman', 'content'], ['xrd', 'content'], ['kin', 'content']]);
  assert.deepEqual(r[0].evidence, ['x_range+', 'x_unit+']);
  assert.ok(r[1].evidence.includes('x_column+'));
  // Evidence against: a recipe for another unit loses even when the range fits.
  assert.ok(contentScore(recipes[0], raman).score <= 0);
  // Too few curves, or the wrong number of columns, rule a recipe out.
  assert.ok(contentScore({ id: 's', expect: { x_range: [200, 900], min_series: 3 } }, drs).score < 0);
});
