// ============================================================
// SCIENCE — SIGNAL — NOISE ESTIMATION
// ============================================================
// σ from the second differences: for white noise of variance σ²,
// Δ²y has variance 6σ², while a smooth signal contributes almost
// nothing. The median absolute deviation makes the estimate
// robust to peaks and spikes:
//
//     σ̂ = 1.4826 · MAD(Δ²y) / √6
//
// SNR is reported as (max − min) / σ̂ over the finite points.
// Assumes roughly even spacing.
// ============================================================

import { mad, minMax, MAD_TO_SIGMA } from '../core/stats.js';
import { estimate, makeResult } from '../model/result.js';
import { ScienceError } from '../core/errors.js';

export function noiseSigma(y) {
  const d2 = [];
  for (let i = 1; i < y.length - 1; i++) {
    const a = y[i - 1], b = y[i], c = y[i + 1];
    if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) d2.push(a - 2 * b + c);
  }
  if (d2.length < 5) throw new ScienceError('SCI_TOO_FEW_POINTS', { op: 'noise.estimate', n: d2.length, required: 5 });
  return (MAD_TO_SIGMA * mad(Float64Array.from(d2))) / Math.sqrt(6);
}

export function noiseEstimate(s) {
  const sigma = noiseSigma(s.y);
  const [lo, hi] = minMax(s.y);
  const snr = sigma > 0 ? (hi - lo) / sigma : Infinity;
  return makeResult('scalar', {
    sigma: estimate(sigma, { method: 'MAD of second differences' }),
    snr: estimate(snr, { method: '(max − min) / σ' }),
  });
}
