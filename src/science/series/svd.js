// ============================================================
// SCIENCE — SERIES — HOW MANY SPECIES? (series.svd)
// ============================================================
// Singular values of D (spectra × x). Each independent absorbing
// species that changes during the run adds one singular value above
// the noise. Noise level: for an m×n matrix of white noise with
// standard deviation σ the largest singular value is about
// σ(√m + √n) (Marchenko–Pastur edge); σ is the median noise of the
// rows (MAD of second differences). Values above that edge count as
// signal: rank 1 = only disappearance, 2 = A → B, ≥ 3 = more species.
//
// Computed from the eigenvalues of the m×m Gram matrix D·Dᵀ (m, the
// number of spectra, is small). Golden-tested against numpy.linalg.svd.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { median, noiseSigma } from '../core/stats.js';
import { requireComplete } from '../core/grid.js';
import { symmetricEigen } from '../core/linalg/eig.js';
import { makeResult } from '../model/result.js';
import { seriesInRange } from '../model/series.js';

/** Singular values of the m×n matrix whose rows are Y (descending). */
export function singularValues(Y) {
  const m = Y.length, n = Y[0].length;
  const G = new Float64Array(m * m);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j <= i; j++) {
      let s = 0;
      const a = Y[i], b = Y[j];
      for (let c = 0; c < n; c++) s += a[c] * b[c];
      G[i * m + j] = s; G[j * m + i] = s;
    }
  }
  const { values, vectors } = symmetricEigen(G, m);
  return { values: Float64Array.from(values, (v) => Math.sqrt(Math.max(0, v))), U: vectors };
}

export function seriesSvd(whole, { components = 3, range = null } = {}) {
  const op = 'series.svd';
  const series = seriesInRange(whole, range);
  const m = series.Y.length, n = series.x.length;
  if (m < 2) throw new ScienceError('SCI_TOO_FEW_SPECTRA', { op, n: m, required: 2 });
  series.Y.forEach((y) => requireComplete(y, op));
  const { values: s, U } = singularValues(series.Y);
  // Noise, two ways: from each row (2nd differences) and from the
  // smallest singular value (≈ σ(√n − √m) for white noise). Smoothing
  // correlates the noise and fools the first; the larger one is used,
  // with a warning when they disagree.
  const sigmaRows = median(Float64Array.from(series.Y.map((y) => noiseSigma(y)).filter(Number.isFinite)));
  const sigmaSv = n > m ? s[m - 1] / (Math.sqrt(n) - Math.sqrt(m)) : NaN;
  const sigma = Math.max(...[sigmaRows, sigmaSv].filter(Number.isFinite));
  const threshold = Number.isFinite(sigma) ? sigma * (Math.sqrt(m) + Math.sqrt(n)) : null;
  const total = s.reduce((a, v) => a + v * v, 0) || 1;
  let cum = 0;
  const table = Array.from(s, (v, i) => {
    cum += v * v;
    return {
      index: i + 1, value: v,
      explained: (v * v) / total, cumulative: cum / total,
      above_noise: threshold === null ? null : v > threshold,
    };
  });
  const rank = threshold === null ? null : table.filter((r) => r.above_noise).length;
  const diagnostics = [{ severity: 'info', code: 'SCI_SVD_RANK', params: { rank: rank ?? '?', threshold: threshold ?? NaN } }];
  if (Number.isFinite(sigmaRows) && Number.isFinite(sigmaSv) && sigmaSv > 2 * sigmaRows) {
    diagnostics.push({ severity: 'warn', code: 'SCI_NOISE_CORRELATED', params: { ratio: Math.round((sigmaSv / sigmaRows) * 10) / 10 } });
  }

  // Time profiles of the first components: column j of U scaled by sⱼ.
  const k = Math.min(components, m);
  const profiles = [];
  for (let j = 0; j < k; j++) profiles.push(Array.from({ length: m }, (_, i) => U[i * m + j] * s[j]));

  const result = makeResult('table', { rank, noise_sigma: sigma, threshold, singular_values: table }, { diagnostics });
  result.profiles = profiles;
  result.plot = {
    x: table.map((r) => r.index), y: table.map((r) => Math.log10(Math.max(r.value, 1e-300))),
    xUnit: 'index', yLabel: 'log₁₀ s',
    lines: threshold ? [{ name: 'noise', x: [1, m], y: [Math.log10(threshold), Math.log10(threshold)] }] : [],
  };
  return result;
}
