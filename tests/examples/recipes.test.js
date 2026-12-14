// examples/recipes.test.js — every example recipe on its synthetic file,
// through the same path as the app: compile → columns by criteria →
// treatment → focus → highlight. No question should be needed where the
// file is the one the recipe was written for; a mismatched file should
// raise one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { compile } from '../../src/main.js';
import { deduplicateColumns } from '../../src/services/columns.js';
import { guessColumnNames, guessColumnTimes } from '../../src/services/seriesTimes.js';
import { applyPipelineDetailed } from '../../src/services/pipeline.js';
import { parseRecipe, resolveColumns, resolveFocus, resolveHighlight, checkExpect, relabel } from '../../src/services/recipe.js';

const root = new URL('../../examples/', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), 'utf8');
// Synthetic files live in the synthetic/ folder of their technique.
const TECHNIQUE = {
  raman_: 'raman', ftir_: 'ftir', uvvis_: 'uv-vis', pl_: 'fluorescence', xrd_: 'xrd',
  abstract_impedance: 'electrochemistry', abstract_: 'edge-cases', heavy_raman: 'raman',
};
const synthetic = (name) => `${TECHNIQUE[Object.keys(TECHNIQUE).find((k) => name.startsWith(k))]}/synthetic/${name}`;

async function open(rel) {
  const text = read(synthetic(rel));
  const r = await compile({ name: rel, text: async () => text });
  assert.equal(r.status, 'ok', `${rel}: ${r.status}`);
  const { unique, originalIndices } = deduplicateColumns(r.columns);
  return {
    columns: unique,
    names: guessColumnNames(r.preamble || [], originalIndices, r.firstRow) || {},
    times: guessColumnTimes(r.preamble || [], originalIndices, r.firstRow),
  };
}

async function run(recipeFile, dataFile) {
  const recipe = parseRecipe(read(`recipes/${recipeFile}`));
  const file = await open(dataFile);
  const cols = resolveColumns(recipe.columns || {}, file);
  const x = cols.x;
  const y = cols.y ?? file.columns.map((_, i) => i).filter((i) => i !== x).slice(0, 1);
  const sc = recipe.patch.science || {};
  const times = recipe.times === 'header' && file.times ? file.times.times : {};
  const full = applyPipelineDetailed(file.columns, x, y, sc.pipeline || [], {
    xUnit: sc.xUnit, yQuantity: sc.yQuantity,
    series: { times, conc: {}, labels: {}, timeUnit: file.times?.unit || 'min', concUnit: 'mg/L' },
  });
  const data = { x: full.columns[x], series: y.map((i) => ({ index: i, label: file.names[i] || `#${i}`, values: full.columns[i] })) };
  return { recipe, file, cols, x, y, full, data };
}

const errors = (full) => full.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code);

test('gallery: every file compiles without failed rows', async () => {
  for (const f of ['raman_minerals_fluorescence.csv', 'ftir_polymer_films_eu.csv', 'uvvis_kinetics_MB_photobleaching.csv',
    'pl_temperature_ccd.txt', 'xrd_nacl_kcl_cuka.xy', 'abstract_impedance_randles.csv',
    'abstract_messy_instrument_export.txt', 'abstract_math_functions.tsv']) {
    const text = read(synthetic(f));
    const r = await compile({ name: f, text: async () => text });
    assert.equal(r.status, 'ok', f);
    assert.equal(r.failedRows, 0, f);
  }
});

test('gallery: the messy export — header names found under metadata, units row and BOM', async () => {
  const f = await open('abstract_messy_instrument_export.txt');
  assert.equal(f.columns.length, 7);
  assert.equal(f.names[1], 'Wavelength');
  assert.equal(f.names[2], 'Sample A');
  // X by name, even with a row-number column first; Gain and Valid never Y.
  const r = resolveColumns({ x: 'wavelength', y: 'all' }, f);
  assert.equal(r.x, 1);
  assert.deepEqual(r.y, [2, 3, 4]);
});

test('gallery: commas between whole numbers are ambiguous — the compiler asks', async () => {
  const text = read('edge-cases/synthetic/abstract_ambiguous_commas.csv');
  const r = await compile({ name: 'a.csv', text: async () => text });
  assert.equal(r.status, 'needs_disambiguation');
});

test('gallery: without a header nothing tells "181,9123" apart either — the compiler asks', async () => {
  const text = read('edge-cases/synthetic/abstract_ambiguous_commas_no_header.csv');
  assert.match(text, /^100,\d{4}\n/);
  const r = await compile({ name: 'b.csv', text: async () => text });
  assert.equal(r.status, 'needs_disambiguation');
  // R113: 100, 101, 102… is an x grid, so the proposal is x and y.
  assert.equal(r.ambiguities.blocks[0].resolutions[0].columns, 2);
});

