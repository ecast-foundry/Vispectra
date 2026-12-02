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
import { tauc, taucBaselineCorrected, TAUC_EXPONENT } from '../optical/tauc.js';
import { urbach } from '../optical/urbach.js';

const A = 'analyze';
const SPECTRAL_X = ['nm', 'eV', 'cm-1'];
const ABSORBING_Y = ['absorbance', 'alpha', 'kubelka_munk'];
const positive = { type: 'number', exclusiveMin: 0 };
const r2 = (d) => ({ type: 'number', default: d, exclusiveMin: 0, max: 1 });
const minPoints = { type: 'integer', default: 8, min: 3 };

register({
  id: 'peaks.find', kind: A, version: 1, missing: 'require-complete',
  params: {
    prominence: positive,
    prominence_sigma: { type: 'number', default: 10, exclusiveMin: 0 },
    height: { type: 'number' },
    distance: positive,
    width: positive,
    rel_height: { type: 'number', default: 0.5, exclusiveMin: 0, max: 1 },
    range: { type: 'range' },
  },
  run: findPeaks,
});
register({
  id: 'peaks.shoulders', kind: A, version: 1, missing: 'require-complete',
  params: {
    window: { type: 'integer', default: 15, min: 5, odd: true },
    order: { type: 'integer', default: 3, min: 2, max: 6 },
    min_sigma: { type: 'number', default: 3, exclusiveMin: 0 },
    range: { type: 'range' },
  },
  run: findShoulders,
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
