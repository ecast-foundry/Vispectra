// ============================================================
// SCIENCE — MODEL — TECHNIQUE: what kind of measurement this is
// ============================================================
// The units say the technique (x unit and y quantity, and for an energy
// axis its range). Each technique carries:
//   - where its x usually lies (a range outside it means the unit is
//     wrong, or another technique), and checks on y where the quantity
//     has limits (absorbance above 3: stray light; below −0.05: the blank
//     does not match; %T and %R outside 0–100);
//   - the usual axis titles and direction (XPS binding energy and IR
//     wavenumber drawn right to left);
//   - the operation families shown first in the palette.
// Nothing here is applied by itself: the panel offers it (ADR-0107).
// Pure: no DOM.
// ============================================================

/**
 * xUnit/yQuantity that make each technique; x: its usual range,
 * wide: the widest one still plausible (beyond it, the unit is doubted).
 * label: i18n keys (sci.tech.axis.*) for the axis titles.
 */
export const TECHNIQUES = {
  uvvis: {
    x: ['nm'], y: ['absorbance', 'transmittance', 'transmittance_pct'],
    range: [190, 1100], wide: [160, 3300],
    label: { x: 'wavelength', y: { absorbance: 'absorbance', transmittance: 'transmittance', transmittance_pct: 'transmittance_pct' } },
    invertX: false, families: ['optical', 'kinetics', 'calibration', 'titration', 'series'],
  },
  drs: {
    x: ['nm', 'eV'], y: ['reflectance', 'reflectance_pct', 'kubelka_munk', 'tauc'],
    range: { nm: [200, 2500], eV: [0.5, 6.5] }, wide: { nm: [160, 3300], eV: [0.3, 7.5] },
    label: { x: { nm: 'wavelength', eV: 'photon_energy' }, y: { reflectance: 'reflectance', reflectance_pct: 'reflectance_pct', kubelka_munk: 'kubelka_munk', tauc: 'tauc' } },
    invertX: false, families: ['optical', 'convert'],
  },
  fluorescence: {
    x: ['nm'], y: ['intensity'],
    range: [200, 1700], wide: [160, 3300],
    label: { x: 'wavelength', y: 'intensity' },
    invertX: false, families: ['fluorescence', 'peaks', 'series'],
  },
  ir: {
    x: ['cm-1'], y: ['absorbance', 'transmittance', 'transmittance_pct'],
    range: [400, 4000], wide: [10, 15000],
    label: { x: 'wavenumber', y: { absorbance: 'absorbance', transmittance: 'transmittance', transmittance_pct: 'transmittance_pct' } },
    invertX: true, families: ['baseline', 'peaks', 'integrate', 'fit'],
  },
  raman: {
    x: ['cm-1'], y: ['intensity'],
    range: [50, 4000], wide: [-4500, 4500],
    label: { x: 'raman_shift', y: 'intensity' },
    invertX: false, families: ['baseline', 'peaks', 'fit'],
  },
  xrd: {
    x: ['deg2theta'], y: null,
    range: [5, 90], wide: [0.5, 170],
    label: { x: 'two_theta', y: 'intensity_counts' },
    invertX: false, families: ['xrd', 'correct', 'peaks', 'fit'],
  },
  xps: {
    // Binding energies: eV, but beyond the optical range (above 15 eV).
    x: ['eV'], y: ['intensity', 'unknown'], minX: 15,
    range: [0, 1400], wide: [-15, 1600],
    label: { x: 'binding_energy', y: 'intensity_cps' },
    invertX: true, families: ['xps', 'baseline', 'fit', 'correct'],
  },
  echem: {
    x: ['V'], y: ['current'],
    range: [-3, 3], wide: [-10, 10],
    label: { x: 'potential', y: 'current' },
    invertX: false, families: ['echem'],
  },
};

const pick = (v, key) => (v && typeof v === 'object' && !Array.isArray(v) ? v[key] : v);

function minMax(values) {
  let lo = Infinity, hi = -Infinity;
  for (const v of values || []) {
    const n = v === null || v === undefined || v === '' ? NaN : Number(v);
    if (Number.isFinite(n)) { if (n < lo) lo = n; if (n > hi) hi = n; }
  }
  return lo <= hi ? [lo, hi] : null;
}

