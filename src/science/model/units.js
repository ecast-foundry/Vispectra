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
  // A potential swept and swept back (a voltammogram), before the energy
  // rule would call 0.2–0.9 "eV".
  if (min >= -5 && max <= 5 && sweepsBack(vals, max - min)) return { xUnit: 'V', min, max, rule: 'voltammogram' };
  if (min >= 190 && max <= 1100) return { xUnit: 'nm', min, max, rule: 'uv-vis' };
  if (min >= 190 && min < 400 && max <= 3300) return { xUnit: 'nm', min, max, rule: 'uv-vis-nir' };
  if (min >= 0.3 && max <= 7) return { xUnit: 'eV', min, max, rule: 'energy' };
  if (min >= 200 && max > 3300 && max <= 50000) return { xUnit: 'cm-1', min, max, rule: 'wavenumber' };
  return null;
}

/** x runs one way over at least half its range, then back over half of it. */
function sweepsBack(vals, span) {
  const v = vals.filter(Number.isFinite);
  let lo = v[0], hi = v[0], dir = 0, runs = 0;
  for (const x of v) {
    if (dir >= 0 && x < hi - 0.5 * span) { runs++; dir = -1; lo = x; }
    else if (dir <= 0 && x > lo + 0.5 * span) { runs++; dir = 1; hi = x; }
    hi = Math.max(hi, x); lo = Math.min(lo, x);
    if (runs >= 2) return true;
  }
  return false;
}

// ── Y quantity (same rule: a suggestion, shown, never applied) ──
// Only where the x unit makes the range unambiguous:
//   absorbance   x in nm or cm-1, -0.5 ≤ min, max ≤ 6, max > 0.05
// A 0–100 range could be %T or %R (or counts): no suggestion.

/**
 * @param {Array<ArrayLike<number|null>>|ArrayLike<number|null>} ys  the plotted series
 * @param {string} xUnit  the x unit set or suggested
 * @returns {{ yQuantity: string, min: number, max: number, rule: string } | null}
 */
export function suggestYQuantity(ys, xUnit) {
  const lists = ys && typeof ys[0] === 'object' && ys[0] !== null ? ys : [ys || []];
  let min = Infinity, max = -Infinity;
  for (const list of lists) {
    const vals = Array.from(list || [], (v) => (v === null || v === undefined || v === '' ? NaN : Number(v)));
    const [a, b] = minMax(vals);
    if (Number.isFinite(a)) min = Math.min(min, a);
    if (Number.isFinite(b)) max = Math.max(max, b);
  }
  if (!Number.isFinite(min) || !(max > min)) return null;
  if ((xUnit === 'nm' || xUnit === 'cm-1') && min >= -0.5 && max <= 6 && max > 0.05) {
    return { yQuantity: 'absorbance', min, max, rule: xUnit === 'nm' ? 'uv-vis-absorbance' : 'ir-absorbance' };
  }
  return null;
}

/** True when a column name reads as a quantity ("Absorbance", "%T", "Intensity (a.u.)"), not a sample. */
export function looksLikeQuantityName(name) {
  return typeof name === 'string'
    && /absorb|transmit|reflect|intens|counts?\b|signal|emiss|fluor|kubelka|current|\babs\b|%\s*[TR]\b|a\.\s*u\./i.test(name);
}
