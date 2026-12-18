// examples/public.test.js — real files from public datasets (see
// examples/SOURCES.md), read exactly as the app reads them:
// compile → unique columns → names from the header. Each test checks
// a fact that is visible in the raw file, so a misread shows up as a
// wrong number, not only as a failed compile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { compile } from '../../src/main.js';
import { deduplicateColumns, guessXColumn } from '../../src/services/columns.js';
import { guessColumnNames } from '../../src/services/seriesTimes.js';

const root = new URL('../../examples/', import.meta.url);
const TECHNIQUES = ['uv-vis', 'fluorescence', 'reflectance', 'raman', 'ftir', 'xrd', 'electrochemistry', 'nmr', 'mass-spec', 'edge-cases'];

function walk(dir) {
  return readdirSync(new URL(dir, root)).flatMap((name) => {
    const rel = `${dir}${name}`;
    return statSync(new URL(rel, root)).isDirectory() ? walk(`${rel}/`) : [rel];
  });
}

/** Every file in <technique>/public/, but not the fetched _large/ sets. */
const publicFiles = () => TECHNIQUES.flatMap((t) => walk(`${t}/public/`)).filter((f) => !/_large\//.test(f));

async function open(rel) {
  const text = readFileSync(new URL(rel, root), 'utf8');
  const r = await compile({ name: rel, text: async () => text });
  assert.equal(r.status, 'ok', `${rel}: ${r.status}`);
  const { unique, originalIndices } = deduplicateColumns(r.columns);
  const names = guessColumnNames(r.preamble || [], originalIndices, r.firstRow) || {};
  return { r, columns: unique, names, x: guessXColumn(unique, names) };
}

const finite = (c) => c.filter(Number.isFinite);

// Tables of names, not of numbers: "augite_63-106,augite,63-106". Read as
// data they gave columns of nulls and a stray 25 (from "<25") with status
// ok; now no row reads as data (R118), and the reader says so.
const NOT_DATA = ['raman/public/minerals_grain_size_metadata.csv'];

test('public: a table of names is not read as data', async () => {
  for (const f of NOT_DATA) {
    const text = readFileSync(new URL(f, root), 'utf8');
    const r = await compile({ name: f, text: async () => text });
    assert.equal(r.status, 'failed', f);
  }
});

test('public: every data file compiles, with no failed rows', async () => {
  const files = publicFiles().filter((f) => !NOT_DATA.includes(f));
  assert.ok(files.length >= 40, `${files.length} files`);
  for (const f of files) {
    const { r } = await open(f);
    assert.equal(r.failedRows, 0, f);
  }
});

test('public: CHI potentiostat ", " separators give five named columns (R111)', async () => {
  const f = await open('electrochemistry/public/chi660e_eis_NiOH2.txt');
  assert.equal(f.columns.length, 5);
  assert.deepEqual(Object.values(f.names), ['Freq/Hz', "Z'/ohm", 'Z"/ohm', 'Z/ohm', 'Phase/deg']);
  assert.equal(f.columns[0][0], 9995);
  assert.equal(f.columns[1][0], 52.92);
  assert.equal(f.columns[4][0], -10.7);
});

test('public: a header with digits in a name is not the first data row (R112)', async () => {
  const f = await open('uv-vis/public/diesel_DE80_digits_in_header.csv');
  assert.equal(f.columns[0][0], 400);
  assert.equal(f.columns[0].length, 351);
  assert.equal(f.names[1], 'Abs Diesel_DE80_1');
});

test('public: Rigaku .asc counts, four per row, read as four columns without a question', async () => {
  const f = await open('xrd/public/rigaku_miniflex_CdO_In2O3.asc');
  assert.equal(f.columns.length, 4);
  assert.deepEqual(f.columns.map((c) => c[0]), [35, 39, 24, 30]);
});

test('public: text columns in a table do not shift the header names', async () => {
  const f = await open('edge-cases/public/biochar_raman_band_fits_text_columns.csv');
  assert.equal(f.names[0], 'Pyrolysis temperature [C]');
  assert.equal(f.names[2], 'Position');
  assert.equal(f.columns[2][0], 1388.53);
});

test('public: diffuse reflectance with ";" and decimal comma, no header, x decreasing', async () => {
  const f = await open('reflectance/public/drs_TiO2_300C_no_header_eu.csv');
  assert.equal(f.columns[0][0], 848);
  assert.equal(f.columns[1][0], 58.38621);
  assert.equal(f.columns[0].at(-1), 200);
});

test('public: old Mac line endings (CR only) and single-quoted names', async () => {
  const f = await open('uv-vis/public/aunp_lipids_old_mac_line_endings.txt');
  assert.equal(f.columns.length, 9);
  assert.equal(f.names[0], 'Wavelength (nm)');
  assert.equal(f.names[2], 'pure AuNPs');
  assert.equal(f.columns[0][0], 800);
});

test('public: Cary Eclipse export — three header rows, a long method footer', async () => {
  const f = await open('fluorescence/public/cary_eclipse_stern_volmer_quench.csv');
  const x = finite(f.columns[0]);
  assert.equal(x[0], 440);
  assert.equal(x.at(-1), 850);
  assert.equal(x.length, 411);
  assert.equal(f.names[1], 'MesAcrMe 10-4 e');
  assert.equal(f.columns[0].length, 411); // the footer is not read as rows
});

test('public: Cary Eclipse export whose method footer is longer than the data (32 spectra)', async () => {
  const f = await open('fluorescence/public/cary_eclipse_stern_volmer_series.csv');
  const x = finite(f.columns[0]);
  assert.equal(f.columns.length, 33);
  assert.equal(x[0], 440);
  assert.equal(x.at(-1), 850);
  assert.equal(x.length, 411);
  assert.equal(f.names[1], 'MesAcrMe 10-4 000');
});

test('public: INI-like [Section] file finds its table and its names', async () => {
  const f = await open('uv-vis/public/mb_kinetics_one_file_per_time/UVVis_SMA_NEGERI_1_LABO_A_1_0min.txt');
  assert.equal(f.x, 0);
  assert.equal(f.names[1], 'Absorbance');
  assert.equal(f.columns[0].length, 1201);
});

test('public: PANalytical [Scan points] section after the measurement conditions', async () => {
  const f = await open('xrd/public/panalytical_PtPd_scan_points.csv');
  assert.equal(f.names[0], 'Angle');
  assert.equal(f.columns[0][0], 2.0174);
  assert.equal(f.columns[0].length, 6716);
});

test('public: FTIR in %T with e+002 notation and a first point at zero', async () => {
  const f = await open('ftir/public/diesel_additive_transmittance_pct.csv');
  assert.equal(f.columns[0][0], 399.6813);
  assert.equal(f.columns[1][0], 0);
  assert.ok(Math.max(...finite(f.columns[1])) > 100);
});

test('public: film aging — BOM, 59 spectra in triplicate, x from 4000 down', async () => {
  const f = await open('ftir/public/plasticulture_film_aging_triplicates.csv');
  assert.equal(f.names[0], 'Wavenumber');
  assert.equal(f.x, 0);
  assert.equal(f.columns[0][0], 4000);
  assert.ok(Object.values(f.names).filter((n) => /_1$/.test(n)).length >= 15);
});

test('public: cyclic voltammetry — X goes and comes back', async () => {
  const f = await open('electrochemistry/public/cv_PCD2_THF.txt');
  assert.equal(f.names[0], 'Voltage (V)');
  const v = finite(f.columns[0]);
  const turn = v.indexOf(Math.max(...v));
  assert.ok(turn > 0 && turn < v.length - 1);
});
