// ============================================================
// SCIENCE — PIPELINE — TECHNIQUE OPERATIONS
// ============================================================
// What a technique reports beyond the general analyses: XRD
// (xrd/xrd.js) and the ratio of two bands (features/ratio.js).
// ============================================================

import { register } from './registry.js';
import { ANODES, dSpacing, scherrer, williamsonHall, anataseRutile, kalpha2Strip, instrumentProfile } from '../xrd/xrd.js';
import { bandRatio } from '../features/ratio.js';
import { sternVolmer, relativeQuantumYield, thermalQuenching } from '../series/photophysics.js';
import { shirley, tougaard, xShift, atomicPercent } from '../xps/xps.js';
import { cottrell, kouteckyLevich } from '../electrochem/hydro.js';
import { eisFit } from '../electrochem/eis.js';
import { cvPeaks, scanRate, tafel } from '../electrochem/cv.js';
import { bindingTitration, jobPlot } from '../series/titration.js';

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
  instrument_breadth: { type: 'number', exclusiveMin: 0 },
  instrument_uvw: { type: 'numbers' },
  instrument_eta: { type: 'numbers' },
  correction: { type: 'enum', values: ['gaussian', 'lorentzian', 'voigt', 'none'], default: 'gaussian' },
  breadth: { type: 'enum', values: ['fwhm', 'integral'], default: 'fwhm' },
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
  id: 'xrd.instrument', kind: A, version: 1, missing: 'require-complete', requires: TWO_THETA, overlays: ['fit_total', 'peak'],
  params: { anode, wavelength, window: { type: 'number', exclusiveMin: 0 }, ...finding },
  run: instrumentProfile,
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

// ── Fluorescence (series/photophysics.js): one spectrum per sample ──
register({
  id: 'fluorescence.stern_volmer', kind: 'series', version: 1, missing: 'propagate',
  params: {
    signal: { type: 'enum', values: ['at_x', 'max', 'area'], default: 'max' },
    at: { type: 'number' },
    range: { type: 'range' },
    concentrations: { type: 'numbers' },
    through_one: { type: 'boolean', default: true },
    lifetime_ns: { type: 'number', exclusiveMin: 0 },
  },
  run: sternVolmer,
});
register({
  id: 'fluorescence.thermal_quenching', kind: 'series', version: 1, missing: 'propagate',
  params: {
    signal: { type: 'enum', values: ['at_x', 'max', 'area'], default: 'area' },
    at: { type: 'number', when: { signal: ['at_x'] } },
    range: { type: 'range' },
    temperatures: { type: 'numbers' },
    temperature_unit: { type: 'enum', values: ['K', '°C'], default: 'K' },
    channels: { type: 'integer', default: 1, min: 1, max: 2 },
  },
  run: thermalQuenching,
});
// ── Titrations (series/titration.js): one spectrum per addition ──
const titrationSignal = {
  signal: { type: 'enum', values: ['at_x', 'max', 'area'], default: 'at_x' },
  at: { type: 'number', when: { signal: ['at_x'] } },
  range: { type: 'range' },
};
register({
  id: 'titration.binding', kind: 'series', version: 1, missing: 'propagate',
  params: { ...titrationSignal, signal: { type: 'enum', values: ['at_x', 'max', 'area', 'spectrum'], default: 'at_x' }, host_conc: { type: 'number', exclusiveMin: 0 }, host_concs: { type: 'numbers' }, concentrations: { type: 'numbers' }, guest_signal: { type: 'boolean', default: false } },
  run: bindingTitration,
});
register({
  id: 'titration.job', kind: 'series', version: 1, missing: 'propagate',
  params: { ...titrationSignal, mole_fractions: { type: 'numbers' }, correction: { type: 'enum', values: ['endpoints', 'none'], default: 'endpoints' } },
  run: jobPlot,
});
register({
  id: 'fluorescence.quantum_yield', kind: 'series', version: 1, missing: 'propagate',
  params: {
    reference: { type: 'integer', default: 1, min: 1 },
    reference_qy: { type: 'number', required: true, exclusiveMin: 0, max: 1 },
    reference_qy_se: { type: 'number', min: 0 },
    absorbance: { type: 'numbers', required: true },
    n_sample: { type: 'number', default: 1.333, min: 1, max: 3 },
    n_reference: { type: 'number', min: 1, max: 3 },
    range: { type: 'range' },
  },
  run: relativeQuantumYield,
});

