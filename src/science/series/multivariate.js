// ============================================================
// SCIENCE — SERIES — THE WHOLE MATRIX: MCR-ALS AND GLOBAL FITS
// ============================================================
// D (spectra × x) ≈ C·Sᵀ: C the concentration of each species in each
// spectrum, S the spectrum of each species.
//
//   series.mcr_als     no kinetic model. Alternating least squares with
//                      non-negative C and S (each by NNLS, Lawson–Hanson),
//                      optional closure (the rows of C sum to one) and
//                      unimodal profiles. Started from the purest
//                      variables (SIMPLISMA). S normalized to unit length,
//                      so the scale lives in C.
//                      An MCR solution is not unique: other C, S pairs fit
//                      as well (rotational ambiguity). For two species the
//                      whole feasible set is computed (Lawton & Sylvestre,
//                      Technometrics 13 (1971) 617): each species' spectrum
//                      lies between two limits, reported as a band and a
//                      width. For three or more it is said, not computed.
//                      Ref.: Tauler, Chemom. Intell. Lab. Syst. 30 (1995)
//                      133; de Juan & Tauler, Anal. Chim. Acta 500 (2003)
//                      195; Windig & Guilment, Anal. Chem. 63 (1991) 1425.
//
//   series.global_fit  a kinetic model fitted to every wavelength at once:
//                      the rate constants are shared, the species spectra
//                      solved linearly for each trial (variable
//                      projection). Models: one_exp (A →), a_to_b (A → B),
//                      a_to_b_to_c (A → B → C), two_exp (two independent
//                      decays: decay-associated spectra). Rate constants
//                      fitted as logarithms; SE from the Jacobian, as
//                      curve_fit. AIC to compare models on the same data.
//                      Ref.: van Stokkum, Larsen & van Grondelle, Biochim.
//                      Biophys. Acta 1657 (2004) 82; Golub & Pereyra,
//                      Inverse Problems 19 (2003) R1.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { requireComplete } from '../core/grid.js';
import { levenbergMarquardt } from '../core/lm.js';
import { estimate, makeResult } from '../model/result.js';
import { singularValues } from './svd.js';
import { seriesInRange } from '../model/series.js';

// ── small dense helpers (row-major arrays of Float64Array rows) ──

/** Solves the k×k system A x = b (Gaussian elimination, partial pivoting); null if singular. */
function solve(A, b) {
  const k = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < k; r++) {
      const f = M[r][c] / M[c][c];
      for (let j = c; j <= k; j++) M[r][j] -= f * M[c][j];
    }
  }
  const x = new Array(k).fill(0);
  for (let r = k - 1; r >= 0; r--) {
    let s = M[r][k];
    for (let j = r + 1; j < k; j++) s -= M[r][j] * x[j];
    x[r] = s / M[r][r];
  }
  return x;
}

/** Gram matrix GᵀG of a set of columns given as arrays (k columns of length m). */
function gram(cols) {
  return cols.map((a) => cols.map((b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }));
}

/**
 * Non-negative least squares: min ‖A x − b‖ with x ≥ 0, A given by its
 * Gram matrix AtA (k×k) and Atb (k). Lawson & Hanson, Solving Least
 * Squares Problems (1974), ch. 23; fine for the few species here.
 */
export function nnls(AtA, Atb, maxIter = 200) {
  const k = Atb.length;
  const x = new Array(k).fill(0);
  const P = new Set();
  const grad = () => Atb.map((v, i) => v - AtA[i].reduce((s, a, j) => s + a * x[j], 0));
  for (let it = 0; it < maxIter; it++) {
    const w = grad();
    let best = -1, bw = 1e-12 * (Math.max(...Atb.map(Math.abs)) || 1);
    for (let i = 0; i < k; i++) if (!P.has(i) && w[i] > bw) { bw = w[i]; best = i; }
    if (best < 0) break;
    P.add(best);
    for (let inner = 0; inner < 3 * k + 3; inner++) {
      const idx = [...P];
      const z = solve(idx.map((i) => idx.map((j) => AtA[i][j])), idx.map((i) => Atb[i]));
      if (!z) { P.delete(best); break; }
      if (z.every((v) => v > 0)) { x.fill(0); idx.forEach((i, q) => { x[i] = z[q]; }); break; }
      let alpha = Infinity;
      idx.forEach((i, q) => { if (z[q] <= 0) alpha = Math.min(alpha, x[i] / (x[i] - z[q])); });
      idx.forEach((i, q) => { x[i] += alpha * (z[q] - x[i]); });
      idx.forEach((i) => { if (x[i] <= 1e-15) { x[i] = 0; P.delete(i); } });
    }
  }
  return x;
}

