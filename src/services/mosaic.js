// ============================================================
// SERVICES — MOSAIC: several figures as one, panels (a), (b), (c)…
// ============================================================
// A panel is a figure as it was drawn when it was added (its SVG, with
// and without its own legend) and the entries of its legend (label,
// colour, line, marker, sample). The mosaic puts the panels in rows,
// letters them and, if asked, draws one legend for all of them: one
// entry per sample (services/samples.js), whatever panels it is in,
// then the other curves without repeats.
//
// Rows: `columns` units wide; a panel takes `span` units (a wide panel
// on its own row: span = columns). Panels keep their own size, so the
// text has the same size in all of them; each one is centred in its
// place. Figures with the same frame size line up exactly.
//
// Pure: strings in, strings out. Text widths come from `measure`
// (the page measures them; an estimate otherwise).
// ============================================================

import { parseSuperscripts } from '../plot/richText.js';
import { markerPath, LINE_SHAPES } from '../plot/markers.js';

export const LETTER_STYLES = ['(a)', 'a)', 'a', '(A)', 'A)', 'A', 'none'];
export const MOSAIC_LEGENDS = ['panels', 'top', 'bottom', 'right'];

export function defaultMosaic() {
  return {
    panels: [],
    columns: 2,
    gap: 16,
    letters: '(a)',
    letterPosition: 'inside',    // 'inside' (the panel's top-left corner, over its margin) | 'outside' (above it)
    letterSize: 16,
    legend: 'panels',            // own legends, or one shared: 'top' | 'bottom' | 'right'
  };
}

/** The letter of the k-th panel (0-based) in a style; '' for 'none'. */
export function panelLetter(k, style = '(a)') {
  if (style === 'none') return '';
  let n = k, s = '';
  do { s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
  const upper = /A/.test(style) ? s.toUpperCase() : s;
  if (style.startsWith('(')) return `(${upper})`;
  if (style.endsWith(')')) return `${upper})`;
  return upper;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (v) => String(Math.round(v * 100) / 100);

/** Width, height and content of a serialized <svg> (its viewBox, else width/height). */
export function svgParts(svgString) {
  const open = /<svg\b[^>]*>/i.exec(svgString);
  if (!open) return null;
  const attrs = open[0];
  const vb = /viewBox="\s*([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)\s*"/i.exec(attrs);
  const attr = (n) => { const m = new RegExp(`\\s${n}="([\\d.]+)`).exec(attrs); return m ? Number(m[1]) : NaN; };
  const width = vb ? Number(vb[3]) : attr('width');
  const height = vb ? Number(vb[4]) : attr('height');
  const end = svgString.lastIndexOf('</svg>');
  const inner = svgString.slice(open.index + attrs.length, end < 0 ? undefined : end);
  return { inner, width, height, x0: vb ? Number(vb[1]) : 0, y0: vb ? Number(vb[2]) : 0 };
}

/** Gives every id of a panel a prefix, so the clips of two panels do not collide. */
export function scopeIds(inner, prefix) {
  const ids = new Set();
  inner.replace(/\sid="([^"]+)"/g, (_, id) => { ids.add(id); return _; });
  if (!ids.size) return inner;
  return inner
    .replace(/(\sid=")([^"]+)"/g, (_, a, id) => `${a}${prefix}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (m, id) => (ids.has(id) ? `url(#${prefix}${id})` : m))
    .replace(/(href=")#([^"]+)"/g, (m, a, id) => (ids.has(id) ? `${a}#${prefix}${id}"` : m));
}

/**
 * The shared legend: one entry per sample (in the order they first
 * appear), then the curves of no sample without repeats.
 */
export function sharedLegendEntries(panels) {
  const out = [];
  const seen = new Set();
  for (const p of panels) {
    for (const e of p.entries || []) {
      const key = e.sample ? `s:${e.sample}` : `c:${e.label}|${e.color}|${e.style}|${e.marker || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(e);
    }
  }
  return out;
}

/**
 * Places the panels: rows of `columns` units, a panel `span` units wide.
 * sizes: [{ w, h, span }]; band: space above each panel for its letter.
 * Returns { cells: [{ x, y, w, h }] (the panel's own box), width, height }.
 */
