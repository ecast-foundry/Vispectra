// ============================================================
// VISPECTRA — EXAMPLE GALLERY GENERATOR
// ============================================================
// Writes examples/<technique>/synthetic/: dense, realistic spectra built from
// physical models (band positions from the literature, line shapes,
// noise, instrument artifacts), plus abstract files that only make
// sense if the compiler reads structure instead of a known format.
// Deterministic: the same seed gives the same bytes.
//
//   node examples/tools/generate_gallery.js          all but the heavy one
//   node examples/tools/generate_gallery.js --heavy  also the 240-spectrum line scan (~4 MB)
//
// Synthetic, not measured: the band positions are real, the samples
// are not. See examples/README.md for what each file exercises and
// which recipe in examples/recipes/ goes with it.
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeJcamp } from '../../src/formats/jcamp.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Each file goes to the synthetic/ folder of its technique.
const examples = path.dirname(here);
const FOLDER = {
  raman_: 'raman', ftir_: 'ftir', uvvis_: 'uv-vis', pl_: 'fluorescence', xrd_: 'xrd',
  abstract_impedance: 'electrochemistry', abstract_: 'edge-cases', heavy_raman: 'raman',
};
const folderOf = (name) => FOLDER[Object.keys(FOLDER).find((k) => name.startsWith(k))];
const heavy = process.argv.includes('--heavy');

// ── Deterministic randomness ──
function rng(seed) {
  let a = seed >>> 0;
  const uniform = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    const u = Math.max(uniform(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * uniform());
  };
  return { uniform, normal };
}

const range = (from, to, step) => {
  const n = Math.round((to - from) / step);
  return Array.from({ length: n + 1 }, (_, i) => from + i * step);
};
const lorentz = (x, c, fwhm) => 1 / (1 + ((x - c) / (fwhm / 2)) ** 2);
const gauss = (x, c, fwhm) => Math.exp(-4 * Math.LN2 * ((x - c) / fwhm) ** 2);
const pseudoVoigt = (x, c, fwhm, eta = 0.5) => eta * lorentz(x, c, fwhm) + (1 - eta) * gauss(x, c, fwhm);

function write(name, text) {
  const dir = path.join(examples, folderOf(name), 'synthetic');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  fs.writeFileSync(file, text);
  const kb = (Buffer.byteLength(text) / 1024).toFixed(0);
  console.log(`  ${name.padEnd(44)} ${kb.padStart(6)} KB`);
}

const table = (header, x, cols, { sep = ',', fx = (v) => v.toFixed(2), fy = (v) => v.toFixed(4), comma = false } = {}) => {
  const lines = header ? [header.join(sep)] : [];
  for (let i = 0; i < x.length; i++) {
    const row = [fx(x[i]), ...cols.map((c) => (c[i] === null ? '' : fy(c[i])))];
    lines.push(comma ? row.map((s) => s.replace('.', ',')).join(sep) : row.join(sep));
  }
  return lines.join('\n') + '\n';
};

console.log(`Writing examples/<technique>/synthetic/`);

