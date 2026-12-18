// ============================================================
// SCIENCE — SERIES — FLUORESCENCE: QUENCHING AND QUANTUM YIELD
// ============================================================
// fluorescence.stern_volmer
//   F₀/F = 1 + K_SV·[Q]. F is one number per spectrum (series/signal.js:
//   the maximum, the area, or the value at one x). F₀ is the mean of the
//   spectra without quencher ([Q] = 0), with its SE from the replicates.
//   [Q] is each spectrum's concentration (row meta `conc`, set per series
//   or in `concentrations`). With two concentrations or more, the line is
//   fitted through F₀/F = 1 (or with a free intercept, reported); with
//   one, K_SV = (F₀/F − 1)/[Q] for each spectrum (a quencher screen).
//   With τ₀ (`lifetime_ns`), k_q = K_SV / τ₀; above ~ 10¹⁰ M⁻¹ s⁻¹ the
//   quenching is faster than diffusion: static (a complex), not dynamic.
//   Upward curvature (Mandel's test) means static and dynamic together.
//   Lakowicz, Principles of Fluorescence Spectroscopy, 3rd ed. (2006), ch. 8.
//
// fluorescence.quantum_yield (relative method)
//   Φ = Φ_ref · (F / F_ref) · (f_ref / f) · (n² / n_ref²), F the integrated
//   emission, f = 1 − 10^(−A) the absorptance at the excitation wavelength
//   (A given per spectrum), n the refractive index of each solvent.
//   Würth, Grabolle, Pauli, Spieles & Resch-Genger, Nat. Protoc. 8, 1535
//   (2013); Brouwer, Pure Appl. Chem. 83, 2213 (2011).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { mean, std } from '../core/stats.js';
import { fSurvival } from '../core/distributions.js';
import { estimate, makeResult } from '../model/result.js';
import { signalReader, shortList } from './signal.js';
import { weightedLine, mandelTest, quadraticFit } from './calibration.js';
import { levenbergMarquardt } from '../core/lm.js';
import { linfit } from '../core/linfit.js';

const MOLAR = { 'mol/L': 1, 'mmol/L': 1e-3, 'µmol/L': 1e-6 };
const DIFFUSION_LIMIT = 2e10; // M⁻¹ s⁻¹, water at 25 °C (≈ 7×10⁹; up to 2×10¹⁰ with charges)
const round3 = (v) => Number(Number(v).toPrecision(3));

/** Quadratic coefficient d of y = a + b·c + d·c² (least squares), or 0. */
function quadraticTerm(c, y) {
  const S = [0, 0, 0, 0, 0], T = [0, 0, 0];
  c.forEach((v, i) => { let p = 1; for (let k = 0; k < 5; k++) { S[k] += p; if (k < 3) T[k] += p * y[i]; p *= v; } });
  const M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  if (!D) return 0;
  return det(M.map((row, i) => [row[0], row[1], T[i]])) / D;
}

/**
 * Lack of fit against replicates: do the concentration means stray from
 * the line more than the replicates stray from their means? F test of
 * lack-of-fit over pure error; the concentration that strays most, as a
 * fraction of the line. Null without replicates or spare concentrations.
 */
function lackOfFit(c, y, lineAt, nParams) {
  const groups = new Map();
  c.forEach((v, i) => { if (!groups.has(v)) groups.set(v, []); groups.get(v).push(y[i]); });
  const m = groups.size, n = c.length;
  const dfPe = n - m, dfLof = m - nParams;
  if (dfPe < 1 || dfLof < 1) return null;
  let ssPe = 0, ssLof = 0, worst = null;
  for (const [cv, ys] of groups) {
    const mu = mean(ys), fit = lineAt(cv);
    for (const v of ys) ssPe += (v - mu) ** 2;
    ssLof += ys.length * (mu - fit) ** 2;
    const dev = (mu - fit) / fit;
    if (!worst || Math.abs(dev) > Math.abs(worst.dev)) worst = { c: cv, dev };
  }
  const F = ssPe > 0 ? (ssLof / dfLof) / (ssPe / dfPe) : Infinity;
  return { F, p: Number.isFinite(F) ? fSurvival(F, dfLof, dfPe) : 0, worst };
}

