// A synthetic photocatalysis comparison, one wide file, one column per
// spectrum named {run}_{time}min (replicates {run}_r{n}_{time}min):
//   P25       three replicates, k = 0.030 min⁻¹ (±4 % run to run)
//   N-TiO2    three replicates, k = 0.045 min⁻¹ (±4 %)
//   photolysis  light, no catalyst, k = 0.004 min⁻¹
//   dark        catalyst, no light, k = 0.0003 min⁻¹
// Methylene blue, 10 mg/L (A = 0.12 per mg/L at 664 nm), 30 min in the
// dark (8 % adsorbed by the catalysts), light on at 30 min; noise 0.002.
// For the quantum yield: 50 mL, M = 319.85 g/mol, a photon flux of
// 0.50 µmol/s. Seeded:
//   node examples/tools/generate_photocatalysis.mjs
import { writeFileSync } from 'node:fs';

const wl = Array.from({ length: 351 }, (_, i) => 450 + i); // 450–800 nm
const g = (c, w) => wl.map((x) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2));
const raw = g(664, 50).map((v, i) => v + 0.45 * g(612, 60)[i]);
const mb = raw.map((v) => v / raw[664 - 450]); // A = 0.12 per mg/L exactly at 664 nm
let seed = 11;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 0.004; };
const T = [0, 15, 30, 32, 34, 36, 38, 40, 45, 50, 60, 75, 90, 120, 150]; // dense after light-on, for initial rates
const LIGHT = 30, C0 = 10, EPS = 0.12;
const runs = [
  ...[-1, 0, 1].map((d, r) => ({ name: `P25_r${r + 1}`, k: 0.030 * (1 + 0.04 * d), ads: 0.08 })),
  ...[1, -1, 0].map((d, r) => ({ name: `N-TiO2_r${r + 1}`, k: 0.045 * (1 + 0.04 * d), ads: 0.08 })),
  { name: 'photolysis', k: 0.004, ads: 0 },
  { name: 'dark', k: 0, kDark: 0.0003, ads: 0.08 },
];
const head = ['wavelength_nm'], cols = [];
for (const r of runs) {
  for (const t of T) {
    const dark = Math.min(t, LIGHT);
    let c = C0 * (1 - r.ads * (1 - Math.exp(-dark / 8)) / (1 - Math.exp(-LIGHT / 8)));
    // After 30 min: first-order loss (the dark run only its slow drift).
    if (t > LIGHT) c *= Math.exp(-(r.kDark ?? r.k) * (t - LIGHT));
    head.push(`${r.name}_${t}min`);
    cols.push(mb.map((v) => EPS * c * v + noise()));
  }
}
const lines = [head.join(','), ...wl.map((w, i) => [w, ...cols.map((c) => c[i].toFixed(4))].join(','))];
writeFileSync(new URL('../uv-vis/synthetic/uvvis_photocatalysis_compare.csv', import.meta.url), lines.join('\n') + '\n');
const r1 = runs[3];
const c0M = (C0 * (1 - r1.ads) * 1e-3) / 319.85;
console.log('uvvis_photocatalysis_compare.csv:', cols.length, 'spectra;', `${r1.name} AQY = ${((100 * (r1.k / 60) * c0M * 0.05) / 0.5e-6).toFixed(3)} %`);
