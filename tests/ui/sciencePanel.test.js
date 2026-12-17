// ui/sciencePanel.test.js — DOM-free helpers of the processing panel
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNumber, parseNumberList, defaultParams, menuGroups, groupDiagnostics, formatDiagnostic, DEFAULT_OPERATION,
  placeStep, formatQuickX, QUICK_ACTIONS, STAGES, stageRank, changesYScale,
} from '../../src/ui/sciencePanel.js';
import { listOperations } from '../../src/science/index.js';
import { setLanguage, t } from '../../src/i18n.js';

test('parseNumber: scientific notation, decimal comma, blanks, garbage', () => {
  assert.equal(parseNumber('1e5'), 1e5);
  assert.equal(parseNumber(' 0,5 '), 0.5);
  assert.equal(parseNumber('-2.5E-3'), -2.5e-3);
  assert.equal(parseNumber('.5'), 0.5);
  assert.equal(parseNumber(''), null);
  assert.ok(Number.isNaN(parseNumber('1,000,000')));
  assert.ok(Number.isNaN(parseNumber('abc')));
});

test('parseNumberList: ; and spaces as separators, comma as decimal', () => {
  assert.deepEqual(parseNumberList('350; 500 780'), [350, 500, 780]);
  assert.deepEqual(parseNumberList('350,5;700'), [350.5, 700]);
  assert.equal(parseNumberList('  '), null);
  assert.ok(Number.isNaN(parseNumberList('350; x')));
});

test('defaultParams resolves every default of the operation', () => {
  assert.deepEqual(defaultParams('baseline.arpls'), { lambda: 1e5, order: 2, max_iter: 50, tol: 1e-3 });
  assert.deepEqual(defaultParams('baseline.spline'), { kind: 'cubic', half_width: 0 });
  assert.deepEqual(defaultParams('nope'), {});
  assert.ok(Object.keys(defaultParams(DEFAULT_OPERATION)).length > 0);
});

test('menuGroups offers every operation exactly once, in workflow order', () => {
  const offered = menuGroups().flatMap(([, ids]) => ids).sort();
  assert.deepEqual(offered, listOperations().map((o) => o.id).sort());
  assert.equal(menuGroups()[0][0], 'interpolate');
  assert.deepEqual(menuGroups().slice(-5).map(([f]) => f), ['series', 'kinetics', 'titration', 'fluorescence', 'calibration']);
});

test('groupDiagnostics merges the same message across columns, per step', () => {
  const d = (step, column, code = 'SCI_NONUNIFORM_GRID') =>
    ({ severity: 'error', code, params: { op: 'smooth.savgol', maxRelativeDeviation: 0.03, step, column } });
  const g = groupDiagnostics([d(0, 1), d(0, 2), d(1, 1, 'SCI_ZERO_NORM'), { severity: 'error', code: 'SCI_UNKNOWN_OPERATION', params: { type: 'x' } }]);
  assert.equal(g.get(0).length, 1);
  assert.deepEqual(g.get(0)[0].columns, [1, 2]);
  assert.equal(g.get(1)[0].code, 'SCI_ZERO_NORM');
  assert.equal(g.get('global')[0].code, 'SCI_UNKNOWN_OPERATION');
});

test('formatDiagnostic localizes units, parameters and percentages', () => {
  setLanguage('es');
  const [entry] = groupDiagnostics([{ severity: 'error', code: 'SCI_UNIT_REQUIRED', params: { op: 'baseline.scatter', xUnit: 'unknown', expected: ['nm'], step: 0, column: 3 } }]).get(0);
  assert.equal(formatDiagnostic(entry),
    'Requiere x en Longitud de onda (nm) (ahora: Sin definir). Define la unidad de x en “Unidades de los datos”. — Col 3');
  const [grid] = groupDiagnostics([{ severity: 'error', code: 'SCI_NONUNIFORM_GRID', params: { maxRelativeDeviation: 0.0318, step: 0 } }]).get(0);
  assert.ok(formatDiagnostic(grid).includes('3.2 %'));
  const [bad] = groupDiagnostics([{ severity: 'error', code: 'SCI_MISSING_PARAM', params: { param: 'anchors', step: 0 } }]).get(0);
  assert.equal(formatDiagnostic(bad), 'Falta: Anclas (x).');
  setLanguage('en');
});

test('stepSummary: one short value per analysis, first series', async () => {
  const { stepSummary } = await import('../../src/ui/sciencePanel.js');
  assert.equal(stepSummary([]), null);
  const eg = { result: { values: { band_gap: { value: 3.2049, stderr: 0.0123, unit: 'eV' }, slope: { value: 1, stderr: 0.1 } } } };
  assert.deepEqual(stepSummary([eg]), { field: 'band_gap', text: '3.205 ± 0.012 eV' });
  assert.equal(stepSummary([eg, eg]).text, '3.205 ± 0.012 eV …');
  assert.equal(stepSummary([{ result: { values: { components: [{}, {}, {}] } } }]).text, '3');
});

// --- Quick "Normalize Y" actions ---

const types = (steps) => steps.map((s) => s.type);

test('placeQuickStep: empty pipeline gets the step at 0', () => {
  const r = placeStep([], { type: 'normalize.max' });
  assert.deepEqual(types(r.pipeline), ['normalize.max']);
  assert.equal(r.index, 0);
});

