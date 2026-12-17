// ============================================================
// PLOT — STACKED SEGMENTS: several Y over one X
// ============================================================
// A figure in segments one over another that share the X axis: each
// segment has its own Y axis, numbers and title, and its own curves;
// only the bottom one carries the X numbers and title. On a poster, or
// for several samples (XRD, Raman, FTIR), or a spectrum and its
// derivative.
//
// Settings: state.graphConfig.stack (services/configSpec.js):
//   enabled   draw in segments
//   gap       space between segments (px; 0: their frames touch)
//   assign    { column index: segment number (1, 2…) }; a curve not
//             listed takes its own segment, in order
//   segments  [{ label, height, scale, min, max, format, factor }]: the Y
//             title, with its unit (empty: the curve's name when the
//             segment has one, else the Y title), the share of the height
//             (1: equal), its own Y scale ('linear' | 'log10'; '': the Y
//             axis's), its Y range (null: from its curves), its numbers'
//             format and factor ('': the Y axis's)
//   titles    where the Y titles go: 'auto' (beside their axes; all
//             inside their plots, at the top, when one segment is too
//             short for its title: one rule for the figure), 'side' or
//             'inside'
//   legends   'auto': a legend only in segments with two or more curves
//             (one curve is named by its segment's title); 'all'; 'one':
//             one legend for the whole figure, in the top segment
//   alternate the Y axes left and right in turn (1st left, 2nd right…):
//             more room for each title, numbers of neighbours apart
// Pure: which curves go where, and where each segment goes.
// ============================================================

export const STACK_DEFAULTS = Object.freeze({ enabled: false, gap: 0, assign: {}, segments: [], titles: 'auto', legends: 'auto', alternate: false });
export const STACK_TITLES = ['auto', 'side', 'inside'];
export const STACK_LEGENDS = ['auto', 'all', 'one'];
const SEG_FORMATS = ['auto', 'fixed', 'scientific', 'none'];
const SEG_FACTORS = ['auto', 'off'];
const finiteOrNull = (v) => (Number.isFinite(v) ? v : null);
export const MAX_SEGMENTS = 12;

/** The stack settings with defaults and limits applied. */
export function resolveStack(cfg = {}) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  const assign = {};
  if (c.assign && typeof c.assign === 'object') {
    for (const [k, v] of Object.entries(c.assign)) {
      const n = Number(v);
      if (Number.isInteger(Number(k)) && Number.isInteger(n) && n >= 1 && n <= MAX_SEGMENTS) assign[k] = n;
    }
  }
  const segments = Array.isArray(c.segments)
    ? c.segments.slice(0, MAX_SEGMENTS).map((s) => ({
      label: typeof s?.label === 'string' ? s.label.slice(0, 200) : '',
      height: Number.isFinite(s?.height) && s.height > 0 ? Math.min(10, s.height) : 1,
      // Its own Y scale ('': the Y axis's).
      scale: ['linear', 'log10'].includes(s?.scale) ? s.scale : '',
      // Its Y range (null: from its curves); a range the wrong way round is turned.
      ...(() => {
        let min = finiteOrNull(s?.min), max = finiteOrNull(s?.max);
        if (min !== null && max !== null && min > max) [min, max] = [max, min];
        if (min !== null && min === max) max = null;
        return { min, max };
      })(),
      format: SEG_FORMATS.includes(s?.format) ? s.format : '',
      factor: SEG_FACTORS.includes(s?.factor) ? s.factor : '',
    }))
    : [];
  return {
    enabled: c.enabled === true,
    gap: Number.isFinite(c.gap) ? Math.min(200, Math.max(0, c.gap)) : 0,
    assign, segments,
    titles: STACK_TITLES.includes(c.titles) ? c.titles : 'auto',
    legends: STACK_LEGENDS.includes(c.legends) ? c.legends : 'auto',
    alternate: c.alternate === true,
  };
}

/**
 * The segments of a figure, top to bottom: [{ number, series, label, height }].
 * series: the column indices drawn in it (from yIndices, in their order).
 * parentOf(idx): the curve a drawn curve comes from (a baseline, a fit, a
 * trendline: services/science); it goes in its parent's segment.
 */
