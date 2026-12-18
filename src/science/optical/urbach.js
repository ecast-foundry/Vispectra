// ============================================================
// SCIENCE — OPTICAL — URBACH ENERGY
// ============================================================
//   α = α₀ · exp((E − Eg) / Eu)   ⇒   ln α = E / Eu + const
// The tail is the steepest straight part of ln y vs E (above the gap
// ln α flattens, far below it the data are noise). Given as fit_range
// (eV) or suggested like Tauc's region. Eu = 1/slope, with
// SE(Eu) = SE(slope) / slope² (plus, with the range suggested, how much
// Eu moves with its ends). y is α, absorbance or F(R) — the
// constant factor only shifts ln y.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { estimate, makeResult } from '../model/result.js';
import { energyArrays, linearRegion, regionError } from './tauc.js';

export function urbach(s, p = {}, audit = null) {
  const op = 'optical.urbach';
  const { E, y } = energyArrays(s, op);
  const lnY = Float64Array.from(y, (v) => (v > 0 ? Math.log(v) : NaN));
  const { fit, suggested } = linearRegion(E, lnY, { min_r2: 0.98, ...p }, op, 1, audit, 'tail');
  if (!(fit.a > 0)) throw new ScienceError('SCI_NO_LINEAR_REGION', { op, minR2: p.min_r2 ?? 0.98, minPoints: p.min_points ?? 8 });
  const eu = 1 / fit.a;
  const se = regionError(E, lnY, fit, suggested, Math.sqrt(fit.varA) / (fit.a * fit.a), (f) => 1 / f.a);
  const region = [E[fit.i0], E[fit.i1]];
  const diagnostics = suggested
    ? [{ severity: 'info', code: 'SCI_FIT_RANGE_SUGGESTED', params: { param: 'fit_range', from: region[0], to: region[1] } }]
    : [];
  if (fit.hetero !== undefined) diagnostics.push({ severity: 'info', code: 'SCI_SE_HETEROSCEDASTIC', params: { p: fit.hetero.toExponential(1) } });
  const result = makeResult('fit', {
    urbach_energy: estimate(eu, { stderr: se, unit: 'eV', method: '1 / slope of ln y vs E' }),
    urbach_energy_meV: estimate(eu * 1000, { stderr: se * 1000, unit: 'meV' }),
    r2: fit.r2,
    fit_range: region,
    points: fit.n,
  }, { diagnostics });
  result.plot = {
    x: Array.from(E), y: Array.from(lnY), xUnit: 'eV', yLabel: 'ln y',
    lines: [{ name: 'tail', x: region, y: region.map((e) => fit.a * e + fit.b) }],
    region,
  };
  return result;
}
