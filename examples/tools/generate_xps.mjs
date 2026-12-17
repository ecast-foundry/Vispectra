// Synthetic XPS of a reduced TiO₂ surface, with known values:
//   charge: everything shifted +0.60 eV (adventitious C 1s at 285.40, not 284.80)
//   Ti 2p: Ti⁴⁺ 2p3/2 at 458.80 eV, Ti³⁺ at 457.30 (true values, before the
//          charge), split 5.70 eV, 2p1/2 : 2p3/2 = 1 : 2; Ti³⁺ is 15 % of Ti
//   survey: C 1s, O 1s, Ti 2p with areas such that, with the sensitivity
//          factors in the recipe (illustrative, not an instrument's), the
//          composition is C 20 %, O 54 %, Ti 26 %
// Each spectrum: pseudo-Voigt peaks on their own Shirley step, a flat
// floor, counting noise (√counts), binding energy written high to low as
// instruments do. Seeded: node examples/tools/generate_xps.mjs
import { writeFileSync } from 'node:fs';

let seed = 20261216;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const pv = (x, c, w, h, eta = 0.3) => h * (eta / (1 + 4 * ((x - c) / w) ** 2) + (1 - eta) * Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2));
const CHARGE = 0.6;

function spectrum(from, to, step, peak, { floor, k }) {
  const x = [];
  for (let v = from; v <= to + 1e-9; v += step) x.push(Number(v.toFixed(3)));
  const p = x.map(peak);
  let acc = 0;
  const y = x.map((v, i) => { if (i) acc += 0.5 * (x[i] - x[i - 1]) * (p[i] + p[i - 1]); const c = floor + p[i] + k * acc; return Math.max(0, c + Math.sqrt(c) * gauss()); });
  return x.map((v, i) => [v, y[i]]).reverse();
}
const write = (name, header, rows) => {
  writeFileSync(new URL(`../xps/synthetic/${name}`, import.meta.url), `${header}\n${rows.map(([a, b]) => `${a.toFixed(2)},${b.toFixed(0)}`).join('\n')}\n`);
  console.log(name, rows.length);
};

// Ti 2p: heights so that Ti³⁺ is 15 % of the Ti area (same shape: area ∝ h·w).
const w4 = 1.1, w3 = 1.4, h4 = 6000, h3 = (0.15 / 0.85) * h4 * (w4 / w3);
write('xps_TiO2_Ti2p.csv', 'Binding energy (eV),Counts', spectrum(450, 475, 0.05, (v) =>
  pv(v, 458.8 + CHARGE, w4, h4) + pv(v, 464.5 + CHARGE, w4, h4 / 2) + pv(v, 457.3 + CHARGE, w3, h3) + pv(v, 463.0 + CHARGE, w3, h3 / 2),
{ floor: 800, k: 0.06 }));

write('xps_TiO2_C1s.csv', 'Binding energy (eV),Counts', spectrum(280, 294, 0.05, (v) =>
  pv(v, 284.8 + CHARGE, 1.3, 3000) + pv(v, 286.3 + CHARGE, 1.4, 500) + pv(v, 288.8 + CHARGE, 1.4, 350), { floor: 400, k: 0.03 }));

// Survey: areas A = at% · S (S: C 1, O 2.93, Ti 7.81), wide peaks, 0.5 eV steps.
const S = { C: 1, O: 2.93, Ti: 7.81 }, at = { C: 20, O: 54, Ti: 26 }, W = 2.2, scale = 400;
write('xps_TiO2_survey.csv', 'Binding energy (eV),Counts', spectrum(0, 1100, 0.5, (v) =>
  pv(v, 284.8 + CHARGE, W, (scale * at.C * S.C) / W) + pv(v, 530.0 + CHARGE, W, (scale * at.O * S.O) / W) + pv(v, 458.8 + CHARGE, W, (scale * at.Ti * S.Ti) / W),
{ floor: 600, k: 0.004 }));
