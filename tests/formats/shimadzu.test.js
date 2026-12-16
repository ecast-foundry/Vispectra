// Shimadzu UV-Vis: real files (examples/shimadzu), checked against the
// text UVProbe exported for the same spectrum and another reader's CSV.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isCfb, readCfb } from '../../src/formats/cfb.js';
import { isUvprobe, parseUvprobe, isShimadzuFlat, parseShimadzuFlat } from '../../src/formats/shimadzu.js';
import { isSpc } from '../../src/formats/spc.js';
import { readFile } from '../../src/compiler/00_reading.js';
import { compile } from '../../src/main.js';

const ex = new URL('../../examples/shimadzu/', import.meta.url);
const bytesOf = (name) => new Uint8Array(readFileSync(new URL(name, ex)));
const textOf = (name) => readFileSync(new URL(name, ex), 'latin1');
const fileOf = (name, bytes) => ({ name, text: async () => '', arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
const ole = (name) => parseUvprobe(readCfb(bytesOf(name)));
const rows = (text) => text.split(/\r?\n/).filter((l) => /^\d/.test(l)).map((l) => l.split(',').map(Number));

test('a UVProbe .spc and the instrument\'s .spc match the text UVProbe exported', () => {
  const reference = rows(textOf('uvprobe_uv2600_hcho_dnph.reference.txt'));
  assert.equal(reference.length, 1501);
  const fromOle = ole('uvprobe_uv2600_hcho_dnph.spc').series[0];
  const flatBytes = bytesOf('instrument_hcho_dnph.spc');
  assert.ok(isShimadzuFlat(flatBytes));
  const fromFlat = parseShimadzuFlat(flatBytes).series[0];
  for (const s of [fromOle, fromFlat]) {
    assert.equal(s.x.length, 1501);
    assert.equal(s.xUnit, 'nm');
    assert.equal(s.yQuantity, 'absorbance');
    const at = new Map(s.x.map((x, i) => [x.toFixed(2), s.y[i]]));
    for (const [x, y] of reference) assert.ok(Math.abs(at.get(x.toFixed(2)) - y) <= 5e-4 + 1e-12, `${s.name} at ${x}`);
  }
  assert.equal(fromOle.name, '200 uM HCHO DNPH');
});

test('a UV-2600 spectrum matches another reader\'s CSV to its 6 decimals', () => {
  const csv = textOf('uvprobe_uv2600_labeled_dna.csv').split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split(',').map(Number));
  const [s] = ole('uvprobe_uv2600_labeled_dna.spc').series;
  assert.equal(s.x.length, csv.length);
  csv.forEach(([x, y], i) => {
    assert.ok(Math.abs(s.x[i] - x) < 1e-6);
    assert.ok(Math.abs(s.y[i] - y) <= 5e-7 + 1e-12);
  });
});

test('reflectance is %R, on the range the file holds', () => {
  const [r] = ole('uvprobe_reflectance_dpvc.spc').series;
  assert.equal(r.yQuantity, 'reflectance_pct');
  assert.deepEqual([r.x[0], r.x.at(-1), r.x.length], [2500, 200, 2301]);
});

test('UVProbe Kinetics: absorbance against time, in the unit and at the wavelength the file declares', () => {
  const streams = readCfb(bytesOf('uvprobe_kinetics_550nm.kin'));
  assert.ok(isUvprobe(streams));
  const { series, diagnostics } = parseUvprobe(streams);
  assert.deepEqual(diagnostics, []);
  const [k] = series;
  assert.equal(k.name, 'Absorbance at 550.0 nm');
  assert.equal(k.xLabel, 'Time (s)');
  assert.equal(k.x.length, 1801);
  assert.equal(k.x[0], 0);
  assert.ok(Math.abs(k.x.at(-1) - 180) < 1e-9);
  assert.ok(Math.abs(k.x[1] - k.x[0] - 0.1) < 1e-9);
});

test('the instrument\'s .spc is told by its exact size; neither is taken for Galactic SPC', () => {
  const flat = bytesOf('instrument_absorbance_mode3.spc');
  assert.ok(isShimadzuFlat(flat));
  assert.equal(isShimadzuFlat(flat.subarray(0, flat.length - 4)), false);
  assert.equal(isSpc(flat), false);
  assert.equal(isSpc(bytesOf('uvprobe_uv2600_hcho_dnph.spc')), false);
  const [s] = parseShimadzuFlat(flat).series;
  assert.deepEqual([s.x[0], s.x.at(-1), s.x.length], [600, 200, 401]);
});

test('a cut OLE2 file is said to be damaged, never thrown', async () => {
  const b = bytesOf('uvprobe_uv2600_hcho_dnph.spc');
  assert.ok(isCfb(b));
  for (const cut of [600, 4096, 20000]) {
    const r = await readFile(fileOf('cut.spc', b.subarray(0, cut)));
    const codes = [...r.diagnostics, ...(r.decoded?.diagnostics ?? [])].map((d) => d.code);
    assert.ok(r.decoded?.series?.length || codes.some((c) => /SHIMADZU/.test(c)), `cut at ${cut}: ${codes}`);
  }
});

test('the app opens a UVProbe .spc and a .kin, with their units', async () => {
  const r = await compile(fileOf('dnph.spc', bytesOf('uvprobe_uv2600_hcho_dnph.spc')));
  assert.equal(r.status, 'ok');
  assert.equal(r.format, 'shimadzu');
  assert.equal(r.columns.length, 2);
  assert.equal(r.units.xUnit, 'nm');
  assert.equal(r.units.yQuantity, 'absorbance');
  const k = await compile(fileOf('kin01.kin', bytesOf('uvprobe_kinetics_550nm.kin')));
  assert.equal(k.status, 'ok');
  assert.equal(k.columns.length, 2);
  assert.equal(k.columns[0].length, 1801);
  assert.deepEqual(k.preamble[0].split('\t'), ['Time (s)', 'Absorbance at 550.0 nm']);
});
