// ============================================================
// SCIENCE — SERIES — CALIBRATION (docs/science/calibration.md)
// ============================================================
// Standards are the spectra of the series with a known concentration
// (row meta `conc`); the other spectra are unknowns. Each spectrum is
// reduced to one signal (signal.js: at_x | max | area).
//
// Line: signal = m·C + b by (weighted) least squares, or m·C through
// the origin. Weights (`weighting`) are normalised to mean 1, so s_y/x
// keeps its meaning:
//   none        all 1
//   1/x, 1/x2   variance grows with C (a standard at C = 0 is refused)
//   replicates  1/s² of the replicates of each concentration
// Parameter covariance as in Miller & Miller §5.4–5.10 (same numbers as
// scipy curve_fit with sigma = 1/√w, absolute_sigma = False).
//
// Statistics reported with the line:
//   intercept test   t = b / SE(b), two-sided; with through_origin the
//                    user is warned when the intercept is significant
//   Mandel test      linear vs quadratic, F = (SS_lin − SS_quad)/s²_quad,
//                    (1, n − 3) degrees of freedom
//   bands            confidence band of the line and prediction band of
//                    a new single measurement, t(0.975, df)
// Figures of merit (ICH Q2(R2)): LOD = 3.3·σ/m, LOQ = 10·σ/m with
// σ = s_y/x (or the SD of ≥ 3 blanks at C = 0); upper linear limit =
// highest standard for which Mandel's test is still passed.
// Inverse: x₀ = (y₀ − b)/m with
//   var(x₀) = [s²/w₀ + var(b) + x₀²·var(m) + 2x₀·cov(b,m)] / m²,
// which for unweighted fits is Miller & Miller's
//   s(x₀) = (s/m)·√(1 + 1/n + (y₀ − ȳ)²/(m²·Sxx)).
//
// CLS (calibration.cls): mixture(x) = Σ cⱼ·pureⱼ(x) [+ offset], solved
// over the whole grid by least squares; c ± SE from s²(KᵀK)⁻¹. Pure
// spectra are chosen by number; with their concentration known, the
// coefficients become concentrations.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { mean, std, noiseSigma } from '../core/stats.js';
import { lstsq, covarianceFromJacobian } from '../core/linalg/qr.js';
import { tQuantile, tTwoSided, fSurvival } from '../core/distributions.js';
import { estimate, makeResult } from '../model/result.js';
import { signalReader, edgeDiagnostic, shortList } from './signal.js';

const ALPHA = 0.05;
const T975 = (df) => tQuantile(1 - ALPHA / 2, df);
const MOLAR = { 'mol/L': 1, 'mmol/L': 1e-3, 'µmol/L': 1e-6 };
/** Unit of the slope (signal per concentration): mg/L → L/mg. */
const perConc = (cu) => {
  if (!cu) return null;
  const m = cu.match(/^(.+)\/L$/);
  return m ? `L/${m[1]}` : `1/${cu}`;
};

const hasConc = (r) => r && r.conc !== undefined && r.conc !== null && Number.isFinite(Number(r.conc));

/** Signals of every row: { s[], edge[], labels[] }. */
function readAll(series, p, op) {
  const read = signalReader(series.x, p, op, series.Y);
  const s = [], edge = [], labels = [];
  series.Y.forEach((y, i) => {
    const r = read(y);
    s.push(r.s);
    labels.push(series.rows[i].label ?? i + 1);
    if (r.edge) edge.push(labels[i]);
  });
  return { s, edge, labels };
}

/** Standards (rows with a concentration), sorted by concentration. */
function standards(series, all, op, required = 3) {
  const idx = series.rows.map((r, i) => i).filter((i) => hasConc(series.rows[i]) && Number.isFinite(all.s[i]));
  if (idx.length < required) {
    throw new ScienceError('SCI_STANDARDS_REQUIRED', { op, n: idx.length, required });
  }
  idx.sort((a, b) => Number(series.rows[a].conc) - Number(series.rows[b].conc));
  return {
    idx,
    c: idx.map((i) => Number(series.rows[i].conc)),
    s: idx.map((i) => all.s[i]),
    labels: idx.map((i) => all.labels[i]),
  };
}

/** Groups of equal concentration: [[k…]] indices into c. */
function replicateGroups(c) {
  const groups = [];
  c.forEach((v, k) => {
    const g = groups.find((q) => Math.abs(c[q[0]] - v) <= 1e-12 * Math.max(1, Math.abs(v)));
    if (g) g.push(k); else groups.push([k]);
  });
  return groups;
}