// ============================================================
// 1. Raman — five minerals on a fluorescence background, with
//    cosmic-ray spikes. 6201 points per spectrum: drawn on canvas.
// ============================================================
{
  const r = rng(11);
  const x = range(100, 3200, 0.5);
  const minerals = {
    // [position cm-1, relative height, FWHM cm-1]
    calcite:    [[156, 0.25, 8], [282, 0.35, 9], [712, 0.18, 6], [1086, 1.0, 4], [1436, 0.06, 12], [1749, 0.05, 6]],
    anatase:    [[144, 1.0, 9], [197, 0.08, 7], [399, 0.22, 20], [513, 0.2, 18], [639, 0.3, 22]],
    quartz:     [[128, 0.3, 6], [206, 0.35, 12], [264, 0.1, 8], [355, 0.1, 8], [464, 1.0, 6], [808, 0.05, 10], [1081, 0.04, 12], [1160, 0.03, 12]],
    forsterite: [[545, 0.1, 10], [608, 0.1, 10], [824, 0.9, 8], [856, 1.0, 8], [965, 0.25, 10]],
    gypsum:     [[414, 0.2, 10], [494, 0.15, 10], [1008, 1.0, 5], [1135, 0.1, 9], [3404, 0.35, 40], [3494, 0.3, 30]],
  };
  const names = Object.keys(minerals);
  const cols = names.map((name, k) => {
    const height = 2500 + 1500 * r.uniform();
    const fluo = 4000 + 12000 * r.uniform() * (k === 1 ? 2.5 : 1);
    const spikes = Array.from({ length: 3 + Math.floor(4 * r.uniform()) }, () => ({ i: Math.floor(r.uniform() * x.length), h: 3000 + 12000 * r.uniform() }));
    const y = x.map((v) => {
      let s = 0;
      for (const [c, h, w] of minerals[name]) s += h * lorentz(v, c, w);
      const bg = fluo * (0.55 * gauss(v, 2300, 2600) + 0.25) + 0.6 * v;
      const mean = 300 + bg + height * s;
      return mean + Math.sqrt(mean) * r.normal();
    });
    for (const { i, h } of spikes) { y[i] += h; if (i + 1 < y.length) y[i + 1] += h * 0.4; }
    return y;
  });
  write('raman_minerals_fluorescence.csv', table(['Raman shift (cm-1)', ...names], x, cols, { fx: (v) => v.toFixed(1), fy: (v) => v.toFixed(1) }));
}

// ============================================================
// 2. FTIR — polymer films in transmittance (%), 4000 → 400 cm-1,
//    European format (; and decimal comma), JCAMP-like preamble,
//    CO2 doublet and water-vapor lines from the air path.
// ============================================================
{
  const r = rng(22);
  const step = 0.48214;
  const x = range(0, 3600 / step, 1).map((i) => 4000 - i * step).filter((v) => v >= 400);
  const bands = {
    'PE film': [[2916, 1.2, 18], [2848, 1.0, 14], [1472, 0.35, 6], [1462, 0.3, 6], [730, 0.3, 5], [719, 0.35, 6]],
    'PET film': [[2965, 0.15, 25], [2908, 0.12, 25], [1715, 1.3, 16], [1408, 0.2, 7], [1340, 0.15, 8], [1240, 1.1, 22], [1095, 0.9, 18], [1018, 0.5, 9], [870, 0.15, 7], [723, 0.8, 7]],
    'PE aged 500 h': [[2916, 1.15, 18], [2848, 0.95, 14], [1472, 0.33, 6], [1462, 0.28, 6], [730, 0.28, 5], [719, 0.33, 6], [1715, 0.35, 28], [1170, 0.1, 40], [3400, 0.08, 220]],
  };
  // Air path: the same lines in every sample (they are the room's).
  const vapor = Array.from({ length: 140 }, () => {
    const inMid = r.uniform() < 0.6;
    return [inMid ? 1350 + 600 * r.uniform() : 3550 + 350 * r.uniform(), 0.004 + 0.03 * r.uniform() ** 2, 0.8 + r.uniform()];
  });
  const cols = Object.values(bands).map((list, k) => {
    const slope = 0.03 + 0.02 * k;
    return x.map((v) => {
      let a = slope * (v / 4000) ** 2;
      for (const [c, h, w] of list) a += h * pseudoVoigt(v, c, w, 0.6);
      a += 0.05 * (gauss(v, 2361, 12) + 0.8 * gauss(v, 2338, 12));
      for (const [c, h, w] of vapor) a += h * lorentz(v, c, w);
      return Math.min(100, 100 * 10 ** -a + 0.05 * r.normal());
    });
  });
  const pre = [
    '##TITLE=Polymer films, transmission',
    '##ORIGIN=Vispectra gallery (synthetic)',
    '##RESOLUTION=4 cm-1',
    '##SCANS=32',
    '##XUNITS=1/CM',
    '##YUNITS=%T',
  ].join('\n');
  write('ftir_polymer_films_eu.csv', pre + '\n' + table(['Wavenumber (cm-1)', ...Object.keys(bands)], x, cols, { sep: ';', comma: true, fx: (v) => v.toFixed(3), fy: (v) => v.toFixed(4) }));
  // The aged film again, as JCAMP-DX compressed (DIFDUP, with the Y check).
  write('ftir_PE_aged_difdup.jdx', encodeJcamp({
    title: 'PE aged 500 h', x, y: cols[2], xUnits: '1/CM', yUnits: 'TRANSMITTANCE', yFactor: 1e-4,
    records: { ORIGIN: 'Vispectra gallery (synthetic)', OWNER: 'public domain', RESOLUTION: '4', 'SAMPLING PROCEDURE': 'TRANSMISSION' },
  }));
}

