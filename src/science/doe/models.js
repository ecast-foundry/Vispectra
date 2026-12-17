// ============================================================
// SCIENCE — DESIGN OF EXPERIMENTS — MODELS
// ============================================================
// The polynomial models of a designed experiment, fitted by least
// squares (QR), with what a report of one needs: each coefficient with
// its standard error, t and p; the ANOVA of the model, split into lack
// of fit and pure error when runs are repeated; R², adjusted R²,
// predicted R² (PRESS) and the residuals.
//
// Process factors (in coded units, −1 … +1):
//   linear        b0 + Σ bi xi
//   interactions  + Σ bij xi xj                 (two-factor)
//   quadratic     + Σ bii xi²                   (numeric factors only)
// Mixture components (Scheffé, no intercept; in pseudo-components):
//   scheffe_linear         Σ bi xi
//   scheffe_quadratic      + Σ bij xi xj
//   scheffe_special_cubic  + Σ bijk xi xj xk
//   scheffe_cubic          + Σ dij xi xj (xi − xj) + Σ bijk xi xj xk
// A mixture model has the intercept within it (Σ xi = 1): its ANOVA uses
// the corrected total, and the model's degrees of freedom are p − 1.
// Components and process factors together (mixtureProcessTerms): the
// mixture model, and the process model's terms z crossed with it:
//   kcv   Σ xi zk (each component's blending changes with each factor),
//         and the process model's own two-factor and square terms
//         (zk zl, zk²) as they are (Kowalski, Cornell & Vining,
//         Technometrics 44 (2002) 72–79)
//   full  every mixture term times every process term (Cornell, ch. 7):
//         Σ βi xi (1 + Σ γ zk …); many terms, for designs that can pay.
// The intercept stays within the blending (Σ xi = 1).
//
// Refs.: Montgomery, Design and Analysis of Experiments (8th ed.), ch. 6,
// 10, 11; Cornell, Experiments with Mixtures (3rd ed.), ch. 2;
// Myers, Montgomery & Anderson-Cook, Response Surface Methodology.
// Pure: numbers in, numbers out.
// ============================================================

import { qrThin, backSubstitute } from '../core/linalg/qr.js';
import { tTwoSided, fSurvival, tQuantile } from '../core/distributions.js';

export const PROCESS_MODELS = ['linear', 'interactions', 'quadratic'];
export const MIXTURE_MODELS = ['scheffe_linear', 'scheffe_quadratic', 'scheffe_special_cubic', 'scheffe_cubic'];
export const MODELS = [...PROCESS_MODELS, ...MIXTURE_MODELS];
/** How a mixture model meets a process model: Kowalski–Cornell–Vining, or fully crossed. */
export const CROSSINGS = ['kcv', 'full'];

const pairs = (n) => { const out = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]); return out; };
const triples = (n) => { const out = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) out.push([i, j, k]); return out; };

/**
 * The terms of a model over `names` (factors or components), in the usual
 * order. A term: { name, vars: [i…], power?: 2 (a square), diff?: true
 * (xi xj (xi − xj)) }; the intercept has vars [].
 * numeric[i] false: a categorical factor's column (no square); group[i]:
 * the factor each column belongs to (its columns are not crossed).
 */
export function modelTerms(model, names, { numeric = names.map(() => true), group = names.map((_, i) => i) } = {}) {
  const n = names.length;
  // Columns of one categorical factor (its levels) are not crossed with each other.
  const pairs = (m) => { const out = []; for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) if (group[i] !== group[j]) out.push([i, j]); return out; };
  const t = [];
  const name = (vars, sep = '·') => vars.map((i) => names[i]).join(sep);
  if (PROCESS_MODELS.includes(model)) {
    t.push({ name: 'Intercept', vars: [] });
    for (let i = 0; i < n; i++) t.push({ name: names[i], vars: [i] });
    if (model !== 'linear') for (const p of pairs(n)) t.push({ name: name(p), vars: p });
    if (model === 'quadratic') for (let i = 0; i < n; i++) if (numeric[i]) t.push({ name: `${names[i]}²`, vars: [i], power: 2 });
    return t;
  }
  if (!MIXTURE_MODELS.includes(model)) throw new Error(`Unknown model: ${model}`);
  // A component's own term (blend: never dropped, it holds the intercept).
  for (let i = 0; i < n; i++) t.push({ name: names[i], vars: [i], blend: true });
  if (model !== 'scheffe_linear') for (const p of pairs(n)) t.push({ name: name(p), vars: p });
  if (model === 'scheffe_cubic') for (const [i, j] of pairs(n)) t.push({ name: `${name([i, j])}·(${names[i]}−${names[j]})`, vars: [i, j], diff: true });
  if (model === 'scheffe_special_cubic' || model === 'scheffe_cubic') for (const p of triples(n)) t.push({ name: name(p), vars: p });
  return t;
}

