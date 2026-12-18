// formats/jcamp.test.js — JCAMP-DX: the compression forms of the
// standard on its own example, a write/read round trip, and real files
// in examples/ (NMR with DIF compression, a mass-spectra library).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isJcamp, tokenizeData, decodeXppYY, parseJcamp, toTable, encodeJcamp, appUnits } from '../../src/formats/jcamp.js';
import { compile } from '../../src/main.js';
import { detectLayouts } from '../../src/services/layout.js';
import { guessColumnNames } from '../../src/services/seriesTimes.js';

const ex = new URL('../../examples/', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, ex), 'utf8');
const open = (rel) => compile({ name: rel, text: async () => read(rel) });

test('one line in the five forms of the standard gives the same ordinates', () => {
  const want = [1, 2, 3, 3, 2, 1, 0, -1, -2, -3];
  for (const line of [
    '1 1 2 3 3 2 1 0 -1 -2 -3', // AFFN
    '1+1+2+3+3+2+1+0-1-2-3',     // PAC
    '1ABCCBA@abc',               // SQZ
    '1AJJ%jjjjjj',               // DIF
    '1AJT%jX',                   // DIFDUP
  ]) {
    const { rows } = decodeXppYY([line]);
    assert.equal(rows[0].x0, 1, line);
    assert.deepEqual(rows[0].y, want, line);
  }
});

test('SQZ and DIF carry more digits; an E is SQZ in a compressed table, an exponent in a plain one', () => {
  assert.deepEqual(tokenizeData('65535b020M4j96').map((t) => [t.kind, t.value]), [['affn', 65535], ['sqz', -2020], ['dif', 44], ['dif', -196]]);
  assert.deepEqual(decodeXppYY(['1.0E02 2.5E-1 3']).rows[0], { x0: 100, y: [0.25, 3], check: false });
  // E is SQZ 5 here (E5 would be 55); F repeats the 6 that ended the line before.
  assert.deepEqual(decodeXppYY(['10EJ', '12FJ']).rows.map((r) => r.y), [[5, 6], [7]]);
});

test('Y check: after a line in DIF form, the first ordinate repeats the last one and is dropped', () => {
  const ok = decodeXppYY(['1AJJ', '4CJ']);
  assert.deepEqual(ok.rows.flatMap((r) => r.y), [1, 2, 3, 4]);
  assert.deepEqual([ok.checks, ok.checkFailures], [1, 0]);
  const bad = decodeXppYY(['1AJJ', '4DJ']);
  assert.equal(bad.checkFailures, 1);
});

test('X check: a header whose step disagrees with the lines\' abscissas is said', () => {
  const body = ['##TITLE=t', '##JCAMP-DX=4.24', '##XUNITS=1/CM', '##YUNITS=ABSORBANCE', '##FIRSTX=100', '##LASTX=106', '##NPOINTS=7', '##XFACTOR=1', '##YFACTOR=1'];
  const data = ['##XYDATA=(X++(Y..Y))', '100 1 2 3', '103 4 5 6', '106 7', '##END='];
  assert.deepEqual(parseJcamp([...body, ...data].join('\n')).diagnostics.filter((d) => d.code === 'JCAMP_X_CHECK_FAILED'), []);
  // LASTX damaged: the x made from the header no longer meets the lines.
  const damaged = parseJcamp([...body.map((l) => l.replace('LASTX=106', 'LASTX=160')), ...data].join('\n'));
  assert.ok(damaged.diagnostics.some((d) => d.code === 'JCAMP_X_CHECK_FAILED'));
});

test('write then read: DIFDUP round trip, runs and negative values included', () => {
  const x = Array.from({ length: 503 }, (_, i) => 4000 - 2 * i);
  const y = x.map((v, i) => (i % 50 < 12 ? 0.5 : Math.sin(v / 37) * 0.8 - 0.1));
  const text = encodeJcamp({ title: 'test', x, y, yFactor: 1e-4 });
  assert.ok(isJcamp(text));
  const { series, diagnostics } = parseJcamp(text);
  assert.deepEqual(diagnostics, []);
  assert.equal(series[0].x.length, 503);
  assert.equal(series[0].x.at(-1), 2996);
  for (let i = 0; i < y.length; i++) assert.ok(Math.abs(series[0].y[i] - y[i]) <= 0.5e-4 + 1e-12, `${i}`);
  assert.ok(/[S-Zs]/.test(text.split('##XYDATA')[1]), 'the flat runs were written with DUP');
});

test('(XY..XY) peak tables: blocks on different positions share the union of positions, nothing interpolated', () => {
  const text = [
    '##TITLE=A', '##JCAMP-DX=4.24', '##XUNITS=M/Z', '##YUNITS=RELATIVE ABUNDANCE', '##PEAK TABLE=(XY..XY)', '15,10 77,100 91,40', '##END=',
    '##TITLE=B', '##JCAMP-DX=4.24', '##PEAK TABLE=(XY..XY)', '77,20; 105,100', '##END=',
  ].join('\n');
  const { series } = parseJcamp(text);
  const t = toTable(series);
  assert.equal(t.layout, 'union');
  assert.deepEqual(t.columns, [[15, 77, 91, 105], [10, 100, 40, null], [null, 20, null, 100]]);
});