/** C (m×k) given S (k spectra of length n): each row of D by NNLS or unconstrained LS. */
function solveC(D, S, nonneg) {
  const G = gram(S);
  return D.map((d) => {
    const Atb = S.map((s) => { let v = 0; for (let j = 0; j < d.length; j++) v += s[j] * d[j]; return v; });
    return nonneg ? nnls(G, Atb) : (solve(G, Atb) || new Array(S.length).fill(0));
  });
}

/** S (k×n) given C (m×k): each wavelength by NNLS or LS. */
function solveS(D, C, nonneg) {
  const k = C[0].length, n = D[0].length;
  const cols = Array.from({ length: k }, (_, a) => C.map((r) => r[a]));
  const G = gram(cols);
  const S = Array.from({ length: k }, () => new Float64Array(n));
  for (let j = 0; j < n; j++) {
    const Atb = cols.map((c) => { let v = 0; for (let i = 0; i < c.length; i++) v += c[i] * D[i][j]; return v; });
    const s = nonneg ? nnls(G, Atb) : (solve(G, Atb) || new Array(k).fill(0));
    for (let a = 0; a < k; a++) S[a][j] = s[a];
  }
  return S;
}

/** Unimodality (vertical): beyond the maximum a profile may only fall. */
function unimodal(col) {
  let p = 0;
  for (let i = 1; i < col.length; i++) if (col[i] > col[p]) p = i;
  for (let i = p + 1; i < col.length; i++) if (col[i] > col[i - 1]) col[i] = col[i - 1];
  for (let i = p - 1; i >= 0; i--) if (col[i] > col[i + 1]) col[i] = col[i + 1];
  return col;
}

/** SIMPLISMA purest variables: k wavelengths whose spectra start the ALS. */
function purestSpectra(D, k, offset = 0.05) {
  const m = D.length, n = D[0].length;
  const mean = new Float64Array(n), sd = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    let s = 0, q = 0;
    for (let i = 0; i < m; i++) { s += D[i][j]; q += D[i][j] * D[i][j]; }
    mean[j] = s / m; sd[j] = Math.sqrt(Math.max(0, q / m - mean[j] ** 2));
  }
  const maxMean = Math.max(...mean);
  const a = offset * maxMean;
  // Scaled columns for the determinant weights.
  const scaled = Array.from({ length: n }, (_, j) => {
    const len = Math.sqrt(mean[j] ** 2 + (sd[j] + a) ** 2) || 1;
    return Float64Array.from({ length: m }, (_, i) => D[i][j] / len);
  });
  const picked = [];
  for (let c = 0; c < k; c++) {
    let best = -1, bv = -Infinity;
    for (let j = 0; j < n; j++) {
      if (picked.includes(j)) continue;
      const cols = [...picked.map((p) => scaled[p]), scaled[j]];
      const G = gram(cols).map((r) => r.map((v) => v / m));
      const det = determinant(G);
      const purity = (sd[j] / (mean[j] + a)) * det;
      if (purity > bv) { bv = purity; best = j; }
    }
    picked.push(best);
  }
  // The spectrum of a pure species is guessed as the row profile at its purest variable: S from C.
  const C0 = D.map((r) => picked.map((j) => Math.max(0, r[j])));
  return { picked, C0 };
}

function determinant(A) {
  const k = A.length;
  const M = A.map((r) => [...r]);
  let det = 1;
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return 0;
    if (p !== c) { [M[c], M[p]] = [M[p], M[c]]; det = -det; }
    det *= M[c][c];
    for (let r = c + 1; r < k; r++) {
      const f = M[r][c] / M[c][c];
      for (let j = c; j < k; j++) M[r][j] -= f * M[c][j];
    }
  }
  return det;
}

