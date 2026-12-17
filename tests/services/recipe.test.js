// services/recipe.test.js — recipes: partial YAML, columns by criteria,
// focus and highlight on the treated data, questions when a criterion
// cannot decide, export names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isRecipe, parseRecipe, resolveColumns, yFromAnswer, relabel, resolveFocus, resolveHighlight,
  highlightFromAnswer, highlightStyles, checkExpect, exportPlan, stateToRecipe, matcher, metric, niceWindow,
} from '../../src/services/recipe.js';
import { stateToConfig } from '../../src/services/config.js';
import { parseYAML } from '../../src/services/yaml.js';
import { readFileSync } from 'node:fs';
import en from '../../locales/en.js';
import es from '../../locales/es.js';

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const gauss = (x, c, w, a = 1) => a * Math.exp(-(((x - c) / w) ** 2) / 2);

// A file: x (nm), a row index, three time spectra, a flat blank, a flag.
const X = range(201, (i) => 300 + i);
const file = {
  columns: [
    range(201, (i) => i + 1),                       // 0 row number
    X,                                              // 1 wavelength
    X.map((x) => gauss(x, 420, 15, 1.0)),           // 2 t_0s
    X.map((x) => gauss(x, 420, 15, 0.6)),           // 3 t_60s
    X.map((x) => gauss(x, 420, 15, 0.2)),           // 4 t_120s
    X.map(() => 0.001),                             // 5 blank (constant)
    X.map((x, i) => 0.0005 * Math.sin(i)),          // 6 baseline drift (flat)
  ],
  names: { 0: 'Index', 1: 'Wavelength (nm)', 2: 't_0s', 3: 't_60s', 4: 't_120s', 5: 'blank', 6: 'drift' },
};

// --- What is a recipe ---

test('isRecipe: a saved config is not; a partial YAML or recipe sections are', () => {
  const saved = stateToConfig({
    frame: { width: 800, height: 500, mode: 'stretch' }, axisConfig: { x: {}, y: {} }, graphConfig: {},
    columnConfig: { x: 0, discard: [], selectedY: null }, seriesConfig: {}, viewLimits: {},
  });
  assert.equal(isRecipe(saved), false);
  assert.equal(isRecipe({ pipeline: [{ type: 'smooth.savgol' }] }), true);
  assert.equal(isRecipe({ ...saved, focus: { x: [1, 2] } }), true);
  assert.equal(isRecipe({ ...saved, columns: { x: 'wave' } }), true);
});

test('parseRecipe: a treatment-only YAML becomes a patch with just that', () => {
  const r = parseRecipe(`
# SG + normalizar en 380 nm
pipeline:
  - type: smooth.savgol
    window: 11
    order: 2
  - {type: normalize.at, at: 380}
`);
  assert.deepEqual(Object.keys(r.patch), ['science']);
  assert.equal(r.patch.science.pipeline.length, 2);
  assert.deepEqual(r.patch.science.pipeline[1], { type: 'normalize.at', at: 380 });
  assert.deepEqual(r.contents, ['treatment']);
});

test('parseRecipe: criteria columns leave the patch; a focus replaces a fixed view', () => {
  const r = parseRecipe(`
recipe:
  name: Kinetics
columns:
  x: wavelength
  y: {match: "^t_"}
view: {minX: 1, maxX: 2}
focus:
  x: {around: max, width: 60}
`);
  assert.equal(r.meta.name, 'Kinetics');
  assert.equal(r.patch.columnConfig, undefined);
  assert.equal(r.patch.viewLimits, undefined);
  assert.deepEqual(r.columns, { x: 'wavelength', y: { match: '^t_' } });
  assert.ok(r.contents.includes('columns') && r.contents.includes('focus'));
});

test('parseRecipe: series shown by index (as a panel saves them) are applied to the file like y', () => {
  const r = parseRecipe('columns:\n  x: 0\n  selected_y: [1, 2]\n');
  assert.deepEqual(r.columns.y, [1, 2]);
  assert.equal(r.columns.x, 0);
  assert.equal(r.patch.columnConfig, undefined);
  // Without a list of series: a plain config patch, as before.
  const auto = parseRecipe('columns:\n  x: 0\n  selected_y: null\n');
  assert.equal(auto.columns, null);
  assert.equal(auto.patch.columnConfig.x, 0);
});

