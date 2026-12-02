// ============================================================
// SCIENCE — MODEL — UNIT SUGGESTION (ADR-0103, ADR-0107)
// ============================================================
// Looks at the range of an x column and *suggests* a unit. The
// suggestion is shown to the user, who accepts it or not; nothing
// is applied automatically.
//
// Only unambiguous ranges produce a suggestion:
//   nm     190 ≤ min and max ≤ 1100   (UV-Vis)
//          or 190 ≤ min and max ≤ 3300 with min < 400 (UV-Vis-NIR)
//   eV     0.3 ≤ min and max ≤ 7
//   cm-1   max > 3300 and max ≤ 50000 and min ≥ 200 (IR / Raman)
// Ranges such as 400–3000 could be nm (Vis-NIR) or cm⁻¹ (IR): no
// suggestion.
// ============================================================

import { minMax } from '../core/stats.js';

/**
 * @param {ArrayLike<number|null>} x
 * @returns {{ xUnit: string, min: number, max: number, rule: string } | null}
 */
export function suggestXUnit(x) {
  const vals = Array.from(x, (v) => (v === null || v === undefined ? NaN : Number(v)));
  const [min, max] = minMax(vals);
  if (!Number.isFinite(min) || !(max > min)) return null;
  if (min >= 190 && max <= 1100) return { xUnit: 'nm', min, max, rule: 'uv-vis' };
  if (min >= 190 && min < 400 && max <= 3300) return { xUnit: 'nm', min, max, rule: 'uv-vis-nir' };
  if (min >= 0.3 && max <= 7) return { xUnit: 'eV', min, max, rule: 'energy' };
  if (min >= 200 && max > 3300 && max <= 50000) return { xUnit: 'cm-1', min, max, rule: 'wavenumber' };
  return null;
}
