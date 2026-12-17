// The report (ui/summary.js buildReport): one model of the work, written
// as Markdown, HTML and JSON that say the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage } from '../../src/i18n.js';
import { buildReport, reportMarkdown, reportJSON, readingText, MAX_ROWS } from '../../src/ui/summary.js';
import { reportHtml } from '../../src/ui/reportHtml.js';
import { REFERENCES } from '../../src/science/references.js';
import { estimate } from '../../src/science/model/result.js';
import '../../src/science/index.js';

setLanguage('en');

const SHA = 'ab'.repeat(32);
const inputs = (over = {}) => ({
  file: 'tio2 <b>&.csv', shape: '2 columns · 325 rows', size: 1234, sha256: SHA,
  reading: { reader: 'text', status: 'ok', separator: 'comma', decimal: 'point', header_lines: 1, rows: 325, rows_failed: 0, columns: 2 },
  x: 'Wavelength', series: ['R'], units: { xUnit: 'nm', yQuantity: 'reflectance_pct' }, outUnits: { xUnit: 'eV', yQuantity: 'tauc' },
  pipeline: [{ type: 'smooth.savgol', window: 11, order: 2 }, { type: 'optical.tauc', transition: 'indirect' }, { type: 'baseline.offset', at: 790, enabled: false }],
  results: [
    { step: 1, op: 'optical.tauc', column: 1, result: { values: { band_gap: estimate(2.87574, { stderr: 0.00093, unit: 'eV', method: 'Tauc, x-intercept' }), r2: 0.9999 } } },
  ],
  diagnostics: [{ severity: 'warn', code: 'SCI_FEW_POINTS', params: { step: 1, column: 1, n: 5 } }],
  columnLabel: (i) => `S${i}`, recipeYaml: 'pipeline:\n  - type: optical.tauc\n', date: '2026-12-17',
  ...over,
});

test('the model holds the file and its SHA-256, how it was read, steps, results with their numbers, warnings and references', () => {
  const m = buildReport(inputs());
  assert.equal(m.kind, 'vispectra-report');
  assert.equal(m.data.sha256, SHA);
  assert.match(m.data.reading_text, /325/);
  assert.deepEqual(m.steps.map((s) => [s.op, s.enabled]), [['smooth.savgol', true], ['optical.tauc', true], ['baseline.offset', false]]);
  assert.deepEqual(m.steps[0].params, { window: 11, order: 2 });
  const gap = m.results[0].values.find((v) => v.key === 'band_gap');
  assert.deepEqual(gap.data, { value: 2.87574, stderr: 0.00093, unit: 'eV', method: 'Tauc, x-intercept' });
  assert.equal(gap.text, '2.87574 ± 0.00093 eV');
  assert.equal(m.warnings[0].step, 2);
  // References only for the steps that ran, from the science pages.
  assert.deepEqual(m.references.map((r) => r.op), ['smooth.savgol', 'optical.tauc'].filter((id) => REFERENCES[id]));
  assert.ok(m.references.length >= 1);
  assert.match(m.references[0].page, /^https:\/\/.+docs\/science\/.+\.md$/);
  assert.deepEqual(JSON.parse(reportJSON(m)), JSON.parse(JSON.stringify(m)));
});

test('the Markdown and the HTML say what the model says', () => {
  const m = buildReport(inputs());
  const md = reportMarkdown(m);
  const html = reportHtml(m);
  for (const s of [SHA, '2.87574 ± 0.00093 eV', 'Tauc, x-intercept', m.references[0].op, readingText(m.data.reading)]) {
    assert.ok(md.includes(s), `md: ${s}`);
    assert.ok(html.includes(s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')), `html: ${s}`);
  }
  assert.match(md, /## Where the methods come from/);
  // Text from a file is escaped; the page runs nothing and fetches nothing.
  assert.ok(html.includes('tio2 &lt;b&gt;&amp;.csv'));
  assert.doesNotMatch(html, /<b>&/);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"/);
  assert.doesNotMatch(html, /<script|<link|@import|url\(http/);
  assert.match(html, /<li class="off">/, 'a step that is off is shown as off');
  assert.match(html, /<code>smooth\.savgol<\/code>/);
});

test('the HTML shows the figure inline and every row; the Markdown cuts long tables', () => {
  const rows = Array.from({ length: MAX_ROWS + 5 }, (_, i) => ({ center: 400 + i, height: 1 }));
  const m = buildReport(inputs({
    pipeline: [{ type: 'peaks.find' }],
    results: [{ step: 0, op: 'peaks.find', column: 1, result: { values: { peaks: rows } } }],
    figure: { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><script>x()</script><path d="M0 0L1 1"/></svg>', width: 640, height: 400 },
  }));
  const html = reportHtml(m);
  assert.match(html, /<figure class="fig"><svg role="img" aria-label="The figure" viewBox="0 0 640 400" xmlns=/);
  assert.doesNotMatch(html, /<script>x\(\)/, 'a script in a figure is dropped');
  assert.equal((html.match(/<tr>/g) || []).length, 1 + MAX_ROWS + 5, 'the head and every row');
  assert.match(reportMarkdown(m), /and 5 more rows/);
});

test('in Spanish, the same model in Spanish', () => {
  setLanguage('es');
  try {
    const html = reportHtml(buildReport(inputs()));
    assert.match(html, /<html lang="es">/);
    assert.match(html, /De dónde vienen los métodos/);
  } finally { setLanguage('en'); }
});

test('the methods that come from the literature say where from', () => {
  for (const id of ['smooth.savgol', 'baseline.arpls', 'baseline.shirley', 'optical.tauc', 'optical.tauc_plot', 'optical.kubelka_munk', 'fit.deconvolve',
    'kinetics.pseudo_first_order', 'kinetics.zero_order', 'series.svd', 'series.mcr_als', 'xrd.scherrer', 'xrd.d_spacing', 'correct.x_shift',
    'xps.atomic_percent', 'echem.tafel', 'echem.cv_peaks', 'calibration.linear', 'calibration.quadratic', 'calibration.cls', 'normalize.snv', 'noise.estimate']) {
    assert.ok(REFERENCES[id]?.text.length > 10, id);
    assert.match(REFERENCES[id].page, /^docs\/science\/[a-z-]+\.md$/, id);
  }
});