/**
 * Weights (mean 1) and w(c) for a new point.
 * @returns {{ w: number[], at: (c:number) => number }}
 */
export function calibrationWeights(c, s, weighting, op) {
  const n = c.length;
  let raw, at;
  if (weighting === 'none') {
    return { w: c.map(() => 1), at: () => 1 };
  } else if (weighting === '1/x' || weighting === '1/x2') {
    const pw = weighting === '1/x' ? 1 : 2;
    if (c.some((v) => !(v > 0))) throw new ScienceError('SCI_WEIGHT_AT_ZERO', { op, weighting });
    raw = c.map((v) => 1 / v ** pw);
    const k = n / raw.reduce((a, b) => a + b, 0);
    at = (v) => (v > 0 ? k / v ** pw : Infinity);
    return { w: raw.map((v) => v * k), at };
  } else if (weighting === 'replicates') {
    const groups = replicateGroups(c);
    if (groups.some((g) => g.length < 2)) throw new ScienceError('SCI_REPLICATES_REQUIRED', { op });
    raw = new Array(n);
    const gw = groups.map((g) => {
      const sd = std(g.map((k) => s[k]));
      if (!(sd > 0)) throw new ScienceError('SCI_REPLICATES_REQUIRED', { op });
      return 1 / (sd * sd);
    });
    groups.forEach((g, j) => g.forEach((k) => { raw[k] = gw[j]; }));
    const k = n / raw.reduce((a, b) => a + b, 0);
    const centres = groups.map((g) => c[g[0]]);
    at = (v) => {
      let best = 0;
      centres.forEach((cc, j) => { if (Math.abs(cc - v) < Math.abs(centres[best] - v)) best = j; });
      return gw[best] * k;
    };
    return { w: raw.map((v) => v * k), at };
  }
  throw new ScienceError('SCI_BAD_PARAM', { op, param: 'weighting', value: weighting });
}

/** Weighted straight line (or through the origin). */
export function weightedLine(x, y, w, { throughOrigin = false } = {}) {
  const n = x.length;
  const W = w.reduce((a, b) => a + b, 0);
  let m, b, Sxx, xw, yw;
  if (throughOrigin) {
    let sxy = 0; Sxx = 0;
    for (let i = 0; i < n; i++) { sxy += w[i] * x[i] * y[i]; Sxx += w[i] * x[i] * x[i]; }
    m = sxy / Sxx; b = 0; xw = 0; yw = 0;
  } else {
    xw = 0; yw = 0;
    for (let i = 0; i < n; i++) { xw += w[i] * x[i]; yw += w[i] * y[i]; }
    xw /= W; yw /= W;
    let sxy = 0; Sxx = 0;
    for (let i = 0; i < n; i++) { Sxx += w[i] * (x[i] - xw) ** 2; sxy += w[i] * (x[i] - xw) * (y[i] - yw); }
    m = sxy / Sxx; b = yw - m * xw;
  }
  const residuals = x.map((v, i) => y[i] - (m * v + b));
  const df = n - (throughOrigin ? 1 : 2);
  const ssr = residuals.reduce((a, e, i) => a + w[i] * e * e, 0);
  const s2 = ssr / df;
  const varM = s2 / Sxx;
  const varB = throughOrigin ? 0 : s2 * (1 / W + (xw * xw) / Sxx);
  const covMB = throughOrigin ? 0 : (-xw * s2) / Sxx;
  const ym = mean(y);
  const syy = y.reduce((a, v) => a + (v - ym) ** 2, 0);
  const ss = residuals.reduce((a, e) => a + e * e, 0);
  return { m, b, varM, varB, covMB, s: Math.sqrt(s2), df, n, W, Sxx, xw, yw, residuals, ssr, r2: syy > 0 ? 1 - ss / syy : 1, throughOrigin };
}

