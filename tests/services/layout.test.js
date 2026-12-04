// services/layout.test.js — tables that need one more step before
// plotting: spectra in rows, X declared in the header, x/y pairs on
// different grids. Small hand-made files first, then the real ones in
// examples/ that showed each shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { compile } from '../../src/main.js';
import { detectLayouts, applyLayout, layoutQuestion, layoutChoice, layoutNames } from '../../src/services/layout.js';
import { guessColumnNames } from '../../src/services/seriesTimes.js';

const read = async (name, text) => compile({ name, text: async () => text });
const ex = new URL('../../examples/', import.meta.url);
const readExample = (rel) => read(rel, readFileSync(new URL(rel, ex), 'utf8'));

function rowsFile({ header = true, labels = true } = {}) {
  const xs = Array.from({ length: 30 }, (_, i) => 400 + 2 * i);
  const lines = [];
  if (header) lines.push(['Sample', ...xs].join(','));
  for (let s = 0; s < 4; s++) {
    const ys = xs.map((x) => (Math.exp(-(((x - 440 - 5 * s) / 10) ** 2)) * (s + 1)).toFixed(5));
    lines.push([labels ? `S${s + 1}` : '', ...ys].filter((c, i) => labels || i > 0).join(','));
  }
  return lines.join('\n') + '\n';
}

test('transpose: axis in the header, one spectrum per row, row labels as names', async () => {
  const r = await read('rows.csv', rowsFile());
  const [p] = detectLayouts(r);
  assert.equal(p?.kind, 'transpose');
  assert.equal(p.rows.length, 4);
  assert.equal(p.axes[0].from, 400);
  const t = applyLayout(p, r);
  assert.equal(t.columns.length, 5);
  assert.equal(t.columns[0].length, 30);
  assert.equal(t.columns[0][29], 458);
  assert.deepEqual(Object.values(t.names), ['S1', 'S2', 'S3', 'S4']);
  // The peak of S1 is at 440, as written in its row.
  const y = t.columns[1];
  assert.equal(t.columns[0][y.indexOf(Math.max(...y))], 440);
});

test('transpose: nothing is proposed for an ordinary table (X in a column)', async () => {
  const lines = ['x,a,b'];
  for (let i = 0; i < 50; i++) lines.push(`${i},${Math.sin(i / 5)},${Math.cos(i / 7)}`);
  assert.deepEqual(detectLayouts(await read('cols.csv', lines.join('\n'))), []);
});

test('header_axis: *START/*STEP/*COUNT and counts four per row', async () => {
  // Enough rows that the counts, not the header lines, are the table.
  const counts = Array.from({ length: 42 }, (_, i) => 30 + ((i * 37) % 23));
  const body = [];
  for (let i = 0; i < counts.length; i += 4) body.push(counts.slice(i, i + 4).join(', '));
  const text = ['*TYPE = Raw', '*START = 10', '*STOP = 10.82', '*STEP = 0.02', '*COUNT = 42', ...body].join('\n') + '\n';
  const r = await read('scan.asc', text);
  const [p] = detectLayouts(r);
  assert.equal(p?.kind, 'header_axis');
  const t = applyLayout(p, r);
  assert.deepEqual(t.columns[1], counts);
  assert.equal(t.columns[0][0], 10);
  assert.equal(t.columns[0][41], 10.82);
});

test('xy_pairs: grids one row apart are interpolated onto the reference X, never extrapolated', async () => {
  const lines = ['nm,A,nm,A'];
  for (let i = 0; i < 40; i++) {
    const x1 = 500 + i, x2 = 500.5 + i;
    lines.push(`${x1},${Math.sin(x1 / 6).toFixed(6)},${x2},${(2 * x2).toFixed(6)}`);
  }
  const r = await read('pairs.csv', lines.join('\n'));
  const [p] = detectLayouts(r);
  assert.equal(p?.kind, 'xy_pairs');
  assert.equal(p.sameGrid, false);
  const t = applyLayout(p, r);
  assert.equal(t.columns.length, 3);
  assert.equal(t.columns[2][0], null); // 500 is outside 500.5…539.5
  assert.ok(Math.abs(t.columns[2][10] - 1020) < 1e-9); // 2·510, linear
  assert.equal(t.note.key, 'layout.note.pairs_interpolated');
});

