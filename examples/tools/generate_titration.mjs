// A synthetic Job series (continuous variation) for a 1:2 host–guest
// complex: total concentration 1.0×10⁻⁴ mol/L, host mole fraction 0–1 in
// steps of 0.05, β₂ = 1×10¹⁰ M⁻², 1 cm. Host band at 400 nm (ε 10 000),
// guest at 330 nm (ε 6 000), complex at 470 nm (ε 18 000); noise 0.001.
// The Job maximum should fall at x = 1/3. Seeded:
//   node examples/tools/generate_titration.mjs
import { writeFileSync } from 'node:fs';

const total = 1e-4, beta = 1e10;
const xs = Array.from({ length: 21 }, (_, i) => i / 20);
const wl = Array.from({ length: 301 }, (_, i) => 300 + i);
const band = (c, w) => wl.map((x) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2));
const bH = band(400, 50), bG = band(330, 40), bC = band(470, 60);
let seed = 7;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 0.002; };
/** [HG₂] from H0, G0: β = [HG₂]/([H][G]²), by bisection on [HG₂]. */
function complex(H0, G0) {
  let lo = 0, hi = Math.min(H0, G0 / 2);
  for (let k = 0; k < 200; k++) {
    const c = (lo + hi) / 2, f = c - beta * (H0 - c) * (G0 - 2 * c) ** 2;
    if (f > 0) hi = c; else lo = c;
  }
  return (lo + hi) / 2;
}
const cols = xs.map((f) => {
  const H0 = f * total, G0 = (1 - f) * total, C = complex(H0, G0);
  return wl.map((_, i) => 10000 * (H0 - C) * bH[i] + 6000 * (G0 - 2 * C) * bG[i] + 18000 * C * bC[i] + noise());
});
const head = ['wavelength_nm', ...xs.map((f) => `x=${f.toFixed(2)}`)];
const lines = [head.join(','), ...wl.map((w, i) => [w, ...cols.map((c) => c[i].toFixed(5))].join(','))];
writeFileSync(new URL('../uv-vis/synthetic/uvvis_job_1a2.csv', import.meta.url), lines.join('\n') + '\n');
console.log('uvvis_job_1a2.csv:', xs.length, 'spectra');