/** Weighted quadratic fit: residual sum of squares (weighted). */
function quadraticSS(x, y, w) {
  const n = x.length;
  const A = new Float64Array(n * 3), bb = new Float64Array(n);
  const xm = mean(x), sc = Math.max(...x.map((v) => Math.abs(v - xm))) || 1;
  for (let i = 0; i < n; i++) {
    const sw = Math.sqrt(w[i]), u = (x[i] - xm) / sc;
    A[i * 3] = sw; A[i * 3 + 1] = sw * u; A[i * 3 + 2] = sw * u * u; bb[i] = sw * y[i];
  }
  const p = lstsq(A, n, 3, bb);
  let ss = 0;
  for (let i = 0; i < n; i++) {
    const u = (x[i] - xm) / sc;
    ss += w[i] * (y[i] - (p[0] + p[1] * u + p[2] * u * u)) ** 2;
  }
  return ss;
}

/** Mandel's fitting test (linear vs quadratic): { F, p } or null (n < 4). */
export function mandelTest(x, y, w) {
  const n = x.length;
  if (n < 4) return null;
  const lin = weightedLine(x, y, w);
  const ssq = quadraticSS(x, y, w);
  const s2q = ssq / (n - 3);
  const F = s2q > 0 ? (lin.ssr - ssq) / s2q : Infinity;
  return { F: Math.max(F, 0), p: Number.isFinite(F) ? fSurvival(Math.max(F, 0), 1, n - 3) : 0 };
}

/** Prediction of x₀ from a mean signal y₀ of k replicates. */
export function inversePredict(line, y0, { k = 1, w0 = 1 } = {}) {
  const x0 = (y0 - line.b) / line.m;
  const v = ((line.s * line.s) / (k * w0) + line.varB + x0 * x0 * line.varM + 2 * x0 * line.covMB) / (line.m * line.m);
  return { x0, se: Math.sqrt(Math.max(v, 0)) };
}

/** Everything the calibration ops share. */
function calibrate(series, p, op) {
  const all = readAll(series, p, op);
  const st = standards(series, all, op, p.through_origin ? 2 : 3);
  const weighting = p.weighting || 'none';
  const { w, at } = calibrationWeights(st.c, st.s, weighting, op);
  const line = weightedLine(st.c, st.s, w, { throughOrigin: !!p.through_origin });
  if (!(line.m !== 0 && Number.isFinite(line.m))) throw new ScienceError('SCI_ZERO_SLOPE', { op });
  const diagnostics = [];
  const edge = edgeDiagnostic(st.labels.filter((l) => all.edge.includes(l)));
  if (edge) diagnostics.push(edge);
  return { all, st, w, at, line, weighting, diagnostics };
}

const concUnit = (series) => series.concUnit || null;
const signalUnit = (series, p) => (p.signal === 'area' ? null : series.yQuantity);

/** Line values shared by linear/weighted. */
function lineValues(series, p, cal) {
  const { line, st, w } = cal;
  const cu = concUnit(series);
  const t = T975(line.df);
  const values = {
    slope: estimate(line.m, { stderr: Math.sqrt(line.varM), unit: perConc(cu), method: cal.weighting === 'none' ? 'least squares' : `weighted least squares (${cal.weighting})` }),
    intercept: line.throughOrigin ? 0 : estimate(line.b, { stderr: Math.sqrt(line.varB), method: 'least squares' }),
    r2: line.r2,
    s_yx: line.s,
    n: line.n,
    weighting: cal.weighting,
  };
  if (!line.throughOrigin) {
    const tb = line.b / Math.sqrt(line.varB);
    values.intercept_p = tTwoSided(tb, line.df);
  }
  // Molar absorptivity ε = m / l (absorbance against concentration).
  if (series.yQuantity === 'absorbance' && p.signal !== 'area' && cu) {
    const l = p.path_length ?? 1;
    if (MOLAR[cu]) {
      values.epsilon = estimate(line.m / (l * MOLAR[cu]), { stderr: Math.sqrt(line.varM) / (l * MOLAR[cu]), unit: 'L·mol⁻¹·cm⁻¹', method: 'slope / path length' });
    } else if (cu === 'mg/L') {
      values.absorptivity = estimate(line.m / l, { stderr: Math.sqrt(line.varM) / l, unit: 'L·mg⁻¹·cm⁻¹', method: 'slope / path length' });
    }
  }
  values.standards = st.c.map((c, k) => ({
    label: st.labels[k], c, signal: st.s[k], fitted: st.s[k] - line.residuals[k],
    residual: line.residuals[k], std_residual: line.residuals[k] * Math.sqrt(w[k]) / line.s,
  }));
  // Bands on a fine grid of C.
  const cmin = Math.min(0, ...st.c), cmax = Math.max(...st.c);
  const grid = Array.from({ length: 41 }, (_, i) => cmin + ((cmax - cmin) * i) / 40);
  const fit = grid.map((c) => line.m * c + line.b);
  const conf = grid.map((c) => t * Math.sqrt(Math.max(line.varB + c * c * line.varM + 2 * c * line.covMB, 0)));
  const pred = grid.map((c, i) => {
    const wc = cal.at(c);
    return Number.isFinite(wc) ? Math.sqrt(conf[i] ** 2 + (t * line.s) ** 2 / wc) : NaN;
  });
  const plot = {
    x: st.c, y: st.s, xUnit: cu || 'unknown', yLabel: signalUnit(series, p) || 'signal', points: true,
    lines: [
      { name: 'fit', x: grid, y: fit },
      { name: 'confidence_band', x: grid, y: fit.map((v, i) => v + conf[i]) },
      { name: 'confidence_band', x: grid, y: fit.map((v, i) => v - conf[i]) },
      { name: 'prediction_band', x: grid, y: fit.map((v, i) => v + pred[i]) },
      { name: 'prediction_band', x: grid, y: fit.map((v, i) => v - pred[i]) },
    ],
  };
  return { values, plot };
}