/**
 * The terms of a mixture of `components` made under process `factors`
 * (their model columns follow the components': index q, q+1…).
 * mixModel: a Scheffé model; processModel: linear | interactions |
 * quadratic; crossing: kcv | full (see the head of this file).
 * numeric / group: of the factor columns, as in modelTerms.
 */
export function mixtureProcessTerms(mixModel, processModel, components, factors, { crossing = 'kcv', numeric = factors.map(() => true), group = factors.map((_, i) => i) } = {}) {
  const q = components.length;
  const mix = modelTerms(mixModel, components);
  const proc = modelTerms(processModel, factors, { numeric, group })
    .filter((p) => p.vars.length)
    .map((p) => ({ ...p, vars: p.vars.map((v) => v + q) }));
  const squareVars = (p) => (p.power === 2 ? [p.vars[0], p.vars[0]] : p.vars);
  const times = (m, p) => ({ name: `${m.name}·${p.name}`, vars: [...m.vars, ...squareVars(p)], ...(m.diff ? { diff: true } : {}) });
  if (crossing === 'full') return [...mix, ...mix.flatMap((m) => proc.map((p) => times(m, p)))];
  // Kowalski–Cornell–Vining: the blending crossed with the factors' main
  // effects; the factors' interactions and squares by themselves.
  const linear = mix.filter((m) => m.blend);
  const main = proc.filter((p) => p.vars.length === 1 && p.power !== 2);
  return [...mix, ...linear.flatMap((m) => main.map((p) => times(m, p))), ...proc.filter((p) => !(p.vars.length === 1 && p.power !== 2))];
}

/** The value of a term at a point x (coded, or pseudo-components). */
export function termValue(term, x) {
  if (!term.vars.length) return 1;
  if (term.power === 2) return x[term.vars[0]] ** 2;
  let v = 1;
  for (const i of term.vars) v *= x[i];
  if (term.diff) v *= x[term.vars[0]] - x[term.vars[1]];
  return v;
}

/** Is the model a mixture (Scheffé) one? */
export const isMixtureModel = (model) => MIXTURE_MODELS.includes(model);

/**
 * Fits a model: rows (points, already coded) and y.
 * @returns {{
 *   terms, coefficients: [{ term, estimate, se, t, p, vif? }],
 *   anova: { model, residual, lackOfFit?, pureError?, total }  (each { df, ss, ms?, f?, p? }),
 *   r2, adjR2, predR2, press, s, mean, cv, n, p,
 *   fitted, residuals, leverage, studentized, predict(x), interval(x, level)
 * }}
 */
