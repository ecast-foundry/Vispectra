// ============================================================
// SCIENCE — FIT — TREND (regression on the curve itself)
// ============================================================
// Least squares of y on x over a range, with the statistics that say
// how far the model can be trusted:
//
//   linear          y = a + b·x
//   linear_origin   y = b·x
//   polynomial      y = c₀ + c₁·x + … + c_d·x^d        (d = 2…6)
//   logarithmic     y = a + b·ln x                     (x > 0)
//   exponential     y = a·e^(b·x)                      (nonlinear)
//   power           y = a·x^b                          (x > 0, nonlinear)
//
// Every model is fitted to y itself, as scipy.optimize.curve_fit does.
// (Spreadsheet trendlines fit ln y for exponential and power models,
// which weighs the points differently and gives other numbers.)
// Linear models: QR on the design matrix, with x scaled by max|x| for
// conditioning (θ_j = c_j·S^j, undone after). Nonlinear ones:
// Levenberg–Marquardt from the log-linear fit, in centred (exp) or
// scaled (power) form, mapped back with the delta method.
//
// Parameters: value ± SE, CI = ± t(1−α/2, n−k)·SE, p of H₀: θ = 0.
// Quality: R² = 1 − SSR/SST (centred, also through the origin, so it can
// be negative), adjusted R², s_y/x = √(SSR/(n−k)), Durbin–Watson, and
// the Wald–Wolfowitz runs test on the signs of the residuals (fewer runs
// than chance = the model misses the shape, whatever R² says).
// Band at x₀: ŷ ± t·√(gᵀ C g) (confidence) or ± t·√(gᵀ C g + s²)
// (prediction), g the gradient of the model in its parameters.
// Residuals that follow each other (runs test p < 0.01: noise smoothed or
// correlated by the detector, or a shape the model misses) carry less
// information than their number says: the covariance is widened by the
// long-run variance ratio 1 + 2·Σρₗ (ρ the residuals' autocorrelation, up
// to the first lag where it is no longer above 2/√n), and said. On
// simulated lines with smoothed noise the ± covered the slope 41 % of the
// time before, 90 % after.
//
// Ref.: Draper & Smith, "Applied Regression Analysis", 3rd ed. (1998),
// ch. 2–3, 24; Montgomery, Peck & Vining, "Introduction to Linear
// Regression Analysis", 5th ed. (2012), §2.4, §14.1 (Durbin–Watson);
// Wald & Wolfowitz, Ann. Math. Stat. 11 (1940) 147 (runs).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { lstsq, covarianceFromJacobian } from '../core/linalg/qr.js';
import { levenbergMarquardt } from '../core/lm.js';
import { tQuantile, tTwoSided } from '../core/distributions.js';
import { erfc } from '../core/special.js';
import { estimate, makeResult } from '../model/result.js';

export const TREND_MODELS = ['linear', 'linear_origin', 'polynomial', 'logarithmic', 'exponential', 'power'];
const OP = 'fit.trend';
const CURVE_POINTS = 256;

/** Points of the range with finite x and y (and x > 0 where the model needs it). */
function pick(s, range, needPositiveX) {
  const lo = range ? Math.min(range[0], range[1]) : -Infinity;
  const hi = range ? Math.max(range[0], range[1]) : Infinity;
  const x = [], y = [];
  let skipped = 0;
  for (let i = 0; i < s.x.length; i++) {
    const xi = s.x[i], yi = s.y[i];
    if (!(xi >= lo && xi <= hi)) continue;
    if (!Number.isFinite(xi) || !Number.isFinite(yi)) continue;
    if (needPositiveX && !(xi > 0)) { skipped++; continue; }
    x.push(xi); y.push(yi);
  }
  if (range && !x.length) throw new ScienceError('SCI_EMPTY_RANGE', { op: OP, from: range[0], to: range[1] });
  return { x, y, skipped };
}

