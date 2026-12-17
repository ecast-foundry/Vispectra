// Synthetic designed experiments (examples/doe/): the runs from
// src/science/doe/designs.js, responses from known models plus a little
// seeded noise, so the fitted coefficients can be checked against the
// ones used here.
//
//   synthesis_ccd.csv     a rotatable central composite in calcination
//                         temperature and time; band gap and rate constant
//   doping_mixture.csv    TiO2–N–C blends with bounds (extreme vertices,
//                         edge centres, the centroid three times)
//   screening_2k.csv      a 2⁴ screening with a lamp (UV or visible light)
//   blend_process.csv     TiO2–ZnO–g-C3N4 blends (simplex-centroid) made
//                         at two calcination temperatures and tested at
//                         two pH: a mixture under process factors (KCV model)
//   taguchi_l9.csv        a Taguchi L9 of a photocatalyst's synthesis
//                         (temperature, time, dopant, pH; three repeats of
//                         the degradation): a hidden temperature × time
//                         interaction (the L9 puts it on other columns) and
//                         a pH that makes the result noisier, which S/N
//                         and the dual response tell apart
//
// node examples/tools/generate_doe.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ccd, factorial, extremeVertices, simplexCentroid, seeded, randomOrder } from '../../src/science/doe/designs.js';
import { taguchiDesign } from '../../src/science/doe/taguchi.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'doe');
mkdirSync(out, { recursive: true });
const rnd = seeded(20261217);
// Normal noise (Box–Muller).
const noise = (s) => s * Math.sqrt(-2 * Math.log(rnd() || 1e-12)) * Math.cos(2 * Math.PI * rnd());
const r = (v, d) => Number(v.toFixed(d));
const csv = (head, rows) => [head.join(','), ...rows.map((row) => row.join(','))].join('\n') + '\n';

// 1. Calcination: x1 temperature (400–600 °C), x2 time (1–5 h), coded.
{
  const d = ccd(2, { alpha: 'rotatable', center: 5 });
  const order = randomOrder(d.runs.length, 7);
  const rows = order.map((std, run) => {
    const [x1, x2] = d.runs[std];
    const eg = 3.05 - 0.08 * x1 + 0.03 * x2 + 0.04 * x1 * x2 + 0.06 * x1 * x1 + 0.02 * x2 * x2 + noise(0.008);
    const k = 0.042 + 0.006 * x1 + 0.003 * x2 - 0.002 * x1 * x2 - 0.009 * x1 * x1 - 0.005 * x2 * x2 + noise(0.0008);
    return [run + 1, r(500 + 100 * x1, 1), r(3 + 2 * x2, 2), r(eg, 3), r(k, 4)];
  });
  writeFileSync(path.join(out, 'synthesis_ccd.csv'), csv(['Run', 'Temperature (°C)', 'Time (h)', 'Eg (eV)', 'k (1/min)'], rows));
}

// 2. Doping: TiO2 0.6–1, N 0–0.2, C 0–0.2 (mole fractions, total 1).
{
  const ev = extremeVertices([0.6, 0, 0], [1, 0.2, 0.2]);
  const pts = [...ev.vertices, ...ev.edges, ev.centroid, ev.centroid, ev.centroid];
  // Pseudo-components: x' = (x − L) / (1 − ΣL), ΣL = 0.6.
  const model = ([a, b, c]) => {
    const [pa, pb, pc] = [(a - 0.6) / 0.4, b / 0.4, c / 0.4];
    return {
      eg: 3.20 * pa + 2.95 * pb + 3.05 * pc - 0.30 * pa * pb - 0.20 * pa * pc + 0.10 * pb * pc,
      k: 0.030 * pa + 0.036 * pb + 0.034 * pc + 0.040 * pa * pb + 0.030 * pa * pc - 0.010 * pb * pc,
    };
  };
  const order = randomOrder(pts.length, 11);
  const rows = order.map((std, run) => {
    const p = pts[std];
    const m = model(p);
    return [run + 1, r(p[0], 3), r(p[1], 3), r(p[2], 3), r(m.eg + noise(0.01), 3), r(m.k + noise(0.0006), 4)];
  });
  writeFileSync(path.join(out, 'doping_mixture.csv'), csv(['Run', 'TiO2', 'N', 'C', 'Eg (eV)', 'k (1/min)'], rows));
}

