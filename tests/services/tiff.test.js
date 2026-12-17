// TIFF export (services/tiff.js): LZW with the horizontal predictor, read
// back here by a decoder written as the TIFF 6.0 spec describes it (one
// code early), and the tags a reader needs (size, dpi, samples).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeTiff, lzwEncode } from '../../src/services/tiff.js';

function lzwDecode(bytes) {
  const out = [];
  let pos = 0, width = 9, table = [], prev = null;
  const read = () => {
    let v = 0;
    for (let i = 0; i < width; i++) { const b = bytes[(pos >> 3)] ?? 0; v = (v << 1) | ((b >> (7 - (pos & 7))) & 1); pos++; }
    return v;
  };
  const reset = () => { table = Array.from({ length: 258 }, (_, i) => [i]); width = 9; prev = null; };
  reset();
  for (;;) {
    const code = read();
    if (code === 257) break;
    if (code === 256) { reset(); continue; }
    let entry;
    if (code < table.length) entry = table[code];
    else entry = [...prev, prev[0]];
    out.push(...entry);
    if (prev) table.push([...prev, entry[0]]);
    prev = entry;
    if (table.length + 1 >= 1 << width && width < 12) width++;
  }
  return out;
}

function tags(t) {
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const ifd = dv.getUint32(4, true), n = dv.getUint16(ifd, true), out = {};
  for (let i = 0; i < n; i++) {
    const at = ifd + 2 + i * 12, tag = dv.getUint16(at, true), type = dv.getUint16(at + 2, true), count = dv.getUint32(at + 4, true);
    const size = { 2: 1, 3: 2, 4: 4, 5: 8 }[type] * count;
    const p = size > 4 ? dv.getUint32(at + 8, true) : at + 8;
    if (type === 3) out[tag] = Array.from({ length: count }, (_, k) => dv.getUint16(p + 2 * k, true));
    else if (type === 4) out[tag] = Array.from({ length: count }, (_, k) => dv.getUint32(p + 4 * k, true));
    else if (type === 5) out[tag] = dv.getUint32(p, true) / dv.getUint32(p + 4, true);
    else out[tag] = String.fromCharCode(...t.subarray(p, p + count)).replace(/\0$/, '');
  }
  return out;
}

test('tiff: LZW round-trips through table resets and every code width', () => {
  let seed = 3;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff;
  for (const data of [[], [7], [1, 1, 1, 1, 1, 1, 1], Array.from({ length: 20000 }, rnd), Array.from({ length: 30000 }, (_, i) => (i % 97 < 3 ? 0 : 255))]) {
    assert.deepEqual(lzwDecode(lzwEncode(Uint8Array.from(data))), data);
  }
});

test('tiff: pixels, size, dpi and transparency are written as a reader needs them', () => {
  const w = 37, h = 300; // one strip (strips: the next test)
  const rgba = new Uint8Array(w * h * 4).map((_, i) => (i * 31 + (i >> 7)) & 0xff);
  for (const alpha of [false, true]) {
    const t = encodeTiff(rgba, w, h, { dpi: 1200, alpha });
    assert.deepEqual([...t.subarray(0, 4)], [0x49, 0x49, 42, 0]);
    const g = tags(t), spp = alpha ? 4 : 3;
    assert.deepEqual([g[256][0], g[257][0], g[259][0], g[262][0], g[277][0], g[317][0], g[296][0]], [w, h, 5, 2, spp, 2, 2]);
    assert.equal(g[282], 1200); assert.equal(g[283], 1200);
    assert.deepEqual(g[258], Array(spp).fill(8));
    assert.equal(g[338]?.[0], alpha ? 2 : undefined);
    // Strips decoded, the predictor undone: the pixels as given.
    const rows = g[278][0], px = [];
    g[273].forEach((off, k) => {
      const d = lzwDecode(t.subarray(off, off + g[279][k]));
      for (let r = 0; r * w * spp < d.length; r++) for (let i = 0; i < w * spp; i++) {
        const j = r * w * spp + i;
        if (i >= spp) d[j] = (d[j] + d[j - spp]) & 0xff;
      }
      px.push(...d);
      assert.ok(d.length <= rows * w * spp);
    });
    const want = [];
    for (let i = 0; i < w * h; i++) for (let s = 0; s < spp; s++) want.push(rgba[i * 4 + s]);
    assert.deepEqual(px, want);
  }
});

test('tiff: a wide figure is cut into strips', () => {
  const w = 3000, h = 40;
  const t = encodeTiff(new Uint8Array(w * h * 4).fill(255), w, h, { dpi: 600 });
  const g = tags(t);
  assert.equal(g[278][0], 7);
  assert.equal(g[273].length, 6);
  assert.ok(t.length < 5000, `white compresses (${t.length} bytes)`);
});
