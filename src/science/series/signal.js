// ============================================================
// SCIENCE — SERIES — ONE NUMBER PER SPECTRUM
// ============================================================
// Kinetics and calibration both reduce each spectrum to one signal:
//   at_x  value at one x (`at`, linear interpolation)
//   max   height of the band maximum inside `range`: a parabola through
//         the top points, not the highest point (noise lifts that one).
//         With the whole series given, every spectrum is fitted on the
//         same window (the top of the mean spectrum); a spectrum whose
//         top is clearly curved gives the height at its own vertex, one
//         without a band (a blank, a band almost gone) at the common
//         position, where noise biases nothing.
//   area  area inside `range` (trapezoid)
// A maximum on the edge of the range is flagged: it is not a band
// maximum, the range is too wide or misplaced.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { rangeIndices } from '../core/grid.js';
import { bandAt } from './track.js';
import { lstsq, covarianceFromJacobian } from '../core/linalg/qr.js';

/**
 * read(y) → { s, edge } for the grid x and the signal parameters; Y (the
 * series' spectra) lets 'max' measure them all on one window.
 */
export function signalReader(x, { signal = 'at_x', at = null, range = null }, op, Y = null) {
  if (signal === 'at_x') {
    if (!Number.isFinite(at)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'at' });
    if (at < x[0] || at > x[x.length - 1]) throw new ScienceError('SCI_OUT_OF_RANGE', { op, param: 'at', value: at, range: [x[0], x[x.length - 1]] });
    let j = 0;
    while (j < x.length - 2 && x[j + 1] < at) j++;
    const w = (at - x[j]) / (x[j + 1] - x[j]);
    return (y) => ({ s: y[j] + w * (y[j + 1] - y[j]), edge: false });
  }
  const [i0, i1] = range ? rangeIndices(x, range[0], range[1]) : [0, x.length - 1];
  if (i0 < 0 || i1 - i0 < 4) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: Math.max(0, i1 - i0 + 1), required: 5 });
  const common = signal === 'max' && Array.isArray(Y) && Y.length > 1 ? topWindow(x, Y, i0, i1) : null;
  if (common) {
    return (y) => {
      const b = bandAt(x, y, i0, i1);
      if (!b) return { s: NaN, edge: false };
      const h = heightOn(x, y, common);
      return { s: Number.isFinite(h) ? h : b.height, edge: b.atEdge };
    };
  }
  return (y) => {
    const b = bandAt(x, y, i0, i1);
    return b ? { s: signal === 'area' ? b.area : b.height, edge: b.atEdge } : { s: NaN, edge: false };
  };
}

/** "a, b, c" or "a, b … (17)" for messages. */
export const shortList = (items) => (items.length > 3 ? `${items.slice(0, 2).join(', ')} … (${items.length})` : items.join(', '));

/** The warning for maxima on the edge of the range, or null. */
export const edgeDiagnostic = (labels) => (labels.length
  ? { severity: 'warn', code: 'SCI_MAXIMUM_AT_EDGE', params: { spectrum: shortList(labels) } }
  : null);

/**
 * The top of the series' mean spectrum: the points within a tenth of its
 * prominence of the maximum (five at least), and the vertex there. null
 * when the maximum is on the edge of the range or no parabola fits.
 */
function topWindow(x, Y, i0, i1) {
  const mean = x.map((_, i) => {
    let s = 0, n = 0;
    for (const y of Y) if (Number.isFinite(y[i])) { s += y[i]; n++; }
    return n ? s / n : NaN;
  });
  let im = -1, lo = Infinity;
  for (let i = i0; i <= i1; i++) if (Number.isFinite(mean[i])) { if (im < 0 || mean[i] > mean[im]) im = i; if (mean[i] < lo) lo = mean[i]; }
  if (im <= i0 || im >= i1) return null;
  const level = mean[im] - 0.1 * (mean[im] - lo);
  let a = im, b = im;
  while (a > i0 && mean[a - 1] >= level) a--;
  while (b < i1 && mean[b + 1] >= level) b++;
  while (b - a < 4 && (a > i0 || b < i1)) { if (a > i0) a--; if (b - a < 4 && b < i1) b++; }
  if (b - a < 4) return null;
  const c = parabola(x, mean, a, b);
  if (!c || !(c.c[2] < 0)) return null;
  const uv = -c.c[1] / (2 * c.c[2]);
  if (!(Math.abs(uv) <= 1)) return null;
  return { a, b, cx: c.cx, sx: c.sx, uv };
}

/** y = c0 + c1·u + c2·u² on points a…b, u = (x − centre)/half-width; with the covariance. */
function parabola(x, y, a, b) {
  const m = b - a + 1;
  const cx = (x[a] + x[b]) / 2, sx = (x[b] - x[a]) / 2 || 1;
  const J = new Float64Array(m * 3), t = new Float64Array(m);
  for (let k = 0; k < m; k++) {
    if (!Number.isFinite(y[a + k])) return null;
    const u = (x[a + k] - cx) / sx;
    J[k * 3] = 1; J[k * 3 + 1] = u; J[k * 3 + 2] = u * u; t[k] = y[a + k];
  }
  let c;
  try { c = lstsq(J, m, 3, t); } catch { return null; }
  let ssr = 0;
  for (let k = 0; k < m; k++) { const u = J[k * 3 + 1]; ssr += (t[k] - (c[0] + c[1] * u + c[2] * u * u)) ** 2; }
  const C = m > 3 ? covarianceFromJacobian(J, m, 3, ssr / (m - 3)) : null;
  return { c, C, cx, sx };
}

/**
 * The height of one spectrum on the common window: at its own vertex when
 * its top is clearly curved (curvature below zero by three of its errors,
 * vertex inside), else at the common vertex.
 */
function heightOn(x, y, w) {
  const p = parabola(x, y, w.a, w.b);
  if (!p) return NaN;
  const [c0, c1, c2] = p.c;
  const shift = (p.cx - w.cx) / w.sx; // the same window: 0
  let u = w.uv + shift;
  const curved = p.C && c2 < 0 && Math.abs(c2) > 3 * Math.sqrt(Math.max(p.C[8], 0));
  if (curved) {
    const own = -c1 / (2 * c2);
    if (Math.abs(own) <= 1) u = own;
  }
  return c0 + c1 * u + c2 * u * u;
}
