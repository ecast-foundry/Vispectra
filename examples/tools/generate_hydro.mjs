// Two synthetic electrochemistry files with known constants:
//   chrono_ferricyanide_step.csv  a potential step on a 3 mm disk
//     (0.0707 cm²), 5.0 mM ferricyanide, D = 7.2×10⁻⁶ cm²/s, n = 1;
//     double-layer charging over the first milliseconds, noise 5 nA.
//     Time in s, current in µA.
//   rde_orr_rpm.csv  oxygen reduction on a 5 mm disk (0.196 cm²) in
//     O₂-saturated 0.1 M KOH (C = 1.2 mM, D = 1.9×10⁻⁵ cm²/s, ν = 0.01
//     cm²/s), n = 4, at 400, 900, 1600 and 2500 rpm; a Tafel-like kinetic
//     current (60 mV/decade around 0.85 V); cathodic sweep 1.05 → 0.20 V;
//     current in mA (cathodic negative), noise 2 µA.
// Seeded:
//   node examples/tools/generate_hydro.mjs
import { writeFileSync } from 'node:fs';

const F = 96485.33212;
let seed = 23;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const out = (name, text) => writeFileSync(new URL(`../electrochemistry/synthetic/${name}`, import.meta.url), text);

// Chronoamperometry: 0.5 ms to 10 s.
{
  const A = 0.0707, C = 5e-6, D = 7.2e-6;
  const t = Array.from({ length: 1001 }, (_, i) => 0.0005 * 20000 ** (i / 1000)); // log-spaced
  const rows = t.map((s) => {
    const i = (F * A * C * Math.sqrt(D)) / Math.sqrt(Math.PI * s) + 3e-4 * Math.exp(-s / 0.0015) + 1e-8 * noise();
    return `${s.toPrecision(6)},${(i * 1e6).toFixed(4)}`;
  });
  out('chrono_ferricyanide_step.csv', ['time_s,current_uA', ...rows].join('\n') + '\n');
}

// RDE: four rotation rates.
{
  const A = 0.196, C = 1.2e-6, D = 1.9e-5, nu = 0.01, n = 4;
  const B = 0.62 * n * F * A * C * D ** (2 / 3) * nu ** (-1 / 6);
  const rpms = [400, 900, 1600, 2500];
  const E = Array.from({ length: 171 }, (_, k) => 1.05 - k * 0.005);
  const ik = (e) => 1e-3 * 10 ** (-(e - 0.85) / 0.06); // A
  const cols = rpms.map((r) => {
    const w = (2 * Math.PI * r) / 60;
    return E.map((e) => (-1 / (1 / ik(e) + 1 / (B * Math.sqrt(w))) + 2e-6 * noise()) * 1e3);
  });
  const head = ['E_V_vs_RHE', ...rpms.map((r) => `${r}rpm_mA`)];
  out('rde_orr_rpm.csv', [head.join(','), ...E.map((e, k) => [e.toFixed(3), ...cols.map((c) => c[k].toFixed(5))].join(','))].join('\n') + '\n');
}
console.log('chrono_ferricyanide_step.csv, rde_orr_rpm.csv');