export function layoutMosaic(sizes, { columns = 2, gap = 16, band = 0 } = {}) {
  const cols = Math.max(1, Math.round(columns));
  const spanOf = (s) => Math.min(cols, Math.max(1, Math.round(s.span || 1)));
  // The width of one unit: enough for every panel in its span.
  const unit = Math.max(0, ...sizes.map((s) => (s.w - (spanOf(s) - 1) * gap) / spanOf(s)));
  const rows = [];
  let row = [], used = 0;
  sizes.forEach((s, k) => {
    const span = spanOf(s);
    if (used + span > cols && row.length) { rows.push(row); row = []; used = 0; }
    row.push({ k, span, start: used });
    used += span;
  });
  if (row.length) rows.push(row);
  const cells = new Array(sizes.length);
  let y = 0;
  for (const r of rows) {
    const h = Math.max(...r.map(({ k }) => sizes[k].h));
    for (const { k, span, start } of r) {
      const placeW = span * unit + (span - 1) * gap;
      const x0 = start * (unit + gap);
      cells[k] = { x: x0 + (placeW - sizes[k].w) / 2, y: y + band, w: sizes[k].w, h: sizes[k].h };
    }
    y += band + h + gap;
  }
  const width = sizes.length ? cols * unit + (cols - 1) * gap : 0;
  return { cells, width, height: Math.max(0, y - gap) };
}

/** Text with ^superscripts as SVG markup (tspans), like plot/richText.js. */
export function richTextMarkup(s) {
  const out = (parts) => parts.map((p) => (p.text !== undefined
    ? esc(p.text)
    : `<tspan baseline-shift="super" font-size="0.7em">${out(p.sup)}</tspan>`)).join('');
  return out(parseSuperscripts(String(s)));
}

const DASH = { dashed: '6 4', dotted: '2 4', dashdot: '6 4 2 4' };
const estimate = (text, size) => String(text).replace(/\^/g, '').length * size * 0.55;

/** One legend entry at (x, y): its line and marker, then its label. */
function entryMarkup(e, x, y, size) {
  const k = size / 12;
  const parts = [];
  const color = esc(e.color || '#000');
  const w = Number(e.width) || 1.5;
  const cx = x + 12.5 * k;
  if (e.style === 'markers') {
    parts.push(`<circle cx="${num(cx)}" cy="${num(y)}" r="${num((3 + w) * k)}" fill="none" stroke="${color}" stroke-width="1.5"/>`);
  } else if (e.style !== 'points' || !e.marker) {
    parts.push(`<line x1="${num(x)}" y1="${num(y)}" x2="${num(x + 25 * k)}" y2="${num(y)}" stroke="${color}" stroke-width="${num(w)}"${DASH[e.style] ? ` stroke-dasharray="${DASH[e.style]}"` : ''}/>`);
  }
  if (e.marker && e.style !== 'markers') {
    const fill = LINE_SHAPES.has(e.marker) ? 'none' : e.fill || color;
    parts.push(`<path d="${markerPath(e.marker, cx, y, (3.4 + 0.7 * w) * k)}" fill="${esc(fill)}" stroke="${color}" stroke-width="${num(Math.max(0.8, Math.min(2, w)))}"/>`);
  }
  return parts.join('');
}

/**
 * The shared legend as markup: in rows no wider than maxWidth
 * (orientation 'rows') or in one column ('column').
 */
