// ============================================================
// PLOT — AUTOMATIC LAYOUT (phase S4, figure.auto_layout)
// ============================================================
// Places the legend and the labels of marked points (peaks,
// shoulders, onsets) where they cover the least data and don't
// collide with each other. Pure: works in plot pixels, knows nothing
// of SVG.
//
//   InkGrid      what the figure already draws, as a grid of cells
//                (curves traced segment by segment, markers as discs),
//                with a summed-area table so any box is counted in O(1)
//   placeLegend  the candidate position (corners first, then edge
//                centres) whose box covers the fewest inked cells
//   placeLabels  greedy: most important label first, each at the
//                cheapest spot around its anchor — near ones before
//                far ones (drawn with a leader line); a label that
//                can only overlap another label or the legend is left
//                out rather than drawn over them
// ============================================================

export class InkGrid {
  /** width/height in px; cell: grid resolution in px. */
  constructor(width, height, cell = 3) {
    this.cell = cell;
    this.cols = Math.max(1, Math.ceil(width / cell));
    this.rows = Math.max(1, Math.ceil(height / cell));
    this.bits = new Uint8Array(this.cols * this.rows);
    this.sum = null;
  }

  mark(x, y) {
    const c = Math.floor(x / this.cell), r = Math.floor(y / this.cell);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return;
    this.bits[r * this.cols + c] = 1;
    this.sum = null;
  }

  /** A straight segment, sampled every half cell. */
  segment(x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(len / (this.cell / 2)));
    for (let i = 0; i <= n; i++) this.mark(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
  }

  /** A filled disc (markers). */
  disc(x, y, r) {
    for (let dy = -r; dy <= r; dy += this.cell / 2) {
      const half = Math.sqrt(Math.max(0, r * r - dy * dy));
      this.segment(x - half, y + dy, x + half, y + dy);
    }
  }

  /** Builds the summed-area table (called lazily by count). */
  freeze() {
    const { cols, rows, bits } = this;
    const s = new Uint32Array((cols + 1) * (rows + 1));
    for (let r = 0; r < rows; r++) {
      let acc = 0;
      for (let c = 0; c < cols; c++) {
        acc += bits[r * cols + c];
        s[(r + 1) * (cols + 1) + c + 1] = s[r * (cols + 1) + c + 1] + acc;
      }
    }
    this.sum = s;
    return this;
  }

  /** Inked cells in a box, and the box size in cells. */
  count(x, y, w, h) {
    if (!this.sum) this.freeze();
    const W = this.cols + 1;
    const c0 = Math.max(0, Math.floor(x / this.cell)), r0 = Math.max(0, Math.floor(y / this.cell));
    const c1 = Math.min(this.cols, Math.ceil((x + w) / this.cell)), r1 = Math.min(this.rows, Math.ceil((y + h) / this.cell));
    if (c1 <= c0 || r1 <= r0) return { ink: 0, cells: 0 };
    const s = this.sum;
    const ink = s[r1 * W + c1] - s[r0 * W + c1] - s[r1 * W + c0] + s[r0 * W + c0];
    return { ink, cells: (c1 - c0) * (r1 - r0) };
  }

  /** Fraction of a box that is inked (0…1). */
  fraction(x, y, w, h) {
    const { ink, cells } = this.count(x, y, w, h);
    return cells ? ink / cells : 0;
  }
}

/**
 * The entries a legend of at most `cap` rows shows, for `n` series: all of
 * them when they fit; else the first ones, a row standing for the ones
 * left out ({ more: count }) and the last two, so an ordered series (times,
 * concentrations, temperatures) still shows where it starts and ends.
 * @returns {Array<number|{more:number}>} entry indices in order
 */
export function legendSlots(n, cap) {
  const all = Array.from({ length: n }, (_, k) => k);
  if (n <= cap) return all;
  const tail = Math.min(2, Math.max(0, cap - 2));
  const head = Math.max(1, cap - tail - 1);
  return [...all.slice(0, head), { more: n - head - tail }, ...all.slice(n - tail)];
}

/** Rows of a legend inside the plot: up to 10 in one column, then two columns (up to 20), then the short form. */
export const LEGEND_ROWS = 10;
export const LEGEND_SHORT_ROWS = 8;

/**
 * How a legend inside the plot is laid out: `rowsFit` rows fit the plot,
 * `twoColumns` says whether two columns fit its width.
 * @returns {{ columns: number, rows: number, slots: Array<number|{more:number}> }}
 */
export function legendGrid(n, { rowsFit = LEGEND_ROWS, twoColumns = true } = {}) {
  const rows = Math.max(3, Math.min(LEGEND_ROWS, rowsFit));
  if (n <= rows) return { columns: 1, rows: n, slots: legendSlots(n, n) };
  if (twoColumns && n <= 2 * rows) return { columns: 2, rows: Math.ceil(n / 2), slots: legendSlots(n, n) };
  const short = Math.min(rows, LEGEND_SHORT_ROWS);
  return { columns: 1, rows: short, slots: legendSlots(n, short) };
}

/** Legend positions, in order of preference. */
export const LEGEND_CANDIDATES = [
  'top-right', 'top-left', 'bottom-right', 'bottom-left',
  'top-center', 'bottom-center', 'middle-right', 'middle-left',
];

