// ============================================================
// SCIENCE — SERIES — TITRATIONS (UV-Vis, fluorescence)
// ============================================================
// One spectrum per addition; the signal (at a wavelength, the maximum
// or the area of a band) against what was added.
//
//   titration.binding  host H at a fixed total concentration, guest G
//                      added: 1:1 association constant K and the change
//                      of the signal on binding (Δ, per unit of host
//                      concentration: Δε·l for absorbance). Fitted to
//                      the exact 1:1 isotherm (no excess assumed):
//                        ΔS = Δ/2 · ([H]₀ + [G]₀ + 1/K
//                             − √(([H]₀ + [G]₀ + 1/K)² − 4[H]₀[G]₀))
//                      Thordarson, Chem. Soc. Rev. 40, 1305 (2011).
//                      Benesi–Hildebrand (J. Am. Chem. Soc. 71, 2703
//                      (1949)), 1/ΔS = 1/(Δ[H]₀K[G]₀) + 1/(Δ[H]₀), is
//                      reported beside it: it needs [G]₀ ≫ [H]₀ and
//                      weights the weakest points most.
//   titration.job      continuous variation at constant total
//                      concentration: the signal (minus the line between
//                      the pure components) against the host's mole
//                      fraction; its maximum gives the stoichiometry
//                      (0.5 → 1:1, 0.33 → 1:2, 0.67 → 2:1). Job, Ann.
//                      Chim. 9, 113 (1928); its limits: Ulatowski et
//                      al., J. Org. Chem. 81, 1746 (2016).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { fSurvival } from '../core/distributions.js';
import { rangeIndices } from '../core/grid.js';
import { singularValues } from './svd.js';
import { linfit } from '../core/linfit.js';
import { estimate, makeResult } from '../model/result.js';
import { signalReader, shortList } from './signal.js';

/** Concentration of row i: `concentrations` first, else its meta. */
function concOf(series, p, i, key = 'concentrations') {
  const list = p[key];
  if (Array.isArray(list) && Number.isFinite(list[i])) return list[i];
  const c = series.rows[i]?.conc;
  return c !== undefined && c !== null && c !== '' && Number.isFinite(Number(c)) ? Number(c) : null;
}

/** Exact 1:1 complex concentration. */
export function complex11(H0, G0, K) {
  const b = H0 + G0 + 1 / K;
  return (b - Math.sqrt(Math.max(b * b - 4 * H0 * G0, 0))) / 2;
}

// ── titration.binding ───────────────────────────────────────

/**
 * The regressors of the 1:1 model at one K, per addition: free host,
 * complex, and the free guest when it has a signal. For a given K the
 * signal of each species (at each wavelength) is a linear least squares
 * (variable projection, Golub & Pereyra 1973), so only K is searched:
 *   S = ε_H·[H]free + ε_HG·[HG] (+ ε_G·[G]free)
 * The host may change from addition to addition (dilution; a titrant
 * that carries host).
 */
function projection(H, G, K, withGuest) {
  const hg = G.map((g, i) => (K > 0 ? complex11(H[i], g, K) : 0));
  const cols = [H.map((h, i) => h - hg[i]), hg];
  if (withGuest) cols.push(G.map((g, i) => g - hg[i]));
  return { hg, cols };
}

/** Least squares of each column of Y on the regressors `cols`: coefficients, SSR, (XᵀX)⁻¹. */
function solveColumns(cols, Y) {
  const m = cols.length, n = cols[0].length;
  const N = Array.from({ length: m }, (_, a) => Array.from({ length: m }, (_, b) => cols[a].reduce((acc, v, i) => acc + v * cols[b][i], 0)));
  const inv = invertN(N);
  if (!inv) return null;
  let ssr = 0;
  const coef = Y.map((y) => {
    const r = cols.map((c) => c.reduce((acc, v, i) => acc + v * y[i], 0));
    const c = inv.map((row) => row.reduce((acc, v, b) => acc + v * r[b], 0));
    for (let i = 0; i < n; i++) { let f = 0; for (let a = 0; a < m; a++) f += c[a] * cols[a][i]; ssr += (y[i] - f) ** 2; }
    return c;
  });
  return { coef, ssr, inv };
}

