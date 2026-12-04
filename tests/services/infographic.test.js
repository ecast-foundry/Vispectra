// services/infographic.test.js — one YAML that builds a whole figure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isInfographic, parseInfographic, assignFiles, deepMerge } from '../../src/services/infographic.js';
import { parseYAML } from '../../src/services/yaml.js';

const YAML = `vispectra: infographic
infographic:
  name: Figura 3
samples:
  SG:
    name: TiO2 sol-gel
    color: '#1f77b4'
style:
  frame: {width: 600, height: 400}
  graph: {fontFamily: cm, legend: {show: true}}
panels:
  - file: '^xrd'
    recipe:
      graph: {legend: {show: false}}
      pipeline: [{type: normalize.max}]
  - file: drs
    span: 2
  - recipe: {}
mosaic: {columns: 2, letters: 'A)', legend: right}
poster:
  title: Cartel
  notes: [uno, dos]
export:
  - {name: Figura_3, format: pdf}
  - {name: cartel, format: png, poster: true, dpi: 600, width_cm: 60}
`;

test('parseInfographic: panels over the shared style, mosaic, poster, outputs, problems', () => {
  const config = parseYAML(YAML);
  assert.ok(isInfographic(config));
  const info = parseInfographic(config);
  assert.equal(info.meta.name, 'Figura 3');
  assert.equal(info.panels.length, 2);
  assert.deepEqual(info.panels[0].recipe.frame, { width: 600, height: 400 });
  assert.deepEqual(info.panels[0].recipe.graph, { fontFamily: 'cm', legend: { show: false } }, 'the panel wins, key by key');
  assert.equal(info.panels[1].span, 2);
  assert.deepEqual(info.problems.map((p) => p.key), ['infographic.problem_panel']);
  assert.deepEqual({ ...info.mosaic }, { columns: 2, gap: 16, letters: 'A)', letterPosition: 'inside', letterSize: 16, legend: 'right' });
  assert.deepEqual(info.outputs.map((o) => [o.name, o.format, o.poster, o.dpi, o.widthCm]), [['Figura_3', 'pdf', false, 300, null], ['cartel', 'png', true, 600, 60]]);
  assert.deepEqual(info.poster.notes, ['uno', 'dos']);
  assert.ok(info.project.samples.SG);
  assert.ok(!isInfographic({ samples: {} }));
});

test('assignFiles: a regex per panel, each file used once, missing ones reported', () => {
  const names = ['drs_muestras.csv', 'xrd_muestras.csv', 'xrd_extra.csv', 'logo.svg'];
  assert.deepEqual(assignFiles([{ file: '^xrd' }, { file: 'drs' }, { file: '^xrd' }, { file: 'raman' }], names), { files: [1, 0, 2, null], missing: [3] });
  assert.deepEqual(assignFiles([{ file: '([' }], ['a([b']), { files: [0], missing: [] }, 'a bad regex matches literally');
});

test('deepMerge: objects merged, arrays and values replaced', () => {
  assert.deepEqual(deepMerge({ a: { b: 1, c: [1] }, d: 1 }, { a: { c: [2] }, e: 2 }), { a: { b: 1, c: [2] }, d: 1, e: 2 });
});

test('the example folder: every panel finds its file and gives the known answers', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { compile } = await import('../../src/main.js');
  const { applyPipelineDetailed } = await import('../../src/services/pipeline.js');
  const { recipeFromConfig } = await import('../../src/services/recipe.js');
  const dir = new URL('../../examples/infographic/', import.meta.url);
  const names = readdirSync(dir);
  const info = parseInfographic(parseYAML(readFileSync(new URL('infografia_TiO2.yaml', dir), 'utf8')));
  assert.deepEqual(info.problems, []);
  const { files, missing } = assignFiles(info.panels, names);
  assert.deepEqual(missing, []);
  assert.equal(assignFiles([{ file: info.poster.logo }], names).missing.length, 0, 'the logo is there');
  const answers = [];
  for (let k = 0; k < info.panels.length; k++) {
    const name = names[files[k]];
    const text = readFileSync(new URL(name, dir), 'utf8');
    const r = await compile({ name, text: async () => text });
    assert.equal(r.status, 'ok', name);
    const recipe = recipeFromConfig(info.panels[k].recipe);
    const sc = recipe.patch.science;
    const full = applyPipelineDetailed(r.columns, 0, [1, 2, 3], sc.pipeline, { xUnit: sc.xUnit, yQuantity: sc.yQuantity });
    assert.deepEqual(full.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code), [], name);
    assert.ok(recipe.patch.annotations.length >= 4, `${name}: annotations`);
    answers.push(full.results);
  }
  // Tauc (indirect): generated with 3.22 / 2.95 / 3.10 eV.
  const eg = answers[1].map((res) => res.result.values.band_gap.value);
  [3.22, 2.95, 3.10].forEach((v, i) => assert.ok(Math.abs(eg[i] - v) < 0.05, `Eg ${eg[i]} vs ${v}`));
  // Kinetics: generated with k = 0.020 / 0.034 / 0.027 min⁻¹.
  const kk = answers[3].map((res) => -res.result.values.parameters.find((p) => p.parameter === 'b').value);
  [0.020, 0.034, 0.027].forEach((v, i) => assert.ok(Math.abs(kk[i] - v) < 0.001, `k ${kk[i]} vs ${v}`));
});
