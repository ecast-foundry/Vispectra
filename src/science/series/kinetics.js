// ============================================================
// SCIENCE — SERIES — PHOTOCATALYTIC KINETICS
// ============================================================
// From a series of spectra in time to rate constants.
//
// Signal per spectrum (`signal`):
//   at_x  value at one x (`at`, linear interpolation)
//   max   height of the band maximum inside `range`
//   area  area inside `range` (trapezoid)
// Concentration: C = (signal − intercept) / slope when a calibration
// is given, else C ∝ signal (valid inside the Beer–Lambert range).
//
// Dark phase (ADR: kinetics.conversion in series-and-kinetics.md):
// spectra with t < light_on are adsorption–desorption. C₀ is the
// concentration when the light is switched on, not the initial
// solution; the adsorption % is reported separately, and whether it
// reached equilibrium is judged from the slope of the last dark points.
//
// Models, fitted on the light phase (t′ = t − light_on) by nonlinear
// least squares with C₀ free (same minimum as scipy curve_fit,
// golden-tested), and in their linear forms against the measured C₀:
//   zero order     C = C₀ − k·t′           C₀ − C       = k·t′
//   first order    C = C₀·e^(−k·t′)        ln(C₀/C)     = k·t′
//   second order   C = 1 / (1/C₀ + k·t′)   1/C − 1/C₀   = k·t′
// They are compared by AIC (n·ln(RSS/n) + 2k) with Akaike weights.
//
// kinetics.langmuir_hinshelwood: r₀ = k_r·K·C₀ / (1 + K·C₀) from
// initial rates at several initial concentrations (Ollis 2005).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { rangeIndices } from '../core/grid.js';
import { linfit } from '../core/linfit.js';
import { levenbergMarquardt } from '../core/lm.js';
import { estimate, makeResult } from '../model/result.js';
import { requireTimes } from '../model/series.js';
import { bandAt } from './track.js';

const rateUnit = (tu) => (tu ? `${tu}⁻¹` : null);

/** Signal of every row, sorted by time: { t, s, labels }. */
/** "a, b, c" or "a, b … (17)" for messages. */
const shortList = (items) => (items.length > 3 ? `${items.slice(0, 2).join(', ')} … (${items.length})` : items.join(', '));

export function kineticSignal(series, { signal = 'at_x', at = null, range = null }, op) {
  const t = requireTimes(series, op);
  const { x } = series;
  let read;
  if (signal === 'at_x') {
    if (!Number.isFinite(at)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'at' });
    if (at < x[0] || at > x[x.length - 1]) throw new ScienceError('SCI_OUT_OF_RANGE', { op, param: 'at', value: at, range: [x[0], x[x.length - 1]] });
    let j = 0;
    while (j < x.length - 2 && x[j + 1] < at) j++;
    const w = (at - x[j]) / (x[j + 1] - x[j]);
    read = (y) => y[j] + w * (y[j + 1] - y[j]);
  } else {
    const [i0, i1] = range ? rangeIndices(x, range[0], range[1]) : [0, x.length - 1];
    if (i0 < 0 || i1 - i0 < 4) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: Math.max(0, i1 - i0 + 1), required: 5 });
    read = (y) => {
      const b = bandAt(x, y, i0, i1);
      return b ? { s: signal === 'area' ? b.area : b.height, edge: b.atEdge } : { s: NaN };
    };
  }
  const rows = series.Y.map((y, i) => {
    const r = read(y);
    return { t: t[i], ...(typeof r === 'number' ? { s: r } : r), label: series.rows[i].label ?? i + 1 };
  }).sort((a, b) => a.t - b.t);
  // A maximum on the edge of the range is not a band maximum: the range
  // is too wide (or misplaced) and the signal follows a slope.
  const edge = rows.filter((r) => r.edge).map((r) => r.label);
  return { t: rows.map((r) => r.t), s: rows.map((r) => r.s), labels: rows.map((r) => r.label), edge };
}

function concentrations(s, p, op) {
  if (p.calibration_slope === undefined || p.calibration_slope === null) return s.slice();
  if (!(p.calibration_slope !== 0)) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'calibration_slope', value: 0, expected: '≠ 0' });
  return s.map((v) => (v - (p.calibration_intercept ?? 0)) / p.calibration_slope);
}