/** Inverse of a small symmetric matrix (Gauss–Jordan), scaled for conditioning; null when singular. */
function invertN(N) {
  const m = N.length;
  const d = N.map((row, a) => Math.sqrt(Math.abs(row[a])) || 1);
  const A = N.map((row, a) => [...row.map((v, b) => v / (d[a] * d[b])), ...Array.from({ length: m }, (_, b) => (a === b ? 1 : 0))]);
  for (let c = 0; c < m; c++) {
    let piv = c;
    for (let k = c + 1; k < m; k++) if (Math.abs(A[k][c]) > Math.abs(A[piv][c])) piv = k;
    if (!(Math.abs(A[piv][c]) > 1e-12)) return null;
    [A[c], A[piv]] = [A[piv], A[c]];
    const v = A[c][c];
    for (let k = 0; k < 2 * m; k++) A[c][k] /= v;
    for (let k = 0; k < m; k++) if (k !== c) { const f = A[k][c]; for (let q = 0; q < 2 * m; q++) A[k][q] -= f * A[c][q]; }
  }
  return A.map((row, a) => row.slice(m).map((v, b) => v / (d[a] * d[b])));
}

export function bindingTitration(series, p = {}) {
  const op = 'titration.binding';
  const hostList = Array.isArray(p.host_concs) ? p.host_concs : null;
  if (!(p.host_conc > 0) && !hostList) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'host_conc' });
  const diagnostics = [];
  const labels = series.Y.map((_, i) => series.rows[i]?.label ?? i + 1);
  const G = series.Y.map((_, i) => concOf(series, p, i));
  const Hall = series.Y.map((_, i) => (hostList && Number.isFinite(hostList[i]) ? hostList[i] : p.host_conc));
  const noC = labels.filter((_, i) => G[i] === null);
  if (noC.length) diagnostics.push({ severity: 'warn', code: 'SCI_TITRATION_NO_CONC', params: { spectrum: shortList(noC) } });
  // The signals: one per spectrum (at a wavelength, the maximum, the area),
  // or every point of `range` (signal: spectrum, a global analysis).
  const global = p.signal === 'spectrum';
  let S;
  if (global) {
    const [i0, i1] = p.range ? rangeIndices(series.x, p.range[0], p.range[1]) : [0, series.x.length - 1];
    if (i0 < 0 || i1 - i0 < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: Math.max(0, i1 - i0 + 1), required: 3 });
    S = series.Y.map((y) => Array.from(y).slice(i0, i1 + 1));
  } else {
    const read = signalReader(series.x, { signal: p.signal ?? 'at_x', at: p.at, range: p.range }, op, series.Y);
    S = series.Y.map((y) => [read(y).s]);
  }
  const nl = S[0].length;
  const use = G.map((_, i) => i).filter((i) => G[i] !== null && G[i] >= 0 && Hall[i] > 0 && S[i].every(Number.isFinite)).sort((a, b) => G[a] - G[b]);
  const withGuest = p.guest_signal === true;
  const m = withGuest ? 3 : 2;
  if (use.length < m + 3) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: use.length, required: m + 3 });
  if (!use.some((i) => G[i] === 0)) diagnostics.push({ severity: 'info', code: 'SCI_TITRATION_NO_BLANK', params: {} });
  const Gu = use.map((i) => G[i]), Hu = use.map((i) => Hall[i]);
  const H0 = Hu[0];
  // Y: one column per signal, rows the additions. A whole spectrum is
  // first reduced to its principal components (the scores of each
  // addition): a spectrometer's noise moves whole spectra together, and
  // hundreds of wavelengths counted as independent points would make any
  // extra term look significant.
  let Y = Array.from({ length: nl }, (_, l) => use.map((i) => S[i][l]));
  let nSig = nl;
  if (global) {
    const rowsM = use.map((_, r) => Float64Array.from(Y, (col) => col[r]));
    const { values: sv, U } = singularValues(rowsM);
    const n = use.length;
    nSig = Math.min(m, n - 1);
    Y = Array.from({ length: nSig }, (_, j) => Array.from({ length: n }, (_, i) => U[i * n + j] * sv[j]));
  }
  const unit = series.concUnit || null;
  const Gs = Math.max(...Gu);

  // Search log K: a scan over twelve decades of K·[G]max, then golden
  // section around the best.
  const ssrAt = (lk) => { const sol = solveColumns(projection(Hu, Gu, 10 ** lk / Gs, withGuest).cols, Y); return sol ? sol.ssr : Infinity; };
  const grid = Array.from({ length: 121 }, (_, k) => -4 + k * 0.1);
  const vals = grid.map(ssrAt);
  const kb = vals.reduce((b, v, k) => (v < vals[b] ? k : b), 0);
  let a = grid[Math.max(0, kb - 1)], b = grid[Math.min(grid.length - 1, kb + 1)];
  const gr = (Math.sqrt(5) - 1) / 2;
  let c = b - gr * (b - a), d = a + gr * (b - a), fc = ssrAt(c), fd = ssrAt(d);
  for (let it = 0; it < 60 && b - a > 1e-7; it++) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = ssrAt(c); }
    else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = ssrAt(d); }
  }
  const lk = (a + b) / 2;
  const K = 10 ** lk / Gs;
  const { hg, cols } = projection(Hu, Gu, K, withGuest);
  const sol = solveColumns(cols, Y);
  if (!sol) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: use.length, required: m + 3 });
  const n = Gu.length;
  const nObs = n * nSig, nPar = 1 + m * nSig;
  const s2 = nObs > nPar ? sol.ssr / (nObs - nPar) : null;
  // SE of log K from the curvature of the residual (profile) at its minimum.
  const h = 0.02;
  const curv = (ssrAt(lk + h) - 2 * sol.ssr + ssrAt(lk - h)) / (h * h);
  const seLk = s2 !== null && curv > 0 ? Math.sqrt((2 * s2) / curv) : null;
  const atEdge = kb === 0 || kb === grid.length - 1;

  // Binding or not: the same species without a complex (host and guest
  // only) against this model, F test (Vander Griend's 2 against 3 factors).
  const noBind = solveColumns(withGuest ? [Hu, Gu] : [Hu], Y);
  const dfB = nObs - nPar, dfN = nObs - (withGuest ? 2 : 1) * nSig;
  const Fb = noBind && dfB > 0 && sol.ssr > 0 ? ((noBind.ssr - sol.ssr) / (dfN - dfB)) / (sol.ssr / dfB) : Infinity;
  const pBind = Number.isFinite(Fb) ? fSurvival(Math.max(Fb, 0), dfN - dfB, dfB) : 0;

  const perConc = unit ? `1/(${unit})` : null;
  const values = {
    k_assoc: estimate(atEdge ? null : K, { stderr: seLk === null || atEdge ? null : K * Math.LN10 * seLk, unit: perConc, method: `exact 1:1 isotherm, ${global ? `global over ${nl} wavelengths (${nSig} principal components)` : 'one signal'}${withGuest ? ', the guest’s own signal fitted' : ''}; variable projection` }),
    log_k: estimate(atEdge ? null : lk - Math.log10(Gs), { stderr: atEdge ? null : seLk, method: 'log₁₀ K' }),
  };
  if (!global) {
    // Δ: the complex against the free host (Δε·l for absorbance).
    const v = sol.inv;
    const seD = s2 !== null ? Math.sqrt(Math.max(0, s2 * (v[0][0] + v[1][1] - 2 * v[0][1]))) : null;
    values.delta_signal = estimate(sol.coef[0][1] - sol.coef[0][0], { stderr: seD, unit: unit ? `per ${unit}` : null, method: 'ε_HG − ε_H (Δε·l for absorbance)' });
    if (withGuest) values.guest_signal = estimate(sol.coef[0][2], { stderr: s2 !== null ? Math.sqrt(s2 * v[2][2]) : null, unit: unit ? `per ${unit}` : null, method: 'the free guest’s signal per unit concentration' });
  }
  values.p_binding = Number(pBind.toPrecision(2));
  const ss = Y.reduce((acc, y) => { const mu = y.reduce((q, w) => q + w, 0) / y.length; return acc + y.reduce((q, w) => q + (w - mu) ** 2, 0); }, 0);
  values.r2 = ss > 0 ? 1 - sol.ssr / ss : null;

  const notShown = pBind > 0.01;
  // No binding shown: no K to report (the best K of a model the data do
  // not need is not a measurement).
  if (notShown) {
    values.k_assoc = estimate(null, { unit: perConc, method: 'binding not shown (F test against host + guest without a complex)' });
    values.log_k = estimate(null, { method: 'log₁₀ K' });
  }
  const undefinedK = !notShown && (atEdge || (seLk !== null && seLk > 1));
  if (undefinedK) diagnostics.push({ severity: 'warn', code: 'SCI_TITRATION_K_UNDEFINED', params: { se: atEdge || seLk === null ? '∞' : Number(seLk.toFixed(1)) } });
  else if (seLk !== null && seLk > 0.3) diagnostics.push({ severity: 'info', code: 'SCI_TITRATION_K_LOOSE', params: { factor: Number((10 ** seLk).toFixed(1)) } });
  if (notShown) diagnostics.push({ severity: 'warn', code: 'SCI_TITRATION_BINDING_NOT_SHOWN', params: { p: values.p_binding } });

  // Benesi–Hildebrand beside it (one signal, no guest term, a blank, the host constant).
  const blank = use.filter((i) => G[i] === 0);
  const hostConstant = Hu.every((v) => Math.abs(v - H0) <= 1e-9 * H0);
  if (!global && !withGuest && blank.length && hostConstant) {
    const S0 = blank.reduce((acc, i) => acc + S[i][0], 0) / blank.length;
    const pts = use.filter((i) => G[i] > 0);
    const bh = linfit(pts.map((i) => 1 / G[i]), pts.map((i) => 1 / (S[i][0] - S0)));
    if (bh && bh.a !== 0) {
      const Kbh = bh.b / bh.a;
      values.k_benesi_hildebrand = estimate(Kbh > 0 ? Kbh : null, { unit: perConc, method: 'Benesi–Hildebrand: intercept / slope of 1/ΔS against 1/[G]₀' });
      if (!undefinedK && !notShown && Kbh > 0 && (Kbh > 1.5 * K || Kbh < K / 1.5)) diagnostics.push({ severity: 'info', code: 'SCI_TITRATION_BH_DIFFERS', params: { k: Number(K.toPrecision(3)), kbh: Number(Kbh.toPrecision(3)) } });
    }
    const firstG = Math.min(...pts.map((i) => G[i]));
    if (firstG < 10 * H0) diagnostics.push({ severity: 'info', code: 'SCI_TITRATION_NO_EXCESS', params: {} });
  }
  // How much of the curve was seen (Weber: 0.2–0.8 is where K is defined).
  const fb = hg.map((v, r) => v / Hu[r]);
  const fbPos = fb.filter((_, r) => Gu[r] > 0);
  values.bound_fraction_range = [Number(Math.min(...fbPos).toFixed(3)), Number(Math.max(...fbPos).toFixed(3))];
  if (!undefinedK && !notShown && values.bound_fraction_range[1] < 0.5) diagnostics.push({ severity: 'warn', code: 'SCI_TITRATION_FAR_FROM_SATURATION', params: { pct: Math.round(100 * values.bound_fraction_range[1]) } });
  if (!undefinedK && !notShown && values.bound_fraction_range[0] > 0.8) diagnostics.push({ severity: 'warn', code: 'SCI_TITRATION_TOO_STRONG', params: { pct: Math.round(100 * values.bound_fraction_range[0]) } });
  const fitRow = (r) => cols.reduce((acc, col, q) => acc + sol.coef[0][q] * col[r], 0);
  values.points = use.map((i, r) => ({ label: labels[i], conc: G[i], ...(hostList ? { host: Hu[r] } : {}), ...(global ? {} : { signal: S[i][0], fit: fitRow(r) }), bound_fraction: fb[r] }));
  const result = makeResult('fit', values, { diagnostics });
  if (!global && hostConstant) {
    const cx = Array.from({ length: 81 }, (_, k) => (Gs * k) / 80);
    const pc = projection(cx.map(() => H0), cx, K, withGuest).cols;
    result.plot = {
      x: Gu, y: Y[0], xUnit: unit || 'conc', yLabel: 'S', points: true,
      lines: [{ name: 'fit', x: cx, y: cx.map((_, k) => pc.reduce((acc, col, q) => acc + sol.coef[0][q] * col[k], 0)) }],
    };
  } else {
    result.plot = { x: Gu, y: fb, xUnit: unit || 'conc', yLabel: '[HG]/[H]₀', points: true, lines: [] };
  }
  return result;
}

