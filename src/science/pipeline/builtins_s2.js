// ============================================================
// SCIENCE — PIPELINE — BUILT-IN OPERATIONS (phase S2)
// ============================================================
// Single-spectrum analysis (docs/science/single-spectrum.md).
// `analyze` operations return a Result and never change the
// spectrum; optical.kubelka_munk is a transform.
// ============================================================

import { register } from './registry.js';
import { findPeaks, findShoulders } from '../features/peaks.js';
import { integrateArea } from '../features/integrate.js';
import { absorptionOnset } from '../features/edge.js';
import { kubelkaMunk } from '../optical/kubelka-munk.js';
import { tauc, taucBaselineCorrected, taucPlot, TAUC_EXPONENT } from '../optical/tauc.js';
import { urbach } from '../optical/urbach.js';
import { deconvolve } from '../fit/deconvolve.js';
import { trend, TREND_MODELS } from '../fit/trend.js';
import { instrumentConvolve, sticks } from '../fit/convolve.js';
import { PROFILE_NAMES } from '../fit/profiles.js';
import { ScienceError } from '../core/errors.js';

const A = 'analyze';
const SPECTRAL_X = ['nm', 'eV', 'cm-1'];
const ABSORBING_Y = ['absorbance', 'alpha', 'kubelka_munk'];
const positive = { type: 'number', exclusiveMin: 0 };
const r2 = (d) => ({ type: 'number', default: d, exclusiveMin: 0, max: 1 });
const minPoints = { type: 'integer', default: 8, min: 3 };

register({
  id: 'peaks.find', kind: A, version: 1, missing: 'require-complete', overlays: ['peak'],
  params: {
    prominence: positive,
    prominence_sigma: { type: 'number', default: 10, exclusiveMin: 0 },
    prominence_floor: { type: 'number', default: 0.005, min: 0, max: 1 },
    height: { type: 'number' },
    distance: positive,
    width: positive,
    rel_height: { type: 'number', default: 0.5, exclusiveMin: 0, max: 1 },
    range: { type: 'range' },
  },
  run: findPeaks,
});
register({
  id: 'peaks.shoulders', kind: A, version: 1, missing: 'require-complete', overlays: ['shoulder'],
  params: {
    window: { type: 'integer', default: 15, min: 5, odd: true },
    order: { type: 'integer', default: 3, min: 2, max: 6 },
    min_sigma: { type: 'number', default: 3, exclusiveMin: 0 },
    range: { type: 'range' },
  },
  run: findShoulders,
});
register({
  // Regression on the curve itself: a trendline with its statistics.
  id: 'fit.trend', kind: A, version: 1, missing: 'propagate',
  overlays: ['trend', 'trend_band'],
  params: {
    model: { type: 'enum', values: TREND_MODELS, default: 'linear' },
    degree: { type: 'integer', default: 2, min: 2, max: 6, when: { model: ['polynomial'] } },
    range: { type: 'range' },
    band: { type: 'enum', values: ['confidence', 'prediction', 'none'], default: 'confidence' },
    level: { type: 'number', default: 0.95, min: 0.5, max: 0.999 },
    draw_range: { type: 'range' },
    max_iter: { type: 'integer', default: 200, min: 1, when: { model: ['exponential', 'power'] } },
  },
  run: trend,
});
register({
  id: 'integrate.area', kind: A, version: 1, missing: 'require-complete',
  params: {
    range: { type: 'range' },
    method: { type: 'enum', values: ['trapezoid', 'simpson'], default: 'trapezoid' },
  },
  run: integrateArea,
});
register({
  id: 'optical.absorption_onset', kind: A, version: 1, missing: 'require-complete',
  overlays: ['tangent', 'edge_baseline', 'onset'],
  params: {
    range: { type: 'range' },
    window: { type: 'integer', default: 7, min: 3 },
    baseline_range: { type: 'range' },
  },
  run: absorptionOnset,
});
register({
  id: 'optical.kubelka_munk', kind: 'transform', version: 1, missing: 'propagate',
  requires: { yQuantity: ['reflectance', 'reflectance_pct'] },
  run: kubelkaMunk,
});
const transition = { type: 'enum', values: Object.keys(TAUC_EXPONENT), required: true };
register({
  id: 'optical.tauc', kind: A, version: 1, missing: 'propagate',
  requires: { xUnit: SPECTRAL_X, yQuantity: ABSORBING_Y },
  params: { transition, fit_range: { type: 'range' }, min_r2: r2(0.99), min_points: minPoints },
  run: tauc,
});
register({
  id: 'optical.tauc_plot', kind: 'transform', version: 1, missing: 'propagate', changesX: 'map',
  requires: { xUnit: SPECTRAL_X, yQuantity: ABSORBING_Y },
  params: { transition },
  run: taucPlot,
});
register({
  id: 'optical.tauc_baseline_corrected', kind: A, version: 1, missing: 'propagate',
  requires: { xUnit: SPECTRAL_X, yQuantity: ABSORBING_Y },
  params: {
    transition, fit_range: { type: 'range' }, baseline_range: { type: 'range' },
    min_r2: r2(0.99), min_points: minPoints,
  },
  run: taucBaselineCorrected,
});
register({
  id: 'optical.urbach', kind: A, version: 1, missing: 'propagate',
  requires: { xUnit: SPECTRAL_X, yQuantity: ABSORBING_Y },
  params: { fit_range: { type: 'range' }, min_r2: r2(0.98), min_points: minPoints },
  run: urbach,
});

