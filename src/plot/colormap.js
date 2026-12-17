// ============================================================
// PLOT — COLOUR BY A VALUE: sequential maps for ordered series
// ============================================================
// Spectra taken over time, concentration or temperature are ordered: a
// sequential scale (light ↔ dark along one path) shows the order, where
// cycling hues (black, blue, orange…) only separate them (Wilke,
// Fundamentals of Data Visualization, ch. 4; docs/figure-practice.md).
//
// graph.colorBy: { by: time | conc | temp | none, map: viridis | cividis
// | grey, reverse }. The values are each series' own (series.N.time,
// .conc, .temp); the scale runs from the smallest to the largest of the
// curves drawn. The maps stop short of their lightest end (USABLE), so a
// thin line still shows on white. No rainbow maps (Crameri et al., Nat.
// Commun. 11 (2020) 5444).
// Pure.
// ============================================================

export const COLOR_BY = ['none', 'time', 'conc', 'temp'];
/** Where the scale is shown: one entry of the legend, or a bar with ticks beside the plot. */
export const COLOR_BARS = ['legend', 'side'];
export const COLOR_MAPS = ['viridis', 'cividis', 'grey'];

// Ten stops each, evenly spaced from 0 to 1 (matplotlib's viridis and
// cividis; grey from black).
const STOPS = {
  viridis: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
  cividis: ['#00224e', '#123570', '#3b496c', '#575d6d', '#707173', '#8a8779', '#a69d75', '#c4b56c', '#e4cf5b', '#fee838'],
  grey: ['#000000', '#1c1c1c', '#383838', '#555555', '#717171', '#8d8d8d', '#aaaaaa', '#c6c6c6', '#e2e2e2', '#ffffff'],
};
// How far along each map a curve may go: past this, too pale on white.
const USABLE = { viridis: 0.82, cividis: 0.8, grey: 0.72 };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** The colour at u ∈ [0, 1] of a map (stops interpolated in sRGB). */
export function mapColor(map, u) {
  const stops = STOPS[map] || STOPS.viridis;
  const x = Math.min(1, Math.max(0, Number.isFinite(u) ? u : 0)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const a = rgb(stops[i]), b = rgb(stops[i + 1]), f = x - i;
  return hex(a.map((v, k) => v + (b[k] - v) * f));
}

/** graph.colorBy, complete; null when it is off. */
export function resolveColorBy(cfg) {
  const c = typeof cfg === 'string' ? { by: cfg } : cfg && typeof cfg === 'object' ? cfg : {};
  if (!COLOR_BY.includes(c.by) || c.by === 'none') return null;
  return { by: c.by, map: COLOR_MAPS.includes(c.map) ? c.map : 'viridis', reverse: c.reverse === true, ...(c.bar === 'side' ? { bar: 'side' } : {}) };
}

/**
 * The scale for the curves drawn: their values, smallest to largest.
 * @param {object} cfg graph.colorBy
 * @param {object[]} confs the drawn data series' configs (with .time, .conc, .temp)
 * @returns {{ by, map, reverse, min, max, color(v): string|null } | null}
 *   null when it is off or fewer than two curves have a value.
 */
export function colorScale(cfg, confs) {
  const c = resolveColorBy(cfg);
  if (!c) return null;
  const vals = confs.map((s) => (s?.[c.by] === null || s?.[c.by] === '' ? NaN : Number(s?.[c.by]))).filter(Number.isFinite);
  if (vals.length < 2) return null;
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min;
  const top = USABLE[c.map];
  const color = (v) => {
    const n = v === null || v === '' || v === undefined ? NaN : Number(v);
    if (!Number.isFinite(n)) return null;
    let u = span > 0 ? (n - min) / span : 0;
    if (c.reverse) u = 1 - u;
    return mapColor(c.map, u * top);
  };
  return { ...c, min, max, color };
}

/** n colours from the smallest value to the largest, for the legend's bar. */
export function scaleSwatch(scale, n = 12) {
  return Array.from({ length: n }, (_, k) => scale.color(scale.min + ((scale.max - scale.min) * (k + 0.5)) / n));
}
