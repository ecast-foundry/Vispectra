// ============================================================
// FORMATS — Shimadzu UV-Vis (.spc of UVProbe, .spc of the instrument, .kin)
// ============================================================
// Not published. The layouts are the ones described by the open reader
// spc-parser (cheminfo, MIT) from 1811 real files, checked here against
// the text UVProbe exports for the same measurement (examples/SOURCES.md).
// None of them is Galactic SPC, though they share its extension.
//
// UVProbe .spc — a Compound File (formats/cfb.js):
//   DataStorage<K>/DataSetGroup/DataSet<J>/   one per spectrum
//     DataSpectrumStorage/Data/Data Header.1  uint32 points, uint32 mode
//                                             (2 absorbance, 1 %T, 4 %R)
//     DataSpectrumStorage/Data/X Data.1       float64, nm
//     DataSpectrumStorage/Data/Y Data.1       float64
//     DataSetHeaderInfo                       .NET string: the data set's
//                                             name ("RawData"), then the
//                                             date, the operator…
//     DataHistoryStorage/DataSetHistory       its first line names the
//                                             sample ("…: 200 uM HCHO - RawData")
//   K and J are sorted as numbers (DataSet10 after DataSet9).
// UVProbe Kinetics .kin — the same container:
//   DataStg1/DataSetGroup/DataSet1/DataArrayStm  int32 arrays (2), int32
//                                             n, n float64 times, n float64
//                                             absorbances
// Instrument .spc ("flat", UV-1600/1700/1800 saved on the instrument):
//   120-byte header, uint16 2 at 2, float32 at 0x0A and 0x0E (the range,
//   nm), uint16 points at 0x76; float32 ordinates from 0x78. The file is
//   exactly 0x78 + 4 × points bytes.
//
// Output: { series, diagnostics }, as the other formats.
// ============================================================

const MODES = { 1: ['Transmittance (%)', 'transmittance_pct'], 2: ['Absorbance', 'absorbance'], 4: ['Reflectance (%)', 'reflectance_pct'] };

/** A name without the separators a header line is split on. */
const clean = (t) => String(t || '').replace(/\s*[,;\t]+\s*/g, ' · ').replace(/\s+/g, ' ').trim();

function decode(b) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
  catch { return new TextDecoder('windows-1252').decode(b); }
}

/** A .NET string (length as a 7-bit varint, then the bytes) at `at`: [text, next offset]. */
function dotNetString(bytes, at) {
  let len = 0, factor = 1, p = at;
  for (let i = 0; i < 5 && p < bytes.length; i++) {
    const b = bytes[p++];
    len += (b & 0x7f) * factor;
    factor *= 128;
    if (!(b & 0x80)) break;
  }
  const end = Math.min(p + len, bytes.length);
  return [decode(bytes.subarray(p, end)), end];
}

const doubles = (bytes, n) => {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: n }, (_, i) => dv.getFloat64(8 * i, true));
};

/** The sample named on the history's first line ("Spectrum: 200 uM HCHO - RawData."). */
function historyTitle(bytes) {
  if (!bytes || bytes.length < 24) return '';
  try {
    let [, p] = dotNetString(bytes, 20);
    const [text] = dotNetString(bytes, p);
    const m = /^[^:：]*[:：]\s*(.*?)(?:\s+-\s+RawData[-\d]*(?:\s+-\s.*)?)?\.?\s*$/su.exec(text.split(/\r?\n/)[0]);
    return m ? m[1].trim() : '';
  } catch { return ''; }
}

/** A method page (PageTexts<n>): its title and its "Key:" → value pairs. */
function pageText(bytes) {
  const out = {};
  if (!bytes || bytes.length < 12) return out;
  try {
    let [, p] = dotNetString(bytes, 8);
    const count = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(p, true);
    p += 4;
    for (let i = 0; i < count && p < bytes.length; i++) {
      const [key, a] = dotNetString(bytes, p);
      const [value, b] = dotNetString(bytes, a);
      out[key.replace(/[:：]\s*$/, '').trim()] = value.trim();
      p = b;
    }
  } catch { /* a cut page gives what it had */ }
  return out;
}

const TIME_UNITS = { second: ['s', 'Time (s)'], minute: ['min', 'Time (min)'], hour: ['h', 'Time (h)'], millisecond: ['ms', 'Time (ms)'] };