/** Top-left corner of a w×h box at a named position inside the plot area. */
export function legendBox(position, plot, w, h, pad) {
  const { left, top, width, height } = plot;
  const xs = { left: left + pad, center: left + (width - w) / 2, right: left + width - w - pad };
  const ys = { top: top + pad, middle: top + (height - h) / 2, bottom: top + height - h - pad };
  const [v, hz] = position.split('-');
  return { x: xs[hz], y: ys[v], w, h };
}

/**
 * Best legend position: the least inked box; a small penalty per rank
 * keeps the usual corners when the difference is negligible.
 * candidates: positions to try (LEGEND_CANDIDATES by default).
 * @returns {{ position, x, y, w, h, fraction }}
 */
export function placeLegend(grid, plot, w, h, { pad = 10, candidates = LEGEND_CANDIDATES } = {}) {
  let best = null;
  candidates.forEach((position, rank) => {
    const box = legendBox(position, plot, w, h, pad);
    if (box.x < plot.left - 0.5 || box.y < plot.top - 0.5) return; // larger than the plot
    const fraction = grid.fraction(box.x, box.y, w, h);
    const cost = fraction + 0.004 * rank;
    if (!best || cost < best.cost) best = { position, ...box, fraction, cost };
  });
  if (!best) best = { position: candidates[0], ...legendBox(candidates[0], plot, w, h, pad), fraction: 1, cost: 1 };
  const { cost, ...out } = best;
  return out;
}

const overlapArea = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

/**
 * Places text labels next to their anchors.
 * items: [{ x, y, w, h, r?, priority? }] — anchor (px), label size,
 *   marker radius (default 4); higher priority is placed first.
 * obstacles: boxes labels must not cover (the legend).
 * @returns array aligned with items: { x, y, w, h, leader } or null (left out)
 */
export function placeLabels(grid, plot, items, { obstacles = [], gap = 2 } = {}) {
  const placed = obstacles.map((o) => ({ ...o }));
  const out = new Array(items.length).fill(null);
  const order = items.map((it, i) => i).sort((a, b) => (items[b].priority ?? 0) - (items[a].priority ?? 0));
  // A margin from the frame: a viewer that draws the exported SVG with a
  // substitute font (metrics a little different) still keeps it inside.
  const inside = (b) => {
    const m = 2 + 0.15 * b.h;
    return b.x >= plot.left + m && b.y >= plot.top + m && b.x + b.w <= plot.left + plot.width - m && b.y + b.h <= plot.top + plot.height - m;
  };
  for (const i of order) {
    const { x, y, w, h } = items[i];
    const r = (items[i].r ?? 4) + gap;
    const spots = [];
    // Next to the mark (no leader), then two rings further out with a
    // leader line; above first, as peaks are usually read from above.
    for (const [ring, d] of [[0, r], [1, r + 1.6 * h], [2, r + 3.2 * h]]) {
      spots.push(
        [ring, x - w / 2, y - d - h],      // above
        [ring, x + d * 0.7, y - d * 0.7 - h], // above right
        [ring, x - d * 0.7 - w, y - d * 0.7 - h], // above left
        [ring, x + d, y - h / 2],          // right
        [ring, x - d - w, y - h / 2],      // left
        [ring, x + d * 0.7, y + d * 0.7],  // below right
        [ring, x - d * 0.7 - w, y + d * 0.7], // below left
        [ring, x - w / 2, y + d],          // below
      );
    }
    let best = null;
    spots.forEach(([ring, bx, by], k) => {
      const box = { x: bx, y: by, w, h };
      if (!inside(box)) return;
      // Clear of the anchors of the other labels (their marks) too.
      if (items.some((o, m) => m !== i && o.x > bx - (o.r ?? 4) && o.x < bx + w + (o.r ?? 4) && o.y > by - (o.r ?? 4) && o.y < by + h + (o.r ?? 4))) return;
      // Never over another label or the legend, with a little air between.
      const airy = { x: bx - 1.5, y: by - 1.5, w: w + 3, h: h + 3 };
      let hit = 0;
      for (const p of placed) hit += overlapArea(airy, p);
      if (hit > 0) return;
      // A label nearer to another mark than to its own is read as that
      // one's: avoided unless nothing else fits.
      const gapTo = (px, py) => Math.hypot(Math.max(bx - px, 0, px - bx - w), Math.max(by - py, 0, py - by - h));
      const own = gapTo(x, y);
      const misleading = items.some((o, m) => m !== i && gapTo(o.x, o.y) + 2 < own);
      // Covering a curve costs more than going one ring further out.
      const cost = 8 * grid.fraction(bx, by, w, h) + ring * 0.6 + (misleading ? 1.5 : 0) + (k % 8) * 0.01;
      if (!best || cost < best.cost) best = { cost, box, leader: ring > 0 };
    });
    if (!best) continue;
    out[i] = { ...best.box, leader: best.leader };
    placed.push(best.box);
  }
  return out;
}

/** Decimals for a value label, from the span of the axis (e.g. 254 nm, 3.21 eV). */
export function labelDecimals(span) {
  const s = Math.abs(span);
  if (!(s > 0)) return 2;
  return s >= 100 ? 0 : s >= 10 ? 1 : s >= 1 ? 2 : 3;
}