export function legendMarkup(entries, { orientation = 'rows', maxWidth = 600, size = 12, fontStack = 'serif', measure = estimate } = {}) {
  if (!entries.length) return { markup: '', width: 0, height: 0 };
  const k = size / 12;
  const rowH = 20 * k, pad = 8 * k, gapX = 18 * k;
  const items = entries.map((e) => ({ e, w: 30 * k + measure(String(e.label).replace(/\^\(?([^)\s]*)\)?/g, '$1'), size) }));
  const placed = [];
  let width = 0, height = 0;
  if (orientation === 'column') {
    items.forEach((it, i) => { placed.push({ ...it, x: pad, y: pad + rowH * (i + 0.5) }); width = Math.max(width, it.w); });
    width += 2 * pad;
    height = 2 * pad + rowH * items.length;
  } else {
    const rows = [[]];
    let used = 0;
    for (const it of items) {
      const need = (rows.at(-1).length ? gapX : 0) + it.w;
      if (rows.at(-1).length && used + need > maxWidth - 2 * pad) { rows.push([]); used = 0; }
      used += (rows.at(-1).length ? gapX : 0) + it.w;
      rows.at(-1).push(it);
    }
    const rowWidths = rows.map((r) => r.reduce((s, it, i) => s + it.w + (i ? gapX : 0), 0));
    width = Math.min(maxWidth, Math.max(...rowWidths) + 2 * pad);
    rows.forEach((r, ri) => {
      let x = (width - rowWidths[ri]) / 2;
      for (const it of r) { placed.push({ ...it, x, y: pad + rowH * (ri + 0.5) }); x += it.w + gapX; }
    });
    height = 2 * pad + rowH * rows.length;
  }
  const markup = placed.map(({ e, x, y }) => `${entryMarkup(e, x, y, size)}<text x="${num(x + 30 * k)}" y="${num(y + 4 * k)}" font-size="${num(size)}px" font-family="${esc(fontStack)}" fill="#222">${richTextMarkup(e.label)}</text>`).join('');
  return { markup, width, height };
}

/**
 * The whole mosaic as one SVG document.
 * @returns {{ svg: string, width: number, height: number }}
 */
export function composeMosaic(mosaic, { measure = estimate, fontStack = 'serif', legendSize = 12 } = {}) {
  const panels = mosaic.panels || [];
  const shared = MOSAIC_LEGENDS.includes(mosaic.legend) && mosaic.legend !== 'panels';
  const parts = panels.map((p) => svgParts(shared && p.svgBare ? p.svgBare : p.svg)).map((s) => s || { inner: '', width: 0, height: 0, x0: 0, y0: 0 });
  const lettered = mosaic.letters !== 'none' && panels.length > 1;
  const size = Number(mosaic.letterSize) || 16;
  const band = lettered && mosaic.letterPosition !== 'inside' ? Math.round(size * 1.35) : 0;
  const gap = Math.max(0, Number(mosaic.gap ?? 16));
  const grid = layoutMosaic(parts.map((s, k) => ({ w: s.width, h: s.height, span: panels[k].span })), { columns: mosaic.columns, gap, band });

  const legend = shared
    ? legendMarkup(sharedLegendEntries(panels), {
      orientation: mosaic.legend === 'right' ? 'column' : 'rows',
      maxWidth: Math.max(200, grid.width), size: legendSize, fontStack, measure,
    })
    : { markup: '', width: 0, height: 0 };
  let ox = 0, oy = 0, lx = 0, ly = 0, width = grid.width, height = grid.height;
  if (legend.markup) {
    if (mosaic.legend === 'top') { oy = legend.height + gap / 2; lx = (grid.width - legend.width) / 2; height += oy; }
    else if (mosaic.legend === 'bottom') { ly = grid.height + gap / 2; lx = (grid.width - legend.width) / 2; height = ly + legend.height; }
    else { lx = grid.width + gap; ly = Math.max(0, (grid.height - legend.height) / 2); width = lx + legend.width; }
    width = Math.max(width, legend.width);
  }

  const body = parts.map((s, k) => {
    const c = grid.cells[k];
    const x = ox + c.x, y = oy + c.y;
    const inner = scopeIds(s.inner, `m${k}-`);
    const letter = lettered ? panelLetter(k, mosaic.letters) : '';
    const tx = mosaic.letterPosition === 'inside' ? x + 0.4 * size : x;
    const ty = mosaic.letterPosition === 'inside' ? y + 1.2 * size : y - band + size;
    return `<g class="mosaic-panel" transform="translate(${num(x - s.x0)} ${num(y - s.y0)})">${inner}</g>`
      + (letter ? `<text class="mosaic-letter" x="${num(tx)}" y="${num(ty)}" font-size="${num(size)}px" font-weight="bold" font-family="${esc(fontStack)}" fill="#111">${esc(letter)}</text>` : '');
  }).join('');
  const legendG = legend.markup ? `<g class="mosaic-legend" transform="translate(${num(lx)} ${num(ly)})">${legend.markup}</g>` : '';
  const W = Math.ceil(width), H = Math.ceil(height);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}${legendG}</svg>`,
    width: W, height: H,
  };
}
