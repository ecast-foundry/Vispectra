// ============================================================
// PLOT — MARKERS: the shapes drawn along a curve (○ □ △ ◇ …)
// ============================================================
// A curve keeps its line; markers are placed every few points so a
// printed figure in black and white still tells the series apart.
//
//   seriesConfig[i].marker   'auto' (default) | 'none' | a shape
//   graphConfig.markers      'none' (default) | 'auto': with 'auto',
//                            each series gets its own shape, in order
//   graphConfig.markerFill   'filled' (default) | 'open'
//   graphConfig.markerCount  markers per curve in view (default 10)
//
// Pure functions: the renderer draws the SVG path they return, and a
// canvas draws the same path with Path2D.
// ============================================================

export const MARKER_SHAPES = ['circle', 'square', 'triangle', 'diamond', 'triangle_down', 'cross', 'plus', 'star'];
export const MARKER_GLYPHS = { circle: '●', square: '■', triangle: '▲', diamond: '◆', triangle_down: '▼', cross: '✕', plus: '+', star: '★' };

/** Shapes drawn as strokes only (no inside to fill). */
export const LINE_SHAPES = new Set(['cross', 'plus']);

const f = (v) => v.toFixed(2);

/**
 * SVG path of a marker centred on (cx, cy), r the radius of the circle
 * it replaces. Other shapes are scaled to look as large as the circle.
 */
export function markerPath(shape, cx, cy, r) {
  switch (shape) {
    case 'square': {
      const a = r * 0.89;
      return `M${f(cx - a)} ${f(cy - a)}H${f(cx + a)}V${f(cy + a)}H${f(cx - a)}Z`;
    }
    case 'diamond': {
      const a = r * 1.25;
      return `M${f(cx)} ${f(cy - a)}L${f(cx + a)} ${f(cy)}L${f(cx)} ${f(cy + a)}L${f(cx - a)} ${f(cy)}Z`;
    }
    case 'triangle':
    case 'triangle_down': {
      const s = shape === 'triangle' ? 1 : -1;
      const a = r * 1.3;
      return `M${f(cx)} ${f(cy - s * a)}L${f(cx + a * 0.866)} ${f(cy + s * a * 0.5)}L${f(cx - a * 0.866)} ${f(cy + s * a * 0.5)}Z`;
    }
    case 'cross': {
      const a = r * 0.95;
      return `M${f(cx - a)} ${f(cy - a)}L${f(cx + a)} ${f(cy + a)}M${f(cx - a)} ${f(cy + a)}L${f(cx + a)} ${f(cy - a)}`;
    }
    case 'plus': {
      const a = r * 1.2;
      return `M${f(cx - a)} ${f(cy)}H${f(cx + a)}M${f(cx)} ${f(cy - a)}V${f(cy + a)}`;
    }
    case 'star': {
      const R = r * 1.35, q = R * 0.45;
      let d = '';
      for (let k = 0; k < 10; k++) {
        const ang = -Math.PI / 2 + (k * Math.PI) / 5;
        const rad = k % 2 ? q : R;
        d += `${k ? 'L' : 'M'}${f(cx + rad * Math.cos(ang))} ${f(cy + rad * Math.sin(ang))}`;
      }
      return `${d}Z`;
    }
    default: // circle
      return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
  }
}

/**
 * The shape of data series number `k` (its order among the plotted
 * series): its own choice, else one per series when markers are 'auto',
 * else none. Returns a shape or null.
 */
export function markerFor(conf, k, graph = {}) {
  const own = conf?.marker;
  if (own && own !== 'auto') return own === 'none' || !MARKER_SHAPES.includes(own) ? null : own;
  if (graph.markers !== 'auto') return null;
  // A series of a sample keeps the sample's shape (services/samples.js).
  if (conf?.sampleMarker && MARKER_SHAPES.includes(conf.sampleMarker)) return conf.sampleMarker;
  return MARKER_SHAPES[((k % MARKER_SHAPES.length) + MARKER_SHAPES.length) % MARKER_SHAPES.length];
}

/**
 * Indices of the points that carry a marker: about `count` of them,
 * evenly spaced along the curve, shifted for each series (`k` of
 * `n`) so markers of overlapping curves do not sit on each other.
 * Points with no value are skipped (the next valid point is used).
 * @param {Array<number|null>} ys  the curve, in drawing order
 */
export function markerIndices(ys, k = 0, n = 1, count = 10) {
  const valid = [];
  for (let i = 0; i < ys.length; i++) if (ys[i] !== null && ys[i] !== undefined && Number.isFinite(ys[i])) valid.push(i);
  if (!valid.length || count <= 0) return [];
  if (valid.length <= count) return valid;
  const step = valid.length / count;
  const offset = (step * ((k % Math.max(1, n)) + 0.5)) / Math.max(1, n);
  const out = [];
  for (let m = 0; m < count; m++) {
    const at = Math.min(valid.length - 1, Math.floor(offset + m * step));
    if (out[out.length - 1] !== valid[at]) out.push(valid[at]);
  }
  return out;
}
