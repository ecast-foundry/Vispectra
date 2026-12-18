// ============================================================
// FORMATS — SPC (Thermo Galactic / GRAMS)
// ============================================================
// The binary format that many instruments and programs write (GRAMS,
// OMNIC, WiRE, LabSpec, WITec, Kaiser, Essential FTIR…). Decoded by its
// specification (Galactic's SPC.H and Universal Data Format, 1997), not
// inferred. Sniffed by its bytes, never by the extension: Shimadzu
// UVProbe and Bruker EPR also write ".spc" files that are not this.
//
// Read:
//   0x4B / 0x4C   the new format (little- / big-endian): a 512-byte
//                 header, then [one X array] and the subfiles, each a
//                 32-byte header and its Y values (and its own X with
//                 TXYXYS). Y as float32, or as 32- or 16-bit integers
//                 scaled by 2^(exponent − 32 or 16).
//   0x4D          the old format (Spectra Calc / Lab Calc): a 256-byte
//                 header that holds the first subfile header; 32-bit
//                 values with their two words swapped.
//   Layouts: Y, XY, YY (several spectra on one even X), XYY (on one
//   explicit X), XYXY (each with its own X; peaks of a mass spectrum).
//   Z of each subfile (time, position…) and its unit; the memo.
// Not read: the log block (instrument settings as text), W planes of a
//   map beyond their Z, the NMR imaginary part.
//
// Output (parseSpc): { series: [{ name, x, y, xLabel, yLabel, kind,
//   meta, xUnit, yQuantity }], diagnostics } — the same as JCAMP-DX
//   (formats/jcamp.js), so main.js puts them in columns with toTable.
// ============================================================

const TSPREC = 0x01, TMULTI = 0x04, TRANDM = 0x08, TORDRD = 0x10, TALABS = 0x20, TXYXYS = 0x40, TXVALS = 0x80;

// fxtype (also Z and W): the label and, when the app knows it, its unit.
const X_TYPES = {
  0: ['Arbitrary'], 1: ['Wavenumber (cm-1)', 'cm-1'], 2: ['Micrometers (um)'], 3: ['Nanometers (nm)', 'nm'],
  4: ['Seconds'], 5: ['Minutes'], 6: ['Hertz (Hz)'], 7: ['Kilohertz (KHz)'], 8: ['Megahertz (MHz)'],
  9: ['Mass (M/z)'], 10: ['Parts per million (PPM)'], 11: ['Days'], 12: ['Years'], 13: ['Raman Shift (cm-1)', 'cm-1'],
  14: ['eV', 'eV'], 16: ['Diode Number'], 17: ['Channel'], 18: ['Degrees', 'deg2theta'], 19: ['Temperature (F)'],
  20: ['Temperature (C)'], 21: ['Temperature (K)'], 22: ['Data Points'], 23: ['Milliseconds (mSec)'],
  24: ['Microseconds (uSec)'], 25: ['Nanoseconds (nSec)'], 26: ['Gigahertz (GHz)'], 27: ['Centimeters (cm)'],
  28: ['Meters (m)'], 29: ['Millimeters (mm)'], 30: ['Hours'], 255: ['Double interferogram'],
};
// The short unit a Z value is written with in a column's name.
const Z_SHORT = { 4: 's', 5: 'min', 11: 'd', 12: 'a', 19: '°F', 20: '°C', 21: 'K', 23: 'ms', 24: 'µs', 25: 'ns', 27: 'cm', 28: 'm', 29: 'mm', 30: 'h', 2: 'µm', 3: 'nm', 1: 'cm⁻¹', 13: 'cm⁻¹' };
// fytype: the label and the app's quantity.
const Y_TYPES = {
  0: ['Arbitrary Intensity'], 1: ['Interferogram'], 2: ['Absorbance', 'absorbance'], 3: ['Kubelka-Munk', 'kubelka_munk'],
  4: ['Counts', 'intensity'], 5: ['Volts'], 6: ['Degrees'], 7: ['Milliamps'], 8: ['Millimeters'], 9: ['Millivolts'],
  10: ['Log(1/R)'], 11: ['Percent'], 12: ['Intensity', 'intensity'], 13: ['Relative Intensity', 'intensity'],
  14: ['Energy'], 16: ['Decibel'], 19: ['Temperature (F)'], 20: ['Temperature (C)'], 21: ['Temperature (K)'],
  22: ['Index of Refraction [N]'], 23: ['Extinction Coeff. [K]'], 24: ['Real'], 25: ['Imaginary'], 26: ['Complex'],
  128: ['Transmission', 'transmittance'], 129: ['Reflectance', 'reflectance'], 130: ['Arbitrary or Single Beam with Valley Peaks'],
  131: ['Emission', 'intensity'], 255: ['Reference Arbitrary Energy'],
};
// fexper: the technique the file says it holds (most files leave it at 0).
const TECHNIQUES = {
  1: 'Gas Chromatogram', 2: 'Chromatogram', 3: 'HPLC Chromatogram', 4: 'FT-IR', 5: 'NIR', 6: 'UV-VIS', 7: 'UV-VIS',
  8: 'X-ray Diffraction', 9: 'Mass Spectrum', 10: 'NMR', 11: 'Raman', 12: 'Fluorescence', 13: 'Atomic', 14: 'Diode Array',
};