// --- Columns ---

test('resolveColumns: X by name, Y by pattern; flat and constant columns never offered', () => {
  const r = resolveColumns({ x: 'wavelength|nm', y: { match: '^t_' } }, file);
  assert.equal(r.x, 1);
  assert.deepEqual(r.y, [2, 3, 4]);
  assert.equal(r.questions.length, 0);
  assert.ok(r.notes.some((n) => n.key === 'recipe.note.x'));
  // "all": informative, not X, not the row number, not the constant blank.
  assert.deepEqual(resolveColumns({ x: 'auto', y: 'all' }, file).y, [2, 3, 4, 6]);
});

test('resolveColumns: auto X skips the row number and prefers an x-like name', () => {
  assert.equal(resolveColumns({ x: 'auto' }, file).x, 1);
});

test('resolveColumns: discrimination — drop_flat, min_range, top by area, exclude', () => {
  assert.deepEqual(resolveColumns({ y: { drop_flat: true } }, file).y, [2, 3, 4]);
  assert.deepEqual(resolveColumns({ y: { min_range: 0.5 } }, file).y, [2, 3]);
  const top = resolveColumns({ y: { match: '^t_', top: 1, by: 'area' } }, file);
  assert.deepEqual(top.y, [2]);
  assert.ok(top.notes.some((n) => n.key === 'recipe.note.y_top'));
  assert.deepEqual(resolveColumns({ y: { match: '^t_', exclude: '120' } }, file).y, [2, 3]);
});

test('resolveColumns: no column matches X → a question with a proposal; the answer settles it', () => {
  const r = resolveColumns({ x: 'energy' }, file);
  assert.equal(r.questions.length, 1);
  const q = r.questions[0];
  assert.equal(q.id, 'x');
  assert.equal(q.key, 'recipe.q.x_none');
  assert.equal(q.default, 1);
  assert.ok(q.options.some((o) => o.value === 1));
  const again = resolveColumns({ x: 'energy' }, file, { x: 1 });
  assert.equal(again.questions.length, 0);
  assert.equal(again.x, 1);
});

test('resolveColumns: several monotonic columns match X → asks which one', () => {
  const two = { columns: [X, X.map((x) => 1e7 / x), X.map((x) => gauss(x, 400, 10))], names: { 0: 'nm', 1: 'cm-1 from nm', 2: 'A' } };
  const r = resolveColumns({ x: 'nm' }, two);
  assert.equal(r.questions[0].key, 'recipe.q.x_many');
  assert.equal(r.questions[0].options.length, 2);
});

test('resolveColumns: Y pattern matches nothing → asks all / first, answer maps to columns', () => {
  const r = resolveColumns({ x: 1, y: { match: '^sample' } }, file);
  assert.equal(r.questions[0].key, 'recipe.q.y_none');
  assert.deepEqual(yFromAnswer('first', file, 1), [2]);
  assert.deepEqual(yFromAnswer('all', file, 1), [2, 3, 4, 6]);
  assert.deepEqual(resolveColumns({ x: 1, y: { match: '^sample' } }, file, { y: [2] }).y, [2]);
});

test('relabel: rewrites legend names with a regex, leaves the rest', () => {
  assert.deepEqual(relabel({ replace: '^t_(\\d+)s$', with: '$1 s' }, file.names, [2, 3, 4, 5]), { 2: '0 s', 3: '60 s', 4: '120 s' });
  assert.deepEqual(relabel({ replace: '([' }, file.names, [2]), {});
});

// --- Focus ---

const data = {
  x: X,
  series: [
    { index: 2, label: 't_0s', values: file.columns[2] },
    { index: 3, label: 't_60s', values: file.columns[3] },
  ],
};