function residualSS(D, C, S) {
  let ss = 0;
  for (let i = 0; i < D.length; i++) {
    for (let j = 0; j < D[0].length; j++) {
      let v = D[i][j];
      for (let a = 0; a < S.length; a++) v -= C[i][a] * S[a][j];
      ss += v * v;
    }
  }
  return ss;
}

const totalSS = (D) => D.reduce((s, r) => s + r.reduce((q, v) => q + v * v, 0), 0);

/** Lawton–Sylvestre bands for two species (spectra normalized to unit length). */
function twoSpeciesBands(D, x) {
  const m = D.length, n = D[0].length;
  const { values: sv, U } = singularValues(D);
  // Right singular vectors: v_a = Dᵀ u_a / s_a.
  const v = [0, 1].map((a) => {
    const out = new Float64Array(n);
    for (let j = 0; j < n; j++) { let s = 0; for (let i = 0; i < m; i++) s += D[i][j] * U[i * m + a]; out[j] = s / sv[a]; }
    return out;
  });
  if (v[0].reduce((s, q) => s + q, 0) < 0) v[0] = v[0].map((q) => -q);
  // Scores t_a = D v_a; data ratios r_i = t2/t1.
  const t = [0, 1].map((a) => D.map((row) => row.reduce((s, q, j) => s + q * v[a][j], 0)));
  if (t[0].some((q) => !(q > 0))) return null;
  const r = t[1].map((q, i) => q / t[0][i]);
  const rMin = Math.min(...r), rMax = Math.max(...r);
  // Spectral non-negativity, with a tolerance of three noise widths.
  const sigma = sv[m - 1] / Math.max(1, Math.sqrt(n) - Math.sqrt(m));
  const tol = (3 * sigma * Math.sqrt(m)) / sv[0];
  let lo = -Infinity, hi = Infinity;
  for (let j = 0; j < n; j++) {
    if (v[1][j] > 0) lo = Math.max(lo, (-tol - v[0][j]) / v[1][j]);
    else if (v[1][j] < 0) hi = Math.min(hi, (-tol - v[0][j]) / v[1][j]);
  }
  if (!(lo <= rMin && hi >= rMax)) return null;
  const spec = (q) => { const s = v[0].map((a, j) => a + q * v[1][j]); const L = Math.hypot(...s) || 1; return s.map((u) => u / L); };
  const band = (a, b) => {
    const N = 41, lower = new Float64Array(n).fill(Infinity), upper = new Float64Array(n).fill(-Infinity);
    for (let s = 0; s < N; s++) {
      const sp = spec(a + ((b - a) * s) / (N - 1));
      for (let j = 0; j < n; j++) { lower[j] = Math.min(lower[j], sp[j]); upper[j] = Math.max(upper[j], sp[j]); }
    }
    // Width: the largest gap between the limits, relative to the spectrum's maximum.
    const top = Math.max(...upper);
    let w = 0;
    for (let j = 0; j < n; j++) w = Math.max(w, upper[j] - lower[j]);
    return { lower, upper, width: top > 0 ? w / top : 0, x };
  };
  return [band(lo, rMin), band(rMax, hi)];
}