/** Text of a fixed field: up to its first NUL; UTF-8 if valid, else Windows-1252. */
function text(bytes, start, length) {
  let end = start;
  while (end < start + length && end < bytes.length && bytes[end] !== 0) end++;
  const b = bytes.subarray(start, end);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).trim(); }
  catch { return new TextDecoder('windows-1252').decode(b).trim(); }
}

/**
 * An SPC file cut short: a plausible new-format header whose first
 * spectrum does not fit in the bytes there are (isSpc says no to it).
 * → { declared, needed, have } or null.
 */
export function spcCutShort(bytes) {
  if (!bytes || bytes.length < 32) return null;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return null; // "PK": a ZIP
  const v = bytes[1];
  if (v !== 0x4b && v !== 0x4c) return null;
  const le = v === 0x4b;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = bytes[0];
  if ((flags & TXYXYS) && (flags & TXVALS)) return null;
  const npts = dv.getUint32(4, le), nsub = dv.getUint32(24, le);
  if (npts < 2 || npts > 5e7 || nsub > 1e7) return null;
  if (!(flags & TXVALS)) {
    const first = dv.getFloat64(8, le), last = dv.getFloat64(16, le);
    if (!(Number.isFinite(first) && Number.isFinite(last) && first !== last)) return null;
  }
  const needed = 512 + ((flags & TXVALS) ? 4 * npts : 0) + 32 + ((flags & TSPREC) ? 2 : 4) * npts;
  return needed > bytes.length ? { declared: npts, needed, have: bytes.length } : null;
}

/** True when the bytes are a Galactic SPC file (new or old format) with a plausible header. */
export function isSpc(bytes) {
  if (!bytes || bytes.length < 256) return false;
  // A ZIP (an .xlsx) starts "PK\x03\x04": its K is the new format's 0x4B.
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] < 9 && bytes[3] < 9) return false;
  const v = bytes[1];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v === 0x4b || v === 0x4c) {
    if (bytes.length < 512 + 32) return false;
    const le = v === 0x4b;
    const flags = bytes[0];
    const npts = dv.getUint32(4, le), nsub = dv.getUint32(24, le);
    if (nsub > 1e7) return false;
    // XYXY (each subfile its own x): fnpts is a directory offset, not a count.
    if ((flags & TXYXYS) && (flags & TXVALS)) return true;
    if (npts < 1 || npts > 5e7) return false;
    const first = dv.getFloat64(8, le), last = dv.getFloat64(16, le);
    if (!(flags & TXVALS) && !(Number.isFinite(first) && Number.isFinite(last))) return false;
    // At least the first subfile fits: header, [X], subheader, Y.
    const yBytes = (flags & TSPREC) ? 2 : 4;
    return 512 + ((flags & TXVALS) ? 4 * npts : 0) + 32 + yBytes * npts <= bytes.length;
  }
  if (v === 0x4d) {
    const npts = dv.getFloat32(4, true);
    return Number.isFinite(npts) && npts >= 1 && npts < 5e7 && Number.isInteger(Math.round(npts))
      && Number.isFinite(dv.getFloat32(8, true)) && Number.isFinite(dv.getFloat32(12, true));
  }
  return false;
}

