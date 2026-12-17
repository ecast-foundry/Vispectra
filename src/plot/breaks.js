// ============================================================
// PLOT — A BROKEN X AXIS (axis.x.breaks: [[from, to], …])
// ============================================================
// Ranges of X left out of the plot: the pieces that stay share the width
// in proportion to their span, with a small gap between them where a
// break mark (//) is drawn. A curve does not cross a gap. Linear X only.
// Pure: no DOM.
// ============================================================

/** The breaks as sorted, merged [from, to] pairs (from < to), inside (min, max) when given. */
export function resolveBreaks(breaks, min = -Infinity, max = Infinity) {
  if (!Array.isArray(breaks)) return [];
  const lo = Math.min(min, max), hi = Math.max(min, max);
  const out = breaks
    .filter((b) => Array.isArray(b) && b.length === 2 && b.every(Number.isFinite))
    .map(([a, b]) => [Math.max(Math.min(a, b), lo), Math.min(Math.max(a, b), hi)])
    .filter(([a, b]) => b > a)
    .sort((p, q) => p[0] - q[0]);
  const merged = [];
  for (const b of out) {
    const last = merged[merged.length - 1];
    if (last && b[0] <= last[1]) last[1] = Math.max(last[1], b[1]);
    else merged.push([...b]);
  }
  // A break that leaves nothing on one side is no break.
  return merged.filter(([a, b]) => a > lo && b < hi);
}

/** Is x inside a break (its ends excluded)? */
export const inBreak = (x, breaks) => breaks.some(([a, b]) => x > a && x < b);

/**
 * The map of a broken axis: X → px over [left, left + width], pieces in
 * proportion to their span, `gap` px between them; `invert`: high X on
 * the left. → { map(x), unmap(px), gaps: [px of each gap's centre] }.
 */
export function brokenScale(min, max, breaks, { left, width, gap, invert = false }) {
  const edges = [min, ...breaks.flat(), max];
  const pieces = [];
  for (let i = 0; i < edges.length; i += 2) pieces.push([edges[i], edges[i + 1]]);
  const span = pieces.reduce((s, [a, b]) => s + (b - a), 0) || 1;
  const usable = Math.max(1, width - gap * (pieces.length - 1));
  let at = 0;
  const placed = pieces.map(([a, b]) => {
    const w = ((b - a) / span) * usable;
    const p = { a, b, from: at, w };
    at += w + gap;
    return p;
  });
  const toPx = (u) => (invert ? left + width - u : left + u);
  const map = (x) => {
    let p = placed.find((q) => x >= q.a && x <= q.b);
    if (!p) {
      // Inside a break: the middle of its gap. Outside the range: the nearest piece, extended.
      const k = placed.findIndex((q) => x < q.a);
      if (k > 0) return toPx(placed[k - 1].from + placed[k - 1].w + gap / 2);
      p = k === 0 ? placed[0] : placed[placed.length - 1];
    }
    return toPx(p.from + ((x - p.a) / (p.b - p.a || 1)) * p.w);
  };
  const unmap = (px) => {
    const u = invert ? left + width - px : px - left;
    let p = placed.find((q) => u >= q.from && u <= q.from + q.w);
    if (!p) p = placed.reduce((best, q) => (Math.abs(u - (q.from + q.w / 2)) < Math.abs(u - (best.from + best.w / 2)) ? q : best));
    return p.a + ((u - p.from) / (p.w || 1)) * (p.b - p.a);
  };
  const gaps = placed.slice(0, -1).map((p) => toPx(p.from + p.w + gap / 2));
  return { map, unmap, gaps };
}

/**
 * The points with a gap at each break: samples inside a break dropped, and
 * a point with no values put where the line would cross one, so it stops
 * there. Works in any order of the points (a voltammogram goes and comes back).
 */
export function gapAtBreaks(points, breaks) {
  if (!breaks.length) return points;
  const out = [];
  let prev = null;
  const hole = (x, p) => { if (out.length && !out[out.length - 1].gap) out.push({ x, ys: p.ys.map(() => null), gap: true }); };
  for (const p of points) {
    const b = breaks.find(([a, c]) => p.x > a && p.x < c);
    if (b) { hole((b[0] + b[1]) / 2, p); prev = null; continue; }
    if (prev) {
      const lo = Math.min(prev.x, p.x), hi = Math.max(prev.x, p.x);
      const crossed = breaks.find(([a, c]) => lo <= a && hi >= c);
      if (crossed) hole((crossed[0] + crossed[1]) / 2, p);
    }
    out.push(p);
    prev = p;
  }
  return out;
}
