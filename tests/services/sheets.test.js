import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  groupFiles, panelTechniques, batchPlan, posterFor, joinCurves, columnsToCSV,
  recipeForSample, recipeForComparison, batchToConfig, asciiName, sheetPattern,
} from '../../src/services/sheets.js';
import { parseInfographic } from '../../src/services/infographic.js';

const names = ['TiO2-SG_xrd.csv', 'TiO2-SG_raman.csv', 'N-TiO2_xrd.csv', 'N-TiO2_Raman.csv', 'P25_xrd.csv', 'notas.txt', 'N-TiO2_xrd.xy'];

test('groupFiles: samples × techniques by name, the rest reported', () => {
  const g = groupFiles(names, '{sample}_{technique}');
  assert.deepEqual(g.samples, ['TiO2-SG', 'N-TiO2', 'P25']);
  assert.deepEqual(g.techniques, ['xrd', 'raman'], 'technique case does not matter');
  assert.equal(g.grid['N-TiO2'].raman, 3);
  assert.deepEqual(g.unmatched, ['notas.txt']);
  assert.deepEqual(g.duplicates, ['N-TiO2_xrd.xy'], 'the first file of a sample × technique wins');
  assert.equal(sheetPattern('{sample}_r{replicate}').error, 'needs_fields');
  assert.equal(groupFiles(names, '{technique}').error, 'needs_fields');
});

test('panelTechniques: set, named in the file, or read by the pattern', () => {
  const panels = [{ technique: 'FTIR' }, { fileName: 'xrd_muestras.csv' }, { fileName: 'TiO2-SG_uvvis.csv' }, { fileName: 'otra' }, {}];
  assert.deepEqual(panelTechniques(panels, '{sample}_{technique}', ['xrd', 'raman']), ['ftir', 'xrd', 'uvvis', null, null]);
});

test('batchPlan: a sheet per sample, missing files left null; comparison per panel', () => {
  const g = groupFiles(names, '{sample}_{technique}');
  const plan = batchPlan(g, ['xrd', 'raman', null]);
  assert.deepEqual(plan.sheets.map((s) => s.files), [[0, 1, null], [2, 3, null], [4, null, null]]);
  assert.deepEqual(plan.comparison, [['TiO2-SG', 'N-TiO2', 'P25'], ['TiO2-SG', 'N-TiO2'], []]);
});

test('posterFor fills {sample} in every text', () => {
  const p = posterFor({ title: 'Muestra {sample}', notes: ['{sample}: anatasa'], footer: 'f', subtitle: '', authors: 'A', logo: null }, 'N-TiO₂');
  assert.equal(p.title, 'Muestra N-TiO₂');
  assert.deepEqual(p.notes, ['N-TiO₂: anatasa']);
  assert.equal(posterFor(null, 'x'), null);
});

test('joinCurves: the first x grid, the others interpolated, empty outside', () => {
  const { columns, interpolated } = joinCurves([
    { label: 'A', x: [3, 1, 2], y: [30, 10, 20] },
    { label: 'B', x: [1, 2, 3], y: [1, 2, 3] },
    { label: 'C', x: [1.5, 2.5], y: [0, 10] },
  ]);
  assert.deepEqual(columns[0], [1, 2, 3]);
  assert.deepEqual(columns[1], [10, 20, 30], 'sorted by x');
  assert.deepEqual(columns[2], [1, 2, 3]);
  assert.ok(Number.isNaN(columns[3][0]) && Number.isNaN(columns[3][2]));
  assert.equal(columns[3][1], 5);
  assert.deepEqual(interpolated, ['C']);
  assert.equal(columnsToCSV(['x', 'A,b'], [[1, 2], [3, NaN]]), 'x,"A,b"\n1,3\n2,\n');
});