// ── Models ──────────────────────────────────────────────────
// Each one: names, fit(x, y) → { theta, cov, converged }, value(theta, x),
// grad(theta, x) (in the fitted parameters), and toPublic(theta, cov) →
// { values, cov } of the reported parameters.

function linearModel(names, basisOf) {
  return {
    names,
    linear: true,
    fit(x, y) {
      const S = Math.max(...x.map(Math.abs)) || 1;
      const basis = basisOf(S);
      const m = x.length, k = names.length;
      const A = new Float64Array(m * k);
      x.forEach((xi, i) => basis(xi).forEach((v, j) => { A[i * k + j] = v; }));
      const theta = Array.from(lstsq(A, m, k, Float64Array.from(y)));
      if (!theta.every(Number.isFinite)) throw new ScienceError('SCI_RANK_DEFICIENT', { op: OP });
      let ssr = 0;
      x.forEach((xi, i) => { ssr += (basis(xi).reduce((s, v, j) => s + v * theta[j], 0) - y[i]) ** 2; });
      const cov = covarianceFromJacobian(A, m, k, ssr / (m - k));
      if (!cov.every(Number.isFinite)) throw new ScienceError('SCI_RANK_DEFICIENT', { op: OP });
      this.basis = basis;
      this.S = S;
      return { theta, cov, converged: true };
    },
    value(theta, x) { return this.basis(x).reduce((s, v, j) => s + v * theta[j], 0); },
    grad(theta, x) { return this.basis(x); },
    toPublic(theta, cov) {
      // θ_j = c_j·S^(power_j): c = θ / S^p, C_c = C_θ / (S^pi S^pj).
      const p = this.powers;
      const f = p.map((q) => this.S ** -q);
      const k = theta.length;
      return {
        values: theta.map((v, j) => v * f[j]),
        cov: Array.from({ length: k * k }, (_, ij) => cov[ij] * f[Math.floor(ij / k)] * f[ij % k]),
      };
    },
  };
}

function polynomial(degree) {
  const names = Array.from({ length: degree + 1 }, (_, j) => `c${j}`);
  const m = linearModel(names, (S) => (x) => Array.from({ length: degree + 1 }, (_, j) => (x / S) ** j));
  m.powers = names.map((_, j) => j);
  return m;
}

const MODELS = {
  linear() {
    const m = linearModel(['a', 'b'], (S) => (x) => [1, x / S]);
    m.powers = [0, 1];
    return m;
  },
  linear_origin() {
    const m = linearModel(['b'], (S) => (x) => [x / S]);
    m.powers = [1];
    return m;
  },
  polynomial: (p) => polynomial(p.degree ?? 2),
  logarithmic() {
    const m = linearModel(['a', 'b'], () => (x) => [1, Math.log(x)]);
    m.powers = [0, 0];
    return m;
  },
  exponential: () => nonlinear('exp'),
  power: () => nonlinear('power'),
};

/**
 * y = A·e^(b·(x − x̄)) (exp) or y = A·(x/S)^b (power), fitted by LM from
 * the straight line through ln|y|; reported as a·e^(b·x) and a·x^b.
 */