// ============================================================
// 3. UV-Vis kinetics — methylene blue photobleaching, 61 spectra
//    every 30 s: first-order decay, a product band that grows
//    (isosbestic points), particle scattering, lamp switch at 350 nm.
// ============================================================
{
  const r = rng(33);
  const x = range(200, 800, 0.5);
  const times = range(0, 1800, 30);
  const k = 1.6e-3;
  const mb = (v) => 1.45 * gauss(v, 664, 42) + 0.62 * gauss(v, 612, 60) + 1.05 * gauss(v, 292, 28) + 0.55 * gauss(v, 246, 24);
  const product = (v) => 0.35 * gauss(v, 520, 90) + 0.4 * gauss(v, 270, 40);
  const cols = times.map((t) => {
    const c = Math.exp(-k * t);
    const p = 1 - c;
    const scatter = (0.04 + 0.01 * t / 1800) * (400 / 1) ** 0;
    return x.map((v) => {
      const lamp = v < 350 ? 0.004 : 0;
      const noise = (v < 230 ? 0.006 : 0.0015) * r.normal();
      return c * mb(v) + p * product(v) + scatter * (400 / v) ** 4 + lamp + noise;
    });
  });
  write('uvvis_kinetics_MB_photobleaching.csv', table(['Wavelength (nm)', ...times.map((t) => `t_${t}s`)], x, cols, { fx: (v) => v.toFixed(1), fy: (v) => v.toFixed(5) }));
  // Three of the spectra as one compound JCAMP-DX file: a LINK block
  // holding one block per time.
  const picks = [0, 600, 1800];
  const children = picks.map((t) => encodeJcamp({
    title: `MB t_${t}s`, x, y: cols[times.indexOf(t)], xUnits: 'NANOMETERS', yUnits: 'ABSORBANCE',
    dataType: 'UV/VIS SPECTRUM', yFactor: 1e-5, records: { ORIGIN: 'Vispectra gallery (synthetic)', OWNER: 'public domain' },
  }));
  write('uvvis_MB_three_times_link.jdx', [
    '##TITLE=Methylene blue photobleaching, three times', '##JCAMP-DX=5.01', '##DATA TYPE=LINK',
    '##ORIGIN=Vispectra gallery (synthetic)', '##OWNER=public domain', `##BLOCKS=${picks.length}`,
    ...children.map((c) => c.trimEnd()), '##END=',
  ].join('\n') + '\n');
}

// ============================================================
// 4. Photoluminescence vs temperature — 1340-pixel CCD with a
//    quadratic dispersion (uneven nm grid), Varshni red shift,
//    phonon broadening, thermal quenching, a defect band, a hot pixel.
// ============================================================
{
  const r = rng(44);
  const px = Array.from({ length: 1340 }, (_, p) => p);
  const nm = px.map((p) => 520 + 0.1795 * p + 1.2e-5 * p * p);
  const temps = range(10, 410, 10);
  const kB = 8.617e-5;
  const cols = temps.map((T) => {
    const Eg = 2.10 - (5e-4 * T * T) / (T + 300);
    const fwhm = 0.03 + 0.08 / (Math.exp(0.03 / (kB * T)) - 1);
    const I = 60000 / (1 + 60 * Math.exp(-0.06 / (kB * T)));
    const Id = 9000 / (1 + 400 * Math.exp(-0.02 / (kB * T)));
    return nm.map((w, p) => {
      const E = 1239.84 / w;
      const mean = 620 + I * gauss(E, Eg, fwhm) + Id * gauss(E, 1.75, 0.12);
      const v = mean + Math.sqrt(mean) * 1.4 * r.normal();
      return p === 873 ? 15000 : v;
    });
  });
  const pre = ['# CCD 1340 x 100 px, full vertical binning', '# Grating 300 l/mm, centre 650 nm, exposure 0.5 s', '# Excitation 405 nm, 2 mW'].join('\n');
  write('pl_temperature_ccd.txt', pre + '\n' + table(['Wavelength/nm', ...temps.map((T) => `T=${T}K`)], nm, cols, { sep: '\t', fx: (v) => v.toFixed(4), fy: (v) => v.toFixed(0) }));
}