test('resolveFocus: fixed window; Y fitted to what is visible', () => {
  const f = resolveFocus({ x: [400, 440] }, data);
  assert.equal(f.limits.minX, 400);
  assert.equal(f.limits.maxX, 440);
  assert.equal(f.limits.maxY, 1.1);
  // t_60s at x = 400 is 0.6·e^(−(20/15)²/2) ≈ 0.25: only the window counts.
  // (0.209 with the pad, then down to a round number)
  assert.equal(f.limits.minY, 0.2);
});

test('resolveFocus: around the maximum, and where the signal is', () => {
  const around = resolveFocus({ x: { around: 'max', width: 60 } }, data);
  assert.equal(around.limits.minX, 390);
  assert.equal(around.limits.maxX, 450);
  assert.equal(around.questions.length, 0);
  const sig = resolveFocus({ x: { signal: 0.05 } }, data);
  // A Gaussian of σ 15 is above 5 % of its peak within ±36.7 of 420.
  // Above 5 % within 420 ± 36.7 → points 384–456 on the 1 nm grid,
  // ± 5 % pad = 380.4–459.6, widened to round numbers.
  assert.deepEqual([sig.limits.minX, sig.limits.maxX], [380, 460]);
});

test('resolveFocus: y from 0 and fixed y', () => {
  assert.equal(resolveFocus({ x: [400, 440], y: { from: 0 } }, data).limits.minY, 0);
  assert.deepEqual(resolveFocus({ y: [0, 2] }, data).limits, { minX: null, maxX: null, minY: 0, maxY: 2 });
});

test('resolveFocus: peaks far apart → asks; answers pick one curve or all', () => {
  const apart = { x: X, series: [{ index: 2, label: 'A', values: X.map((x) => gauss(x, 340, 5)) }, { index: 3, label: 'B', values: X.map((x) => gauss(x, 460, 5)) }] };
  const f = resolveFocus({ x: { around: 'max', width: 40 } }, apart);
  assert.equal(f.questions[0].key, 'recipe.q.focus_spread');
  assert.equal(f.limits.minX, 320);
  assert.equal(f.limits.maxX, 480);
  const one = resolveFocus({ x: { around: 'max', width: 40 } }, apart, { focus: 3 });
  assert.deepEqual([one.limits.minX, one.limits.maxX], [440, 480]);
  assert.deepEqual(niceWindow(441.63, 761.63), [440, 770]);
  assert.equal(one.questions.length, 0);
  assert.equal(resolveFocus({ x: { around: 'max', width: 40 } }, apart, { focus: 'all' }).questions.length, 0);
});

// --- Highlight ---

test('resolveHighlight: by pattern, top by metric, ends; the rest fade or hide', () => {
  const three = { x: X, series: [2, 3, 4].map((i) => ({ index: i, label: file.names[i], values: file.columns[i] })) };
  const m = resolveHighlight('t_0s', three);
  assert.deepEqual(m.emphasize, [2]);
  assert.deepEqual(m.fade, [3, 4]);
  assert.deepEqual(resolveHighlight({ top: 2, by: 'area' }, three).emphasize, [2, 3]);
  const ends = resolveHighlight({ series: 'ends', others: 'hide' }, three);
  assert.deepEqual(ends.emphasize, [2, 4]);
  assert.deepEqual(ends.hide, [3]);
  const none = resolveHighlight('nothing', three);
  assert.equal(none.questions[0].key, 'recipe.q.highlight_none');
  assert.deepEqual(highlightFromAnswer('ends', three), [2, 4]);
  assert.deepEqual(highlightFromAnswer('none', three), []);
  const styled = highlightStyles(m, { 2: { color: '#c00', width: 1 }, 3: { color: '#00c', width: 1 } }, 1.5);
  assert.equal(styled[2].color, '#c00');
  assert.ok(styled[2].width > 1.5);
  assert.notEqual(styled[3].color, '#00c');
  assert.ok(styled[3].width < 1);
  const grouped = highlightStyles(m, {}, 1.5, { othersLabel: '2 others' });
  assert.equal(grouped[3].legendGroup, grouped[4].legendGroup);
  assert.equal(grouped[3].legendGroupLabel, '2 others');
  assert.equal(grouped[2].legendGroup, undefined);
  const colored = highlightStyles(resolveHighlight({ series: 'ends' }, three), { 4: { style: 'dashdot' } }, 1.5, { palette: ['#111', '#222'] });
  assert.deepEqual([colored[2].color, colored[4].color, colored[4].style], ['#111', '#222', 'solid']);
});

