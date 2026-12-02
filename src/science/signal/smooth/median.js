// ============================================================
// SCIENCE — SIGNAL — SMOOTH — MEDIAN (despiking)
// ============================================================
// Each point becomes the median of its window. Near the ends the
// window shrinks symmetrically (no padding, so no invented values).
// Missing data: propagate (a missing centre stays missing; missing
// neighbours are ignored).
//
// Ref.: Tukey, Exploratory Data Analysis (1977).
// ============================================================

import { median } from '../../core/stats.js';
import { ScienceError } from '../../core/errors.js';

export function medianArray(y, window) {
  if (!Number.isInteger(window) || window < 3 || window % 2 === 0) {
    throw new ScienceError('SCI_BAD_PARAM', { param: 'window', value: window, expected: 'odd integer ≥ 3' });
  }
  const n = y.length;
  const h = (window - 1) / 2;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(y[i])) { out[i] = NaN; continue; }
    const r = Math.min(h, i, n - 1 - i);
    out[i] = median(y.subarray(i - r, i + r + 1));
  }
  return out;
}

export function medianFilter(s, { window }) {
  return { y: medianArray(s.y, window) };
}
