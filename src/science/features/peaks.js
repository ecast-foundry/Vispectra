// ============================================================
// SCIENCE — FEATURES — PEAKS AND SHOULDERS
// ============================================================
// peaks.find follows scipy.signal.find_peaks step by step, so the
// same data and thresholds give the same peaks (ADR-0106):
//   local maxima (flat tops → middle sample) → height → distance
//   → prominence → width.
// Prominence and widths are scipy's peak_prominences (wlen = None)
// and peak_widths (rel_height = 0.5 → FWHM). Thresholds that SciPy
// takes in samples (distance, width) are given here in x units,
// which also works on uneven grids.
//
// Extras over SciPy:
//   - position refined by the vertex of a least-squares parabola over
//     the cap of the peak (points within 10 % of the prominence of the
//     top, at least 3), with its standard error; three points alone
//     follow the noise on broad, flat-topped bands;
//   - area of each peak above the straight line joining its bases
//     (only the part above the line counts: on a curved background the
//     line can cut the curve — correct the baseline first);
//   - position in eV when the axis is nm or cm⁻¹ (ADR-0109);
//   - when no prominence is given, the threshold is the larger of k·σ of
//     the noise (k = prominence_sigma, default 10) and a fraction of the
//     data range (prominence_floor, default 0.5 %), and is reported. The
//     floor matters after smoothing, which makes σ look much smaller.
//     10 rather than 5: over a flat stretch of N points the noise alone
//     spans about 2σ·√(2 ln N) ≈ 7σ for N = 600, and that is the
//     prominence a noise maximum can reach.
//
// peaks.shoulders: minima of the Savitzky–Golay 2nd derivative
// (ADR-0102 allows features/peaks.js to use the derivative).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { noiseSigma } from '../core/stats.js';
import { rangeIndices, requireComplete, requireUniform } from '../core/grid.js';
import { axisValue } from '../core/constants.js';
import { lstsq, covarianceFromJacobian } from '../core/linalg/qr.js';
import { estimate, makeResult } from '../model/result.js';
import { savgolArray } from '../signal/smooth/savgol.js';

// ── SciPy-equivalent kernels (on plain arrays, sample indices) ──

/** scipy.signal._peak_finding_utils._local_maxima_1d */
export function localMaxima(y) {
  const peaks = [];
  const n = y.length;
  let i = 1;
  const iMax = n - 1;
  while (i < iMax) {
    if (y[i - 1] < y[i]) {
      let ahead = i + 1;
      while (ahead < iMax && y[ahead] === y[i]) ahead++;
      if (y[ahead] < y[i]) {
        peaks.push(Math.floor((i + ahead - 1) / 2));
        i = ahead;
      }
    }
    i++;
  }
  return peaks;
}

/** scipy _peak_prominences with wlen = None. */
export function prominences(y, peaks) {
  const n = y.length;
  return peaks.map((p) => {
    let i = p, leftBase = p, leftMin = y[p];
    while (i >= 0 && y[i] <= y[p]) {
      if (y[i] < leftMin) { leftMin = y[i]; leftBase = i; }
      i--;
    }
    i = p;
    let rightBase = p, rightMin = y[p];
    while (i <= n - 1 && y[i] <= y[p]) {
      if (y[i] < rightMin) { rightMin = y[i]; rightBase = i; }
      i++;
    }
    return { prominence: y[p] - Math.max(leftMin, rightMin), leftBase, rightBase };
  });
}

/** scipy _peak_widths: interpolated sample positions at y[p] − relHeight·prominence. */
export function widths(y, peaks, proms, relHeight = 0.5) {
  return peaks.map((p, k) => {
    const { prominence, leftBase, rightBase } = proms[k];
    const height = y[p] - prominence * relHeight;
    let i = p;
    while (leftBase < i && height < y[i]) i--;
    let leftIp = i;
    if (y[i] < height) leftIp += (height - y[i]) / (y[i + 1] - y[i]);
    i = p;
    while (i < rightBase && height < y[i]) i++;
    let rightIp = i;
    if (y[i] < height) rightIp -= (height - y[i]) / (y[i - 1] - y[i]);
    return { width: rightIp - leftIp, widthHeight: height, leftIp, rightIp };
  });
}

/** x at a fractional sample index (linear between neighbours). */
function xAt(x, ip) {
  const i = Math.min(Math.max(Math.floor(ip), 0), x.length - 1);
  if (i >= x.length - 1) return x[x.length - 1];
  return x[i] + (ip - i) * (x[i + 1] - x[i]);
}

/** Vertex of the parabola through three points; null if not a maximum inside. */
function parabolicVertex(x0, y0, x1, y1, x2, y2) {
  const d = (x0 - x1) * (x0 - x2) * (x1 - x2);
  if (d === 0) return null;
  const A = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / d;
  const B = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / d;
  if (!(A < 0)) return null;
  const xv = -B / (2 * A);
  if (!(xv >= Math.min(x0, x2) && xv <= Math.max(x0, x2))) return null;
  const C = y1 - A * x1 * x1 - B * x1;
  return { x: xv, y: A * xv * xv + B * xv + C };
}