/** n evenly spaced values from first to last. */
function linspace(first, last, n) {
  const out = new Array(n);
  const step = n > 1 ? (last - first) / (n - 1) : 0;
  for (let i = 0; i < n; i++) out[i] = first + i * step;
  return out;
}

/**
 * The Y values of one subfile. exp −128: float32; else integers scaled by
 * 2^(exp − 32) (32-bit) or 2^(exp − 16) (16-bit, TSPREC). Old format:
 * 32-bit words swapped.
 */
function readY(dv, pos, n, exp, short, le, old) {
  const y = new Array(n);
  if (exp === -128) {
    for (let i = 0; i < n; i++) y[i] = dv.getFloat32(pos + 4 * i, le);
    return y;
  }
  if (short) {
    const k = 2 ** (exp - 16);
    for (let i = 0; i < n; i++) y[i] = dv.getInt16(pos + 2 * i, le) * k;
    return y;
  }
  const k = 2 ** (exp - 32);
  for (let i = 0; i < n; i++) {
    const p = pos + 4 * i;
    const v = old ? (dv.getInt16(p, true) * 65536 + dv.getUint16(p + 2, true)) : dv.getInt32(p, le);
    y[i] = v * k;
  }
  return y;
}

/** The 32-byte subfile header at pos. */
function subheader(dv, pos, le) {
  return {
    flags: dv.getUint8(pos), exp: dv.getInt8(pos + 1), index: dv.getUint16(pos + 2, le),
    time: dv.getFloat32(pos + 4, le), next: dv.getFloat32(pos + 8, le),
    npts: dv.getUint32(pos + 16, le), scans: dv.getUint32(pos + 20, le), w: dv.getFloat32(pos + 24, le),
  };
}

/** Z of each subfile: even (fzinc, or the first subfile's span), or as written (ordered/random). */
function zValues(subs, flags, zinc) {
  if (subs.length < 2) return subs.map((s) => (Number.isFinite(s.time) ? s.time : null));
  if (flags & (TORDRD | TRANDM)) return subs.map((s) => (Number.isFinite(s.time) ? s.time : null));
  const s0 = subs[0];
  let inc = zinc || (s0.next - s0.time);
  if (!Number.isFinite(inc) || inc === 0) {
    // Nothing to step by: the written values if they differ, else none.
    const t = subs.map((s) => s.time);
    return t.every(Number.isFinite) && new Set(t).size === t.length ? t : subs.map(() => null);
  }
  const z0 = Number.isFinite(s0.time) ? s0.time : 0;
  return subs.map((_, i) => z0 + inc * i);
}

/** The app's x unit for a label written by hand: "Wavenumber (cm-1)", "nm". */
function unitFromLabel(l) {
  if (/cm\s*-?\^?\s*-?1|cm⁻¹|wavenumber|raman/i.test(l)) return 'cm-1';
  if (/\bnm\b|nanomet/i.test(l)) return 'nm';
  if (/\beV\b/.test(l)) return 'eV';
  if (/2\s*-?\s*th|2θ/i.test(l)) return 'deg2theta';
  return null;
}

/** The app's y quantity for a label written by hand. */
function quantityFromLabel(l) {
  if (/absorb/i.test(l)) return 'absorbance';
  if (/kubelka/i.test(l)) return 'kubelka_munk';
  if (/count|intens|\(arb\)|a\.\s*u\./i.test(l)) return 'intensity';
  return null;
}

/** A name without the separators a header line is split on: "Sulfate,7757-82-6" → "Sulfate · 7757-82-6". */
const clean = (t) => String(t || '').replace(/\s*[,;\t]+\s*/g, ' · ').replace(/\s+/g, ' ').trim();

/** A Z value as a short number: 0.5, 120, 1.5e-6. */
const zText = (z) => String(Number(z.toPrecision(6)));

/** The labels written in fcatxt (X, Y, Z, each up to a NUL). */
function customLabels(bytes, start) {
  const out = [];
  let i = start;
  for (let k = 0; k < 3 && i < start + 30; k++) {
    let j = i;
    while (j < start + 30 && bytes[j] !== 0) j++;
    out.push(text(bytes, i, j - i));
    i = j + 1;
  }
  return out;
}

