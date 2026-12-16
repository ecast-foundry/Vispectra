// The analysis as text (ui/summary.js): data, steps, results ± SE with
// method, warnings, the recipe; long tables cut.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage } from '../../src/i18n.js';
import { buildSummary, stepLine, MAX_ROWS } from '../../src/ui/summary.js';
import { estimate } from '../../src/science/model/result.js';

setLanguage('en');

test('a step reads as a line with its parameters, and says when it is off', () => {
  assert.match(stepLine({ type: 'smooth.savgol', window: 15, order: 2 }, 0), /^1\. .+ \(`smooth\.savgol`\): .+ 15, .+ 2$/);
  assert.match(stepLine({ type: 'baseline.offset', at: 790, enabled: false }, 1), /^2\. .*`baseline\.offset`.*790 — off/);
  assert.match(stepLine({ type: 'kinetics.pseudo_first_order', range: [600, 700] }, 2), /600–700/);
});

test('the summary has the data, the steps, the results with error and method, the warnings and the recipe', () => {
  const md = buildSummary({
    file: 'tio2.csv', shape: '2 columns · 325 rows', x: 'Wavelength', series: ['R'],
    units: { xUnit: 'nm', yQuantity: 'reflectance_pct' }, outUnits: { xUnit: 'eV', yQuantity: 'tauc' },
    pipeline: [{ type: 'optical.tauc', transition: 'indirect' }],
    results: [{ step: 0, op: 'optical.tauc', column: 1, result: { values: { band_gap: estimate(2.87574, { stderr: 0.00093, unit: 'eV', method: 'Tauc, x-intercept' }), r2: 0.9999 } } }],
    diagnostics: [{ severity: 'warn', code: 'SCI_FEW_POINTS', params: { step: 0, column: 1, n: 5 } }],
    columnLabel: (i) => `S${i}`, recipeYaml: 'pipeline:\n  - type: optical.tauc\n', date: '2026-12-16',
  });
  for (const s of ['# Analysis: tio2.csv', 'Vispectra v', '## Data', '2 columns · 325 rows', '→ after the steps', '## Steps, in order', '`optical.tauc`',
    '2.87574 ± 0.00093 eV', 'Method: Tauc, x-intercept', '## What Vispectra noticed', '⚠ step 1', '```yaml', 'llms.txt']) assert.ok(md.includes(s), s);
});

test('many series make one table; long tables are cut and counted', () => {
  const results = [1, 2, 3].map((c) => ({ step: 0, op: 'integrate.area', column: c, result: { values: { area: estimate(c * 10, { stderr: 0.5 }) } } }));
  const md = buildSummary({ pipeline: [{ type: 'integrate.area' }], results, columnLabel: (i) => `S${i}` });
  assert.match(md, /\| Series \| .* \|\n\|---\|---\|\n\| S1 \| 10\.00 ± 0\.50 \|/);
  const rows = Array.from({ length: MAX_ROWS + 7 }, (_, i) => ({ center: 400 + i, height: 1 }));
  const long = buildSummary({ pipeline: [{ type: 'peaks.find' }], results: [{ step: 0, op: 'peaks.find', column: 1, result: { values: { peaks: rows } } }] });
  assert.match(long, /and 7 more rows/);
  assert.match(buildSummary({}), /No steps/);
});
