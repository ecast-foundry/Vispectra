// services/infographic.test.js — one YAML that builds a whole figure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isInfographic, parseInfographic, assignFiles, deepMerge, panelRecipe, infographicToConfig } from '../../src/services/infographic.js';
import { parseYAML, stringifyYAML } from '../../src/services/yaml.js';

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

test('assignFiles: a regex per panel, an unused file first, missing ones reported', () => {
  const names = ['drs_muestras.csv', 'xrd_muestras.csv', 'xrd_extra.csv', 'logo.svg'];
  assert.deepEqual(assignFiles([{ file: '^xrd' }, { file: 'drs' }, { file: '^xrd' }, { file: 'raman' }], names), { files: [1, 0, 2, null], missing: [3] });
  // Two panels from one file: the file serves both.
  assert.deepEqual(assignFiles([{ file: '^drs' }, { file: '^drs' }], names), { files: [0, 0], missing: [] });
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

test('built in the app → YAML → read back: the same panels, recipes, mosaic and poster', async () => {
  const { recipeFromConfig } = await import('../../src/services/recipe.js');
  const config = {
    frame: { width: 560, height: 400, fit: false },
    axis: { x: { label: '2θ (°)', format: 'auto' }, y: { label: 'I', format: 'none' } },
    graph: { fontFamily: 'cm', legendFrame: 'none' },
    columns: { x: 0, discard: [], selected_y: [1, 2] },
    series: { 1: { color: '#123456', style: 'points', errorColumn: 3 } },
    view: { minX: 20.000000001, maxX: 80, minY: null, maxY: null },
    annotations: [{ id: 'a1', type: 'text', space: 'data', p1: [25.3, 3.2], text: "(101)\nanatasa", size: 10, color: '#222222' }],
    data: { x_unit: 'deg2theta', y_quantity: 'intensity', time_unit: 'min', conc_unit: 'mg/L' },
    pipeline: [{ type: 'baseline.asls' }, { type: 'series.stack', gap: 1.05 }],
  };
  const recipe = panelRecipe(config);
  assert.deepEqual(recipe.focus, { x: [20, 80] });
  const mosaic = {
    name: 'Figura 2', columns: 2, gap: 18, letters: 'A)', letterPosition: 'inside', letterSize: 16, legend: 'top',
    panels: [{ fileName: 'xrd (1).csv', recipe, span: 1 }, { fileName: 'xrd (1).csv', recipe, span: 99 }, { name: 'sin archivo' }],
    poster: { title: 'T', notes: ['a: b', ''], footer: 'f_g', logo: { name: 'logo.png', href: 'data:', aspect: 2 }, accent: '#112233' },
    print: { dpi: 600, widthCm: 50 },
  };
  const project = { project: 'P', legend: 'sample', samples: { S1: { name: 'Uno', color: '#ff0000', marker: 'circle', line: 'solid', match: [] } } };
  const { config: out, skipped } = infographicToConfig(mosaic, { project });
  assert.deepEqual(skipped, [2]);
  // Two panels with the same recipe: all of it shared, written once.
  assert.deepEqual(out.style.frame, config.frame);
  assert.equal(out.panels[0].recipe.frame, undefined);
  const back = parseYAML(stringifyYAML(out));
  assert.ok(isInfographic(back));
  const info = parseInfographic(back);
  assert.deepEqual(info.problems, []);
  assert.equal(info.meta.name, 'Figura 2');
  assert.deepEqual(info.panels.map((p) => p.span), [1, 99]);
  assert.deepEqual(assignFiles(info.panels, ['otro.csv', 'xrd (1).csv']).files, [1, 1], 'names with ( ) matched literally');
  assert.deepEqual(info.panels[0].recipe, JSON.parse(JSON.stringify(recipe)));
  assert.deepEqual({ ...info.mosaic }, { columns: 2, gap: 18, letters: 'A)', letterPosition: 'inside', letterSize: 16, legend: 'top' });
  assert.deepEqual(info.outputs.map((o) => [o.name, o.format, o.poster, o.dpi, o.widthCm]),
    [['Figura_2', 'pdf', false, 300, null], ['Figura_2_cartel', 'pdf', true, 300, null], ['Figura_2_cartel', 'png', true, 600, 50]]);
  assert.deepEqual(info.poster.notes, ['a: b']);
  assert.equal(assignFiles([{ file: info.poster.logo }], ['logo.png']).missing.length, 0);
  assert.equal(info.project.samples.S1.name, 'Uno');
  // And it is a recipe the app applies: columns, series, annotations, focus.
  const r = recipeFromConfig(info.panels[0].recipe);
  // The series shown come back as the recipe's columns (applied to the file).
  assert.deepEqual(r.columns.y, [1, 2]);
  assert.equal(r.columns.x, 0);
  assert.equal(r.patch.annotations[0].text, '(101)\nanatasa');
  assert.equal(r.patch.seriesConfig[1].errorColumn, 3);
  assert.deepEqual(r.focus, { x: [20, 80] });
});

test('factorStyle: shared keys move to style, each panel keeps its own', async () => {
  const { factorStyle } = await import('../../src/services/infographic.js');
  const a = { frame: { width: 560, height: 400 }, axis: { x: { label: '2θ', format: 'auto' }, y: { format: 'none' } }, pipeline: [1] };
  const b = { frame: { width: 560, height: 300 }, axis: { x: { label: 'hν', format: 'auto' }, y: { format: 'none' } } };
  const { style, rest } = factorStyle([a, b]);
  assert.deepEqual(style, { frame: { width: 560 }, axis: { x: { format: 'auto' }, y: { format: 'none' } } });
  assert.deepEqual(rest[0], { frame: { height: 400 }, axis: { x: { label: '2θ' } }, pipeline: [1] });
  assert.deepEqual(deepMerge(style, rest[1]), b);
  assert.deepEqual(factorStyle([a]).style, {}, 'one panel: nothing to share');
});

test('a page of blocks: read from the YAML, a poster export allowed by it, written back without inline pictures', () => {
  const page = { format: 'a0', grid: { columns: 3, rows: 12 }, blocks: [{ type: 'text', style: 'title', text: 'T', at: { col: 1, row: 1, cols: 3, rows: 1 } }, { type: 'picture', src: 'logo.png', alt: 'logo', at: { col: 3, row: 2, cols: 1, rows: 1 } }] };
  const info = parseInfographic({ vispectra: 'infographic', panels: [{ file: 'a' }], page, export: [{ name: 'p', format: 'pdf', poster: true }] });
  assert.deepEqual(info.page, page);
  assert.equal(info.outputs[0].poster, true);
  assert.ok(!info.problems.some((p) => p.key === 'infographic.problem_no_poster'));
  const { config } = infographicToConfig({
    name: 'X', columns: 2, gap: 16, letters: '(a)', letterPosition: 'inside', letterSize: 16, legend: 'top',
    panels: [{ fileName: 'a.csv', recipe: { columns: { x: 0 } } }],
    page: { ...page, blocks: page.blocks.map((b) => (b.type === 'picture' ? { ...b, href: 'data:image/png;base64,AAAA' } : b)) },
  });
  assert.equal(config.page.blocks[1].src, 'logo.png');
  assert.equal(config.page.blocks[1].href, undefined, 'the folder carries the picture');
  assert.ok(config.export.some((e) => e.poster === true));
});

test('scaleRecipeText: the figure sizes and the notes with text grow, within the limits', async () => {
  const { scaleRecipeText } = await import('../../src/services/infographic.js');
  const r = scaleRecipeText({ graph: { sizes: { tick: 11, label: 40 } }, annotations: [{ type: 'text', text: 'a', size: 10 }, { type: 'vline' }, { type: 'arrow' }] }, 2);
  assert.equal(r.graph.sizes.tick, 22);
  assert.equal(r.graph.sizes.label, 48, 'within its limit');
  assert.equal(r.graph.sizes.legend, 18, 'the default doubled');
  assert.deepEqual(r.annotations.map((a) => a.size), [20, 22, undefined]);
});
