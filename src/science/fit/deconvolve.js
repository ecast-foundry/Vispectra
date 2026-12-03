// ============================================================
// SCIENCE — FIT — DECONVOLUTION (band decomposition)
// ============================================================
// y(u) = Σᵢ profileᵢ(u − cᵢ) + baseline(u), fitted by
// Levenberg–Marquardt (core/lm.js) with box bounds.
//
// Domain (ADR-0109): `energy` (default) fits in eV, converting nm or
// cm⁻¹ point by point; absorbance-like y needs no Jacobian. `native`
// fits on the file's axis and is reported as a diagnostic when the
// axis could have been converted.
//
// Constraints: fix_centers keeps every center at its seed;
// share_width makes all components use the first one's width(s).
// Skewed profiles are started from skew 0, +2 and −2 (best χ² kept).
// Seeds come from the caller: { center, fwhm? } in native x units
// (the pipeline builds them from peaks.find/peaks.shoulders when the
// user gives none).
//
// Reported (ADR-0112): every parameter ± SE, area ± SE (delta
// method), area fraction, R², χ²ᵣ, AIC, BIC, correlation matrix with
// |r| > 0.95 flagged, residuals; components and total as overlays.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { rangeIndices, requireComplete } from '../core/grid.js';
import { axisValue, SPECTRAL_UNITS } from '../core/constants.js';
import { linear } from '../core/interp.js';
import { levenbergMarquardt } from '../core/lm.js';
import { estimate, makeResult } from '../model/result.js';
import { PROFILES, paramBounds, shapeStats } from './profiles.js';
import { fitMetrics, correlation, correlatedPairs, deltaMethodSE } from './metrics.js';

const BASELINE_PARAMS = { none: [], constant: ['b0'], linear: ['b0', 'b1'] };

function windowOf(s, range, op) {
  let i0 = 0, i1 = s.x.length - 1;
  if (range) {
    const r = rangeIndices(s.x, range[0], range[1]);
    if (!r) throw new ScienceError('SCI_EMPTY_RANGE', { op, from: range[0], to: range[1] });
    [i0, i1] = r;
  }
  const x = s.x.subarray(i0, i1 + 1), y = s.y.subarray(i0, i1 + 1);
  requireComplete(y, op);
  return { x, y };
}

/**
 * @param {object} s  Spectrum
 * @param {object} p  { profile, seeds: [{center, fwhm?}], fix_centers, share_width,
 *                      baseline, range, domain, max_iter }
 */
