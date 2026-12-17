// ============================================================
// SERVICES — TIFF: a figure as a TIFF file, as journals ask for it
// ============================================================
// Baseline TIFF 6.0, 8 bits per sample, RGB (or RGB plus unassociated
// alpha for a transparent figure), LZW-compressed with the horizontal
// predictor: line art on white shrinks to a few percent of its raw size.
// The resolution is written (XResolution, YResolution, inches), so the
// figure opens at its printed size.
// Pure: no DOM. Input: RGBA pixels, as a canvas gives them (not
// premultiplied).
// ============================================================

const CLEAR = 256, EOI = 257, FIRST = 258, CODE_LIMIT = 4094;
const STRIP_BYTES = 64 * 1024; // uncompressed bytes per strip (about)

/**
 * TIFF LZW (MSB first, codes of 9 to 12 bits, the width grows one code
 * early as libtiff reads it; Clear at the start and when the table fills).
 */
export function lzwEncode(data) {
  const out = [];
  let acc = 0, nacc = 0, width = 9;
  const put = (code) => {
    acc = (acc << width) | code; nacc += width;
    while (nacc >= 8) { nacc -= 8; out.push((acc >>> nacc) & 0xff); }
    acc &= (1 << nacc) - 1;
  };
  // Table: (prefix code, byte) → code, valid while its stamp is the current one.
  const codes = new Int16Array(4096 * 256);
  const stamps = new Uint32Array(4096 * 256);
  let stamp = 1, next = FIRST;
  const grow = () => {
    next++;
    if (next >= CODE_LIMIT) { put(CLEAR); stamp++; next = FIRST; width = 9; }
    else if (next >= 1 << width) width++;
  };
  put(CLEAR);
  if (!data.length) { put(EOI); if (nacc) out.push((acc << (8 - nacc)) & 0xff); return Uint8Array.from(out); }
  let prefix = data[0];
  for (let i = 1; i < data.length; i++) {
    const c = data[i];
    const key = (prefix << 8) | c;
    if (stamps[key] === stamp) { prefix = codes[key]; continue; }
    put(prefix);
    const k = (prefix << 8) | c;
    stamps[k] = stamp; codes[k] = next;
    grow();
    prefix = c;
  }
  put(prefix);
  grow();
  put(EOI);
  if (nacc) out.push((acc << (8 - nacc)) & 0xff);
  return Uint8Array.from(out);
}

/**
 * A TIFF file from RGBA pixels.
 *   rgba   Uint8Array/Uint8ClampedArray, width × height × 4
 *   dpi    resolution written in the file
 *   alpha  keep transparency (else the pixels are taken as they are, RGB)
 */
export function encodeTiff(rgba, width, height, { dpi = 300, alpha = false } = {}) {
  const spp = alpha ? 4 : 3;
  const rowBytes = width * spp;
  const rowsPerStrip = Math.max(1, Math.floor(STRIP_BYTES / rowBytes));
  const strips = [];
  const row = new Uint8Array(rowBytes);
  for (let y0 = 0; y0 < height; y0 += rowsPerStrip) {
    const rows = Math.min(rowsPerStrip, height - y0);
    const raw = new Uint8Array(rows * rowBytes);
    for (let r = 0; r < rows; r++) {
      const src = (y0 + r) * width * 4;
      for (let x = 0; x < width; x++) for (let s = 0; s < spp; s++) row[x * spp + s] = rgba[src + x * 4 + s];
      // Horizontal predictor: each sample as the difference with the one on its left.
      const o = r * rowBytes;
      for (let s = 0; s < spp; s++) raw[o + s] = row[s];
      for (let i = spp; i < rowBytes; i++) raw[o + i] = (row[i] - row[i - spp]) & 0xff;
    }
    strips.push(lzwEncode(raw));
  }

  // Layout: header, strips, then the IFD and the values that do not fit in it.
  const n = strips.length;
  const dataLen = strips.reduce((s, b) => s + b.length, 0);
  let ifdAt = 8 + dataLen;
  if (ifdAt % 2) ifdAt++;
  const entries = [];
  const SHORT = 3, LONG = 4, RATIONAL = 5, ASCII = 2;
  const software = 'Vispectra\0';
  const res = Math.round(dpi * 1000);
  entries.push([256, LONG, [width]], [257, LONG, [height]], [258, SHORT, Array(spp).fill(8)], [259, SHORT, [5]], [262, SHORT, [2]],
    [273, LONG, null], [277, SHORT, [spp]], [278, LONG, [rowsPerStrip]], [279, LONG, strips.map((b) => b.length)],
    [282, RATIONAL, [res, 1000]], [283, RATIONAL, [res, 1000]], [284, SHORT, [1]], [296, SHORT, [2]],
    [305, ASCII, software], [317, SHORT, [2]]);
  if (alpha) entries.push([338, SHORT, [2]]);
  const size = { [SHORT]: 2, [LONG]: 4, [RATIONAL]: 8, [ASCII]: 1 };
  const count = (e) => (e[1] === RATIONAL ? 1 : e[1] === ASCII ? e[2].length : (e[2] || strips).length);
  const ifdLen = 2 + entries.length * 12 + 4;
  let extraAt = ifdAt + ifdLen;
  for (const e of entries) {
    const bytes = count(e) * size[e[1]];
    if (bytes > 4) { e.pos = extraAt; extraAt += bytes + (bytes % 2); }
  }
  const out = new Uint8Array(extraAt);
  const dv = new DataView(out.buffer);
  out.set([0x49, 0x49, 42, 0]);
  dv.setUint32(4, ifdAt, true);
  // Strip data and where each starts.
  const offsets = [];
  let o = 8;
  for (const b of strips) { offsets.push(o); out.set(b, o); o += b.length; }
  entries.find((e) => e[0] === 273)[2] = offsets;
  const write = (e, at) => {
    const [, type, vals] = e;
    if (type === ASCII) { for (let i = 0; i < vals.length; i++) out[at + i] = vals.charCodeAt(i); return; }
    vals.forEach((v, i) => {
      if (type === SHORT) dv.setUint16(at + i * 2, v, true);
      else dv.setUint32(at + i * 4, v, true);
    });
  };
  dv.setUint16(ifdAt, entries.length, true);
  entries.forEach((e, i) => {
    const at = ifdAt + 2 + i * 12;
    dv.setUint16(at, e[0], true);
    dv.setUint16(at + 2, e[1], true);
    dv.setUint32(at + 4, count(e), true);
    if (e.pos) { dv.setUint32(at + 8, e.pos, true); write(e, e.pos); } else write(e, at + 8);
  });
  dv.setUint32(ifdAt + ifdLen - 4, 0, true);
  return out;
}