export function mcrAls(whole, p = {}, audit = null) {
  const op = 'series.mcr_als';
  const series = seriesInRange(whole, p.range);
  const m = series.Y.length, n = series.x.length;
  if (m < 3) throw new ScienceError('SCI_TOO_FEW_SPECTRA', { op, n: m, required: 3 });
  series.Y.forEach((y) => requireComplete(y, op));
  const D = series.Y.map((y) => Array.from(y));
  const k = p.components;
  if (!(k >= 1 && k < m)) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'components', value: k, expected: `1–${m - 1}` });
  const nonneg = p.non_negative !== false;
  const closure = p.closure === true;
  const uni = p.unimodal === true;
  const maxIter = p.max_iter ?? 200;
  const { picked, C0 } = purestSpectra(D, k);
  const r6 = (q) => (Number.isFinite(q) ? Number(Number(q).toPrecision(6)) : null);
  // Where it starts: the purest variables (the X where one species stands most alone).
  audit?.note('AUDIT_MCR_START', { components: k, at: picked.map((j) => r6(series.x[j])), spectra: m, points: n });
  const path = [];
  let C = C0, S = solveS(D, C, nonneg);
  const norm = () => {
    S.forEach((s, a) => {
      const L = Math.hypot(...s) || 1;
      for (let j = 0; j < n; j++) s[j] /= L;
      for (let i = 0; i < m; i++) C[i][a] *= L;
    });
  };
  norm();
  const tss = totalSS(D);
  let lof = Infinity, iterations = 0, converged = false;
  for (; iterations < maxIter; iterations++) {
    C = solveC(D, S, nonneg);
    if (uni) for (let a = 0; a < k; a++) { const col = unimodal(C.map((r) => r[a])); C.forEach((r, i) => { r[a] = col[i]; }); }
    if (closure) C = C.map((r) => { const s = r.reduce((q, v) => q + v, 0); return s > 0 ? r.map((v) => v / s) : r; });
    S = solveS(D, C, nonneg);
    if (!closure) norm();
    const now = 100 * Math.sqrt(residualSS(D, C, S) / tss);
    path.push(now);
    if (Math.abs(lof - now) < 1e-4 * Math.max(now, 1e-9)) { lof = now; converged = true; break; }
    lof = now;
  }
  // The same number of components without constraints (PCA): the best any k-species model can do.
  const { values: sv } = singularValues(D);
  const pcaSS = Math.max(0, tss - sv.slice(0, k).reduce((s, v) => s + v * v, 0));
  const lofPca = 100 * Math.sqrt(pcaSS / tss);
  // How the lack of fit fell, iteration by iteration (at most 8 of them, first and last kept).
  const step = Math.max(1, Math.ceil(path.length / 7));
  const shown = path.filter((_, i) => i % step === 0);
  if (path.length && shown[shown.length - 1] !== path[path.length - 1]) shown.push(path[path.length - 1]);
  audit?.note('AUDIT_MCR_DONE', { iterations: path.length, max_iter: maxIter, converged, lof_pct: r6(lof), pca_pct: r6(lofPca), path: shown.map((v) => Number(v.toFixed(3))), constraints: [nonneg && 'non_negative', closure && 'closure', uni && 'unimodal'].filter(Boolean).join(', ') || '—' });
  const diagnostics = [];
  if (!converged) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter } });
  if (lof > 2 * lofPca + 0.5) diagnostics.push({ severity: 'warn', code: 'SCI_MCR_CONSTRAINTS_COST', params: { lof: Number(lof.toFixed(2)), pca: Number(lofPca.toFixed(2)) } });
  // Species: where each spectrum peaks, and when each profile does.
  const times = series.rows.map((r, i) => (Number.isFinite(r.time) ? r.time : i + 1));
  const species = S.map((s, a) => {
    let jm = 0; for (let j = 1; j < n; j++) if (s[j] > s[jm]) jm = j;
    let im = 0; for (let i = 1; i < m; i++) if (C[i][a] > C[im][a]) im = i;
    return { species: a + 1, spectrum_max_at: series.x[jm], profile_max_at: times[im], start_at: series.x[picked[a]] };
  });
  let bands = null;
  if (k === 2 && nonneg) {
    bands = twoSpeciesBands(D, series.x);
    if (bands) {
      bands.forEach((b, a) => {
        // Which ALS species is this band? The one whose spectrum is closest.
        species[a].ambiguity_pct = null;
        const dist = S.map((s) => s.reduce((q, v, j) => q + (v - (b.lower[j] + b.upper[j]) / 2) ** 2, 0));
        const which = dist.indexOf(Math.min(...dist));
        species[which].ambiguity_pct = Number((100 * b.width).toFixed(1));
        b.species = which;
      });
      const wide = species.filter((s) => s.ambiguity_pct > 10);
      if (wide.length) diagnostics.push({ severity: 'warn', code: 'SCI_MCR_AMBIGUOUS', params: { species: wide.map((s) => s.species).join(', '), pct: Math.max(...wide.map((s) => s.ambiguity_pct)) } });
    } else diagnostics.push({ severity: 'info', code: 'SCI_MCR_BANDS_NONE', params: {} });
  } else if (k > 2) diagnostics.push({ severity: 'info', code: 'SCI_MCR_AMBIGUITY_UNKNOWN', params: { k } });
  const values = {
    n_species: k,
    lack_of_fit_pct: Number(lof.toFixed(3)),
    lack_of_fit_pca_pct: Number(lofPca.toFixed(3)),
    explained_pct: Number((100 - (lof * lof) / 100).toFixed(3)),
    iterations: iterations + (converged ? 1 : 0),
    non_negative: nonneg,
    closure,
    unimodal: uni,
    species,
  };
  const result = makeResult('table', values, { diagnostics });
  result.overlays = S.map((s, a) => ({ name: `mcr_${a + 1}`, x: Array.from(series.x), y: Array.from(s, (v) => v * Math.max(...C.map((r) => r[a]))) }));
  if (bands) {
    for (const b of bands) {
      const scale = Math.max(...C.map((r) => r[b.species]));
      result.overlays.push({ name: `mcr_${b.species + 1}_min`, x: Array.from(series.x), y: Array.from(b.lower, (v) => v * scale) });
      result.overlays.push({ name: `mcr_${b.species + 1}_max`, x: Array.from(series.x), y: Array.from(b.upper, (v) => v * scale) });
    }
  }
  result.plot = {
    x: times, y: C.map((r) => r[0]), xUnit: 'unknown', xLabel: series.timeUnit && series.rows.some((r) => Number.isFinite(r.time)) ? `t (${series.timeUnit})` : '#', yLabel: 'C', points: true,
    lines: C[0].map((_, a) => ({ name: `species_${a + 1}`, x: times, y: C.map((r) => r[a]) })),
  };
  result.profiles = C[0].map((_, a) => C.map((r) => r[a]));
  return result;
}