/** Concentration of row i: its meta, or the i-th of `concentrations`. */
function concOf(series, p, i) {
  const c = series.rows[i]?.conc;
  if (c !== undefined && c !== null && Number.isFinite(Number(c))) return Number(c);
  const list = p.concentrations;
  return Array.isArray(list) && Number.isFinite(list[i]) ? list[i] : null;
}

export function sternVolmer(series, p = {}) {
  const op = 'fluorescence.stern_volmer';
  const read = signalReader(series.x, { signal: p.signal ?? 'max', at: p.at, range: p.range }, op, series.Y);
  const diagnostics = [];
  const rows = series.Y.map((y, i) => {
    const r = read(y);
    return { i, label: series.rows[i]?.label ?? i + 1, c: concOf(series, p, i), F: r.s, edge: r.edge };
  });
  const edges = rows.filter((r) => r.edge).map((r) => r.label);
  if (edges.length) diagnostics.push({ severity: 'warn', code: 'SCI_MAXIMUM_AT_EDGE', params: { spectrum: shortList(edges) } });

  const blank = rows.filter((r) => r.c === 0 && Number.isFinite(r.F));
  if (!blank.length) throw new ScienceError('SCI_SV_NO_BLANK', { op });
  const F0 = mean(blank.map((r) => r.F));
  const F0se = blank.length > 1 ? std(blank.map((r) => r.F)) / Math.sqrt(blank.length) : null;
  if (blank.length === 1) diagnostics.push({ severity: 'info', code: 'SCI_SV_ONE_BLANK', params: {} });

  const pts = rows.filter((r) => r.c > 0 && Number.isFinite(r.F) && r.F > 0);
  const missing = rows.filter((r) => r.c === null).map((r) => r.label);
  if (missing.length) diagnostics.push({ severity: 'info', code: 'SCI_SV_NO_CONC', params: { spectrum: shortList(missing) } });
  if (!pts.length) throw new ScienceError('SCI_STANDARDS_REQUIRED', { op, n: 0, required: 1 });

  const cu = series.concUnit || null;
  const perC = cu ? `L/${cu.split('/')[0]}` : null;
  const table = pts.map((r) => {
    const y = F0 / r.F;
    return {
      label: r.label, c: r.c, signal: r.F,
      f0_over_f: y, f0_over_f_se: F0se === null ? null : (y * F0se) / F0,
      k_sv_point: (y - 1) / r.c,
    };
  });
  const values = { f0: estimate(F0, { stderr: F0se, unit: p.signal === 'area' ? null : series.yQuantity, method: `mean of ${blank.length} spectrum(s) without quencher` }) };

  const concs = [...new Set(pts.map((r) => r.c))];
  let K = null, Kse = null, plotLine = null;
  if (concs.length >= 2) {
    const c = pts.map((r) => r.c), y = table.map((r) => r.f0_over_f), w = c.map(() => 1);
    const free = weightedLine(c, y, w);
    const one = weightedLine(c, y.map((v) => v - 1), w, { throughOrigin: true });
    const useOne = p.through_one ?? true;
    K = useOne ? one.m : free.m;
    // F₀ divides every point: its error moves them all together, which the
    // line's scatter does not see. Added by the delta method; with one
    // blank, its error is the signal's own scatter, read from the
    // residuals (dF = −r·F/y).
    const sF0 = (() => {
      if (F0se !== null) return F0se;
      const line = useOne ? (cv) => 1 + K * cv : (cv) => free.b + free.m * cv;
      const dF = pts.map((r, k) => ((y[k] - line(c[k])) * r.F) / y[k]);
      const dof = dF.length - (useOne ? 1 : 2);
      return dof > 0 ? Math.sqrt(dF.reduce((a, v) => a + v * v, 0) / dof / blank.length) : null;
    })();
    const sumC2 = c.reduce((a, v) => a + v * v, 0);
    const dKdlnF0 = useOne ? c.reduce((a, v, k) => a + v * y[k], 0) / sumC2 : free.m;
    const varF0 = sF0 === null ? 0 : (dKdlnF0 * sF0 / F0) ** 2;
    Kse = Math.sqrt((useOne ? one.varM : free.varM) + varF0);
    values.k_sv = estimate(K, { stderr: Kse, unit: perC, method: useOne ? 'F₀/F = 1 + K·[Q], least squares through 1' : 'F₀/F = b + K·[Q], least squares' });
    values.intercept = estimate(free.b, { stderr: Math.sqrt(free.varB), method: 'free intercept (ideally 1)' });
    values.r2 = useOne ? one.r2 : free.r2;
    values.n = c.length;
    if (Math.abs(free.b - 1) > 3 * Math.sqrt(free.varB) && free.varB > 0) {
      diagnostics.push({ severity: 'warn', code: 'SCI_SV_INTERCEPT', params: { value: round3(free.b) } });
    }
    // Curved: significant (Mandel) and upward by more than 2 % at the top
    // concentration — noise alone passes the test one time in twenty.
    // A curve needs three concentrations; with two, a quadratic is not defined.
    // Bending down: part of the fluorophore out of the quencher's reach
    // (Lehrer), or the top concentrations saturating.
    const mt = concs.length >= 3 ? mandelTest(c, y, w) : null;
    const cmax = Math.max(...c);
    if (mt) {
      values.mandel_p = mt.p;
      const bend = (quadraticTerm(c, y) * cmax * cmax) / (1 + K * cmax);
      if (mt.p < 0.05 && bend > 0.02) diagnostics.push({ severity: 'warn', code: 'SCI_SV_CURVED', params: { p: round3(mt.p) } });
      if (mt.p < 0.05 && bend < -0.02) diagnostics.push({ severity: 'warn', code: 'SCI_SV_CURVED_DOWN', params: { p: round3(mt.p) } });
    }
    // With replicates: the means stray from the line far beyond the
    // replicates' own scatter (a concentration made wrong, or no line at all).
    // When the curve is already reported, measure against the curve, so the
    // warning only says what the curve does not explain.
    const curved = diagnostics.some((d) => d.code === 'SCI_SV_CURVED' || d.code === 'SCI_SV_CURVED_DOWN');
    // The concentration named is the one farthest from the line, which is
    // what the eye checks on the plot.
    const lineAt = useOne ? (cv) => 1 + K * cv : (cv) => free.b + free.m * cv;
    const quad = curved ? quadraticFit(c, y, w) : null;
    const lof = concs.length >= 3 ? lackOfFit(c, y, quad ? quad.f : lineAt, quad ? 3 : useOne ? 1 : 2) : null;
    if (lof) {
      values.lack_of_fit_p = lof.p;
      const worst = quad ? lackOfFit(c, y, lineAt, useOne ? 1 : 2)?.worst ?? lof.worst : lof.worst;
      if (lof.p < 0.01 && Math.abs(worst.dev) > 0.05) {
        diagnostics.push({ severity: 'warn', code: 'SCI_SV_LACK_OF_FIT', params: { p: round3(lof.p), c: worst.c, pct: Math.round(100 * worst.dev) } });
      }
    }
    plotLine = { name: 'fit', x: [0, cmax], y: useOne ? [1, 1 + K * cmax] : [free.b, free.b + free.m * cmax] };
  } else {
    // One concentration: K from each spectrum, then their mean.
    const ks = table.map((r) => r.k_sv_point);
    K = mean(ks);
    Kse = ks.length > 1 ? std(ks) / Math.sqrt(ks.length) : null;
    values.k_sv = estimate(K, { stderr: Kse, unit: perC, method: `(F₀/F − 1)/[Q] at one concentration, mean of ${ks.length}` });
    diagnostics.push({ severity: 'info', code: 'SCI_SV_SINGLE_POINT', params: {} });
  }

  // Nothing measurably quenches: K within two standard errors of zero, or
  // F₀/F changing by less than 2 % at the highest concentration. Emission
  // that grows with [Q] is not quenching at all.
  const top = Math.max(...pts.map((r) => r.c));
  const small = Math.abs(K) * top < 0.02 || (Kse !== null && Math.abs(K) < 2 * Kse);
  if (small) diagnostics.push({ severity: 'info', code: 'SCI_SV_NO_QUENCHING', params: { k: round3(K), se: round3(Kse ?? 0) } });
  else if (K < 0) diagnostics.push({ severity: 'warn', code: 'SCI_SV_NEGATIVE', params: { pct: round3(-100 * K * top) } });
  if (p.lifetime_ns > 0) {
    if (cu && MOLAR[cu]) {
      const KM = K / MOLAR[cu];
      const kq = KM / (p.lifetime_ns * 1e-9);
      values.k_q = estimate(kq, { stderr: Kse === null ? null : (kq * Kse) / K, unit: 'L·mol⁻¹·s⁻¹', method: `K_SV / τ₀, τ₀ = ${p.lifetime_ns} ns` });
      if (kq > DIFFUSION_LIMIT) diagnostics.push({ severity: 'warn', code: 'SCI_SV_ABOVE_DIFFUSION', params: { kq: round3(kq) } });
    } else {
      diagnostics.push({ severity: 'info', code: 'SCI_SV_KQ_NEEDS_MOLAR', params: { unit: cu || '—' } });
    }
  }
  values.points = table;
  const result = makeResult('table', values, { diagnostics });
  result.plot = {
    x: table.map((r) => r.c), y: table.map((r) => r.f0_over_f), xUnit: cu || 'unknown', yLabel: 'F₀/F', points: true,
    lines: plotLine ? [plotLine] : [],
  };
  return result;
}