test('placeQuickStep: a new step goes after the last transform, before analyses', () => {
  const p = [{ type: 'smooth.savgol' }, { type: 'peaks.find' }, { type: 'integrate.area' }];
  const r = placeStep(p, { type: 'normalize.at', at: 450 });
  assert.deepEqual(types(r.pipeline), ['smooth.savgol', 'normalize.at', 'peaks.find', 'integrate.area']);
  assert.equal(r.index, 1);
  assert.equal(p.length, 3, 'input not mutated');
});

test('placeQuickStep: normalizations replace each other instead of stacking', () => {
  const p = [{ type: 'smooth.savgol' }, { type: 'normalize.max' }, { type: 'peaks.find' }];
  const r = placeStep(p, { type: 'normalize.at', at: 500 });
  assert.deepEqual(types(r.pipeline), ['smooth.savgol', 'normalize.at', 'peaks.find']);
  assert.equal(r.pipeline[1].at, 500);
  assert.equal(r.index, 1);
});

test('placeQuickStep: a disabled normalization is left alone', () => {
  const p = [{ type: 'normalize.max', enabled: false }];
  const r = placeStep(p, { type: 'normalize.minmax' });
  assert.deepEqual(types(r.pipeline), ['normalize.max', 'normalize.minmax']);
  assert.equal(r.index, 1);
});

test('placeQuickStep: zero at x goes before the normalization, and replaces an earlier zero', () => {
  const p = [{ type: 'smooth.savgol' }, { type: 'normalize.max' }];
  const r = placeStep(p, { type: 'baseline.offset', at: 800 });
  assert.deepEqual(types(r.pipeline), ['smooth.savgol', 'baseline.offset', 'normalize.max']);
  assert.equal(r.index, 1);
  const again = placeStep(r.pipeline, { type: 'baseline.offset', at: 750 });
  assert.equal(again.pipeline.length, 3);
  assert.equal(again.pipeline[1].at, 750);
});

test('quick actions are registered operations with strings in every language', () => {
  for (const a of QUICK_ACTIONS) {
    assert.ok(listOperations().some((o) => o.id === a.type), a.type);
  }
  for (const lang of ['en', 'es']) {
    setLanguage(lang);
    for (const a of QUICK_ACTIONS) assert.notEqual(t(`sci.quick.${a.key}`), `sci.quick.${a.key}`, `${lang} ${a.key}`);
  }
  setLanguage('en');
});

test('formatQuickX: short, exact enough, empty for non-numbers', () => {
  assert.equal(formatQuickX(452.30000001), '452.3');
  assert.equal(formatQuickX(1.23456789e-5), '0.0000123457');
  assert.equal(formatQuickX(NaN), '');
});

test('STAGES cover every operation family exactly once, in workflow order', () => {
  const families = STAGES.flatMap((st) => st.families);
  assert.equal(new Set(families).size, families.length);
  for (const [family] of menuGroups()) assert.ok(families.includes(family), `${family} has no stage`);
  assert.deepEqual(STAGES.map((st) => st.key), ['prepare', 'clean', 'scale', 'measure', 'series']);
  assert.ok(stageRank('convert.axis') < stageRank('smooth.savgol'));
  assert.ok(stageRank('baseline.arpls') < stageRank('normalize.max'));
  assert.ok(stageRank('normalize.max') < stageRank('peaks.find'));
  assert.ok(stageRank('peaks.find') < stageRank('kinetics.zero_order'));
  assert.equal(stageRank('nope.op'), STAGES.length);
});

test('placeStep keeps the pipeline in stage order whatever is added first', () => {
  let p = [];
  for (const type of ['peaks.find', 'normalize.max', 'smooth.savgol', 'convert.axis', 'series.mean', 'baseline.arpls']) {
    p = placeStep(p, { type }).pipeline;
  }
  assert.deepEqual(types(p), ['convert.axis', 'smooth.savgol', 'baseline.arpls', 'normalize.max', 'peaks.find', 'series.mean']);
});

test('placeStep respects a hand-made order: the new step goes after the last of its stage or earlier', () => {
  const p = [{ type: 'peaks.find' }, { type: 'smooth.savgol' }];
  const r = placeStep(p, { type: 'normalize.max' });
  assert.deepEqual(types(r.pipeline), ['peaks.find', 'smooth.savgol', 'normalize.max']);
});

test('changesYScale: rescaling steps reset the y range, smoothing and analyses do not', () => {
  for (const ty of ['normalize.at', 'baseline.offset', 'derivative.savgol', 'convert.axis', 'optical.kubelka_munk']) assert.ok(changesYScale(ty), ty);
  for (const ty of ['smooth.savgol', 'peaks.find', 'optical.tauc']) assert.ok(!changesYScale(ty), ty);
});

test('baseline anchors chosen on the plot: added in order, a click on one takes it out', async () => {
  const { toggleAnchor } = await import('../../src/ui/sciencePanel.js');
  let a = toggleAnchor([], 520.000001);
  a = toggleAnchor(a, 380.4);
  a = toggleAnchor(a, 700);
  assert.deepEqual(a, [380.4, 520, 700]);
  assert.deepEqual(toggleAnchor(a, 521, 2), [380.4, 700]);   // near 520: out
  assert.deepEqual(toggleAnchor(a, 600, 2), [380.4, 520, 600, 700]);
  assert.deepEqual(toggleAnchor(undefined, NaN), []);
});