export function fitModel(rows, y, terms, { mixture = false } = {}) {
  const n = rows.length, p = terms.length;
  if (n !== y.length) throw new Error('rows and y differ in length');
  if (n < p) throw Object.assign(new Error('Fewer runs than terms in the model'), { code: 'DOE_TOO_FEW_RUNS', runs: n, terms: p });
  const X = new Float64Array(n * p);
  rows.forEach((x, r) => terms.forEach((t, c) => { X[r * p + c] = termValue(t, x); }));
  let qr;
  try { qr = qrThin(X, n, p); } catch (e) {
    throw Object.assign(new Error('The design cannot estimate every term of the model'), { code: 'DOE_ALIASED', cause: e });
  }
  const { Q, R } = qr;
  const qty = new Float64Array(p);
  for (let j = 0; j < p; j++) { let s = 0; for (let i = 0; i < n; i++) s += Q[i * p + j] * y[i]; qty[j] = s; }
  const b = backSubstitute(R, p, qty);
  const fitted = rows.map((_, r) => { let s = 0; for (let c = 0; c < p; c++) s += X[r * p + c] * b[c]; return s; });
  const residuals = y.map((v, i) => v - fitted[i]);
  // Leverage: the diagonal of the hat matrix, Q Qᵀ.
  const leverage = rows.map((_, i) => { let s = 0; for (let j = 0; j < p; j++) s += Q[i * p + j] ** 2; return s; });
  const mean = y.reduce((a, v) => a + v, 0) / n;
  const ssRes = residuals.reduce((a, e) => a + e * e, 0);
  const ssTot = y.reduce((a, v) => a + (v - mean) ** 2, 0);
  const dfRes = n - p;
  // The model's degrees of freedom: its terms less the intercept (in a
  // mixture model the intercept is within the linear terms).
  const hasIntercept = terms.some((t) => !t.vars.length);
  const dfModel = p - 1;
  const ssModel = ssTot - ssRes;
  const ms = dfRes > 0 ? ssRes / dfRes : NaN;
  const s = Math.sqrt(ms);

  // Covariance of the coefficients: s² R⁻¹ R⁻ᵀ.
  const Ri = new Float64Array(p * p);
  for (let c = 0; c < p; c++) {
    for (let i = p - 1; i >= 0; i--) {
      let v = i === c ? 1 : 0;
      for (let j = i + 1; j < p; j++) v -= R[i * p + j] * Ri[j * p + c];
      Ri[i * p + c] = v / R[i * p + i];
    }
  }
  const xtxInv = (i, j) => { let v = 0; for (let l = 0; l < p; l++) v += Ri[i * p + l] * Ri[j * p + l]; return v; };
  const coefficients = terms.map((term, c) => {
    const se = dfRes > 0 ? Math.sqrt(ms * xtxInv(c, c)) : NaN;
    const tv = b[c] / se;
    return { term: term.name, estimate: b[c], se, t: Number.isFinite(tv) ? tv : NaN, p: Number.isFinite(tv) ? tTwoSided(tv, dfRes) : NaN };
  });
  // Variance inflation (process models, not the intercept): 1 / (1 − R²) of each term on the others.
  if (hasIntercept && !mixture && p > 2) {
    const cols = terms.map((_, c) => Array.from({ length: n }, (_, r) => X[r * p + c]));
    terms.forEach((t, c) => {
      if (!t.vars.length) return;
      const others = terms.map((_, k) => k).filter((k) => k !== c);
      const A = new Float64Array(n * others.length);
      for (let r = 0; r < n; r++) others.forEach((k, q) => { A[r * others.length + q] = cols[k][r]; });
      try {
        const f = olsResidual(A, n, others.length, cols[c]);
        const m = cols[c].reduce((a, v) => a + v, 0) / n;
        const tot = cols[c].reduce((a, v) => a + (v - m) ** 2, 0);
        coefficients[c].vif = tot > 0 ? 1 / Math.max(1e-12, f / tot) : NaN;
      } catch { coefficients[c].vif = Infinity; }
    });
  }

  // Lack of fit against pure error, from runs repeated at the same point.
  const groups = new Map();
  rows.forEach((x, i) => {
    const key = x.map((v) => Number(v).toPrecision(10)).join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(y[i]);
  });
  let ssPE = 0, dfPE = 0;
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const m = g.reduce((a, v) => a + v, 0) / g.length;
    ssPE += g.reduce((a, v) => a + (v - m) ** 2, 0);
    dfPE += g.length - 1;
  }
  const anova = {
    model: { df: dfModel, ss: ssModel },
    residual: { df: dfRes, ss: ssRes, ms },
    total: { df: n - 1, ss: ssTot },
  };
  anova.model.ms = dfModel > 0 ? ssModel / dfModel : NaN;
  anova.model.f = anova.model.ms / ms;
  anova.model.p = Number.isFinite(anova.model.f) ? fSurvival(anova.model.f, dfModel, dfRes) : NaN;
  if (dfPE > 0 && dfRes - dfPE > 0) {
    const ssLOF = Math.max(0, ssRes - ssPE), dfLOF = dfRes - dfPE;
    const msLOF = ssLOF / dfLOF, msPE = ssPE / dfPE;
    anova.lackOfFit = { df: dfLOF, ss: ssLOF, ms: msLOF, f: msLOF / msPE, p: msPE > 0 ? fSurvival(msLOF / msPE, dfLOF, dfPE) : NaN };
    anova.pureError = { df: dfPE, ss: ssPE, ms: msPE };
  }

  const press = residuals.reduce((a, e, i) => a + (leverage[i] < 1 - 1e-10 ? (e / (1 - leverage[i])) ** 2 : Infinity), 0);
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : NaN;
  const adjR2 = ssTot > 0 && dfRes > 0 ? 1 - (ssRes / dfRes) / (ssTot / (n - 1)) : NaN;
  const predR2 = ssTot > 0 && Number.isFinite(press) ? 1 - press / ssTot : NaN;
  const studentized = residuals.map((e, i) => e / (s * Math.sqrt(Math.max(1e-12, 1 - leverage[i]))));

  const predict = (x) => terms.reduce((a, t, c) => a + b[c] * termValue(t, x), 0);
  /** The prediction at x with its confidence (mean) and prediction (new run) half-widths. */
  const interval = (x, level = 0.95) => {
    const f = terms.map((t) => termValue(t, x));
    let v = 0;
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) v += f[i] * f[j] * xtxInv(i, j);
    const tq = dfRes > 0 ? tQuantile(1 - (1 - level) / 2, dfRes) : NaN;
    return { y: predict(x), ci: tq * s * Math.sqrt(v), pi: tq * s * Math.sqrt(1 + v) };
  };

  const notes = [];
  if (dfRes === 0) notes.push({ key: 'doe.note.saturated', params: { terms: p } });
  if (groups.size === p && dfRes > 0) notes.push({ key: 'doe.note.no_lof_df', params: {} });
  return {
    terms, coefficients, anova,
    r2, adjR2, predR2, press, s, mean, cv: Math.abs(mean) > 0 ? (100 * s) / Math.abs(mean) : NaN,
    n, p, fitted, residuals, leverage, studentized, predict, interval, notes, mixture,
  };
}