/** Light-phase data and C₀ (value at light-on, else first light point). */
function lightPhase(t, c, lightOn, diagnostics) {
  const idx = t.map((v, i) => i).filter((i) => t[i] >= lightOn - 1e-12 && Number.isFinite(c[i]));
  if (idx.length < 3) return null;
  const at = idx.find((i) => Math.abs(t[i] - lightOn) <= 1e-9 * Math.max(1, Math.abs(lightOn)));
  if (at === undefined) diagnostics.push({ severity: 'info', code: 'SCI_C0_FROM_FIRST_LIGHT_POINT', params: { t: t[idx[0]] } });
  const i0 = at ?? idx[0];
  return { tt: idx.map((i) => t[i] - lightOn), cc: idx.map((i) => c[i]), c0: c[i0] };
}

const MODELS = {
  zero_order: {
    f: (t, c0, k) => c0 - k * t,
    linear: (c, c0) => c0 - c, linLabel: 'C₀ − C',
    halfLife: (c0, k) => c0 / (2 * k), dHalf: (c0, k) => [1 / (2 * k), -c0 / (2 * k * k)],
  },
  first_order: {
    f: (t, c0, k) => c0 * Math.exp(-k * t),
    linear: (c, c0) => Math.log(c0 / c), linLabel: 'ln(C₀/C)',
    halfLife: (c0, k) => Math.LN2 / k, dHalf: (c0, k) => [0, -Math.LN2 / (k * k)],
  },
  second_order: {
    f: (t, c0, k) => 1 / (1 / c0 + k * t),
    linear: (c, c0) => 1 / c - 1 / c0, linLabel: '1/C − 1/C₀',
    halfLife: (c0, k) => 1 / (k * c0), dHalf: (c0, k) => [-1 / (k * c0 * c0), -1 / (k * k * c0)],
  },
};
export const KINETIC_MODELS = Object.keys(MODELS);

/** Nonlinear fit of one model: { c0, k, cov, residuals, rss, r2, aic, converged }. */
export function fitKineticModel(model, tt, cc, c0Guess) {
  const M = MODELS[model];
  // Starting k from the linear form through the origin.
  const lin = cc.map((c) => M.linear(c, c0Guess));
  let num = 0, den = 0;
  tt.forEach((t, i) => { if (Number.isFinite(lin[i])) { num += t * lin[i]; den += t * t; } });
  const k0 = den > 0 && num > 0 ? num / den : 1 / (Math.max(...tt) || 1);
  const fn = (p) => Float64Array.from(tt, (t, i) => M.f(t, p[0], p[1]) - cc[i]);
  const r = levenbergMarquardt(fn, [c0Guess, k0], { maxIter: 500 });
  const rss = r.chi2, n = tt.length;
  const my = cc.reduce((a, b) => a + b, 0) / n;
  const sst = cc.reduce((a, b) => a + (b - my) ** 2, 0);
  return {
    c0: r.p[0], k: r.p[1], cov: r.cov, residuals: Array.from(r.residuals), rss,
    r2: sst > 0 ? 1 - rss / sst : null,
    aic: n * Math.log(Math.max(rss, 1e-300) / n) + 2 * 2,
    converged: r.converged,
  };
}