// ── global kinetic fit ──

const MODELS = {
  one_exp: { k: 1, species: 1, conc: ([k1], t) => [Math.exp(-k1 * t)] },
  a_to_b: { k: 1, species: 2, conc: ([k1], t) => { const a = Math.exp(-k1 * t); return [a, 1 - a]; } },
  a_to_b_to_c: {
    k: 2, species: 3,
    conc: ([k1, k2], t) => {
      const a = Math.exp(-k1 * t);
      const b = Math.abs(k2 - k1) < 1e-9 * k1 ? k1 * t * a : (k1 / (k2 - k1)) * (a - Math.exp(-k2 * t));
      return [a, b, 1 - a - b];
    },
  },
  two_exp: { k: 2, species: 2, conc: ([k1, k2], t) => [Math.exp(-k1 * t), Math.exp(-k2 * t)] },
};

export function globalFit(whole, p = {}, audit = null) {
  const op = 'series.global_fit';
  const series = seriesInRange(whole, p.range);
  const model = MODELS[p.model ?? 'a_to_b'];
  if (!model) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'model', value: p.model, expected: Object.keys(MODELS) });
  const lightOn = p.light_on ?? 0;
  const rows = series.rows.map((r, i) => [r.time, i]).filter(([t]) => Number.isFinite(t) && t >= lightOn).sort((a, b) => a[0] - b[0]);
  if (!rows.length) throw new ScienceError('SCI_TIME_REQUIRED', { op });
  const nk = model.k;
  if (rows.length < nk + 3) throw new ScienceError('SCI_TOO_FEW_SPECTRA', { op, n: rows.length, required: nk + 3 });
  rows.forEach(([, i]) => requireComplete(series.Y[i], op));
  const skipped = series.rows.length - rows.length;
  const t = rows.map(([tt]) => tt - lightOn);
  const D = rows.map(([, i]) => Array.from(series.Y[i]));
  const m = D.length, n = D[0].length;
  // A → B and A → B → C already end on a constant (the last species): an
  // offset would be the same column twice.
  const redundant = p.offset === true && ['a_to_b', 'a_to_b_to_c'].includes(p.model ?? 'a_to_b');
  const withOffset = p.offset === true && !redundant;
  // C for given rate constants (plus a constant column when asked).
  const concOf = (k) => t.map((tt) => { const c = model.conc(k, tt); return withOffset ? [...c, 1] : c; });
  const project = (C) => {
    const S = solveS(D, C, false);
    const r = new Float64Array(m * n);
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
      let v = D[i][j];
      for (let a = 0; a < S.length; a++) v -= C[i][a] * S[a][j];
      r[i * n + j] = v;
    }
    return { S, r };
  };
  const residual = (z) => project(concOf(z.map(Math.exp))).r;
  // Starting points: rates spread over the time window (log grid). The
  // residual is evaluated on the grid first (one projection each) and
  // the fit started from the best few. With two rates only k1 < k2 is
  // searched: in both two-rate models swapping them spans the same
  // concentrations (the same fit; the spectra are what differ).
  const span = Math.max(...t) - Math.min(...t) || 1;
  const grid = Array.from({ length: 9 }, (_, i) => Math.log(0.1 / span) + (i * Math.log(1000)) / 8);
  const sq = (r) => r.reduce((s, v) => s + v * v, 0);
  const cands = nk === 1 ? grid.map((g) => [g]) : grid.flatMap((a, i) => grid.slice(i + 1).map((b) => [a, b]));
  const ranked = cands.map((z) => ({ z, ss: sq(residual(z)) })).sort((u, v) => u.ss - v.ss).slice(0, 3);
  const r6 = (q) => (Number.isFinite(q) ? Number(Number(q).toPrecision(4)) : null);
  audit?.note('AUDIT_GLOBAL_GRID', { model: p.model ?? 'a_to_b', candidates: cands.length, kept: ranked.length, from: r6(Math.exp(grid[0])), to: r6(Math.exp(grid[grid.length - 1])), spectra: m, points: m * n });
  let best = null;
  for (const { z } of ranked) {
    let r;
    try { r = levenbergMarquardt(residual, z, { lower: z.map(() => Math.log(1e-6 / span)), upper: z.map(() => Math.log(1e4 / span)), maxIter: 100 }); } catch { audit?.note('AUDIT_GLOBAL_START_FAILED', { from: z.map((q) => r6(Math.exp(q))) }); continue; }
    audit?.note('AUDIT_GLOBAL_START', { from: z.map((q) => r6(Math.exp(q))), to: r.p.map((q) => r6(Math.exp(q))), rss: r6(r.chi2), iterations: r.iterations, converged: r.converged });
    if (Number.isFinite(r.chi2) && (!best || r.chi2 < best.chi2)) best = r;
  }
  if (!best) throw new ScienceError('SCI_NOT_CONVERGED', { op, maxIter: 100 });
  let kv = best.p.map(Math.exp);
  const diagnostics = [];
  if (redundant) diagnostics.push({ severity: 'info', code: 'SCI_GLOBAL_OFFSET_REDUNDANT', params: {} });
  if (skipped) diagnostics.push({ severity: 'info', code: 'SCI_GLOBAL_SKIPPED', params: { n: skipped, light_on: lightOn } });
  // Which rate goes first: the same fit either way. two_exp: the faster
  // first (a convention). a_to_b_to_c: the assignment whose species
  // spectra are least negative; said, since it is a choice.
  let order = kv.map((_, i) => i);
  if (nk === 2) {
    const neg = (k) => solveS(D, concOf(k), false).reduce((s, sp) => s + sp.reduce((q, v) => q + Math.min(0, v) ** 2, 0), 0);
    if ((p.model ?? 'a_to_b') === 'a_to_b_to_c') {
      const swapped = [kv[1], kv[0]];
      if (neg(swapped) < neg(kv)) { kv = swapped; order = [1, 0]; }
      diagnostics.push({ severity: 'info', code: 'SCI_GLOBAL_ORDER', params: { k1: Number(kv[0].toPrecision(3)), k2: Number(kv[1].toPrecision(3)) } });
    } else if (kv[1] > kv[0]) { kv = [kv[1], kv[0]]; order = [1, 0]; }
  }
  const { S } = project(concOf(kv));
  const tss = totalSS(D);
  const rss = best.chi2;
  const N = m * n;
  const nPar = nk + S.length * n;
  const ks = order.map((i, q) => {
    const varz = best.cov ? best.cov[i * nk + i] : null;
    return estimate(kv[q], { stderr: varz !== null && varz >= 0 ? kv[q] * Math.sqrt(varz) : null, unit: `${series.timeUnit || 'min'}⁻¹`, method: `global fit, ${p.model ?? 'a_to_b'}` });
  });
  // Negative species spectra beyond the noise: the model does not describe the data.
  const noise = Math.sqrt(rss / Math.max(1, N - nPar));
  S.forEach((s, a) => {
    const lo = Math.min(...s), hi = Math.max(...s.map(Math.abs));
    if (p.model !== 'two_exp' && lo < -5 * noise && lo < -0.05 * hi) diagnostics.push({ severity: 'warn', code: 'SCI_GLOBAL_NEGATIVE_SPECTRUM', params: { species: a + 1 } });
  });
  const t95 = Math.max(...t);
  ks.forEach((k, i) => {
    if (k.value * t95 < 0.3) diagnostics.push({ severity: 'warn', code: 'SCI_GLOBAL_SLOW', params: { index: i + 1 } });
    if (k.value * (t.find((v) => v > 0) ?? t95) > 5) diagnostics.push({ severity: 'warn', code: 'SCI_GLOBAL_FAST', params: { index: i + 1 } });
  });
  ks.forEach((k, i) => { if (k.stderr !== null && k.stderr > 0.3 * k.value) diagnostics.push({ severity: 'warn', code: 'SCI_GLOBAL_RATE_LOOSE', params: { index: i + 1, pct: Math.round((100 * k.stderr) / k.value) } }); });
  if (ks.length === 2 && Math.abs(ks[0].value / ks[1].value - 1) < 0.15) diagnostics.push({ severity: 'warn', code: 'SCI_GLOBAL_RATES_CLOSE', params: {} });
  // Residual left with structure: the SVD of the residual matrix.
  const R = Array.from({ length: m }, (_, i) => Array.from(project(concOf(kv)).r.slice(i * n, (i + 1) * n)));
  // The projection takes one dimension per species out of the residual: m − species are left.
  const { values: rsv } = singularValues(R);
  const mEff = m - S.length;
  if (mEff >= 2) {
    const rNoise = rsv[mEff - 1] / Math.max(1, Math.sqrt(n) - Math.sqrt(mEff));
    const edge = rNoise * (Math.sqrt(mEff) + Math.sqrt(n));
    if (rsv[0] > 2 * edge) diagnostics.push({ severity: 'warn', code: 'SCI_GLOBAL_RESIDUAL_STRUCTURE', params: {} });
  }
  const values = {
    model: p.model ?? 'a_to_b',
    rate_constants: ks.map((k, i) => ({ index: i + 1, rate_constant: k, half_life: estimate(Math.LN2 / k.value, { stderr: k.stderr ? (Math.LN2 * k.stderr) / (k.value * k.value) : null, unit: series.timeUnit || 'min' }) })),
    lack_of_fit_pct: Number((100 * Math.sqrt(rss / tss)).toFixed(3)),
    aic: Number((N * Math.log(Math.max(rss, 1e-300) / N) + 2 * nPar).toFixed(1)),
    spectra: m,
    points: N,
  };
  const result = makeResult('fit', values, { diagnostics });
  result.overlays = S.map((s, a) => ({ name: `global_${'ABCD'[a]}`, x: Array.from(series.x), y: Array.from(s) }));
  // Concentrations: the model's curves, and each spectrum's own amounts (by least squares on the
  // fitted species spectra) as points for the first species.
  const own = solveC(D, S, false);
  const tt = Array.from({ length: 100 }, (_, i) => (t95 * i) / 99);
  const Cf = tt.map((q) => model.conc(kv, q));
  result.plot = {
    x: t.map((q) => q + lightOn), y: own.map((r) => r[0]), xUnit: 'unknown', xLabel: `t (${series.timeUnit || 'min'})`, yLabel: 'C', points: true,
    lines: Cf[0].map((_, a) => ({ name: `species_${a + 1}`, x: tt.map((q) => q + lightOn), y: Cf.map((c) => c[a]) })),
  };
  return result;
}
