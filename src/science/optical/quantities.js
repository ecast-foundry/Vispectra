// ============================================================
// SCIENCE — OPTICAL — QUANTITY CONVERSIONS
// ============================================================
//   A = −log₁₀ T          (T as a fraction; %T / 100)
//   R = %R / 100          (relative to the white standard)
//   α = ln(10)·A / d      (d: film thickness in cm → α in cm⁻¹)
//   ε = A / (l·c)         (l in cm, c in mol/L → ε in L mol⁻¹ cm⁻¹)
// ============================================================

import { ScienceError } from '../core/errors.js';

/** Above this absorbance, stray light makes values unreliable. */
export const STRAY_LIGHT_ABSORBANCE = 3;

export function transmittanceToAbsorbance(s) {
  const scale = s.yQuantity === 'transmittance_pct' ? 0.01 : 1;
  let nonPositive = 0, high = 0;
  const y = s.y.map((v) => {
    if (!Number.isFinite(v)) return NaN;
    const T = v * scale;
    if (T <= 0) { nonPositive++; return NaN; }
    const A = -Math.log10(T);
    if (A > STRAY_LIGHT_ABSORBANCE) high++;
    return A;
  });
  const diagnostics = [];
  if (nonPositive) diagnostics.push({ severity: 'warn', code: 'SCI_NONPOSITIVE_TRANSMITTANCE', params: { points: nonPositive } });
  if (high) diagnostics.push({ severity: 'warn', code: 'SCI_STRAY_LIGHT_RANGE', params: { points: high, above: STRAY_LIGHT_ABSORBANCE } });
  return { y, changes: { yQuantity: 'absorbance' }, diagnostics };
}

export function absorbanceToTransmittance(s) {
  return { y: s.y.map((A) => 100 * 10 ** -A), changes: { yQuantity: 'transmittance_pct' } };
}

export function reflectancePctToFraction(s) {
  return { y: s.y.map((v) => v / 100), changes: { yQuantity: 'reflectance' } };
}

export function absorbanceToAlpha(s, { thickness_cm }) {
  if (!(thickness_cm > 0)) throw new ScienceError('SCI_BAD_PARAM', { param: 'thickness_cm', value: thickness_cm, expected: '> 0' });
  return {
    y: s.y.map((A) => (Math.LN10 * A) / thickness_cm),
    changes: { yQuantity: 'alpha' },
    diagnostics: [{ severity: 'info', code: 'SCI_ALPHA_IGNORES_REFLECTION', params: {} }],
  };
}

export function absorbanceToEpsilon(s, { path_cm = 1, concentration_M }) {
  if (!(path_cm > 0)) throw new ScienceError('SCI_BAD_PARAM', { param: 'path_cm', value: path_cm, expected: '> 0' });
  if (!(concentration_M > 0)) throw new ScienceError('SCI_BAD_PARAM', { param: 'concentration_M', value: concentration_M, expected: '> 0' });
  return { y: s.y.map((A) => A / (path_cm * concentration_M)), changes: { yQuantity: 'epsilon' } };
}
