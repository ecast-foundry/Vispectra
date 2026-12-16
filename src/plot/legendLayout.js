// ============================================================
// PLOT — LEGEND LAYOUT: where each entry of the legend goes
// ============================================================
// The geometry of the legend, apart from drawing it (plot/renderer.js
// draws what this says): its box, each entry's place, the title, the
// separator of a legend outside the plot, and the room it takes.
//
// Every setting is in state.graphConfig.legend (services/configSpec.js);
// lengths are px at the default legend text (9 pt) and grow with it, as
// the rest of the legend does. With no setting, the legend is laid out
// as it always was, except that a legend outside the plot takes the
// width of its names instead of a fixed 170 px column.
// Pure: no DOM.
// ============================================================

import { legendGrid, legendSlots, legendBox } from './layout.js';

/** Each setting with its default (null: chosen from the place). */
export const LEGEND_DEFAULTS = Object.freeze({
  show: true,
  position: 'auto',
  layout: 'vertical',
  columns: 0,          // 0: as many as fit
  reverse: false,      // the last curve first
  title: '',
  align: 'start',      // outside: top / left, centre, bottom / right
  gap: null,           // from the plot: 10 inside, 30 outside
  separator: true,     // outside: the dashed line between plot and legend
  boxOutside: false,   // outside: a box as inside
  background: '#ffffff',
  opacity: null,       // of the background: 0.8 without a frame, else 0.92
  padding: 10,         // inside the box, left and right (half above and below)
  spacing: 1,          // row height, × the usual
  symbolLength: 25,    // the line sample
  textColor: '#222222',
  columnWidth: 0,      // 0: the width of the longest name
});

export const LEGEND_ALIGNS = ['start', 'center', 'end'];
const HEX = /^#[0-9a-f]{6}$/i;
const num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

/** The legend settings with defaults and limits applied. */
export function resolveLegend(cfg = {}) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  const d = LEGEND_DEFAULTS;
  return {
    show: c.show !== undefined ? c.show === true : d.show,
    position: typeof c.position === 'string' ? c.position : d.position,
    layout: c.layout === 'horizontal' ? 'horizontal' : 'vertical',
    columns: Number.isInteger(c.columns) ? num(c.columns, 0, 12, 0) : 0,
    reverse: c.reverse === true,
    title: typeof c.title === 'string' ? c.title.slice(0, 200) : '',
    align: LEGEND_ALIGNS.includes(c.align) ? c.align : d.align,
    gap: Number.isFinite(c.gap) ? num(c.gap, 0, 200, null) : null,
    separator: c.separator !== false,
    boxOutside: c.boxOutside === true,
    background: HEX.test(c.background || '') ? c.background : d.background,
    opacity: Number.isFinite(c.opacity) ? num(c.opacity, 0, 1, null) : null,
    padding: num(c.padding, 0, 60, d.padding),
    spacing: num(c.spacing, 0.5, 3, d.spacing),
    symbolLength: num(c.symbolLength, 0, 80, d.symbolLength),
    textColor: HEX.test(c.textColor || '') ? c.textColor : d.textColor,
    columnWidth: num(c.columnWidth, 0, 600, 0),
  };
}

/** The settings that differ from the defaults (what a config needs to write). */
export function legendDiff(cfg) {
  const r = resolveLegend(cfg);
  const out = { show: r.show, position: r.position, layout: r.layout };
  for (const [k, v] of Object.entries(r)) {
    if (!(k in out) && v !== LEGEND_DEFAULTS[k]) out[k] = v;
  }
  return out;
}

const OUTSIDE = new Set(['right', 'bottom']);
export const isOutside = (position) => OUTSIDE.has(position);

/**
 * Where everything of the legend goes.
 * @param {object} a
 *   n           entries
 *   widths      width of each entry's name (px, as drawn)
 *   moreWidth   width of the "… n more" name
 *   titleWidth  width of the title
 *   opts        resolveLegend()
 *   k           legend text size / 12 px
 *   plot        { left, top, width, height } of the plot area
 *   base        { width, height } of the figure without the legend
 *   place       (w, h) → { x, y }: the box inside the plot for 'auto'
 * @returns {{ extraW, extraH, box, items: {slot, x, y}[], title, separator, textX, symbol }}
 *   slot: an entry index, or { more } for the row that stands for the rest;
 *   (x, y): the start of its line sample and the middle of its row.
 */
