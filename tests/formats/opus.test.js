// Bruker OPUS: real files of four instruments (examples/opus, from the
// test data of opusreader2, MIT). Two checks that do not depend on this
// reader: each spectrum spans the range OPUS wrote for it (MNY, MXY),
// and the absorbance or reflectance equals what the sample and reference
// channels give, where OPUS applied no correction.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isOpus, parseOpus } from '../../src/formats/opus.js';
import { compile } from '../../src/main.js';

const ex = new URL('../../examples/opus/', import.meta.url);
const bytesOf = (name) => new Uint8Array(readFileSync(new URL(name, ex)));
const fileOf = (name, bytes) => ({ name, text: async () => '', arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
const SAMPLES = ['tensor2_soil_reflectance.0', 'tensor27_absorbance.0', 'tango_nir_milk_powder.001', 'alpha_drift_soil_two_absorbances.1'];

const min = (a) => a.reduce((m, v) => (v < m ? v : m), Infinity);
const max = (a) => a.reduce((m, v) => (v > m ? v : m), -Infinity);
/** The channel's value at x (both are even grids; linear between points). */
const at = (s, x) => {
  const f = (x - s.x[0]) / (s.x[1] - s.x[0]);
  const i = Math.floor(f);
  if (i < 0 || i >= s.x.length - 1) return NaN;
  return s.y[i] + (f - i) * (s.y[i + 1] - s.y[i]);
};

test('every spectrum spans exactly the range OPUS declares for it', () => {
  for (const name of SAMPLES) {
    const b = bytesOf(name);
    assert.ok(isOpus(b), name);
    const { series, diagnostics } = parseOpus(b, { channels: true });
    assert.deepEqual(diagnostics, [], name);
    assert.ok(series.length >= 3, name);
    for (const s of series) {
      assert.equal(min(s.y), s.meta.declared.min, `${name} ${s.meta.yType}`);
      assert.equal(max(s.y), s.meta.declared.max, `${name} ${s.meta.yType}`);
    }
  }
});

test('absorbance is −log10(sample/reference), reflectance sample/reference', () => {
  for (const [name, quantity] of [['tensor27_absorbance.0', 'absorbance'], ['tensor2_soil_reflectance.0', 'reflectance']]) {
    const [res, sm, rf] = parseOpus(bytesOf(name), { channels: true }).series;
    assert.equal(res.yQuantity, quantity);
    assert.match(sm.meta.yType, /sample/);
    assert.match(rf.meta.yType, /reference/);
    let n = 0;
    res.x.forEach((x, i) => {
      const r = at(sm, x) / at(rf, x);
      if (!Number.isFinite(r)) return;
      n++;
      assert.ok(Math.abs(res.y[i] - (quantity === 'absorbance' ? -Math.log10(r) : r)) < 1e-6, `${name} at ${x}`);
    });
    assert.ok(n > 0.99 * res.x.length, name);
  }
});

test('of two absorbances, the one OPUS stored last (after its atmospheric compensation)', () => {
  const { series } = parseOpus(bytesOf('alpha_drift_soil_two_absorbances.1'));
  assert.equal(series.length, 1);
  assert.equal(series[0].meta.declared.min, 0.10407082736492157);
});

test('the spectrum is named by its sample, on its own X, with its units', () => {
  const [r] = parseOpus(bytesOf('tensor2_soil_reflectance.0')).series;
  assert.equal(r.name, 'SB9742A · Marmar · SMAP QUICK · Soil');
  assert.equal(r.xUnit, 'cm-1');
  assert.equal(r.x.length, 4819);
  assert.ok(Math.abs(r.x[0] - 7498.2916914224625) < 1e-9);
  assert.ok(Math.abs(r.x.at(-1) - 599.920606970787) < 1e-9);
  const [nir] = parseOpus(bytesOf('tango_nir_milk_powder.001')).series;
  assert.equal(nir.yQuantity, 'absorbance');
  assert.deepEqual([nir.x[0], nir.x.at(-1), nir.x.length], [11540, 3948, 1899]);
  assert.equal(nir.meta.instrument, 'Tango');
});

test('a cut or foreign file is refused or kept partial, never thrown', () => {
  const b = bytesOf('tensor27_absorbance.0');
  for (const cut of [24, 400, 9000, 20000]) {
    const r = parseOpus(b.subarray(0, cut));
    assert.ok(Array.isArray(r.series));
    assert.ok(r.series.length || r.diagnostics.some((d) => d.severity === 'error'), `cut at ${cut}`);
  }
  assert.equal(isOpus(new TextEncoder().encode('wavenumber,absorbance\n1,2\n')), false);
});

test('the app opens an OPUS file as two columns, with the units it declares', async () => {
  const r = await compile(fileOf('soil.0', bytesOf('tensor2_soil_reflectance.0')));
  assert.equal(r.status, 'ok');
  assert.equal(r.format, 'opus');
  assert.equal(r.columns.length, 2);
  assert.equal(r.units.xUnit, 'cm-1');
  assert.equal(r.units.yQuantity, 'reflectance');
});