/** True when a Compound File's streams are a Shimadzu UVProbe document (.spc or .kin). */
export function isUvprobe(streams) {
  for (const path of streams.keys()) if (/^(DataStorage|DataStg)\d+\/DataSetGroup\/DataSet\d+\//.test(path)) return true;
  return false;
}

/** Reads the spectra (or kinetics) of a UVProbe document, given its streams (formats/cfb.js). */
export function parseUvprobe(streams) {
  const diagnostics = [];
  const sets = new Map();
  for (const path of streams.keys()) {
    const m = /^(DataStorage|DataStg)(\d+)\/DataSetGroup\/DataSet(\d+)\//.exec(path);
    if (m && !sets.has(m[0])) sets.set(m[0], { prefix: m[0], storage: +m[2], set: +m[3], kinetics: m[1] === 'DataStg' });
  }
  const ordered = [...sets.values()].sort((a, b) => a.storage - b.storage || a.set - b.set);
  const series = [];
  for (const s of ordered) {
    const get = (name) => streams.get(s.prefix + name);
    if (s.kinetics) {
      // Time, then one array per wavelength; the units are on the method's pages.
      const arr = get('DataArrayStm');
      if (!arr || arr.length < 8) continue;
      const dv = new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
      const arrays = dv.getInt32(0, true);
      const n = Math.min(dv.getInt32(4, true), Math.floor((arr.length - 8) / 8 / Math.max(arrays, 2)));
      if (!(n > 0) || arrays < 2) continue;
      const pages = Object.assign({}, ...[...streams.keys()].filter((k) => k.startsWith(s.prefix + 'MethodOcxStg/PageTexts')).map((k) => pageText(streams.get(k))));
      const unit = TIME_UNITS[String(pages['Time Unit'] || '').toLowerCase()] || ['', 'Time'];
      const all = doubles(arr.subarray(8), arrays * n);
      for (let a = 1; a < arrays; a++) {
        // The page keeps the Windows locale ("550,0nm"): a comma would split the column's name.
        const wl = pages[`Wavelength ${a}`] ? ` at ${pages[`Wavelength ${a}`].replace(/(\d),(\d)/g, '$1.$2').replace(/\s*nm$/, ' nm')}` : '';
        const name = clean(`Absorbance${wl}`);
        series.push({ name, x: all.slice(0, n), y: all.slice(a * n, (a + 1) * n), xLabel: unit[1], yLabel: name, kind: 'continuous', xUnit: null, yQuantity: 'absorbance', meta: { xType: unit[1], yType: 'Absorbance', timeUnit: unit[0] } });
      }
      continue;
    }
    const xs = get('DataSpectrumStorage/Data/X Data.1'), ys = get('DataSpectrumStorage/Data/Y Data.1');
    if (!xs || !ys) continue;
    const head = get('DataSpectrumStorage/Data/Data Header.1');
    const hdv = head && head.length >= 8 ? new DataView(head.buffer, head.byteOffset, head.byteLength) : null;
    const declared = hdv ? hdv.getUint32(0, true) : Infinity;
    const n = Math.min(declared, Math.floor(xs.length / 8), Math.floor(ys.length / 8));
    if (!(n > 0)) continue;
    if (Number.isFinite(declared) && n < declared) diagnostics.push({ severity: 'warning', code: 'SHIMADZU_TRUNCATED', params: { read: n, declared } });
    const mode = MODES[hdv ? hdv.getUint32(4, true) : 2] || MODES[2];
    const info = get('DataSetHeaderInfo');
    const setName = info ? dotNetString(info, 0)[0].trim() : '';
    const title = historyTitle(get('DataHistoryStorage/DataSetHistory'));
    series.push({
      setName, title, x: doubles(xs, n), y: doubles(ys, n), xLabel: 'Wavelength (nm)', kind: 'continuous',
      xUnit: 'nm', yQuantity: mode[1], meta: { xType: 'Wavelength (nm)', yType: mode[0], title, dataSet: setName },
    });
  }
  if (!series.length) return { series, diagnostics: [...diagnostics, { severity: 'error', code: 'SHIMADZU_UNREADABLE', params: {} }] };
  // Named by the sample; by the data set too when there are several.
  for (const s of series) {
    if (s.name) continue;
    const base = clean(s.title) || clean(s.setName) || s.meta.yType;
    s.name = series.length > 1 && s.title && s.setName ? `${clean(s.title)} · ${clean(s.setName)}` : base;
    s.yLabel = s.name;
    delete s.setName; delete s.title;
  }
  const seen = new Map();
  for (const s of series) {
    const k = seen.get(s.name) || 0;
    seen.set(s.name, k + 1);
    if (k) { s.name = `${s.name} #${k + 1}`; s.yLabel = s.name; }
  }
  return { series, diagnostics };
}

/** True when the bytes are a Shimadzu instrument's own .spc ("flat"): checked by its exact size and range. */
export function isShimadzuFlat(bytes) {
  if (!bytes || bytes.length < 0x78 + 8) return false;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = dv.getUint16(0x76, true);
  const high = dv.getFloat32(0x0a, true), low = dv.getFloat32(0x0e, true);
  return dv.getUint16(2, true) === 2 && n >= 2 && bytes.length === 0x78 + 4 * n && low > 0 && low < high && high < 10000;
}

/**
 * Reads a Shimadzu instrument's .spc: one spectrum, X even from the range's start to its end.
 * Modes 1 and 3 hold absorbance (3 floors it at −4); others are left unnamed.
 */
export function parseShimadzuFlat(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = dv.getUint16(0x76, true);
  const mode = dv.getUint16(4, true);
  const absorbance = mode === 1 || mode === 3;
  const label = absorbance ? 'Absorbance' : `Y (mode ${mode})`;
  const first = dv.getFloat32(0x0a, true), last = dv.getFloat32(0x0e, true);
  const step = (last - first) / (n - 1);
  const x = Array.from({ length: n }, (_, i) => first + i * step);
  const y = Array.from({ length: n }, (_, i) => dv.getFloat32(0x78 + 4 * i, true));
  return {
    series: [{ name: label, x, y, xLabel: 'Wavelength (nm)', yLabel: label, kind: 'continuous', xUnit: 'nm', yQuantity: absorbance ? 'absorbance' : null, meta: { xType: 'Wavelength (nm)', yType: label } }],
    diagnostics: [],
  };
}