export function deconvolve(s, p) {
  const op = 'fit.deconvolve';
  const profile = PROFILES[p.profile ?? 'gaussian'];
  if (!profile) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'profile', value: p.profile, expected: Object.keys(PROFILES) });
  const seeds = p.seeds || [];
  if (!seeds.length) throw new ScienceError('SCI_NO_COMPONENTS', { op });
  const baselineKind = p.baseline ?? 'none';
  const domain = p.domain ?? 'energy';
  const diagnostics = [];

  const { x, y } = windowOf(s, p.range, op);

  // ── Fit axis ──
  let toU, uUnit;
  if (domain === 'energy') {
    if (!SPECTRAL_UNITS.includes(s.xUnit)) {
      throw new ScienceError('SCI_UNIT_REQUIRED', { op, xUnit: s.xUnit, expected: SPECTRAL_UNITS });
    }
    toU = (v) => axisValue(v, s.xUnit, 'eV');
    uUnit = 'eV';
  } else {
    toU = (v) => v;
    uUnit = s.xUnit;
    if (SPECTRAL_UNITS.includes(s.xUnit) && s.xUnit !== 'eV') {
      diagnostics.push({ severity: 'info', code: 'SCI_FIT_IN_NATIVE_AXIS', params: { xUnit: s.xUnit } });
    }
  }
  const u = Float64Array.from(x, toU);
  const n = u.length;
  let umin = Infinity, umax = -Infinity;
  for (const v of u) { umin = Math.min(umin, v); umax = Math.max(umax, v); }
  const span = umax - umin;
  const umid = (umin + umax) / 2;
  let ymin = Infinity, ymax = -Infinity;
  for (const v of y) { ymin = Math.min(ymin, v); ymax = Math.max(ymax, v); }

  // ── Parameter layout: slots → free vector index or fixed value ──
  const names = [], p0 = [], lower = [], upper = [];
  const addFree = (name, value, [lo, hi]) => {
    names.push(name);
    p0.push(Math.min(Math.max(value, lo), hi));
    lower.push(lo); upper.push(hi);
    return names.length - 1;
  };
  const baseLevel = baselineKind === 'none' ? 0 : ymin;
  // Sort x for interpolating the seed height (u may be descending).
  const order = Array.from(u.keys()).sort((a, b) => u[a] - u[b]);
  const us = Float64Array.from(order, (i) => u[i]), ys = Float64Array.from(order, (i) => y[i]);

  const comps = seeds.map((seed, i) => {
    const c = toU(seed.center);
    if (!(c >= umin && c <= umax)) {
      throw new ScienceError('SCI_OUT_OF_RANGE', { op, value: seed.center, from: x[0], to: x[x.length - 1] });
    }
    let w = span / (4 * seeds.length);
    if (seed.fwhm > 0) {
      const a = toU(seed.center - seed.fwhm / 2), b = toU(seed.center + seed.fwhm / 2);
      if (Number.isFinite(a) && Number.isFinite(b) && a !== b) w = Math.abs(b - a);
    }
    const h = Math.max(linear(us, ys, c) - baseLevel, 1e-6 * (ymax - ymin || 1));
    const guess = { center: c, height: h, ...profile.guess(w, h) };
    const slots = {};
    for (const name of profile.params) {
      if (name === 'center' && p.fix_centers) { slots[name] = { fixed: c }; continue; }
      if (p.share_width && i > 0 && profile.widths.includes(name)) { slots[name] = { link: 0 }; continue; }
      slots[name] = { index: addFree(`${i + 1}.${name}`, guess[name], paramBounds(name, span, [umin, umax])) };
    }
    return slots;
  });
  // Resolve links to the first component's slot.
  comps.forEach((slots) => {
    for (const [name, slot] of Object.entries(slots)) if (slot.link !== undefined) slots[name] = comps[slot.link][name];
  });
  const base = BASELINE_PARAMS[baselineKind];
  if (!base) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'baseline', value: baselineKind, expected: Object.keys(BASELINE_PARAMS) });
  const baseIdx = base.map((name) => addFree(`baseline.${name}`, name === 'b0' ? ymin : 0, [-Infinity, Infinity]));

  const k = names.length;
  if (n <= k) throw new ScienceError('SCI_UNDERDETERMINED', { op, rows: n, cols: k });

  const params = (vec, slots) => {
    const P = {};
    for (const [name, slot] of Object.entries(slots)) P[name] = slot.fixed !== undefined ? slot.fixed : vec[slot.index];
    return P;
  };
  const baselineAt = (vec, uu) => (baseIdx.length ? vec[baseIdx[0]] + (baseIdx[1] !== undefined ? vec[baseIdx[1]] * (uu - umid) : 0) : 0);
  const component = (vec, i, uu) => {
    const P = params(vec, comps[i]);
    return profile.value(uu - P.center, P);
  };
  const model = (vec, uu) => {
    let v = baselineAt(vec, uu);
    for (let i = 0; i < comps.length; i++) v += component(vec, i, uu);
    return v;
  };
  const residual = (vec) => {
    const r = new Float64Array(n);
    for (let i = 0; i < n; i++) r[i] = model(vec, u[i]) - y[i];
    return r;
  };

  // Skewed profiles: a symmetric start (skew = 0) can sit on a stationary
  // point, so also start from ±2 and keep the lowest χ².
  const skewIdx = names.map((nm, j) => (nm.endsWith('.skew') ? j : -1)).filter((j) => j >= 0);
  const starts = skewIdx.length ? [0, 2, -2] : [0];
  let fit = null;
  for (const a0 of starts) {
    const start = p0.slice();
    skewIdx.forEach((j) => { start[j] = a0; });
    const f = levenbergMarquardt(residual, start, { lower, upper, maxIter: p.max_iter ?? 200 });
    if (!fit || f.chi2 < fit.chi2) fit = f;
  }
  if (!fit.converged) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter: p.max_iter ?? 200 } });
  const vec = fit.p;
  const cov = fit.cov;
  const se = (j) => (cov && cov[j * k + j] >= 0 ? Math.sqrt(cov[j * k + j]) : null);

  // ── Components ──
  const areas = comps.map((slots) => profile.area(params(vec, slots)));
  const totalArea = areas.reduce((a, b) => a + b, 0);
  const rows = comps.map((slots, i) => {
    const P = params(vec, slots);
    const pe = (name) => {
      const slot = slots[name];
      return estimate(P[name], { stderr: slot.fixed !== undefined ? null : se(slot.index), unit: name === 'height' ? s.yQuantity : (['eta', 'skew'].includes(name) ? null : uUnit) });
    };
    const row = { index: i + 1, profile: p.profile ?? 'gaussian' };
    for (const name of profile.params) row[name] = pe(name);
    if (profile.fwhm) {
      row.fwhm = estimate(profile.fwhm(P), { stderr: deltaMethodSE((v) => profile.fwhm(params(v, slots)), vec, cov), unit: uUnit });
    } else {
      const st = shapeStats(p.profile, P, span);
      row.maximum_at = estimate(P.center + st.maxAt, { unit: uUnit });
      row.fwhm = estimate(st.fwhm, { unit: uUnit, method: 'measured on the fitted shape' });
    }
    row.area = estimate(areas[i], {
      stderr: deltaMethodSE((v) => profile.area(params(v, slots)), vec, cov),
      unit: `${s.yQuantity}·${uUnit}`,
    });
    row.area_fraction = totalArea > 0 ? areas[i] / totalArea : null;
    // Position on the other axis (ADR-0109: report both domains).
    const other = uUnit === 'eV' ? s.xUnit : (SPECTRAL_UNITS.includes(s.xUnit) && s.xUnit !== 'eV' ? 'eV' : null);
    if (other && other !== uUnit) {
      const from = uUnit === 'eV' ? 'eV' : s.xUnit;
      const cv = axisValue(P.center, from, other);
      const cse = row.center.stderr === null ? null : Math.abs(cv / P.center) * row.center.stderr;
      row[`center_${other === 'cm-1' ? 'cm1' : other}`] = estimate(cv, { stderr: cse, unit: other });
    }
    return row;
  });

  // ── Quality of the fit ──
  const metrics = fitMetrics(y, fit.residuals, k);
  const corr = cov ? correlation(cov, k) : null;
  const pairs = corr ? correlatedPairs(corr, names) : [];
  if (pairs.length) {
    diagnostics.push({
      severity: 'warn', code: 'SCI_CORRELATED_PARAMETERS',
      // The strongest three in the message; all of them are in the correlation matrix.
      params: {
        count: pairs.length,
        pairs: [...pairs].sort((p1, p2) => Math.abs(p2.r) - Math.abs(p1.r)).slice(0, 3).map((q) => `${q.a} ↔ ${q.b} (${q.r.toFixed(2)})`),
      },
    });
  }
  const baseline = base.length
    ? Object.fromEntries(base.map((name, j) => [name, estimate(vec[baseIdx[j]], { stderr: se(baseIdx[j]) })]))
    : null;

  const result = makeResult('fit', {
    components: rows,
    baseline,
    metrics,
    correlation: corr ? { names, matrix: corr } : null,
    domain: uUnit,
    iterations: fit.iterations,
    converged: fit.converged,
  }, {
    diagnostics,
    overlays: [
      { name: 'fit_total', x: Array.from(x), y: Array.from(u, (uu) => model(vec, uu)) },
      ...comps.map((_, i) => ({ name: 'fit_component', index: i + 1, x: Array.from(x), y: Array.from(u, (uu) => component(vec, i, uu) + baselineAt(vec, uu)) })),
      ...(base.length ? [{ name: 'fit_baseline', x: Array.from(x), y: Array.from(u, (uu) => baselineAt(vec, uu)) }] : []),
    ],
  });
  result.residuals = { x: Array.from(x), y: Array.from(fit.residuals, (r) => -r) };
  result.xUnit = s.xUnit;
  return result;
}
