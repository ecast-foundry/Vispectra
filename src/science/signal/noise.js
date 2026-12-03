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

import { minMax, noiseSigma as coreNoiseSigma } from '../core/stats.js';
import { estimate, makeResult } from '../model/result.js';
import { ScienceError } from '../core/errors.js';

export function noiseSigma(y) {
  const sigma = coreNoiseSigma(y);
  if (Number.isNaN(sigma)) throw new ScienceError('SCI_TOO_FEW_POINTS', { op: 'noise.estimate', n: Math.max(y.length - 2, 0), required: 5 });
  return sigma;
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