/**
 * Reads an SPC file. Returns { series, diagnostics }; a file that cannot
 * be read gives no series and an error (SPC_UNREADABLE).
 */
export function parseSpc(bytes) {
  const diagnostics = [];
  const warn = (code, params = {}) => diagnostics.push({ severity: 'warn', code, params });
  try {
    const out = bytes[1] === 0x4d ? parseOld(bytes, warn) : parseNew(bytes, warn);
    if (!out.series.length) return { series: [], diagnostics: [...diagnostics, { severity: 'error', code: 'SPC_UNREADABLE', params: {} }] };
    return { ...out, diagnostics };
  } catch (err) {
    return { series: [], diagnostics: [...diagnostics, { severity: 'error', code: 'SPC_UNREADABLE', params: { message: err.message } }] };
  }
}

function parseNew(bytes, warn) {
  const le = bytes[1] === 0x4b;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = bytes[0];
  const fexper = bytes[2], fexp = dv.getInt8(3);
  const fnpts = dv.getUint32(4, le);
  const ffirst = dv.getFloat64(8, le), flast = dv.getFloat64(16, le);
  const fnsub = dv.getUint32(24, le);
  const xtype = bytes[28], ytype = bytes[29], ztype = bytes[30];
  const memo = text(bytes, 88, 130);
  const zinc = dv.getFloat32(312, le);
  const xyxy = !!(flags & TXYXYS) && !!(flags & TXVALS);
  const multi = !!(flags & TMULTI);
  const short = !!(flags & TSPREC);
  let n = multi ? fnsub : 1;
  if (n === 0) n = 1;
  n = Math.min(n, Math.floor((bytes.length - 512) / 32));

  let pos = 512;
  let common = null;
  // More points than the file could hold at two bytes each: a damaged
  // header (0xFFFFFFFF would build an axis of four billion points).
  if (!xyxy && fnpts > (bytes.length - 512) / 2) throw new Error('npts past the end');
  if (!xyxy) {
    if (flags & TXVALS) {
      if (pos + 4 * fnpts > bytes.length) throw new Error('x array past the end');
      common = new Array(fnpts);
      for (let i = 0; i < fnpts; i++) common[i] = dv.getFloat32(pos + 4 * i, le);
      pos += 4 * fnpts;
    } else {
      common = linspace(ffirst, flast, fnpts);
    }
  }

  // With TXYXYS a directory (at fnpts) may say where each subfile is.
  let offsets = null;
  if (xyxy && fnpts >= 512 && fnpts + 12 * n <= bytes.length) {
    const dir = [];
    for (let i = 0; i < n; i++) dir.push(dv.getUint32(fnpts + 12 * i, le));
    if (dir.every((p) => p >= 512 && p + 32 <= bytes.length)) offsets = dir;
  }

  const subs = [];
  const data = [];
  for (let i = 0; i < n; i++) {
    const at = offsets ? offsets[i] : pos;
    if (at + 32 > bytes.length) { warn('SPC_TRUNCATED', { read: i, declared: n }); break; }
    const s = subheader(dv, at, le);
    let exp = multi ? s.exp : fexp;
    if (multi && fexp === -128) exp = -128;
    const yBytes = exp === -128 ? 4 : (short ? 2 : 4);
    const npts = xyxy ? s.npts : fnpts;
    let p = at + 32;
    let x = common;
    if (xyxy) {
      if (p + 4 * npts > bytes.length) { warn('SPC_TRUNCATED', { read: i, declared: n }); break; }
      x = new Array(npts);
      for (let k = 0; k < npts; k++) x[k] = dv.getFloat32(p + 4 * k, le);
      p += 4 * npts;
    }
    if (p + yBytes * npts > bytes.length) { warn('SPC_TRUNCATED', { read: i, declared: n }); break; }
    const y = readY(dv, p, npts, exp, exp !== -128 && short, le, false);
    subs.push(s);
    data.push({ x, y });
    pos = p + yBytes * npts;
  }
  if (flags & TXYXYS && !(flags & TXVALS)) warn('SPC_XYXY_WITHOUT_X');

  const custom = (flags & TALABS || ztype === 15) ? customLabels(bytes, 218) : ['', '', ''];
  return build({ subs, data, flags, zinc, xtype, ytype, ztype, fexper, memo, custom, xyxy, version: le ? 'new' : 'new-big-endian' });
}

