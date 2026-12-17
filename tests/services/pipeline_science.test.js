// services/pipeline_science.test.js — adapter between column UI and src/science/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPipeline, applyPipelineDetailed } from '../../src/services/pipeline.js';

const xDesc = [805, 804, 803, 802, 801, 800, 799, 798, 797, 796, 795];
const y = xDesc.map((x) => 0.1 + 0.001 * (805 - x));

test('science op runs per column and keeps the original (descending) row order', () => {
  const cols = [xDesc, y];
  const out = applyPipeline(cols, 0, [1], [{ type: 'baseline.offset', at: 805 }]);
  assert.equal(out[1].length, y.length);
  assert.ok(Math.abs(out[1][0]) < 1e-15);              // row 0 is x = 805
  assert.ok(Math.abs(out[1][10] - 0.01) < 1e-12);      // row 10 is x = 795
  assert.deepEqual(cols[1], y, 'input not mutated');
});

test('nulls survive the round trip (R100)', () => {
  const yy = [...y]; yy[3] = null;
  const out = applyPipeline([xDesc, yy], 0, [1], [{ type: 'smooth.median', window: 3 }]);
  assert.equal(out[1][3], null);
});

test('legacy and science steps can be mixed in one pipeline', () => {
  const out = applyPipeline([xDesc, y], 0, [1], [{ type: 'max' }, { type: 'normalize.minmax' }]);
  assert.equal(Math.max(...out[1]), 1);
  assert.equal(Math.min(...out[1]), 0);
});

test('refusals leave the column unchanged and are reported, not thrown', () => {
  const diags = [];
  const out = applyPipeline([xDesc, y], 0, [1],
    [{ type: 'baseline.scatter', region: [795, 805] }, { type: 'convert.axis', to: 'eV' }],
    { onDiagnostic: (d) => diags.push(d) });
  assert.deepEqual(out[1], y);
  assert.deepEqual(out[0], xDesc);
  assert.deepEqual(diags.map((d) => [d.code, d.params.step, d.params.column]),
    [['SCI_UNIT_REQUIRED', 0, 1], ['SCI_UNIT_REQUIRED', 1, 1]]);
});

test('disabled steps are skipped', () => {
  const out = applyPipeline([xDesc, y], 0, [1], [{ type: 'normalize.max', enabled: false }]);
  assert.deepEqual(out[1], y);
});

test('convert.axis rewrites the x column for the whole table, rows kept', () => {
  const extra = xDesc.map(() => 0.5);
  const r = applyPipelineDetailed([xDesc, y, extra], 0, [1], [{ type: 'convert.axis', to: 'eV' }], { xUnit: 'nm' });
  assert.equal(r.columns[0].length, xDesc.length);
  assert.ok(Math.abs(r.columns[0][0] - 1239.841984 / 805) < 1e-12); // row order kept
  assert.deepEqual(r.columns[1], y);                                // absorbance: only the axis changes
  assert.deepEqual(r.columns[2], extra);
  assert.equal(r.units.xUnit, 'eV');
});

test('interpolate.uniform resamples every column onto one shared grid', () => {
  const x = [200, 201.2, 201.9, 203.1, 204, 205.05, 206, 206.9, 208];
  const a = x.map((v) => v / 100), b = x.map((v, i) => (i < 2 ? null : 1));
  const r = applyPipelineDetailed([x, a, b], 0, [1], [{ type: 'interpolate.uniform', step: 1 }]);
  assert.deepEqual(r.columns[0], [200, 201, 202, 203, 204, 205, 206, 207, 208]);
  assert.ok(Math.abs(r.columns[1][3] - 2.03) < 1e-12);
  assert.equal(r.columns[2][0], null);       // no extrapolation before column b's data
  assert.equal(r.columns[2][4], 1);
});

test('resampling then Savitzky–Golay works on an uneven grid (Cary 60 case)', () => {
  const x = Array.from({ length: 60 }, (_, i) => 400 + i + (i % 3 === 0 ? 0.03 : -0.02));
  const yy = x.map((v) => Math.exp(-0.5 * ((v - 430) / 6) ** 2));
  let r = applyPipelineDetailed([x, yy], 0, [1], [{ type: 'smooth.savgol', window: 7, order: 3, grid: 'strict' }]);
  assert.equal(r.diagnostics[0].code, 'SCI_NONUNIFORM_GRID');
  r = applyPipelineDetailed([x, yy], 0, [1], [{ type: 'smooth.savgol', window: 7, order: 3 }]);
  assert.equal(r.diagnostics.filter((d) => d.severity === 'error').length, 0);
  assert.equal(r.diagnostics[0].code, 'SCI_GRID_RESAMPLED');
  r = applyPipelineDetailed([x, yy], 0, [1], [{ type: 'interpolate.uniform', step: 1 }, { type: 'smooth.savgol', window: 7, order: 3 }]);
  assert.equal(r.diagnostics.filter((d) => d.severity === 'error').length, 0);
});