/** calibration.linear and calibration.weighted. */
export function calibrationLine(series, p, op) {
  const cal = calibrate(series, p, op);
  const { line, st, w, diagnostics } = cal;
  const { values, plot } = lineValues(series, p, cal);
  if (p.through_origin) {
    // Is a free intercept significant? Then the origin should not be forced.
    const free = weightedLine(st.c, st.s, w);
    const pv = tTwoSided(free.b / Math.sqrt(free.varB), free.df);
    if (pv < ALPHA) diagnostics.push({ severity: 'warn', code: 'SCI_INTERCEPT_SIGNIFICANT', params: { p: round3(pv) } });
  } else if (values.intercept_p >= ALPHA) {
    diagnostics.push({ severity: 'info', code: 'SCI_INTERCEPT_NOT_SIGNIFICANT', params: { p: round3(values.intercept_p) } });
  }
  const mt = mandelTest(st.c, st.s, w);
  if (mt) {
    values.mandel_p = mt.p;
    if (mt.p < ALPHA) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_LINEAR', params: { p: round3(mt.p) } });
  }
  const outliers = values.standards.filter((r) => Math.abs(r.std_residual) > 3).map((r) => r.label);
  if (outliers.length) diagnostics.push({ severity: 'warn', code: 'SCI_CAL_OUTLIER', params: { spectrum: shortList(outliers) } });
  highAbsorbance(series, p, st, diagnostics);
  const result = makeResult('table', values, { diagnostics });
  result.plot = plot;
  result.residuals = { x: st.c, y: line.residuals };
  return result;
}

function highAbsorbance(series, p, st, diagnostics) {
  if (series.yQuantity === 'absorbance' && p.signal !== 'area') {
    const top = Math.max(...st.s);
    if (top > 1.5) diagnostics.push({ severity: 'warn', code: 'SCI_HIGH_ABSORBANCE', params: { value: round3(top) } });
  }
}

const round3 = (v) => Number(v.toPrecision(3));

/** LOD/LOQ basis: blanks (≥ 3 standards at C = 0) or s_y/x. */
function detectionSigma(cal) {
  const { st, line } = cal;
  const blanks = st.s.filter((_, k) => st.c[k] === 0);
  if (blanks.length >= 3) return { sigma: std(blanks), method: 'blank' };
  // Weighted fits: s_y/x at the lowest standard.
  const w0 = cal.weighting === 'none' ? 1 : cal.w[0];
  return { sigma: line.s / Math.sqrt(w0), method: 's_yx' };
}