export function relativeQuantumYield(series, p = {}) {
  const op = 'fluorescence.quantum_yield';
  const n = series.Y.length;
  if (n < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n, required: 2 });
  const ref = (p.reference ?? 1) - 1;
  if (!(ref >= 0 && ref < n)) throw new ScienceError('SCI_OUT_OF_RANGE', { op, value: p.reference, from: 1, to: n });
  if (!(p.reference_qy > 0 && p.reference_qy <= 1)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'reference_qy' });
  const A = p.absorbance;
  if (!Array.isArray(A) || A.length < n || A.slice(0, n).some((v) => !Number.isFinite(v) || v <= 0)) {
    throw new ScienceError('SCI_QY_ABSORBANCES', { op, n });
  }
  const read = signalReader(series.x, { signal: 'area', range: p.range }, op, series.Y);
  const F = series.Y.map((y) => read(y).s);
  const diagnostics = [];
  const high = A.slice(0, n).map((v, i) => (v > 0.1 ? series.rows[i]?.label ?? i + 1 : null)).filter((v) => v !== null);
  if (high.length) diagnostics.push({ severity: 'warn', code: 'SCI_QY_HIGH_ABSORBANCE', params: { spectrum: shortList(high) } });
  const f = A.map((a) => 1 - 10 ** -a);
  const nS = p.n_sample ?? 1.333, nR = p.n_reference ?? nS;
  const refSe = p.reference_qy_se ?? null;
  const rows = [];
  for (let i = 0; i < n; i++) {
    if (i === ref) continue;
    const phi = p.reference_qy * (F[i] / F[ref]) * (f[ref] / f[i]) * ((nS * nS) / (nR * nR));
    rows.push({ label: series.rows[i]?.label ?? i + 1, absorbance: A[i], integrated: F[i], quantum_yield: phi, quantum_yield_se: refSe === null ? null : (phi * refSe) / p.reference_qy });
  }
  const values = {
    reference: series.rows[ref]?.label ?? ref + 1,
    reference_qy: estimate(p.reference_qy, { stderr: refSe, method: 'given (literature)' }),
    samples: rows,
  };
  if (rows.length === 1) values.quantum_yield = estimate(rows[0].quantum_yield, { stderr: rows[0].quantum_yield_se, method: 'relative to the reference: Φ_ref·(F/F_ref)·(f_ref/f)·(n²/n_ref²), f = 1 − 10^−A' });
  return makeResult('table', values, { diagnostics });
}

