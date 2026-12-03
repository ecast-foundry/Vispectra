// ============================================================
// SCIENCE — PIPELINE — BUILT-IN OPERATIONS (phase S1)
// ============================================================
// Registers every S1 operation with its YAML parameter names.
// Ids and meanings are documented in docs/science/.
// ============================================================

import { register } from './registry.js';
import { savgol, savgolDerivative } from '../signal/smooth/savgol.js';
import { whittaker } from '../signal/smooth/whittaker.js';
import { medianFilter } from '../signal/smooth/median.js';
import { gaussian } from '../signal/smooth/gaussian.js';
import { noiseEstimate } from '../signal/noise.js';
import { asls, arpls, airpls } from '../signal/baseline/penalized.js';
import { modpoly, imodpoly } from '../signal/baseline/polynomial.js';
import { offset, rubberband, spline } from '../signal/baseline/geometric.js';
import { scatter } from '../signal/baseline/scatter.js';
import { stepCorrection } from '../signal/step.js';
import { interpolateUniform } from '../signal/resample.js';
import { normMax, normMinMax, normAt, normArea, normVector, normSnv } from '../signal/normalize.js';
import { convertAxis } from '../optical/axes.js';
import {
  transmittanceToAbsorbance, absorbanceToTransmittance, reflectancePctToFraction,
  absorbanceToAlpha, absorbanceToEpsilon,
} from '../optical/quantities.js';

const T = 'transform';
const window = (d) => ({ type: 'integer', default: d, min: 3, odd: true });
const lambda = (d) => ({ type: 'number', default: d, exclusiveMin: 0 });
const diffOrder = { type: 'integer', default: 2, min: 1, max: 3 };
// Savitzky–Golay on uneven x: 'auto' resamples internally, 'strict' refuses.
const evenGrid = { type: 'enum', values: ['auto', 'strict'], default: 'auto' };
const maxIter = (d) => ({ type: 'integer', default: d, min: 1 });
const tol = { type: 'number', default: 1e-3, exclusiveMin: 0 };

// ---------- smoothing ----------
register({
  id: 'smooth.savgol', kind: T, version: 1, missing: 'require-complete',
  params: { window: window(11), order: { type: 'integer', default: 3, min: 0 }, grid: evenGrid },
  run: savgol,
});
register({
  id: 'smooth.whittaker', kind: T, version: 1, missing: 'weight',
  params: { lambda: lambda(1e3), order: diffOrder },
  run: whittaker,
});
register({
  id: 'smooth.median', kind: T, version: 1, missing: 'propagate',
  params: { window: window(5) },
  run: medianFilter,
});
register({
  id: 'smooth.gaussian', kind: T, version: 1, missing: 'propagate',
  params: { window: { type: 'integer', default: 5, min: 3 } },
  run: gaussian,
});
register({
  id: 'derivative.savgol', kind: T, version: 1, missing: 'require-complete',
  params: {
    deriv: { type: 'integer', default: 1, min: 1, max: 4 },
    window: window(11),
    order: { type: 'integer', default: 3, min: 1 },
    grid: evenGrid,
  },
  run: savgolDerivative,
});
register({
  id: 'noise.estimate', kind: 'analyze', version: 1, missing: 'propagate',
  run: noiseEstimate,
});

