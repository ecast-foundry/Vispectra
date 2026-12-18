// ============================================================
// SCIENCE — ELECTROCHEMISTRY — CHRONOAMPEROMETRY, ROTATING DISK
// ============================================================
//   echem.cottrell        a potential step: i = nFAC·√D/√(πt) on a planar
//                         electrode, semi-infinite diffusion. Fitted as i =
//                         a + b·t^-½ over a window (skip the first
//                         milliseconds, double-layer charging, and the long
//                         times, convection): with n, A and C, D = π·(b /
//                         nFAC)². The intercept a says whether something
//                         else flows (a background, a catalytic current).
//                         Also i·√t, flat where Cottrell holds.
//   echem.koutecky_levich LSVs at several rotation rates: at each potential
//                         1/i = 1/i_k + 1/(B·ω^½), ω in rad/s, B = 0.62·nF·
//                         A·C·D^⅔·ν^-⅙ (Levich). The intercept gives the
//                         kinetic current i_k, the slope B; with C, D and ν,
//                         the electrons per molecule n (oxygen in 0.1 M KOH:
//                         C = 1.2 mM, D = 1.9×10⁻⁵ cm²/s, ν = 0.01 cm²/s;
//                         4 for a full reduction to water, 2 to peroxide).
// Currents in the file's unit (current_unit says which); time in the
// file's (time_unit); potentials in V.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { estimate, makeResult } from '../model/result.js';
import { weightedLine } from '../series/calibration.js';
import { heteroscedastic } from '../core/linfit.js';

const F = 96485.33212;
const AMPS = { A: 1, mA: 1e-3, 'µA': 1e-6, nA: 1e-9 };
const SECONDS = { s: 1, ms: 1e-3, min: 60 };

export function cottrell(s, p = {}) {
  const op = 'echem.cottrell';
  const amps = AMPS[p.current_unit ?? 'A'];
  const sec = SECONDS[p.time_unit ?? 's'];
  const t0 = p.step_time ?? 0;
  const [lo, hi] = Array.isArray(p.range) ? [Math.min(...p.range), Math.max(...p.range)] : [-Infinity, Infinity];
  const pts = [];
  for (let i = 0; i < s.x.length; i++) {
    const t = (s.x[i] - t0) * sec, y = s.y[i] * amps;
    if (t > 0 && s.x[i] >= lo && s.x[i] <= hi && Number.isFinite(y)) pts.push([t, y]);
  }
  if (pts.length < 5) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: pts.length, required: 5 });
  const x = pts.map(([t]) => 1 / Math.sqrt(t)), y = pts.map(([, i]) => i);
  const L = weightedLine(x, y, x.map(() => 1));
  const diagnostics = [];
  // The ± of what is reported: robust (HC3) when the noise grows with the
  // current; the tests below (an offset) keep the ordinary variances.
  const h = heteroscedastic(x, y, L.m, L.b);
  const varM = h && h.varA > L.varM ? h.varA : L.varM;
  const varB = h && h.varA > L.varM ? Math.max(h.varB, L.varB) : L.varB;
  if (varM !== L.varM) diagnostics.push({ severity: 'info', code: 'SCI_SE_HETEROSCEDASTIC', params: { p: h.p.toExponential(1) } });
  const values = {
    cottrell_slope: estimate(L.m, { stderr: Math.sqrt(varM), unit: 'A·s^½', method: 'i against t^-½, least squares' }),
    intercept: estimate(L.b, { stderr: Math.sqrt(varB), unit: 'A' }),
    r2: L.r2,
    points: pts.length,
  };
  const n = p.n_electrons ?? 1;
  if (p.area_cm2 > 0 && p.conc_mm > 0) {
    const C = p.conc_mm * 1e-6; // mol/cm³
    const k = n * F * p.area_cm2 * C;
    const D = Math.PI * (L.m / k) ** 2;
    values.diffusion = estimate(D, { stderr: 2 * D * (Math.sqrt(varM) / Math.abs(L.m)), unit: 'cm²/s', method: `Cottrell, n = ${n}, A = ${p.area_cm2} cm², C = ${p.conc_mm} mM` });
  } else diagnostics.push({ severity: 'info', code: 'SCI_COTTRELL_NO_D', params: {} });
  // Something besides diffusion: an intercept beyond its error and beyond 5 % of the last current.
  const iLast = y[y.length - 1];
  if (Math.abs(L.b) > 3 * Math.sqrt(L.varB) && Math.abs(L.b) > 0.05 * Math.abs(iLast)) {
    diagnostics.push({ severity: 'warn', code: 'SCI_COTTRELL_OFFSET', params: { pct: Math.round((100 * L.b) / iLast) } });
  }
  // i·√t over the window: flat where Cottrell holds; a trend in it says where it does not.
  const prod = pts.map(([t, i]) => i * Math.sqrt(t));
  const lt = weightedLine(pts.map(([t]) => Math.log10(t)), prod, prod.map(() => 1));
  const mean = prod.reduce((a, b) => a + b, 0) / prod.length;
  const span = Math.log10(pts[pts.length - 1][0] / pts[0][0]);
  const drift = (lt.m * span) / mean;
  values.it_half_drift_pct = Number((100 * drift).toFixed(1));
  if (Math.abs(drift) > 0.1) diagnostics.push({ severity: 'warn', code: 'SCI_COTTRELL_NOT_FLAT', params: { pct: Math.round(100 * drift) } });
  const result = makeResult('fit', values, { diagnostics });
  const xmax = Math.max(...x);
  result.plot = {
    x, y, xUnit: 'unknown', xLabel: 't^-½ (s^-½)', yLabel: 'i (A)', points: true,
    lines: [{ name: 'fit', x: [0, xmax], y: [L.b, L.b + L.m * xmax] }],
  };
  return result;
}

