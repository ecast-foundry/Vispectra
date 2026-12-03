// ============================================================
// SCIENCE — PIPELINE — PARAMETER SUGGESTIONS (ADR-0107)
// ============================================================
// suggest(opId, spectrum, params) proposes ONE parameter value for a
// step, from the step's own input, with its justification: the
// criterion, the curve it was read from and close alternatives.
// Nothing is applied here: the UI shows it and, if the user accepts,
// writes the concrete value into the step (and so into the YAML).
//
//   smooth.savgol      window       largest window whose residual
//   smooth.whittaker   lambda       (y − smoothed) is still no larger
//                                   than the noise σ (discrepancy
//                                   principle, Morozov): beyond it the
//                                   smoother starts removing signal
//   baseline.arpls /   lambda       most stable baseline: the λ where
//   asls / airpls                   the baseline changes least between
//                                   neighbouring λ (half-decade grid)
//   peaks.find         prominence_  start of the longest plateau of the
//                      sigma        peak count against the threshold
//   fit.deconvolve     n_components AIC for 1…6 bands; the fewest bands
//                                   within ΔAIC ≤ 2 of the best
//   optical.tauc       fit_range    the linear region the operation
//                                   finds by itself (steepest linear
//                                   window), made explicit
//
// The noise σ is the MAD of second differences (core/stats noiseSigma);
// the residual is measured the same robust way (1.4826·MAD), so noise
// that changes along the spectrum (larger in the UV) does not bias it.
// Curve axes are i18n keys (sci.suggest.axis.*), translated by the UI.
// ============================================================

import { noiseSigma, mad } from '../core/stats.js';
import { runPipeline } from './runner.js';

/** Operations with a suggester, and the parameter each one proposes. */
export const SUGGESTIONS = {
  'smooth.savgol': 'window',
  'smooth.whittaker': 'lambda',
  'baseline.arpls': 'lambda',
  'baseline.asls': 'lambda',
  'baseline.airpls': 'lambda',
  'peaks.find': 'prominence_sigma',
  'fit.deconvolve': 'n_components',
  'optical.tauc': 'fit_range',
};

const robustSigma = (a) => 1.4826 * mad(Float64Array.from(a));
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / Math.max(a.length, 1));
const finiteY = (s) => Array.from(s.y).filter(Number.isFinite);

/** Runs one step on a spectrum: { ok, spectrum, result, overlays }. */
function runStep(spectrum, op, params) {
  const r = runPipeline(spectrum, [{ type: op, ...params }]);
  return { ok: r.ok, spectrum: r.spectrum, result: r.results?.[0]?.result ?? r.results?.[0] ?? null, overlays: r.overlays || [] };
}

const round = (v, d = 3) => Number(Number(v).toPrecision(d));

function bySmoothing(spectrum, op, params, param, candidates, label) {
  const y = Array.from(spectrum.y);
  const sigma = noiseSigma(Float64Array.from(finiteY(spectrum)));
  if (!(sigma > 0)) return { error: 'SCI_SUGGEST_NO_NOISE' };
  const curve = [];
  for (const c of candidates) {
    const r = runStep(spectrum, op, { ...params, [param]: c });
    if (!r.ok) continue;
    const res = [];
    r.spectrum.y.forEach((v, i) => { if (Number.isFinite(v) && Number.isFinite(y[i])) res.push(y[i] - v); });
    curve.push([c, robustSigma(res)]);
  }
  if (!curve.length) return { error: 'SCI_SUGGEST_FAILED' };
  const ok = curve.filter(([, r]) => r <= sigma);
  const chosen = ok.length ? ok[ok.length - 1][0] : curve[0][0];
  const k = curve.findIndex(([c]) => c === chosen);
  return {
    param, value: chosen,
    criterion: 'residual_equals_noise',
    details: { sigma: round(sigma) },
    alternatives: [curve[k - 1]?.[0], curve[k + 1]?.[0]].filter((v) => v !== undefined),
    curve: { x: curve.map(([c]) => (param === 'lambda' ? Math.log10(c) : c)), y: curve.map(([, r]) => r), xLabel: label, yLabel: 'residual', level: sigma, chosen: param === 'lambda' ? Math.log10(chosen) : chosen },
  };
}

function savgolWindow(spectrum, params) {
  const n = spectrum.y.length;
  const order = params.order ?? 3;
  const max = Math.min(201, n % 2 ? n - 2 : n - 3);
  const cands = [];
  for (let w = Math.max(5, order + 2 + ((order + 2) % 2 ? 0 : 1)); w <= max; w += 2) cands.push(w);
  return bySmoothing(spectrum, 'smooth.savgol', params, 'window', cands, 'window');
}

function whittakerLambda(spectrum, params) {
  const cands = [];
  for (let e = -1; e <= 9; e += 0.25) cands.push(Number((10 ** e).toPrecision(3)));
  return bySmoothing(spectrum, 'smooth.whittaker', params, 'lambda', cands, 'log_lambda');
}

