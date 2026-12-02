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
// Missing data: require-complete. Grid: must be evenly spaced.
// Ref.: Savitzky & Golay, Anal. Chem. 36 (1964) 1627;
//       Schafer, IEEE Signal Process. Mag. 28 (2011) 111.
// ============================================================

import { qrThin, pinvRow } from '../../core/linalg/qr.js';
import { requireUniform, requireComplete } from '../../core/grid.js';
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

/** Spectrum-level operation (registered as smooth.savgol). */
export function savgol(s, { window, order }) {
  requireComplete(s.y, 'smooth.savgol');
  requireUniform(s.x, 'smooth.savgol');
  return { y: savgolArray(s.y, { window, order }) };
}

/** derivative.savgol: d^m y / dx^m in units of y per x-unit^m. */
export function savgolDerivative(s, { window, order, deriv }) {
  requireComplete(s.y, 'derivative.savgol');
  const delta = requireUniform(s.x, 'derivative.savgol');
  return {
    y: savgolArray(s.y, { window, order, deriv, delta }),
    changes: { yQuantity: 'derivative', meta: { derivativeOrder: deriv, derivativeOf: s.yQuantity } },
  };
}
