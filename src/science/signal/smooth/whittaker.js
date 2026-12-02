// ============================================================
// SCIENCE — SIGNAL — SMOOTH — WHITTAKER–EILERS
// ============================================================
// Minimizes  Σ wᵢ (yᵢ − zᵢ)² + λ Σ (Δᵈ z)².
// Missing points get w = 0, so the smoother interpolates through
// gaps (missing-data policy: weight, ADR-0108). Differences are
// taken over the index, as in Eilers (2003).
//
// Ref.: Eilers, Anal. Chem. 75 (2003) 3631.
// ============================================================

import { differencePenaltyBand, solvePenalized } from '../../core/linalg/banded.js';

export function whittakerArray(y, { lambda, order = 2, weights = null }) {
  const n = y.length;
  const w = new Float64Array(n);
  const yy = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ok = Number.isFinite(y[i]);
    w[i] = ok ? (weights ? weights[i] : 1) : 0;
    yy[i] = ok ? y[i] : 0;
  }
  const P = differencePenaltyBand(n, order);
  return solvePenalized(w, yy, lambda, P, order);
}

export function whittaker(s, { lambda, order }) {
  return { y: whittakerArray(s.y, { lambda, order }) };
}