// ---------- band fitting (fit/) ----------
// The pipeline layer composes features/ and fit/ (ADR-0102: siblings
// do not import each other): when no centers are given, seeds come
// from peaks.find and peaks.shoulders and are reported, not hidden.
register({
  id: 'fit.deconvolve', kind: A, version: 1, missing: 'require-complete',
  overlays: ['fit_total', 'fit_component', 'fit_baseline'],
  params: {
    profile: { type: 'enum', values: PROFILE_NAMES, default: 'gaussian' },
    centers: { type: 'numbers' },
    fwhm_guess: positive,
    n_components: { type: 'integer', min: 1, max: 12 },
    fix_centers: { type: 'boolean', default: false },
    share_width: { type: 'boolean', default: false },
    center_tolerance: { type: 'number', exclusiveMin: 0 },
    fwhm_range: { type: 'range' },
    height_range: { type: 'range' },
    eta_range: { type: 'range' },
    doublet_split: { type: 'number' },
    doublet_ratio: { type: 'number', default: 0.5, exclusiveMin: 0, max: 1 },
    doublet_width: { type: 'enum', values: ['same', 'free'], default: 'same' },
    baseline: { type: 'enum', values: ['none', 'constant', 'linear', 'shirley'], default: 'none' },
    domain: { type: 'enum', values: ['energy', 'native'], default: 'energy' },
    range: { type: 'range' },
    max_iter: { type: 'integer', default: 200, min: 1 },
  },
  run: (s, p, audit) => {
    const diagnostics = [];
    let seeds;
    if (p.centers) {
      seeds = p.centers.map((center) => ({ center, fwhm: p.fwhm_guess }));
      audit?.note('AUDIT_FIT_SEEDS', { how: 'given', centers: p.centers });
    } else {
      seeds = suggestSeeds(s, p);
      audit?.note('AUDIT_FIT_SEEDS', { how: 'found', centers: seeds.map((q) => Number(q.center.toPrecision(5))) });
      diagnostics.push({
        severity: 'info', code: 'SCI_COMPONENTS_SUGGESTED',
        params: { param: 'centers', centers: seeds.map((q) => Number(q.center.toPrecision(5))) },
      });
    }
    const r = deconvolve(s, { ...p, seeds }, audit);
    r.diagnostics.unshift(...diagnostics);
    return r;
  },
});
register({
  id: 'fit.convolve', kind: 'transform', version: 1, missing: 'weight',
  params: {
    bandwidth: { type: 'number', required: true, exclusiveMin: 0 },
    shape: { type: 'enum', values: ['triangular', 'gaussian'], default: 'triangular' },
  },
  run: instrumentConvolve,
});
register({
  id: 'fit.sticks', kind: A, version: 1, missing: 'propagate', overlays: ['sticks_spectrum'],
  requires: { xUnit: SPECTRAL_X },
  params: {
    energies: { type: 'numbers', required: true },
    strengths: { type: 'numbers', required: true },
    fwhm: { type: 'number', default: 0.3, exclusiveMin: 0 },
    shape: { type: 'enum', values: ['gaussian', 'lorentzian'], default: 'gaussian' },
    scale: { type: 'enum', values: ['fit', 'epsilon'], default: 'fit' },
  },
  run: sticks,
});

/**
 * Peaks first (by prominence), then clear shoulders (≥ 10σ of the 2nd
 * derivative); n_components of them, or at most 4. Deliberately
 * conservative: a suggestion to edit, not an answer.
 */
function suggestSeeds(s, p) {
  const seeds = findPeaks(s, { range: p.range }).values.peaks
    .sort((a, b) => b.prominence - a.prominence)
    .map((r) => ({ center: r.x, fwhm: r.fwhm }));
  try {
    for (const r of findShoulders(s, { range: p.range, min_sigma: 10 }).values.shoulders) {
      if (!r.is_peak) seeds.push({ center: r.x });
    }
  } catch (e) {
    if (!e.toDiagnostic) throw e; // uneven grid or too few points: peaks only
  }
  const n = p.n_components ?? Math.min(seeds.length, 4);
  const chosen = seeds.slice(0, n).sort((a, b) => a.center - b.center);
  if (!chosen.length) throw new ScienceError('SCI_NO_COMPONENTS', { op: 'fit.deconvolve' });
  return chosen;
}
