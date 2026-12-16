// ============================================================
// FORMATS — Bruker OPUS (.0, .1, .001…)
// ============================================================
// The files OPUS writes for Bruker's FT-IR, FT-NIR and FT-Raman
// spectrometers (ALPHA, TENSOR, INVENIO, VERTEX, MPA, Tango…). Not a
// published standard: the layout is the one the open readers agree on
// (brukeropus, opusreader2, SpectroChemPy), checked here on files from
// six instruments (examples/SOURCES.md).
//
//   0    0A 0A FE FE (sniffed by it: the extension is a counter)
//   12   where the directory starts (int32); 20: how many blocks
//   dir  12 bytes per block: its type (int32, bit fields below), its
//        size in 32-bit words and where it starts (int32 each)
// The type's fields, from the lowest bits: complex part (2 bits),
// channel (2: 1 sample, 2 reference, 3 ratioed), parameter kind (6: 1
// is the "data status" of a spectrum), data kind (7: 1 single channel,
// 2 interferogram, 4 absorbance, 5 transmittance…), derivative (2),
// extended (3: 2 series, 4 compact, 5 report).
//
// A spectrum is a data block (float32 values) and its data status: the
// parameter block of the same type, with NPT points, X from FXV to LXV
// (even), the unit of X (DXU) and a scale (CSF). Parameters are a list
// of 3-letter keys, each with its kind (0 int32, 1 float64, else text)
// and its size in 16-bit words, until END.
//
// What is read: the spectra OPUS computed (absorbance, transmittance,
// reflectance, Kubelka-Munk, Raman…, channel 3), one per kind, the one
// stored last when there are several (a processed copy). Without them,
// the single channels of sample and reference. Interferograms and phase
// are not spectra and are left out; so are series (3D), which need a
// file to be checked against.
//
// Output (parseOpus): { series, diagnostics }, as SPC and SPA.
// ============================================================

/** True when the bytes are a Bruker OPUS file. */
export function isOpus(bytes) {
  return !!bytes && bytes.length >= 24 && bytes[0] === 0x0a && bytes[1] === 0x0a && bytes[2] === 0xfe && bytes[3] === 0xfe;
}

// Data kinds (the type's 4th field) that are spectra: label and quantity.
const KINDS = {
  1: ['Single channel', 'intensity'],
  4: ['Absorbance', 'absorbance'],
  5: ['Transmittance', 'transmittance'],
  6: ['Kubelka-Munk', 'kubelka_munk'],
  10: ['Raman', 'intensity'],
  11: ['Emission', 'intensity'],
  12: ['Reflectance', 'reflectance'],
  15: ['Log reflectance'],
  16: ['ATR'],
  17: ['Photoacoustic'],
  18: ['Arithmetic (transmittance-like)'],
  19: ['Arithmetic (absorbance-like)'],
};
const RESULT_KINDS = [4, 5, 6, 10, 11, 12, 15, 16, 17, 18, 19];

// Units of X (DXU): label and, when the app knows it, its unit.
const X_UNITS = {
  WN: ['Wavenumbers (cm-1)', 'cm-1'], MI: ['Wavelength (µm)'], LGW: ['Log wavenumber'],
  PNT: ['Points'], MIN: ['Time (min)'], SEC: ['Time (s)'], NM: ['Wavelength (nm)', 'nm'],
};

const DERIVATIVE = ['', ' · 1st derivative', ' · 2nd derivative', ' · nth derivative'];

const typeOf = (t) => ({ part: t & 3, channel: (t >> 2) & 3, param: (t >> 4) & 63, kind: (t >> 10) & 127, deriv: (t >> 17) & 3, ext: (t >> 19) & 7 });

/** A name without the separators a header line is split on. */
const clean = (t) => String(t || '').replace(/\s*[,;\t]+\s*/g, ' · ').replace(/\s+/g, ' ').replace(/^ · | · $/g, '').trim();

function readParams(bytes, dv, start, size) {
  const out = {};
  let p = start;
  const end = Math.min(start + size, bytes.length);
  while (p + 8 <= end) {
    const key = String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2]);
    if (key === 'END') break;
    const kind = dv.getInt16(p + 4, true);
    const len = dv.getInt16(p + 6, true) * 2;
    if (len < 0 || p + 8 + len > end) break;
    if (kind === 0) out[key] = dv.getInt32(p + 8, true);
    else if (kind === 1) out[key] = dv.getFloat64(p + 8, true);
    else {
      let e = p + 8;
      while (e < p + 8 + len && bytes[e] !== 0) e++;
      out[key] = new TextDecoder('windows-1252').decode(bytes.subarray(p + 8, e)).trim();
    }
    p += 8 + len;
  }
  return out;
}

/**
 * Reads an OPUS file: { series, diagnostics }; OPUS_UNREADABLE or OPUS_NO_SPECTRUM when nothing could be read.
 * opts.channels: also the single channels of sample and reference, after the computed spectra.
 */
