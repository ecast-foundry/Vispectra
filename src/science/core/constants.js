// ============================================================
// SCIENCE — CORE — PHYSICAL CONSTANTS AND AXIS VALUES
// ============================================================
// Point conversions between spectroscopic axes, shared by every
// layer (optical/, features/, fit/). Whole-spectrum conversion,
// with the Jacobian for densities, lives in optical/axes.js.
// ============================================================

/** hc/e in eV·nm (CODATA 2018, exact). */
export const HC_EV_NM = 1239.841984;
/** ν̃ (cm⁻¹) · λ (nm). */
export const NM_CM1 = 1e7;

const toNm = { nm: (v) => v, eV: (v) => HC_EV_NM / v, 'cm-1': (v) => NM_CM1 / v };
const fromNm = { nm: (l) => l, eV: (l) => HC_EV_NM / l, 'cm-1': (l) => NM_CM1 / l };

/** Units that can be converted point by point. */
export const SPECTRAL_UNITS = Object.keys(toNm);

/** Converts one axis value; NaN for unsupported units or v ≤ 0. */
export function axisValue(v, from, to) {
  if (from === to) return v;
  if (!toNm[from] || !toNm[to] || !(v > 0)) return NaN;
  return fromNm[to](toNm[from](v));
}
