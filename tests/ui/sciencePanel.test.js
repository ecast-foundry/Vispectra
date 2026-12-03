// ui/sciencePanel.test.js — DOM-free helpers of the processing panel
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNumber, parseNumberList, defaultParams, menuGroups, groupDiagnostics, formatDiagnostic, DEFAULT_OPERATION,
} from '../../src/ui/sciencePanel.js';
import { listOperations } from '../../src/science/index.js';
import { setLanguage } from '../../src/i18n.js';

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
  assert.deepEqual(menuGroups().slice(-3).map(([f]) => f), ['series', 'kinetics', 'calibration']);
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