export function parseOpus(bytes, opts = {}) {
  const diagnostics = [];
  try {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const dir = dv.getInt32(12, true), count = dv.getInt32(20, true);
    const blocks = [];
    for (let i = 0; i < count && dir + 12 * i + 12 <= bytes.length; i++) {
      const p = dir + 12 * i;
      const start = dv.getInt32(p + 8, true);
      if (start <= 0) break;
      blocks.push({ ...typeOf(dv.getInt32(p, true)), size: dv.getInt32(p + 4, true) * 4, start });
    }
    let truncated = false;
    for (const b of blocks) if (b.start + b.size > bytes.length) { truncated = true; b.size = Math.max(0, bytes.length - b.start); }
    if (truncated) diagnostics.push({ severity: 'warning', code: 'OPUS_TRUNCATED', params: {} });

    const sample = Object.assign({}, ...blocks.filter((b) => b.param === 10 || b.param === 11).map((b) => readParams(bytes, dv, b.start, b.size)));
    const instrument = Object.assign({}, ...blocks.filter((b) => b.param === 2 && b.channel === 0).map((b) => readParams(bytes, dv, b.start, b.size)));
    const same = (a, b) => a.part === b.part && a.channel === b.channel && a.kind === b.kind && a.deriv === b.deriv && a.ext === b.ext;
    const statuses = blocks.filter((b) => b.param === 1).map((b) => ({ ...b, p: readParams(bytes, dv, b.start, b.size) }));
    // Spectra: amplitude (or plain) data blocks, whole or compact.
    const data = blocks.filter((b) => b.param === 0 && KINDS[b.kind] && (b.part === 3 || b.part === 0) && (b.ext === 0 || b.ext === 4));

    // Each data block with its status; several of one type are told apart by their range (MNY, MXY).
    const values = (d, s) => {
      const npt = s.p.NPT, csf = Number.isFinite(s.p.CSF) && s.p.CSF !== 0 ? s.p.CSF : 1;
      const avail = Math.floor(d.size / 4);
      if (!(npt > 0) || avail < 1) return null;
      const from = d.ext === 4 ? Math.max(0, avail - npt) : 0;
      const n = Math.min(npt, avail - from);
      const y = new Array(n);
      for (let k = 0; k < n; k++) {
        const at = d.start + 4 * (from + k);
        y[k] = csf * (s.p.DPF === 2 ? dv.getInt32(at, true) : dv.getFloat32(at, true));
      }
      return y;
    };
    const used = new Set();
    const pairs = [];
    for (const d of data) {
      let cands = statuses.filter((s) => same(s, d) && !used.has(s.start));
      if (cands.length > 1) {
        const exact = cands.filter((s) => { const y = values(d, s); return y && Math.min(...y) === s.p.MNY && Math.max(...y) === s.p.MXY; });
        if (exact.length) cands = exact;
      }
      const s = cands[0];
      if (!s) continue;
      used.add(s.start);
      const y = values(d, s);
      if (y) pairs.push({ d, s, y });
    }

    const results = pairs.filter(({ d }) => d.channel === 3 && RESULT_KINDS.includes(d.kind));
    let chosen;
    if (results.length) {
      // One per kind: the one stored last (OPUS appends a processed copy).
      const byKind = new Map();
      for (const r of results) {
        const k = `${r.d.kind}/${r.d.deriv}`;
        if (!byKind.has(k) || r.d.start > byKind.get(k).d.start) byKind.set(k, r);
      }
      chosen = [...byKind.values()];
      if (opts.channels) chosen.push(...pairs.filter(({ d }) => d.kind === 1 && (d.channel === 1 || d.channel === 2)).sort((a, b) => a.d.channel - b.d.channel));
    } else {
      chosen = pairs.filter(({ d }) => d.kind === 1 && (d.channel === 1 || d.channel === 2)).sort((a, b) => a.d.channel - b.d.channel);
    }
    if (!chosen.length) {
      return { series: [], diagnostics: [...diagnostics, { severity: 'error', code: pairs.length || blocks.length ? 'OPUS_NO_SPECTRUM' : 'OPUS_UNREADABLE', params: {} }] };
    }

    const title = clean(sample.SNM);
    const series = chosen.map(({ d, s, y }) => {
      const npt = s.p.NPT, n = y.length;
      if (n < npt) diagnostics.push({ severity: 'warning', code: 'OPUS_TRUNCATED', params: { read: n, declared: npt } });
      const step = npt > 1 ? (s.p.LXV - s.p.FXV) / (npt - 1) : 0;
      const x = Array.from({ length: n }, (_, k) => s.p.FXV + k * step);
      const kind = KINDS[d.kind];
      const channel = d.kind === 1 ? (d.channel === 1 ? ' (sample)' : ' (reference)') : '';
      const label = kind[0] + channel + DERIVATIVE[d.deriv];
      const xu = X_UNITS[s.p.DXU] || [s.p.DXU ? `X (${s.p.DXU})` : 'X'];
      // Transmittance and reflectance are stored as fractions; a percent scale is told by its range.
      let q = d.deriv ? 'derivative' : kind[1] || null;
      if ((q === 'transmittance' || q === 'reflectance') && Math.max(...y.filter(Number.isFinite)) > 1.5) q += '_pct';
      const name = chosen.length === 1 ? title || label : title ? `${title} · ${label}` : label;
      return {
        name, x, y, xLabel: xu[0], yLabel: name, kind: 'continuous',
        xUnit: xu[1] || null, yQuantity: q,
        meta: {
          title: sample.SNM || '', xType: xu[0], yType: label, instrument: instrument.INS || '',
          date: [s.p.DAT, s.p.TIM].filter(Boolean).join(' '), operator: sample.CNM || '', experiment: sample.EXP || '',
          declared: { min: s.p.MNY, max: s.p.MXY },
        },
      };
    });
    return { series, diagnostics };
  } catch (err) {
    return { series: [], diagnostics: [...diagnostics, { severity: 'error', code: 'OPUS_UNREADABLE', params: { message: err.message } }] };
  }
}