/**
 * The technique of a measurement, or null.
 * @param {string} xUnit  @param {string} yQuantity
 * @param {ArrayLike<number>} [x]  the x values (they tell XPS from optical eV)
 */
export function detectTechnique(xUnit, yQuantity, x = null) {
  const span = x ? minMax(x) : null;
  for (const [id, t] of Object.entries(TECHNIQUES)) {
    if (!t.x.includes(xUnit)) continue;
    if (t.y && !t.y.includes(yQuantity)) continue;
    if (t.minX !== undefined && !(span && span[1] > t.minX)) continue;
    if (id !== 'xps' && xUnit === 'eV' && span && span[1] > 15) continue;
    return id;
  }
  return null;
}

/** Axis titles (i18n keys under sci.tech.axis.) and direction for a technique. */
export function axisDefaults(id, xUnit, yQuantity) {
  const t = TECHNIQUES[id];
  if (!t) return null;
  return { x: pick(t.label.x, xUnit) || null, y: pick(t.label.y, yQuantity) || null, invertX: t.invertX };
}

/**
 * Checks of the values against the technique: [{ code, params }] for
 * sci.tech.check.CODE.
 *   TECH_X_OUTSIDE   x beyond what the technique covers (unit wrong?)
 *   TECH_X_UNUSUAL   x beyond its usual range, still plausible
 *   TECH_ABS_HIGH    absorbance above 3 (stray light, flattened bands)
 *   TECH_ABS_NEGATIVE absorbance below −0.05 (the blank does not match)
 *   TECH_PCT_RANGE   %T or %R below −2 or above 102
 *   TECH_FRACTION_RANGE  T or R (as a fraction) below −0.02 or above 1.02
 * @param {string} id  @param {ArrayLike<number>} x  @param {Array<ArrayLike<number>>} ys
 */
export function checkTechnique(id, xUnit, yQuantity, x, ys = []) {
  const t = TECHNIQUES[id];
  if (!t) return [];
  const out = [];
  const sx = minMax(x);
  if (sx) {
    const wide = pick(t.wide, xUnit), usual = pick(t.range, xUnit);
    const f = (v) => Number(v.toPrecision(4));
    if (wide && (sx[0] < wide[0] || sx[1] > wide[1])) out.push({ code: 'TECH_X_OUTSIDE', params: { technique: id, min: f(sx[0]), max: f(sx[1]), lo: wide[0], hi: wide[1] } });
    else if (usual && (sx[0] < usual[0] - 1e-9 || sx[1] > usual[1] + 1e-9)) out.push({ code: 'TECH_X_UNUSUAL', params: { technique: id, min: f(sx[0]), max: f(sx[1]), lo: usual[0], hi: usual[1] } });
  }
  let n = 0, above = 0, below = 0, lo = Infinity, hi = -Infinity;
  for (const y of ys) {
    for (const v of y || []) {
      const q = v === null || v === undefined || v === '' ? NaN : Number(v);
      if (!Number.isFinite(q)) continue;
      n++;
      if (q < lo) lo = q;
      if (q > hi) hi = q;
      if (yQuantity === 'absorbance') { if (q > 3) above++; if (q < -0.05) below++; }
    }
  }
  if (!n) return out;
  if (yQuantity === 'absorbance') {
    if (above) out.push({ code: 'TECH_ABS_HIGH', params: { n: above, max: Number(hi.toFixed(2)) } });
    if (below > Math.max(3, 0.01 * n)) out.push({ code: 'TECH_ABS_NEGATIVE', params: { n: below, min: Number(lo.toFixed(3)) } });
  }
  if ((yQuantity === 'transmittance_pct' || yQuantity === 'reflectance_pct') && (lo < -2 || hi > 102)) {
    out.push({ code: 'TECH_PCT_RANGE', params: { min: Number(lo.toFixed(1)), max: Number(hi.toFixed(1)) } });
  }
  if ((yQuantity === 'transmittance' || yQuantity === 'reflectance') && (lo < -0.02 || hi > 1.02)) {
    out.push({ code: 'TECH_FRACTION_RANGE', params: { min: Number(lo.toFixed(3)), max: Number(hi.toFixed(3)) } });
  }
  return out;
}

/** Operation families to show first for a technique (the palette keeps the rest). */
export function techniqueFamilies(id) {
  return TECHNIQUES[id]?.families || [];
}
