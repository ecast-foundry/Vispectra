// ============================================================
// SCIENCE — OPTICAL — TAUC PLOTS (ADR-0109, ADR-0107, ADR-0112)
// ============================================================
//   (y·E)^(1/n) ∝ (E − Eg)
//   n = ½ direct allowed, 2 indirect allowed,
//       3/2 direct forbidden, 3 indirect forbidden.
// y is α, absorbance (∝ α for a film of fixed thickness) or F(R).
// Always in energy: nm and cm⁻¹ axes are converted internally.
//
// optical.tauc
//   Linear region: given as fit_range (eV), or suggested as the
//   steepest straight window (core/linfit steepestLinearWindow) and
//   reported with SCI_FIT_RANGE_SUGGESTED so it can be fixed in YAML.
//   Eg = −b/a, SE from the fit covariance (delta method); with the
//   window suggested, plus how much Eg moves with its ends (windowSpread):
//   the choice of window is part of the uncertainty.
//
// optical.tauc_baseline_corrected (Makuła, Pacia & Macyk 2018)
//   A second line is fitted to the sub-gap absorption below the edge
//   (baseline_range, or suggested as the flattest window below the
//   edge region). Eg is where the two lines meet.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { axisValue, HC_EV_NM } from '../core/constants.js';
import { linfit, xIntercept, intersect, steepestLinearWindow, windowSpread, robustFit } from '../core/linfit.js';
import { rangeIndices } from '../core/grid.js';
import { estimate, makeResult } from '../model/result.js';

export const TAUC_EXPONENT = {
  direct: 2,
  indirect: 0.5,
  direct_forbidden: 2 / 3,
  indirect_forbidden: 1 / 3,
};

/** Energy axis (ascending) and y, from a spectrum in nm, eV or cm⁻¹. */
export function energyArrays(s, op) {
  const pts = [];
  for (let i = 0; i < s.x.length; i++) {
    const E = axisValue(s.x[i], s.xUnit, 'eV');
    if (!Number.isFinite(E)) throw new ScienceError('SCI_NONPOSITIVE_X', { op, value: s.x[i] });
    pts.push([E, s.y[i]]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  return { E: Float64Array.from(pts, (p) => p[0]), y: Float64Array.from(pts, (p) => p[1]) };
}

/** Index window [i0, i1] for an eV range, or null. */
export function energyWindow(E, range, op) {
  if (!range) return null;
  const r = rangeIndices(E, range[0], range[1]);
  if (!r) throw new ScienceError('SCI_EMPTY_RANGE', { op, from: range[0], to: range[1] });
  return r;
}

/**
 * The error of a value read from the region: the fit's own, and, when the
 * region was suggested, how much the value moves with its ends.
 */
export function regionError(u, v, fit, suggested, se, valueOf, sign = 1) {
  if (se === null || !suggested) return se;
  return Math.hypot(se, windowSpread(u, v, fit, valueOf, { sign }));
}

/** Finds or fits the straight part of (u, v); returns { fit, suggested }. */
export function linearRegion(u, v, p, op, sign = 1, audit = null, what = 'edge') {
  const r6 = (q) => Number(Number(q).toPrecision(6));
  const say = (fit, extra) => audit?.note('AUDIT_LINEAR_WINDOW', { what, from: r6(u[fit.i0]), to: r6(u[fit.i1]), points: fit.n ?? fit.i1 - fit.i0 + 1, r2: r6(fit.r2), slope: r6(fit.a), ...extra });
  const fixed = energyWindow(u, p.fit_range, op);
  if (fixed) {
    const fit = robustFit(u, v, linfit(u, v, fixed[0], fixed[1]));
    if (!fit) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: fixed[1] - fixed[0] + 1, required: 3 });
    say(fit, { how: 'given' });
    return { fit, suggested: false };
  }
  const stats = {};
  const fit = robustFit(u, v, steepestLinearWindow(u, v, { minPoints: p.min_points ?? 8, minR2: p.min_r2 ?? 0.99, sign, stats }));
  if (!fit) {
    audit?.note('AUDIT_LINEAR_NONE', { what, tried: stats.tried, min_points: p.min_points ?? 8, min_r2: p.min_r2 ?? 0.99 });
    throw new ScienceError('SCI_NO_LINEAR_REGION', { op, minR2: p.min_r2 ?? 0.99, minPoints: p.min_points ?? 8 });
  }
  say(fit, { how: 'steepest' });
  audit?.note('AUDIT_LINEAR_SEARCH', { what, tried: stats.tried, passing: stats.passing, min_points: p.min_points ?? 8, min_r2: p.min_r2 ?? 0.99, grown: stats.grown });
  return { fit, suggested: true };
}