test('units: the ones the app knows are offered; %T is told apart from a fraction', () => {
  assert.deepEqual(appUnits('1/CM', 'TRANSMITTANCE', 'INFRARED SPECTRUM', [12, 95]), { xUnit: 'cm-1', yQuantity: 'transmittance_pct' });
  assert.deepEqual(appUnits('NANOMETERS', 'ABSORBANCE', 'UV/VIS SPECTRUM', [0.1]), { xUnit: 'nm', yQuantity: 'absorbance' });
  assert.deepEqual(appUnits('DEGREES', 'COUNTS', 'NMR'), { xUnit: null, yQuantity: 'intensity' });
  assert.deepEqual(appUnits('HZ', 'WHATEVER'), { xUnit: null, yQuantity: null });
});

test('two-dimensional NTUPLES are refused with a reason', async () => {
  const text = ['##TITLE=cosy', '##JCAMP-DX=6.0', '##DATA CLASS=NTUPLES', '##NTUPLES=nD NMR SPECTRUM', '##SYMBOL=F1, F2, Y',
    '##PAGE=F1=4.67', '##DATA TABLE=(F2++(Y..Y)), PROFILE', '100A1J2', '##END NTUPLES=nD NMR SPECTRUM', '##END='].join('\n');
  const r = await compile({ name: 'cosy.jdx', text: async () => text });
  assert.equal(r.status, 'failed');
  assert.ok(r.diagnostics.some((d) => d.code === 'JCAMP_2D_UNSUPPORTED'));
});

test('a CSV with a JCAMP-like preamble (##TITLE, ##XUNITS) is still read by the compiler', async () => {
  const text = read('ftir/synthetic/ftir_polymer_films_eu.csv');
  assert.equal(isJcamp(text), false);
  const r = await open('ftir/synthetic/ftir_polymer_films_eu.csv');
  assert.equal(r.format, 'text');
});

test('synthetic: FTIR in DIFDUP → cm⁻¹ and %T offered, 7467 points from 4000 down', async () => {
  const r = await open('ftir/synthetic/ftir_PE_aged_difdup.jdx');
  assert.equal(r.status, 'ok');
  assert.equal(r.format, 'jcamp');
  assert.deepEqual([r.units.xUnit, r.units.yQuantity], ['cm-1', 'transmittance_pct']);
  assert.equal(r.columns[0].length, 7467);
  assert.equal(r.columns[0][0], 4000);
  // The same spectrum as in the CSV, to the 4 decimals written there.
  const csv = await open('ftir/synthetic/ftir_polymer_films_eu.csv');
  const aged = csv.columns[3];
  let worst = 0;
  for (let i = 0; i < aged.length; i++) worst = Math.max(worst, Math.abs(aged[i] - r.columns[1][i]));
  assert.ok(worst <= 1e-4, `${worst}`);
});

test('synthetic: a LINK file with three blocks on one grid → one X, three named series', async () => {
  const r = await open('uv-vis/synthetic/uvvis_MB_three_times_link.jdx');
  assert.equal(r.columns.length, 4);
  const names = guessColumnNames(r.preamble, [0, 1, 2, 3], r.firstRow);
  assert.deepEqual([names[1], names[3]], ['MB t_0s', 'MB t_1800s']);
  assert.deepEqual(detectLayouts(r), []);
});

test('real: Bruker ¹H NMR, NTUPLES with DIF compression — values agree with the declared FIRST/LAST/MIN/MAX', async () => {
  const text = read('nmr/public/bruker_1h_pig_blood_ntuples_dif.dx');
  const { series, diagnostics } = parseJcamp(text);
  assert.deepEqual(diagnostics, []);
  const [re, im] = series;
  assert.equal(re.name, 'SPECTRUM/REAL');
  assert.equal(re.x.length, 65536);
  assert.equal(re.x[0], 18028.5710554857);
  assert.equal(re.x.at(-1), 0);
  assert.deepEqual([re.y[0], re.y.at(-1)], [-2020, -2240]);
  assert.deepEqual([Math.min(...re.y), Math.max(...re.y)], [-326917682, 3141593]);
  assert.deepEqual([im.y[0], im.y.at(-1)], [-219, -73]);
  const r = await open('nmr/public/bruker_1h_pig_blood_ntuples_dif.dx');
  assert.equal(r.columns.length, 3); // one X, real and imaginary
});

test('real: EI-HRMS library, 356 peak tables in one file', async () => {
  const { series } = parseJcamp(read('mass-spec/public/ei_hrms_library_356_peak_tables.jdx'));
  assert.equal(series.length, 356);
  assert.equal(series[0].name, '2,3,6-Trichlorotoluene');
  assert.equal(series[0].x.length, 14);
  assert.equal(series[0].y[6], 100);
  assert.ok(series.every((s) => s.kind === 'peaks'));
});