test('units travel through the pipeline (%T → A, then A → α)', () => {
  const T = xDesc.map(() => 10);
  const r = applyPipelineDetailed([xDesc, T], 0, [1], [
    { type: 'convert.transmittance_to_absorbance' },
    { type: 'convert.absorbance_to_alpha', thickness_cm: 1 },
  ], { xUnit: 'nm', yQuantity: 'transmittance_pct' });
  assert.equal(r.diagnostics.filter((d) => d.severity === 'error').length, 0);
  assert.ok(Math.abs(r.columns[1][0] - Math.LN10) < 1e-12);
  assert.equal(r.units.yQuantity, 'alpha');
});

test('baseline steps return overlays aligned with the source rows', () => {
  const r = applyPipelineDetailed([xDesc, y], 0, [1], [{ type: 'baseline.offset', at: 805 }]);
  assert.equal(r.overlays.length, 1);
  assert.deepEqual([r.overlays[0].step, r.overlays[0].name, r.overlays[0].column], [0, 'baseline', 1]);
  assert.ok(r.overlays[0].values.every((v) => Math.abs(v - 0.1) < 1e-12));
});

test('units passed in options unlock unit-aware operations', () => {
  const out = applyPipeline([xDesc, y], 0, [1], [{ type: 'baseline.scatter', region: [795, 805] }],
    { xUnit: 'nm', yQuantity: 'absorbance' });
  assert.notDeepEqual(out[1], y);
});

test('resample: empty x cells do not stretch the grid down to 0', () => {
  const x = [], y = [];
  for (let i = 0; i < 50; i++) { x.push(300 + i * (i % 2 ? 1.02 : 0.98)); y.push(Math.sin(i / 5)); }
  x.push(null, null); y.push(null, null);   // trailing blank rows, as in multi-block CSVs
  const r = applyPipelineDetailed([x, y], 0, [1], [{ type: 'interpolate.uniform' }, { type: 'smooth.savgol', window: 5, order: 2 }]);
  const xs = r.columns[0].filter((v) => v !== null);
  assert.ok(Math.min(...xs) >= 300);
  assert.deepEqual(r.diagnostics.filter((d) => d.severity === 'error'), []);
});

// ── Series steps (phase S3b) ──
test('applyPipelineDetailed: series steps take all selected columns at once', () => {
  const x = Array.from({ length: 301 }, (_, i) => 750 - i); // descending, as many instruments write
  const G = (v, c, w) => Math.exp(-4 * Math.LN2 * ((v - c) / w) ** 2);
  const times = [0, 10, 20, 30, 45];
  const cols = [x, ...times.map((t) => x.map((v) => 0.9 * Math.exp(-0.02 * t) * G(v, 664, 60)))];
  const series = { times: { 1: 0, 2: 10, 3: 20, 4: 30, 5: 45 }, timeUnit: 'min' };
  const k = applyPipelineDetailed(cols, 0, [1, 2, 3, 4, 5], [
    { type: 'kinetics.pseudo_first_order', signal: 'max', range: [600, 720] },
  ], { xUnit: 'nm', yQuantity: 'absorbance', series });
  const r = k.results.find((q) => q.op === 'kinetics.pseudo_first_order');
  assert.ok(r, JSON.stringify(k.diagnostics));
  assert.equal(r.column, null);
  assert.ok(Math.abs(r.result.values.k_app.value - 0.02) < 1e-6);
  assert.equal(r.result.values.k_app.unit, 'min⁻¹');
  // No time at all: a clear diagnostic on that step.
  const noTime = applyPipelineDetailed(cols, 0, [2, 3, 4], [{ type: 'kinetics.zero_order' }],
    { xUnit: 'nm', yQuantity: 'absorbance', series: { times: {} } });
  assert.equal(noTime.diagnostics[0].code, 'SCI_TIME_REQUIRED');
  assert.equal(noTime.diagnostics[0].params.step, 0);
  // A spectrum without a time next to timed ones is left out and named.
  const mixed = applyPipelineDetailed(cols, 0, [1, 2, 3, 4], [{ type: 'kinetics.pseudo_first_order', signal: 'max', range: [600, 720] }],
    { xUnit: 'nm', yQuantity: 'absorbance', series: { times: { 2: 10, 3: 20, 4: 30 }, labels: { 1: 'baseline' } } });
  assert.equal(mixed.diagnostics[0].code, 'SCI_SPECTRA_WITHOUT_TIME');
  assert.equal(mixed.diagnostics[0].params.spectra, 'baseline');
  assert.equal(mixed.results[0].result.values.points, 3);
  // Difference spectra are written back into the table rows.
  const d = applyPipelineDetailed(cols, 0, [2, 3], [{ type: 'series.subtract' }], { xUnit: 'nm' });
  assert.ok(d.columns[2].every((v) => v === 0));
  assert.ok(Math.abs(d.columns[3][86] - (cols[3][86] - cols[2][86])) < 1e-15);
  assert.deepEqual(d.columns[0], x);
  // Calibration: concentrations per column; the column without one is the unknown.
  const cal = applyPipelineDetailed(cols, 0, [1, 2, 3, 4, 5], [{ type: 'calibration.inverse', signal: 'max', range: [600, 720] }],
    { xUnit: 'nm', yQuantity: 'absorbance', series: { conc: { 1: 0.9, 2: 0.9 * Math.exp(-0.2), 3: 0.9 * Math.exp(-0.4), 4: 0.9 * Math.exp(-0.6) }, concUnit: 'mg/L' } });
  const u = cal.results[0].result.values.unknowns;
  assert.equal(u.length, 1);
  assert.ok(Math.abs(u[0].c.value - 0.9 * Math.exp(-0.9)) < 1e-6);
  assert.equal(u[0].c.unit, 'mg/L');
});

