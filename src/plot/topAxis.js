// ============================================================
// PLOT — A SECOND X SCALE ON THE TOP AXIS (graph.topAxis)
// ============================================================
// The same X in another unit: wavelength below and photon energy above,
// or wavenumber. The top ticks are round numbers of the top unit, placed
// where they fall on the bottom scale (not evenly: E = hc/λ is not
// linear in λ). Pure: no DOM.
//   graph: { topAxis: { unit: eV } }           title from the unit
//   graph: { topAxis: { unit: eV, label: 'E (eV)' } }
// ============================================================

export const TOP_UNITS = ['none', 'nm', 'eV', 'cm-1'];

const HC = 1239.841984;    // h·c in eV·nm (CODATA 2018)
const EV_CM = 8065.543937; // cm⁻¹ per eV
const CONV = {
  'nm>eV': (v) => HC / v, 'eV>nm': (v) => HC / v,
  'nm>cm-1': (v) => 1e7 / v, 'cm-1>nm': (v) => 1e7 / v,
  'eV>cm-1': (v) => v * EV_CM, 'cm-1>eV': (v) => v / EV_CM,
};

/** { unit, label } when a top scale is asked for, else null. */
export function resolveTopAxis(cfg) {
  const c = typeof cfg === 'string' ? { unit: cfg } : cfg && typeof cfg === 'object' ? cfg : null;
  if (!c || !TOP_UNITS.includes(c.unit) || c.unit === 'none') return null;
  return { unit: c.unit, label: typeof c.label === 'string' ? c.label.slice(0, 200) : '' };
}

/**
 * How to draw it for data in `fromUnit`: { unit, label, f (bottom → top),
 * g (top → bottom) }, or null when the units cannot be converted (no
 * X unit, the same unit, 2θ…).
 */
export function topAxisPlan(cfg, fromUnit) {
  const r = resolveTopAxis(cfg);
  if (!r || !fromUnit || r.unit === fromUnit) return null;
  const f = CONV[`${fromUnit}>${r.unit}`], g = CONV[`${r.unit}>${fromUnit}`];
  return f && g ? { ...r, f, g } : null;
}

/** Round values between lo and hi, about m of them: { values, decimals }. */
export function niceTicks(lo, hi, m = 5) {
  if (!(hi > lo) || !Number.isFinite(lo) || !Number.isFinite(hi)) return { values: [], decimals: 0 };
  const raw = (hi - lo) / Math.max(1, m);
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw * 0.999) || 10 * p;
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (String(step / p).includes('.') ? 1 : 0));
  const values = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) values.push(Number(v.toFixed(decimals + 2)));
  return { values, decimals };
}

/**
 * The top ticks for a bottom range [minX, maxX]: [{ x, value }] (x on the
 * bottom scale), and their decimals. Only positive X converts.
 * length: the plot's width in px (about one tick per 90 px).
 */
export function topTicks(plan, minX, maxX, { length = 400 } = {}) {
  const lo = Math.max(Math.min(minX, maxX), 1e-12), hi = Math.max(minX, maxX);
  if (!plan || !(hi > lo)) return { ticks: [], decimals: 0 };
  const a = plan.f(lo), b = plan.f(hi);
  const { values, decimals } = niceTicks(Math.min(a, b), Math.max(a, b), Math.max(3, Math.round(length / 90)));
  const ticks = values.map((value) => ({ value, x: plan.g(value) }))
    .filter((t) => Number.isFinite(t.x) && t.x >= lo - 1e-9 * hi && t.x <= hi * (1 + 1e-9));
  return { ticks, decimals };
}
