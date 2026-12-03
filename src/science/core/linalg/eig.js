// ============================================================
// SCIENCE — CORE — SYMMETRIC EIGENDECOMPOSITION (cyclic Jacobi)
// ============================================================
// For small dense symmetric matrices (k ≤ a few hundred): the Gram
// matrix of a series, D·Dᵀ, whose eigenvalues are the squared
// singular values of D. Jacobi is slow for big k but accurate to
// machine precision for every eigenvalue, small ones included.
//
// Ref.: Golub & Van Loan, Matrix Computations, 4th ed., §8.5.
// ============================================================

/**
 * @param {Float64Array|number[]} A  k×k symmetric, row-major (not modified)
 * @param {number} k
 * @returns {{ values: Float64Array, vectors: Float64Array }}
 *   values in descending order; vectors k×k row-major, column j is the
 *   eigenvector of values[j].
 */
export function symmetricEigen(A, k, { maxSweeps = 100, tol = 1e-15 } = {}) {
  const a = Float64Array.from(A);
  const v = new Float64Array(k * k);
  for (let i = 0; i < k; i++) v[i * k + i] = 1;

  const offNorm = () => {
    let s = 0;
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) s += a[i * k + j] ** 2;
    return Math.sqrt(s);
  };
  let scale = 0;
  for (let i = 0; i < k * k; i++) scale = Math.max(scale, Math.abs(a[i]));

  for (let sweep = 0; sweep < maxSweeps && offNorm() > tol * (scale || 1); sweep++) {
    for (let p = 0; p < k - 1; p++) {
      for (let q = p + 1; q < k; q++) {
        const apq = a[p * k + q];
        if (apq === 0) continue;
        const app = a[p * k + p], aqq = a[q * k + q];
        const theta = (aqq - app) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let r = 0; r < k; r++) {
          const arp = a[r * k + p], arq = a[r * k + q];
          a[r * k + p] = c * arp - s * arq;
          a[r * k + q] = s * arp + c * arq;
        }
        for (let r = 0; r < k; r++) {
          const apr = a[p * k + r], aqr = a[q * k + r];
          a[p * k + r] = c * apr - s * aqr;
          a[q * k + r] = s * apr + c * aqr;
        }
        for (let r = 0; r < k; r++) {
          const vrp = v[r * k + p], vrq = v[r * k + q];
          v[r * k + p] = c * vrp - s * vrq;
          v[r * k + q] = s * vrp + c * vrq;
        }
      }
    }
  }

  const order = Array.from({ length: k }, (_, i) => i).sort((i, j) => a[j * k + j] - a[i * k + i]);
  const values = Float64Array.from(order, (i) => a[i * k + i]);
  const vectors = new Float64Array(k * k);
  order.forEach((src, dst) => { for (let r = 0; r < k; r++) vectors[r * k + dst] = v[r * k + src]; });
  return { values, vectors };
}
