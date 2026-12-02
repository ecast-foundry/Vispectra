// ============================================================
// SCIENCE — OPTICAL — AXIS CONVERSION (ADR-0109)
// ============================================================
//   E (eV) = hc / λ = 1239.841984 / λ(nm)
//   ν̃ (cm⁻¹) = 10⁷ / λ(nm)
//
// Absorbance, transmittance and reflectance are ratios measured at
// each point: only the axis changes. Spectral densities (emission,
// photon flux per unit interval) also need the Jacobian so areas
// are preserved; pass density: true for those.
//   y_target = y_λ · |dλ/d target|,  |dλ/dE| = λ²/hc,  |dλ/dν̃| = λ²/10⁷
//
// Ref.: Mooney & Kambhampati, J. Phys. Chem. Lett. 4 (2013) 3316.
// ============================================================

import { ScienceError } from '../core/errors.js';

/** hc/e in eV·nm (CODATA 2018, exact). */
export const HC_EV_NM = 1239.841984;
const NM_CM1 = 1e7;

const toNm = { nm: (v) => v, eV: (v) => HC_EV_NM / v, 'cm-1': (v) => NM_CM1 / v };
const fromNm = { nm: (l) => l, eV: (l) => HC_EV_NM / l, 'cm-1': (l) => NM_CM1 / l };
/** |dλ/du| expressed through λ (nm), for u ∈ {nm, eV, cm-1}. */
const dLambda = { nm: () => 1, eV: (l) => (l * l) / HC_EV_NM, 'cm-1': (l) => (l * l) / NM_CM1 };

export function convertAxisValue(v, from, to) {
  return fromNm[to](toNm[from](v));
}

export function convertAxis(s, { to, density = false }) {
  const from = s.xUnit;
  if (!toNm[from]) throw new ScienceError('SCI_UNIT_REQUIRED', { op: 'convert.axis', xUnit: from, expected: Object.keys(toNm) });
  if (!toNm[to]) throw new ScienceError('SCI_BAD_PARAM', { param: 'to', value: to, expected: Object.keys(toNm) });
  const n = s.x.length;
  const x = new Float64Array(n), y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!(s.x[i] > 0)) throw new ScienceError('SCI_OUT_OF_RANGE', { op: 'convert.axis', value: s.x[i], expected: '> 0' });
    const lambda = toNm[from](s.x[i]);
    x[i] = fromNm[to](lambda);
    y[i] = density ? (s.y[i] / dLambda[from](lambda)) * dLambda[to](lambda) : s.y[i];
  }
  const diagnostics = [];
  if (!density && s.yQuantity === 'intensity') {
    diagnostics.push({ severity: 'warn', code: 'SCI_DENSITY_JACOBIAN_NOT_APPLIED', params: { yQuantity: s.yQuantity } });
  }
  return { x, y, changes: { xUnit: to }, report: { from, to, jacobian: density }, diagnostics };
}