// --- Expectations and export ---

test('checkExpect: data out of the expected x range or too few series → questions', () => {
  assert.deepEqual(checkExpect({ x_range: [190, 1100] }, { x: X, nSeries: 3 }), []);
  const ir = checkExpect({ x_range: [190, 1100] }, { x: range(100, (i) => 4000 - 36 * i), nSeries: 3 });
  assert.equal(ir[0].key, 'recipe.q.expect_x');
  assert.equal(ir[0].default, 'style');
  assert.equal(checkExpect({ min_series: 5 }, { x: X, nSeries: 3 })[0].key, 'recipe.q.expect_series');
});

test('exportPlan: format, size and a name from the file and the recipe', () => {
  const p = exportPlan({ format: 'PNG', width: 1200, name: '{file}_{recipe}_{date}', auto: true },
    { file: 'run 3.csv', recipe: 'UV', date: new Date('2026-12-03T10:00:00Z') });
  assert.deepEqual(p, { format: 'png', width: 1200, name: 'run 3_UV_2026-12-03', auto: true, report: null });
  assert.equal(exportPlan(null), null);
  assert.equal(exportPlan({ format: 'gif' }).format, undefined);
  // With the figure, its report: true is the HTML one.
  assert.equal(exportPlan({ report: true }).report, 'html');
  assert.equal(exportPlan({ report: 'JSON' }).report, 'json');
  assert.equal(exportPlan({ report: 'md' }).report, 'md');
  assert.equal(exportPlan({ report: 'pdf' }).report, null);
  assert.equal(exportPlan({ report: false }).report, null);
});

test('stateToRecipe: what is shared (units, treatment, style), not the zoom or column indices', () => {
  const config = { version: 2, data: { x_unit: 'nm' }, pipeline: [{ type: 'normalize.max' }], axis: { x: { label: 'λ' }, y: {} }, graph: { fontFamily: 'cm' }, frame: { width: 400 }, view: { minX: 1 }, columns: { x: 3 } };
  const r = stateToRecipe(config, { name: 'Mine', xName: 'Wavelength (nm)' });
  assert.deepEqual(Object.keys(r), ['vispectra', 'recipe', 'columns', 'data', 'pipeline', 'axis', 'graph', 'frame']);
  assert.equal(r.columns.x.match, '^Wavelength \\(nm\\)$');
  assert.ok(matcher(r.columns.x.match)('Wavelength (nm)'));
  assert.equal(isRecipe(r), true);
});

test('metric: area, range, last', () => {
  assert.equal(metric([0, 1, 0], 'area', [0, 1, 2]), 1);
  assert.equal(metric([3, 1, 2], 'range'), 2);
  assert.equal(metric([3, 1, 2], 'last'), 2);
  assert.ok(Number.isNaN(metric([], 'max')));
});

// --- YAML written by hand ---

test('parseYAML: comments after values, flow lists and maps, nested, quoted #', () => {
  const y = parseYAML(`
focus:
  x: [220, 420.5]   # nm
  y: {from: 0, pad: 0.1}
columns:
  y: {match: "^t_", exclude: 'blank'}
pipeline:
  - {type: peaks.find, range: [300, 500]}
  - type: smooth.savgol  # SG
    window: 11
note: "a # inside quotes"
empty: []
`);
  assert.deepEqual(y.focus, { x: [220, 420.5], y: { from: 0, pad: 0.1 } });
  assert.deepEqual(y.columns.y, { match: '^t_', exclude: 'blank' });
  assert.deepEqual(y.pipeline, [{ type: 'peaks.find', range: [300, 500] }, { type: 'smooth.savgol', window: 11 }]);
  assert.equal(y.note, 'a # inside quotes');
  assert.deepEqual(y.empty, []);
});

// --- Strings ---

