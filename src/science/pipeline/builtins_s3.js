// ============================================================
// SCIENCE — PIPELINE — BUILT-IN OPERATIONS (phase S3)
// ============================================================
// Operations on a whole series of spectra (`series` kind, ADR-0104;
// docs/science/series-and-kinetics.md). run(series, params) returns
// a Result, or { series } for steps that produce a new series
// (difference spectra). Rows need a `time` for kinetics.
// ============================================================

import { register } from './registry.js';
import { trackMaximum } from '../series/track.js';
import { isosbestic } from '../series/isosbestic.js';
import { seriesSvd } from '../series/svd.js';
import { seriesSubtract, seriesMean, seriesStack } from '../series/arithmetic.js';
import { seriesAlign } from '../series/align.js';
import { mcrAls, globalFit } from '../series/multivariate.js';
import { conversion, kineticsFit, langmuirHinshelwood } from '../series/kinetics.js';
import { compareRuns, apparentQuantumYield } from '../series/photocatalysis.js';
import { calibrationLine, calibrationQuadratic, figuresOfMerit, calibrationInverse, cls } from '../series/calibration.js';

const S = 'series';
const signalParams = {
  signal: { type: 'enum', values: ['at_x', 'max', 'area'], default: 'max' },
  at: { type: 'number' },
  range: { type: 'range' },
  light_on: { type: 'number', default: 0 },
  calibration_slope: { type: 'number' },
  calibration_intercept: { type: 'number', default: 0 },
};

register({ id: 'series.align', kind: S, version: 1, missing: 'propagate',
  params: { method: { type: 'enum', values: ['linear', 'pchip', 'spline'], default: 'linear' }, range: { type: 'range' } },
  run: seriesAlign });
register({ id: 'series.subtract', kind: S, version: 1, missing: 'propagate',
  params: { reference: { type: 'enum', values: ['first', 'last', 'index'], default: 'first' }, index: { type: 'integer', default: 1, min: 1 } },
  run: seriesSubtract });
register({ id: 'series.stack', kind: S, version: 1, missing: 'propagate',
  params: { gap: { type: 'number', default: 1, min: 0, max: 10 }, order: { type: 'enum', values: ['first_top', 'first_bottom'], default: 'first_top' } },
  run: seriesStack });
register({ id: 'series.mean', kind: S, version: 1, missing: 'weight', params: {},
  overlays: ['series_mean', 'series_mean_plus_sd', 'series_mean_minus_sd'], run: seriesMean });
register({ id: 'series.track_maximum', kind: S, version: 1, missing: 'propagate',
  params: { range: { type: 'range' } }, run: trackMaximum });
register({ id: 'series.isosbestic', kind: S, version: 1, missing: 'require-complete',
  params: { window: { type: 'integer', default: 5, min: 2 }, k_sigma: { type: 'number', default: 4, exclusiveMin: 0 } },
  run: isosbestic });
register({ id: 'series.svd', kind: S, version: 1, missing: 'require-complete',
  params: { components: { type: 'integer', default: 3, min: 1 }, range: { type: 'range' } }, run: seriesSvd });
const MCR = ['mcr_1', 'mcr_2', 'mcr_3', 'mcr_4', 'mcr_5', 'mcr_6', 'mcr_1_min', 'mcr_1_max', 'mcr_2_min', 'mcr_2_max'];
register({ id: 'series.mcr_als', kind: S, version: 1, missing: 'require-complete',
  overlays: MCR,
  params: {
    components: { type: 'integer', required: true, min: 1, max: 6 },
    non_negative: { type: 'boolean', default: true },
    closure: { type: 'boolean', default: false },
    unimodal: { type: 'boolean', default: false },
    max_iter: { type: 'integer', default: 200, min: 10, max: 2000 },
    range: { type: 'range' },
  },
  run: mcrAls });
register({ id: 'series.global_fit', kind: S, version: 1, missing: 'require-complete', overlays: ['global_A', 'global_B', 'global_C', 'global_D'],
  params: {
    model: { type: 'enum', values: ['one_exp', 'a_to_b', 'a_to_b_to_c', 'two_exp'], default: 'a_to_b' },
    offset: { type: 'boolean', default: false },
    light_on: { type: 'number', default: 0 },
    range: { type: 'range' },
  },
  run: globalFit });