/** Current at potential `at` on the sweep going the way asked (cathodic: E falling), else any. */
function currentAtPotential(E, I, at, dir) {
  let any = null;
  for (let j = 0; j < E.length - 1; j++) {
    const a = E[j], b = E[j + 1];
    if (!((a - at) * (b - at) <= 0) || a === b) continue;
    const v = I[j] + ((I[j + 1] - I[j]) * (at - a)) / (b - a);
    if (Math.sign(b - a) === dir) return v;
    if (any === null) any = v;
  }
  return any;
}

export function kouteckyLevich(input, p = {}) {
  const op = 'echem.koutecky_levich';
  const traces = input.traces;
  const rpm = p.rotation_rpm;
  if (!Array.isArray(rpm) || rpm.length !== traces.length || rpm.some((v) => !(v > 0))) {
    throw new ScienceError('SCI_ECHEM_ROTATION_RATES', { op, n: traces.length });
  }
  const potentials = Array.isArray(p.potentials) ? p.potentials : [];
  if (!potentials.length) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'potentials' });
  const amps = AMPS[p.current_unit ?? 'A'];
  const dir = p.sweep === 'anodic' ? 1 : -1;
  const area = p.area_cm2 > 0 ? p.area_cm2 : null;
  const diagnostics = [];
  const omega = rpm.map((r) => (2 * Math.PI * r) / 60); // rad/s
  const rows = [];
  for (const E of potentials) {
    const pts = traces.map((t, k) => {
      const i = currentAtPotential(t.x, t.y, E, dir);
      return { label: t.label, rpm: rpm[k], w: omega[k], i: Number.isFinite(i) ? i * amps : null };
    });
    const ok = pts.filter((q) => q.i !== null && q.i !== 0);
    if (ok.length < 3) { diagnostics.push({ severity: 'warn', code: 'SCI_KL_TOO_FEW', params: { e: E, n: ok.length } }); continue; }
    // A cathodic current (ORR) is negative: magnitudes, the sign kept in i_k.
    const sign = Math.sign(ok.reduce((a, q) => a + q.i, 0)) || 1;
    const L = weightedLine(ok.map((q) => 1 / Math.sqrt(q.w)), ok.map((q) => 1 / Math.abs(q.i)), ok.map(() => 1));
    const B = 1 / L.m, ik = L.b > 0 ? 1 / L.b : null;
    const row = {
      potential: E,
      slope_inverse: estimate(L.m, { stderr: Math.sqrt(L.varM), unit: 'A⁻¹·(rad/s)^½' }),
      levich_b: estimate(B, { stderr: Math.sqrt(L.varM) / (L.m * L.m), unit: 'A·(rad/s)^-½' }),
      kinetic_current: estimate(ik === null ? null : sign * ik, { stderr: ik === null ? null : Math.sqrt(L.varB) / (L.b * L.b), unit: 'A' }),
      r2: L.r2,
    };
    if (area) row.kinetic_current_density = estimate(ik === null ? null : (sign * ik * 1e3) / area, { stderr: ik === null ? null : (Math.sqrt(L.varB) / (L.b * L.b) * 1e3) / area, unit: 'mA/cm²' });
    if (L.b <= 0) diagnostics.push({ severity: 'warn', code: 'SCI_KL_NO_KINETIC', params: { e: E } });
    // Diffusion-limited there: 1/i_k is lost in the noise of the intercept.
    else if (Math.sqrt(L.varB) > 0.3 * L.b) diagnostics.push({ severity: 'info', code: 'SCI_KL_KINETIC_LOOSE', params: { e: E } });
    // n from B with C, D and ν; or D from B with n.
    if (area && p.conc_mm > 0) {
      const C = p.conc_mm * 1e-6, nu = p.viscosity_cm2s ?? 0.01;
      const rel = Math.sqrt(L.varM) / L.m;
      if (p.diffusion_cm2s > 0) {
        const n = B / (0.62 * F * area * C * p.diffusion_cm2s ** (2 / 3) * nu ** (-1 / 6));
        row.electrons = estimate(n, { stderr: n * rel, method: `Levich B, C = ${p.conc_mm} mM, D = ${p.diffusion_cm2s} cm²/s, ν = ${nu} cm²/s` });
      } else if (p.n_electrons > 0) {
        const D = (B / (0.62 * p.n_electrons * F * area * C * nu ** (-1 / 6))) ** 1.5;
        row.diffusion = estimate(D, { stderr: 1.5 * D * rel, unit: 'cm²/s', method: `Levich B, n = ${p.n_electrons}, C = ${p.conc_mm} mM, ν = ${nu} cm²/s` });
      }
    }
    row.points = ok.map((q) => ({ label: q.label, rpm: q.rpm, current: estimate(q.i, { unit: 'A' }) }));
    row.fit = { m: L.m, b: L.b };
    rows.push(row);
  }
  if (!rows.length) throw new ScienceError('SCI_STANDARDS_REQUIRED', { op, n: 0, required: 3 });
  // Most read first: n and i_k; the raw slope last.
  const order = ['potential', 'electrons', 'diffusion', 'kinetic_current_density', 'kinetic_current', 'levich_b', 'r2', 'slope_inverse'];
  const values = { potentials: rows.map((r) => Object.fromEntries(order.filter((k) => k in r).map((k) => [k, r[k]]))) };
  const ns = rows.map((r) => r.electrons?.value).filter(Number.isFinite);
  if (ns.length) {
    values.electrons_mean = Number((ns.reduce((a, b) => a + b, 0) / ns.length).toFixed(2));
    if (ns.some((v) => v > 4.4 || v < 0.8)) diagnostics.push({ severity: 'warn', code: 'SCI_KL_N_ODD', params: { n: values.electrons_mean } });
  }
  if (!area) diagnostics.push({ severity: 'info', code: 'SCI_KL_NO_AREA', params: {} });
  values.points_at = rows[0].potential;
  values.points = rows[0].points;
  const result = makeResult('table', values, { diagnostics });
  const r0 = rows[0];
  const xs = r0.points.map((q) => 1 / Math.sqrt((2 * Math.PI * q.rpm) / 60));
  const xmax = Math.max(...xs);
  result.plot = {
    x: xs, y: r0.points.map((q) => 1 / Math.abs(q.current.value)), xUnit: 'unknown', xLabel: 'ω^-½ (rad/s)^-½', yLabel: '1/|i| (A⁻¹)', points: true,
    lines: [{ name: 'fit', x: [0, xmax], y: [r0.fit.b, r0.fit.b + r0.fit.m * xmax] }],
  };
  return result;
}