/** Residual sum of squares of y on A (n×k). */
function olsResidual(A, n, k, y) {
  const { Q } = qrThin(A, n, k);
  const proj = new Float64Array(n);
  for (let j = 0; j < k; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += Q[i * k + j] * y[i];
    for (let i = 0; i < n; i++) proj[i] += Q[i * k + j] * s;
  }
  let r = 0;
  for (let i = 0; i < n; i++) r += (y[i] - proj[i]) ** 2;
  return r;
}

/**
 * Drops terms by p-value, one at a time (the largest first), while it is
 * above `alpha`, keeping the model hierarchical: a term stays while a
 * higher one containing it stays, and the intercept and a mixture's
 * linear terms always stay.
 * @returns the fit of the reduced model, with `dropped: [term names]`
 */
export function reduceModel(rows, y, terms, { alpha = 0.1, mixture = false } = {}) {
  let current = [...terms];
  const dropped = [];
  for (;;) {
    const fit = fitModel(rows, y, current, { mixture });
    if (!(fit.n > fit.p)) return { ...fit, dropped };
    // big contains small: every variable of small in big (counted, so
    // xi·zk·zk holds xi·zk), and big of higher order.
    const count = (vs) => vs.reduce((m, v) => m.set(v, (m.get(v) || 0) + 1), new Map());
    const expand = (t) => (t.power === 2 ? [t.vars[0], t.vars[0]] : t.vars);
    const within = (big, small) => { const b = count(expand(big)); return [...count(expand(small))].every(([v, n]) => (b.get(v) || 0) >= n); };
    const contains = (big, small) => big !== small && within(big, small) && (expand(big).length > expand(small).length || (big.diff && !small.diff));
    const candidates = fit.coefficients
      .map((c, i) => ({ c, t: current[i] }))
      .filter(({ t }) => t.vars.length > 0 && !t.blend && !(mixture && !current.some((o) => o.blend) && t.vars.length === 1 && !t.diff))
      .filter(({ t }) => !current.some((o) => contains(o, t)))
      .filter(({ c }) => c.p > alpha)
      .sort((a, b) => b.c.p - a.c.p);
    if (!candidates.length) return { ...fit, dropped };
    dropped.push(candidates[0].t.name);
    current = current.filter((t) => t !== candidates[0].t);
  }
}

/**
 * Effects of a two-level design (coded ±1): twice each coefficient but
 * the intercept, with Lenth's pseudo standard error (for designs with no
 * error degrees of freedom) and its margin of error.
 * Ref.: Lenth, Technometrics 31 (1989) 469–473.
 */
export function effectsOf(fit) {
  const effects = fit.coefficients.filter((c) => c.term !== 'Intercept').map((c) => ({ term: c.term, effect: 2 * c.estimate, t: c.t, p: c.p }));
  const abs = effects.map((e) => Math.abs(e.effect)).sort((a, b) => a - b);
  const med = (a) => (a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : NaN);
  const s0 = 1.5 * med(abs);
  const pse = 1.5 * med(abs.filter((v) => v < 2.5 * s0));
  const d = effects.length / 3;
  const me = d > 0 ? tQuantile(0.975, d) * pse : NaN;
  return { effects, pse, me };
}