function taucCurve(s, p, op) {
  const { E, y } = energyArrays(s, op);
  const k = TAUC_EXPONENT[p.transition];
  if (k === undefined) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'transition', value: p.transition, expected: Object.keys(TAUC_EXPONENT) });
  const t = Float64Array.from(y, (v, i) => {
    const q = v * E[i];
    return Number.isFinite(q) && q >= 0 ? q ** k : NaN;
  });
  return { E, t, k };
}

function bandGapValues(eg, fit, region, p, k, method) {
  const nm = HC_EV_NM / eg.value;
  return {
    band_gap: estimate(eg.value, { stderr: eg.stderr, unit: 'eV', method }),
    band_gap_nm: estimate(nm, { stderr: eg.stderr === null ? null : (nm / eg.value) * eg.stderr, unit: 'nm' }),
    slope: estimate(fit.a, { stderr: Math.sqrt(fit.varA) }),
    r2: fit.r2,
    fit_range: region,
    points: fit.n,
    transition: p.transition,
    exponent: k,
  };
}

/**
 * optical.tauc_plot: the Tauc plot as the figure itself — x in eV,
 * y = (y·E)^(1/n) — for showing it (the band gap is still measured by
 * optical.tauc, placed before this step).
 */
export function taucPlot(s, p = {}) {
  const op = 'optical.tauc_plot';
  const k = TAUC_EXPONENT[p.transition];
  if (k === undefined) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'transition', value: p.transition, expected: Object.keys(TAUC_EXPONENT) });
  const n = s.x.length;
  const x = new Float64Array(n), y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const E = axisValue(s.x[i], s.xUnit, 'eV');
    if (!Number.isFinite(E)) throw new ScienceError('SCI_NONPOSITIVE_X', { op, value: s.x[i] });
    x[i] = E;
    const q = s.y[i] * E;
    y[i] = Number.isFinite(q) && q >= 0 ? q ** k : NaN;
  }
  return { x, y, changes: { xUnit: 'eV', yQuantity: 'tauc' }, report: { transition: p.transition, exponent: k } };
}

export function tauc(s, p = {}, audit = null) {
  const op = 'optical.tauc';
  const { E, t, k } = taucCurve(s, p, op);
  const { fit, suggested } = linearRegion(E, t, p, op, 1, audit);
  const eg = xIntercept(fit);
  eg.stderr = regionError(E, t, fit, suggested, eg.stderr, (f) => xIntercept(f).value);
  const region = [E[fit.i0], E[fit.i1]];
  const diagnostics = [];
  if (fit.hetero !== undefined) diagnostics.push({ severity: 'info', code: 'SCI_SE_HETEROSCEDASTIC', params: { p: fit.hetero.toExponential(1) } });
  if (suggested) diagnostics.push({ severity: 'info', code: 'SCI_FIT_RANGE_SUGGESTED', params: { param: 'fit_range', from: region[0], to: region[1] } });
  if (!(eg.value > E[0] && eg.value < region[0])) {
    diagnostics.push({ severity: 'warn', code: 'SCI_INTERCEPT_OUTSIDE_DATA', params: { value: eg.value, from: E[0], to: region[0] } });
  }
  const result = makeResult('fit', bandGapValues(eg, fit, region, p, k, 'Tauc, x-intercept'), { diagnostics });
  result.plot = {
    x: Array.from(E), y: Array.from(t), xUnit: 'eV', yLabel: `(y·E)^${round(k)}`,
    lines: [{ name: 'edge', x: [eg.value, region[1]], y: [0, fit.a * region[1] + fit.b] }],
    region,
  };
  return result;
}

