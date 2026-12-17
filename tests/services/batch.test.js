// services/batch.test.js — phase S3d: batch processing and file-name metadata
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../../src/main.js';
import { runBatch, flattenValues, toCSV, batchRecord } from '../../src/services/batch.js';
import { compilePattern, parseFileName, previewNames } from '../../src/services/filenameMeta.js';

const G = (x, c, w) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
function rng(seed = 7) {
  let s = seed >>> 0;
  const u = () => ((s = (1664525 * s + 1013904223) >>> 0) + 0.5) / 4294967296;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}
const file = (name, text) => ({ name, text: async () => text });
/** A methylene-blue spectrum file: wavelength,absorbance (step nm). */
function mbFile(name, c, { step = 1, seed = 1 } = {}) {
  const n = rng(seed);
  const rows = ['Wavelength (nm),Abs'];
  for (let x = 500; x <= 750; x += step) rows.push(`${x},${(c * (G(x, 664, 60) + 0.45 * G(x, 612, 50)) + 0.001 * n()).toFixed(6)}`);
  return file(name, rows.join('\n') + '\n');
}

test('filename pattern: fields, units, decimal comma, no guessing', () => {
  const p = compilePattern('{sample}_{time:min}min_r{replicate}');
  assert.deepEqual(parseFileName('MB-TiO2_15min_r2.csv', p), { ok: true, meta: { sample: 'MB-TiO2', time: 15, replicate: 2 }, units: { time: 'min' } });
  assert.deepEqual(parseFileName('data/MB_2,5min_r1.txt', p).meta, { sample: 'MB', time: 2.5, replicate: 1 });
  assert.equal(parseFileName('MB_dark_r1.csv', p).ok, false);
  assert.equal(parseFileName('mb_15MIN_R2.csv', p).ok, true); // case-insensitive
  assert.deepEqual(parseFileName('std_0.5mgL.csv', compilePattern('std_{conc}mgL')).meta, { conc: 0.5 });
  assert.deepEqual(parseFileName('run3_ABC_t30.csv', compilePattern('*_{label}_t{time:s}')).meta, { label: 'ABC', time: 30 });
  assert.equal(compilePattern('no fields').error, 'no_fields');
  assert.equal(compilePattern('{a}_{a}').error, 'duplicate');
  const pv = previewNames(['a_1min_r1.csv', 'oops.csv'], '{sample}_{time:min}min_r{replicate}');
  assert.deepEqual(pv.rows.map((r) => r.ok), [true, false]);
});

test('flattenValues: estimates, scalars and tables in long form', () => {
  const rows = flattenValues({
    k_app: { value: 0.02, stderr: 0.001, unit: 'min⁻¹', method: 'x' },
    best_model: 'first_order',
    models: [{ model: 'zero_order', aic: -3 }, { model: 'first_order', aic: -9 }],
    x_grid: [1, 2, 3],
  });
  assert.deepEqual(rows[0], { field: 'k_app', value: 0.02, stderr: 0.001, unit: 'min⁻¹' });
  assert.ok(rows.some((r) => r.field === 'models.first_order.aic' && r.value === -9));
  assert.ok(!rows.some((r) => r.field.startsWith('x_grid')));
  assert.equal(toCSV([{ a: 1, b: 'x,y' }, { a: 2, c: 'q"q' }]), 'a,b,c\n1,"x,y",\n2,,"q""q"\n');
});

const TIMES = [0, 10, 20, 30, 45, 60];
const campaign = () => [
  ...TIMES.map((t, i) => mbFile(`MB_${t}min_r1.csv`, 0.9 * Math.exp(-0.02 * t), { seed: i + 1, step: t === 30 ? 2 : 1 })),
  file('notes.csv', 'this is not\na spectrum at all\n'),
];

test('runBatch (series): a degradation campaign, one file per time → k from the file names', async () => {
  const progress = [];
  const out = await runBatch(campaign(), {
    compile, mode: 'series', pattern: 'MB_{time:min}min_r{replicate}',
    units: { xUnit: 'nm', yQuantity: 'absorbance' },
    pipeline: [{ type: 'kinetics.pseudo_first_order', signal: 'max', range: [600, 720] }],
    onProgress: (d, n) => progress.push([d, n]),
  });
  const notes = out.files.find((f) => f.name === 'notes.csv');
  assert.equal(notes.status, 'failed');
  assert.equal(out.files.filter((f) => f.status !== 'failed').length, 6);
  assert.ok(out.series.diagnostics.some((d) => d.code === 'BATCH_GRIDS_RESAMPLED'));
  assert.equal(out.series.timeUnit, 'min');
  const k = out.tidy.find((r) => r.op === 'kinetics.pseudo_first_order' && r.field === 'k_app');
  assert.ok(Math.abs(k.value - 0.02) < 5e-4, `${k.value}`);
  assert.equal(k.unit, 'min⁻¹');
  assert.equal(k.file, '(series)');
  assert.deepEqual(progress.at(-1), [7, 7]);
});