export function kineticsFit(series, p, model, op) {
  const diagnostics = [];
  const { t, s, edge } = kineticSignal(series, p, op);
  if (edge.length) diagnostics.push({ severity: 'warn', code: 'SCI_MAXIMUM_AT_EDGE', params: { spectrum: shortList(edge) } });
  const c = concentrations(s, p, op);
  const light = lightPhase(t, c, p.light_on ?? 0, diagnostics);
  if (!light) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: t.filter((v) => v >= (p.light_on ?? 0)).length, required: 3 });
  const { tt, cc, c0 } = light;
  const tu = series.timeUnit;

  const fits = Object.fromEntries(KINETIC_MODELS.map((m) => [m, fitKineticModel(m, tt, cc, c0)]));
  const best = Math.min(...KINETIC_MODELS.map((m) => fits[m].aic));
  const wsum = KINETIC_MODELS.reduce((a, m) => a + Math.exp(-(fits[m].aic - best) / 2), 0);
  const models = KINETIC_MODELS.map((m) => ({
    model: m,
    k_app: estimate(fits[m].k, { stderr: fits[m].cov ? Math.sqrt(fits[m].cov[3]) : null }),
    r2: fits[m].r2,
    aic: fits[m].aic,
    delta_aic: fits[m].aic - best,
    weight: Math.exp(-(fits[m].aic - best) / 2) / wsum,
  }));
  const bestModel = models.find((q) => q.delta_aic === 0).model;

  const F = fits[model], M = MODELS[model];
  const seK = F.cov ? Math.sqrt(F.cov[3]) : null;
  const unitC = p.calibration_slope ? 'concentration' : series.yQuantity;
  let halfSE = null;
  if (F.cov) {
    const [g0, g1] = M.dHalf(F.c0, F.k);
    const v = g0 * g0 * F.cov[0] + g1 * g1 * F.cov[3] + 2 * g0 * g1 * F.cov[1];
    halfSE = v >= 0 ? Math.sqrt(v) : null;
  }

  // Linear form against the measured C₀ (what most papers report).
  const ly = cc.map((v) => M.linear(v, c0));
  const lf = linfit(tt, ly);

  const values = {
    k_app: estimate(F.k, { stderr: seK, unit: rateUnit(tu), method: 'nonlinear least squares' }),
    half_life: estimate(M.halfLife(F.c0, F.k), { stderr: halfSE, unit: tu, method: 'from k (delta method)' }),
    c0: estimate(F.c0, { stderr: F.cov ? Math.sqrt(F.cov[0]) : null, unit: unitC === 'concentration' ? null : unitC, method: 'fitted' }),
    c0_measured: c0,
    r2: F.r2,
    k_app_linear: lf ? estimate(lf.a, { stderr: Math.sqrt(lf.varA), unit: rateUnit(tu), method: `linear: ${M.linLabel} vs t` }) : null,
    intercept_linear: lf ? estimate(lf.b, { stderr: Math.sqrt(lf.varB) }) : null,
    r2_linear: lf ? lf.r2 : null,
    points: tt.length,
    light_on: p.light_on ?? 0,
    best_model: bestModel,
    models,
  };
  if (bestModel !== model && models.find((q) => q.model === model).delta_aic > 2) {
    diagnostics.push({ severity: 'warn', code: 'SCI_OTHER_MODEL_FITS_BETTER', params: { model: bestModel, delta: Math.round(models.find((q) => q.model === model).delta_aic * 10) / 10 } });
  }
  if (!F.converged) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter: 500 } });

  const result = makeResult('kinetics', values, { diagnostics });
  result.residuals = { x: tt, y: F.residuals };
  const tMax = Math.max(...tt);
  result.plot = {
    x: tt, y: ly, xUnit: tu || 'time', yLabel: M.linLabel,
    lines: lf ? [{ name: 'fit', x: [0, tMax], y: [lf.b, lf.a * tMax + lf.b] }] : [],
  };
  return result;
}