/** calibration.figures_of_merit */
export function figuresOfMerit(series, p, op) {
  const cal = calibrate(series, p, op);
  const { line, st, w, diagnostics } = cal;
  const cu = concUnit(series);
  const { sigma, method } = detectionSigma(cal);
  const m = Math.abs(line.m);
  const values = {
    sensitivity: estimate(line.m, { stderr: Math.sqrt(line.varM), unit: perConc(cu), method: 'slope' }),
    lod: estimate((3.3 * sigma) / m, { unit: cu, method: method === 'blank' ? '3.3·s(blank)/m' : '3.3·s_y/x/m' }),
    loq: estimate((10 * sigma) / m, { unit: cu, method: method === 'blank' ? '10·s(blank)/m' : '10·s_y/x/m' }),
    lod_method: method,
    r2: line.r2,
    s_yx: line.s,
    n: line.n,
  };
  const mt = mandelTest(st.c, st.s, w);
  if (mt) {
    values.mandel_F = mt.F;
    values.mandel_p = mt.p;
    // Upper linear limit: the most standards (lowest first) that pass.
    let k = st.c.length;
    let test = mt;
    while (test && test.p < ALPHA && k > 4) {
      k--;
      test = mandelTest(st.c.slice(0, k), st.s.slice(0, k), w.slice(0, k));
    }
    if (test && test.p >= ALPHA) {
      values.linear_upper = estimate(st.c[k - 1], { unit: cu, method: 'Mandel test' });
      if (k < st.c.length) diagnostics.push({ severity: 'warn', code: 'SCI_LINEAR_RANGE_ENDS', params: { c: round3(st.c[k - 1]), unit: cu || '' } });
    } else if (mt.p < ALPHA) {
      diagnostics.push({ severity: 'warn', code: 'SCI_NOT_LINEAR', params: { p: round3(mt.p) } });
    }
  } else {
    diagnostics.push({ severity: 'info', code: 'SCI_TOO_FEW_STANDARDS_FOR_MANDEL', params: { n: st.c.length } });
  }
  highAbsorbance(series, p, st, diagnostics);
  const result = makeResult('table', values, { diagnostics });
  const { plot } = lineValues(series, p, cal);
  result.plot = plot;
  result.residuals = { x: st.c, y: line.residuals };
  return result;
}

/** calibration.inverse: unknowns = spectra without a concentration. */
export function calibrationInverse(series, p, op) {
  if (p.model === 'quadratic') return quadraticInverseOp(series, p, op);
  const cal = calibrate(series, p, op);
  const { line, st, diagnostics } = cal;
  const cu = concUnit(series);
  const t = T975(line.df);
  const { sigma } = detectionSigma(cal);
  const loq = (10 * sigma) / Math.abs(line.m);
  const lo = st.c[0], hi = st.c[st.c.length - 1];
  const unknownIdx = series.rows.map((_, i) => i).filter((i) => !hasConc(series.rows[i]));
  if (!unknownIdx.length) diagnostics.push({ severity: 'info', code: 'SCI_NO_UNKNOWNS', params: {} });
  const extrapolated = [], belowLoq = [];
  const unknowns = unknownIdx.map((i) => {
    const y0 = cal.all.s[i];
    const guess = (y0 - line.b) / line.m;
    const w0 = cal.at(guess);
    const r = inversePredict(line, y0, { w0: Number.isFinite(w0) ? w0 : 1 });
    const label = cal.all.labels[i];
    let flag = null;
    if (r.x0 < lo || r.x0 > hi) { flag = 'extrapolated'; extrapolated.push(label); }
    else if (r.x0 < loq) { flag = 'below_loq'; belowLoq.push(label); }
    return {
      label, signal: y0,
      c: estimate(r.x0, { stderr: r.se, unit: cu, method: 'inverse prediction' }),
      ci_low: r.x0 - t * r.se, ci_high: r.x0 + t * r.se, flag,
    };
  });
  if (extrapolated.length) diagnostics.push({ severity: 'warn', code: 'SCI_EXTRAPOLATED', params: { spectrum: shortList(extrapolated) } });
  if (belowLoq.length) diagnostics.push({ severity: 'warn', code: 'SCI_BELOW_LOQ', params: { spectrum: shortList(belowLoq) } });
  const result = makeResult('table', {
    unknowns,
    slope: estimate(line.m, { stderr: Math.sqrt(line.varM), unit: perConc(cu), method: 'least squares' }),
    intercept: line.throughOrigin ? 0 : estimate(line.b, { stderr: Math.sqrt(line.varB), method: 'least squares' }),
    n: line.n,
  }, { diagnostics });
  result.plot = lineValues(series, p, cal).plot;
  return result;
}

// ── Quadratic calibration: signal = a + b·C + c·C² ──

/**
 * Weighted quadratic fit with the parameter covariance.
 * Columns are scaled by C_max (not centred) for conditioning.
 */
