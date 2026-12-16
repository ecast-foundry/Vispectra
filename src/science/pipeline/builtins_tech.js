// ============================================================
// SCIENCE — PIPELINE — TECHNIQUE OPERATIONS
// ============================================================
// What a technique reports beyond the general analyses: XRD
// (xrd/xrd.js) and the ratio of two bands (features/ratio.js).
// ============================================================

import { register } from './registry.js';
import { ANODES, dSpacing, scherrer, williamsonHall, anataseRutile, kalpha2Strip } from '../xrd/xrd.js';
import { bandRatio } from '../features/ratio.js';

const A = 'analyze';
const TWO_THETA = { xUnit: ['deg2theta'] };
const anode = { type: 'enum', values: Object.keys(ANODES), default: 'Cu' };
const wavelength = { type: 'number', exclusiveMin: 0 };
const finding = {
  peaks: { type: 'numbers' },
  range: { type: 'range' },
  prominence: { type: 'number', exclusiveMin: 0 },
  prominence_sigma: { type: 'number', default: 10, exclusiveMin: 0 },
};
const widths = {
  k: { type: 'number', default: 0.9, min: 0.5, max: 2 },
  instrument_fwhm: { type: 'number', min: 0 },
  correction: { type: 'enum', values: ['gaussian', 'lorentzian', 'none'], default: 'gaussian' },
  window: { type: 'number', exclusiveMin: 0 },
};

register({
  id: 'correct.kalpha2', kind: 'transform', version: 1, missing: 'require-complete', requires: TWO_THETA,
  params: { anode, ratio: { type: 'number', default: 0.5, min: 0, max: 1 } },
  run: kalpha2Strip,
});
register({
  id: 'xrd.d_spacing', kind: A, version: 1, missing: 'require-complete', requires: TWO_THETA, overlays: ['peak'],
  params: { anode, wavelength, ...finding },
  run: dSpacing,
});
register({
  id: 'xrd.scherrer', kind: A, version: 1, missing: 'require-complete', requires: TWO_THETA, overlays: ['fit_total', 'peak'],
  params: { anode, wavelength, ...widths, ...finding },
  run: scherrer,
});
register({
  id: 'xrd.williamson_hall', kind: A, version: 1, missing: 'require-complete', requires: TWO_THETA, overlays: ['fit_total', 'peak'],
  params: { anode, wavelength, ...widths, ...finding },
  run: williamsonHall,
});
register({
  id: 'xrd.anatase_rutile', kind: A, version: 1, missing: 'require-complete', requires: TWO_THETA, overlays: ['fit_total', 'fit_component', 'fit_baseline'],
  params: {
    anode, wavelength,
    method: { type: 'enum', values: ['zhang_banfield', 'spurr_myers'], default: 'zhang_banfield' },
    brookite: { type: 'boolean', default: false },
    window: { type: 'number', default: 1.2, exclusiveMin: 0 },
  },
  run: anataseRutile,
});
register({
  id: 'peaks.ratio', kind: A, version: 1, missing: 'require-complete', overlays: ['peak', 'fit_total', 'fit_component', 'fit_baseline'],
  params: {
    band_a: { type: 'range', required: true },
    band_b: { type: 'range', required: true },
    measure: { type: 'enum', values: ['height', 'area', 'bands'], default: 'height' },
    baseline: { type: 'enum', values: ['linear', 'none'], default: 'linear' },
    profile: { type: 'enum', values: ['pseudo_voigt', 'lorentzian', 'gaussian'], default: 'pseudo_voigt', when: { measure: ['bands'] } },
    laser_nm: { type: 'number', exclusiveMin: 0 },
  },
  run: bandRatio,
});
