// ============================================================
// FORMATS — OMNIC SPA / SPG (Thermo Nicolet)
// ============================================================
// The files OMNIC writes for FT-IR, FT-NIR and Raman spectra. Not a
// published standard: the layout is the one the open readers agree on
// (SpectroChemPy, spa-on-python, nirs4all-formats), checked here against
// the CSV that OMNIC itself exports for 148 spectra (Toffolo, 2024; see
// examples/SOURCES.md).
//
//   0     "Spectral Data File" (sniffed by it, not by the extension)
//   30    the title, up to a NUL
//   294   how many entries the key table has (uint16)
//   304   the key table: 16 bytes each — key (byte), offset (uint32 at
//         +2) and length (uint32 at +6) of its block
//   key 2 the spectrum's header: points (uint32 at +4), X unit (byte at
//         +8), Y quantity (byte at +12), first and last X (float32 at +16
//         and +20); X is even between them
//   key 3 the intensities (float32, as many as points)
// A .spg (a group) has one key 2 and one key 3 per spectrum, in order.
//
// Output (parseSpa): { series, diagnostics }, as JCAMP-DX and SPC
// (formats/jcamp.js, formats/spc.js).
// ============================================================

const MAGIC = 'Spectral Data File';

// X unit (key 2, +8): label and, when the app knows it, its unit.
const X_UNITS = { 1: ['Wavenumbers (cm-1)', 'cm-1'], 2: ['Data points'], 3: ['Wavelength (nm)', 'nm'], 4: ['Wavelength (um)'], 32: ['Raman shift (cm-1)', 'cm-1'] };
// Y quantity (key 2, +12).
const Y_UNITS = {
  11: ['Reflectance (%)', 'reflectance_pct'], 12: ['Log(1/R)'], 15: ['Single beam'], 16: ['Transmittance (%)', 'transmittance_pct'],
  17: ['Absorbance', 'absorbance'], 20: ['Kubelka-Munk', 'kubelka_munk'], 21: ['Counts', 'intensity'], 22: ['Volts (interferogram)'],
  26: ['Photoacoustic'], 31: ['Raman intensity', 'intensity'],
};

/** True when the bytes are an OMNIC SPA or SPG file. */
export function isSpa(bytes) {
  if (!bytes || bytes.length < 320) return false;
  for (let i = 0; i < MAGIC.length; i++) if (bytes[i] !== MAGIC.charCodeAt(i)) return false;
  return true;
}

/** Text up to its first NUL; UTF-8 if valid, else Windows-1252. */
function text(bytes, start, length) {
  let end = start;
  while (end < start + length && end < bytes.length && bytes[end] !== 0) end++;
  const b = bytes.subarray(start, end);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).trim(); }
  catch { return new TextDecoder('windows-1252').decode(b).trim(); }
}

/** A name without the separators a header line is split on. */
const clean = (t) => String(t || '').replace(/\s*[,;\t]+\s*/g, ' · ').replace(/\s+/g, ' ').trim();

/** Reads an SPA/SPG file: { series, diagnostics }; SPA_UNREADABLE when nothing could be read. */
export function parseSpa(bytes) {
  const diagnostics = [];
  try {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const nkeys = dv.getUint16(294, true);
    const keys = [];
    for (let i = 0; i < nkeys && 304 + 16 * i + 10 <= bytes.length; i++) {
      const p = 304 + 16 * i;
      keys.push({ key: bytes[p], offset: dv.getUint32(p + 2, true), length: dv.getUint32(p + 6, true) });
    }
    const headers = keys.filter((k) => k.key === 2);
    const blocks = keys.filter((k) => k.key === 3);
    const title = text(bytes, 30, 256);
    const series = [];
    headers.forEach((h, i) => {
      const d = blocks[i];
      if (!d || h.offset + 24 > bytes.length) return;
      const npts = dv.getUint32(h.offset + 4, true);
      const xKey = bytes[h.offset + 8], yKey = bytes[h.offset + 12];
      const first = dv.getFloat32(h.offset + 16, true), last = dv.getFloat32(h.offset + 20, true);
      const n = Math.min(npts, Math.floor(d.length / 4), Math.floor((bytes.length - d.offset) / 4));
      if (n < npts) diagnostics.push({ severity: 'warning', code: 'SPA_TRUNCATED', params: { read: n, declared: npts } });
      if (n < 1 || !Number.isFinite(first) || !Number.isFinite(last)) return;
      const x = new Array(n), y = new Array(n);
      const step = npts > 1 ? (last - first) / (npts - 1) : 0;
      for (let k = 0; k < n; k++) {
        x[k] = first + k * step;
        y[k] = dv.getFloat32(d.offset + 4 * k, true);
      }
      const xu = X_UNITS[xKey] || [`X (code ${xKey})`];
      const yu = Y_UNITS[yKey] || [`Y (code ${yKey})`];
      const name = headers.length === 1 ? clean(title) || yu[0] : `${clean(title) || 'Spectrum'} #${i + 1}`;
      series.push({
        name, x, y, xLabel: xu[0], yLabel: name, kind: 'continuous',
        xUnit: xu[1] || null, yQuantity: yu[1] || null,
        meta: { title, xType: xu[0], yType: yu[0], xKey, yKey },
      });
    });
    if (!series.length) return { series, diagnostics: [...diagnostics, { severity: 'error', code: 'SPA_UNREADABLE', params: {} }] };
    return { series, diagnostics };
  } catch (err) {
    return { series: [], diagnostics: [...diagnostics, { severity: 'error', code: 'SPA_UNREADABLE', params: { message: err.message } }] };
  }
}
