// Synthetic cyclic voltammograms of a reversible couple at five scan rates,
// with known values: E⁰ = 0.300 V, n = 1, A = 0.0707 cm² (3 mm disc),
// D = 1.0×10⁻⁵ cm²/s, C = 1.0 mM, 25 °C; a double-layer capacitance of
// 20 µF/cm² and counting-like noise (0.3 % of the smallest peak).
// Exact for a reversible wave: the current is the semi-derivative of
// nFA√D·C·θ/(1+θ), θ = exp(F(E − E⁰)/RT) (Grünwald–Letnikov), so Randles–
// Ševčík holds to the printed digits. All rates share one E grid (1 mV),
// so they fit in one table. Seeded: node examples/tools/generate_cv.mjs
import { writeFileSync } from 'node:fs';

const F = 96485.33212, R = 8.314462618, T = 298.15, f = F / (R * T);
const E0 = 0.3, A = 0.0707, D = 1e-5, C = 1e-6, Cdl = 20e-6;
const rates = [0.02, 0.05, 0.1, 0.2, 0.5];
const dE = 0.001;
const up = [];
for (let k = 0; k <= 600; k++) up.push(k * dE);
const E = [...up, ...up.slice(1, -1).reverse(), 0];
let seed = 20261216;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32 - 0.5);
const ipMin = 0.4463 * F * A * C * Math.sqrt((F * rates[0] * D) / (R * T));
const cols = rates.map((v) => {
  const h = dE / v;
  const m = E.map((e) => { const th = Math.exp(f * (e - E0)); return th / (1 + th); });
  const w = new Float64Array(E.length);
  w[0] = 1;
  for (let k = 1; k < E.length; k++) w[k] = (w[k - 1] * (k - 1.5)) / k;
  const k0 = (F * A * Math.sqrt(D) * C) / Math.sqrt(h);
  return E.map((_, t) => {
    let s = 0;
    for (let k = 0; k <= t; k++) s += w[k] * m[t - k];
    const sweep = t <= 600 ? 1 : -1;
    return k0 * s + sweep * Cdl * A * v + 0.003 * ipMin * 2 * rnd();
  });
});
const head = ['E (V)', ...rates.map((v) => `i ${Math.round(v * 1000)} mV/s (A)`)];
const lines = [head.join(','), ...E.map((e, i) => [e.toFixed(3), ...cols.map((c) => c[i].toExponential(5))].join(','))];
writeFileSync(new URL('../electrochemistry/synthetic/cv_velocidades_reversible.csv', import.meta.url), lines.join('\n') + '\n');
console.log('cv_velocidades_reversible.csv', E.length, 'rows; ip at 20 mV/s', ipMin.toExponential(3), 'A');