export function layoutLegend({ n, widths = [], moreWidth = 0, titleWidth = 0, opts, k = 1, plot, base, place }) {
  const o = opts || resolveLegend();
  const outside = isOutside(o.position);
  const symbol = o.symbolLength * k;
  const textX = symbol + 5 * k;            // the name, after the sample
  const padX = o.padding * k;
  const padY = padX / 2;
  const rowH = (outside ? 22 : 20) * k * o.spacing;
  const titleH = o.title ? rowH : 0;
  const order = [...Array(n).keys()];
  if (o.reverse) order.reverse();
  const nameW = Math.max(0, ...widths, 0);
  const colWidth = (shown) => {
    if (o.columnWidth > 0) return o.columnWidth * k;
    const w = Math.max(...shown, 0);
    // Inside, as before: never narrower than 120 px.
    return Math.max(outside ? 0 : 120 * k, textX + w + 2 * padX);
  };
  const mapSlots = (slots) => slots.map((s) => (typeof s === 'number' ? order[s] : s));
  const widthsOf = (slots) => slots.map((s) => (typeof s === 'number' ? widths[order[s]] || 0 : moreWidth));
  const titleBlock = Math.max(0, titleWidth + 2 * padX);

  if (o.position === 'right') {
    const gap = (o.gap ?? 30) * k;
    const fit = Math.max(1, Math.floor((plot.height - titleH - 2 * padY) / rowH));
    let slots, cols, rows;
    if (o.columns > 0) {
      cols = o.columns;
      rows = Math.min(fit, Math.ceil(n / cols));
      slots = legendSlots(n, n <= rows * cols ? n : rows * cols);
    } else {
      slots = legendSlots(n, n <= 2 * fit ? n : fit);
      cols = Math.ceil(slots.length / fit);
      rows = Math.min(fit, slots.length);
    }
    cols = Math.max(1, Math.min(cols, Math.ceil(slots.length / rows)));
    rows = Math.ceil(slots.length / cols);
    const colW = colWidth(widthsOf(slots));
    const blockW = Math.max(cols * colW, titleBlock);
    const blockH = titleH + rows * rowH + 2 * padY;
    // Without a box the names start at `gap`; a box starts there.
    const x0 = base.width + gap - (o.boxOutside ? 0 : padX);
    const free = plot.height - blockH;
    const y0 = plot.top + (o.align === 'center' ? free / 2 : o.align === 'end' ? free : 0);
    const items = mapSlots(slots).map((slot, j) => ({
      slot, x: x0 + padX + Math.floor(j / rows) * colW, y: y0 + padY + titleH + (j % rows) * rowH + rowH / 2,
    }));
    const sepX = base.width + gap * 0.4;
    return {
      extraW: gap + blockW + 2 * k, extraH: 0, items, textX, symbol,
      box: o.boxOutside ? { x: x0, y: y0, w: blockW, h: blockH } : null,
      title: o.title ? { x: x0 + padX, y: y0 + padY + rowH / 2 } : null,
      separator: o.separator ? { x1: sepX, y1: plot.top, x2: sepX, y2: plot.top + plot.height } : null,
    };
  }

  if (o.position === 'bottom') {
    const gap = (o.gap ?? 30) * k;
    let slots, cols;
    if (o.columns > 0) {
      cols = o.columns;
      slots = legendSlots(n, Math.min(n, cols * 10));
    } else {
      const guess = colWidth(widths);
      cols = Math.max(1, Math.floor((plot.width + 2 * padX) / Math.max(1, guess)));
      slots = legendSlots(n, 3 * cols);
    }
    cols = Math.max(1, Math.min(cols, slots.length));
    const rows = Math.ceil(slots.length / cols);
    const colW = colWidth(widthsOf(slots));
    const blockW = Math.max(cols * colW, titleBlock);
    const blockH = titleH + rows * rowH + 2 * padY;
    const free = plot.width - blockW;
    const x0 = plot.left + (o.align === 'center' ? free / 2 : o.align === 'end' ? free : 0) - (o.boxOutside ? 0 : padX);
    // The first row's middle at `gap` below the figure, as before.
    const y0 = Math.max(base.height + 2 * k, base.height + gap - padY - rowH / 2);
    const items = mapSlots(slots).map((slot, j) => ({
      slot, x: x0 + padX + (j % cols) * colW, y: y0 + padY + titleH + Math.floor(j / cols) * rowH + rowH / 2,
    }));
    const sepY = base.height + gap * 0.4;
    return {
      extraW: 0, extraH: y0 - base.height + blockH + 4 * k, items, textX, symbol,
      box: o.boxOutside ? { x: x0, y: y0, w: blockW, h: blockH } : null,
      title: o.title ? { x: x0 + padX, y: y0 + padY + rowH / 2 } : null,
      separator: o.separator ? { x1: plot.left, y1: sepY, x2: plot.left + plot.width, y2: sepY } : null,
    };
  }

  // Inside the plot.
  const inset = (o.gap ?? 10) * k;
  const rowsFit = Math.max(1, Math.floor((plot.height - 2 * inset - titleH - 2 * padY) / rowH));
  let grid;
  if (o.columns > 0) {
    const rows = Math.ceil(n / o.columns);
    grid = rows <= rowsFit
      ? { columns: Math.min(o.columns, n), rows, slots: legendSlots(n, n) }
      : { columns: o.columns, rows: rowsFit, slots: legendSlots(n, rowsFit * o.columns) };
    grid.columns = Math.max(1, Math.min(grid.columns, Math.ceil(grid.slots.length / grid.rows)));
  } else {
    const oneColW = colWidth(widths);
    const oneRow = Math.floor((plot.width - 2 * inset) / Math.max(1, oneColW));
    grid = o.layout === 'horizontal' && n <= oneRow
      ? { columns: n, rows: 1, slots: legendSlots(n, n) }
      : legendGrid(n, { rowsFit, twoColumns: 2 * oneColW <= 0.6 * plot.width });
  }
  const colW = colWidth(widthsOf(grid.slots));
  const boxW = Math.max(grid.columns * colW, titleBlock);
  const boxH = titleH + grid.rows * rowH + 2 * padY;
  const at = o.position === 'auto' && place ? place(boxW, boxH) : legendBox(o.position, plot, boxW, boxH, inset);
  // Column by column: the order reads down, then across.
  const items = mapSlots(grid.slots).map((slot, j) => ({
    slot, x: at.x + padX + Math.floor(j / grid.rows) * colW, y: at.y + padY + titleH + (j % grid.rows) * rowH + rowH / 2,
  }));
  return {
    extraW: 0, extraH: 0, items, textX, symbol,
    box: { x: at.x, y: at.y, w: boxW, h: boxH },
    title: o.title ? { x: at.x + padX, y: at.y + padY + rowH / 2 } : null,
    separator: null,
  };
}