// ── XPS (xps/xps.js) ──
register({
  id: 'baseline.shirley', kind: 'transform', version: 1, missing: 'require-complete', overlays: ['baseline'],
  params: {
    range: { type: 'range' },
    average: { type: 'integer', default: 3, min: 1, max: 50 },
    max_iter: { type: 'integer', default: 50, min: 1 },
  },
  run: shirley,
});
register({
  id: 'baseline.tougaard', kind: 'transform', version: 1, missing: 'require-complete', overlays: ['baseline'],
  params: {
    range: { type: 'range' },
    average: { type: 'integer', default: 3, min: 1, max: 50 },
    cross_section: { type: 'enum', values: ['universal', 'polymer'], default: 'universal' },
    b: { type: 'number', exclusiveMin: 0 },
  },
  run: tougaard,
});
register({
  id: 'correct.x_shift', kind: 'transform', version: 1, missing: 'propagate', changesX: 'map',
  params: {
    by: { type: 'number' },
    reference: { type: 'range' },
    to: { type: 'number' },
  },
  run: xShift,
});
register({
  id: 'xps.atomic_percent', kind: A, version: 1, missing: 'require-complete', overlays: ['baseline', 'peak'],
  params: {
    peaks: { type: 'numbers', required: true },
    rsf: { type: 'numbers', required: true },
    window: { type: 'number', default: 6, exclusiveMin: 0 },
  },
  run: atomicPercent,
});

// ── Electrochemistry (electrochem/cv.js): curves in file order ──
const POTENTIAL = { xUnit: ['V'] };
const cvCommon = {
  cycle: { type: 'integer', min: 1 },
  range: { type: 'range' },
  baseline_anodic: { type: 'range' },
  baseline_cathodic: { type: 'range' },
  n_electrons: { type: 'integer', default: 1, min: 1, max: 6 },
  temperature_c: { type: 'number', default: 25 },
};
const currentUnit = { type: 'enum', values: ['A', 'mA', 'µA', 'nA'], default: 'A' };
register({
  id: 'echem.cv_peaks', kind: 'trace', version: 1, missing: 'propagate', requires: POTENTIAL, overlays: ['baseline', 'peak'],
  params: { ...cvCommon, current_unit: currentUnit },
  run: cvPeaks,
});
register({
  id: 'echem.scan_rate', kind: 'traces', version: 1, missing: 'propagate', requires: POTENTIAL,
  params: {
    scan_rates: { type: 'numbers', required: true },
    peak: { type: 'enum', values: ['anodic', 'cathodic'], default: 'anodic' },
    signal: { type: 'enum', values: ['peak', 'at'], default: 'peak' },
    at: { type: 'number', when: { signal: ['at'] } },
    current_unit: currentUnit,
    area_cm2: { type: 'number', exclusiveMin: 0 },
    conc_mm: { type: 'number', exclusiveMin: 0 },
    ...cvCommon,
  },
  run: scanRate,
});
register({
  id: 'echem.tafel', kind: 'trace', version: 1, missing: 'propagate', requires: POTENTIAL, overlays: ['fit_range'],
  params: {
    range: { type: 'range', required: true },
    e_eq: { type: 'number' },
    resistance: { type: 'number', min: 0 },
    current_unit: currentUnit,
    area_cm2: { type: 'number', exclusiveMin: 0 },
    temperature_c: { type: 'number', default: 25 },
  },
  run: tafel,
});
register({
  id: 'echem.cottrell', kind: 'analyze', version: 1, missing: 'propagate',
  params: {
    range: { type: 'range' },
    step_time: { type: 'number', default: 0 },
    time_unit: { type: 'enum', values: ['s', 'ms', 'min'], default: 's' },
    current_unit: currentUnit,
    area_cm2: { type: 'number', exclusiveMin: 0 },
    conc_mm: { type: 'number', exclusiveMin: 0 },
    n_electrons: { type: 'integer', default: 1, min: 1, max: 6 },
  },
  run: cottrell,
});
register({
  id: 'echem.koutecky_levich', kind: 'traces', version: 1, missing: 'propagate', requires: POTENTIAL,
  params: {
    rotation_rpm: { type: 'numbers', required: true },
    potentials: { type: 'numbers', required: true },
    sweep: { type: 'enum', values: ['cathodic', 'anodic'], default: 'cathodic' },
    current_unit: currentUnit,
    area_cm2: { type: 'number', exclusiveMin: 0 },
    conc_mm: { type: 'number', exclusiveMin: 0 },
    diffusion_cm2s: { type: 'number', exclusiveMin: 0 },
    viscosity_cm2s: { type: 'number', default: 0.01, exclusiveMin: 0 },
    n_electrons: { type: 'integer', min: 1, max: 6 },
  },
  run: kouteckyLevich,
});
register({
  id: 'echem.eis_fit', kind: 'traces', version: 1, missing: 'propagate',
  params: {
    circuit: { type: 'string', required: true },
    initial: { type: 'numbers' },
    imaginary: { type: 'enum', values: ['auto', 'minus_z', 'z'], default: 'auto' },
    range: { type: 'range' },
  },
  run: eisFit,
});
