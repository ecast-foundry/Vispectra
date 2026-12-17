// The recipe schema: every section and every operation is in it, the
// example recipes pass, and a wrong recipe is told what and where.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseYAML } from '../../src/services/yaml.js';
import { validateRecipe, recipeJsonSchema, suggestOperation, RECIPE_SPEC } from '../../src/services/recipeSchema.js';
import { recipeFromConfig, expectedFiles, sourceOf } from '../../src/services/recipe.js';
import { stateToConfig } from '../../src/services/config.js';
import { state } from '../../src/plot/state.js';
import { listOperations } from '../../src/science/pipeline/registry.js';

const recipes = new URL('../../examples/recipes/', import.meta.url);
const codes = (yaml) => validateRecipe(parseYAML(yaml)).map((p) => `${p.path} ${p.code}${p.params.suggestion ? ` → ${p.params.suggestion}` : ''}`);

test('every example recipe passes', () => {
  for (const f of readdirSync(recipes, { recursive: true }).filter((n) => n.endsWith('.yaml'))) {
    assert.deepEqual(validateRecipe(parseYAML(readFileSync(new URL(f, recipes), 'utf8'))), [], f);
  }
});

test('a saved config of the app passes as it is written', () => {
  const config = JSON.parse(JSON.stringify(stateToConfig(state)));
  assert.deepEqual(validateRecipe(config), []);
});

test('a wrong recipe is told what is wrong, where, and what was probably meant', () => {
  assert.deepEqual(codes(`
graph: {fontFamly: serif, grid: mayor}
pipeline:
  - {type: baseline.arpsl}
  - {type: Ar}
  - {type: smooth.savgol, window: 4, ordr: 2}
  - {lambda: 3}
export: {format: PNG, dpi: 30}
focus: {x: {around: max, width: -2}}
`), [
    'graph.fontFamly RECIPE_UNKNOWN_KEY → fontFamily',
    'graph.grid RECIPE_BAD_VALUE → major',
    'pipeline[0].type RECIPE_UNKNOWN_OPERATION → baseline.arpls',
    'pipeline[1].type RECIPE_UNKNOWN_OPERATION → baseline.arpls',
    'pipeline[2].ordr RECIPE_UNKNOWN_PARAM → order',
    'pipeline[2].window RECIPE_BAD_PARAM',
    'pipeline[3] RECIPE_STEP_WITHOUT_TYPE',
    'export.dpi RECIPE_OUT_OF_RANGE',
    'focus.x.width RECIPE_OUT_OF_RANGE',
  ]);
  assert.deepEqual(codes('- a\n- b\n'), [' RECIPE_NOT_A_MAPPING']);
});

test('an operation is suggested by its symbol, its English name or a typo of its id', () => {
  assert.equal(suggestOperation('Sg'), 'smooth.savgol');
  assert.equal(suggestOperation('Kubelka'), 'optical.kubelka_munk');
  assert.equal(suggestOperation('smooth.savgl'), 'smooth.savgol');
  assert.equal(suggestOperation('xyzzy'), null);
});

test('files: the data a recipe expects, by name or pattern, with size, SHA-256 and where to get them', () => {
  const yaml = `
files:
  - muestra_01.csv
  - {name: blanco.csv, size: 2048, sha256: 3F2A9C0B1D4E5F60, url: "https://zenodo.org/records/1/files/blanco.csv"}
  - {match: "t_*.csv", count: 40}
  - {sha256: abcdefabcdefabcdef}
  - {name: b.csv, sha256: zz, url: "http://x.org/b.csv"}
source: {doi: 10.5281/zenodo.14170891}
`;
  assert.deepEqual(codes(yaml), ['files[3] RECIPE_FILE_UNNAMED', 'files[4].sha256 RECIPE_BAD_FORMAT', 'files[4].url RECIPE_BAD_FORMAT']);
  const r = recipeFromConfig(parseYAML(yaml));
  assert.deepEqual(r.files, [
    { name: 'muestra_01.csv' },
    { name: 'blanco.csv', size: 2048, sha256: '3f2a9c0b1d4e5f60', url: 'https://zenodo.org/records/1/files/blanco.csv' },
    { match: 't_*.csv', count: 40 },
    { name: 'b.csv' },
  ]);
  assert.deepEqual(r.source, { doi: '10.5281/zenodo.14170891' });
  assert.ok(r.contents.includes('files'));
  assert.deepEqual(expectedFiles('x'), []);
  assert.equal(sourceOf({ doi: 'not a doi' }), null);
});

test('the JSON Schema has every section and every operation with its parameters', () => {
  const s = recipeJsonSchema();
  assert.deepEqual(Object.keys(s.properties).sort(), Object.keys(RECIPE_SPEC).sort());
  assert.equal(s.additionalProperties, false);
  const steps = s.$defs.step.oneOf;
  assert.deepEqual(steps.map((x) => x.properties.type.const).sort(), listOperations().map((o) => o.id).sort());
  const arpls = steps.find((x) => x.properties.type.const === 'baseline.arpls');
  assert.equal(arpls.properties.lambda.default, 1e5);
  assert.match(arpls.title, /^Ar — /);
});

test('docs/recipe.schema.json is the schema of this version (node tools/recipe-schema.mjs)', () => {
  const file = readFileSync(new URL('../../docs/recipe.schema.json', import.meta.url), 'utf8');
  assert.equal(file, `${JSON.stringify(recipeJsonSchema(), null, 2)}\n`);
});
