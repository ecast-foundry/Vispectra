// examples/tools/generate_infographic.mjs — the data of examples/infographic/.
//
// Three photocatalysts seen by four techniques, built from physical
// models with known answers (synthetic, for showing the tools):
//
//   TiO2-SG  anatase (sol-gel), crystallite 12 nm, Eg 3.22 eV (indirect),
//            Raman Eg(1) 144 cm⁻¹, k = 0.020 min⁻¹
//   N-TiO2   N-doped anatase, 8 nm, Eg 2.95 eV plus a visible tail
//            (N 2p states), Eg(1) 147 cm⁻¹ (smaller, strained), k = 0.034 min⁻¹
//   P25      anatase 80 % + rutile 20 % (21 / 30 nm), Eg 3.10 eV,
//            Eg(1) 144 cm⁻¹ + rutile 447 / 612 cm⁻¹, k = 0.027 min⁻¹
//
// Files: xrd_muestras.csv, drs_muestras.csv, raman_muestras.csv,
// fotocatalisis_azul_metileno.csv. Noise from a seeded generator: the
// files are the same on every run.
//
//   node examples/tools/generate_infographic.mjs

import { writeFileSync } from 'node:fs';

const out = new URL('../infographic/', import.meta.url);
let seed = 20261203;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const pv = (x, x0, fwhm, eta = 0.5) => {
  const d = (x - x0) / (fwhm / 2);
  return eta / (1 + d * d) + (1 - eta) * Math.exp(-Math.LN2 * d * d);
};
const SAMPLES = ['TiO2-SG', 'N-TiO2', 'P25'];
const write = (name, header, rows, digits) => {
  const text = [header.join(','), ...rows.map((r) => r.map((v, i) => (i === 0 ? String(Number(v.toFixed(4))) : v.toFixed(digits[i] ?? digits.at(-1)))).join(','))].join('\n') + '\n';
  writeFileSync(new URL(name, out), text);
  console.log(name, rows.length, 'rows');
};

// ── XRD, Cu Kα (λ = 0.15406 nm); Scherrer: β = 0.9 λ / (L cos θ) ──
const ANATASE = [[25.28, 100], [36.95, 7], [37.80, 20], [38.58, 7], [48.05, 30], [53.89, 19], [55.06, 18], [62.69, 13], [68.76, 6], [70.31, 6], [75.03, 9]];
const RUTILE = [[27.45, 100], [36.09, 45], [41.23, 20], [54.32, 55], [56.64, 16], [62.76, 8], [64.04, 8], [69.01, 18]];
const scherrer = (tt, L) => (0.9 * 0.15406 / (L * Math.cos((tt / 2) * Math.PI / 180))) * 180 / Math.PI;
const phases = {
  'TiO2-SG': [[ANATASE, 12, 1]],
  'N-TiO2': [[ANATASE, 8, 1]],
  P25: [[ANATASE, 21, 0.8], [RUTILE, 30, 0.2 * 1.6]],
};
const scale = { 'TiO2-SG': 1500, 'N-TiO2': 1100, P25: 2600 };
{
  const rows = [];
  for (let tt = 10; tt <= 80.0001; tt += 0.04) {
    const row = [tt];
    for (const s of SAMPLES) {
      let y = 0;
      for (const [peaks, L, w] of phases[s]) for (const [p, I] of peaks) y += w * I / 100 * pv(tt, p, scherrer(p, L), 0.45);
      const bg = 60 + 90 * Math.exp(-(tt - 10) / 9) + 25 * Math.exp(-(((tt - 27) / 9) ** 2));
      const counts = bg + scale[s] * y;
      row.push(Math.max(0, counts + Math.sqrt(counts) * gauss()));
    }
    rows.push(row);
  }
  write('xrd_muestras.csv', ['2theta (deg)', ...SAMPLES], rows, [4, 0]);
}

