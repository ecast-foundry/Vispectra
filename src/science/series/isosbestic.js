// ============================================================
// SCIENCE — SERIES — ISOSBESTIC POINTS (series.isosbestic)
// ============================================================
// An isosbestic point is an x where every spectrum of the series has
// the same value: one species turning into another with a fixed
// stoichiometry. Method:
//   1. differences dᵢ = yᵢ − y_ref (ref = the first spectrum);
//   2. candidates: sign changes of the largest difference d_big that
//      are real, i.e. |d_big| > 3σ on both sides within `window`
//      points (σ = noise of d_big, MAD of 2nd differences);
//   3. at each candidate x*, the crossing of every other dᵢ near x*
//      and the spread of the values yᵢ(x*) across the series.
// A spectrum whose value at x* differs from the others by more than
// 4σ, or that does not cross there, has "lost" the point: from that
// time on there are intermediates, side reactions or a drifting
// scattering baseline.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { noiseSigma } from '../core/stats.js';
import { requireComplete } from '../core/grid.js';
import { estimate, makeResult } from '../model/result.js';

/** x where d crosses zero between i and i+1 (linear). */
const crossing = (x, d, i) => x[i] + (x[i + 1] - x[i]) * (d[i] / (d[i] - d[i + 1]));

export function isosbestic(series, { window = 5, k_sigma = 4 } = {}) {
  const op = 'series.isosbestic';
  const { x, Y } = series;
  const n = x.length, m = Y.length;
  if (m < 3) throw new ScienceError('SCI_TOO_FEW_SPECTRA', { op, n: m, required: 3 });
  Y.forEach((y) => requireComplete(y, op));
  const D = Y.map((y) => Float64Array.from(y, (v, i) => v - Y[0][i]));
  let big = 1, bigNorm = -1;
  for (let r = 1; r < m; r++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += D[r][i] ** 2;
    if (s > bigNorm) { bigNorm = s; big = r; }
  }
  const sigma = Math.max(...Y.map((y) => noiseSigma(y)).filter(Number.isFinite), 0);
  const sigD = Math.max(noiseSigma(D[big]) || 0, sigma * Math.SQRT2, 1e-12 * (Math.sqrt(bigNorm / n) || 1));
  const thr = 3 * sigD;

  const points = [];
  const diagnostics = [];
  for (let i = window; i < n - 1 - window; i++) {
    const d = D[big];
    if (!(d[i] === 0 || Math.sign(d[i]) !== Math.sign(d[i + 1]))) continue;
    // A real crossing: well away from zero on both sides.
    const left = d[i - window + 1 > 0 ? i - window + 1 : 0], right = d[i + window];
    if (!(Math.abs(left) > thr && Math.abs(right) > thr && Math.sign(left) !== Math.sign(right))) continue;
    if (points.length && x[i] - points[points.length - 1].xi < window) continue;
    // Crossing of every difference near this one.
    const cross = new Map([[big, crossing(x, d, i)]]);
    for (let r = 1; r < m; r++) {
      if (r === big) continue;
      const dr = D[r];
      let best = null;
      for (let j = Math.max(0, i - 2 * window); j < Math.min(n - 1, i + 2 * window); j++) {
        if (dr[j] === 0 || Math.sign(dr[j]) !== Math.sign(dr[j + 1])) {
          const xc = dr[j] === dr[j + 1] ? x[j] : crossing(x, dr, j);
          if (best === null || Math.abs(xc - cross.get(big)) < Math.abs(best - cross.get(big))) best = xc;
        }
      }
      if (best !== null) cross.set(r, best);
    }
    // The point is defined by the early spectra (rows in the order given,
    // usually time): median of the crossings of the first half.
    const early = [...cross.entries()].filter(([r]) => r <= Math.max(1, Math.floor((m - 1) / 2))).map(([, v]) => v);
    const pool = early.length ? early : [...cross.values()];
    const sorted = [...pool].sort((a2, b2) => a2 - b2);
    const xm = sorted[Math.floor(sorted.length / 2)];
    const all = [...cross.values()];
    const am = all.reduce((a2, b2) => a2 + b2, 0) / all.length;
    const xsd = all.length > 1 ? Math.sqrt(all.reduce((a2, b2) => a2 + (b2 - am) ** 2, 0) / (all.length - 1)) : null;
    // Values at x* against the first spectrum: a row that moved away by
    // more than k·σ·√2 has lost the point.
    let j = 0;
    while (j < n - 2 && x[j + 1] < xm) j++;
    const t = (xm - x[j]) / (x[j + 1] - x[j]);
    const vals = Y.map((y) => y[j] + t * (y[j + 1] - y[j]));
    const vm = vals.reduce((a2, b2) => a2 + b2, 0) / m;
    const vsd = Math.sqrt(vals.reduce((a2, b2) => a2 + (b2 - vm) ** 2, 0) / (m - 1));
    const tol = k_sigma * Math.max(sigma, 1e-15) * Math.SQRT2;
    const lostRows = vals.map((v, r) => (r > 0 && Math.abs(v - vals[0]) > tol ? r : -1)).filter((r) => r >= 0);
    const lostAt = lostRows.length ? series.rows[lostRows[0]] : null;
    points.push({
      xi: x[i],
      x: estimate(xm, { stderr: xsd, unit: series.xUnit, method: 'mean of crossings' }),
      y: vm,
      spread_sigma: sigma > 0 ? vsd / sigma : null,
      spectra: m - lostRows.length,
      lost_from: lostAt ? (lostAt.time ?? lostAt.label ?? lostRows[0] + 1) : null,
    });
    if (lostAt) {
      diagnostics.push({ severity: 'warn', code: 'SCI_ISOSBESTIC_LOST', params: { x: Math.round(xm * 100) / 100, from: lostAt.time ?? lostAt.label ?? lostRows[0] + 1 } });
    }
  }
  points.forEach((p) => delete p.xi);
  if (!points.length) diagnostics.push({ severity: 'info', code: 'SCI_NO_ISOSBESTIC', params: {} });
  return makeResult('table', { points, count: points.length, noise_sigma: sigma }, { diagnostics });
}
