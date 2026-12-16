// Synthetic Raman spectrum of a nanocrystalline carbon, 532 nm laser,
// with a known in-plane crystallite size: La = 20 nm (Cançado et al.,
// Appl. Phys. Lett. 88, 163106 (2006): A_D/A_G = 2.4e-10 · λ⁴ / La).
//   D  1350 cm⁻¹, FWHM 60, Lorentzian    G  1585 cm⁻¹, FWHM 40, Lorentzian
//   2D 2700 cm⁻¹, FWHM 80                fluorescence: a sloping background
// A_D/A_G = 2.4e-10 · 532⁴ / 20 = 0.9612, so h_D/h_G = 0.9612 · 40/60.
// Seeded, so the file is the same every time:
//   node examples/tools/generate_carbon_raman.mjs
import { writeFileSync } from 'node:fs';

let seed = 20261216;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const lorentz = (x, c, w) => 1 / (1 + 4 * ((x - c) / w) ** 2);

const ratio = (2.4e-10 * 532 ** 4) / 20;
const hG = 1000, hD = hG * ratio * (40 / 60);
const rows = ['Raman shift (cm-1),Intensity (counts)'];
for (let x = 800; x <= 3200; x += 1) {
  const y = 300 + 0.08 * (x - 800) + hD * lorentz(x, 1350, 60) + hG * lorentz(x, 1585, 40) + 260 * lorentz(x, 2700, 80);
  rows.push(`${x},${(y + 6 * gauss()).toFixed(1)}`);
}
writeFileSync(new URL('../raman/synthetic/raman_carbon_DG_532nm.csv', import.meta.url), `${rows.join('\n')}\n`);
console.log('A_D/A_G =', ratio.toFixed(4), 'h_D =', hD.toFixed(1));
