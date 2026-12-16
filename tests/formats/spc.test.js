// SPC (Galactic/GRAMS): files built here for every layout and encoding,
// and real files from instruments (examples/spc, see examples/SOURCES.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isSpc, parseSpc } from '../../src/formats/spc.js';
import { compile } from '../../src/main.js';
import { readFile } from '../../src/compiler/00_reading.js';

const ex = new URL('../../examples/spc/', import.meta.url);
const bytesOf = (name) => new Uint8Array(readFileSync(new URL(name, ex)));
const fileOf = (name, bytes) => ({ name, text: async () => '', arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });

// ── A small writer of the new format (enough to test the reader) ──
const TSPREC = 0x01, TMULTI = 0x04, TORDRD = 0x10, TXYXYS = 0x40, TXVALS = 0x80;

/**
 * subs: [{ y, x?, exp?, time? }]. exp −128 writes float32; else int32 (or
 * int16 with TSPREC) scaled by 2^(exp − 32|16). le false: big-endian (0x4C).
 */
function spcNew({ flags = 0, le = true, fexp = -128, first = 0, last = 1, xtype = 3, ytype = 2, ztype = 5, zinc = 0, memo = '', x = null, subs }) {
  const multi = !!(flags & TMULTI), xyxy = !!(flags & TXYXYS);
  const npts = xyxy ? 0 : subs[0].y.length;
  const ySize = (s) => ((multi ? s.exp ?? fexp : fexp) === -128 ? 4 : (flags & TSPREC ? 2 : 4));
  const size = 512 + (x && !xyxy ? 4 * npts : 0) + subs.reduce((n, s) => n + 32 + (xyxy ? 4 * s.y.length : 0) + ySize(s) * s.y.length, 0);
  const b = new Uint8Array(size);
  const dv = new DataView(b.buffer);
  b[0] = flags; b[1] = le ? 0x4b : 0x4c; b[2] = 0; dv.setInt8(3, fexp);
  dv.setUint32(4, npts, le); dv.setFloat64(8, first, le); dv.setFloat64(16, last, le);
  dv.setUint32(24, subs.length, le); b[28] = xtype; b[29] = ytype; b[30] = ztype;
  b.set(new TextEncoder().encode(memo), 88);
  dv.setFloat32(312, zinc, le);
  let p = 512;
  if (x && !xyxy) { x.forEach((v, i) => dv.setFloat32(p + 4 * i, v, le)); p += 4 * npts; }
  subs.forEach((s, i) => {
    const exp = multi ? s.exp ?? fexp : fexp;
    dv.setInt8(p + 1, multi ? exp : 0); dv.setUint16(p + 2, i, le);
    dv.setFloat32(p + 4, s.time ?? 0, le); dv.setFloat32(p + 8, s.next ?? 0, le);
    dv.setUint32(p + 16, xyxy ? s.y.length : 0, le);
    p += 32;
    if (xyxy) { s.x.forEach((v, k) => dv.setFloat32(p + 4 * k, v, le)); p += 4 * s.y.length; }
    s.y.forEach((v, k) => {
      if (exp === -128) dv.setFloat32(p + 4 * k, v, le);
      else if (flags & TSPREC) dv.setInt16(p + 2 * k, Math.round(v / 2 ** (exp - 16)), le);
      else dv.setInt32(p + 4 * k, Math.round(v / 2 ** (exp - 32)), le);
    });
    p += ySize(s) * s.y.length;
  });
  return b;
}

/** The old format (0x4D): 256-byte header holding the first subfile header; 32-bit words swapped. */
function spcOld({ flags = 0, oexp = 2, first = 0, last = 1, subs }) {
  const npts = subs[0].y.length;
  const b = new Uint8Array(224 + subs.length * (32 + 4 * npts));
  const dv = new DataView(b.buffer);
  b[0] = flags; b[1] = 0x4d; dv.setInt16(2, oexp, true);
  dv.setFloat32(4, npts, true); dv.setFloat32(8, first, true); dv.setFloat32(12, last, true);
  b[16] = 3; b[17] = 2; dv.setUint16(18, (5 << 12) | 97, true);
  subs.forEach((s, i) => {
    const at = 224 + i * (32 + 4 * npts);
    const exp = flags & TMULTI ? s.exp : oexp;
    dv.setInt8(at + 1, exp);
    dv.setFloat32(at + 4, s.time ?? 0, true); dv.setFloat32(at + 8, s.next ?? 0, true);
    s.y.forEach((v, k) => {
      const n = Math.round(v / 2 ** (exp - 32));
      const p = at + 32 + 4 * k;
      dv.setInt16(p, Math.floor(n / 65536), true);
      dv.setUint16(p + 2, ((n % 65536) + 65536) % 65536, true);
    });
  });
  return b;
}