test('gallery: methylene blue standards give the Beer–Lambert slope, and the samples their concentration', async () => {
  const { columns } = await open('uvvis_calibration_MB_standards.csv');
  assert.equal(columns.length, 10);
  // Concentrations as typed in «Data of each spectrum» (column → mg/L); 8 and 9 are the samples.
  const conc = { 1: 0.25, 2: 0.5, 3: 1, 4: 2, 5: 3, 6: 4, 7: 5 };
  const full = applyPipelineDetailed(columns, 0, [1, 2, 3, 4, 5, 6, 7, 8, 9], [{ type: 'calibration.linear' }, { type: 'calibration.inverse' }], {
    series: { times: {}, conc, labels: {}, timeUnit: 'min', concUnit: 'mg/L' },
  });
  assert.deepEqual(errors(full), []);
  const line = full.results[0].result.values;
  // 0.232 A per mg/L at 664 nm, plus the 612 nm band's tail under the maximum: 0.244.
  assert.ok(Math.abs(line.slope.value - 0.244) < 0.003, `slope ${line.slope.value}`);
  assert.equal(line.n, 7);
  const [a, b] = full.results[1].result.values.unknowns;
  assert.ok(Math.abs(a.c.value - 1.5) < 0.02 && a.ci_low < 1.5 && 1.5 < a.ci_high, `sample A ${a.c.value}`);
  assert.ok(Math.abs(b.c.value - 3.6) < 0.02 && b.ci_low < 3.6 && 3.6 < b.ci_high, `sample B ${b.c.value}`);
});

test('recipe UV-Vis kinetics: columns by pattern, times from the header, first-order fit, focus on the band', async () => {
  const { cols, y, full, data, recipe, file } = await run('uvvis_cinetica_fotodegradacion.yaml', 'uvvis_kinetics_MB_photobleaching.csv');
  assert.equal(cols.questions.length, 0);
  assert.equal(y.length, 61);
  assert.deepEqual(errors(full), []);
  const fit = full.results.find((r) => r.type === 'kinetics.pseudo_first_order' || String(r.op || r.id || '').includes('pseudo_first'));
  assert.ok(fit, `results: ${full.results.map((r) => r.type || r.op).join(', ')}`);
  const kv = fit.result.values.k_app.value;
  assert.ok(Math.abs(kv - 1.6e-3) / 1.6e-3 < 0.1, `k = ${kv} (generated with 1.6e-3 s⁻¹)`);
  const f = resolveFocus(recipe.focus, data);
  assert.equal(f.questions.length, 0);
  assert.ok(f.limits.minX >= 400 && f.limits.maxX <= 800 && f.limits.maxX - f.limits.minX <= 340, JSON.stringify(f.limits));
  assert.equal(f.limits.minX % 10, 0);
  assert.equal(f.limits.minY, 0);
  const h = resolveHighlight(recipe.highlight, data);
  assert.deepEqual(h.emphasize, [y[0], y[y.length - 1]]);
  assert.equal(h.fade.length, 59);
  assert.equal(relabel(recipe.labels, file.names, y)[y[1]], '30 s');
});

test('recipe Raman: median + arPLS + peaks find the calcite and quartz bands', async () => {
  const { cols, full, data, recipe, file } = await run('raman_minerales.yaml', 'raman_minerals_fluorescence.csv');
  assert.equal(cols.questions.length, 0);
  assert.equal(cols.y.length, 5);
  assert.deepEqual(errors(full), []);
  const peaksOf = (name) => {
    const i = Number(Object.keys(file.names).find((k) => file.names[k] === name));
    const r = full.results.find((q) => q.column === i && /peak/i.test(JSON.stringify(q).slice(0, 200)));
    return JSON.stringify(r || {});
  };
  // The main band of each mineral is among the peaks (± 3 cm⁻¹).
  for (const [name, at] of [['calcite', 1086], ['quartz', 464], ['anatase', 144]]) {
    const found = [...peaksOf(name).matchAll(/"(?:x|position|center)"\s*:\s*([\d.]+)/g)].map((m) => Number(m[1]));
    assert.ok(found.some((v) => Math.abs(v - at) <= 3), `${name}: ${found.slice(0, 12).join(', ')}`);
  }
  const h = resolveHighlight(recipe.highlight, data);
  assert.equal(h.emphasize.length, 2);
});

test('recipe FTIR: %T → A, only polyethylene, the aged film has the carbonyl', async () => {
  const { cols, full, data, recipe, file } = await run('ftir_carbonilo_envejecimiento.yaml', 'ftir_polymer_films_eu.csv');
  assert.equal(cols.questions.length, 0);
  assert.deepEqual(cols.y.map((i) => file.names[i]), ['PE film', 'PE aged 500 h']);
  assert.deepEqual(errors(full), []);
  assert.equal(full.units.yQuantity, 'absorbance');
  const area = (i) => {
    const r = full.results.find((q) => q.column === i);
    const m = JSON.stringify(r).match(/"(?:area|value)"\s*:\s*([\d.eE+-]+)/);
    return m ? Number(m[1]) : NaN;
  };
  const [fresh, aged] = cols.y;
  assert.ok(area(aged) > 3 * Math.max(area(fresh), 1e-6), `aged ${area(aged)} vs fresh ${area(fresh)}`);
  const f = resolveFocus(recipe.focus, data);
  assert.deepEqual([f.limits.minX, f.limits.maxX], [1560, 1870]); // 1715 ± 150, to round numbers
  assert.deepEqual(resolveHighlight(recipe.highlight, data).emphasize, [aged]);
});