test('xy_pairs: a plain duplicated X is left to deduplicateColumns', async () => {
  const lines = ['nm,A,nm,B'];
  for (let i = 0; i < 40; i++) lines.push(`${500 + i},${Math.sin(i / 3)},${500 + i},${Math.cos(i / 3)}`);
  assert.deepEqual(detectLayouts(await read('dup.csv', lines.join('\n'))), []);
});

test('question and answers: proposed reading first, "keep" maps to null', async () => {
  const r = await read('rows.csv', rowsFile());
  const q = layoutQuestion(detectLayouts(r)[0]);
  assert.equal(q.default, 'axis:0');
  assert.equal(q.options.at(-1).value, 'keep');
  assert.equal(layoutChoice('keep'), null);
  assert.equal(layoutChoice('axis:1'), 1);
  assert.equal(layoutChoice('apply'), 0);
});

test('real: plant spectra in rows (Sample,ID,350…2500) → 59 spectra of 1651 points', async () => {
  const r = await readExample('raman/public/plants_spectra_in_rows.csv');
  const [p] = detectLayouts(r);
  assert.equal(p.kind, 'transpose');
  const t = applyLayout(p, r);
  assert.equal(t.columns.length, 60);
  assert.equal(t.columns[0][0], 350);
  assert.equal(t.columns[0].at(-1), 2000);
  assert.match(t.names[1], /^ID01 ISS/);
});

test('real: Rigaku .asc → X rebuilt from *START and *STEP', async () => {
  const r = await readExample('xrd/public/rigaku_miniflex_CdO_In2O3.asc');
  const [p] = detectLayouts(r);
  assert.equal(p.kind, 'header_axis');
  assert.equal(p.step, 0.02);
  const t = applyLayout(p, r);
  assert.equal(t.columns[0][0], 10);
  assert.deepEqual(t.columns[1].slice(0, 4), [35, 39, 24, 30]);
  assert.equal(t.columns[1].length, 4001); // the last row holds one count
  assert.equal(t.columns[0].at(-1), 90);
  assert.equal(t.columns[1].at(-1), 32);
});

test('real: DRS x/y pairs — the last two pairs sit one row off and are interpolated', async () => {
  const r = await readExample('reflectance/public/drs_CuCHA_wavenumber_xy_pairs.txt');
  const [p] = detectLayouts(r);
  assert.equal(p.kind, 'xy_pairs');
  assert.equal(p.n, 8);
  assert.equal(p.sameGrid, false);
});

test('real: quencher UV pairs with grids that match row by row are copied', async () => {
  const r = await readExample('uv-vis/public/quenchers_uv_xy_pairs.csv');
  const [p] = detectLayouts(r);
  assert.equal(p.kind, 'xy_pairs');
  assert.equal(p.sameGrid, true);
  const t = applyLayout(p, r);
  assert.equal(t.note.key, 'layout.note.pairs_copied');
  // `Abs` six times over the y columns; the sample names sit over the x columns.
  const names = layoutNames(t, r, guessColumnNames);
  assert.equal(names[0], 'Wavelength (nm)');
  assert.deepEqual([names[1], names[2], names[6]], ['4EtAn 10-4', 'Pyr 10-4', 'MesAcrMe-10-4']);
});

const cspb = 'uv-vis/public/_large/cspbbr3/Submission for Dryad (dataset)/CsPbBr_synthesis.csv';
test('real (fetched, optional): CsPbBr₃ — two axes in one header, both offered', { skip: !existsSync(new URL(cspb, ex)) }, async () => {
  const r = await readExample(cspb);
  const [p] = detectLayouts(r);
  assert.equal(p.kind, 'transpose');
  assert.deepEqual(p.axes.map((a) => [a.prefix, a.from, a.to]), [['', 250, 700], ['e', 400, 550]]);
  assert.equal(applyLayout(p, r, 0).names[1], 'p0A1');
});

test('the other public files are left as they are', async () => {
  for (const rel of [
    'ftir/public/plasticulture_film_aging_triplicates.csv',
    'uv-vis/instrument/cary60_pvdf_hfp_40pctgo_2025-05-13.csv',
    'electrochemistry/public/cv_PCD2_THF.txt',
    'raman/public/minerals_grain_size_60_spectra.csv',
    'reflectance/public/soils_vswir_350-2500nm.csv',
  ]) assert.deepEqual(detectLayouts(await readExample(rel)), [], rel);
});