test('every recipe string exists in both languages with the same placeholders', () => {
  const keys = Object.keys(en).filter((k) => k.startsWith('recipe') || k.startsWith('config_') || k.startsWith('btn_recipe'));
  assert.ok(keys.length > 50);
  const ph = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const k of keys) {
    assert.ok(es[k], `es.${k}`);
    assert.equal(ph(es[k]), ph(en[k]), k);
  }
  // Every key the module can emit has a string.
  const src = readFileSync(new URL('../../src/services/recipe.js', import.meta.url), 'utf8');
  for (const m of src.matchAll(/'(recipe\.(?:q|opt|note)\.[\w]+)'/g)) assert.ok(en[m[1]], m[1]);
});

test('recipe: layout apply|keep is read, anything else is left to the question', async () => {
  const { parseRecipe } = await import('../../src/services/recipe.js');
  assert.equal(parseRecipe('layout: apply\n').layout, 'apply');
  assert.equal(parseRecipe('layout: keep\n').layout, 'keep');
  assert.equal(parseRecipe('layout: maybe\nrecipe: {name: x}\n').layout, null);
  assert.ok(parseRecipe('layout: apply\n').contents.includes('layout'));
});

test('recipe format: written as vispectra: 1, read by its number, a newer one applied and said', async () => {
  const { parseRecipe, stateToRecipe, RECIPE_FORMAT } = await import('../../src/services/recipe.js');
  const { validateRecipe } = await import('../../src/services/recipeSchema.js');
  const { packRecipe } = await import('../../src/services/pack.js');
  assert.equal(RECIPE_FORMAT, 1);
  assert.equal(stateToRecipe({ pipeline: [] }).vispectra, 1);
  assert.equal(Object.keys(packRecipe({ version: 2, axis: {} }, { name: 'x' }))[0], 'vispectra');
  assert.equal(parseRecipe('recipe: a\npipeline: []').format, 1);
  assert.equal(parseRecipe('vispectra: 1\nrecipe: a').format, 1);
  assert.deepEqual(validateRecipe({ vispectra: 1, recipe: 'a' }), []);
  const newer = validateRecipe({ vispectra: 2, recipe: 'a', glow: true });
  assert.equal(newer[0].code, 'RECIPE_NEWER_FORMAT');
  assert.deepEqual(newer[0].params, { got: 2, known: 1 });
  assert.ok(newer.some((p) => p.code === 'RECIPE_UNKNOWN_KEY'));
  assert.equal(validateRecipe({ vispectra: 0 })[0].code, 'RECIPE_OUT_OF_RANGE');
});

test('a curve as sticks, points with a size of their own, a line by runs, a frame of two axes', async () => {
  const { validateRecipe } = await import('../../src/services/recipeSchema.js');
  assert.deepEqual(validateRecipe({
    vispectra: 1,
    series: { 1: { style: 'sticks' }, 2: { style: 'points', markerSize: 0, errorColumn: 3 }, 4: { join: 'runs', opacity: 0.5 } },
    graph: { frameSides: 'left_bottom', axisColor: '#1e5a9c', plotBackground: '#f4f1e8', gridColor: '#c8b88a' },
  }), []);
  const bad = validateRecipe({ series: { 1: { style: 'zigzag', join: 'some', markerSize: 99 } }, graph: { frameSides: 'diagonal', axisColor: 'blue' } });
  assert.deepEqual(bad.map((p) => p.path).sort(), ['graph.axisColor', 'graph.frameSides', 'series.1.join', 'series.1.markerSize', 'series.1.style']);
});

test('open_several is read, and written back when a recipe is saved', async () => {
  const { recipeFromConfig, stateToRecipe, isRecipe } = await import('../../src/services/recipe.js');
  assert.equal(recipeFromConfig({ open_several: 'together' }).openSeveral, 'together');
  assert.equal(recipeFromConfig({ open_several: 'each' }).openSeveral, 'each');
  assert.equal(recipeFromConfig({ open_several: 'maybe' }).openSeveral, null);
  assert.ok(isRecipe({ open_several: 'each' }));
  assert.equal(stateToRecipe({}, { name: 'x', openSeveral: 'together' }).open_several, 'together');
  assert.equal('open_several' in stateToRecipe({}, { name: 'x' }), false);
});