function nonlinear(kind) {
  const isExp = kind === 'exp';
  return {
    names: ['a', 'b'],
    linear: false,
    fit(x, y, maxIter) {
      const ref = isExp ? x.reduce((s, v) => s + v, 0) / x.length : Math.max(...x);
      this.ref = ref;
      const u = (xi) => (isExp ? xi - ref : Math.log(xi / ref));
      // Start: ln|y| = ln|A| + b·u on the points of the main sign.
      const pos = y.filter((v) => v > 0).length, neg = y.filter((v) => v < 0).length;
      const sign = pos >= neg ? 1 : -1;
      const pts = x.map((xi, i) => [u(xi), y[i] * sign]).filter(([, v]) => v > 0);
      if (pts.length < 2) throw new ScienceError('SCI_TREND_SIGN', { op: OP, model: isExp ? 'exponential' : 'power' });
      const n = pts.length;
      const mu = pts.reduce((s, [a]) => s + a, 0) / n, ml = pts.reduce((s, [, v]) => s + Math.log(v), 0) / n;
      let sxx = 0, sxy = 0;
      pts.forEach(([a, v]) => { sxx += (a - mu) ** 2; sxy += (a - mu) * (Math.log(v) - ml); });
      const b0 = sxx > 0 ? sxy / sxx : 0;
      const A0 = sign * Math.exp(ml - b0 * mu);
      const us = x.map(u);
      const fit = levenbergMarquardt(
        (p) => Float64Array.from(us, (ui, i) => p[0] * Math.exp(p[1] * ui) - y[i]),
        [A0, b0],
        {
          maxIter,
          jacobian: (p) => {
            const J = new Float64Array(us.length * 2);
            us.forEach((ui, i) => { const e = Math.exp(p[1] * ui); J[2 * i] = e; J[2 * i + 1] = p[0] * ui * e; });
            return J;
          },
        },
      );
      if (!fit.cov || !fit.p.every(Number.isFinite)) throw new ScienceError('SCI_RANK_DEFICIENT', { op: OP });
      this.u = u;
      return { theta: fit.p, cov: Array.from(fit.cov), converged: fit.converged };
    },
    value(theta, x) { return theta[0] * Math.exp(theta[1] * this.u(x)); },
    grad(theta, x) {
      const ui = this.u(x), e = Math.exp(theta[1] * ui);
      return [e, theta[0] * ui * e];
    },
    toPublic(theta, cov) {
      // exp: a = A·e^(−b·x̄); power: a = A·S^(−b). Delta method with
      // J = [[∂a/∂A, ∂a/∂b], [0, 1]].
      const [A, b] = theta;
      const L = isExp ? -this.ref : -Math.log(this.ref);
      const e = Math.exp(b * L);
      const a = A * e;
      const J = [[e, A * L * e], [0, 1]];
      const C = [[cov[0], cov[1]], [cov[2], cov[3]]];
      const out = [];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        let s = 0;
        for (let k = 0; k < 2; k++) for (let l = 0; l < 2; l++) s += J[i][k] * C[k][l] * J[j][l];
        out.push(s);
      }
      return { values: [a, b], cov: out };
    },
  };
}

// ── Residual diagnostics ────────────────────────────────────

/** Durbin–Watson d on residuals in x order: ≈ 2 independent, → 0 correlated. */
/**
 * 1 + 2·Σρₗ over the lags whose autocorrelation is above 2/√n (stopping
 * at the first that is not; at most n/4), at least 1: how many times
 * larger the variance of a mean is than with independent residuals.
 */
export function longRunRatio(e) {
  const n = e.length;
  const m = e.reduce((a, v) => a + v, 0) / n;
  const c0 = e.reduce((a, v) => a + (v - m) ** 2, 0);
  if (!(c0 > 0)) return 1;
  let sum = 0;
  for (let l = 1; l <= Math.floor(n / 4); l++) {
    let c = 0;
    for (let i = l; i < n; i++) c += (e[i] - m) * (e[i - l] - m);
    const rho = c / c0;
    if (rho <= 2 / Math.sqrt(n)) break;
    sum += rho;
  }
  return Math.max(1, 1 + 2 * sum);
}

export function durbinWatson(e) {
  let num = 0, den = 0;
  for (let i = 0; i < e.length; i++) {
    den += e[i] * e[i];
    if (i) num += (e[i] - e[i - 1]) ** 2;
  }
  return den > 0 ? num / den : null;
}

/**
 * Wald–Wolfowitz runs test on the signs of the residuals (zeros left
 * out), normal approximation. Returns { runs, expected, z, p } or null
 * with fewer than 10 signs or one sign under 2.
 */