const close = (a, b, tol = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= tol * Math.max(1, Math.abs(b[i])), `${i}: ${v} vs ${b[i]}`));

test('one spectrum on an even X, float values: X from first and last', () => {
  const y = [0.1, 0.5, 0.25, 0.75, 1];
  const { series, diagnostics } = parseSpc(spcNew({ first: 400, last: 800, memo: 'TiO2 film', subs: [{ y }] }));
  assert.deepEqual(diagnostics, []);
  assert.equal(series.length, 1);
  close(series[0].x, [400, 500, 600, 700, 800]);
  close(series[0].y, y);
  assert.equal(series[0].name, 'TiO2 film');
  assert.equal(series[0].xUnit, 'nm');
  assert.equal(series[0].yQuantity, 'absorbance');
});

test('integer values are scaled by 2^(exp − 32), or 2^(exp − 16) when 16-bit', () => {
  const y = [0.5, -1.25, 3.75, 2];
  close(parseSpc(spcNew({ fexp: 3, subs: [{ y }] })).series[0].y, y, 1e-8);
  close(parseSpc(spcNew({ flags: TSPREC, fexp: 3, subs: [{ y }] })).series[0].y, y, 1e-3);
});

test('big-endian files (0x4C) read the same', () => {
  const y = [1, 2, 3, 2.5];
  const r = parseSpc(spcNew({ le: false, first: 4000, last: 400, xtype: 1, subs: [{ y }] }));
  close(r.series[0].y, y);
  close(r.series[0].x, [4000, 2800, 1600, 400]);
  assert.equal(r.series[0].xUnit, 'cm-1');
});

test('an explicit X array (TXVALS) is used as written, uneven and descending', () => {
  const x = [4000, 3000, 2500, 1000];
  const r = parseSpc(spcNew({ flags: TXVALS, xtype: 1, x, subs: [{ y: [1, 2, 3, 4] }] }));
  close(r.series[0].x, x);
});

test('several spectra: each with its own exponent; Z from fzinc, named with its unit', () => {
  const subs = [{ y: [0.4, 0.2], exp: 0, time: 0, next: 1 }, { y: [0.1, 0.05], exp: -2 }, { y: [3, 1.5], exp: 3 }];
  const r = parseSpc(spcNew({ flags: TMULTI, fexp: 0, zinc: 0.5, subs }));
  assert.equal(r.series.length, 3);
  r.series.forEach((s, i) => close(s.y, subs[i].y, 1e-8));
  assert.deepEqual(r.series.map((s) => s.name), ['0 min', '0.5 min', '1 min']);
});

test('ordered Z (TORDRD) is read from each subfile', () => {
  const subs = [{ y: [1, 2], time: 0 }, { y: [1, 2], time: 7.5 }, { y: [1, 2], time: 30 }];
  const r = parseSpc(spcNew({ flags: TMULTI | TORDRD, subs }));
  assert.deepEqual(r.series.map((s) => s.meta.z), [0, 7.5, 30]);
});

test('XYXY: each spectrum with its own X (peaks of a mass spectrum)', () => {
  const subs = [{ x: [42, 43, 44], y: [10, 20, 5] }, { x: [41, 57], y: [8, 30] }];
  const r = parseSpc(spcNew({ flags: TMULTI | TXVALS | TXYXYS, xtype: 9, ytype: 4, subs }));
  assert.equal(r.series.length, 2);
  close(r.series[1].x, [41, 57]);
  close(r.series[1].y, [8, 30]);
  assert.equal(r.series[0].kind, 'peaks');
});

test('the old format (0x4D): swapped words, several subfiles counted from the size', () => {
  const subs = [{ y: [0.5, 1.5, -0.75], exp: 2, time: 0, next: 2 }, { y: [2, 1, 0.25], exp: 3 }];
  const r = parseSpc(spcOld({ flags: TMULTI, first: 200, last: 300, subs }));
  assert.equal(r.series.length, 2);
  r.series.forEach((s, i) => close(s.y, subs[i].y, 1e-8));
  close(r.series[0].x, [200, 250, 300]);
  assert.deepEqual(r.series.map((s) => s.meta.z), [0, 2]);
});