// ── fluorescence.thermal_quenching ──────────────────────────
//
// Emission against temperature: I(T) = I₀ / (1 + Σ Aᵢ·exp(−Eᵢ/kT)), one
// non-radiative channel (or two) thermally activated over a barrier Eᵢ
// (Bebb & Williams, Semicond. Semimet. 8, 181 (1972); Leroux et al., J.
// Appl. Phys. 86, 3721 (1999) for two). Least squares on I, the start
// from the Arrhenius line ln(I₀/I − 1) = ln A − E/kT.

const KB_EV = 8.617333262e-5;

/** Kelvin from a number in `unit`. */
const toKelvin = (v, unit) => (unit === '°C' || unit === 'C' ? v + 273.15 : v);

/** Temperature of curve i (K): `temperatures`, else its meta, else its name (“300K”, “T=10 K”, “25 °C”). */
function tempOf(series, p, i) {
  const list = p.temperatures;
  if (Array.isArray(list) && Number.isFinite(list[i])) return toKelvin(list[i], p.temperature_unit ?? 'K');
  const meta = series.rows[i]?.temp;
  if (Number.isFinite(Number(meta)) && meta !== null && meta !== '') return toKelvin(Number(meta), series.tempUnit || 'K');
  const m = String(series.rows[i]?.label ?? '').match(/(-?\d+(?:[.,]\d+)?)\s*(K|°C|ºC)(?![a-zA-Z])/);
  return m ? toKelvin(Number(m[1].replace(',', '.')), m[2] === 'K' ? 'K' : '°C') : null;
}

