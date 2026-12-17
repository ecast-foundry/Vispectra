// ============================================================
// SCIENCE — SIGNAL — SMOOTH — SAVITZKY–GOLAY
// ============================================================
// Local polynomial least squares over a sliding window. Also the
// engine behind derivative.savgol (orders 1–4).
//
// Edge handling matches scipy.signal.savgol_filter(mode='interp'):
// the first and last half-windows are taken from a polynomial fit
// to the first and last full windows (ADR-0106 parity).
//
// Missing data: require-complete. Grid: the filter needs even spacing.
// With grid = 'auto' (default) an uneven x is handled here: the data
// are linearly resampled onto an even grid with the same number of
// points, filtered, and interpolated back onto the original x; an info
// diagnostic (SCI_GRID_RESAMPLED) says so on the step. grid = 'strict'
// refuses uneven data instead (SCI_NONUNIFORM_GRID), as before.
// Ref.: Savitzky & Golay, Anal. Chem. 36 (1964) 1627;
//       Schafer, IEEE Signal Process. Mag. 28 (2011) 111.
// ============================================================

import { qrThin, pinvRow } from '../../core/linalg/qr.js';
import { requireUniform, requireComplete, gridDeviation, UNIFORM_TOLERANCE } from '../../core/grid.js';
import { linear } from '../../core/interp.js';
import { ScienceError } from '../../core/errors.js';

function factorial(k) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return f;
}

/**
 * Savitzky–Golay filter on raw arrays.
 * @param {Float64Array} y
 * @param {object} o  { window, order, deriv = 0, delta = 1 }
 */
export function savgolArray(y, { window, order, deriv = 0, delta = 1 }) {
  const n = y.length;
  if (!Number.isInteger(window) || window < 3 || window % 2 === 0) {
    throw new ScienceError('SCI_BAD_PARAM', { param: 'window', value: window, expected: 'odd integer ≥ 3' });
  }
  if (!Number.isInteger(order) || order < 0 || order >= window) {
    throw new ScienceError('SCI_BAD_PARAM', { param: 'order', value: order, expected: `0 ≤ order < window (${window})` });
  }
  if (deriv > order) {
    throw new ScienceError('SCI_BAD_PARAM', { param: 'deriv', value: deriv, expected: `≤ order (${order})` });
  }
  if (window > n) throw new ScienceError('SCI_WINDOW_TOO_LARGE', { window, n });

  const h = (window - 1) / 2;
  const p = order + 1;
  // Design matrix on u = (t − h)/h ∈ [−1, 1], t = 0..window−1.
  const U = new Float64Array(window * p);
  for (let t = 0; t < window; t++) {
    const u = (t - h) / h;
    let v = 1;
    for (let j = 0; j < p; j++) { U[t * p + j] = v; v *= u; }
  }
  const qr = qrThin(U, window, p);
  // pinv(U): row j gives coefficient a_j of u^j from the window values.
  const P = [];
  for (let j = 0; j < p; j++) P.push(pinvRow(qr, j));

  const scale = 1 / (h ** deriv * delta ** deriv);
  const centre = P[deriv].map((c) => c * factorial(deriv) * scale);

  const out = new Float64Array(n);
  for (let i = h; i < n - h; i++) {
    let s = 0;
    for (let k = 0; k < window; k++) s += centre[k] * y[i - h + k];
    out[i] = s;
  }

  // Edges: fit the first/last full window and evaluate there.
  const fitEdge = (start, positions) => {
    const a = new Float64Array(p);
    for (let j = 0; j < p; j++) {
      let s = 0;
      for (let k = 0; k < window; k++) s += P[j][k] * y[start + k];
      a[j] = s;
    }
    for (const t of positions) {
      const u = (t - h) / h;
      // m-th derivative of Σ a_j u^j at u.
      let s = 0;
      for (let j = deriv; j < p; j++) {
        s += a[j] * (factorial(j) / factorial(j - deriv)) * u ** (j - deriv);
      }
      out[start + t] = s * scale;
    }
  };
  fitEdge(0, Array.from({ length: h }, (_, t) => t));
  fitEdge(n - window, Array.from({ length: h }, (_, k) => window - h + k));
  return out;
}

/**
 * Runs filter(y, delta) on an even grid. Uneven x with grid = 'auto':
 * resample (linear, same point count), filter, interpolate back.
 * Returns { y, diagnostics } on the original x.
 */
function onEvenGrid(s, op, grid, filter) {
  if (grid === 'strict' || s.x.length < 2) {
    return { y: filter(s.y, requireUniform(s.x, op)), diagnostics: [] };
  }
  const { step, deviation } = gridDeviation(s.x);
  if (deviation <= UNIFORM_TOLERANCE) return { y: filter(s.y, step), diagnostics: [] };
  const n = s.x.length;
  const even = Float64Array.from({ length: n }, (_, i) => s.x[0] + i * step);
  even[n - 1] = s.x[n - 1];
  const filtered = filter(linear(s.x, s.y, even), step);
  return {
    y: linear(even, filtered, s.x),
    diagnostics: [{ severity: 'info', code: 'SCI_GRID_RESAMPLED', params: { op, maxRelativeDeviation: deviation, step } }],
  };
}

/** Spectrum-level operation (registered as smooth.savgol). */
export function savgol(s, { window, order, grid = 'auto' }, audit = null) {
  requireComplete(s.y, 'smooth.savgol');
  const r = onEvenGrid(s, 'smooth.savgol', grid, (y) => savgolArray(y, { window, order }));
  if (audit && s.x.length > 1) {
    const span = Math.abs(s.x[s.x.length - 1] - s.x[0]) / (s.x.length - 1);
    audit.note('AUDIT_SAVGOL_WINDOW', { window, order, span: window * span, unit: s.xUnit, resampled: r.diagnostics.length > 0 });
  }
  return r;
}

/** derivative.savgol: d^m y / dx^m in units of y per x-unit^m. */
export function savgolDerivative(s, { window, order, deriv, grid = 'auto' }) {
  requireComplete(s.y, 'derivative.savgol');
  const r = onEvenGrid(s, 'derivative.savgol', grid, (y, delta) => savgolArray(y, { window, order, deriv, delta }));
  return {
    ...r,
    changes: { yQuantity: 'derivative', meta: { derivativeOrder: deriv, derivativeOf: s.yQuantity } },
  };
}
