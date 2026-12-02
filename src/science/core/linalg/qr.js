// ============================================================
// SCIENCE — CORE — LINALG — QR
// ============================================================
// Householder QR for small, dense, tall matrices (m ≥ n), used for
// polynomial least squares and Savitzky–Golay coefficients.
//
// Matrices are row-major Float64Array with explicit dimensions.
// Ref.: Golub & Van Loan, Matrix Computations, 4th ed., §5.1–5.3.
// ============================================================

import { ScienceError } from '../errors.js';

/**
 * Thin QR: A (m×n) = Q (m×n) · R (n×n).
 * @returns {{ Q: Float64Array, R: Float64Array, m: number, n: number }}
 */
export function qrThin(A, m, n) {
  if (m < n) throw new ScienceError('SCI_UNDERDETERMINED', { rows: m, cols: n });
  const R = Float64Array.from(A);
  const V = []; // Householder vectors
  for (let k = 0; k < n; k++) {
    let norm = 0;
    for (let i = k; i < m; i++) norm += R[i * n + k] ** 2;
    norm = Math.sqrt(norm);
    const v = new Float64Array(m - k);
    if (norm === 0) { V.push(v); continue; }
    const alpha = R[k * n + k] > 0 ? -norm : norm;
    for (let i = k; i < m; i++) v[i - k] = R[i * n + k];
    v[0] -= alpha;
    let vn = 0;
    for (let i = 0; i < v.length; i++) vn += v[i] * v[i];
    vn = Math.sqrt(vn);
    if (vn > 0) for (let i = 0; i < v.length; i++) v[i] /= vn;
    V.push(v);
    for (let j = k; j < n; j++) {
      let s = 0;
      for (let i = k; i < m; i++) s += v[i - k] * R[i * n + j];
      for (let i = k; i < m; i++) R[i * n + j] -= 2 * v[i - k] * s;
    }
  }
  // Form thin Q by applying reflectors to the first n columns of I.
  const Q = new Float64Array(m * n);
  for (let j = 0; j < n; j++) Q[j * n + j] = 1;
  for (let k = n - 1; k >= 0; k--) {
    const v = V[k];
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let i = k; i < m; i++) s += v[i - k] * Q[i * n + j];
      for (let i = k; i < m; i++) Q[i * n + j] -= 2 * v[i - k] * s;
    }
  }
  const Rn = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) Rn[i * n + j] = R[i * n + j];
  for (let i = 0; i < n; i++) {
    if (Math.abs(Rn[i * n + i]) < 1e-12 * Math.abs(Rn[0])) {
      throw new ScienceError('SCI_RANK_DEFICIENT', { column: i });
    }
  }
  return { Q, R: Rn, m, n };
}

/** Least squares: minimizes ‖A x − b‖₂. */
export function lstsq(A, m, n, b) {
  const { Q, R } = qrThin(A, m, n);
  const qtb = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let i = 0; i < m; i++) s += Q[i * n + j] * b[i];
    qtb[j] = s;
  }
  return backSubstitute(R, n, qtb);
}

/** Solves R x = b for upper-triangular R (n×n). */
export function backSubstitute(R, n, b) {
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= R[i * n + j] * x[j];
    x[i] = s / R[i * n + i];
  }
  return x;
}

/**
 * Parameter covariance of a least-squares fit from its Jacobian:
 * Cov = s² (JᵀJ)⁻¹ = s² R⁻¹ R⁻ᵀ, with J (m×k) row-major.
 */
export function covarianceFromJacobian(J, m, k, s2) {
  const { R } = qrThin(J, m, k);
  // Inverse of upper-triangular R.
  const Ri = new Float64Array(k * k);
  for (let c = 0; c < k; c++) {
    for (let i = k - 1; i >= 0; i--) {
      let s = i === c ? 1 : 0;
      for (let j = i + 1; j < k; j++) s -= R[i * k + j] * Ri[j * k + c];
      Ri[i * k + c] = s / R[i * k + i];
    }
  }
  const C = new Float64Array(k * k);
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      let s = 0;
      for (let l = 0; l < k; l++) s += Ri[i * k + l] * Ri[j * k + l];
      C[i * k + j] = s2 * s;
    }
  }
  return C;
}

/**
 * Row `r` of the pseudo-inverse of A (n×n part from QR):
 * pinv(A) = R⁻¹ Qᵀ, so row r = (Q · R⁻ᵀ e_r)ᵀ.
 */
export function pinvRow(qr, r) {
  const { Q, R, m, n } = qr;
  // Solve Rᵀ v = e_r (forward substitution, Rᵀ is lower-triangular).
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = i === r ? 1 : 0;
    for (let j = 0; j < i; j++) s -= R[j * n + i] * v[j];
    v[i] = s / R[i * n + i];
  }
  const row = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += Q[i * n + j] * v[j];
    row[i] = s;
  }
  return row;
}