function quenchModel(T, q, channels) {
  let s = 1;
  for (let c = 0; c < channels; c++) s += Math.exp(q[1 + 2 * c] - q[2 + 2 * c] / (KB_EV * T));
  return q[0] / s;
}

export function fitQuenching(T, I, channels, start) {
  // Fitted in units of the same size (I / I_max, E in meV): the damping
  // of the solver is set from the largest curvature, and with I ~ 10⁶
  // against E ~ 0.01 eV the other parameters would barely move.
  const k = 1 + 2 * channels;
  const S = Math.max(...I.map(Math.abs)) || 1;
  const scale = [S, ...Array(channels).fill(0).flatMap(() => [1, 1e-3])];
  const z0 = start.slice(0, k).map((v, a) => v / scale[a]);
  const lower = [0, ...Array(channels).fill(0).flatMap(() => [-20, 0.1])];
  const upper = [Infinity, ...Array(channels).fill(0).flatMap(() => [80, 3000])];
  const back = (z) => Array.from(z, (v, a) => v * scale[a]);
  const fn = (z) => { const q = back(z); return Float64Array.from(T, (t, i) => (quenchModel(t, q, channels) - I[i]) / S); };
  const r = levenbergMarquardt(fn, z0.map((v, a) => Math.min(Math.max(v, lower[a]), upper[a])), { lower, upper, maxIter: 500 });
  const cov = r.cov ? Float64Array.from(r.cov, (v, idx) => v * scale[Math.floor(idx / k)] * scale[idx % k]) : null;
  return { q: back(r.p), cov, ssr: r.chi2 * S * S, converged: r.converged };
}

/**
 * Two channels, from the one-channel fit: the second barrier tried below
 * and above the first, and from the one-channel solution itself (a
 * vanishing second channel), so two never fits worse than one.
 */
function fitTwoChannels(T, I, one) {
  const [I0, lnA, E] = one.q;
  const starts = [[I0, lnA, E, -15, E * 3]];
  for (const f of [0.1, 0.25, 0.5, 2, 4, 8]) for (const a2 of [0.3, 1, 2]) starts.push([I0 * 1.05, lnA, E, f < 1 ? lnA * a2 * 0.5 : lnA * a2 + Math.log(f) * 2, E * f]);
  return starts.map((st) => fitQuenching(T, I, 2, st)).reduce((a, b) => (b.ssr < a.ssr ? b : a));
}