export function runsTest(e) {
  const s = e.filter((v) => v !== 0).map((v) => v > 0);
  const n1 = s.filter(Boolean).length, n2 = s.length - n1;
  if (s.length < 10 || n1 < 2 || n2 < 2) return null;
  let runs = 1;
  for (let i = 1; i < s.length; i++) if (s[i] !== s[i - 1]) runs++;
  const n = n1 + n2;
  const expected = (2 * n1 * n2) / n + 1;
  const variance = (2 * n1 * n2 * (2 * n1 * n2 - n)) / (n * n * (n - 1));
  if (!(variance > 0)) return null;
  const z = (runs - expected) / Math.sqrt(variance);
  return { runs, expected, z, p: erfc(Math.abs(z) / Math.SQRT2) };
}

// ── Equation text ───────────────────────────────────────────

const MINUS = '−';
function num(v) {
  if (!Number.isFinite(v)) return String(v);
  const a = Math.abs(v);
  const txt = a !== 0 && (a < 1e-3 || a >= 1e5) ? a.toExponential(3).replace(/e([+-]?)(\d+)/, (_, s, d) => `×10^${s === '-' ? MINUS : ''}${d}`) : String(Number(a.toPrecision(4)));
  return txt;
}
const term = (v, first) => (first ? (v < 0 ? MINUS : '') : (v < 0 ? ` ${MINUS} ` : ' + ')) + num(v);

/** The fitted equation as text (y = 0.01234·x + 4.56). */
export function equationText(model, values) {
  switch (model) {
    case 'linear': return `y = ${term(values[1], true)}·x${term(values[0], false)}`;
    case 'linear_origin': return `y = ${term(values[0], true)}·x`;
    case 'logarithmic': return `y = ${term(values[1], true)}·ln x${term(values[0], false)}`;
    case 'exponential': return `y = ${term(values[0], true)}·e^(${term(values[1], true)}·x)`;
    case 'power': return `y = ${term(values[0], true)}·x^${term(values[1], true)}`;
    default: {
      // polynomial: highest power first.
      let s = 'y = ';
      let first = true;
      for (let j = values.length - 1; j >= 0; j--) {
        s += term(values[j], first) + (j > 1 ? `·x^${j}` : j === 1 ? '·x' : '');
        first = false;
      }
      return s;
    }
  }
}

// ── The operation ───────────────────────────────────────────

/**
 * @param {import('../model/spectrum.js').Spectrum} s
 * @param {{ model?, degree?, range?, draw_range?, band?, level?, max_iter? }} p
 */