// ============================================================
// 5. XRD — rock salt (NaCl) with a KCl impurity, Cu Kα1/Kα2
//    doublet, Caglioti widths, an amorphous hump from the holder.
//    Bare .xy: two columns separated by spaces, no header.
// ============================================================
{
  const r = rng(55);
  const x = range(5, 90, 0.01);
  const lines = (a, list, scale) => list.map(([h, k, l, I]) => {
    const d = a / Math.sqrt(h * h + k * k + l * l);
    return [d, I * scale];
  });
  const nacl = lines(5.6402, [[1, 1, 1, 13], [2, 0, 0, 100], [2, 2, 0, 55], [3, 1, 1, 2], [2, 2, 2, 15], [4, 0, 0, 6], [3, 3, 1, 1], [4, 2, 0, 11], [4, 2, 2, 7], [5, 1, 1, 1], [4, 4, 0, 2]], 1);
  const kcl = lines(6.2917, [[2, 0, 0, 100], [2, 2, 0, 59], [2, 2, 2, 20], [4, 0, 0, 8], [4, 2, 0, 20]], 0.04);
  const peaks = [];
  for (const [d, I] of [...nacl, ...kcl]) {
    for (const [lambda, f] of [[1.5406, 1], [1.5444, 0.5]]) {
      const s = lambda / (2 * d);
      if (s < 1) peaks.push([2 * Math.asin(s) * 180 / Math.PI, I * f]);
    }
  }
  const y = x.map((tt) => {
    const th = tt * Math.PI / 360;
    let s = 0;
    for (const [c, I] of peaks) {
      const t = Math.tan(c * Math.PI / 360);
      const fwhm = Math.sqrt(Math.max(0.004 * t * t - 0.002 * t + 0.003, 1e-4));
      s += I * pseudoVoigt(tt, c, fwhm, 0.4);
    }
    const lp = (1 + Math.cos(2 * th) ** 2) / (Math.sin(th) ** 2 * Math.cos(th));
    const mean = 150 + 2400 / tt + 900 * gauss(tt, 22, 9) + 220 * s * Math.min(lp / 40, 3);
    return Math.max(0, mean + Math.sqrt(mean) * r.normal());
  });
  write('xrd_nacl_kcl_cuka.xy', x.map((v, i) => `${v.toFixed(3).padStart(8)} ${y[i].toFixed(0).padStart(7)}`).join('\n') + '\n');
}

// ============================================================
// 6. Abstract — impedance of a Randles circuit (CPE + Warburg),
//    log-spaced frequencies in scientific notation. Two views of
//    the same data: Bode (log x) and Nyquist (x = Z', not monotonic).
// ============================================================
{
  const r = rng(66);
  const f = Array.from({ length: 401 }, (_, i) => 10 ** (-2 + i / 50));
  const Rs = 20, Rct = 850, Q = 2.2e-6, n = 0.9, sigma = 120;
  const rows = f.map((v) => {
    const w = 2 * Math.PI * v;
    // CPE admittance Q(jw)^n
    const yRe = Q * w ** n * Math.cos(n * Math.PI / 2);
    const yIm = Q * w ** n * Math.sin(n * Math.PI / 2);
    // Faradaic branch: Rct + Warburg σ(1 - j)/√w
    const fRe = Rct + sigma / Math.sqrt(w);
    const fIm = -sigma / Math.sqrt(w);
    const fMag2 = fRe * fRe + fIm * fIm;
    const tRe = yRe + fRe / fMag2;
    const tIm = yIm - fIm / fMag2;
    const tMag2 = tRe * tRe + tIm * tIm;
    const zRe = Rs + tRe / tMag2;
    const zIm = -tIm / tMag2;
    const noise = 1 + 0.003 * r.normal();
    const re = zRe * noise, im = zIm * noise;
    return [v, Math.hypot(re, im), -Math.atan2(im, re) * 180 / Math.PI, re, -im];
  });
  const e = (v) => v.toExponential(6).toUpperCase();
  write('abstract_impedance_randles.csv', ['Freq/Hz,|Z|/Ohm,-Phase/deg,Z\'/Ohm,-Z\'\'/Ohm', ...rows.map((row) => row.map(e).join(','))].join('\n') + '\n');
}