export function thermalQuenching(series, p = {}) {
  const op = 'fluorescence.thermal_quenching';
  const read = signalReader(series.x, { signal: p.signal ?? 'area', at: p.at, range: p.range }, op, series.Y);
  const diagnostics = [];
  const rows = series.Y.map((y, i) => {
    const r = read(y);
    return { label: series.rows[i]?.label ?? i + 1, temperature: tempOf(series, p, i), signal: r.s, edge: r.edge };
  });
  const noT = rows.filter((r) => !Number.isFinite(r.temperature)).map((r) => r.label);
  if (noT.length === rows.length) throw new ScienceError('SCI_TQ_NO_TEMPERATURES', { op });
  if (noT.length) diagnostics.push({ severity: 'warn', code: 'SCI_TQ_NO_TEMPERATURE', params: { spectrum: shortList(noT) } });
  const edges = rows.filter((r) => r.edge).map((r) => r.label);
  if (edges.length && p.signal === 'max') diagnostics.push({ severity: 'warn', code: 'SCI_MAXIMUM_AT_EDGE', params: { spectrum: shortList(edges) } });
  const pts = rows.filter((r) => Number.isFinite(r.temperature) && r.temperature > 0 && Number.isFinite(r.signal) && r.signal > 0)
    .sort((a, b) => a.temperature - b.temperature);
  const channels = p.channels === 2 ? 2 : 1;
  const need = 2 + 2 * channels;
  if (pts.length < need) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: pts.length, required: need });
  const T = pts.map((r) => r.temperature), I = pts.map((r) => r.signal);

  // Intensity that grows with temperature (negative thermal quenching, or
  // a level being filled): the model assumes I₀ at the coldest point.
  const iMax = I.indexOf(Math.max(...I));
  if (iMax > 0 && I[iMax] > 1.1 * I[0]) diagnostics.push({ severity: 'warn', code: 'SCI_TQ_RISES', params: { at: round3(T[iMax]) } });
  const drop = I[I.length - 1] / Math.max(...I);
  if (drop > 0.8) diagnostics.push({ severity: 'warn', code: 'SCI_TQ_SMALL_DROP', params: { pct: Math.round(100 * (1 - drop)) } });

  // Start: I₀ from the coldest points, then the Arrhenius line.
  const I0 = Math.max(...I.slice(0, Math.max(2, Math.ceil(I.length / 5))));
  const ax = [], ay = [];
  T.forEach((t, i) => { const z = I0 / I[i] - 1; if (z > 0.05) { ax.push(1 / (KB_EV * t)); ay.push(Math.log(z)); } });
  const line = ax.length >= 3 ? linfit(ax, ay) : null;
  const E1 = line && line.a < 0 ? -line.a : 0.05;
  const lnA1 = line ? line.b : 3;
  const one = fitQuenching(T, I, 1, [I0, lnA1, E1]);
  let fit = one;
  if (channels === 2) {
    // A second, shallower channel: the low-temperature drop.
    fit = fitTwoChannels(T, I, one);
    // The shallower barrier first (it acts at low temperature).
    if (fit.q[4] < fit.q[2]) {
      const perm = [0, 3, 4, 1, 2];
      const q = perm.map((a) => fit.q[a]);
      const cov = fit.cov ? Float64Array.from({ length: 25 }, (_, idx) => fit.cov[perm[Math.floor(idx / 5)] * 5 + perm[idx % 5]]) : null;
      fit = { ...fit, q, cov };
    }
  }
  const se = (k) => (fit.cov ? Math.sqrt(fit.cov[k * (1 + 2 * channels) + k]) : null);
  const n = T.length, kpar = 1 + 2 * channels;
  const mI = mean(I);
  const ssTot = I.reduce((a, v) => a + (v - mI) ** 2, 0);
  const meV = (e) => 1000 * e;
  const values = {
    intensity_0: estimate(fit.q[0], { stderr: se(0), method: `I(T) = I₀ / (1 + ${channels === 2 ? 'A₁e^(−E₁/kT) + A₂e^(−E₂/kT)' : 'A·e^(−Eₐ/kT)'}), least squares` }),
    activation_energy: estimate(meV(fit.q[2]), { stderr: se(2) === null ? null : meV(se(2)), unit: 'meV', method: 'barrier of the non-radiative channel' }),
    prefactor: estimate(Math.exp(fit.q[1]), { stderr: se(1) === null ? null : Math.exp(fit.q[1]) * se(1), method: 'A (ratio of non-radiative to radiative rates)' }),
  };
  if (channels === 2) {
    values.activation_energy_2 = estimate(meV(fit.q[4]), { stderr: se(4) === null ? null : meV(se(4)), unit: 'meV', method: 'second channel' });
    values.prefactor_2 = estimate(Math.exp(fit.q[3]), { stderr: se(3) === null ? null : Math.exp(fit.q[3]) * se(3), method: 'second channel' });
  } else if (fit.q[1] > 0) {
    // Where half the emission is lost: A·exp(−E/kT½) = 1.
    const th = fit.q[2] / (KB_EV * fit.q[1]);
    let thSe = null;
    if (fit.cov) {
      const k3 = 3, dE = 1 / (KB_EV * fit.q[1]), dL = -th / fit.q[1];
      const v = dE * dE * fit.cov[2 * k3 + 2] + dL * dL * fit.cov[1 * k3 + 1] + 2 * dE * dL * fit.cov[1 * k3 + 2];
      thSe = v >= 0 ? Math.sqrt(v) : null;
    }
    values.t_half = estimate(th, { stderr: thSe, unit: 'K', method: 'T½ = Eₐ / (k ln A)' });
  }
  values.r2 = ssTot > 0 ? 1 - fit.ssr / ssTot : null;
  if (values.r2 !== null && values.r2 < 0.95) diagnostics.push({ severity: 'warn', code: 'SCI_TQ_POOR_FIT', params: { r2: round3(values.r2) } });
  values.points = pts.map((r, i) => ({ label: r.label, temperature: r.temperature, signal: r.signal, fit: quenchModel(r.temperature, fit.q, channels), relative: r.signal / fit.q[0], residual: I[i] - quenchModel(r.temperature, fit.q, channels) }));

  // One channel, enough points: is a second one called for? (F test)
  if (channels === 1 && n >= 7) {
    const two = fitTwoChannels(T, I, one);
    // Said only when it is a real second barrier: clearly another energy,
    // at least 30 % less residual, and F-test p < 0.001 (smoothed spectra
    // make neighbouring residuals alike, so the F test alone is too eager).
    const [ea, eb] = [two.q[2], two.q[4]].sort((x, y) => x - y);
    if (two.ssr < 0.7 * one.ssr && eb > 1.5 * ea) {
      const F = ((one.ssr - two.ssr) / 2) / (two.ssr / (n - 5));
      const pv = fSurvival(F, 2, n - 5);
      if (pv < 0.001) diagnostics.push({ severity: 'info', code: 'SCI_TQ_SECOND_CHANNEL', params: { p: Number(pv.toPrecision(2)), e2: Math.round(meV(Math.min(two.q[2], two.q[4]))) } });
    }
  }
  if (se(2) !== null && se(2) > 0.5 * fit.q[2]) diagnostics.push({ severity: 'warn', code: 'SCI_TQ_UNCERTAIN', params: {} });
  if (!fit.converged) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: {} });

  const result = makeResult('fit', values, { diagnostics });
  const t0 = Math.min(...T), t1 = Math.max(...T);
  const cx = Array.from({ length: 81 }, (_, k) => t0 + ((t1 - t0) * k) / 80);
  result.plot = {
    x: T, y: I.map((v) => v / fit.q[0]), xUnit: 'K', yLabel: 'I / I₀', points: true,
    lines: [{ name: 'fit', x: cx, y: cx.map((t) => quenchModel(t, fit.q, channels) / fit.q[0]) }],
  };
  return result;
}