// 3. Screening: catalyst load (0.5–1.5 g/L), pH (4–9), H2O2 (0–10 mM), lamp (UV, Vis).
{
  const runs = factorial(4);
  const order = randomOrder(runs.length, 5);
  const rows = order.map((std, run) => {
    const [a, b, c, d] = runs[std];
    const y = 62 + 9 * a - 4 * b + 7 * c + 11 * d + 5 * a * d - 3 * c * d + noise(1.2);
    return [run + 1, r(1 + 0.5 * a, 2), r(6.5 + 2.5 * b, 1), r(5 + 5 * c, 1), d > 0 ? 'UV' : 'Vis', r(y, 1)];
  });
  writeFileSync(path.join(out, 'screening_2k.csv'), csv(['Run', 'Catalyst (g/L)', 'pH', 'H2O2 (mM)', 'Lamp', 'Degradation (%)'], rows));
}
// 4. A blend under process conditions: TiO2–ZnO–g-C3N4 (simplex-centroid,
//    7 blends) × calcination 400/500 °C × pH 5/9 (2², coded z1, z2).
//    k = Scheffé quadratic + Σ xi (γi1 z1 + γi2 z2) + δ z1 z2 (Kowalski–Cornell–Vining).
{
  const blends = simplexCentroid(3);
  const runs = blends.flatMap((x) => factorial(2).map((z) => [...x, ...z]));
  const order = randomOrder(runs.length, 13);
  const rows = order.map((std, run) => {
    const [x1, x2, x3, z1, z2] = runs[std];
    const k = 0.030 * x1 + 0.040 * x2 + 0.024 * x3 + 0.050 * x1 * x2 + 0.020 * x1 * x3 - 0.010 * x2 * x3
      + z1 * (0.004 * x1 - 0.003 * x2 + 0.002 * x3) + z2 * (-0.005 * x1 + 0.001 * x2 + 0.003 * x3) + 0.002 * z1 * z2 + noise(0.0005);
    return [run + 1, r(x1, 4), r(x2, 4), r(x3, 4), 450 + 50 * z1, 7 + 2 * z2, r(k, 5)];
  });
  writeFileSync(path.join(out, 'blend_process.csv'), csv(['Run', 'TiO2', 'ZnO', 'C3N4', 'Calcination (°C)', 'pH', 'k (1/min)'], rows));
}
console.log(`written in ${out}`);

// 5. A Taguchi L9 (after the others: their noise is unchanged). Coded:
//    temperature 400–600 °C, time 1–3 h, dopant 0–2 %, pH 3–7; listed in
//    the array's own order, as the books print it.
{
  const d = taguchiDesign('L9', 4);
  const rows = d.runs.map(([xT, xt, xD, xp], i) => {
    const mean = 70 + 6 * xT - 5 * xT * xT + 3 * xt + 4 * xD - 3 * xD * xD + 1 * xp + 4 * xT * xt;
    const s = 1 + 1.6 * (xp + 1);
    const reps = [0, 1, 2].map(() => r(mean + noise(s), 1));
    return [i + 1, 500 + 100 * xT, 2 + xt, 1 + xD, 5 + 2 * xp, ...reps];
  });
  writeFileSync(path.join(out, 'taguchi_l9.csv'), csv(['Run', 'Temperature (°C)', 'Time (h)', 'Dopant (%)', 'pH', 'Degradation 1', 'Degradation 2', 'Degradation 3'], rows));
}