// ============================================================
// 7. Abstract — the messy instrument export: BOM, CRLF, metadata
//    with colons and dates, a units row, tabs and decimal commas, a
//    row-number column, a constant "Gain" and a "Valid" flag column,
//    holes written three ways, and a summary footer.
// ============================================================
{
  const r = rng(77);
  const x = range(350, 1050, 0.25);
  const lines = [
    'Instrument:\tSpectroRad 3000 (synthetic)',
    'Operator:\tlab B-204',
    'Date:\t2024-03-26 14:02:11',
    'Integration time:\t100 ms',
    'Averages:\t16',
    '',
    'No.\tWavelength\tSample A\tSample B\tReference\tGain\tValid',
    '\t[nm]\t[counts]\t[counts]\t[counts]\t[-]\t[-]',
  ];
  x.forEach((v, i) => {
    const ref = 30000 * gauss(v, 640, 420) + 400;
    const a = ref * (1 - 0.55 * gauss(v, 520, 60) - 0.3 * gauss(v, 760, 25)) + 40 * r.normal();
    const b = ref * (1 - 0.35 * gauss(v, 560, 80) - 0.5 * gauss(v, 930, 40)) + 40 * r.normal();
    const hole = (k) => (i % 997 === 13 + k ? ['--', 'NaN', ''][k] : null);
    const cell = (val, k) => hole(k) ?? val.toFixed(2).replace('.', ',');
    lines.push([i + 1, v.toFixed(2).replace('.', ','), cell(a, 0), cell(b, 1), cell(ref, 2), '1', i === x.length - 1 ? '-1' : '0'].join('\t'));
  });
  lines.push('', 'Summary:', 'Peak (Reference):\t640,0 nm', 'Saturated pixels:\t0', 'End of file');
  write('abstract_messy_instrument_export.txt', '﻿' + lines.join('\r\n') + '\r\n');
}

// ============================================================
// 8. Abstract — pure mathematics, no physics: sinc, a chirp, a
//    square and a sawtooth wave (jumps), a damped oscillator, a
//    Gaussian mixture, and tan(x) with holes where it diverges.
//    5001 points: nothing in Vispectra knows these shapes.
// ============================================================
{
  const x = range(-10, 10, 0.004);
  const cols = [
    x.map((v) => (Math.abs(v) < 1e-9 ? 1 : Math.sin(Math.PI * v) / (Math.PI * v))),
    x.map((v) => Math.sin(0.6 * v * v)),
    x.map((v) => (Math.sin(1.3 * v) >= 0 ? 1 : -1) * 0.8),
    x.map((v) => ((v / 2.5 + 100) % 1) * 1.6 - 0.8),
    x.map((v) => Math.exp(-0.25 * Math.abs(v + 10)) * Math.cos(3 * (v + 10))),
    x.map((v) => 0.9 * gauss(v, -4, 1.2) + 0.5 * gauss(v, 1, 0.6) + 0.7 * gauss(v, 5.5, 2.4) - 0.3),
    x.map((v) => { const t = Math.tan(v); return Math.abs(t) > 6 ? null : t / 6; }),
  ];
  write('abstract_math_functions.tsv', table(['x', 'sin(πx)/(πx)', 'sin(0.6·x²)', 'square', 'sawtooth', 'damped cos', 'Gaussian mixture', 'tan(x)/6'], x, cols, { sep: '\t', fx: (v) => v.toFixed(3), fy: (v) => v.toFixed(6) }));
}