export function quadraticFit(x, y, w) {
  const n = x.length;
  if (n < 4) return null;
  const sc = Math.max(...x.map(Math.abs)) || 1;
  const A = new Float64Array(n * 3), b = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const sw = Math.sqrt(w[i]), u = x[i] / sc;
    A[i * 3] = sw; A[i * 3 + 1] = sw * u; A[i * 3 + 2] = sw * u * u; b[i] = sw * y[i];
  }
  const q = lstsq(A, n, 3, b);
  const scale = [1, 1 / sc, 1 / (sc * sc)];
  const p = [q[0] * scale[0], q[1] * scale[1], q[2] * scale[2]];
  const f = (v) => p[0] + p[1] * v + p[2] * v * v;
  const residuals = x.map((v, i) => y[i] - f(v));
  const ssr = residuals.reduce((a, e, i) => a + w[i] * e * e, 0);
  const df = n - 3;
  const s2 = ssr / df;
  const Cu = covarianceFromJacobian(A, n, 3, s2);
  const cov = Array.from({ length: 9 }, (_, k) => Cu[k] * scale[Math.floor(k / 3)] * scale[k % 3]);
  const ym = mean(y);
  const syy = y.reduce((a, v) => a + (v - ym) ** 2, 0);
  const ss = residuals.reduce((a, e) => a + e * e, 0);
  return { p, cov, s: Math.sqrt(s2), df, n, residuals, ssr, r2: syy > 0 ? 1 - ss / syy : 1, f, df1: (v) => p[1] + 2 * p[2] * v };
}

/** Variance of the fitted value at C (delta method). */
const quadVar = (q, v) => {
  const g = [1, v, v * v];
  let s = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += g[i] * q.cov[i * 3 + j] * g[j];
  return Math.max(s, 0);
};

/** C for a signal y0 on the quadratic, the root inside (or nearest to) [lo, hi]; with its SE. */
export function quadraticInverse(q, y0, { lo, hi, w0 = 1 } = {}) {
  const [a, b, c] = q.p;
  let roots;
  if (Math.abs(c) < 1e-300) roots = [(y0 - a) / b];
  else {
    const disc = b * b - 4 * c * (a - y0);
    if (disc < 0) return { x0: NaN, se: NaN };
    const r = Math.sqrt(disc);
    // Numerically stable pair of roots.
    const qq = -0.5 * (b + Math.sign(b || 1) * r);
    roots = [qq / c, (a - y0) / qq].filter(Number.isFinite);
  }
  const mid = (lo + hi) / 2;
  const dist = (v) => (v >= lo && v <= hi ? 0 : Math.min(Math.abs(v - lo), Math.abs(v - hi))) + 1e-12 * Math.abs(v - mid);
  const x0 = roots.sort((u, v) => dist(u) - dist(v))[0];
  const slope = q.df1(x0);
  const v = ((q.s * q.s) / w0 + quadVar(q, x0)) / (slope * slope);
  return { x0, se: Math.sqrt(v) };
}

/** The vertex −b/2c, when it falls inside the calibrated range (curve not monotonic). */
const vertexInside = (q, lo, hi) => {
  const [, b, c] = q.p;
  if (!(Math.abs(c) > 0)) return null;
  const v = -b / (2 * c);
  return v > lo && v < hi ? v : null;
};

function quadraticPlot(series, p, st, q, at) {
  const cu = concUnit(series);
  const t = T975(q.df);
  const cmin = Math.min(0, ...st.c), cmax = Math.max(...st.c);
  const grid = Array.from({ length: 41 }, (_, i) => cmin + ((cmax - cmin) * i) / 40);
  const fit = grid.map(q.f);
  const conf = grid.map((c) => t * Math.sqrt(quadVar(q, c)));
  const pred = grid.map((c, i) => { const wc = at(c); return Number.isFinite(wc) ? Math.sqrt(conf[i] ** 2 + (t * q.s) ** 2 / wc) : NaN; });
  return {
    x: st.c, y: st.s, xUnit: cu || 'unknown', yLabel: signalUnit(series, p) || 'signal', points: true,
    lines: [
      { name: 'fit', x: grid, y: fit },
      { name: 'confidence_band', x: grid, y: fit.map((v, i) => v + conf[i]) },
      { name: 'confidence_band', x: grid, y: fit.map((v, i) => v - conf[i]) },
      { name: 'prediction_band', x: grid, y: fit.map((v, i) => v + pred[i]) },
      { name: 'prediction_band', x: grid, y: fit.map((v, i) => v - pred[i]) },
    ],
  };
}

