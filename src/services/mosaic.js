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

import { richTextSvgMarkup, plainRichText } from '../plot/richText.js';
import { markerPath, LINE_SHAPES } from '../plot/markers.js';
import { escapeHtml as esc } from '../util/text.js';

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
      // A fit or marked peaks belong to their panel, not to the shared legend.
      if (e.derived) continue;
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

/** Text with ^superscripts (and _subscripts, if asked) as SVG markup, like plot/richText.js. */
export function richTextMarkup(s, { subscripts = false } = {}) {
  return richTextSvgMarkup(s, { subscripts, esc });
}

/** The text as it reads, without its marks (to measure it). */
export const plainText = (s) => plainRichText(s, { subscripts: true });

/** Lines no wider than maxWidth (words kept whole; '\n' breaks). */
export function wrapText(text, maxWidth, size, measure = estimate) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(plainText(next), size) > maxWidth) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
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
export function composeMosaic(mosaic, { measure = estimate, fontStack = 'serif', legendSize = 12, poster = null } = {}) {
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
  if (poster) return posterAround(`${body}${legendG}`, W, H, poster, { measure, fontStack });
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}${legendG}</svg>`,
    width: W, height: H,
  };
}

/**
 * A poster around the mosaic: title, subtitle and authors (a logo on the
 * right), an accent bar, the mosaic, the notes in a box, a footer.
 * poster: { title, subtitle, authors, notes: [], footer, accent,
 * background, padding, logo: { href, aspect }, qr: { d, size, caption } }:
 * qr, the QR of the data's deposit (services/qr.js qrPath), at the foot,
 * on the right, with its caption under it.
 */
function posterAround(inner, W, H, poster, { measure, fontStack }) {
  const P = Number(poster.padding ?? 40);
  const accent = esc(poster.accent || '#1f4e79');
  const font = esc(fontStack);
  const titleSize = Math.round(Math.max(22, Math.min(44, W / 42)));
  const subSize = Math.round(titleSize * 0.56), authSize = Math.round(titleSize * 0.44);
  const noteSize = Math.round(titleSize * 0.48), footSize = Math.round(titleSize * 0.36);
  const parts = [];
  const text = (x, y, s, size, { weight = null, style = null, fill = '#222', anchor = null, subscripts = true } = {}) => parts.push(
    `<text x="${num(x)}" y="${num(y)}" font-size="${size}px" font-family="${font}" fill="${fill}"${weight ? ` font-weight="${weight}"` : ''}${style ? ` font-style="${style}"` : ''}${anchor ? ` text-anchor="${anchor}"` : ''}>${richTextMarkup(s, { subscripts })}</text>`);

  // Header, with the logo as tall as the header's text.
  const logo = poster.logo?.href ? poster.logo : null;
  let headH = 0;
  const lines = [];
  const textW = () => W - (logo ? logoW + 24 : 0);
  let logoW = 0;
  const layout = () => {
    lines.length = 0;
    headH = 0;
    const add = (s, size, opts) => {
      if (!s) return;
      for (const l of wrapText(s, textW(), size, measure)) { headH += size * 1.22; lines.push({ l, size, y: headH - size * 0.22, opts }); }
      headH += size * 0.25;
    };
    add(poster.title, titleSize, { weight: 'bold', fill: '#111' });
    add(poster.subtitle, subSize, { style: 'italic', fill: '#333' });
    add(poster.authors, authSize, { fill: '#444' });
  };
  layout();
  if (logo) { logoW = Math.min(W * 0.25, Math.max(40, headH) * (logo.aspect > 0 ? logo.aspect : 1)); layout(); logoW = Math.min(W * 0.25, Math.max(40, headH) * (logo.aspect > 0 ? logo.aspect : 1)); }
  let y = P;
  for (const { l, size, y: ly, opts } of lines) text(P, y + ly, l, size, opts);
  if (logo) {
    const lh = logoW / (logo.aspect > 0 ? logo.aspect : 1);
    parts.push(`<image x="${num(P + W - logoW)}" y="${num(y + Math.max(0, (headH - lh) / 2))}" width="${num(logoW)}" height="${num(lh)}" href="${esc(logo.href)}" preserveAspectRatio="xMidYMid meet"/>`);
    headH = Math.max(headH, lh);
  }
  if (headH) {
    y += headH + 8;
    parts.push(`<rect x="${P}" y="${num(y)}" width="${W}" height="4" fill="${accent}"/>`);
    y += 4 + 20;
  }
  parts.push(`<g class="poster-mosaic" transform="translate(${P} ${num(y)})">${inner}</g>`);
  y += H;

  // Notes: a tinted box, a bullet each, in two columns when there is room.
  const notes = (poster.notes || []).filter(Boolean);
  if (notes.length) {
    y += 24;
    const cols = W >= 1000 && notes.length > 1 ? 2 : 1;
    const pad = 16, gapC = 28;
    const colW = (W - 2 * pad - (cols - 1) * gapC) / cols;
    const bulletW = noteSize * 1.1;
    // A little room to spare: the font measured may not be the one drawn.
    const wrapped = notes.map((n) => wrapText(n, colW - bulletW - noteSize, noteSize, measure));
    const per = Math.ceil(notes.length / cols);
    const colH = [];
    const body = [];
    for (let c = 0; c < cols; c++) {
      let cy = 0;
      for (let k = c * per; k < Math.min(notes.length, (c + 1) * per); k++) {
        const x = P + pad + c * (colW + gapC);
        body.push({ x, y: cy, bullet: true, size: noteSize });
        wrapped[k].forEach((l, i) => { body.push({ x: x + bulletW, y: cy + i * noteSize * 1.3, l }); });
        cy += wrapped[k].length * noteSize * 1.3 + noteSize * 0.55;
      }
      colH.push(cy);
    }
    const boxH = Math.max(...colH) + 2 * pad - noteSize * 0.55;
    parts.push(`<rect x="${P}" y="${num(y)}" width="${W}" height="${num(boxH)}" fill="${accent}" fill-opacity="0.07"/>`, `<rect x="${P}" y="${num(y)}" width="4" height="${num(boxH)}" fill="${accent}"/>`);
    for (const b of body) {
      const by = y + pad + noteSize * 0.95 + b.y;
      if (b.bullet) parts.push(`<path d="M${num(b.x)} ${num(by - noteSize * 0.62)}l${num(noteSize * 0.45)} ${num(noteSize * 0.28)}l${num(-noteSize * 0.45)} ${num(noteSize * 0.28)}z" fill="${accent}"/>`);
      else text(b.x, by, b.l, noteSize, { fill: '#222' });
    }
    y += boxH;
  }

  // The QR of the data: at the foot, on the right; the footer's text
  // wraps beside it.
  const qr = poster.qr?.d ? poster.qr : null;
  const qrW = qr ? Math.round(Math.max(96, Math.min(W * 0.14, titleSize * 4))) : 0;
  if (poster.footer || qr) {
    y += 22;
    parts.push(`<rect x="${P}" y="${num(y)}" width="${W}" height="1" fill="#c8c8c8"/>`);
    y += 8;
    const top = y;
    const footW = qr ? W - qrW - 24 : W;
    for (const l of wrapText(poster.footer || '', footW, footSize, measure)) { y += footSize * 1.3; text(P, y, l, footSize, { fill: '#555', subscripts: false }); }
    if (qr) {
      const k = qrW / qr.size;
      const qx = P + W - qrW;
      parts.push(`<g class="poster-qr" transform="translate(${num(qx)} ${num(top + 4)}) scale(${num(k)})"><rect width="${qr.size}" height="${qr.size}" fill="#fff"/><path d="${esc(qr.d)}" fill="#14202B" shape-rendering="crispEdges"/></g>`);
      let cy = top + 4 + qrW;
      if (qr.caption) {
        // Right-aligned with the QR: a DOI has no spaces to wrap at.
        for (const l of wrapText(qr.caption, qrW + 60, footSize * 0.9, measure)) { cy += footSize * 1.15; text(P + W, cy, l, Math.round(footSize * 0.9), { fill: '#555', anchor: 'end', subscripts: false }); }
      }
      y = Math.max(y, cy);
    }
  }
  const TW = Math.ceil(W + 2 * P), TH = Math.ceil(y + P);
  const bg = `<rect width="${TW}" height="${TH}" fill="${esc(poster.background || '#ffffff')}"/>`;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TW} ${TH}" width="${TW}" height="${TH}">${bg}${parts.join('')}</svg>`,
    width: TW, height: TH,
  };
}
