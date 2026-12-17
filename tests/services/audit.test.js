import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/science/index.js';
import { applyPipelineDetailed } from '../../src/services/pipeline.js';
import { summarize, change, paramsOf, auditForAssistant, AUDIT_FORMAT } from '../../src/services/audit.js';
import { getOperation } from '../../src/science/index.js';

const x = Array.from({ length: 301 }, (_, i) => 200 + 2 * i);
const y = x.map((v, i) => 0.2 + 0.0005 * (v - 200) + Math.exp(-(((v - 450) / 20) ** 2)) + 0.6 * Math.exp(-(((v - 620) / 25) ** 2)) + 0.004 * Math.sin(i * 1.7));

test('each step leaves its record: parameters written and by default, in and out, change, notes, time', () => {
  const r = applyPipelineDetailed([x, y], 0, [1], [
    { type: 'smooth.savgol', window: 9 },
    { type: 'baseline.arpls' },
    { type: 'peaks.find' },
    { type: 'smooth.median', enabled: false },
  ], { xUnit: 'nm', yQuantity: 'absorbance' });
  const [sg, bl, pk, off] = r.audit.steps;
  assert.equal(sg.op, 'smooth.savgol');
  assert.deepEqual(sg.params.given, { window: 9 });
  assert.deepEqual(sg.params.defaults, { order: 3, grid: 'auto' });
  assert.equal(sg.columns[0].in.n, 301);
  assert.ok(sg.columns[0].change.changed > 0 && sg.columns[0].change.rms > 0 && sg.columns[0].change.rms < 0.01, 'a smoothing moves the curve a little');
  assert.ok(sg.notes.some((n) => n.code === 'AUDIT_SAVGOL_WINDOW' && n.params.span === 18 && n.column === 1));
  // The baseline says how many iterations it took and if it converged.
  const rep = bl.notes.find((n) => n.code === 'AUDIT_REPORT');
  assert.ok(rep && rep.params.iterations > 0 && typeof rep.params.converged === 'boolean');
  assert.ok(bl.columns[0].change.maxAbs > 0.1, 'the sloping baseline was taken off');
  // Peaks: how the candidates were thinned, and the result.
  assert.ok(pk.notes.some((n) => n.code === 'AUDIT_PEAKS_CANDIDATES'));
  const prom = pk.notes.find((n) => n.code === 'AUDIT_PEAKS_BY_PROMINENCE');
  assert.equal(prom.params.kept, 2);
  assert.equal(pk.columns[0].change.changed, 0, 'an analysis never changes the data');
  assert.ok(pk.results[0].keys.includes('peaks'));
  assert.ok(pk.diagnostics.some((d) => d.code === 'SCI_PROMINENCE_FROM_NOISE'));
  assert.equal(off.skipped, true);
  assert.ok(r.audit.steps.every((s) => s.skipped || s.ms >= 0));
  // For an assistant: JSON, its format, no Δy unless asked.
  const json = JSON.parse(JSON.stringify(auditForAssistant(r.audit)));
  assert.equal(json.format, AUDIT_FORMAT);
  assert.equal(json.steps[0].columns[0].change.delta, undefined);
  assert.ok(auditForAssistant(r.audit, { withDelta: true }).steps[0].columns[0].change.delta.length > 10);
});

test('a step that changes x is said: the grid in and out', () => {
  const r = applyPipelineDetailed([x, y], 0, [1], [{ type: 'convert.axis', to: 'eV' }], { xUnit: 'nm', yQuantity: 'absorbance' });
  const s = r.audit.steps[0];
  assert.equal(s.units.in.xUnit, 'nm');
  assert.equal(s.units.out.xUnit, 'eV');
  assert.ok(s.x && s.x.in.xMax === 800 && s.x.out.xMax > 6);
});

test('helpers: a summary, a change, the defaults of an operation', () => {
  assert.deepEqual(summarize([1, 2, 3], [5, null, 7]), { n: 2, missing: 1, xMin: 1, xMax: 3, yMin: 5, yMax: 7 });
  const c = change([1, 2, 3], [1, 1, 1], [1, 3, 1]);
  assert.deepEqual([c.changed, c.maxAbs, c.at], [1, 2, 2]);
  assert.equal(change([1], [1, 2], [1]).resampled, true);
  assert.deepEqual(paramsOf(getOperation('baseline.arpls'), { type: 'baseline.arpls', lambda: 1e4 }).given, { lambda: 1e4 });
});

