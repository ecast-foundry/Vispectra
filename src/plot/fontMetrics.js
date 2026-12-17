// ============================================================
// PLOT — FONT METRICS: how wide a text is, from the font file itself
// ============================================================
// Without a browser there is no getBBox or canvas to measure text. The
// fonts Vispectra bundles (assets/fonts/pdf/: Computer Modern, Tinos,
// Arimo, Inter, Source Serif 4) carry their own measures: each glyph's
// advance width (hmtx), which glyph each character is (cmap), the
// ascent and descent (hhea), in units of the em (head). Read once per
// file; a text's width is the sum of its characters' advances (no
// kerning: a few hundredths of an em off on some pairs).
//
// Pure: bytes in (an ArrayBuffer), numbers out.
// ============================================================

/** The tables of a TrueType/OpenType file: { tag: offset }. */
function tables(dv) {
  const out = {};
  const n = dv.getUint16(4);
  for (let i = 0; i < n; i++) {
    const r = 12 + 16 * i;
    const tag = String.fromCharCode(dv.getUint8(r), dv.getUint8(r + 1), dv.getUint8(r + 2), dv.getUint8(r + 3));
    out[tag] = dv.getUint32(r + 8);
  }
  return out;
}

/** Character → glyph, from the cmap (format 12, else format 4). */
function glyphMap(dv, cmap) {
  const n = dv.getUint16(cmap + 2);
  let f4 = -1, f12 = -1;
  for (let i = 0; i < n; i++) {
    const r = cmap + 4 + 8 * i;
    const platform = dv.getUint16(r), encoding = dv.getUint16(r + 2), off = cmap + dv.getUint32(r + 4);
    const format = dv.getUint16(off);
    if (format === 12 && (platform === 3 || platform === 0)) f12 = off;
    if (format === 4 && (platform === 3 || platform === 0) && (encoding === 1 || encoding === 3 || platform === 0)) f4 = off;
  }
  if (f12 >= 0) {
    const groups = dv.getUint32(f12 + 12);
    const g = [];
    for (let i = 0; i < groups; i++) {
      const r = f12 + 16 + 12 * i;
      g.push([dv.getUint32(r), dv.getUint32(r + 4), dv.getUint32(r + 8)]);
    }
    return (cp) => {
      let lo = 0, hi = g.length - 1;
      while (lo <= hi) {
        const m = (lo + hi) >> 1;
        if (cp < g[m][0]) hi = m - 1; else if (cp > g[m][1]) lo = m + 1; else return g[m][2] + cp - g[m][0];
      }
      return 0;
    };
  }
  if (f4 < 0) return () => 0;
  const segX2 = dv.getUint16(f4 + 6), segs = segX2 / 2;
  const ends = f4 + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
  return (cp) => {
    if (cp > 0xffff) return 0;
    for (let i = 0; i < segs; i++) {
      if (cp > dv.getUint16(ends + 2 * i)) continue;
      const start = dv.getUint16(starts + 2 * i);
      if (cp < start) return 0;
      const delta = dv.getInt16(deltas + 2 * i), ro = dv.getUint16(ranges + 2 * i);
      if (!ro) return (cp + delta) & 0xffff;
      const gi = dv.getUint16(ranges + 2 * i + ro + 2 * (cp - start));
      return gi ? (gi + delta) & 0xffff : 0;
    }
    return 0;
  };
}

/**
 * The measures of a font file.
 * @returns {{ unitsPerEm, ascent, descent, advance(codePoint) → em, has(codePoint) }}
 *   ascent and descent in ems (descent positive, below the baseline).
 */
export function readFontMetrics(buffer) {
  const dv = new DataView(buffer);
  const t = tables(dv);
  const upem = dv.getUint16(t.head + 18);
  const ascent = dv.getInt16(t.hhea + 4) / upem;
  const descent = -dv.getInt16(t.hhea + 6) / upem;
  const nH = dv.getUint16(t.hhea + 34);
  const glyph = glyphMap(dv, t.cmap);
  const width = (g) => dv.getUint16(t.hmtx + 4 * Math.min(g, nH - 1)) / upem;
  const cache = new Map();
  return {
    unitsPerEm: upem, ascent, descent,
    has: (cp) => glyph(cp) !== 0,
    advance(cp) {
      let w = cache.get(cp);
      if (w === undefined) { w = width(glyph(cp)); cache.set(cp, w); }
      return w;
    },
  };
}

/** Width of a text in ems (characters the font lacks: the width of an "n"). */
export function textEm(metrics, text) {
  let w = 0;
  const fallback = metrics.advance(0x6e);
  for (const ch of String(text)) {
    const cp = ch.codePointAt(0);
    w += metrics.has(cp) ? metrics.advance(cp) : (cp === 0x20 ? metrics.advance(0x20) : fallback);
  }
  return w;
}