export function trend(s, p = {}) {
  const modelName = p.model || 'linear';
  if (!TREND_MODELS.includes(modelName)) throw new ScienceError('SCI_BAD_PARAM', { op: OP, param: 'model' });
  const needPositiveX = modelName === 'logarithmic' || modelName === 'power';
  const { x, y, skipped } = pick(s, p.range, needPositiveX);
  const model = MODELS[modelName](p);
  const k = model.names.length;
  const n = x.length;
  if (n < k + 1) throw new ScienceError('SCI_TOO_FEW_POINTS', { op: OP, n, required: k + 1 });

  const diagnostics = [];
  if (skipped) diagnostics.push({ severity: 'warn', code: 'SCI_TREND_NONPOSITIVE_X', params: { points: skipped } });

  const fit = model.fit(x, y, p.max_iter ?? 200);
  if (!fit.converged) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter: p.max_iter ?? 200 } });
  const { theta } = fit;
  let { cov } = fit;
  const dof = n - k;
  const residuals = x.map((xi, i) => y[i] - model.value(theta, xi));
  const runs = runsTest(residuals);
  const widen = runs && runs.z < 0 && runs.p < 0.01 ? longRunRatio(residuals) : 1;
  if (widen > 1) cov = cov.map((v) => v * widen);
  const ssr = residuals.reduce((a, e) => a + e * e, 0);
  const my = y.reduce((a, v) => a + v, 0) / n;
  const sst = y.reduce((a, v) => a + (v - my) ** 2, 0);
  const s2 = ssr / dof;
  const r2 = sst > 0 ? 1 - ssr / sst : null;
  const r2Adj = r2 === null || n - 1 <= 0 ? null : 1 - ((1 - r2) * (n - 1)) / dof;

  const level = p.level ?? 0.95;
  const tq = tQuantile(1 - (1 - level) / 2, dof);
  const pub = model.toPublic(theta, cov);
  if (widen > 1) diagnostics.push({ severity: 'info', code: 'SCI_TREND_SE_WIDENED', params: { factor: Math.sqrt(widen).toFixed(1) } });
  const parameters = model.names.map((name, j) => {
    const value = pub.values[j];
    const se = Math.sqrt(Math.max(0, pub.cov[j * k + j]));
    const tStat = se > 0 ? value / se : null;
    return {
      parameter: name,
      value, value_se: se,
      ci_low: value - tq * se, ci_high: value + tq * se,
      p_value: tStat === null ? null : tTwoSided(Math.abs(tStat), dof),
    };
  });

  const dw = durbinWatson(residuals);
  if (runs && runs.z < 0 && runs.p < 0.01) {
    diagnostics.push({ severity: 'warn', code: 'SCI_TREND_RESIDUAL_PATTERN', params: { p: runs.p.toExponential(1), r2: r2 === null ? '—' : r2.toFixed(4) } });
  }

  // ── The curve and its band, on a fine grid of their own ──
  const xLo = Math.min(...x), xHi = Math.max(...x);
  let dLo = xLo, dHi = xHi;
  if (p.draw_range) {
    dLo = Math.min(p.draw_range[0], p.draw_range[1]);
    dHi = Math.max(p.draw_range[0], p.draw_range[1]);
    if (needPositiveX && dLo <= 0) dLo = xLo;
    if (dLo < xLo || dHi > xHi) diagnostics.push({ severity: 'info', code: 'SCI_TREND_EXTRAPOLATED', params: { from: xLo, to: xHi } });
  }
  const geometric = dLo > 0 && dHi / dLo > 20;
  const gx = Array.from({ length: CURVE_POINTS }, (_, i) => {
    const f = i / (CURVE_POINTS - 1);
    return geometric ? dLo * (dHi / dLo) ** f : dLo + (dHi - dLo) * f;
  });
  const gy = gx.map((xi) => model.value(theta, xi));
  const overlays = [{ name: 'trend', x: gx, y: gy, dense: true }];
  const band = p.band || 'confidence';
  if (band !== 'none') {
    const half = gx.map((xi) => {
      const g = model.grad(theta, xi);
      let v = 0;
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) v += g[a] * cov[a * k + b] * g[b];
      if (band === 'prediction') v += s2;
      return tq * Math.sqrt(Math.max(0, v));
    });
    overlays.push(
      { name: 'trend_band', x: gx, y: gy.map((v, i) => v + half[i]), dense: true },
      { name: 'trend_band', x: gx, y: gy.map((v, i) => v - half[i]), dense: true },
    );
  }

  const values = {
    model: modelName,
    equation: equationText(modelName, pub.values),
    r2, r2_adj: r2Adj,
    s_yx: Math.sqrt(s2),
    n, dof,
    range: [xLo, xHi],
    level,
    durbin_watson: dw,
    runs_p: runs ? runs.p : null,
    parameters,
  };
  // Correlation of the parameters, when there is more than one.
  if (k > 1) {
    const sd = model.names.map((_, j) => Math.sqrt(pub.cov[j * k + j]));
    values.correlation = {
      names: model.names,
      matrix: model.names.map((_, i) => model.names.map((__, j) => pub.cov[i * k + j] / (sd[i] * sd[j]))),
    };
  }
  const result = makeResult('fit', values, { overlays, diagnostics });
  result.residuals = { x, y: residuals };
  result.estimates = Object.fromEntries(parameters.map((q) => [q.parameter, estimate(q.value, { stderr: q.value_se, ci95: level === 0.95 ? [q.ci_low, q.ci_high] : undefined })]));
  return result;
}
