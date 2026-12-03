// ============================================================
// SCIENCE — FIT — GOODNESS OF FIT
// ============================================================
//   χ² = Σ rᵢ²            χ²ᵣ = χ² / (n − k)
//   R² = 1 − χ² / Σ (yᵢ − ȳ)²
//   AIC = n ln(χ²/n) + 2k       BIC = n ln(χ²/n) + k ln n
// (AIC/BIC as in lmfit, for comparing models on the same data.)
// Correlation rᵢⱼ = Cᵢⱼ / √(Cᵢᵢ Cⱼⱼ); |r| > 0.95 means the data
// cannot tell the two parameters apart.
// ============================================================

export const HIGH_CORRELATION = 0.95;

export function fitMetrics(y, residuals, k) {
  const n = residuals.length;
  let chi2 = 0, my = 0;
  for (let i = 0; i < n; i++) { chi2 += residuals[i] ** 2; my += y[i]; }
  my /= n;
  let sst = 0;
  for (let i = 0; i < n; i++) sst += (y[i] - my) ** 2;
  const dof = n - k;
  return {
    n, k, dof, chi2,
    reduced_chi2: dof > 0 ? chi2 / dof : null,
    r2: sst > 0 ? 1 - chi2 / sst : null,
    aic: n * Math.log(chi2 / n) + 2 * k,
    bic: n * Math.log(chi2 / n) + k * Math.log(n),
  };
}

/** Correlation matrix (k×k nested arrays) from a flat covariance. */
export function correlation(cov, k) {
  const C = [];
  for (let i = 0; i < k; i++) {
    C.push([]);
    for (let j = 0; j < k; j++) {
      const d = Math.sqrt(cov[i * k + i] * cov[j * k + j]);
      C[i].push(d > 0 ? cov[i * k + j] / d : null);
    }
  }
  return C;
}

/** Pairs of parameters with |r| above the threshold. */
export function correlatedPairs(corr, names, threshold = HIGH_CORRELATION) {
  const pairs = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const r = corr[i][j];
      if (r !== null && Math.abs(r) > threshold) pairs.push({ a: names[i], b: names[j], r });
    }
  }
  return pairs;
}

/**
 * Standard error of a derived quantity q(p) by the delta method:
 * var q = ∇qᵀ C ∇q, gradient by central differences.
 */
export function deltaMethodSE(q, p, cov) {
  if (!cov) return null;
  const k = p.length;
  const g = new Float64Array(k);
  for (let j = 0; j < k; j++) {
    const h = 1e-6 * (Math.abs(p[j]) + 1e-6);
    const a = p.slice(), b = p.slice();
    a[j] -= h; b[j] += h;
    g[j] = (q(b) - q(a)) / (2 * h);
  }
  let v = 0;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) v += g[i] * cov[i * k + j] * g[j];
  return v >= 0 && Number.isFinite(v) ? Math.sqrt(v) : null;
}
