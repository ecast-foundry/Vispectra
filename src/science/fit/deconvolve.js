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
// Constraints: fwhm_range, height_range and eta_range bound every main
// component's FWHM (fit axis), height and Lorentzian fraction (XPS:
// 0.8–2.0 eV, GL 0.2–0.4); fix_centers keeps every center at its seed;
// center_tolerance keeps each center within ± that of its seed;
// share_width makes all components use the first one's width(s);
// doublet_split adds to each component a partner (spin–orbit: XPS 2p,
// 3d, 4f) at + split on the fit axis, with the same width and shape and
// doublet_ratio times its height (so its area: same shape and width).
// doublet_width: free gives the partner its own width, a factor 0.5–3 of
// the main one (Ti 2p1/2 is broader than 2p3/2: Coster–Kronig decay),
// and keeps the AREA ratio.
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

// shirley: an "active" Shirley background fitted with the bands (XPS):
// b0 + k·(area of the fitted bands at lower u), so the step under the
// peaks follows them instead of being fixed beforehand from two noisy
// ends (Herrera-Gomez et al., Surf. Interface Anal. 46, 897 (2014)).
const BASELINE_PARAMS = { none: [], constant: ['b0'], linear: ['b0', 'b1'], shirley: ['b0', 'shirley_k'] };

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
export function deconvolve(s, p, audit = null) {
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

  // The user's limits (main components; partners follow them): the FWHM
  // on the fit axis (a Gaussian σ = FWHM/2.3548, a Voigt's Lorentzian γ at
  // most FWHM/2), the height in y units, the Lorentzian fraction η.
  const sorted = (r) => (Array.isArray(r) && r.length === 2 ? [Math.min(r[0], r[1]), Math.max(r[0], r[1])] : null);
  const fr = sorted(p.fwhm_range), hr = sorted(p.height_range), er = sorted(p.eta_range);
  const userBounds = (name) => {
    if (fr && name === 'fwhm') return fr;
    if (fr && name === 'sigma') return [fr[0] / 2.3548, fr[1] / 2.3548];
    if (fr && name === 'gamma') return [0, fr[1] / 2];
    if (hr && name === 'height') return hr;
    if (er && name === 'eta') return er;
    return null;
  };
  const bounded = [];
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
    const slots = { guess };
    for (const name of profile.params) {
      if (name === 'center' && p.fix_centers) { slots[name] = { fixed: c }; continue; }
      if (p.share_width && i > 0 && profile.widths.includes(name)) { slots[name] = { link: 0 }; continue; }
      let bounds = paramBounds(name, span, [umin, umax]);
      if (name === 'center' && p.center_tolerance > 0) bounds = [Math.max(umin, c - p.center_tolerance), Math.min(umax, c + p.center_tolerance)];
      const limit = userBounds(name);
      if (limit) bounds = [Math.max(bounds[0], limit[0]), Math.min(bounds[1], limit[1])];
      if (!(bounds[0] <= bounds[1])) throw new ScienceError('SCI_BAD_PARAM', { op, param: name === 'height' ? 'height_range' : name === 'eta' ? 'eta_range' : 'fwhm_range', value: limit, expected: `inside ${paramBounds(name, span, [umin, umax]).map((v) => Number(v.toPrecision(3))).join('–')}` });
      slots[name] = { index: addFree(`${i + 1}.${name}`, guess[name], bounds) };
      if (limit) bounded.push({ index: slots[name].index, name, component: i + 1, lo: bounds[0], hi: bounds[1] });
    }
    return slots;
  });
  // Doublet partners: every parameter follows its main component.
  const split = Number(p.doublet_split);
  const nMain = comps.length;
  if (split) {
    const ratio = p.doublet_ratio ?? 0.5;
    const freeWidth = p.doublet_width === 'free';
    for (let i = 0; i < nMain; i++) {
      const slots = {};
      for (const name of profile.params) {
        if (name === 'center') slots[name] = { derive: { from: i, name, add: split } };
        else if (name === 'height') slots[name] = freeWidth ? { derive: { from: i, area: ratio } } : { derive: { from: i, name, mul: ratio } };
        // Its own width, as a factor of the main one (0.5–3): broader is
        // allowed, running off into the background is not.
        else if (freeWidth && profile.widths.includes(name)) slots[name] = { derive: { from: i, name, scaleBy: addFree(`${nMain + i + 1}.${name}/${i + 1}`, 1.3, [0.5, 3]) } };
        else slots[name] = { link: i };
      }
      slots.partnerOf = i;
      comps.push(slots);
    }
  }
  // Resolve links to the first component's slot.
  comps.forEach((slots) => {
    for (const [name, slot] of Object.entries(slots)) if (slot?.link !== undefined) slots[name] = comps[slot.link][name];
  });
  const base = BASELINE_PARAMS[baselineKind];
  if (!base) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'baseline', value: baselineKind, expected: Object.keys(BASELINE_PARAMS) });
  // Points in increasing u, for the Shirley's running area.
  const ord = Array.from(u.keys()).sort((a, b) => u[a] - u[b]);
  let kGuess = 0;
  if (baselineKind === 'shirley') {
    const lo = y[ord[0]], hi = y[ord[n - 1]];
    let area = 0;
    for (let j = 1; j < n; j++) area += 0.5 * (u[ord[j]] - u[ord[j - 1]]) * (y[ord[j]] - lo + y[ord[j - 1]] - lo);
    kGuess = area > 0 ? (hi - lo) / area : 0;
  }
  const baseIdx = base.map((name) => addFree(`baseline.${name}`, name === 'b0' ? (baselineKind === 'shirley' ? y[ord[0]] : ymin) : name === 'shirley_k' ? kGuess : 0, [-Infinity, Infinity]));

  const k = names.length;
  if (n <= k) throw new ScienceError('SCI_UNDERDETERMINED', { op, rows: n, cols: k });

  const valueOf = (vec, slot) => {
    if (slot.fixed !== undefined) return slot.fixed;
    if (slot.derive) {
      const v = valueOf(vec, comps[slot.derive.from][slot.derive.name]);
      if (slot.derive.scaleBy !== undefined) return v * vec[slot.derive.scaleBy];
      return slot.derive.mul !== undefined ? v * slot.derive.mul : v + slot.derive.add;
    }
    return vec[slot.index];
  };
  const params = (vec, slots) => {
    const P = {};
    let byArea = null;
    for (const name of profile.params) {
      if (slots[name].derive?.area !== undefined) { byArea = name; continue; }
      P[name] = valueOf(vec, slots[name]);
    }
    // A partner held to an area ratio: its height from its own width and shape.
    if (byArea) {
      const d = slots[byArea].derive;
      P[byArea] = (d.area * profile.area(params(vec, comps[d.from]))) / profile.area({ ...P, [byArea]: 1 });
    }
    return P;
  };
  const component = (vec, i, uu) => {
    const P = params(vec, comps[i]);
    return profile.value(uu - P.center, P);
  };
  const bands = (vec, uu) => {
    let v = 0;
    for (let i = 0; i < comps.length; i++) v += component(vec, i, uu);
    return v;
  };
  /** The background at every fit point (an array: the Shirley needs them all). */
  const baselineOf = (vec) => {
    if (!baseIdx.length) return new Float64Array(n);
    if (baselineKind === 'shirley') {
      const pk = Float64Array.from(u, (uu) => bands(vec, uu));
      const out = new Float64Array(n);
      let acc = 0;
      out[ord[0]] = vec[baseIdx[0]];
      for (let j = 1; j < n; j++) {
        const a = ord[j - 1], b = ord[j];
        acc += 0.5 * (u[b] - u[a]) * (pk[a] + pk[b]);
        out[b] = vec[baseIdx[0]] + vec[baseIdx[1]] * acc;
      }
      return out;
    }
    return Float64Array.from(u, (uu) => vec[baseIdx[0]] + (baseIdx[1] !== undefined ? vec[baseIdx[1]] * (uu - umid) : 0));
  };
  const residual = (vec) => {
    const B = baselineOf(vec);
    const r = new Float64Array(n);
    for (let i = 0; i < n; i++) r[i] = bands(vec, u[i]) + B[i] - y[i];
    return r;
  };

  // Skewed profiles: a symmetric start (skew = 0) can sit on a stationary
  // point, so also start from ±2 and keep the lowest χ².
  const skewIdx = names.map((nm, j) => (nm.endsWith('.skew') ? j : -1)).filter((j) => j >= 0);
  const starts = skewIdx.length ? [0, 2, -2] : [0];
  const r6 = (q) => (Number.isFinite(q) ? Number(Number(q).toPrecision(6)) : null);
  audit?.note('AUDIT_FIT_SETUP', { components: comps.length, free: names.length, points: n, domain: uUnit, baseline: baselineKind, starts: starts.length });
  let fit = null;
  for (const a0 of starts) {
    const start = p0.slice();
    skewIdx.forEach((j) => { start[j] = a0; });
    const f = levenbergMarquardt(residual, start, { lower, upper, maxIter: p.max_iter ?? 200 });
    if (starts.length > 1) audit?.note('AUDIT_FIT_START', { skew: a0, chi2: r6(f.chi2), iterations: f.iterations, converged: f.converged });
    if (!fit || f.chi2 < fit.chi2) fit = f;
  }
  audit?.note('AUDIT_FIT_DONE', { iterations: fit.iterations, max_iter: p.max_iter ?? 200, converged: fit.converged, chi2: r6(fit.chi2), reduced_chi2: r6(fit.chi2 / Math.max(1, n - names.length)) });
  if (!fit.converged) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter: p.max_iter ?? 200 } });
  const vec = fit.p;
  const cov = fit.cov;
  // A parameter that ends on the user's limit was set by the limit, not by the data.
  const atLimit = bounded.filter((q) => { const v = vec[q.index], tol = 1e-4 * Math.max(Math.abs(q.hi - q.lo), 1e-12); return Math.abs(v - q.lo) <= tol || Math.abs(v - q.hi) <= tol; });
  if (atLimit.length) diagnostics.push({ severity: 'warn', code: 'SCI_FIT_AT_LIMIT', params: { params: atLimit.map((q) => `${q.component}.${q.name}`).join(', ') } });
  // Why a parameter ended on a bound: a limit you set, or the edge of what the data allow
  // (a centre at the window's end, a height at zero, a width as wide as the window).
  if (audit) {
    const yours = new Set(bounded.map((q) => q.index));
    let said = 0;
    vec.forEach((v, j) => {
      // Open-ended bounds (±∞) are never reached; the tolerance from the finite span, or from the value.
      const span = Number.isFinite(upper[j] - lower[j]) ? Math.abs(upper[j] - lower[j]) : Math.abs(v);
      const tol = 1e-4 * Math.max(span, 1e-12);
      const side = Number.isFinite(lower[j]) && Math.abs(v - lower[j]) <= tol ? 'lower' : Number.isFinite(upper[j]) && Math.abs(v - upper[j]) <= tol ? 'upper' : null;
      if (side && said++ < 12) audit.note('AUDIT_FIT_AT_BOUND', { param: names[j], side, value: r6(v), bound: r6(side === 'lower' ? lower[j] : upper[j]), by: yours.has(j) ? 'your_limit' : 'data_range' });
    });
  }
  const se = (j) => (cov && cov[j * k + j] >= 0 ? Math.sqrt(cov[j * k + j]) : null);

  // ── Components ──
  const areas = comps.map((slots) => profile.area(params(vec, slots)));
  const totalArea = areas.reduce((a, b) => a + b, 0);
  const rows = comps.map((slots, i) => {
    const P = params(vec, slots);
    const pe = (name) => {
      const slot = slots[name];
      const unit = name === 'height' ? s.yQuantity : (['eta', 'skew'].includes(name) ? null : uUnit);
      if (slot.derive) return estimate(P[name], { stderr: deltaMethodSE((v) => params(v, slots)[name], vec, cov), unit });
      return estimate(P[name], { stderr: slot.fixed !== undefined ? null : se(slot.index), unit });
    };
    const row = { index: i + 1, profile: p.profile ?? 'gaussian', ...(slots.partnerOf !== undefined ? { partner_of: slots.partnerOf + 1 } : {}) };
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

  const B = baselineOf(vec);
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
      { name: 'fit_total', x: Array.from(x), y: Array.from(u, (uu, i) => bands(vec, uu) + B[i]) },
      ...comps.map((_, c) => ({ name: 'fit_component', index: c + 1, x: Array.from(x), y: Array.from(u, (uu, i) => component(vec, c, uu) + B[i]) })),
      ...(base.length ? [{ name: 'fit_baseline', x: Array.from(x), y: Array.from(B) }] : []),
    ],
  });
  result.residuals = { x: Array.from(x), y: Array.from(fit.residuals, (r) => -r) };
  result.xUnit = s.xUnit;
  return result;
}
