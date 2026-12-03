// science/core.test.js — numerical core
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { differencePenaltyBand, choleskyBandInPlace, choleskyBandSolve } from '../../src/science/core/linalg/banded.js';
import { lstsq, covarianceFromJacobian } from '../../src/science/core/linalg/qr.js';
import { polyfit } from '../../src/science/core/poly.js';
import { linear, naturalCubicSpline } from '../../src/science/core/interp.js';
import { median, mad, std } from '../../src/science/core/stats.js';
import { requireUniform, requireComplete } from '../../src/science/core/grid.js';

const close = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('banded: D₂ᵀD₂ band has the known pentadiagonal pattern', () => {
  const n = 6, p = 2, w = p + 1;
  const B = differencePenaltyBand(n, 2);
  // Diagonal of D₂ᵀD₂: 1, 5, 6, 6, 5, 1
  assert.deepEqual([...Array(n)].map((_, i) => B[i * w]), [1, 5, 6, 6, 5, 1]);
  // First sub-diagonal: −2, −4, −4, −4, −2
  assert.deepEqual([...Array(n - 1)].map((_, i) => B[(i + 1) * w + 1]), [-2, -4, -4, -4, -2]);
  // Second sub-diagonal: 1
  assert.deepEqual([...Array(n - 2)].map((_, i) => B[(i + 2) * w + 2]), [1, 1, 1, 1]);
});

test('banded: Cholesky solve matches a dense reference', () => {
  // A = tridiagonal(−1, 4, −1), b = 1..5 → known solution by dense elimination.
  const n = 5, p = 1, w = 2;
  const A = new Float64Array(n * w);
  for (let i = 0; i < n; i++) { A[i * w] = 4; if (i) A[i * w + 1] = -1; }
  const b = Float64Array.from([1, 2, 3, 4, 5]);
  choleskyBandInPlace(A, n, p);
  const x = choleskyBandSolve(A, n, p, b);
  // Check A x = b.
  for (let i = 0; i < n; i++) {
    const r = 4 * x[i] - (i ? x[i - 1] : 0) - (i < n - 1 ? x[i + 1] : 0);
    close(r, b[i], 1e-12);
  }
});

test('qr: least squares recovers exact line', () => {
  const m = 6, A = new Float64Array(m * 2), b = new Float64Array(m);
  for (let i = 0; i < m; i++) { A[i * 2] = 1; A[i * 2 + 1] = i; b[i] = 3 - 0.5 * i; }
  const c = lstsq(A, m, 2, b);
  close(c[0], 3); close(c[1], -0.5);
});

test('qr: covariance of a straight-line fit matches the textbook formula', () => {
  const xs = [0, 1, 2, 3, 4], m = 5, s2 = 0.04;
  const J = new Float64Array(m * 2);
  xs.forEach((x, i) => { J[i * 2] = 1; J[i * 2 + 1] = x; });
  const C = covarianceFromJacobian(J, m, 2, s2);
  const sxx = xs.reduce((a, x) => a + (x - 2) ** 2, 0); // 10
  close(C[3], s2 / sxx, 1e-12);                          // var(slope)
  close(C[0], s2 * (1 / m + 4 / sxx), 1e-12);            // var(intercept)
});

test('polyfit: exact cubic is reproduced, NaN ignored', () => {
  const x = [0, 1, 2, 3, 4, 5, 6], y = x.map((v) => 1 - 2 * v + 0.5 * v ** 3);
  y[3] = NaN;
  const f = polyfit(x, y, 3);
  const v = f.evaluate([3, 10]);
  close(v[0], 1 - 6 + 13.5, 1e-9);
  close(v[1], 1 - 20 + 500, 1e-7);
});

test('interp: linear and natural cubic spline', () => {
  close(linear([0, 1, 2], [0, 10, 0], 0.25), 2.5);
  // A natural spline through collinear points is that line.
  const s = naturalCubicSpline([0, 1, 3, 4], [1, 3, 7, 9]);
  close(s(2), 5); close(s(-1), -1); close(s(5), 11);
});

test('stats: median, MAD, sample std ignore NaN', () => {
  assert.equal(median([3, NaN, 1, 2]), 2);
  assert.equal(mad([1, 2, 3, 4, 100]), 1);
  close(std([2, 4, 4, 4, 5, 5, 7, 9]), Math.sqrt(32 / 7));
});

test('grid: uniform check and completeness', () => {
  assert.equal(requireUniform([1, 2, 3, 4], 'op'), 1);
  assert.throws(() => requireUniform([1, 2, 3.5, 4], 'op'), { code: 'SCI_NONUNIFORM_GRID' });
  assert.throws(() => requireComplete([1, NaN], 'op'), { code: 'SCI_MISSING_DATA' });
});