// ── What analysis steps leave on the figure (figureOverlays) ──
const G = (x, c, w) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
const xs = Array.from({ length: 401 }, (_, i) => 400 + i * 0.5);
const two = xs.map((x) => 2 * G(x, 470, 8) + G(x, 540, 10) + 0.01);

test('figure overlays: peak marks of an analysis step stay on the final figure', () => {
  const r = applyPipelineDetailed([xs, two], 0, [1], [{ type: 'peaks.find' }]);
  const marks = r.figureOverlays.filter((o) => o.marker);
  assert.equal(marks.length, 1);
  const at = marks[0].values.map((v, i) => (v === null ? null : xs[i])).filter((v) => v !== null);
  assert.deepEqual(at, [470, 540]);
});

test('figure overlays: a later normalization moves the marks onto the final curve', () => {
  const r = applyPipelineDetailed([xs, two], 0, [1], [{ type: 'peaks.find' }, { type: 'normalize.max' }]);
  const m = r.figureOverlays.find((o) => o.marker);
  const i = xs.indexOf(470);
  assert.ok(Math.abs(m.values[i] - r.columns[1][i]) < 1e-12);
  assert.ok(Math.abs(m.values[i] - 1) < 1e-3);
});

test('figure overlays: 📌 off leaves a step out; baselines (transform curves) are never on the figure', () => {
  const off = applyPipelineDetailed([xs, two], 0, [1], [{ type: 'peaks.find', figure: false }]);
  assert.deepEqual(off.figureOverlays, []);
  assert.ok(off.overlays.length > 0, 'the preview still has them');
  const base = applyPipelineDetailed([xs, two], 0, [1], [{ type: 'baseline.offset', at: 400 }, { type: 'peaks.find' }]);
  assert.ok(base.figureOverlays.every((o) => o.op === 'peaks.find'));
});

test('figure overlays: a fit is dropped when a later step changes the data, and everything when x changes', () => {
  const fit = [{ type: 'fit.deconvolve', centers: [470, 540] }];
  const nm = { xUnit: 'nm' };
  const kept = applyPipelineDetailed([xs, two], 0, [1], fit, nm);
  assert.ok(kept.figureOverlays.some((o) => o.name === 'fit_total'), JSON.stringify(kept.diagnostics));
  const after = applyPipelineDetailed([xs, two], 0, [1], [...fit, { type: 'normalize.max' }], nm);
  assert.ok(!after.figureOverlays.some((o) => o.name === 'fit_total'));
  const moved = applyPipelineDetailed([xs, two], 0, [1], [{ type: 'peaks.find' }, { type: 'convert.axis', to: 'eV' }], { xUnit: 'nm' });
  assert.deepEqual(moved.figureOverlays, []);
});

test('series.align in the app: spectra over different ranges, then SVD on the common part', () => {
  // Two spectra over 300–700 nm and one over 350–650 (the rest empty, as a
  // batch of files with different ranges leaves it).
  const x = Array.from({ length: 401 }, (_, i) => 300 + i);
  const G = (v, c) => Math.exp(-(((v - c) / 50) ** 2));
  const cols = [x, x.map((v) => G(v, 500)), x.map((v) => 0.5 * G(v, 500) + 0.5 * G(v, 420)),
    x.map((v) => (v >= 350 && v <= 650 ? G(v, 420) : null))];
  const bare = applyPipelineDetailed(cols, 0, [1, 2, 3], [{ type: 'series.svd' }], { xUnit: 'nm' });
  assert.equal(bare.diagnostics[0].code, 'SCI_MISSING_DATA');
  const r = applyPipelineDetailed(cols, 0, [1, 2, 3], [{ type: 'series.align' }, { type: 'series.svd' }], { xUnit: 'nm' });
  const svd = r.results.find((q) => q.op === 'series.svd');
  assert.ok(svd, JSON.stringify(r.diagnostics));
  assert.equal(svd.result.values.rank, 2);
  assert.equal(r.columns[1][0], null); // 300 nm: outside the common range now
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_ALIGN_DONE'));
});