/** calibration.quadratic */
export function calibrationQuadratic(series, p, op) {
  const all = readAll(series, p, op);
  const st = standards(series, all, op, 4);
  const weighting = p.weighting || 'none';
  const { w, at } = calibrationWeights(st.c, st.s, weighting, op);
  const q = quadraticFit(st.c, st.s, w);
  const diagnostics = [];
  const edge = edgeDiagnostic(st.labels.filter((l) => all.edge.includes(l)));
  if (edge) diagnostics.push(edge);
  const cu = concUnit(series);
  const se = (k) => Math.sqrt(q.cov[k * 3 + k]);
  const values = {
    intercept: estimate(q.p[0], { stderr: se(0), method: 'least squares' }),
    linear_term: estimate(q.p[1], { stderr: se(1), unit: perConc(cu), method: 'least squares' }),
    quadratic_term: estimate(q.p[2], { stderr: se(2), unit: cu ? `${perConc(cu)}²` : null, method: 'least squares' }),
    r2: q.r2, s_yx: q.s, n: q.n, weighting,
  };
  const mt = mandelTest(st.c, st.s, w);
  if (mt) {
    values.mandel_p = mt.p;
    if (mt.p >= ALPHA) diagnostics.push({ severity: 'info', code: 'SCI_QUADRATIC_NOT_NEEDED', params: { p: round3(mt.p) } });
  }
  const vx = vertexInside(q, st.c[0], st.c[st.c.length - 1]);
  if (vx !== null) diagnostics.push({ severity: 'warn', code: 'SCI_QUADRATIC_NOT_MONOTONIC', params: { c: round3(vx), unit: cu || '' } });
  values.standards = st.c.map((c, k) => ({
    label: st.labels[k], c, signal: st.s[k], fitted: q.f(c), residual: q.residuals[k],
    std_residual: (q.residuals[k] * Math.sqrt(w[k])) / q.s,
  }));
  highAbsorbance(series, p, st, diagnostics);
  const result = makeResult('table', values, { diagnostics });
  result.plot = quadraticPlot(series, p, st, q, at);
  result.residuals = { x: st.c, y: q.residuals };
  return result;
}

/** calibration.inverse with model: quadratic. */
function quadraticInverseOp(series, p, op) {
  const all = readAll(series, p, op);
  const st = standards(series, all, op, 4);
  const weighting = p.weighting || 'none';
  const { w, at } = calibrationWeights(st.c, st.s, weighting, op);
  const q = quadraticFit(st.c, st.s, w);
  const diagnostics = [];
  const cu = concUnit(series);
  const t = T975(q.df);
  const lo = st.c[0], hi = st.c[st.c.length - 1];
  const vx = vertexInside(q, lo, hi);
  if (vx !== null) diagnostics.push({ severity: 'warn', code: 'SCI_QUADRATIC_NOT_MONOTONIC', params: { c: round3(vx), unit: cu || '' } });
  const unknownIdx = series.rows.map((_, i) => i).filter((i) => !hasConc(series.rows[i]));
  if (!unknownIdx.length) diagnostics.push({ severity: 'info', code: 'SCI_NO_UNKNOWNS', params: {} });
  const extrapolated = [], none = [];
  const unknowns = unknownIdx.map((i) => {
    const y0 = all.s[i];
    const label = all.labels[i];
    const first = quadraticInverse(q, y0, { lo, hi });
    const w0 = at(first.x0);
    const r = Number.isFinite(w0) ? quadraticInverse(q, y0, { lo, hi, w0 }) : first;
    let flag = null;
    if (!Number.isFinite(r.x0)) { none.push(label); flag = 'no_solution'; }
    else if (r.x0 < lo || r.x0 > hi) { flag = 'extrapolated'; extrapolated.push(label); }
    return {
      label, signal: y0,
      c: estimate(r.x0, { stderr: r.se, unit: cu, method: 'inverse prediction (quadratic)' }),
      ci_low: r.x0 - t * r.se, ci_high: r.x0 + t * r.se, flag,
    };
  });
  if (extrapolated.length) diagnostics.push({ severity: 'warn', code: 'SCI_EXTRAPOLATED', params: { spectrum: shortList(extrapolated) } });
  if (none.length) diagnostics.push({ severity: 'warn', code: 'SCI_NO_INVERSE', params: { spectrum: shortList(none) } });
  const se = (k) => Math.sqrt(q.cov[k * 3 + k]);
  const result = makeResult('table', {
    unknowns,
    intercept: estimate(q.p[0], { stderr: se(0), method: 'least squares' }),
    linear_term: estimate(q.p[1], { stderr: se(1), unit: perConc(cu), method: 'least squares' }),
    quadratic_term: estimate(q.p[2], { stderr: se(2), unit: cu ? `${perConc(cu)}²` : null, method: 'least squares' }),
    n: q.n,
  }, { diagnostics });
  result.plot = quadraticPlot(series, p, st, q, at);
  return result;
}