// ── titration.job ───────────────────────────────────────────

export function jobPlot(series, p = {}) {
  const op = 'titration.job';
  const read = signalReader(series.x, { signal: p.signal ?? 'at_x', at: p.at, range: p.range }, op, series.Y);
  const diagnostics = [];
  const rows = series.Y.map((y, i) => ({ label: series.rows[i]?.label ?? i + 1, x: concOf(series, p, i, 'mole_fractions'), s: read(y).s }));
  const noX = rows.filter((r) => r.x === null).map((r) => r.label);
  if (noX.length) diagnostics.push({ severity: 'warn', code: 'SCI_TITRATION_NO_FRACTION', params: { spectrum: shortList(noX) } });
  const pts = rows.filter((r) => r.x !== null && r.x >= 0 && r.x <= 1 && Number.isFinite(r.s)).sort((a, b) => a.x - b.x);
  if (pts.length < 5) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: pts.length, required: 5 });
  // What the free components would give, mixed without reacting: the line
  // between the pure host (x = 1) and the pure guest (x = 0) when both were
  // measured; else zero (the signal is only the complex's).
  const at0 = pts.find((r) => r.x === 0), at1 = pts.find((r) => r.x === 1);
  const free = p.correction === 'none' || !(at0 && at1) ? () => 0 : (x) => at0.s * (1 - x) + at1.s * x;
  if (p.correction !== 'none' && !(at0 && at1)) diagnostics.push({ severity: 'info', code: 'SCI_JOB_NO_ENDPOINTS', params: {} });
  const X = pts.map((r) => r.x), Y = pts.map((r) => r.s - free(r.x));
  // The extreme (a maximum, or a minimum when the complex absorbs less).
  const sign = Math.abs(Math.max(...Y)) >= Math.abs(Math.min(...Y)) ? 1 : -1;
  const k = Y.reduce((b, v, i) => (sign * v > sign * Y[b] ? i : b), 0);
  // A parabola through the top: the extreme and its neighbours (two on
  // each side when there are), least squares, its vertex and SE.
  const idx = [];
  for (let i = Math.max(0, k - 2); i <= Math.min(X.length - 1, k + 2); i++) idx.push(i);
  let xm = X[k], se = null;
  if (idx.length >= 3 && k > 0 && k < X.length - 1) {
    const q = quad(idx.map((i) => X[i]), idx.map((i) => Y[i]));
    if (q && sign * q.c < 0) {
      xm = -q.b / (2 * q.c);
      if (q.cov) {
        const dB = -1 / (2 * q.c), dC = q.b / (2 * q.c * q.c);
        const v = dB * dB * q.cov[1][1] + dC * dC * q.cov[2][2] + 2 * dB * dC * q.cov[1][2];
        se = v >= 0 ? Math.sqrt(v) : null;
      }
      xm = Math.min(Math.max(xm, X[idx[0]]), X[idx[idx.length - 1]]);
    }
  }
  // Strong binding makes a triangle: its apex is where the two straight
  // branches meet, and a parabola over a corner leans to the flatter side.
  // When both branches (the apex left out) are straight, their crossing.
  let method = 'vertex of a parabola through the extreme and its neighbours';
  if (k >= 2 && X.length - 1 - k >= 2) {
    const L = linfit(X.slice(0, k), Y.slice(0, k)), R = linfit(X.slice(k + 1), Y.slice(k + 1));
    const ok = (f, m) => f && (f.r2 > 0.98 || m < 3);
    const nL = k, nR = X.length - 1 - k;
    if (ok(L, nL) && ok(R, nR) && L.a !== R.a && (nL >= 3 || nR >= 3)) {
      const xi = (R.b - L.b) / (L.a - R.a);
      if (xi > X[k - 1] && xi < X[k + 1]) {
        xm = xi;
        // SE by the delta method on the two independent lines.
        const d = L.a - R.a;
        const v = (L.varB + R.varB + xi * xi * (L.varA + R.varA) + 2 * xi * ((L.covAB ?? 0) + (R.covAB ?? 0))) / (d * d);
        se = Number.isFinite(v) && v >= 0 ? Math.sqrt(v) : null;
        method = 'crossing of the two straight branches (strong binding)';
      }
    }
  }
  if (k === 0 || k === X.length - 1) diagnostics.push({ severity: 'warn', code: 'SCI_JOB_EDGE', params: {} });
  const ratio = xm / (1 - xm);
  const STOICH = [[1 / 3, '1:2'], [0.5, '1:1'], [2 / 3, '2:1'], [0.25, '1:3'], [0.75, '3:1']];
  const near = STOICH.reduce((b, s) => (Math.abs(s[0] - xm) < Math.abs(b[0] - xm) ? s : b));
  const values = {
    x_max: estimate(xm, { stderr: se, method }),
    host_guest_ratio: estimate(ratio, { method: 'x / (1 − x)' }),
    stoichiometry: near[1],
  };
  if (Math.abs(near[0] - xm) > Math.max(0.04, 2 * (se ?? 0))) diagnostics.push({ severity: 'warn', code: 'SCI_JOB_BETWEEN', params: { x: Number(xm.toFixed(2)) } });
  diagnostics.push({ severity: 'info', code: 'SCI_JOB_CAUTION', params: {} });
  values.points = pts.map((r, i) => ({ label: r.label, mole_fraction: r.x, signal: r.s, corrected: Y[i] }));
  const result = makeResult('table', values, { diagnostics });
  const lo = Math.min(0, ...Y), hi = Math.max(0, ...Y);
  result.plot = { x: X, y: Y, xUnit: 'x (host)', yLabel: 'ΔS', points: true, lines: [{ name: 'x_max', x: [xm, xm], y: [lo, hi] }] };
  return result;
}

/** y = a + b·x + c·x², least squares; coefficients and their covariance. */
function quad(x, y) {
  const n = x.length;
  const S = [0, 0, 0, 0, 0], T = [0, 0, 0];
  for (let i = 0; i < n; i++) { let p = 1; for (let k = 0; k < 5; k++) { S[k] += p; if (k < 3) T[k] += p * y[i]; p *= x[i]; } }
  const M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
  const inv = invert3(M);
  if (!inv) return null;
  const c = inv.map((row) => row[0] * T[0] + row[1] * T[1] + row[2] * T[2]);
  let ssr = 0;
  for (let i = 0; i < n; i++) ssr += (y[i] - (c[0] + c[1] * x[i] + c[2] * x[i] * x[i])) ** 2;
  const s2 = n > 3 ? ssr / (n - 3) : null;
  return { a: c[0], b: c[1], c: c[2], cov: s2 === null ? null : inv.map((row) => row.map((v) => v * s2)) };
}

function invert3(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (!det) return null;
  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ];
}
