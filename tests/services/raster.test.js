// services/raster.test.js — pixels for a print size, dpi written in the file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rasterScale, pngWithDpi, pngDpi, jpegWithDpi, crc32, MAX_SIDE } from '../../src/services/raster.js';

/** A 1×1 PNG: signature, IHDR, IDAT, IEND (CRCs computed). */
function tinyPng() {
  const chunk = (t, data) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    out.set([...t].map((c) => c.charCodeAt(0)), 4);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0]);
  const idat = new Uint8Array([0x78, 0x9c, 0x63, 0x60, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01]);
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

test('rasterScale: the drawing size at a dpi, or a print width; clamped to canvas limits', () => {
  const a = rasterScale(960, 480, { dpi: 300 });          // 10 in wide
  assert.deepEqual(a.pixels, [3000, 1500]);
  assert.equal(a.dpi, 300);
  assert.equal(a.clamped, false);
  const b = rasterScale(1268, 1290, { dpi: 300, widthCm: 60 });
  assert.equal(b.pixels[0], 7087);
  assert.equal(b.dpi, 300);
  const c = rasterScale(1268, 1290, { dpi: 600, widthCm: 120 });
  assert.equal(c.clamped, true);
  assert.ok(c.pixels[0] <= MAX_SIDE && c.pixels[0] * c.pixels[1] <= 120e6);
  assert.ok(c.dpi < 600 && Math.abs(c.dpi - c.pixels[0] / (120 / 2.54)) < 1);
});

test('pngWithDpi: a valid pHYs after IHDR; a second call replaces it', () => {
  const png = tinyPng();
  assert.equal(pngDpi(png), null);
  const once = pngWithDpi(png, 300);
  assert.equal(once.length, png.length + 21);
  assert.equal(pngDpi(once), 300);
  // pHYs right after IHDR, with a CRC that matches.
  const at = 33;
  assert.equal(String.fromCharCode(...once.subarray(at + 4, at + 8)), 'pHYs');
  const dv = new DataView(once.buffer, once.byteOffset);
  assert.equal(dv.getUint32(at + 17), crc32(once.subarray(at + 4, at + 17)));
  const twice = pngWithDpi(once, 600);
  assert.equal(twice.length, once.length);
  assert.equal(pngDpi(twice), 600);
});

test('jpegWithDpi: the JFIF density in dots per inch', () => {
  const jfif = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
  const out = jpegWithDpi(jfif, 300);
  assert.deepEqual([...out.subarray(13, 18)], [1, 1, 44, 1, 44]);
  assert.deepEqual([...jpegWithDpi(new Uint8Array([1, 2, 3]), 300)], [1, 2, 3]);
});