/**
 * Least-squares parabola over the contiguous cap y ≥ y[i] − frac·prominence
 * (at least one neighbour on each side). Returns { x, se } or null.
 */
function capVertex(x, y, i, prominence, frac = 0.1) {
  const level = y[i] - frac * prominence;
  let a = i, b = i;
  while (a > 0 && y[a - 1] >= level) a--;
  while (b < x.length - 1 && y[b + 1] >= level) b++;
  a = Math.min(a, i - 1); b = Math.max(b, i + 1);
  if (a < 0 || b > x.length - 1) return null;
  const m = b - a + 1;
  const J = new Float64Array(m * 3), t = new Float64Array(m);
  const sx = (x[b] - x[a]) / 2 || 1, cx = x[i];
  for (let k = 0; k < m; k++) {
    const u = (x[a + k] - cx) / sx;
    J[k * 3] = 1; J[k * 3 + 1] = u; J[k * 3 + 2] = u * u;
    t[k] = y[a + k];
  }
  let c;
  try { c = lstsq(J, m, 3, t); } catch { return null; }
  const [, c1, c2] = c;
  if (!(c2 < 0)) return null;
  const uv = -c1 / (2 * c2);
  const xv = cx + sx * uv;
  if (!(xv >= x[a] && xv <= x[b])) return null;
  let se = null;
  if (m > 3) {
    let ssr = 0;
    for (let k = 0; k < m; k++) {
      const u = J[k * 3 + 1];
      ssr += (t[k] - (c[0] + c1 * u + c2 * u * u)) ** 2;
    }
    const C = covarianceFromJacobian(J, m, 3, ssr / (m - 3));
    // ∂uv/∂c1 = −1/(2c2), ∂uv/∂c2 = c1/(2c2²)
    const g1 = -1 / (2 * c2), g2 = c1 / (2 * c2 * c2);
    const v = g1 * g1 * C[4] + g2 * g2 * C[8] + 2 * g1 * g2 * C[5];
    se = v >= 0 ? sx * Math.sqrt(v) : null;
  }
  return { x: xv, se };
}

/**
 * Removes peaks closer than `distance` (x units) to a higher one,
 * like scipy _select_by_peak_distance (priority = height).
 */
function selectByDistance(x, y, peaks, distance) {
  const keep = peaks.map(() => true);
  const order = peaks.map((_, k) => k).sort((a, b) => y[peaks[a]] - y[peaks[b]]);
  for (let r = order.length - 1; r >= 0; r--) {
    const j = order[r];
    if (!keep[j]) continue;
    for (let k = j - 1; k >= 0 && x[peaks[j]] - x[peaks[k]] < distance; k--) keep[k] = false;
    for (let k = j + 1; k < peaks.length && x[peaks[k]] - x[peaks[j]] < distance; k++) keep[k] = false;
  }
  return peaks.filter((_, k) => keep[k]);
}

/** Restricts a spectrum to `range` (or all of it) and checks completeness. */
function window(s, range, op) {
  let i0 = 0, i1 = s.x.length - 1;
  if (range) {
    const r = rangeIndices(s.x, range[0], range[1]);
    if (!r) throw new ScienceError('SCI_EMPTY_RANGE', { op, from: range[0], to: range[1] });
    [i0, i1] = r;
  }
  const x = s.x.subarray(i0, i1 + 1), y = s.y.subarray(i0, i1 + 1);
  if (x.length < 3) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: x.length, required: 3 });
  requireComplete(y, op);
  return { x, y };
}

const energy = (v, unit) => {
  const e = axisValue(v, unit, 'eV');
  return Number.isFinite(e) ? e : null;
};

// ── peaks.find ──────────────────────────────────────────────

/**
 * @param {object} p  YAML params: prominence?, prominence_sigma, height?,
 *                    distance?, width?, rel_height, range?
 */