function parseOld(bytes, warn) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = bytes[0];
  const oexp = dv.getInt16(2, true);
  const npts = Math.round(dv.getFloat32(4, true));
  const first = dv.getFloat32(8, true), last = dv.getFloat32(12, true);
  const xtype = bytes[16], ytype = bytes[17];
  const ztype = dv.getUint16(18, true) >> 12;
  const memo = text(bytes, 64, 130);
  const multi = !!(flags & TMULTI);
  const short = !!(flags & TSPREC);
  const x = linspace(first, last, npts);
  // Nothing says how many subfiles there are: as many as fit.
  const size = 32 + (short ? 2 : 4) * npts;
  const n = multi ? Math.floor((bytes.length - 224) / size) : 1;
  if (multi && (bytes.length - 224) % size) warn('SPC_TRUNCATED', { read: n, declared: n + 1 });
  const subs = [];
  const data = [];
  for (let i = 0; i < n; i++) {
    const at = 224 + i * size;
    if (at + size > bytes.length) { warn('SPC_TRUNCATED', { read: i, declared: n }); break; }
    const s = subheader(dv, at, true);
    const exp = multi ? s.exp : oexp;
    const isFloat = exp === -128;
    const yBytes = isFloat ? 4 : (short ? 2 : 4);
    if (at + 32 + yBytes * npts > bytes.length) { warn('SPC_TRUNCATED', { read: i, declared: n }); break; }
    subs.push(s);
    data.push({ x, y: readY(dv, at + 32, npts, exp, !isFloat && short, true, true) });
  }
  const custom = (flags & TALABS || ztype === 15) ? customLabels(bytes, 194) : ['', '', ''];
  return build({ subs, data, flags, zinc: 0, xtype, ytype, ztype, fexper: 0, memo, custom, xyxy: false, version: 'old' });
}

/** The series of the file, named by memo (one spectrum) or by their Z (several). */
function build({ subs, data, flags, zinc, xtype, ytype, ztype, fexper, memo, custom, xyxy, version }) {
  const xType = X_TYPES[xtype] || [`X (code ${xtype})`];
  const yType = Y_TYPES[ytype] || [`Y (code ${ytype})`];
  const xLabel = clean(custom[0]) || xType[0];
  const yLabel = clean(custom[1]) || yType[0];
  // Degrees are 2θ only in a diffraction file. Labels written by hand
  // (fcatxt) say the unit when the code does not.
  let xUnit = xType[1] || (custom[0] ? unitFromLabel(custom[0]) : null);
  if (xUnit === 'deg2theta' && fexper !== 8) xUnit = null;
  const zs = zValues(subs, flags, zinc);
  // A temperature that only counts 0, 1, 2… is an index (WITec writes it so).
  const counting = zs.every((z, i) => z === zs[0] + i);
  const zUnit = counting && ztype >= 19 && ztype <= 21 ? '' : (Z_SHORT[ztype] || '');
  if (counting && !zUnit && ztype >= 19 && ztype <= 21) zs.fill(null);
  // Arbitrary intensity of a Raman or fluorescence spectrum is an intensity.
  const yGuess = yType[1] || (custom[1] ? quantityFromLabel(custom[1]) : null)
    || ((ytype === 0 && (fexper === 11 || fexper === 12 || xtype === 13)) ? 'intensity' : null);
  const technique = TECHNIQUES[fexper] || null;
  const series = data.map((d, i) => {
    let name;
    if (data.length === 1) name = clean(memo) || yLabel;
    else if (zs[i] !== null) name = zUnit ? `${zText(zs[i])} ${zUnit}` : `Z ${zText(zs[i])}`;
    else name = `#${i + 1}`;
    let yQuantity = yGuess;
    if ((yQuantity === 'transmittance' || yQuantity === 'reflectance') && d.y.some((v) => v > 1.5)) yQuantity += '_pct';
    return {
      name, x: d.x, y: d.y, xLabel, yLabel: name,
      kind: xyxy ? 'peaks' : 'continuous',
      xUnit, yQuantity,
      meta: { memo, z: zs[i], technique, xType: xType[0], yType: yLabel, scans: subs[i].scans || null },
    };
  });
  return { series, version, technique };
}