test('recipes for a sample and for the comparison', () => {
  const r = { pipeline: [{ type: 'normalize.max' }], series: { 1: { sample: 'TiO2-SG', label: 'TiO2-SG', width: 2 } }, annotations: [{ type: 'text' }], columns: { x: 0, selected_y: [1] } };
  const s = recipeForSample(r);
  assert.deepEqual(s.series, { 1: { width: 2 } });
  assert.equal(s.annotations.length, 1);
  assert.equal(r.series[1].sample, 'TiO2-SG', 'the template is not changed');
  const c = recipeForComparison(r, 3);
  assert.deepEqual(c.series, { 1: { width: 2 }, 2: { width: 2 }, 3: { width: 2 } }, 'the look of the first series, not its sample');
  const pts = recipeForComparison({ columns: { x: 0, y: [1] }, series: { 1: { style: 'points', errorColumn: 2, color: '#f00' } } }, 2);
  assert.deepEqual(pts.series, { 1: { style: 'points' }, 2: { style: 'points' } });
  assert.equal(recipeForComparison({}, 2).series, undefined);
  assert.equal(c.annotations, undefined);
  assert.deepEqual(c.columns, { x: 0, selected_y: [1, 2, 3] });
  assert.deepEqual(c.pipeline, r.pipeline);
});

test('batchToConfig → parseInfographic: techniques and the batch section round-trip', () => {
  const recipe = { frame: { width: 500, height: 350 }, pipeline: [{ type: 'normalize.max' }] };
  const mosaic = { name: 'Lote', columns: 2, gap: 16, letters: '(a)', letterPosition: 'inside', letterSize: 16, legend: 'top', print: { format: 'pdf', dpi: 300 },
    panels: [{ fileName: 'TiO2-SG_xrd.csv', recipe }, { fileName: 'TiO2-SG_raman.csv', recipe: { ...recipe, focus: { x: [100, 800] } } }],
    poster: { title: 'Muestra {sample}', notes: [], footer: '' }, posterOn: true };
  const { config, missing } = batchToConfig(mosaic, { techniques: ['xrd', 'raman'], comparison: false });
  assert.deepEqual(missing, []);
  const keys = Object.keys(config);
  assert.equal(keys.indexOf('batch') + 1, keys.indexOf('panels'), 'batch is written just before the panels');
  assert.equal(config.panels[0].file, undefined);
  const info = parseInfographic(config);
  assert.deepEqual(info.problems, []);
  assert.deepEqual(info.batch, { pattern: '{sample}_{technique}', sheets: true, comparison: false });
  assert.deepEqual(info.panels.map((p) => p.technique), ['xrd', 'raman']);
  assert.deepEqual(info.panels[1].recipe.focus, { x: [100, 800] });
  assert.equal(info.poster.title, 'Muestra {sample}');
  const bad = parseInfographic({ batch: true, panels: [{ file: 'a' }] });
  assert.ok(bad.problems.some((p) => p.key === 'infographic.problem_batch_technique'));
});

test('asciiName', () => {
  assert.equal(asciiName('N-TiO₂ sol·gel ñ'), 'N-TiO_sol_gel_n');
  assert.equal(asciiName('···', 'm'), 'm');
});

test('examples/batch: every sample has a file for every panel of its YAML', async () => {
  const fs = await import('node:fs');
  const { parseYAML } = await import('../../src/services/yaml.js');
  const dir = new URL('../../examples/batch/', import.meta.url);
  const names = fs.readdirSync(dir).filter((f) => f.endsWith('.csv'));
  const info = parseInfographic(parseYAML(fs.readFileSync(new URL('lote_TiO2.yaml', dir), 'utf8')));
  assert.deepEqual(info.problems, []);
  assert.deepEqual(info.batch, { pattern: '{sample}_{technique}', sheets: true, comparison: true });
  const g = groupFiles(names, info.batch.pattern);
  assert.deepEqual(g.unmatched, []);
  assert.deepEqual(g.samples.sort(), ['N-TiO2', 'P25', 'TiO2-SG']);
  const plan = batchPlan(g, info.panels.map((p) => p.technique));
  for (const s of plan.sheets) assert.ok(s.files.every((i) => i !== null), `${s.sample} has every technique`);
  assert.ok(plan.comparison.every((list) => list.length === 3));
  // Each file's y column is named after its sample (so it is tied to it).
  for (const s of g.samples) {
    const head = fs.readFileSync(new URL(`${s}_xrd.csv`, dir), 'utf8').split('\n')[0].split(',');
    assert.equal(head[1], s);
  }
});
