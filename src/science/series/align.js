// ============================================================
// SCIENCE — SERIES — COMMON GRID (series.align)
// ============================================================
// Spectra recorded with different steps or ranges, or with gaps (a
// detector changeover cut out, a spike removed), put on one grid:
//   - the common range is the overlap of every spectrum's own range
//     (and `range`, if given): nothing is extrapolated, and the rows
//     outside it are left empty for every spectrum;
//   - inside it, each spectrum keeps its measured values; where it has
//     none, it is interpolated from its own points: linear, monotone
//     (PCHIP: no overshoot next to a sharp band) or a natural cubic
//     spline (smooth, may ring at sharp bands).
// After it, every spectrum has a value at every x of the common range,
// which the matrix methods (SVD, isosbestic points, MCR-ALS, global
// fit) need. Says how many values were filled and how much range was
// cut, and warns when a filled gap is wide (the shape there is guessed).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { linear, naturalCubicSpline, pchip } from '../core/interp.js';
import { withRows } from '../model/series.js';

export function seriesAlign(series, { method = 'linear', range = null } = {}) {
  const op = 'series.align';
  const { x, Y } = series;
  const n = x.length;
  // Each spectrum's own span (first and last finite value).
  const spans = Y.map((y) => {
    let a = -1, b = -1;
    for (let i = 0; i < n; i++) if (Number.isFinite(y[i])) { if (a < 0) a = i; b = i; }
    return [a, b];
  });
  const empty = spans.findIndex(([a, b]) => a < 0 || b - a < 1);
  if (empty >= 0) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: spans[empty][0] < 0 ? 0 : 1, required: 2, row: empty });
  let lo = Math.max(...spans.map(([a]) => x[a])), hi = Math.min(...spans.map(([, b]) => x[b]));
  if (Array.isArray(range) && range.length === 2) {
    lo = Math.max(lo, Math.min(...range));
    hi = Math.min(hi, Math.max(...range));
  }
  if (!(hi > lo)) throw new ScienceError('SCI_ALIGN_NO_OVERLAP', { op });
  const typical = (() => {
    const steps = [];
    for (let i = 1; i < n; i++) if (x[i] > x[i - 1]) steps.push(x[i] - x[i - 1]);
    steps.sort((a, b) => a - b);
    return steps.length ? steps[steps.length >> 1] : 0;
  })();
  let filled = 0, widest = 0;
  const out = Y.map((y) => {
    const xs = [], ys = [];
    for (let i = 0; i < n; i++) if (Number.isFinite(y[i])) { xs.push(x[i]); ys.push(y[i]); }
    const f = method === 'pchip' ? pchip(xs, ys) : method === 'spline' ? naturalCubicSpline(xs, ys) : (q) => linear(xs, ys, q);
    // Widest stretch without a measured value inside the common range.
    let last = null;
    for (let i = 0; i < xs.length; i++) {
      if (xs[i] < lo || xs[i] > hi) continue;
      if (last !== null) widest = Math.max(widest, xs[i] - last);
      last = xs[i];
    }
    return Float64Array.from(x, (xv, i) => {
      if (xv < lo || xv > hi) return NaN;
      if (Number.isFinite(y[i])) return y[i];
      filled++;
      return f(xv);
    });
  });
  const cut = (x[n - 1] - x[0]) - (hi - lo);
  const diagnostics = [{ severity: 'info', code: 'SCI_ALIGN_DONE', params: { lo, hi, filled, method } }];
  if (typical > 0 && widest > 10 * typical) {
    diagnostics.push({ severity: 'warn', code: 'SCI_ALIGN_WIDE_GAP', params: { width: Number(widest.toPrecision(3)), step: Number(typical.toPrecision(3)) } });
  }
  if (cut > 0.2 * (x[n - 1] - x[0])) diagnostics.push({ severity: 'info', code: 'SCI_ALIGN_CUT', params: { pct: Math.round((100 * cut) / (x[n - 1] - x[0])) } });
  return { series: withRows(series, out), diagnostics };
}