// ── Diffuse reflectance, % R; absorption from the Tauc law (indirect) ──
// α ∝ (hν − Eg)² / hν above the gap; an Urbach tail below; N-TiO2 adds
// a band of N 2p states at ~2.6–3.0 eV. R from Kubelka–Munk: F = K/S,
// R = 1 + F − √(F² + 2F).
const OPT = {
  'TiO2-SG': { eg: 3.22, a: 9.0, urbach: 0.045, tail: 0, floor: 0.003 },
  'N-TiO2': { eg: 2.95, a: 8.0, urbach: 0.060, tail: 0.18, floor: 0.006 },
  P25: { eg: 3.10, a: 9.5, urbach: 0.050, tail: 0, floor: 0.004 },
};
{
  const rows = [];
  for (let nm = 250; nm <= 800.0001; nm += 1) {
    const E = 1239.84 / nm;
    const row = [nm];
    for (const s of SAMPLES) {
      const o = OPT[s];
      const above = E > o.eg ? o.a * (E - o.eg) ** 2 / E : 0;
      // Urbach tail below the gap, continuous at Eg (constant above it).
      const urb = 0.03 * Math.exp(Math.min(0, E - o.eg) / o.urbach);
      const nband = o.tail * Math.exp(-(((E - 2.75) / 0.22) ** 2));
      const F = above + urb + nband + o.floor;
      const Rk = 1 + F - Math.sqrt(F * F + 2 * F);
      // Relative noise (0.2 %): F(R) is read back as it was made.
      row.push(100 * Rk * (1 + 0.002 * gauss()));
    }
    rows.push(row);
  }
  write('drs_muestras.csv', ['Wavelength (nm)', ...SAMPLES], rows, [1, 2]);
}

// ── Raman, 532 nm; anatase and rutile modes ──
const RAMAN = {
  'TiO2-SG': [[144, 11, 1], [197, 9, 0.07], [399, 22, 0.22], [516, 22, 0.20], [639, 25, 0.28]],
  'N-TiO2': [[147, 15, 1], [199, 12, 0.06], [400, 26, 0.18], [517, 26, 0.17], [637, 30, 0.22]],
  P25: [[144, 10, 1], [197, 8, 0.07], [399, 20, 0.20], [516, 20, 0.18], [639, 22, 0.25], [447, 32, 0.10], [612, 40, 0.09], [235, 60, 0.05]],
};
const rscale = { 'TiO2-SG': 5200, 'N-TiO2': 3100, P25: 6800 };
{
  const rows = [];
  for (let w = 100; w <= 800.0001; w += 1) {
    const row = [w];
    for (const s of SAMPLES) {
      let y = 0;
      for (const [c, f, I] of RAMAN[s]) y += I * pv(w, c, f, 0.75);
      const fluor = (s === 'N-TiO2' ? 900 : 250) * (0.6 + 0.4 * (w - 100) / 700);
      const v = fluor + rscale[s] * y;
      row.push(v + Math.sqrt(v) * 1.5 * gauss());
    }
    rows.push(row);
  }
  write('raman_muestras.csv', ['Raman shift (cm-1)', ...SAMPLES], rows, [1, 1]);
}

// ── Methylene blue under visible light: 30 min dark, then light ──
// Dark: adsorption to a plateau; light: C/C0 = q·exp(−k t). Triplicates
// (mean and sample standard deviation).
const KIN = { 'TiO2-SG': { k: 0.020, ads: 0.06 }, 'N-TiO2': { k: 0.034, ads: 0.09 }, P25: { k: 0.027, ads: 0.05 } };
{
  const rows = [];
  for (let t = -30; t <= 120; t += 10) {
    const means = [], sds = [];
    for (const s of SAMPLES) {
      const { k, ads } = KIN[s];
      const q = 1 - ads;
      const truth = t < 0 ? 1 - ads * (1 - Math.exp((-(t + 30)) / 8)) : q * Math.exp(-k * t);
      const reps = [0, 1, 2].map(() => truth * (1 + 0.018 * gauss()));
      const m = reps.reduce((a, b) => a + b, 0) / 3;
      const sd = Math.sqrt(reps.reduce((a, b) => a + (b - m) ** 2, 0) / 2);
      means.push(t === -30 ? 1 : m);
      sds.push(t === -30 ? 0 : sd);
    }
    rows.push([t, ...means, ...sds]);
  }
  write('fotocatalisis_azul_metileno.csv', ['t (min)', ...SAMPLES, ...SAMPLES.map((s) => `sd ${s}`)], rows, [0, 4]);
}
