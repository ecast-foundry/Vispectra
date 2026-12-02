// ============================================================
// SCIENCE — CORE — LINALG — BANDED
// ============================================================
// Symmetric positive-definite banded systems, solved by banded
// Cholesky in O(n·p²) time and O(n·p) memory (ADR-0105).
//
// Storage ("lower band"): a matrix with p sub-diagonals is a
// Float64Array of n·(p+1) values, where
//     band[i·(p+1) + k] = A(i, i − k),   k = 0..p.
// Entries with i − k < 0 are unused.
//
// Used by: Whittaker smoother, AsLS / arPLS / airPLS baselines.
// Ref.: Golub & Van Loan, Matrix Computations, 4th ed., §4.3.
// ============================================================

import { ScienceError } from '../errors.js';

/**
 * Lower band of DᵀD, where D is the (n−d)×n difference matrix of
 * order d. Bandwidth p = d.
 */
export function differencePenaltyBand(n, d) {
  if (n <= d) throw new ScienceError('SCI_TOO_FEW_POINTS', { n, required: d + 1 });
  // Coefficients of the d-th difference: (−1)^(d−k)·C(d, k).
  const c = new Float64Array(d + 1);
  for (let k = 0; k <= d; k++) {
    c[k] = ((d - k) % 2 ? -1 : 1) * binomial(d, k);
  }
  const p = d;
  const w = p + 1;
  const band = new Float64Array(n * w);
  for (let r = 0; r + d < n; r++) {
    for (let a = 0; a <= d; a++) {
      for (let b = 0; b <= a; b++) {
        // Entry (r+a, r+b) with a ≥ b lives in the lower band.
        band[(r + a) * w + (a - b)] += c[a] * c[b];
      }
    }
  }
  return band;
}

function binomial(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/**
 * Solves (diag(w) + λ·P) z = w ⊙ y, where P is given as a lower band
 * of bandwidth p. This is the normal equation of every penalized
 * least-squares smoother in the module.
 */
export function solvePenalized(w, y, lambda, penaltyBand, p) {
  const n = y.length;
  const width = p + 1;
  const A = new Float64Array(n * width);
  const rhs = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k <= p; k++) A[i * width + k] = lambda * penaltyBand[i * width + k];
    A[i * width] += w[i];
    rhs[i] = w[i] === 0 ? 0 : w[i] * y[i];
  }
  choleskyBandInPlace(A, n, p);
  return choleskyBandSolve(A, n, p, rhs);
}

/** Overwrites the lower band A with its Cholesky factor L. */
export function choleskyBandInPlace(A, n, p) {
  const w = p + 1;
  for (let i = 0; i < n; i++) {
    const j0 = Math.max(0, i - p);
    for (let j = j0; j <= i; j++) {
      let s = A[i * w + (i - j)];
      for (let k = j0; k < j; k++) {
        if (j - k > p) continue;
        s -= A[i * w + (i - k)] * A[j * w + (j - k)];
      }
      if (i === j) {
        if (!(s > 0)) throw new ScienceError('SCI_NOT_POSITIVE_DEFINITE', { row: i });
        A[i * w] = Math.sqrt(s);
      } else {
        A[i * w + (i - j)] = s / A[j * w];
      }
    }
  }
  return A;
}

/** Solves L Lᵀ x = b given the banded Cholesky factor L. */
export function choleskyBandSolve(L, n, p, b) {
  const w = p + 1;
  const x = Float64Array.from(b);
  // Forward: L z = b
  for (let i = 0; i < n; i++) {
    let s = x[i];
    for (let k = Math.max(0, i - p); k < i; k++) s -= L[i * w + (i - k)] * x[k];
    x[i] = s / L[i * w];
  }
  // Backward: Lᵀ x = z
  for (let i = n - 1; i >= 0; i--) {
    let s = x[i];
    for (let k = i + 1; k <= Math.min(n - 1, i + p); k++) s -= L[k * w + (k - i)] * x[k];
    x[i] = s / L[i * w];
  }
  return x;
}