test('recipe FTIR on a UV-Vis file: the x range does not fit — it asks before applying', async () => {
  const recipe = parseRecipe(read('recipes/ftir_carbonilo_envejecimiento.yaml'));
  const file = await open('uvvis_kinetics_MB_photobleaching.csv');
  const cols = resolveColumns(recipe.columns, file);
  // "wavenumber" is not in this file: a question, with the wavelength proposed.
  assert.equal(cols.questions[0].key, 'recipe.q.x_none');
  assert.equal(file.names[cols.questions[0].default], 'Wavelength (nm)');
  // Only columns that can be an axis are offered, not the 61 spectra.
  assert.deepEqual(cols.questions[0].options.map((o) => o.value), [0]);
  const q = checkExpect(recipe.expect, { x: file.columns[cols.x], nSeries: 61 });
  assert.equal(q[0].key, 'recipe.q.expect_x');
});

test('recipe PL: uneven CCD grid handled, focus where the signal is, top 3 by area are the coldest', async () => {
  const { cols, full, data, recipe, file } = await run('pl_temperatura.yaml', 'pl_temperature_ccd.txt');
  assert.equal(cols.y.length, 41);
  assert.deepEqual(errors(full), []);
  assert.ok(full.diagnostics.some((d) => d.code === 'SCI_GRID_RESAMPLED'), 'SG resampled the uneven grid');
  const f = resolveFocus(recipe.focus, data);
  assert.ok(f.limits.minX > 540 && f.limits.maxX < 782, JSON.stringify(f.limits));
  const h = resolveHighlight(recipe.highlight, data);
  assert.deepEqual(h.emphasize.map((i) => file.names[i]), ['T=10K', 'T=20K', 'T=30K']);
});

test('recipe XRD: no header — X found by shape; peaks at the NaCl reflections', async () => {
  const { cols, full } = await run('xrd_patron.yaml', 'xrd_nacl_kcl_cuka.xy');
  assert.equal(cols.x, 0);
  assert.deepEqual(errors(full), []);
  const all = JSON.stringify(full.results);
  // NaCl (200) with Cu Kα1: 2θ = 31.70°; (220): 45.45°.
  for (const at of [31.70, 45.45]) {
    const found = [...all.matchAll(/"(?:x|position|center)"\s*:\s*([\d.]+)/g)].map((m) => Number(m[1]));
    assert.ok(found.some((v) => Math.abs(v - at) < 0.08), `${at}: ${found.slice(0, 20).join(', ')}`);
  }
});

test('recipes for impedance: Bode picks |Z| on log axes; Nyquist takes a non-monotonic X', async () => {
  const file = await open('abstract_impedance_randles.csv');
  const bode = parseRecipe(read('recipes/impedancia_bode.yaml'));
  const b = resolveColumns(bode.columns, file);
  assert.equal(file.names[b.x], 'Freq/Hz');
  assert.deepEqual(b.y.map((i) => file.names[i]), ['|Z|/Ohm']);
  assert.equal(bode.patch.axisConfig.x.scale, 'log10');
  const nyq = parseRecipe(read('recipes/impedancia_nyquist.yaml'));
  const n = resolveColumns(nyq.columns, file);
  assert.equal(n.questions.length, 0);
  assert.equal(file.names[n.x], "Z'/Ohm");
  assert.deepEqual(n.y.map((i) => file.names[i]), ["-Z''/Ohm"]);
});

test('recipes that only carry style or treatment apply to any file', async () => {
  const fig = parseRecipe(read('recipes/figura_una_columna.yaml'));
  assert.deepEqual(fig.contents, ['style', 'export']);
  assert.equal(fig.patch.graphConfig.template, 'single_column');
  const only = await run('solo_tratamiento.yaml', 'uvvis_kinetics_MB_photobleaching.csv');
  assert.deepEqual(only.recipe.contents, ['treatment']);
  assert.deepEqual(errors(only.full), []);
  const lot = parseRecipe(read('recipes/lote_png_automatico.yaml'));
  assert.equal(lot.export.auto, true);
});

test('the heavy line scan (optional, --heavy) reads and its recipe-free defaults hold', { skip: !existsSync(new URL('raman/synthetic/heavy_raman_linescan_240x2048.csv', root)) }, async () => {
  const f = await open('heavy_raman_linescan_240x2048.csv');
  assert.equal(f.columns.length, 241);
  assert.equal(f.columns[0].length, 2048);
  const r = resolveColumns({ x: 'shift', y: { match: '^pos_', top: 6, by: 'range' } }, f);
  assert.equal(r.y.length, 6);
});