export function conversion(series, p) {
  const op = 'kinetics.conversion';
  const diagnostics = [];
  const { t, s, labels, edge } = kineticSignal(series, p, op);
  if (edge.length) diagnostics.push({ severity: 'warn', code: 'SCI_MAXIMUM_AT_EDGE', params: { spectrum: shortList(edge) } });
  const c = concentrations(s, p, op);
  const lightOn = p.light_on ?? 0;
  const light = lightPhase(t, c, lightOn, diagnostics);
  const c0 = light ? light.c0 : c[0];
  const rows = t.map((ti, i) => ({
    label: labels[i], time: ti, phase: ti < lightOn ? 'dark' : 'light',
    signal: s[i], c: c[i], c_c0: c[i] / c0, degradation_pct: (100 * (c0 - c[i])) / c0,
  }));
  const values = { c0, rows };
  const dark = rows.filter((r) => r.phase === 'dark');
  if (dark.length) {
    const ci = dark[0].c;
    values.adsorption_pct = (100 * (ci - c0)) / ci;
    // Equilibrium: the last dark points up to light-on (that point is
    // still measured in the dark).
    const upToOn = rows.filter((r) => r.time <= lightOn + 1e-12);
    if (upToOn.length >= 3) {
      const last = upToOn.slice(-3);
      const f = linfit(last.map((r) => r.time), last.map((r) => r.c));
      if (f) {
        values.dark_slope = estimate(f.a, { stderr: Math.sqrt(f.varA), unit: series.timeUnit ? `1/${series.timeUnit}` : null, method: 'last dark points' });
        const span = last[last.length - 1].time - last[0].time;
        const drift = Math.abs(f.a * span / ci);
        const equilibrated = Math.abs(f.a) <= 2 * Math.sqrt(f.varA) || drift < 0.02;
        values.adsorption_equilibrated = equilibrated;
        if (!equilibrated) diagnostics.push({ severity: 'warn', code: 'SCI_ADSORPTION_NOT_EQUILIBRATED', params: { drift_pct: Math.round(drift * 1000) / 10 } });
      }
    } else diagnostics.push({ severity: 'info', code: 'SCI_DARK_PHASE_SHORT', params: { n: dark.length } });
  }
  const last = rows.filter((r) => r.phase === 'light').at(-1);
  if (last) values.degradation_pct = last.degradation_pct;
  const result = makeResult('kinetics', values, { diagnostics });
  result.plot = { x: rows.map((r) => r.time), y: rows.map((r) => r.c_c0), xUnit: series.timeUnit || 'time', yLabel: 'C/C₀', region: dark.length ? [rows[0].time, lightOn] : null };
  return result;
}

export function langmuirHinshelwood(p) {
  const op = 'kinetics.langmuir_hinshelwood';
  const C = p.c0, R = p.r0;
  if (!Array.isArray(C) || !Array.isArray(R) || C.length !== R.length) throw new ScienceError('SCI_LENGTH_MISMATCH', { op, x: C?.length, y: R?.length });
  if (C.length < 3) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: C.length, required: 3 });
  // Linearized: 1/r = 1/(k_r K) · 1/C + 1/k_r
  const lf = linfit(C.map((v) => 1 / v), R.map((v) => 1 / v));
  const kr0 = lf && lf.b > 0 ? 1 / lf.b : Math.max(...R) * 2;
  const K0 = lf && lf.a > 0 && lf.b > 0 ? lf.b / lf.a : 1 / (C.reduce((a, b) => a + b, 0) / C.length);
  const fn = (q) => Float64Array.from(C, (c, i) => (q[0] * q[1] * c) / (1 + q[1] * c) - R[i]);
  const r = levenbergMarquardt(fn, [kr0, K0], { lower: [0, 0], maxIter: 500 });
  const [kr, K] = r.p;
  const cov = r.cov;
  const se = (i) => (cov ? Math.sqrt(cov[i * 2 + i]) : null);
  let krKse = null;
  if (cov) {
    const v = K * K * cov[0] + kr * kr * cov[3] + 2 * kr * K * cov[1];
    krKse = v >= 0 ? Math.sqrt(v) : null;
  }
  const my = R.reduce((a, b) => a + b, 0) / R.length;
  const sst = R.reduce((a, b) => a + (b - my) ** 2, 0);
  const values = {
    k_r: estimate(kr, { stderr: se(0), method: 'nonlinear least squares' }),
    K: estimate(K, { stderr: se(1), method: 'nonlinear least squares' }),
    k_app_low_c: estimate(kr * K, { stderr: krKse, method: 'k_r·K (low C limit)' }),
    r2: sst > 0 ? 1 - r.chi2 / sst : null,
    k_r_linear: lf && lf.b > 0 ? 1 / lf.b : null,
    K_linear: lf && lf.a > 0 && lf.b > 0 ? lf.b / lf.a : null,
    r2_linear: lf ? lf.r2 : null,
    points: C.length,
  };
  const diagnostics = r.converged ? [] : [{ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter: 500 } }];
  const result = makeResult('kinetics', values, { diagnostics });
  const cMax = Math.max(...C);
  const xs = Array.from({ length: 50 }, (_, i) => (cMax * (i + 1)) / 50);
  result.plot = { x: C, y: R, xUnit: 'C₀', yLabel: 'r₀', lines: [{ name: 'fit', x: xs, y: xs.map((c) => (kr * K * c) / (1 + K * c)) }] };
  result.residuals = { x: C, y: Array.from(r.residuals) };
  return result;
}