function baselineLambda(spectrum, op, params) {
  const ys = finiteY(spectrum);
  const span = Math.max(...ys) - Math.min(...ys) || 1;
  const grid = [];
  for (let e = 2; e <= 9; e += 0.5) grid.push(Number((10 ** e).toPrecision(3)));
  const baselines = grid.map((lambda) => {
    const r = runStep(spectrum, op, { ...params, lambda });
    const b = r.overlays.find((o) => o.name === 'baseline');
    return b ? Array.from(b.spectrum?.y ?? b.y ?? []) : null;
  });
  const curve = [];
  for (let i = 1; i < grid.length; i++) {
    const a = baselines[i - 1], b = baselines[i];
    if (!a || !b) continue;
    const d = [];
    a.forEach((v, k) => { if (Number.isFinite(v) && Number.isFinite(b[k])) d.push(v - b[k]); });
    // Change between λᵢ₋₁ and λᵢ, placed at their geometric mean.
    curve.push([Math.sqrt(grid[i - 1] * grid[i]), rms(d) / span, grid[i]]);
  }
  if (curve.length < 3) return { error: 'SCI_SUGGEST_FAILED' };
  // Interior minimum (the ends are flat for trivial reasons).
  let best = 1;
  for (let i = 1; i < curve.length - 1; i++) if (curve[i][1] < curve[best][1]) best = i;
  const chosen = curve[best][2];
  return {
    param: 'lambda', value: chosen,
    criterion: 'most_stable_baseline',
    details: { change: round(curve[best][1] * 100, 2) },
    alternatives: [curve[best - 1]?.[2], curve[best + 1]?.[2]].filter(Boolean),
    curve: { x: curve.map(([l]) => Math.log10(l)), y: curve.map(([, d]) => Math.log10(Math.max(d, 1e-16))), xLabel: 'log_lambda', yLabel: 'log_change', chosen: Math.log10(curve[best][0]) },
  };
}

function peakProminence(spectrum, params) {
  const ks = [3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40];
  const { prominence, ...rest } = params;
  const curve = ks.map((k) => {
    const r = runStep(spectrum, 'peaks.find', { ...rest, prominence_sigma: k });
    return [k, r.ok && r.result ? (r.result.values?.count ?? 0) : NaN];
  }).filter(([, c]) => Number.isFinite(c));
  if (!curve.length) return { error: 'SCI_SUGGEST_FAILED' };
  // Longest run of equal, non-zero counts; its first threshold.
  let best = null;
  for (let i = 0; i < curve.length;) {
    let j = i;
    while (j + 1 < curve.length && curve[j + 1][1] === curve[i][1]) j++;
    if (curve[i][1] > 0 && (!best || j - i > best.len)) best = { start: i, len: j - i, count: curve[i][1] };
    i = j + 1;
  }
  if (!best) return { error: 'SCI_SUGGEST_NO_PEAKS' };
  return {
    param: 'prominence_sigma', value: curve[best.start][0],
    criterion: 'count_plateau',
    details: { count: best.count, from: curve[best.start][0], to: curve[best.start + best.len][0] },
    alternatives: [curve[best.start - 1]?.[0], curve[best.start + 1]?.[0]].filter(Boolean),
    curve: { x: curve.map(([k]) => k), y: curve.map(([, c]) => c), xLabel: 'k_sigma', yLabel: 'peaks', chosen: curve[best.start][0] },
  };
}

function deconvolveComponents(spectrum, params) {
  const { centers, n_components, ...rest } = params;
  const curve = [];
  for (let k = 1; k <= 6; k++) {
    const r = runStep(spectrum, 'fit.deconvolve', { ...rest, n_components: k });
    const m = r.ok && r.result?.values?.metrics;
    if (m && Number.isFinite(m.aic)) curve.push([k, m.aic]);
  }
  if (!curve.length) return { error: 'SCI_SUGGEST_FAILED' };
  const min = Math.min(...curve.map(([, a]) => a));
  const chosen = curve.find(([, a]) => a - min <= 2)[0];
  return {
    param: 'n_components', value: chosen,
    criterion: 'aic',
    details: { best: curve.find(([, a]) => a === min)[0] },
    alternatives: curve.filter(([k, a]) => k !== chosen && a - min <= 10).map(([k]) => k),
    curve: { x: curve.map(([k]) => k), y: curve.map(([, a]) => a - min), xLabel: 'bands', yLabel: 'delta_aic', level: 2, chosen },
  };
}

function taucRange(spectrum, params) {
  const { fit_range, ...rest } = params;
  const r = runStep(spectrum, 'optical.tauc', rest);
  const range = r.result?.values?.fit_range;
  if (!r.ok || !Array.isArray(range)) return { error: 'SCI_SUGGEST_FAILED' };
  return {
    param: 'fit_range', value: range.map((v) => round(v, 4)),
    criterion: 'steepest_linear_window',
    details: { r2: round(r.result.values.r2 ?? NaN, 4), band_gap: round(r.result.values.band_gap?.value ?? NaN, 4) },
    alternatives: [],
    curve: null,
  };
}

/**
 * @param {string} opId
 * @param {object} spectrum   the step's input (createSpectrum)
 * @param {object} params     the step's current parameters
 * @returns {{ param, value, criterion, details, alternatives, curve } | { error } | null}
 *   null when the operation has no suggester.
 */
export function suggest(opId, spectrum, params = {}) {
  switch (opId) {
    case 'smooth.savgol': return savgolWindow(spectrum, params);
    case 'smooth.whittaker': return whittakerLambda(spectrum, params);
    case 'baseline.arpls':
    case 'baseline.asls':
    case 'baseline.airpls': return baselineLambda(spectrum, opId, params);
    case 'peaks.find': return peakProminence(spectrum, params);
    case 'fit.deconvolve': return deconvolveComponents(spectrum, params);
    case 'optical.tauc': return taucRange(spectrum, params);
    default: return null;
  }
}