export function findPeaks(s, p = {}) {
  const op = 'peaks.find';
  const { x, y } = window(s, p.range, op);
  const diagnostics = [];

  let threshold = p.prominence;
  let thresholdMethod = 'given';
  if (threshold === undefined || threshold === null) {
    const sigma = noiseSigma(y);
    const k = p.prominence_sigma ?? 10;
    const floor = p.prominence_floor ?? 0.005;
    if (!Number.isFinite(sigma)) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: x.length, required: 7 });
    let lo = Infinity, hi = -Infinity;
    for (const v of y) { if (v < lo) lo = v; if (v > hi) hi = v; }
    threshold = Math.max(k * sigma, floor * (hi - lo));
    thresholdMethod = k * sigma >= floor * (hi - lo) ? `${k}·σ (noise)` : `${floor * 100} % of range`;
    diagnostics.push({ severity: 'info', code: 'SCI_PROMINENCE_FROM_NOISE', params: { k, sigma, threshold, floor_pct: floor * 100 } });
  }

  let peaks = localMaxima(y);
  if (p.height !== undefined && p.height !== null) peaks = peaks.filter((i) => y[i] >= p.height);
  if (p.distance > 0) peaks = selectByDistance(x, y, peaks, p.distance);

  let proms = prominences(y, peaks);
  const keepProm = proms.map((q) => q.prominence >= threshold);
  peaks = peaks.filter((_, k) => keepProm[k]);
  proms = proms.filter((_, k) => keepProm[k]);

  const relHeight = p.rel_height ?? 0.5;
  let wid = widths(y, peaks, proms, relHeight);
  const xWidth = wid.map((w) => xAt(x, w.rightIp) - xAt(x, w.leftIp));
  if (p.width > 0) {
    const keepW = xWidth.map((w) => w >= p.width);
    peaks = peaks.filter((_, k) => keepW[k]);
    proms = proms.filter((_, k) => keepW[k]);
    wid = wid.filter((_, k) => keepW[k]);
  }

  const rows = peaks.map((i, k) => {
    const { prominence, leftBase, rightBase } = proms[k];
    const w = wid[k];
    const v = capVertex(x, y, i, prominence);
    const pos = v ? v.x : x[i];
    // Area above the chord joining the two bases (trapezoid rule).
    const xa = x[leftBase], ya = y[leftBase], xb = x[rightBase], yb = y[rightBase];
    const chord = (xx) => (xb === xa ? ya : ya + ((yb - ya) * (xx - xa)) / (xb - xa));
    let area = 0;
    for (let j = leftBase; j < rightBase; j++) {
      area += 0.5 * (x[j + 1] - x[j]) * (Math.max(0, y[j] - chord(x[j])) + Math.max(0, y[j + 1] - chord(x[j + 1])));
    }
    return {
      x: pos,
      x_se: v ? v.se : null,
      x_grid: x[i],
      energy_eV: energy(pos, s.xUnit),
      height: y[i],
      prominence,
      fwhm: xAt(x, w.rightIp) - xAt(x, w.leftIp),
      width_height: w.widthHeight,
      left_x: xAt(x, w.leftIp),
      right_x: xAt(x, w.rightIp),
      left_base: x[leftBase],
      right_base: x[rightBase],
      area,
    };
  });

  const result = makeResult('table', {
    peaks: rows,
    count: rows.length,
    threshold: estimate(threshold, { unit: s.yQuantity, method: thresholdMethod }),
  }, { diagnostics });
  result.markers = rows.map((r) => ({ x: r.x, y: r.height, kind: 'peak' }));
  result.xUnit = s.xUnit;
  return result;
}

// ── peaks.shoulders ─────────────────────────────────────────

/**
 * Minima of the 2nd derivative that dip below −k·σ(d²y). Each one is
 * flagged `is_peak` when a maximum of y lies within half a window,
 * so the rest are hidden components (shoulders).
 */
export function findShoulders(s, p = {}) {
  const op = 'peaks.shoulders';
  const { x, y } = window(s, p.range, op);
  const step = requireUniform(x, op);
  const win = p.window ?? 15;
  const order = p.order ?? 3;
  if (win > x.length) throw new ScienceError('SCI_WINDOW_TOO_LARGE', { op, window: win, n: x.length });
  const d2 = savgolArray(y, { window: win, order, deriv: 2, delta: step });
  const sigma = noiseSigma(d2);
  const k = p.min_sigma ?? 3;
  const neg = d2.map((v) => -v);
  const minima = localMaxima(neg).filter((i) => neg[i] > k * sigma);
  const maxima = localMaxima(y);
  const half = (win - 1) / 2;
  const rows = minima.map((i) => {
    const v = i > 0 && i < x.length - 1 ? parabolicVertex(x[i - 1], neg[i - 1], x[i], neg[i], x[i + 1], neg[i + 1]) : null;
    const pos = v ? v.x : x[i];
    return {
      x: pos,
      energy_eV: energy(pos, s.xUnit),
      d2: d2[i],
      y: y[i],
      depth_sigma: neg[i] / sigma,
      is_peak: maxima.some((m) => Math.abs(m - i) <= half),
    };
  });
  const result = makeResult('table', {
    shoulders: rows,
    count: rows.filter((r) => !r.is_peak).length,
    threshold: estimate(k * sigma, { method: `${k}·σ of the 2nd derivative` }),
  });
  result.markers = rows.filter((r) => !r.is_peak).map((r) => ({ x: r.x, y: r.y, kind: 'shoulder' }));
  result.xUnit = s.xUnit;
  return result;
}