test('a cut file keeps the complete spectra and says so; garbage is not SPC', () => {
  const whole = spcNew({ flags: TMULTI, subs: [{ y: [1, 2, 3] }, { y: [4, 5, 6] }, { y: [7, 8, 9] }] });
  const r = parseSpc(whole.subarray(0, whole.length - 6));
  assert.equal(r.series.length, 2);
  assert.equal(r.diagnostics[0].code, 'SPC_TRUNCATED');
  assert.equal(isSpc(new TextEncoder().encode('x;y\n1;2\n'.repeat(80))), false);
  assert.equal(isSpc(new Uint8Array(600)), false);
});

// ── Real files ──

const reference = (name) => readFileSync(new URL(name, ex), 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number));

test('an Andor file (counts against nm) matches the reference reader', () => {
  const s = parseSpc(bytesOf('andor_counts_nm.spc')).series[0];
  const ref = reference('andor_counts_nm.reference.txt');
  assert.equal(s.x.length, ref.length);
  close(s.x, ref.map((r) => r[0]), 1e-9);
  close(s.y, ref.map((r) => r[1]), 1e-9);
  assert.equal(s.xUnit, 'nm');
  assert.equal(s.yQuantity, 'intensity');
});

test('an old-format Raman file matches the reference reader', () => {
  const s = parseSpc(bytesOf('old_format_raman.spc')).series[0];
  const ref = reference('old_format_raman.reference.txt');
  assert.equal(s.x.length, ref.length);
  close(s.x, ref.map((r) => r[0]), 1e-9);
  close(s.y, ref.map((r) => r[1]), 1e-9);
  assert.equal(s.xUnit, 'cm-1');
});

test('files from Renishaw, Thermo OMNIC, Agilent, Horiba and WITec are read', () => {
  const cases = [
    ['renishaw_wire_raman.spc', 1, 1015, 'cm-1', 'intensity'],
    ['renishaw_wire_raman_36_spectra.spc', 36, 1015, 'cm-1', 'intensity'],
    ['thermo_omnic_raman_sulfate.spc', 1, 4069, 'cm-1', 'intensity'],
    ['agilent_resolutionpro_ftir.spc', 1, 1557, 'cm-1', 'absorbance'],
    ['horiba_labram_raman.spc', 1, 1911, 'cm-1', 'intensity'],
    ['witec_raman_3_spectra.spc', 3, 1024, 'cm-1', 'intensity'],
  ];
  for (const [name, n, points, xUnit, yQuantity] of cases) {
    const b = bytesOf(name);
    assert.ok(isSpc(b), name);
    const { series, diagnostics } = parseSpc(b);
    assert.ok(!diagnostics.some((d) => d.severity === 'error'), name);
    assert.equal(series.length, n, name);
    assert.equal(series[0].x.length, points, name);
    assert.equal(series[0].xUnit, xUnit, name);
    assert.equal(series[0].yQuantity, yQuantity, name);
    for (const s of series) assert.ok(s.y.every(Number.isFinite), name);
  }
  // WITec writes a temperature that only counts: it is an index, not °C.
  assert.deepEqual(parseSpc(bytesOf('witec_raman_3_spectra.spc')).series.map((s) => s.name), ['#1', '#2', '#3']);
});

test('the app opens an SPC file as columns, with the units it declares', async () => {
  const r = await compile(fileOf('raman.spc', bytesOf('renishaw_wire_raman_36_spectra.spc')));
  assert.equal(r.status, 'ok');
  assert.equal(r.format, 'spc');
  assert.equal(r.columns.length, 37);
  assert.equal(r.columns[0].length, 1015);
  assert.equal(r.units.xUnit, 'cm-1');
  assert.equal(r.units.yQuantity, 'intensity');
});

test('a damaged Shimadzu UVProbe .spc (OLE2) is named as such, not as an old Excel', async () => {
  const ole = new Uint8Array(1024);
  ole.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  assert.equal((await readFile(fileOf('sample.spc', ole))).diagnostics[0].code, 'SHIMADZU_UNREADABLE');
  assert.equal((await readFile(fileOf('book.xls', ole))).diagnostics[0].code, 'READ_XLS_LEGACY');
});
