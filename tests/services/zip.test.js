// services/zip.test.js — a stored .zip that unzip tools read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeZip } from '../../src/services/zip.js';
import { crc32 } from '../../src/services/raster.js';

/** Reads a zip back from its central directory. */
function readZip(b) {
  const dv = new DataView(b.buffer, b.byteOffset);
  const end = b.length - 22;
  assert.equal(dv.getUint32(end, true), 0x06054b50);
  const n = dv.getUint16(end + 10, true);
  let at = dv.getUint32(end + 16, true);
  const out = [];
  for (let k = 0; k < n; k++) {
    assert.equal(dv.getUint32(at, true), 0x02014b50);
    const size = dv.getUint32(at + 24, true), len = dv.getUint16(at + 28, true), local = dv.getUint32(at + 42, true);
    const name = new TextDecoder().decode(b.subarray(at + 46, at + 46 + len));
    const start = local + 30 + dv.getUint16(local + 26, true);
    const data = b.subarray(start, start + size);
    assert.equal(dv.getUint32(at + 16, true), crc32(data));
    out.push({ name, text: new TextDecoder().decode(data) });
    at += 46 + len;
  }
  return out;
}

test('makeZip: names (UTF-8), contents and CRCs read back', () => {
  const zip = makeZip([{ name: 'Infografía/datos.csv', bytes: 'x,y\n1,2\n' }, { name: 'Infografía/infografía.yaml', bytes: new TextEncoder().encode('vispectra: infographic\n') }]);
  assert.deepEqual(readZip(zip), [
    { name: 'Infografía/datos.csv', text: 'x,y\n1,2\n' },
    { name: 'Infografía/infografía.yaml', text: 'vispectra: infographic\n' },
  ]);
});
