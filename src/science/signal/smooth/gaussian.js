// ============================================================
// SCIENCE — SIGNAL — SMOOTH — GAUSSIAN KERNEL
// ============================================================
// Port of processor.smoothGaussian (σ = window/3, renormalized
// over available neighbours). Kept for continuity; Savitzky–Golay
// or Whittaker are preferred for quantitative work.
// Missing data: propagate.
// ============================================================

import { ScienceError } from '../../core/errors.js';

export function gaussianArray(y, window) {
  if (!Number.isInteger(window) || window < 3) {
    throw new ScienceError('SCI_BAD_PARAM', { param: 'window', value: window, expected: 'integer ≥ 3' });
  }
  const sigma = window / 3;
  const h = Math.floor(window / 2);
  const kernel = new Float64Array(2 * h + 1);
  for (let i = -h; i <= h; i++) kernel[i + h] = Math.exp(-(i * i) / (2 * sigma * sigma));

  const n = y.length;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(y[i])) { out[i] = NaN; continue; }
    let s = 0, ws = 0;
    for (let j = -h; j <= h; j++) {
      const k = i + j;
      if (k < 0 || k >= n || !Number.isFinite(y[k])) continue;
      s += kernel[j + h] * y[k];
      ws += kernel[j + h];
    }
    out[i] = s / ws;
  }
  return out;
}

export function gaussian(s, { window }) {
  return { y: gaussianArray(s.y, window) };
}