test('runBatch: an empty file is reported as empty, and the rest go on', async () => {
  const files = [...campaign().slice(0, 2), { name: 'MB_150min_r1.csv', size: 0, text: async () => '' }];
  const out = await runBatch(files, { compile, mode: 'files' });
  const bad = out.files.find((f) => f.name === 'MB_150min_r1.csv');
  assert.equal(bad.status, 'failed');
  assert.equal(bad.diagnostics[0].code, 'BATCH_EMPTY_FILE');
  assert.equal(out.files.filter((f) => f.status !== 'failed').length, 2);
});

test('runBatch (files): every file processed alike; tidy rows carry the file-name metadata', async () => {
  const out = await runBatch(campaign(), {
    compile, mode: 'files', pattern: 'MB_{time:min}min_r{replicate}',
    units: { xUnit: 'nm', yQuantity: 'absorbance' },
    pipeline: [{ type: 'smooth.savgol', window: 9, order: 3 }, { type: 'peaks.find' }],
  });
  const ok = out.files.filter((f) => f.status !== 'failed');
  assert.equal(ok.length, 6);
  const counts = out.tidy.filter((r) => r.field === 'count');
  assert.equal(counts.length, 6);
  const at45 = counts.find((r) => r.time === 45);
  assert.equal(at45.file, 'MB_45min_r1.csv');
  assert.equal(at45.replicate, 1);
  assert.ok(out.files.find((f) => f.name === 'notes.csv').diagnostics.some((d) => d.code === 'BATCH_COMPILE_FAILED'));
  assert.ok(toCSV(out.tidy).startsWith('file,time,replicate,column,step,op,field,value,stderr,unit'));
});

test('runBatch (series): without times, the series follows the temperature in the names, not the file order', async () => {
  const files = [10, 125, 4, 300, 50].map((T, i) => mbFile(`PL_${T}K.csv`, 1 / (1 + T / 100), { seed: i + 3 }));
  const out = await runBatch(files, {
    compile, mode: 'series', pattern: 'PL_{temp}K',
    units: { xUnit: 'nm', yQuantity: 'absorbance' },
    pipeline: [{ type: 'series.track_maximum', range: [600, 720] }],
  });
  const order = out.series.y.map((c) => out.series.labels[c]);
  assert.deepEqual(order, ['PL_4K.csv', 'PL_10K.csv', 'PL_50K.csv', 'PL_125K.csv', 'PL_300K.csv']);
  // The band is followed against the temperature, which the series carries (to open it in the workbench too).
  const track = out.series.results.find((r) => r.op === 'series.track_maximum').result;
  assert.deepEqual(track.plot.x, [4, 10, 50, 125, 300]);
  assert.equal(track.plot.xUnit, 'K');
  assert.deepEqual(out.series.y.map((c) => out.series.temps[c]), [4, 10, 50, 125, 300]);
  assert.equal(out.series.tempUnit, 'K');
});

test('runBatch (series): no numbers from the pattern → natural order of the names', async () => {
  const files = ['s10.csv', 's2.csv', 's1.csv'].map((n, i) => mbFile(n, 1, { seed: i + 9 }));
  const out = await runBatch(files, { compile, mode: 'series', units: { xUnit: 'nm', yQuantity: 'absorbance' }, pipeline: [] });
  assert.deepEqual(out.series.y.map((c) => out.series.labels[c]), ['s1.csv', 's2.csv', 's10.csv']);
});

test('the record of a batch: how each file was read and what each step did, per file and for the series', async () => {
  const pipeline = [{ type: 'smooth.savgol', window: 9, order: 2 }, { type: 'kinetics.pseudo_first_order', signal: 'max', range: [600, 720] }];
  const units = { xUnit: 'nm', yQuantity: 'absorbance' };
  const files = await runBatch(campaign(), { compile, mode: 'files', units, pipeline: pipeline.slice(0, 1) });
  const rf = batchRecord(files);
  const one = rf.files.find((f) => f.name === 'MB_0min_r1.csv');
  assert.equal(one.reading.reader, 'text');
  assert.ok(one.reading.rows > 100);
  assert.equal(one.record.steps[0].op, 'smooth.savgol');
  assert.equal(one.record.steps[0].params.given.window, 9);
  assert.ok(one.record.steps[0].columns[0].change.rms > 0, 'the smoothing moved the curve');
  assert.equal(rf.files.find((f) => f.name === 'notes.csv').record, undefined, 'a file not read has no steps');
  const series = await runBatch(campaign(), { compile, mode: 'series', pattern: 'MB_{time:min}min_r{replicate}', units, pipeline });
  const rs = batchRecord(series, { recipe: 'test' });
  assert.equal(rs.recipe, 'test');
  assert.deepEqual(rs.series.steps.map((s) => s.op), ['smooth.savgol', 'kinetics.pseudo_first_order']);
  assert.equal(rs.series.file.files.length, 6);
  assert.equal(rs.files.find((f) => f.name === 'MB_30min_r1.csv').meta.time, 30);
  assert.doesNotThrow(() => JSON.stringify(rs));
});