test('fits, MCR-ALS, the global fit and the Tauc window say what they decided', async () => {
  const { auditFor } = await import('../../src/science/pipeline/runner.js');
  const { createSeries } = await import('../../src/science/model/series.js');
  const { mcrAls, globalFit } = await import('../../src/science/series/multivariate.js');
  // Band fitting: the seeds, the run, and a width that stopped on the limit you set.
  const r = applyPipelineDetailed([x, y], 0, [1], [
    { type: 'baseline.arpls' },
    { type: 'fit.deconvolve', centers: [450, 620], fwhm_guess: 30, fwhm_range: [10, 35], domain: 'native' },
  ], { xUnit: 'nm', yQuantity: 'absorbance' });
  const fit = r.audit.steps[1].notes;
  assert.ok(fit.some((n) => n.code === 'AUDIT_FIT_SEEDS' && n.params.how === 'given'));
  const done = fit.find((n) => n.code === 'AUDIT_FIT_DONE');
  assert.ok(done && done.params.iterations > 0 && done.params.chi2 >= 0 && typeof done.params.converged === 'boolean');
  assert.ok(fit.some((n) => n.code === 'AUDIT_FIT_AT_BOUND' && n.params.by === 'your_limit' && /fwhm/.test(n.params.param)), 'the 620 band (FWHM ≈ 41) is held at 35 by fwhm_range');
  // Tauc: the straight window it chose, and how many it tried.
  const E = Array.from({ length: 200 }, (_, i) => 2.5 + i * 0.01);
  const ab = E.map((e) => (e > 3.2 ? Math.sqrt(4 * (e - 3.2)) / e : 0) + 0.02);
  const tr = applyPipelineDetailed([E, ab], 0, [1], [{ type: 'optical.tauc', transition: 'direct' }], { xUnit: 'eV', yQuantity: 'absorbance' });
  const w = tr.audit.steps[0].notes.find((n) => n.code === 'AUDIT_LINEAR_WINDOW');
  assert.equal(w.params.how, 'steepest');
  assert.ok(w.params.from > 3.1 && w.params.r2 > 0.99);
  const search = tr.audit.steps[0].notes.find((n) => n.code === 'AUDIT_LINEAR_SEARCH');
  assert.ok(search.params.tried > 10 && search.params.passing >= 1);
  // MCR-ALS and the global fit on two species A → B.
  const xs = Array.from({ length: 121 }, (_, i) => 400 + 2 * i);
  const G = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));
  const times = [0, 2, 4, 6, 8, 10, 13, 16, 20, 25, 30, 40, 50, 60];
  const Y = times.map((t) => xs.map((v) => Math.exp(-0.08 * t) * G(v, 500, 30) + (1 - Math.exp(-0.08 * t)) * 0.8 * G(v, 580, 40)));
  const s = createSeries({ x: xs, Y, rows: times.map((t) => ({ time: t })), timeUnit: 'min' });
  const notes = [];
  mcrAls(s, { components: 2 }, auditFor(notes, {}));
  const md = notes.find((n) => n.code === 'AUDIT_MCR_DONE');
  assert.ok(notes.some((n) => n.code === 'AUDIT_MCR_START' && n.params.at.length === 2));
  assert.ok(md && md.params.iterations >= 1 && md.params.path.length >= 1 && md.params.path.length <= 9);
  const g = [];
  globalFit(s, { model: 'a_to_b' }, auditFor(g, {}));
  assert.ok(g.some((n) => n.code === 'AUDIT_GLOBAL_GRID' && n.params.kept === 3));
  assert.equal(g.filter((n) => n.code === 'AUDIT_GLOBAL_START').length, 3);
});

test('the record says how the file was read', async () => {
  const { readingOf } = await import('../../src/services/audit.js');
  const r = readingOf({
    format: 'text', status: 'partial', body: { start: 8, end: 2809 }, totalRows: 2801, failedRows: 3, numColumns: 7,
    segments: [{ resolution: ['dec', 'dec'] }], firstRow: '450\t0,123\t0,456', looseRows: [{ row: 2801, content: 'END OF DATA' }],
  }, { layout: 'rows' });
  assert.deepEqual([r.reader, r.separator, r.decimal, r.header_lines, r.rows, r.rows_failed, r.lines_left_out, r.layout], ['text', 'tab', 'comma', 8, 2801, 3, 1, 'rows']);
  assert.equal(readingOf({ format: 'text', status: 'ok', body: { start: 1 }, segments: [{ resolution: ['sep'] }], firstRow: '450,0.123', totalRows: 5 }).separator, 'comma');
  assert.equal(readingOf({ format: 'text', status: 'ok', body: { start: 1 }, segments: [{ resolution: ['sep'] }], firstRow: '450,0.123' }).decimal, 'point');
  assert.equal(readingOf({ format: 'jcamp', status: 'ok', units: { x: '1/CM', y: 'ABSORBANCE' } }).declared.x, '1/CM');
});
