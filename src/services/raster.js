// ============================================================
// SERVICES — RASTER: how many pixels a PNG/JPEG needs, and its dpi
// ============================================================
// A figure is drawn in CSS px (1 px = 1/96 in). For print it is exported
// at a resolution (dpi), either at that size or at a print width in cm
// (a 60 cm poster at 300 dpi: 7087 px wide). The resolution is written
// in the file (PNG pHYs, JPEG JFIF density), so printing software knows
// the size it was made for instead of assuming 72 or 96 dpi.
// Canvases have a maximum size: past it the resolution is lowered and
// the caller is told (clamped).
// Pure: no DOM.
// ============================================================

export const DPI_CHOICES = [150, 300, 600, 1200];
/** The formats a figure or a page is exported to; which are pictures (a dpi); which keep transparency. */
export const EXPORT_FORMATS = ['svg', 'png', 'jpeg', 'tiff', 'pdf'];
export const RASTER_FORMATS = ['png', 'jpeg', 'tiff'];
export const TRANSPARENT_FORMATS = ['svg', 'png', 'tiff'];
/** Safe canvas limits across browsers (side and area, in pixels). */
export const MAX_SIDE = 16384;
export const MAX_AREA = 120e6;

/**
 * Scale from CSS px to canvas pixels for a drawing of width × height px.
 * dpi: wanted resolution; widthCm: print width (else the drawing's own
 * size at 96 px/in). Returns { scale, dpi (the one obtained), widthCm,
 * pixels: [w, h], clamped }.
 */
export function rasterScale(width, height, { dpi = 300, widthCm = null } = {}) {
  const inches = widthCm > 0 ? widthCm / 2.54 : width / 96;
  let scale = (inches * dpi) / width;
  const limit = Math.min(MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_AREA / (width * height)));
  const clamped = scale > limit;
  if (clamped) scale = limit;
  const px = clamped ? Math.floor : Math.round;
  const w = Math.max(1, px(width * scale)), h = Math.max(1, px(height * scale));
  return { scale, dpi: Math.round(w / inches), widthCm: inches * 2.54, pixels: [w, h], clamped };
}

// ── PNG: a pHYs chunk (pixels per metre) after IHDR ──
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const type = (b, i) => String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);

/** The PNG with its resolution set to dpi (an earlier pHYs is replaced). */
export function pngWithDpi(bytes, dpi) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length < 33 || b[1] !== 0x50 || b[2] !== 0x4e || b[3] !== 0x47 || type(b, 8) !== 'IHDR') return b;
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // 'pHYs'
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  // Chunks after IHDR, without an old pHYs.
  const parts = [b.subarray(0, 33), chunk];
  let i = 33;
  while (i + 12 <= b.length) {
    const len = u32(b, i);
    const end = i + 12 + len;
    if (type(b, i) !== 'pHYs') parts.push(b.subarray(i, end));
    i = end;
  }
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** The JPEG with its JFIF density set to dpi (unchanged if it has no JFIF header). */
export function jpegWithDpi(bytes, dpi) {
  const b = new Uint8Array(bytes);
  const isJfif = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[3] === 0xe0
    && String.fromCharCode(b[6], b[7], b[8], b[9]) === 'JFIF' && b[10] === 0;
  if (!isJfif) return b;
  const d = Math.min(65535, Math.round(dpi));
  b[13] = 1; // dots per inch
  b[14] = d >> 8; b[15] = d & 0xff;
  b[16] = d >> 8; b[17] = d & 0xff;
  return b;
}

/** The resolution written in a PNG (dpi), or null. */
export function pngDpi(bytes) {
  const b = new Uint8Array(bytes);
  let i = 8;
  while (i + 12 <= b.length) {
    const len = u32(b, i);
    if (type(b, i) === 'pHYs' && b[i + 16] === 1) return Math.round(u32(b, i + 8) * 0.0254);
    i += 12 + len;
  }
  return null;
}