export function segmentsFor(cfg, yIndices, parentOf = () => null) {
  const s = resolveStack(cfg);
  const byNumber = new Map();
  let next = 1;
  const taken = new Set(Object.values(s.assign));
  const own = yIndices.filter((idx) => !yIndices.includes(parentOf(idx)));
  const segOf = new Map();
  for (const idx of own) {
    let n = s.assign[idx];
    if (!n) {
      // Not assigned: the next free segment.
      while (taken.has(next)) next++;
      n = next;
      taken.add(n);
    }
    segOf.set(idx, n);
  }
  for (const idx of yIndices) {
    const n = segOf.get(idx) ?? segOf.get(parentOf(idx));
    if (!byNumber.has(n)) byNumber.set(n, []);
    byNumber.get(n).push(idx);
  }
  return [...byNumber.keys()].sort((a, b) => a - b).slice(0, MAX_SEGMENTS).map((n) => ({
    number: n,
    series: byNumber.get(n),
    label: s.segments[n - 1]?.label || '',
    height: s.segments[n - 1]?.height || 1,
    scale: s.segments[n - 1]?.scale || '',
    min: s.segments[n - 1]?.min ?? null,
    max: s.segments[n - 1]?.max ?? null,
    format: s.segments[n - 1]?.format || '',
    factor: s.segments[n - 1]?.factor || '',
  }));
}

/**
 * The height a stacked figure asks for at a given width: stacked figures
 * are drawn tall (a journal column, a poster), each segment's plot about
 * `ratio` of the plot's width (0.4: 5:2), times its share.
 * @returns {number} px, at least the width's 3/4, at most 3 widths and 3000
 */
export function stackHeight(segments, { width, margin, gap = 0, ratio = 0.4 }) {
  const n = segments.length;
  if (!n) return 0;
  const plotW = Math.max(50, width - margin.left - margin.right);
  const plots = segments.reduce((a, s) => a + plotW * ratio * (s.height || 1), 0);
  const total = margin.top + margin.bottom + (n - 1) * gap + plots;
  return Math.round(Math.min(3000, width * 3, Math.max(width * 0.75, total)));
}

/**
 * Where each segment goes in a figure `height` tall: the first keeps the
 * figure's top margin (the title), the last its bottom margin (the X
 * numbers and title); between two segments, `gap`.
 * @returns {{ y, h, top, bottom }[]}  y, h: the segment's box; top, bottom:
 *   its own margins (the plot area is between them)
 */
export function stackLayout(segments, { height, top, bottom, gap = 0, firstExtra = 0 }) {
  const n = segments.length;
  if (!n) return [];
  // firstExtra: room the top segment takes above its plot (a scale on the
  // top axis), so that every plot keeps its share of the height.
  const free = Math.max(n * 20, height - top - bottom - (n - 1) * gap - firstExtra);
  const total = segments.reduce((a, s) => a + (s.height || 1), 0);
  const out = [];
  let y = 0;
  segments.forEach((s, i) => {
    const plot = (free * (s.height || 1)) / total;
    const t = i === 0 ? top : gap / 2;
    const b = i === n - 1 ? bottom : gap / 2;
    const h = t + plot + b + (i === 0 ? firstExtra : 0);
    out.push({ y, h, top: t, bottom: b });
    y += h;
  });
  return out;
}

/**
 * The unit written in a column's name: "Current (mA)" → "mA",
 * "I [counts]" → "counts", "E / V" and "|Z|/Ohm" → "V", "Ohm" (a short
 * unit after the slash); '' when there is none.
 */
export function unitOf(name) {
  const s = String(name ?? '').trim();
  const m = s.match(/\s[([]\s*([^()[\]]+?)\s*[)\]]$/) || s.match(/\s\/\s*([^/]+)$/) || s.match(/^[^/]+\/([^/\s]{1,10})$/);
  return m ? m[1].trim() : '';
}

/**
 * Whether curves on one X look like several quantities, better each in
 * its own segment: their names carry different units, or their scales
 * are so far apart (`ratio`, 20 by default) that in one frame the small
 * ones would lie flat. null when one frame suits them.
 * @param {Array<Array<number|null>>} cols  the Y columns
 * @param {string[]} names                  their names
 * @returns {null | { reason: 'units', units } | { reason: 'scales', ratio }}
 */
export function suggestStack(cols, names = [], { ratio = 20 } = {}) {
  if (cols.length < 2 || cols.length > MAX_SEGMENTS) return null;
  const units = [...new Set(names.map(unitOf).filter(Boolean).map((u) => u.toLowerCase()))];
  if (units.length >= 2) return { reason: 'units', units };
  const spans = cols.map((c) => {
    const v = [];
    const step = Math.max(1, Math.floor(c.length / 4000));
    for (let i = 0; i < c.length; i += step) if (Number.isFinite(c[i])) v.push(c[i]);
    if (v.length < 3) return NaN;
    v.sort((a, b) => a - b);
    // The middle 96 %: a spike does not make a scale.
    return v[Math.floor(v.length * 0.98)] - v[Math.floor(v.length * 0.02)];
  }).filter((s) => s > 0);
  if (spans.length < 2) return null;
  const r = Math.max(...spans) / Math.min(...spans);
  return r >= ratio ? { reason: 'scales', ratio: Math.round(r) } : null;
}