/** calibration.cls: mixtures as linear combinations of pure spectra. */
export function cls(series, { pure = [], offset = true } = {}, op = 'calibration.cls') {
  const m = series.Y.length, n = series.x.length;
  const pureIdx = [...new Set((pure || []).map((v) => Math.round(v) - 1))];
  if (pureIdx.length < 1 || pureIdx.some((i) => !(i >= 0 && i < m))) {
    throw new ScienceError('SCI_BAD_PARAM', { op, param: 'pure', value: (pure || []).join(', '), expected: `1…${m}` });
  }
  const mixIdx = series.Y.map((_, i) => i).filter((i) => !pureIdx.includes(i));
  if (!mixIdx.length) throw new ScienceError('SCI_NO_MIXTURES', { op });
  const k = pureIdx.length + (offset ? 1 : 0);
  if (n <= k) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n, required: k + 1 });
  const K = new Float64Array(n * k);
  for (let r = 0; r < n; r++) {
    pureIdx.forEach((pi, j) => { K[r * k + j] = series.Y[pi][r]; });
    if (offset) K[r * k + k - 1] = 1;
  }
  const names = pureIdx.map((i) => series.rows[i].label ?? i + 1);
  const pureConc = pureIdx.map((i) => (hasConc(series.rows[i]) ? Number(series.rows[i].conc) : null));
  const cu = concUnit(series);
  const diagnostics = [];
  const structured = [];
  const rows = [];
  const overlays = [];
  let worst = null;
  for (const mi of mixIdx) {
    const y = series.Y[mi];
    if (Array.from(y).some((v) => !Number.isFinite(v))) throw new ScienceError('SCI_MISSING_DATA', { op, missing: Array.from(y).filter((v) => !Number.isFinite(v)).length });
    const coef = lstsq(K, n, k, Float64Array.from(y));
    const fitted = new Float64Array(n);
    for (let r = 0; r < n; r++) { let s = 0; for (let j = 0; j < k; j++) s += K[r * k + j] * coef[j]; fitted[r] = s; }
    const res = Float64Array.from(y, (v, r) => v - fitted[r]);
    const ssr = res.reduce((a, e) => a + e * e, 0);
    const cov = covarianceFromJacobian(K, n, k, ssr / (n - k));
    const label = series.rows[mi].label ?? mi + 1;
    pureIdx.forEach((_, j) => {
      const scale = pureConc[j] ?? 1;
      rows.push({
        spectrum: label, component: names[j],
        c: estimate(coef[j] * scale, { stderr: Math.sqrt(cov[j * k + j]) * scale, unit: pureConc[j] !== null ? cu : null, method: 'classical least squares' }),
      });
    });
    const rms = Math.sqrt(ssr / n);
    const noise = noiseSigma(y);
    // Durbin–Watson: a smooth residual (DW ≪ 2) well above the noise
    // means a component is missing.
    let num = 0;
    for (let r = 1; r < n; r++) num += (res[r] - res[r - 1]) ** 2;
    const dw = ssr > 0 ? num / ssr : 2;
    if (dw < 1 && Number.isFinite(noise) && rms > 3 * noise) structured.push(label);
    if (!worst || rms > worst.rms) worst = { rms, res, label };
    overlays.push({ name: 'cls_fit', row: mi, x: Array.from(series.x), y: Array.from(fitted) });
  }
  if (structured.length) diagnostics.push({ severity: 'warn', code: 'SCI_RESIDUAL_STRUCTURED', params: { spectrum: shortList(structured) } });
  const result = makeResult('table', { components: names.length, mixtures: mixIdx.length, concentrations: rows }, { overlays, diagnostics });
  result.residuals = { x: Array.from(series.x), y: Array.from(worst.res) };
  return result;
}