// ============================================================
// 9. Abstract — ambiguity on purpose: whole numbers separated by
//    commas ("181,9123"). Is that one decimal number or two columns?
//    The structure alone cannot tell: Vispectra asks, showing rows.
// ============================================================
{
  const r = rng(99);
  const lines = ['Channel,Counts'];
  for (let ch = 1; ch <= 512; ch++) {
    const a = Math.round(1000 + 8000 * gauss(ch, 180, 70) + 3000 * gauss(ch, 330, 42) + 40 * r.normal());
    lines.push(`${ch},${a}`);
  }
  write('abstract_ambiguous_commas.csv', lines.join('\n') + '\n');
}
// The same without a header, as a Raman export may come: "181,9123" is
// 181 cm⁻¹ with 9123 counts, or 181.9123 — nothing on the page tells.
{
  const r = rng(181);
  const lines = [];
  for (let x = 100; x <= 1800; x++) {
    const counts = Math.round(9000 - 2.2 * (x - 100) + 6500 * gauss(x, 520, 14) + 2600 * gauss(x, 1001, 9)
      + 1800 * gauss(x, 1350, 60) + 3200 * gauss(x, 1595, 45) + 60 * r.normal());
    lines.push(`${x},${counts}`);
  }
  write('abstract_ambiguous_commas_no_header.csv', lines.join('\n') + '\n');
}

// ============================================================
// 9b. UV-Vis calibration — methylene blue standards (0.25–5 mg/L) and
//     two samples in one file: the Beer–Lambert slope at 664 nm
//     (ε ≈ 74 000 L mol⁻¹ cm⁻¹, 319.85 g/mol: 0.232 A per mg/L in 1 cm),
//     a small blank offset and noise, for LOD/LOQ.
// ============================================================
{
  const r = rng(664);
  const x = range(400, 800, 1);
  const shape = (v) => (1.45 * gauss(v, 664, 42) + 0.62 * gauss(v, 612, 60)) / 1.45;
  const conc = [0.25, 0.5, 1, 2, 3, 4, 5];
  const samples = { sample_A: 1.5, sample_B: 3.6 };
  const all = [...conc, ...Object.values(samples)];
  const cols = all.map((c) => {
    const blank = 0.012 + 0.002 * r.normal();
    return x.map((v) => 0.232 * c * shape(v) + blank + 0.0015 * r.normal());
  });
  write('uvvis_calibration_MB_standards.csv', table(['Wavelength (nm)', ...conc.map((c) => `std_${c}`), ...Object.keys(samples)], x, cols, { fx: (v) => v.toFixed(0), fy: (v) => v.toFixed(5) }));
}

// ============================================================
// 10. Heavy — a Raman line scan across a calcite | quartz boundary:
//     240 positions × 2048 pixels (~490 000 values). Optional.
// ============================================================
if (heavy) {
  const r = rng(1010);
  const x = range(0, 2047, 1).map((p) => 100 + p * 1700 / 2047);
  const calcite = [[156, 0.25, 8], [282, 0.35, 9], [712, 0.18, 6], [1086, 1.0, 4]];
  const quartz = [[128, 0.3, 6], [206, 0.35, 12], [464, 1.0, 6], [808, 0.05, 10]];
  const pos = range(0, 239, 1);
  const cols = pos.map((p) => {
    const f = 1 / (1 + Math.exp(-(p - 120) / 9));
    const fluo = 2500 + 1500 * gauss(p, 60, 30);
    return x.map((v) => {
      let s = 0;
      for (const [c, h, w] of calcite) s += (1 - f) * h * lorentz(v, c, w);
      for (const [c, h, w] of quartz) s += f * h * lorentz(v, c, w);
      const mean = 250 + fluo * (0.4 + 0.6 * gauss(v, 1600, 1800)) + 3000 * s;
      return mean + Math.sqrt(mean) * r.normal();
    });
  });
  write('heavy_raman_linescan_240x2048.csv', table(['Raman shift (cm-1)', ...pos.map((p) => `pos_${String(p).padStart(3, '0')}um`)], x, cols, { fx: (v) => v.toFixed(2), fy: (v) => v.toFixed(0) }));
}