export function taucBaselineCorrected(s, p = {}, audit = null) {
  const op = 'optical.tauc_baseline_corrected';
  const { E, t, k } = taucCurve(s, p, op);
  const { fit: edge, suggested } = linearRegion(E, t, p, op, 1, audit);
  const diagnostics = [];
  const region = [E[edge.i0], E[edge.i1]];
  if (suggested) diagnostics.push({ severity: 'info', code: 'SCI_FIT_RANGE_SUGGESTED', params: { param: 'fit_range', from: region[0], to: region[1] } });

  let base;
  const fixed = energyWindow(E, p.baseline_range, op);
  if (fixed) {
    base = linfit(E, t, fixed[0], fixed[1]);
    if (!base) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: fixed[1] - fixed[0] + 1, required: 3 });
    audit?.note('AUDIT_LINEAR_WINDOW', { what: 'baseline', how: 'given', from: E[base.i0], to: E[base.i1], points: base.i1 - base.i0 + 1, r2: Number(base.r2.toPrecision(6)), slope: Number(base.a.toPrecision(6)) });
  } else {
    // Flattest window entirely below the edge region.
    const m = Math.max(p.min_points ?? 8, Math.round(0.1 * E.length));
    for (let i = 0; i + m - 1 < edge.i0; i++) {
      const f = linfit(E, t, i, i + m - 1);
      if (f && (!base || Math.abs(f.a) < Math.abs(base.a))) base = f;
    }
    if (!base) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: edge.i0, required: m });
    audit?.note('AUDIT_LINEAR_WINDOW', { what: 'baseline', how: 'flattest', from: E[base.i0], to: E[base.i1], points: m, r2: Number(base.r2.toPrecision(6)), slope: Number(base.a.toPrecision(6)) });
    diagnostics.push({ severity: 'info', code: 'SCI_FIT_RANGE_SUGGESTED', params: { param: 'baseline_range', from: E[base.i0], to: E[base.i1] } });
  }
  if (!(edge.a > base.a)) throw new ScienceError('SCI_LINES_DO_NOT_INTERSECT', { op });
  const eg = intersect(edge, base);
  eg.stderr = regionError(E, t, edge, suggested, eg.stderr, (f) => intersect(f, base).value);
  if (eg.stderr !== null && !fixed) eg.stderr = Math.hypot(eg.stderr, windowSpread(E, t, base, (g) => intersect(edge, g).value, { sign: Math.sign(base.a) || 1 }));
  const values = bandGapValues(eg, edge, region, p, k, 'Tauc, edge ∩ sub-gap baseline');
  values.baseline_range = [E[base.i0], E[base.i1]];
  values.baseline_slope = estimate(base.a, { stderr: Math.sqrt(base.varA) });
  const classic = xIntercept(edge);
  values.band_gap_uncorrected = estimate(classic.value, { stderr: classic.stderr, unit: 'eV', method: 'Tauc, x-intercept' });

  const result = makeResult('fit', values, { diagnostics });
  const yAt = (f, e) => f.a * e + f.b;
  result.plot = {
    x: Array.from(E), y: Array.from(t), xUnit: 'eV', yLabel: `(y·E)^${round(k)}`,
    lines: [
      { name: 'edge', x: [eg.value, region[1]], y: [yAt(edge, eg.value), yAt(edge, region[1])] },
      { name: 'sub_gap', x: [E[base.i0], eg.value], y: [yAt(base, E[base.i0]), yAt(base, eg.value)] },
    ],
    region,
  };
  return result;
}

const round = (v) => Math.round(v * 1000) / 1000;