register({ id: 'kinetics.conversion', kind: S, version: 1, missing: 'propagate', params: signalParams,
  run: (s, p) => conversion(s, p) });
for (const [id, model] of [
  ['kinetics.pseudo_first_order', 'first_order'],
  ['kinetics.pseudo_second_order', 'second_order'],
  ['kinetics.zero_order', 'zero_order'],
]) {
  register({ id, kind: S, version: 1, missing: 'propagate', params: signalParams,
    run: (s, p) => kineticsFit(s, p, model, id) });
}
register({ id: 'kinetics.langmuir_hinshelwood', kind: S, version: 1, missing: 'propagate',
  params: { c0: { type: 'numbers', required: true }, r0: { type: 'numbers', required: true } },
  run: (_s, p) => langmuirHinshelwood(p) });

register({ id: 'kinetics.compare', kind: S, version: 1, missing: 'propagate',
  params: {
    ...signalParams,
    groups: { type: 'strings' },
    reference: { type: 'string' },
    photolysis: { type: 'string' },
    dark: { type: 'string' },
    illumination: { type: 'enum', values: ['unknown', 'uv', 'visible', 'solar'], default: 'unknown' },
  },
  run: (s, p) => compareRuns(s, p) });
register({ id: 'kinetics.apparent_quantum_yield', kind: S, version: 1, missing: 'propagate',
  params: {
    ...signalParams,
    volume_ml: { type: 'number', required: true, exclusiveMin: 0 },
    photon_flux: { type: 'number', exclusiveMin: 0 },
    power_mw: { type: 'number', exclusiveMin: 0 },
    wavelength: { type: 'number', exclusiveMin: 0 },
    molar_mass: { type: 'number', exclusiveMin: 0 },
    photons_per_molecule: { type: 'number', default: 1, exclusiveMin: 0 },
    initial_conversion: { type: 'number', default: 0.2, exclusiveMin: 0, max: 1 },
  },
  run: (s, p) => apparentQuantumYield(s, p) });

// ── Calibration (docs/science/calibration.md): standards are the spectra
// with a concentration (row meta `conc`), unknowns those without one. ──
const readParams = {
  signal: { type: 'enum', values: ['at_x', 'max', 'area'], default: 'max' },
  at: { type: 'number' },
  range: { type: 'range' },
};
const lineParams = (weighting) => ({
  ...readParams,
  through_origin: { type: 'boolean', default: false },
  weighting: { type: 'enum', values: weighting, default: weighting[0] },
  path_length: { type: 'number', default: 1, exclusiveMin: 0 },
});
register({ id: 'calibration.linear', kind: S, version: 1, missing: 'propagate', params: lineParams(['none']),
  run: (s, p) => calibrationLine(s, p, 'calibration.linear') });
register({ id: 'calibration.weighted', kind: S, version: 1, missing: 'propagate', params: lineParams(['replicates', '1/x', '1/x2']),
  run: (s, p) => calibrationLine(s, p, 'calibration.weighted') });
register({ id: 'calibration.figures_of_merit', kind: S, version: 1, missing: 'propagate', params: lineParams(['none', 'replicates', '1/x', '1/x2']),
  run: (s, p) => figuresOfMerit(s, p, 'calibration.figures_of_merit') });
register({ id: 'calibration.quadratic', kind: S, version: 1, missing: 'propagate',
  params: { ...readParams, weighting: { type: 'enum', values: ['none', 'replicates', '1/x', '1/x2'], default: 'none' } },
  run: (s, p) => calibrationQuadratic(s, p, 'calibration.quadratic') });
register({ id: 'calibration.inverse', kind: S, version: 1, missing: 'propagate',
  params: { ...lineParams(['none', 'replicates', '1/x', '1/x2']), model: { type: 'enum', values: ['linear', 'quadratic'], default: 'linear' } },
  run: (s, p) => calibrationInverse(s, p, 'calibration.inverse') });
register({ id: 'calibration.cls', kind: S, version: 1, missing: 'propagate',
  params: { pure: { type: 'numbers', required: true }, offset: { type: 'boolean', default: true } },
  run: (s, p) => cls(s, p, 'calibration.cls') });
