// ============================================================
// SCIENCE — SIGNAL — BASELINE — GEOMETRIC
// ============================================================
//   baseline.offset      subtract y at a point (or mean over a range)
//   baseline.rubberband  subtract the lower convex hull
//   baseline.spline      subtract a spline through user anchors
// ============================================================

import { linear, naturalCubicSpline } from '../../core/interp.js';
import { rangeIndices } from '../../core/grid.js';
import { mean } from '../../core/stats.js';
import { ScienceError } from '../../core/errors.js';

/** Interpolated y at x0, using finite points only. */
export function valueAt(x, y, x0) {
  const xs = [], ys = [];
  for (let i = 0; i < x.length; i++) if (Number.isFinite(y[i])) { xs.push(x[i]); ys.push(y[i]); }
  if (xs.length < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { n: xs.length, required: 2 });
  if (x0 < xs[0] || x0 > xs[xs.length - 1]) {
    throw new ScienceError('SCI_OUT_OF_RANGE', { value: x0, from: xs[0], to: xs[xs.length - 1] });
  }
  return linear(xs, ys, x0);
}

export function offset(s, { at = null, range = null }) {
  if ((at === null) === (range === null)) {
    throw new ScienceError('SCI_BAD_PARAM', { param: 'at|range', expected: 'exactly one of at or range' });
  }
  let value;
  if (at !== null) value = valueAt(s.x, s.y, at);
  else {
    const [i0, i1] = rangeIndices(s.x, range[0], range[1]);
    value = mean(s.y.subarray(i0, i1 + 1));
  }
  const baseline = new Float64Array(s.y.length).fill(value);
  return { y: s.y.map((v) => v - value), overlays: [{ name: 'baseline', y: baseline }], report: { offset: value } };
}

export function rubberband(s) {
  // Lower convex hull (Andrew's monotone chain) over finite points.
  const hull = [];
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (let i = 0; i < s.x.length; i++) {
    if (!Number.isFinite(s.y[i])) continue;
    const p = [s.x[i], s.y[i]];
    while (hull.length >= 2 && cross(hull[hull.length - 2], hull[hull.length - 1], p) <= 0) hull.pop();
    hull.push(p);
  }
  if (hull.length < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { n: hull.length, required: 2 });
  const baseline = linear(hull.map((p) => p[0]), hull.map((p) => p[1]), s.x);
  return {
    y: s.y.map((v, i) => v - baseline[i]),
    overlays: [{ name: 'baseline', y: baseline }],
    report: { hullPoints: hull.length },
  };
}

export function spline(s, { anchors, kind = 'cubic', halfWidth = 0 }) {
  if (!Array.isArray(anchors) || anchors.length < 2) {
    throw new ScienceError('SCI_BAD_PARAM', { param: 'anchors', expected: 'at least 2 x positions' });
  }
  const ax = [...anchors].sort((a, b) => a - b);
  const ay = ax.map((x0) => {
    if (halfWidth > 0) {
      const [i0, i1] = rangeIndices(s.x, x0 - halfWidth, x0 + halfWidth);
      return mean(s.y.subarray(i0, i1 + 1));
    }
    return valueAt(s.x, s.y, x0);
  });
  const baseline = kind === 'linear' || ax.length === 2
    ? linear(ax, ay, s.x)
    : naturalCubicSpline(ax, ay)(s.x);
  return {
    y: s.y.map((v, i) => v - baseline[i]),
    overlays: [{ name: 'baseline', y: baseline }],
    report: { anchors: ax.map((x0, i) => [x0, ay[i]]) },
  };
}
