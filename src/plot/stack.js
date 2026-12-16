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
//   segments  [{ label, height }]: the Y title (empty: the curve's name
//             when the segment has one, else the Y title) and the share
//             of the height (1: equal)
// Pure: which curves go where, and where each segment goes.
// ============================================================

export const STACK_DEFAULTS = Object.freeze({ enabled: false, gap: 0, assign: {}, segments: [] });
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
    }))
    : [];
  return {
    enabled: c.enabled === true,
    gap: Number.isFinite(c.gap) ? Math.min(200, Math.max(0, c.gap)) : 0,
    assign, segments,
  };
}

/**
 * The segments of a figure, top to bottom: [{ number, series, label, height }].
 * series: the column indices drawn in it (from yIndices, in their order).
 */
export function segmentsFor(cfg, yIndices) {
  const s = resolveStack(cfg);
  const byNumber = new Map();
  let next = 1;
  const taken = new Set(Object.values(s.assign));
  for (const idx of yIndices) {
    let n = s.assign[idx];
    if (!n) {
      // Not assigned: the next free segment.
      while (taken.has(next)) next++;
      n = next;
      taken.add(n);
    }
    if (!byNumber.has(n)) byNumber.set(n, []);
    byNumber.get(n).push(idx);
  }
  return [...byNumber.keys()].sort((a, b) => a - b).slice(0, MAX_SEGMENTS).map((n) => ({
    number: n,
    series: byNumber.get(n),
    label: s.segments[n - 1]?.label || '',
    height: s.segments[n - 1]?.height || 1,
  }));
}

/**
 * Where each segment goes in a figure `height` tall: the first keeps the
 * figure's top margin (the title), the last its bottom margin (the X
 * numbers and title); between two segments, `gap`.
 * @returns {{ y, h, top, bottom }[]}  y, h: the segment's box; top, bottom:
 *   its own margins (the plot area is between them)
 */
export function stackLayout(segments, { height, top, bottom, gap = 0 }) {
  const n = segments.length;
  if (!n) return [];
  const free = Math.max(n * 20, height - top - bottom - (n - 1) * gap);
  const total = segments.reduce((a, s) => a + (s.height || 1), 0);
  const out = [];
  let y = 0;
  segments.forEach((s, i) => {
    const plot = (free * (s.height || 1)) / total;
    const t = i === 0 ? top : gap / 2;
    const b = i === n - 1 ? bottom : gap / 2;
    out.push({ y, h: t + plot + b, top: t, bottom: b });
    y += t + plot + b;
  });
  return out;
}