// ---------- baselines ----------
register({
  id: 'baseline.offset', kind: T, version: 1, missing: 'propagate', overlays: ['baseline'],
  params: { at: { type: 'number' }, range: { type: 'range' } },
  run: offset,
});
register({
  id: 'baseline.polynomial', kind: T, version: 1, missing: 'weight', overlays: ['baseline'],
  params: {
    method: { type: 'enum', values: ['modpoly', 'imodpoly'], default: 'imodpoly' },
    order: { type: 'integer', default: 2, min: 0, max: 10 },
    tol, max_iter: maxIter(250),
    num_std: { type: 'number', default: 1, min: 0 },
  },
  run: (s, p) => (p.method === 'modpoly'
    ? modpoly(s, { order: p.order, tol: p.tol, maxIter: p.max_iter })
    : imodpoly(s, { order: p.order, tol: p.tol, maxIter: p.max_iter, numStd: p.num_std })),
});
register({
  id: 'baseline.asls', kind: T, version: 1, missing: 'weight', overlays: ['baseline'],
  params: {
    lambda: lambda(1e6), p: { type: 'number', default: 0.01, exclusiveMin: 0, max: 0.5 },
    order: diffOrder, max_iter: maxIter(50), tol,
  },
  run: (s, q) => asls(s, { lambda: q.lambda, p: q.p, order: q.order, maxIter: q.max_iter, tol: q.tol }),
});
register({
  id: 'baseline.arpls', kind: T, version: 1, missing: 'weight', overlays: ['baseline'],
  params: { lambda: lambda(1e5), order: diffOrder, max_iter: maxIter(50), tol },
  run: (s, q) => arpls(s, { lambda: q.lambda, order: q.order, maxIter: q.max_iter, tol: q.tol }),
});
register({
  id: 'baseline.airpls', kind: T, version: 1, missing: 'weight', overlays: ['baseline'],
  params: { lambda: lambda(1e6), order: diffOrder, max_iter: maxIter(50), tol },
  run: (s, q) => airpls(s, { lambda: q.lambda, order: q.order, maxIter: q.max_iter, tol: q.tol }),
});
register({
  id: 'baseline.rubberband', kind: T, version: 1, missing: 'weight', overlays: ['baseline'],
  run: rubberband,
});
register({
  id: 'baseline.spline', kind: T, version: 1, missing: 'weight', overlays: ['baseline'],
  params: {
    anchors: { type: 'numbers', required: true },
    kind: { type: 'enum', values: ['cubic', 'linear'], default: 'cubic' },
    half_width: { type: 'number', default: 0, min: 0 },
  },
  run: (s, p) => spline(s, { anchors: p.anchors, kind: p.kind, halfWidth: p.half_width }),
});
register({
  id: 'baseline.scatter', kind: T, version: 1, missing: 'weight', overlays: ['baseline'],
  requires: { xUnit: ['nm'] },
  params: {
    region: { type: 'range', required: true },
    offset: { type: 'boolean', default: false },
    n_min: { type: 'number', default: 0, min: 0 },
    n_max: { type: 'number', default: 8, min: 0 },
  },
  run: (s, p) => scatter(s, { region: p.region, offset: p.offset, nMin: p.n_min, nMax: p.n_max }),
});
register({
  id: 'correct.step', kind: T, version: 1, missing: 'weight',
  params: {
    at: { type: 'number', required: true },
    side: { type: 'enum', values: ['left', 'right'], default: 'left' },
    points: { type: 'integer', default: 5, min: 2 },
  },
  run: stepCorrection,
});

// ---------- normalization ----------
register({ id: 'normalize.max', kind: T, version: 1, missing: 'propagate', run: normMax });
register({ id: 'normalize.minmax', kind: T, version: 1, missing: 'propagate', run: normMinMax });
register({
  id: 'normalize.at', kind: T, version: 1, missing: 'propagate',
  params: { at: { type: 'number', required: true } },
  run: normAt,
});
register({
  id: 'normalize.area', kind: T, version: 1, missing: 'propagate',
  params: { range: { type: 'range' } },
  run: normArea,
});
register({ id: 'normalize.vector', kind: T, version: 1, missing: 'propagate', run: normVector });
register({ id: 'normalize.snv', kind: T, version: 1, missing: 'propagate', run: normSnv });

// ---------- resampling ----------
register({
  id: 'interpolate.uniform', kind: T, version: 1, missing: 'weight', changesX: 'resample',
  params: {
    step: { type: 'number', exclusiveMin: 0 },
    range: { type: 'range' },
    method: { type: 'enum', values: ['linear', 'cubic'], default: 'linear' },
    max_gap: { type: 'number', default: 3, exclusiveMin: 0 },
  },
  run: interpolateUniform,
});

// ---------- conversions ----------
register({
  id: 'convert.axis', kind: T, version: 1, missing: 'propagate', changesX: 'map',
  requires: { xUnit: ['nm', 'eV', 'cm-1'] },
  params: {
    to: { type: 'enum', values: ['nm', 'eV', 'cm-1'], required: true },
    density: { type: 'boolean', default: false },
  },
  run: convertAxis,
});
register({
  id: 'convert.transmittance_to_absorbance', kind: T, version: 1, missing: 'propagate',
  requires: { yQuantity: ['transmittance_pct', 'transmittance'] },
  run: transmittanceToAbsorbance,
});
register({
  id: 'convert.absorbance_to_transmittance', kind: T, version: 1, missing: 'propagate',
  requires: { yQuantity: ['absorbance'] },
  run: absorbanceToTransmittance,
});
register({
  id: 'convert.reflectance_pct_to_fraction', kind: T, version: 1, missing: 'propagate',
  requires: { yQuantity: ['reflectance_pct'] },
  run: reflectancePctToFraction,
});
register({
  id: 'convert.absorbance_to_alpha', kind: T, version: 1, missing: 'propagate',
  requires: { yQuantity: ['absorbance'] },
  params: { thickness_cm: { type: 'number', required: true, exclusiveMin: 0 } },
  run: absorbanceToAlpha,
});
register({
  id: 'convert.absorbance_to_epsilon', kind: T, version: 1, missing: 'propagate',
  requires: { yQuantity: ['absorbance'] },
  params: {
    path_cm: { type: 'number', default: 1, exclusiveMin: 0 },
    concentration_M: { type: 'number', required: true, exclusiveMin: 0 },
  },
  run: absorbanceToEpsilon,
});
