// OMNIC SPA: real files of a public FTIR library (examples/ftir/public,
// Toffolo 2024), each checked against the CSV that OMNIC exported from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isSpa, parseSpa } from '../../src/formats/spa.js';
import { compile } from '../../src/main.js';

const ex = new URL('../../examples/ftir/public/', import.meta.url);
const bytesOf = (name) => new Uint8Array(readFileSync(new URL(name, ex)));
const fileOf = (name, bytes) => ({ name, text: async () => '', arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
const SAMPLES = ['omnic_atr_calcite', 'omnic_atr_gypsum', 'omnic_transmission_amber'];

test('each spectrum matches the CSV that OMNIC exported from it', () => {
  for (const name of SAMPLES) {
    const b = bytesOf(`${name}.spa`);
    assert.ok(isSpa(b), name);
    const { series, diagnostics } = parseSpa(b);
    assert.deepEqual(diagnostics, [], name);
    assert.equal(series.length, 1, name);
    const s = series[0];
    // OMNIC's CSV is ascending and starts with one padding row below the range.
    const rows = readFileSync(new URL(`${name}.csv`, ex), 'utf8').trim().split(/\r?\n/).map((l) => l.split(',').map(Number))
      .filter((r) => r[0] >= Math.min(...s.x) - 1e-3);
    assert.equal(rows.length, s.x.length, name);
    const n = s.x.length;
    rows.forEach((r, i) => {
      assert.ok(Math.abs(r[0] - s.x[n - 1 - i]) < 1e-3, `${name} x ${i}`);
      assert.ok(Math.abs(r[1] - s.y[n - 1 - i]) <= 1e-6 * Math.max(Math.abs(r[1]), 1e-3), `${name} y ${i}`);
    });
    assert.equal(s.xUnit, 'cm-1');
    assert.equal(s.yQuantity, 'absorbance');
  }
});

test('the title names the spectrum; wavenumbers stay descending, as OMNIC writes them', () => {
  const s = parseSpa(bytesOf('omnic_atr_calcite.spa')).series[0];
  assert.equal(s.name, 'Calcite spar_Brazil');
  assert.ok(s.x[0] > s.x.at(-1));
});

test('a cut or foreign file is refused or kept partial, never thrown', () => {
  const b = bytesOf('omnic_atr_calcite.spa');
  const cut = parseSpa(b.subarray(0, 20000));
  assert.ok(cut.series.length === 0 || cut.diagnostics.some((d) => d.code === 'SPA_TRUNCATED'));
  assert.equal(isSpa(new TextEncoder().encode('wavenumber,absorbance\n'.repeat(40))), false);
});

test('the app opens a .spa as two columns, with the units it declares', async () => {
  const r = await compile(fileOf('calcite.spa', bytesOf('omnic_atr_calcite.spa')));
  assert.equal(r.status, 'ok');
  assert.equal(r.format, 'spa');
  assert.equal(r.columns.length, 2);
  assert.equal(r.units.xUnit, 'cm-1');
  assert.equal(r.units.yQuantity, 'absorbance');
});
