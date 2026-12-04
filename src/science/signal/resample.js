// ============================================================
// SCIENCE — SIGNAL — RESAMPLE TO A UNIFORM GRID
// ============================================================
// Real instruments do not always record evenly spaced points (a
// Cary 60 export in examples/uv-vis/instrument/ varies by ±3 % in step). Methods that
// assume even spacing (Savitzky–Golay, FFT) refuse such data
// (ADR-0108); this explicit step resamples it first.
//
// The new grid spans the finite data range (or `range`, so several
// spectra can share one grid) with `step` (default: the mean step).
// Grid points outside the data are left missing, never
// extrapolated. Values come from linear or natural cubic spline
// interpolation of the finite points; gaps wider than `max_gap`
// steps stay missing instead of being bridged.
// ============================================================

import { linear, naturalCubicSpline } from '../core/interp.js';
import { ScienceError } from '../core/errors.js';

export function interpolateUniform(s, { step = null, range = null, method = 'linear', max_gap = 3 }) {
  const xs = [], ys = [];
  for (let i = 0; i < s.x.length; i++) if (Number.isFinite(s.y[i])) { xs.push(s.x[i]); ys.push(s.y[i]); }
  if (xs.length < 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op: 'interpolate.uniform', n: xs.length, required: 2 });
  // Grid: `range` if given (lets several spectra share one grid), else the data range.
  const x0 = range ? Math.min(...range) : xs[0];
  const x1 = range ? Math.max(...range) : xs[xs.length - 1];
  const h = step ?? (xs[xs.length - 1] - xs[0]) / (xs.length - 1);
  if (!(h > 0)) throw new ScienceError('SCI_BAD_PARAM', { param: 'step', value: h, expected: '> 0' });
  const n = Math.floor((x1 - x0) / h + 1e-9) + 1;
  const grid = Float64Array.from({ length: n }, (_, i) => x0 + i * h);
  const values = method === 'cubic' ? naturalCubicSpline(xs, ys)(grid) : linear(xs, ys, grid);

  // Never extrapolate beyond the data; keep wide gaps missing.
  let j = 0, bridged = 0;
  for (let i = 0; i < n; i++) {
    if (grid[i] < xs[0] - 1e-9 * h || grid[i] > xs[xs.length - 1] + 1e-9 * h) { values[i] = NaN; continue; }
    while (j < xs.length - 2 && xs[j + 1] <= grid[i]) j++;
    if (xs[j + 1] - xs[j] > max_gap * h && grid[i] > xs[j] && grid[i] < xs[j + 1]) { values[i] = NaN; bridged++; }
  }
  const diagnostics = bridged
    ? [{ severity: 'info', code: 'SCI_GAP_LEFT_MISSING', params: { points: bridged } }]
    : [];
  return {
    x: grid, y: values,
    changes: { meta: { resampled: { step: h, method, from: s.x.length, to: n } } },
    report: { step: h, points: n, method },
    diagnostics,
  };
}
