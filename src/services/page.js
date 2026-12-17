// ============================================================
// SERVICES — PAGE: a poster, a figure or an abstract as blocks on a page
// ============================================================
// The design workbench (ROADMAP Area 7). A page has a real size (A0, a
// journal column, a graphical abstract…), margins, a safe area, bleed
// with crop marks, a layout grid and a theme of named text styles. On it,
// blocks: text, pictures, the figure's panels (live: drawn from their
// data), a key number, a QR, shapes. Each block sits on the grid (column,
// row, spans) or free, in mm. All of it is plain data, saved as YAML.
//
//   page:
//     format: a0 | a1 … | custom      orientation: portrait | landscape
//     width, height, unit (mm|cm|in|pt|px)      for custom (and journal
//                                                figures: height free)
//     margin: 20 | [top, right, bottom, left]   (mm, as every length here)
//     safe: 5       inset from the trim edge nothing should cross
//     bleed: 0      the background beyond the trim; crop_marks: true
//     grid: { columns: 3, rows: 12, gutter: 10 }
//     background: "#ffffff" | { from, to, angle } | { picture, fit }
//     theme: { font: sans|serif|arial|times|cm, accent, text, styles: { title: {size (pt),
//              weight, color, italic, leading}, heading, body, caption, label, key } }
//     blocks:
//       - type: text | picture | panel | mosaic | key | qr | shape
//         at: { col: 1, row: 1, cols: 3, rows: 2 }  (1-based)  or  box: [x, y, w, h]
//         padding, background, border, border_width, radius, behind
//         text      text, style, size (pt), color, align, valign, fit: shrink|warn
//                   (blank lines part paragraphs; "- " starts a bullet)
//         picture   src (a file of the folder) or href (data:…), fit: contain|cover,
//                   caption, credit, alt
//         panel     panel: 1 (its number), letter: true
//         mosaic    the panels laid out as the infographic's mosaic
//         key       value, unit, label (a result in big type); or from: { panel, op,
//                   key, series }: taken from that panel's results, redrawn
//                   with them (value ± its standard error, rounded to it)
//         qr        url, caption
//         shape     shape: box | line | divider | arrow (dir: right|left|up|down), color, width
//         equation  tex (our TeX-like markup), size: drawn centred, in Computer Modern
//         structure smiles (a molecule, drawn as in notes), caption
//         text      next: id   what does not fit flows on into that text block
//         picture   credit (small, over its corner); scale_bar: { length, unit, pixel }
//                   (a bar of `length` for a micrograph of `pixel` units per pixel);
//                   crop: [left, top, right, bottom] (fractions cut off each side)
//         any block pointer: { block: id, x, y }  a call-out: a line from this block to
//                   that point (fractions of the other block's box), with a dot
//
// Lengths in mm; drawn in px at 96 per inch, so the PDF export (px with
// jsPDF's px scaling) comes out at real size.
//
// Pure: strings in, strings out; text widths from `measure`.
// ============================================================

import { richTextMarkup, wrapText, plainText, svgParts, scopeIds } from './mosaic.js';
import { escapeHtml as esc } from '../util/text.js';
import { formatNumber, unitSymbol, isEstimate } from './numberFormat.js';
import { parseBibtex, formatReference, citeOrder, replaceCites, REFERENCE_STYLES } from './bibtex.js';

export const MM_TO_PX = 96 / 25.4;
export const PT_TO_MM = 25.4 / 72;
const UNIT_MM = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, px: 25.4 / 96 };
export const PAGE_UNITS = Object.keys(UNIT_MM);

/** A length in a unit, in mm (NaN when it is not one). */
export function toMm(value, unit = 'mm') {
  const k = UNIT_MM[unit];
  const v = Number(value);
  return k && Number.isFinite(v) ? v * k : NaN;
}

/**
 * Formats, in mm, portrait (width ≤ height). height null: free (a
 * journal figure is as tall as it needs). `kind` groups them in the menu.
 * Sizes: ISO 216; ANSI/ARCH; journals' author guides (Elsevier 90/140/190
 * mm; ACS 3.25/7 in; RSC 8.3/17.1 cm; Nature 89/183 mm); graphical
 * abstracts: Elsevier 1328 × 531 px, ACS TOC 3.25 × 1.75 in, RSC 8 × 4 cm.
 */
export const PAGE_FORMATS = {
  a0: { size: [841, 1189], kind: 'poster' },
  a1: { size: [594, 841], kind: 'poster' },
  a2: { size: [420, 594], kind: 'poster' },
  a3: { size: [297, 420], kind: 'sheet' },
  a4: { size: [210, 297], kind: 'sheet' },
  a5: { size: [148, 210], kind: 'sheet' },
  letter: { size: [215.9, 279.4], kind: 'sheet' },
  tabloid: { size: [279.4, 431.8], kind: 'sheet' },
  ansi_d: { size: [558.8, 863.6], kind: 'poster' },
  ansi_e: { size: [863.6, 1117.6], kind: 'poster' },
  arch_d: { size: [609.6, 914.4], kind: 'poster' },
  board_36x48: { size: [914.4, 1219.2], kind: 'poster' },
  board_42x60: { size: [1066.8, 1524], kind: 'poster' },
  slide_16_9: { size: [190.5, 338.667], kind: 'slide', landscape: true },
  slide_4_3: { size: [190.5, 254], kind: 'slide', landscape: true },
  elsevier_single: { size: [90, null], kind: 'journal' },
  elsevier_mid: { size: [140, null], kind: 'journal' },
  elsevier_double: { size: [190, null], kind: 'journal' },
  acs_single: { size: [82.55, null], kind: 'journal' },
  acs_double: { size: [177.8, null], kind: 'journal' },
  rsc_single: { size: [83, null], kind: 'journal' },
  rsc_double: { size: [171, null], kind: 'journal' },
  nature_single: { size: [89, null], kind: 'journal' },
  nature_double: { size: [183, null], kind: 'journal' },
  ga_elsevier: { size: [140.49, 351.37], kind: 'abstract', landscape: true },
  toc_acs: { size: [44.45, 82.55], kind: 'abstract', landscape: true },
  ga_rsc: { size: [40, 80], kind: 'abstract', landscape: true },
  social_card: { size: [166.69, 317.5], kind: 'abstract', landscape: true },
};
export const PAGE_FORMAT_IDS = [...Object.keys(PAGE_FORMATS), 'custom'];

export const TEXT_STYLES = ['title', 'subtitle', 'heading', 'body', 'caption', 'label', 'key'];
export const BLOCK_TYPES = ['text', 'authors', 'picture', 'logos', 'panel', 'mosaic', 'key', 'table', 'equation', 'structure', 'references', 'qr', 'shape'];

/** The picture files a page names (pictures, logos, its background), for the folder. */
export function pagePictureNames(raw) {
  if (!isObj(raw)) return [];
  const names = [];
  for (const b of Array.isArray(raw.blocks) ? raw.blocks : []) {
    if (b?.type === 'picture' && b.src) names.push(String(b.src));
    if (b?.type === 'logos' && Array.isArray(b.logos)) for (const l of b.logos) if (l?.src) names.push(String(l.src));
  }
  if (isObj(raw.background) && raw.background.picture) names.push(String(raw.background.picture));
  return [...new Set(names)];
}

/** Text sizes (pt) that read at the page's size: a poster from 1–2 m, a sheet in the hand. */
function themeSizes(shortSide) {
  const k = shortSide >= 590 ? 1 : shortSide >= 410 ? 0.72 : shortSide >= 290 ? 0.45 : shortSide >= 140 ? 0.3 : 0.22;
  const r = (v) => Math.max(5, Math.round(v * k * 2) / 2);
  return { title: r(88), subtitle: r(48), heading: r(46), body: r(30), caption: r(24), label: r(24), key: r(110) };
}

/** The smallest text (pt) that reads at this size (posters seen from 1–2 m; papers in the hand). */
export function minReadablePt(shortSide) {
  return shortSide >= 590 ? 24 : shortSide >= 410 ? 16 : shortSide >= 290 ? 9 : 6;
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const HEX = /^#[0-9a-fA-F]{6}$/;
const num = (v) => String(Math.round(v * 100) / 100);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const finite = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);

/** Four margins (mm) from a number or a list. */
function sides(v, d) {
  if (Array.isArray(v) && v.length === 4 && v.every((x) => Number.isFinite(Number(x)))) return v.map((x) => Math.max(0, Number(x)));
  const n = finite(v, d);
  return [n, n, n, n].map((x) => Math.max(0, x));
}

/**
 * A page from its YAML, every value checked and given its default.
 * Unknown formats fall back to A0; lengths are mm.
 */
export function resolvePage(raw = {}) {
  const p = isObj(raw) ? raw : {};
  const fmt = PAGE_FORMATS[p.format] ? p.format : (p.format === 'custom' ? 'custom' : 'a0');
  let w, h;
  if (fmt === 'custom') {
    const u = PAGE_UNITS.includes(p.unit) ? p.unit : 'mm';
    w = toMm(p.width, u);
    h = toMm(p.height, u);
    if (!(w > 0)) w = 210;
    if (!(h > 0)) h = null;
  } else {
    [w, h] = PAGE_FORMATS[fmt].size;
    const landscape = p.orientation ? p.orientation === 'landscape' : !!PAGE_FORMATS[fmt].landscape;
    if (h && landscape) [w, h] = [h, w];
    // A journal figure: as tall as asked (or as its content, set by the caller).
    if (h === null) h = toMm(p.height, PAGE_UNITS.includes(p.unit) ? p.unit : 'mm') || null;
  }
  const short = Math.min(w, h || w);
  const margin = sides(p.margin, Math.round(short * 0.035));
  const g = isObj(p.grid) ? p.grid : {};
  const t = isObj(p.theme) ? p.theme : {};
  const base = themeSizes(short);
  const styles = {};
  for (const s of TEXT_STYLES) {
    const own = isObj(t.styles?.[s]) ? t.styles[s] : {};
    styles[s] = {
      size: clamp(finite(own.size, base[s]), 3, 400),
      weight: own.weight === 'normal' || own.weight === 'bold' ? own.weight : (['title', 'heading', 'key'].includes(s) ? 'bold' : 'normal'),
      italic: typeof own.italic === 'boolean' ? own.italic : s === 'subtitle',
      color: HEX.test(own.color || '') ? own.color : null,
      leading: clamp(finite(own.leading, s === 'body' || s === 'caption' ? 1.3 : 1.15), 0.9, 3),
    };
  }
  return {
    resolved: true,
    format: fmt,
    width: w,
    height: h,
    margin,
    safe: clamp(finite(p.safe, Math.max(3, Math.round(short * 0.01))), 0, short / 4),
    bleed: clamp(finite(p.bleed, 0), 0, 20),
    cropMarks: p.crop_marks === true,
    grid: {
      columns: clamp(Math.round(finite(g.columns, 3)), 1, 24),
      rows: clamp(Math.round(finite(g.rows, 12)), 1, 48),
      gutter: clamp(finite(g.gutter, Math.round(short * 0.012)), 0, 200),
    },
    background: resolveBackground(p.background),
    theme: {
      font: Object.keys(FONTS).includes(t.font) ? t.font : 'sans',
      accent: HEX.test(t.accent || '') ? t.accent : '#1f4e79',
      text: HEX.test(t.text || '') ? t.text : '#1a1a1a',
      styles,
    },
    blocks: (Array.isArray(p.blocks) ? p.blocks : []).filter((b) => isObj(b) && BLOCK_TYPES.includes(b.type)).map(resolveBlock),
  };
}

function resolveBackground(b) {
  if (typeof b === 'string' && HEX.test(b)) return { color: b };
  if (isObj(b) && HEX.test(b.from || '') && HEX.test(b.to || '')) return { from: b.from, to: b.to, angle: finite(b.angle, 90) };
  if (isObj(b) && (b.picture || b.src || b.href)) return { color: HEX.test(b.color || '') ? b.color : '#ffffff', picture: String(b.picture || b.src || b.href), fit: b.fit === 'contain' ? 'contain' : 'cover', opacity: clamp(finite(b.opacity, 1), 0, 1) };
  return { color: '#ffffff' };
}

function resolveBlock(b, i) {
  const out = { ...b, id: typeof b.id === 'string' && b.id ? b.id : `b${i + 1}` };
  if (isObj(b.at)) {
    out.at = {
      col: Math.max(1, Math.round(finite(b.at.col, 1))), row: Math.max(1, Math.round(finite(b.at.row, 1))),
      cols: Math.max(1, Math.round(finite(b.at.cols, 1))), rows: Math.max(1, Math.round(finite(b.at.rows, 1))),
    };
    delete out.box;
  } else if (Array.isArray(b.box) && b.box.length === 4 && b.box.every((v) => Number.isFinite(Number(v)))) {
    out.box = b.box.map(Number);
    delete out.at;
  } else {
    out.at = { col: 1, row: 1, cols: 1, rows: 1 };
  }
  out.padding = clamp(finite(b.padding, b.type === 'text' && (b.background || b.border) ? 4 : 0), 0, 200);
  if (b.background !== undefined && !HEX.test(b.background)) delete out.background;
  if (b.border !== undefined && !HEX.test(b.border)) delete out.border;
  out.radius = clamp(finite(b.radius, 0), 0, 200);
  if (b.type === 'text') {
    out.text = String(b.text ?? '');
    out.style = TEXT_STYLES.includes(b.style) ? b.style : 'body';
    out.align = ['left', 'center', 'right'].includes(b.align) ? b.align : 'left';
    out.valign = ['top', 'middle', 'bottom'].includes(b.valign) ? b.valign : 'top';
    out.fit = b.fit === 'shrink' ? 'shrink' : 'warn';
  }
  if (b.type === 'picture') out.fit = b.fit === 'cover' ? 'cover' : 'contain';
  if (b.type === 'shape') out.shape = ['box', 'line', 'divider', 'arrow'].includes(b.shape) ? b.shape : 'box';
  return out;
}

// ── Results on the page ──

/**
 * The results of a panel, flat: one entry per estimated quantity
 * ({ op, step, column, series, key, value, stderr, unit }). Tables and
 * curves are left out: a key number is one value.
 */
export function flattenResults(results = [], seriesOf = (c) => (c === null || c === undefined ? '' : `Col ${c}`)) {
  const out = [];
  for (const r of results) {
    const values = r?.result?.values || {};
    for (const [key, v] of Object.entries(values)) {
      const est = v && typeof v === 'object' && !Array.isArray(v) && Number.isFinite(v.value) ? v : (Number.isFinite(v) ? { value: v } : null);
      if (!est) continue;
      out.push({ op: r.op, step: r.step, column: r.column ?? null, series: seriesOf(r.column), key, value: est.value, stderr: Number.isFinite(est.stderr) ? est.stderr : null, unit: est.unit || null });
    }
  }
  return out;
}

/** A value with its standard error, as the Results panel writes it (services/numberFormat.js). */
export function formatEstimate(value, stderr = null) {
  return formatNumber(value, stderr);
}

/**
 * The tables among a panel's results (peaks, a fit's components…), each
 * { op, step, column, series, key, columns, rows } with rows as objects.
 */
export function resultTables(results = [], seriesOf = (c) => (c === null || c === undefined ? '' : `Col ${c}`)) {
  const out = [];
  const cellOk = (v) => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' || isEstimate(v);
  for (const r of results) {
    for (const [key, v] of Object.entries(r?.result?.values || {})) {
      if (!Array.isArray(v) || !v.length || !isObj(v[0])) continue;
      const columns = [];
      for (const row of v) for (const [c, x] of Object.entries(row)) if (cellOk(x) && !columns.includes(c)) columns.push(c);
      if (!columns.length) continue;
      // A column with its twin `<name>_se` (or `<name>_stderr`): one value ± its error.
      const twin = (c) => [`${c}_se`, `${c}_stderr`].find((q) => columns.includes(q));
      const paired = new Set(columns.filter((c) => twin(c) && v.some((row) => typeof row[c] === 'number')).map(twin));
      const rows = v.map((row) => Object.fromEntries(columns.filter((c) => !paired.has(c) && cellOk(row[c])).map((c) => {
        if (isEstimate(row[c])) return [c, { value: row[c].value, stderr: row[c].stderr, unit: row[c].unit || null }];
        const tw = twin(c);
        if (tw && paired.has(tw) && typeof row[c] === 'number') return [c, { value: row[c], stderr: Number.isFinite(row[tw]) ? row[tw] : null, unit: null }];
        return [c, row[c]];
      })));
      for (const q of paired) columns.splice(columns.indexOf(q), 1);
      out.push({ op: r.op, step: r.step, column: r.column ?? null, series: seriesOf(r.column), key, columns, rows, xUnit: r.result.xUnit || null });
    }
  }
  return out;
}

/** The table a table block is bound to (from: { panel, op, key, series }), or null. */
export function boundTable(from, panelTables = []) {
  if (!isObj(from) || !from.key) return null;
  const list = panelTables[Math.max(1, Math.round(Number(from.panel) || 1)) - 1] || [];
  return list.find((r) => r.key === from.key && (!from.op || r.op === from.op) && (!from.series || r.series === from.series)) || null;
}

/**
 * The cells of a table block: { header, rows, more } (strings). Bound to a
 * result table: its chosen columns (default the first four) and up to
 * max_rows rows; typed: `text`, one row per line, cells split by | or a
 * tab, the first line the header.
 */
export function tableCells(b, { panelTables = [], label = (k) => k } = {}) {
  if (isObj(b.from)) {
    const tb = boundTable(b.from, panelTables);
    if (!tb) return null;
    const cols = (Array.isArray(b.columns) && b.columns.length ? b.columns.filter((c) => tb.columns.includes(c)) : tb.columns.slice(0, 4));
    // Positions along X (a peak's x, its bases, a band's centre) in the X unit.
    const X_COLS = new Set(['x', 'left_base', 'right_base', 'center', 'centre', 'position']);
    const unitOf = (c) => { const e = tb.rows.find((r) => isEstimate(r[c]) && r[c].unit); return e ? unitSymbol(e[c].unit) : (X_COLS.has(c) && tb.xUnit ? unitSymbol(tb.xUnit) : ''); };
    const header = cols.map((c) => { const u = unitOf(c); return `${label(c)}${u ? ` (${u})` : ''}`; });
    const max = Math.max(1, Math.round(finite(b.max_rows, 12)));
    const cell = (v) => (isEstimate(v) ? formatNumber(v.value, v.stderr) : typeof v === 'number' ? formatNumber(v) : v === undefined || v === null ? '' : String(v));
    return { header, rows: tb.rows.slice(0, max).map((r) => cols.map((c) => cell(r[c]))), more: Math.max(0, tb.rows.length - max) };
  }
  const lines = String(b.text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s*[|\t]\s*/));
  if (!lines.length) return { header: [], rows: [], more: 0 };
  return { header: lines[0], rows: lines.slice(1), more: 0 };
}

/** The result a key block is bound to (from: { panel, op, key, series }), or null. */
export function boundResult(from, panelResults = []) {
  if (!from || typeof from !== 'object' || !from.key) return null;
  const list = panelResults[Math.max(1, Math.round(Number(from.panel) || 1)) - 1] || [];
  const hits = list.filter((r) => r.key === from.key && (!from.op || r.op === from.op) && (!from.series || r.series === from.series));
  return hits[0] || null;
}

// ── Geometry ──

/** The page's areas, in mm from the trim's top-left corner. */
export function pageAreas(page, contentHeight = null) {
  const H = page.height ?? contentHeight ?? page.width * 0.75;
  const [mt, mr, mb, ml] = page.margin;
  return {
    trim: { x: 0, y: 0, w: page.width, h: H },
    content: { x: ml, y: mt, w: Math.max(1, page.width - ml - mr), h: Math.max(1, H - mt - mb) },
    safe: { x: page.safe, y: page.safe, w: page.width - 2 * page.safe, h: H - 2 * page.safe },
  };
}

/** The box (mm) of a block: its grid cells, or its own box. */
export function blockBox(block, page, areas = pageAreas(page)) {
  if (block.box) { const [x, y, w, h] = block.box; return { x, y, w: Math.max(0, w), h: Math.max(0, h) }; }
  const { columns, rows, gutter } = page.grid;
  const c = areas.content;
  const cw = (c.w - (columns - 1) * gutter) / columns;
  const rh = (c.h - (rows - 1) * gutter) / rows;
  const col = Math.min(block.at.col, columns), row = Math.min(block.at.row, rows);
  const cols = Math.min(block.at.cols, columns - col + 1), rws = Math.min(block.at.rows, rows - row + 1);
  return {
    x: c.x + (col - 1) * (cw + gutter),
    y: c.y + (row - 1) * (rh + gutter),
    w: cols * cw + (cols - 1) * gutter,
    h: rws * rh + (rws - 1) * gutter,
  };
}

/** The grid cell (1-based) nearest to a point in mm: for snapping a block dragged on the page. */
export function snapToGrid(x, y, page, areas = pageAreas(page)) {
  const { columns, rows, gutter } = page.grid;
  const c = areas.content;
  const cw = (c.w - (columns - 1) * gutter) / columns;
  const rh = (c.h - (rows - 1) * gutter) / rows;
  return {
    col: clamp(Math.round((x - c.x) / (cw + gutter)) + 1, 1, columns),
    row: clamp(Math.round((y - c.y) / (rh + gutter)) + 1, 1, rows),
  };
}

// ── Text ──

const defaultMeasure = (text, sizePx) => String(text).length * sizePx * 0.55;

/**
 * The lines of a text block at a size (px): paragraphs part at blank
 * lines; "- " or "• " starts a bullet (its lines indented).
 */
export function layoutText(text, widthPx, sizePx, leading, measure = defaultMeasure, bold = false) {
  const m = bold ? (s, z) => measure(s, z) * 1.06 : measure;
  const lines = [];
  const indent = sizePx * 1.1;
  const paras = String(text).replace(/\r/g, '').split(/\n\s*\n/);
  let rawIndex = 0;
  paras.forEach((para, pi) => {
    for (const raw of para.split('\n')) {
      // "- " a bullet; "1. " or "1) " a numbered item (its number kept).
      const numbered = /^\s*(\d+)[.)]\s+/.exec(raw);
      const bullet = !numbered && /^\s*[-•]\s+/.test(raw);
      const body = bullet ? raw.replace(/^\s*[-•]\s+/, '') : numbered ? raw.slice(numbered[0].length) : raw;
      const ind = bullet || numbered ? indent * (numbered ? 1.3 : 1) : 0;
      const wrapped = wrapText(body, Math.max(10, widthPx - ind), sizePx, m);
      wrapped.forEach((l, i) => lines.push({ text: l, bullet: bullet && i === 0, number: numbered && i === 0 ? numbered[1] : null, indent: ind, para: pi, raw: rawIndex, first: i === 0, item: bullet ? '- ' : numbered ? `${numbered[1]}. ` : '' }));
      rawIndex++;
    }
    if (pi < paras.length - 1) lines.push({ text: '', gap: true });
  });
  const lineH = sizePx * leading;
  const height = lines.reduce((s, l) => s + (l.gap ? lineH * 0.5 : lineH), 0);
  const width = Math.max(0, ...lines.map((l) => l.indent + m(plainText(l.text), sizePx)));
  return { lines, lineH, height, width };
}

// ── Authors ──

/** An ORCID iD written right: 0000-0000-0000-000X with its check digit (ISO 7064 11-2). */
export function orcidValid(id) {
  const m = /^(\d{4})-(\d{4})-(\d{4})-(\d{3}[\dX])$/.exec(String(id || '').trim().replace(/^https?:\/\/orcid\.org\//, ''));
  if (!m) return false;
  const d = (m[1] + m[2] + m[3] + m[4]).split('');
  let total = 0;
  for (const c of d.slice(0, 15)) total = (total + Number(c)) * 2;
  const r = (12 - (total % 11)) % 11;
  return d[15] === (r === 10 ? 'X' : String(r));
}

/**
 * An authors block as two texts in our markup: the names with their
 * affiliation numbers (and * for the contact), and the affiliations,
 * the contact and the ORCID iDs, one per line.
 *   authors: [{ name, affiliations: [1, 2] | "1,2", orcid, corresponding }]
 *   affiliations: ["Institution, city", …]; contact: "who@where"
 */
export function authorsText(b) {
  const list = (Array.isArray(b.authors) ? b.authors : []).filter((a) => isObj(a) && String(a.name || '').trim());
  const affs = (Array.isArray(b.affiliations) ? b.affiliations : String(b.affiliations || '').split('\n')).map((a) => String(a).trim()).filter(Boolean);
  const nums = (a) => (Array.isArray(a.affiliations) ? a.affiliations : String(a.affiliations ?? '').split(/[,\s]+/)).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= affs.length);
  const one = affs.length === 1;
  const names = list.map((a) => {
    const marks = [...(one ? [] : nums(a)), ...(a.corresponding ? ['*'] : [])];
    return `${String(a.name).trim()}${marks.length ? `^{${marks.join(',')}}` : ''}`;
  }).join(', ');
  const lines = affs.map((a, i) => (one ? a : `^{${i + 1}}${a}`));
  if (b.contact) lines.push(`^{*}${String(b.contact).trim()}`);
  const orcids = list.filter((a) => a.orcid && b.show_orcid !== false).map((a) => `${String(a.name).trim()}: ${String(a.orcid).trim().replace(/^https?:\/\/orcid\.org\//, '')}`);
  if (orcids.length) lines.push(`ORCID · ${orcids.join(' · ')}`);
  return { names, affiliations: lines.join('\n'), bad: list.filter((a) => a.orcid && !orcidValid(a.orcid)).map((a) => String(a.name).trim()) };
}

/**
 * What is left of a text after its first `n` lines (for text that flows
 * on into the next block): the rest of the cut line, then the following
 * lines and paragraphs, in the same markup.
 */
export function textAfterLines(lay, n) {
  const rest = lay.lines.slice(n).filter((l) => !l.gap);
  if (!rest.length) return '';
  const out = [];
  let cur = null;
  for (const l of rest) {
    if (!cur || l.para !== cur.para || l.raw !== cur.raw) {
      if (cur) out.push(cur);
      cur = { para: l.para, raw: l.raw, text: (l.first ? l.item : '') + l.text };
    } else cur.text += ` ${l.text}`;
  }
  out.push(cur);
  return out.map((q, k) => (k && q.para !== out[k - 1].para ? `\n${q.text}` : q.text)).join('\n');
}

/** Relative luminance (WCAG) of #rrggbb. */
export function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
/** Contrast ratio (WCAG) of two #rrggbb colours. */
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ── Tiles: a big page on home-printer sheets ──

/**
 * How a page (mm) is printed on sheets (A4 or Letter) to tape together:
 * each sheet leaves `margin` unprinted (printers do not reach the edge)
 * and repeats `overlap` of its neighbour, to glue over. The orientation
 * that needs fewer sheets is taken. Labels: rows A, B…, columns 1, 2…
 * → { sheet: [w, h], cols, rows, cell: [w, h], tiles: [{ row, col, label, x, y, w, h }] } (mm)
 */
export function tilePlan(pageW, pageH, { sheet = 'a4', margin = 8, overlap = 10 } = {}) {
  const base = sheet === 'letter' ? [215.9, 279.4] : [210, 297];
  const plan = (sw, sh) => {
    const cw = sw - 2 * margin, ch = sh - 2 * margin;
    const step = [cw - overlap, ch - overlap];
    const cols = Math.max(1, Math.ceil((pageW - overlap) / step[0] - 1e-9));
    const rows = Math.max(1, Math.ceil((pageH - overlap) / step[1] - 1e-9));
    return { sheet: [sw, sh], cell: [cw, ch], step, cols, rows };
  };
  const p = [plan(base[0], base[1]), plan(base[1], base[0])].sort((a, b) => a.cols * a.rows - b.cols * b.rows)[0];
  const tiles = [];
  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      tiles.push({ row: r, col: c, label: `${String.fromCharCode(65 + (r % 26))}${c + 1}`, x: c * p.step[0], y: r * p.step[1], w: p.cell[0], h: p.cell[1] });
    }
  }
  return { sheet: p.sheet, margin, overlap, cols: p.cols, rows: p.rows, cell: p.cell, tiles };
}

// ── References ──

/**
 * The page with its citations resolved: \cite{key} in texts and captions
 * becomes [n], numbered by first use (blocks in their order), and each
 * references block becomes the list as a caption text. Returns
 * { page, problems } (problems by block index).
 */
export function withReferences(page) {
  const refsAt = page.blocks.findIndex((b) => b.type === 'references');
  const cites = page.blocks.some((b) => /\\cite/.test(`${b.text || ''}${b.caption || ''}`));
  if (refsAt < 0 && !cites) return { page, problems: [] };
  const problems = [];
  const refs = refsAt >= 0 ? page.blocks[refsAt] : null;
  const { entries, problems: bibProblems } = parseBibtex(refs?.bibtex || '');
  for (const q of bibProblems) problems.push({ block: refsAt, code: 'PAGE_BIB_PROBLEM', params: { key: q.key || '' }, severity: 'warn' });
  const known = new Map(entries.map((e) => [e.key, e]));
  const cited = citeOrder(page.blocks.map((b) => `${b.text || ''} ${b.caption || ''}`)).filter((k) => known.has(k));
  const listed = refs?.only_cited === false ? [...cited, ...entries.map((e) => e.key).filter((k) => !cited.includes(k))] : cited;
  const numberOf = (key) => (listed.includes(key) ? listed.indexOf(key) + 1 : null);
  const blocks = page.blocks.map((b, i) => {
    if (b.type === 'references') {
      if (i !== refsAt) return b;
      const style = REFERENCE_STYLES.includes(b.style) ? b.style : 'acs';
      for (const e of entries) if (!cited.includes(e.key) && b.only_cited !== false) problems.push({ block: i, code: 'PAGE_REF_UNCITED', params: { key: e.key }, severity: 'info' });
      const lines = listed.map((key, n) => `[${n + 1}] ${formatReference(known.get(key), style)}`);
      const head = b.heading ? `\\textbf{${b.heading}}\n` : '';
      return { ...b, type: 'text', refStyle: style, style: 'caption', text: head + lines.join('\n'), fit: b.fit === 'warn' ? 'warn' : 'shrink', align: 'left', valign: 'top', isReferences: true };
    }
    const out = { ...b };
    for (const f of ['text', 'caption']) {
      if (typeof b[f] !== 'string' || !/\\cite/.test(b[f])) continue;
      for (const k of citeOrder([b[f]])) if (!known.has(k)) problems.push({ block: i, code: 'PAGE_CITE_UNKNOWN', params: { key: k }, severity: 'warn' });
      out[f] = replaceCites(b[f], numberOf);
    }
    return out;
  });
  return { page: { ...page, blocks }, problems };
}

// ── Drawing ──

// The page's fonts: the same files on screen and in the PDF (assets/fonts/pdf/).
const FONTS = {
  sans: "'Inter', Arimo, Arial, sans-serif",
  serif: "'Source Serif 4', Tinos, Georgia, serif",
  arial: "Arimo, Arial, 'Liberation Sans', Helvetica, sans-serif",
  times: "Tinos, 'Times New Roman', 'Liberation Serif', serif",
  cm: "'CMU Serif', 'Latin Modern Roman', 'Computer Modern', serif",
};
export const PAGE_FONTS = Object.keys(FONTS);
/** The CSS font list of a page font. */
export const pageFontStack = (f) => FONTS[f] || FONTS.sans;

/**
 * The page as SVG, with what the checks found.
 * ctx:
 *   panels    [svg string]   the figure's panels, drawn (a block `panel: k` takes the k-th)
 *   mosaic    svg string     the panels laid out (a block `mosaic`)
 *   images    { name: { href, width, height } }   pictures of the folder, by file name
 *   qr        (url) => { d, size }   the QR's path (services/qr.js), or null
 *   panelResults  [[flattenResults…]]   each panel's results, for key blocks bound to them
 *   panelTables   [[resultTables…]]     each panel's result tables, for table blocks
 *   label     (key) => text          a result's name (table headers)
 *   moreRows  (n) => text            "and n more" under a cut table
 *   measure   (text, px) => width
 *   fontStack (font) => CSS font-family
 *   contentHeight  mm, for a page whose height is free (a journal figure)
 *   editing   true: the grid, the safe area and each block's outline, for the canvas
 */
export function renderPage(rawPage, ctx = {}) {
  const cited = withReferences(rawPage?.resolved ? rawPage : resolvePage(rawPage));
  const page = cited.page;
  const measure = ctx.measure || defaultMeasure;
  const font = (ctx.fontStack ? ctx.fontStack(page.theme.font) : FONTS[page.theme.font]) || FONTS.sans;
  const areas = pageAreas(page, ctx.contentHeight);
  const { trim } = areas;
  const k = MM_TO_PX;
  const bleed = page.bleed;
  const marks = page.cropMarks ? Math.max(6, bleed + 4) : 0;
  const off = Math.max(bleed, marks);
  const W = (trim.w + 2 * off) * k, H = (trim.h + 2 * off) * k;
  const X = (mm) => (mm + off) * k, Y = X, L = (mm) => mm * k;
  const ptPx = (pt) => pt * 96 / 72;
  // The citations' problems, on their blocks.
  const problems = cited.problems.map((q) => ({ ...q, id: page.blocks[q.block]?.id }));
  const defs = [];
  const out = [];
  const short = Math.min(trim.w, trim.h);
  const minPt = minReadablePt(short);
  // A figure's labels are read up close, after the title and the text: three quarters of it.
  const minPanelPt = Math.max(6, Math.round(minPt * 0.75));
  // The smallest text on the page (pt at print size), for the stage's bar.
  let smallestPt = Infinity;
  const seen = (v) => { if (Number.isFinite(v) && v > 0) smallestPt = Math.min(smallestPt, v); };

  // Background, out to the bleed.
  const bg = page.background;
  const bx = X(-bleed), by = Y(-bleed), bw = L(trim.w + 2 * bleed), bh = L(trim.h + 2 * bleed);
  if (bg.from) {
    const a = (bg.angle * Math.PI) / 180;
    defs.push(`<linearGradient id="pg-bg" x1="${num(0.5 - Math.cos(a) / 2)}" y1="${num(0.5 - Math.sin(a) / 2)}" x2="${num(0.5 + Math.cos(a) / 2)}" y2="${num(0.5 + Math.sin(a) / 2)}"><stop offset="0" stop-color="${bg.from}"/><stop offset="1" stop-color="${bg.to}"/></linearGradient>`);
    out.push(`<rect x="${num(bx)}" y="${num(by)}" width="${num(bw)}" height="${num(bh)}" fill="url(#pg-bg)"/>`);
  } else {
    out.push(`<rect x="${num(bx)}" y="${num(by)}" width="${num(bw)}" height="${num(bh)}" fill="${bg.color}"/>`);
    if (bg.picture) {
      const im = ctx.images?.[bg.picture] || (/^data:image\//.test(bg.picture) ? { href: bg.picture } : null);
      if (im) out.push(`<image x="${num(bx)}" y="${num(by)}" width="${num(bw)}" height="${num(bh)}" href="${esc(im.href)}" preserveAspectRatio="${bg.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}"${bg.opacity < 1 ? ` opacity="${num(bg.opacity)}"` : ''}/>`);
    }
  }
  const pageColor = bg.from || bg.color || '#ffffff';

  if (ctx.editing) {
    const c = areas.content;
    const { columns, rows, gutter } = page.grid;
    const cw = (c.w - (columns - 1) * gutter) / columns;
    const rh = (c.h - (rows - 1) * gutter) / rows;
    const g = [];
    for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
      g.push(`<rect x="${num(X(c.x + i * (cw + gutter)))}" y="${num(Y(c.y + j * (rh + gutter)))}" width="${num(L(cw))}" height="${num(L(rh))}"/>`);
    }
    out.push(`<g class="page-grid" fill="#2f6fde" fill-opacity="0.05" stroke="#2f6fde" stroke-opacity="0.25" stroke-width="1">${g.join('')}</g>`);
    // The baseline grid: the body text's line spacing, to line text up across columns.
    if (ctx.baseline) {
      const step = (page.theme.styles.body.size * page.theme.styles.body.leading * 25.4) / 72;
      const c = areas.content, ls = [];
      for (let y = c.y + step; y < c.y + c.h; y += step) ls.push(`<line x1="${num(X(c.x))}" y1="${num(Y(y))}" x2="${num(X(c.x + c.w))}" y2="${num(Y(y))}"/>`);
      out.push(`<g class="page-baseline" stroke="#e8590c" stroke-opacity="0.25" stroke-width="0.6">${ls.join('')}</g>`);
    }
    out.push(`<rect class="page-safe" x="${num(X(areas.safe.x))}" y="${num(Y(areas.safe.y))}" width="${num(L(areas.safe.w))}" height="${num(L(areas.safe.h))}" fill="none" stroke="#d9480f" stroke-width="1" stroke-dasharray="6 4"/>`);
  }

  // Text that flows on (next: id): each block of a chain keeps the lines
  // that fit at its size, the rest goes to the next one; the last warns.
  const flowed = new Map();
  const targets = new Set(page.blocks.filter((b) => b.type === 'text' && b.next).map((b) => b.next));
  for (const start of page.blocks.filter((b) => b.type === 'text' && b.next && !targets.has(b.id))) {
    let b = start, text = b.text;
    const seen = new Set();
    while (b && b.type === 'text' && !seen.has(b.id)) {
      seen.add(b.id);
      const st = page.theme.styles[b.style];
      const box = blockBox(b, page, areas);
      const w = Math.max(0, box.w - 2 * b.padding) * k, hh = Math.max(0, box.h - 2 * b.padding) * k;
      const pt = clamp(finite(b.size, st.size), 3, 400);
      const nxt = b.next ? page.blocks.find((q) => q.id === b.next && q.type === 'text') : null;
      if (!nxt) { flowed.set(b.id, { text, last: true }); break; }
      const lay = layoutText(text, w, pt * 96 / 72, st.leading, measure, (b.weight || st.weight) === 'bold');
      let n = 0, used = 0;
      for (const ln of lay.lines) { const dh = ln.gap ? lay.lineH * 0.5 : lay.lineH; if (used + dh > hh + 0.5) break; used += dh; n++; }
      const kept = lay.lines.slice(0, n);
      flowed.set(b.id, { text: kept.length ? textAfterLines({ lines: kept }, 0) : '', last: false });
      text = textAfterLines(lay, n);
      b = nxt;
    }
  }

  const boxes = [];
  const order = [...page.blocks.keys()].sort((a, b) => (page.blocks[b].behind ? 1 : 0) - (page.blocks[a].behind ? 1 : 0));
  for (const i of order) {
    const b = page.blocks[i];
    const box = blockBox(b, page, areas);
    boxes[i] = box;
    const say = (code, params = {}, severity = 'warn', fix = null) => problems.push({ code, block: i, id: b.id, params, severity, ...(fix ? { fix } : {}) });
    const g = [];
    const inner = { x: box.x + b.padding, y: box.y + b.padding, w: Math.max(0, box.w - 2 * b.padding), h: Math.max(0, box.h - 2 * b.padding) };
    const fill = b.background || null;
    if (fill || b.border) {
      g.push(`<rect x="${num(X(box.x))}" y="${num(Y(box.y))}" width="${num(L(box.w))}" height="${num(L(box.h))}"${b.radius ? ` rx="${num(L(b.radius))}"` : ''} fill="${fill || 'none'}"${b.border ? ` stroke="${b.border}" stroke-width="${num(L(finite(b.border_width, 0.5)))}"` : ''}/>`);
    }
    const under = fill || pageColor;

    if (b.type === 'text' && flowed.has(b.id)) {
      // Part of a chain: its share of the text; only the last one shrinks or warns.
      const f = flowed.get(b.id);
      b.text = f.text;
      if (!f.last) b.fit = 'flow';
    }
    if (b.type === 'text') {
      const st = page.theme.styles[b.style];
      const color = HEX.test(b.color || '') ? b.color : st.color || (b.style === 'title' || b.style === 'heading' ? page.theme.accent : page.theme.text);
      let pt = clamp(finite(b.size, st.size), 3, 400);
      const bold = (b.weight || st.weight) === 'bold';
      let lay = layoutText(b.text, L(inner.w), ptPx(pt), st.leading, measure, bold);
      if (lay.height > L(inner.h) + 0.5 && b.fit === 'shrink') {
        // The largest size that fits, down to the smallest that reads.
        let lo = 3, hi = pt;
        for (let it = 0; it < 18; it++) {
          const mid = (lo + hi) / 2;
          if (layoutText(b.text, L(inner.w), ptPx(mid), st.leading, measure, bold).height <= L(inner.h)) lo = mid; else hi = mid;
        }
        pt = Math.floor(lo * 2) / 2;
        lay = layoutText(b.text, L(inner.w), ptPx(pt), st.leading, measure, bold);
      }
      if (lay.height > L(inner.h) + 0.5 && b.fit !== 'flow') say('PAGE_TEXT_OVERFLOW', { needed: Math.round((lay.height / k) + 2 * b.padding), height: Math.round(box.h) }, 'warn', { fit: 'shrink' });
      seen(b.text.trim() ? pt : null); if (b.text.trim() && pt < minPt) say('PAGE_TEXT_SMALL', { size: pt, min: minPt }, 'warn', { size: minPt });
      if (b.text.trim() && contrast(color, under) < (pt >= 18 || (bold && pt >= 14) ? 3 : 4.5)) say('PAGE_LOW_CONTRAST', { ratio: Math.round(contrast(color, under) * 10) / 10 });
      const sizePx = ptPx(pt);
      const anchor = b.align === 'center' ? 'middle' : b.align === 'right' ? 'end' : 'start';
      const tx = b.align === 'center' ? inner.x + inner.w / 2 : b.align === 'right' ? inner.x + inner.w : inner.x;
      const top = b.valign === 'middle' ? inner.y + (inner.h - lay.height / k) / 2 : b.valign === 'bottom' ? inner.y + inner.h - lay.height / k : inner.y;
      let yy = Y(top);
      const t = [];
      for (const ln of lay.lines) {
        if (ln.gap) { yy += lay.lineH * 0.5; continue; }
        const base = yy + sizePx * 0.92;
        if (ln.bullet) t.push(`<circle cx="${num(X(inner.x) + sizePx * 0.35)}" cy="${num(base - sizePx * 0.33)}" r="${num(sizePx * 0.16)}" fill="${page.theme.accent}"/>`);
        if (ln.number) t.push(`<text x="${num(X(inner.x))}" y="${num(base)}" font-size="${num(sizePx)}px" font-family="${esc(font)}" font-weight="bold" fill="${page.theme.accent}">${esc(ln.number)}.</text>`);
        const x = anchor === 'start' ? X(tx) + ln.indent : X(tx);
        if (ln.text) t.push(`<text x="${num(x)}" y="${num(base)}" text-anchor="${anchor}" font-size="${num(sizePx)}px" font-family="${esc(font)}" fill="${color}"${bold ? ' font-weight="bold"' : ''}${st.italic ? ' font-style="italic"' : ''}>${richTextMarkup(ln.text, { subscripts: true })}</text>`);
        yy += lay.lineH;
      }
      g.push(t.join(''));
    } else if (b.type === 'equation') {
      // One line of mathematics, centred, in Computer Modern; as large as fits.
      const tex = String(b.tex || '').trim();
      if (tex) {
        let pt = clamp(finite(b.size, page.theme.styles.body.size * 1.3), 3, 400);
        const w = measure(plainText(tex), ptPx(pt)) * 1.08;
        if (w > L(inner.w)) pt *= L(inner.w) / w;
        if (ptPx(pt) * 1.3 > L(inner.h)) pt = L(inner.h) / 1.3 / (96 / 72);
        seen(pt); if (pt < minPt) say('PAGE_TEXT_SMALL', { size: Math.round(pt * 10) / 10, min: minPt });
        const color = HEX.test(b.color || '') ? b.color : page.theme.text;
        g.push(`<text x="${num(X(inner.x + inner.w / 2))}" y="${num(Y(inner.y + inner.h / 2) + ptPx(pt) * 0.33)}" text-anchor="middle" font-size="${num(ptPx(pt))}px" font-family="${esc(FONTS.cm)}" fill="${color}">${richTextMarkup(tex, { subscripts: true })}</text>`);
      } else say('PAGE_EQUATION_EMPTY', {}, 'info');
    } else if (b.type === 'structure') {
      // A molecule from its SMILES, drawn by the same code as the notes (ctx.structure).
      const cap = b.caption ? String(b.caption) : '';
      const capPx = ptPx(page.theme.styles.caption.size);
      const ph = Math.max(0, L(inner.h) - (cap ? capPx * 1.6 : 0));
      const mol = b.smiles && ctx.structure ? ctx.structure(String(b.smiles), L(inner.w), ph, HEX.test(b.color || '') ? b.color : page.theme.text) : null;
      if (mol) g.push(`<g transform="translate(${num(X(inner.x))} ${num(Y(inner.y))})">${mol}</g>`);
      else say(b.smiles ? 'PAGE_STRUCTURE_BAD' : 'PAGE_STRUCTURE_EMPTY', { smiles: b.smiles || '' }, b.smiles ? 'error' : 'info');
      if (cap) g.push(`<text x="${num(X(inner.x + inner.w / 2))}" y="${num(Y(inner.y) + ph + capPx * 1.2)}" text-anchor="middle" font-size="${num(capPx)}px" font-family="${esc(font)}" fill="${page.theme.text}">${richTextMarkup(cap, { subscripts: true })}</text>`);
    } else if (b.type === 'authors') {
      // The names over their affiliations; both shrink together to fit.
      const at = authorsText(b);
      for (const who of at.bad) say('PAGE_ORCID_INVALID', { name: who });
      const st = page.theme.styles.body, cap = page.theme.styles.caption;
      const ratio = cap.size / st.size;
      const color = HEX.test(b.color || '') ? b.color : page.theme.text;
      const anchor = b.align === 'center' ? 'middle' : b.align === 'right' ? 'end' : 'start';
      const tx = b.align === 'center' ? inner.x + inner.w / 2 : b.align === 'right' ? inner.x + inner.w : inner.x;
      const lays = (pt) => {
        const n = layoutText(at.names, L(inner.w), ptPx(pt), st.leading, measure, true);
        const a = at.affiliations ? layoutText(at.affiliations, L(inner.w), ptPx(pt * ratio), cap.leading, measure) : { lines: [], height: 0, lineH: 0 };
        return { n, a, height: n.height + (a.height ? a.height + ptPx(pt) * 0.4 : 0) };
      };
      let pt = clamp(finite(b.size, st.size), 3, 400);
      let lay = lays(pt);
      if (lay.height > L(inner.h) + 0.5) {
        let lo = 3, hi = pt;
        for (let it = 0; it < 18; it++) { const mid = (lo + hi) / 2; if (lays(mid).height <= L(inner.h)) lo = mid; else hi = mid; }
        pt = Math.floor(lo * 2) / 2;
        lay = lays(pt);
      }
      if (lay.height > L(inner.h) + 0.5) say('PAGE_TEXT_OVERFLOW', { needed: Math.round(lay.height / k + 2 * b.padding), height: Math.round(box.h) });
      seen(at.affiliations ? pt * ratio : at.names ? pt : null); if (at.affiliations && pt * ratio < minPt * 0.75) say('PAGE_TEXT_SMALL', { size: Math.round(pt * ratio * 10) / 10, min: Math.round(minPt * 0.75) });
      else if (at.names && pt < minPt) say('PAGE_TEXT_SMALL', { size: pt, min: minPt });
      if (!at.names) say('PAGE_AUTHORS_EMPTY', {}, 'info');
      let yy = Y(inner.y);
      const put = (ly, sizePx, bold) => {
        for (const ln of ly.lines) {
          if (ln.gap) { yy += ly.lineH * 0.5; continue; }
          if (ln.text) g.push(`<text x="${num(X(tx))}" y="${num(yy + sizePx * 0.92)}" text-anchor="${anchor}" font-size="${num(sizePx)}px" font-family="${esc(font)}" fill="${color}"${bold ? ' font-weight="bold"' : ''}>${richTextMarkup(ln.text, { subscripts: true })}</text>`);
          yy += ly.lineH;
        }
      };
      put(lay.n, ptPx(pt), true);
      yy += ptPx(pt) * 0.4;
      put(lay.a, ptPx(pt * ratio), false);
    } else if (b.type === 'picture') {
      const im = ctx.images?.[b.src] || (/^data:image\//.test(b.href || '') ? { href: b.href } : null);
      const cap = b.caption ? String(b.caption) : '';
      const capPt = page.theme.styles.caption.size;
      const capH = cap ? (ptPx(capPt) * 1.4 * Math.max(1, layoutText(cap, L(inner.w), ptPx(capPt), 1.3, measure).lines.length)) / k : 0;
      const ph = Math.max(0, inner.h - capH);
      if (im) {
        const asp0 = im.width > 0 && im.height > 0 ? im.width / im.height : im.aspect > 0 ? im.aspect : null;
        // Cropped: a window on the picture (fractions cut off left, top, right, bottom).
        const cr = Array.isArray(b.crop) && b.crop.length === 4 && asp0 ? b.crop.map((v) => clamp(finite(v, 0), 0, 0.95)) : null;
        const keepW = cr ? Math.max(0.05, 1 - cr[0] - cr[2]) : 1, keepH = cr ? Math.max(0.05, 1 - cr[1] - cr[3]) : 1;
        const asp = asp0 ? (asp0 * keepW) / keepH : null;
        if (cr) {
          const iw = 1000 * asp0, ih = 1000;
          g.push(`<svg x="${num(X(inner.x))}" y="${num(Y(inner.y))}" width="${num(L(inner.w))}" height="${num(L(ph))}" viewBox="${num(cr[0] * iw)} ${num(cr[1] * ih)} ${num(keepW * iw)} ${num(keepH * ih)}" preserveAspectRatio="${b.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}" overflow="hidden"><image width="${num(iw)}" height="${num(ih)}" href="${esc(im.href)}" preserveAspectRatio="none"/></svg>`);
        } else {
          g.push(`<image x="${num(X(inner.x))}" y="${num(Y(inner.y))}" width="${num(L(inner.w))}" height="${num(L(ph))}" href="${esc(im.href)}" preserveAspectRatio="${b.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}"/>`);
        }
        // Where the picture really is in its box (contain: centred, letterboxed).
        let shown = { x: inner.x, y: inner.y, w: inner.w, h: ph };
        if (asp && b.fit !== 'cover') { const w = Math.min(inner.w, ph * asp), h2 = w / asp; shown = { x: inner.x + (inner.w - w) / 2, y: inner.y + (ph - h2) / 2, w, h: h2 }; }
        // A scale bar for a micrograph: `length` units, the picture having `pixel` units per pixel.
        const sb = isObj(b.scale_bar) ? b.scale_bar : null;
        if (sb && finite(sb.length, 0) > 0 && finite(sb.pixel, 0) > 0 && im.width > 0) {
          const barMm = (sb.length / sb.pixel) * (shown.w / (im.width * keepW));
          const lPx = ptPx(page.theme.styles.label.size);
          const thick = Math.max(0.6, shown.h * 0.012);
          const bx0 = shown.x + shown.w - barMm - shown.w * 0.04, by0 = shown.y + shown.h - shown.h * 0.06;
          const ink = sb.color === 'black' ? '#000000' : '#ffffff', halo = ink === '#ffffff' ? '#000000' : '#ffffff';
          g.push(`<rect x="${num(X(bx0))}" y="${num(Y(by0 - thick))}" width="${num(L(barMm))}" height="${num(L(thick))}" fill="${ink}" stroke="${halo}" stroke-width="0.6"/>`);
          g.push(`<text x="${num(X(bx0 + barMm / 2))}" y="${num(Y(by0 - thick) - lPx * 0.35)}" text-anchor="middle" font-size="${num(lPx)}px" font-family="${esc(font)}" font-weight="bold" fill="${ink}" stroke="${halo}" stroke-width="${num(lPx * 0.12)}" paint-order="stroke">${esc(`${sb.length} ${sb.unit || 'µm'}`)}</text>`);
        }
        if (b.credit) {
          const cPx = ptPx(page.theme.styles.caption.size) * 0.8;
          g.push(`<text x="${num(X(shown.x + shown.w) - cPx * 0.4)}" y="${num(Y(shown.y + shown.h) - cPx * 0.5)}" text-anchor="end" font-size="${num(cPx)}px" font-family="${esc(font)}" fill="#ffffff" stroke="#000000" stroke-width="${num(cPx * 0.12)}" paint-order="stroke">${richTextMarkup(String(b.credit))}</text>`);
        }
        if (im.width > 0 && im.height > 0) {
          // The resolution it prints at: its pixels over the inches it takes.
          const pw = im.width * (Array.isArray(b.crop) ? Math.max(0.05, 1 - finite(b.crop[0], 0) - finite(b.crop[2], 0)) : 1);
          const phx = im.height * (Array.isArray(b.crop) ? Math.max(0.05, 1 - finite(b.crop[1], 0) - finite(b.crop[3], 0)) : 1);
          const shown = b.fit === 'cover' ? Math.max(inner.w / pw, ph / phx) : Math.min(inner.w / pw, ph / phx);
          const dpi = Math.round(25.4 / shown);
          if (dpi < 150) say('PAGE_PICTURE_DPI', { dpi, name: b.src || '' });
        }
      } else {
        say('PAGE_PICTURE_MISSING', { name: b.src || '' }, 'error');
        g.push(`<rect x="${num(X(inner.x))}" y="${num(Y(inner.y))}" width="${num(L(inner.w))}" height="${num(L(ph))}" fill="#eeeeee" stroke="#bbbbbb" stroke-dasharray="6 4"/>`);
      }
      if (!String(b.alt || '').trim()) say('PAGE_NO_ALT', { name: b.src || '' }, 'info');
      if (cap) {
        const lay = layoutText(cap, L(inner.w), ptPx(capPt), 1.3, measure);
        let yy = Y(inner.y + ph) + ptPx(capPt) * 1.1;
        for (const ln of lay.lines) {
          if (ln.text) g.push(`<text x="${num(X(inner.x))}" y="${num(yy)}" font-size="${num(ptPx(capPt))}px" font-family="${esc(font)}" fill="${page.theme.text}">${richTextMarkup(ln.text, { subscripts: true })}</text>`);
          yy += lay.lineH;
        }
        seen(capPt); if (capPt < minPt) say('PAGE_TEXT_SMALL', { size: capPt, min: minPt });
      }
    } else if (b.type === 'logos') {
      // A row of logos at one height, the space between them even; each
      // checked as a picture (dpi, missing, alt text).
      const list = (Array.isArray(b.logos) ? b.logos : []).filter((l) => isObj(l) && l.src);
      if (!list.length) say('PAGE_LOGOS_EMPTY', {}, 'info');
      const ims = list.map((l) => ({ l, im: ctx.images?.[l.src] || null }));
      const aspectOf = (im) => (im?.aspect > 0 ? im.aspect : im?.width > 0 && im?.height > 0 ? im.width / im.height : 2);
      const sumA = ims.reduce((a, q) => a + aspectOf(q.im), 0);
      const minGap = inner.w * 0.04;
      const hh = list.length ? Math.min(inner.h, (inner.w - minGap * (list.length - 1)) / Math.max(sumA, 1e-9)) : 0;
      const used = ims.reduce((a, q) => a + aspectOf(q.im) * hh, 0);
      const gap = list.length > 1 ? (inner.w - used) / (list.length - 1) : 0;
      let xx = list.length > 1 ? inner.x : inner.x + (inner.w - used) / 2;
      const yy = inner.y + (inner.h - hh) / 2;
      for (const { l, im } of ims) {
        const w = aspectOf(im) * hh;
        if (im) {
          g.push(`<image x="${num(X(xx))}" y="${num(Y(yy))}" width="${num(L(w))}" height="${num(L(hh))}" href="${esc(im.href)}" preserveAspectRatio="xMidYMid meet"/>`);
          if (im.width > 0 && im.height > 0) {
            const dpi = Math.round(25.4 / Math.min(w / im.width, hh / im.height));
            if (dpi < 150) say('PAGE_PICTURE_DPI', { dpi, name: l.src });
          }
        } else {
          say('PAGE_PICTURE_MISSING', { name: l.src }, 'error');
          g.push(`<rect x="${num(X(xx))}" y="${num(Y(yy))}" width="${num(L(w))}" height="${num(L(hh))}" fill="#eeeeee" stroke="#bbbbbb" stroke-dasharray="6 4"/>`);
        }
        if (!String(l.alt || '').trim()) say('PAGE_NO_ALT', { name: l.src }, 'info');
        xx += w + gap;
      }
    } else if (b.type === 'panel' || b.type === 'mosaic') {
      const src = b.type === 'mosaic' ? ctx.mosaic : ctx.panels?.[Math.max(1, Math.round(finite(b.panel, 1))) - 1];
      const parts = src ? svgParts(src) : null;
      if (!parts || !(parts.width > 0)) {
        say('PAGE_PANEL_MISSING', { panel: b.panel ?? '' }, 'error');
        g.push(`<rect x="${num(X(inner.x))}" y="${num(Y(inner.y))}" width="${num(L(inner.w))}" height="${num(L(inner.h))}" fill="#f3f3f3" stroke="#bbbbbb" stroke-dasharray="6 4"/>`);
      } else {
        const s = Math.min(L(inner.w) / parts.width, L(inner.h) / parts.height);
        const dx = X(inner.x) + (L(inner.w) - parts.width * s) / 2, dy = Y(inner.y) + (L(inner.h) - parts.height * s) / 2;
        g.push(`<g transform="translate(${num(dx - parts.x0 * s)} ${num(dy - parts.y0 * s)}) scale(${num(s)})">${scopeIds(parts.inner, `p${i}-`)}</g>`);
        // Drawn before its data last changed: draw it again.
        const stale = (ctx.stalePanels || []).filter((k) => (b.type === 'mosaic' ? true : k === Math.max(1, Math.round(finite(b.panel, 1))) - 1));
        if (stale.length) say('PAGE_PANEL_STALE', { panels: stale.map((k) => k + 1).join(', ') });
        // Its smallest text, at the size it prints.
        const sizes = [...src.matchAll(/font-size="([\d.]+)px"/g)].map((m) => Number(m[1])).filter((v) => v > 0);
        if (sizes.length) {
          const pt = Math.round((Math.min(...sizes) * s * 72) / 96 * 10) / 10;
          // Fix: the panel drawn again with its text this much larger.
          seen(pt); if (pt < minPanelPt) say('PAGE_PANEL_TEXT_SMALL', { size: pt, min: minPanelPt }, 'warn', { panelText: Math.ceil((minPanelPt / pt) * 1.05 * 100) / 100, panels: b.type === 'mosaic' ? 'all' : [Math.max(1, Math.round(finite(b.panel, 1))) - 1] });
        }
      }
    } else if (b.type === 'key') {
      const st = page.theme.styles.key;
      const lab = page.theme.styles.label;
      // Bound to a panel's result: its value now, with its error.
      let shownValue = b.value ?? '', unit = b.unit;
      if (b.from) {
        const r = boundResult(b.from, ctx.panelResults);
        if (r) { shownValue = formatEstimate(r.value, r.stderr); unit = b.unit || r.unit || ''; } else say('PAGE_KEY_UNBOUND', { key: b.from.key || '', panel: b.from.panel || 1 });
      }
      const value = `${shownValue}${unit ? ` ${unit}` : ''}`;
      let vPx = ptPx(finite(b.size, st.size));
      const wv = measure(plainText(value), vPx) * 1.06;
      if (wv > L(inner.w)) vPx *= L(inner.w) / wv;
      const lPx = ptPx(lab.size);
      const cx = X(inner.x + inner.w / 2);
      const blockH = (b.label ? lPx * 1.4 : 0) + vPx;
      let yy = Y(inner.y) + Math.max(0, (L(inner.h) - blockH) / 2);
      if (b.label) { g.push(`<text x="${num(cx)}" y="${num(yy + lPx)}" text-anchor="middle" font-size="${num(lPx)}px" font-family="${esc(font)}" fill="${page.theme.text}">${richTextMarkup(String(b.label), { subscripts: true })}</text>`); yy += lPx * 1.4; }
      g.push(`<text x="${num(cx)}" y="${num(yy + vPx * 0.9)}" text-anchor="middle" font-size="${num(vPx)}px" font-family="${esc(font)}" font-weight="bold" fill="${HEX.test(b.color || '') ? b.color : page.theme.accent}">${richTextMarkup(value, { subscripts: true })}</text>`);
    } else if (b.type === 'table') {
      // A table as in a paper: rules above and below the header and at the end,
      // numbers to the right; the text shrinks to fit the box (and is checked).
      const cells = tableCells(b, { panelTables: ctx.panelTables, label: ctx.label });
      if (!cells) say('PAGE_TABLE_UNBOUND', { key: b.from?.key || '', panel: b.from?.panel || 1 }, 'error');
      else if (cells.header.length || cells.rows.length) {
        const ncol = Math.max(cells.header.length, ...cells.rows.map((r) => r.length));
        const all = [cells.header, ...cells.rows];
        const numeric = Array.from({ length: ncol }, (_, c) => cells.rows.length > 0 && cells.rows.every((r) => !r[c] || /^[−\-+(]?[\d.]/.test(r[c])));
        let fPx = ptPx(finite(b.size, page.theme.styles.body.size));
        const pad = 1; // em between columns
        const widthAt = (f) => Array.from({ length: ncol }, (_, c) => Math.max(...all.map((r, k) => measure(plainText(r[c] || ''), f) * (k === 0 ? 1.08 : 1))) + pad * f);
        const nLines = all.length + (cells.more ? 1 : 0);
        const W0 = widthAt(fPx).reduce((a, v) => a + v, 0);
        const H0 = nLines * fPx * 1.5 + fPx * 0.6;
        const shrink = Math.min(1, L(inner.w) / W0, L(inner.h) / H0);
        fPx *= shrink;
        const pt = Math.round((fPx * 72) / 96 * 10) / 10;
        seen(pt); if (pt < minPt) say('PAGE_TEXT_SMALL', { size: pt, min: minPt });
        const widths = widthAt(fPx);
        const total = widths.reduce((a, v) => a + v, 0);
        let x0 = X(inner.x) + (L(inner.w) - total) / 2;
        const lineH = fPx * 1.5;
        let yy = Y(inner.y) + fPx * 0.3;
        const ink = HEX.test(b.color || '') ? b.color : page.theme.text;
        const rule = (y, w) => g.push(`<rect x="${num(x0)}" y="${num(y)}" width="${num(total)}" height="${num(w)}" fill="${ink}"/>`);
        const thick = Math.max(0.8, fPx * 0.08), thin = Math.max(0.5, fPx * 0.045);
        rule(yy, thick);
        all.forEach((r, k2) => {
          let xx = x0;
          const base = yy + lineH * 0.72;
          for (let c = 0; c < ncol; c++) {
            const txt = r[c] || '';
            const right = numeric[c]; // the header over its numbers, too
            const tx = right ? xx + widths[c] - pad * fPx / 2 : xx + pad * fPx / 2;
            if (txt) g.push(`<text x="${num(tx)}" y="${num(base)}"${right ? ' text-anchor="end"' : ''} font-size="${num(fPx)}px" font-family="${esc(font)}"${k2 === 0 ? ' font-weight="bold"' : ''} fill="${ink}">${richTextMarkup(txt, { subscripts: true })}</text>`);
            xx += widths[c];
          }
          yy += lineH;
          if (k2 === 0) rule(yy - lineH * 0.05, thin);
        });
        rule(yy + fPx * 0.1, thick);
        if (cells.more) g.push(`<text x="${num(x0)}" y="${num(yy + fPx * 1.3)}" font-size="${num(fPx * 0.85)}px" font-style="italic" font-family="${esc(font)}" fill="${ink}">${esc(ctx.moreRows ? ctx.moreRows(cells.more) : `+${cells.more}`)}</text>`);
      }
    } else if (b.type === 'qr') {
      const q = b.url && ctx.qr ? ctx.qr(String(b.url)) : null;
      const cap = b.caption ? String(b.caption) : '';
      const capPx = ptPx(page.theme.styles.caption.size);
      const side = Math.max(0, Math.min(L(inner.w), L(inner.h) - (cap ? capPx * 1.6 : 0)));
      const qx = X(inner.x) + (L(inner.w) - side) / 2, qy = Y(inner.y);
      if (q) g.push(`<g transform="translate(${num(qx)} ${num(qy)}) scale(${num(side / q.size)})"><rect width="${q.size}" height="${q.size}" fill="#fff"/><path d="${esc(q.d)}" fill="#14202B" shape-rendering="crispEdges"/></g>`);
      else say('PAGE_QR_MISSING', { url: b.url || '' }, 'error');
      if (side / k < 20) say('PAGE_QR_SMALL', { size: Math.round(side / k) });
      if (cap) g.push(`<text x="${num(X(inner.x + inner.w / 2))}" y="${num(qy + side + capPx * 1.2)}" text-anchor="middle" font-size="${num(capPx)}px" font-family="${esc(font)}" fill="${page.theme.text}">${richTextMarkup(cap)}</text>`);
    } else if (b.type === 'shape') {
      const color = HEX.test(b.color || '') ? b.color : page.theme.accent;
      const sw = L(finite(b.width, 1));
      if (b.shape === 'arrow') {
        // Across the middle of its box (or down it), the head at the end.
        const dir = ['right', 'left', 'up', 'down'].includes(b.dir) ? b.dir : 'right';
        const hz = dir === 'right' || dir === 'left';
        const [x1, y1, x2, y2] = hz ? [box.x, box.y + box.h / 2, box.x + box.w, box.y + box.h / 2] : [box.x + box.w / 2, box.y, box.x + box.w / 2, box.y + box.h];
        const [ax, ay, bx, by] = dir === 'left' || dir === 'up' ? [x2, y2, x1, y1] : [x1, y1, x2, y2];
        // The head follows the line (five widths, at least 6 px), not the box.
        const head = Math.min(Math.max(sw * 5, 6), L(hz ? box.h : box.w), L(hz ? box.w : box.h) * 0.3);
        const ux = Math.sign(bx - ax), uy = Math.sign(by - ay);
        const ex = X(bx) - ux * head, ey = Y(by) - uy * head;
        g.push(`<line x1="${num(X(ax))}" y1="${num(Y(ay))}" x2="${num(ex)}" y2="${num(ey)}" stroke="${color}" stroke-width="${num(sw)}"/>`);
        const px = -uy * head * 0.55, py = ux * head * 0.55;
        g.push(`<path d="M${num(X(bx))} ${num(Y(by))} L${num(ex + px)} ${num(ey + py)} L${num(ex - px)} ${num(ey - py)} Z" fill="${color}"/>`);
      } else if (b.shape === 'line') g.push(`<line x1="${num(X(box.x))}" y1="${num(Y(box.y))}" x2="${num(X(box.x + box.w))}" y2="${num(Y(box.y + box.h))}" stroke="${color}" stroke-width="${num(sw)}"/>`);
      else if (b.shape === 'divider') g.push(`<rect x="${num(X(box.x))}" y="${num(Y(box.y + box.h / 2) - sw / 2)}" width="${num(L(box.w))}" height="${num(sw)}" fill="${color}"/>`);
      else if (!fill && !b.border) g.push(`<rect x="${num(X(box.x))}" y="${num(Y(box.y))}" width="${num(L(box.w))}" height="${num(L(box.h))}"${b.radius ? ` rx="${num(L(b.radius))}"` : ''} fill="${color}" fill-opacity="${num(clamp(finite(b.opacity, 0.12), 0, 1))}"/>`);
    }

    // Where it sits: off the page, or across the safe area.
    const s = areas.safe;
    if (box.x < -0.01 || box.y < -0.01 || box.x + box.w > trim.w + 0.01 || box.y + box.h > trim.h + 0.01) say('PAGE_OUTSIDE_PAGE', {}, 'error', { inside: true });
    else if (!b.behind && b.type !== 'shape' && (box.x < s.x - 0.01 || box.y < s.y - 0.01 || box.x + box.w > s.x + s.w + 0.01 || box.y + box.h > s.y + s.h + 0.01)) say('PAGE_OUTSIDE_SAFE', {}, 'warn', { inside: true });

    const cls = `page-block page-block--${b.type}`;
    // A call-out: a line from this block's nearest edge to a point of another block, with a dot.
    if (isObj(b.pointer) && b.pointer.block) {
      const target = page.blocks.find((q) => q.id === b.pointer.block);
      if (target && target !== b) {
        const tb = blockBox(target, page, areas);
        const tx = tb.x + tb.w * clamp(finite(b.pointer.x, 0.5), 0, 1), ty = tb.y + tb.h * clamp(finite(b.pointer.y, 0.5), 0, 1);
        const sx = clamp(tx, box.x, box.x + box.w), sy = clamp(ty, box.y, box.y + box.h);
        const ink = HEX.test(b.pointer.color || '') ? b.pointer.color : page.theme.accent;
        const lw = L(clamp(finite(b.pointer.width, 0.5), 0.1, 10));
        g.push(`<line x1="${num(X(sx))}" y1="${num(Y(sy))}" x2="${num(X(tx))}" y2="${num(Y(ty))}" stroke="${ink}" stroke-width="${num(lw)}"/><circle cx="${num(X(tx))}" cy="${num(Y(ty))}" r="${num(Math.max(lw * 2.2, 3))}" fill="${ink}"/>`);
      } else say('PAGE_POINTER_MISSING', { block: b.pointer.block });
    }
    out.push(`<g class="${cls}" data-block="${esc(b.id)}">${g.join('')}${ctx.editing ? `<rect class="page-block__outline" x="${num(X(box.x))}" y="${num(Y(box.y))}" width="${num(L(box.w))}" height="${num(L(box.h))}" fill="transparent" stroke="#2f6fde" stroke-opacity="0.5" stroke-dasharray="4 3"/>` : ''}</g>`);
  }

  // Blocks over one another (shapes and blocks behind are meant to be under).
  const front = page.blocks.map((b, i) => i).filter((i) => !page.blocks[i].behind && page.blocks[i].type !== 'shape');
  for (let a = 0; a < front.length; a++) for (let c = a + 1; c < front.length; c++) {
    const p = boxes[front[a]], q = boxes[front[c]];
    const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
    const oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
    if (ox > 0.5 && oy > 0.5) problems.push({ code: 'PAGE_OVERLAP', block: front[c], id: page.blocks[front[c]].id, params: { other: page.blocks[front[a]].id }, severity: 'warn' });
  }

  // Crop marks: at the trim's corners, outside it, past the bleed.
  if (page.cropMarks) {
    const m = [];
    const len = L(marks - bleed - 1), gap = L(bleed + 1);
    for (const [cx, cy, sx, sy] of [[0, 0, -1, -1], [trim.w, 0, 1, -1], [0, trim.h, -1, 1], [trim.w, trim.h, 1, 1]]) {
      m.push(`<line x1="${num(X(cx) + sx * gap)}" y1="${num(Y(cy))}" x2="${num(X(cx) + sx * (gap + len))}" y2="${num(Y(cy))}"/>`);
      m.push(`<line x1="${num(X(cx))}" y1="${num(Y(cy) + sy * gap)}" x2="${num(X(cx))}" y2="${num(Y(cy) + sy * (gap + len))}"/>`);
    }
    out.push(`<g class="page-crop-marks" stroke="#000" stroke-width="0.5">${m.join('')}</g>`);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(W)} ${num(H)}" width="${num(W)}" height="${num(H)}">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${out.join('')}</svg>`;
  return { svg, width: W, height: H, problems, page, boxes, offset: off, smallestPt: Number.isFinite(smallestPt) ? Math.round(smallestPt * 10) / 10 : null, minPt };
}

/**
 * Today's poster (`poster:` of an infographic) as blocks: the title,
 * subtitle and authors on top (the logo on the right), the panels, the
 * notes as a list, the footer and the QR at the foot. On a page the size
 * of the old drawing, so it reads the same.
 */
export function posterToPage(poster, { width = 1200, height = 1500 } = {}) {
  const p = poster || {};
  const wmm = width / MM_TO_PX, hmm = height / MM_TO_PX;
  const blocks = [];
  const rows = 24;
  let row = 1;
  const add = (b, n) => { blocks.push({ ...b, at: { col: 1, row, cols: p.logo ? 3 : 4, rows: n } }); row += n; };
  if (p.title) add({ type: 'text', style: 'title', text: p.title, fit: 'shrink' }, 2);
  if (p.subtitle) add({ type: 'text', style: 'subtitle', text: p.subtitle, fit: 'shrink' }, 1);
  if (p.authors) add({ type: 'text', style: 'body', text: p.authors, fit: 'shrink' }, 1);
  if (p.logo) blocks.push({ type: 'picture', src: p.logo.name || p.logo, href: p.logo.href, at: { col: 4, row: 1, cols: 1, rows: Math.max(1, row - 1) }, alt: 'logo' });
  if (row > 1) { blocks.push({ type: 'shape', shape: 'divider', width: 1.2, at: { col: 1, row, cols: 4, rows: 1 } }); row += 1; }
  const notes = (p.notes || []).filter(Boolean);
  const foot = p.footer || p.qr ? 2 : 0;
  const noteRows = notes.length ? Math.min(6, 1 + notes.length) : 0;
  const mosaicRows = Math.max(4, rows - row + 1 - noteRows - foot);
  blocks.push({ type: 'mosaic', at: { col: 1, row, cols: 4, rows: mosaicRows } });
  row += mosaicRows;
  if (notes.length) { blocks.push({ type: 'text', style: 'body', text: notes.map((n) => `- ${n}`).join('\n'), fit: 'shrink', background: '#f2f5f8', at: { col: 1, row, cols: 4, rows: noteRows } }); row += noteRows; }
  if (p.footer) blocks.push({ type: 'text', style: 'caption', text: p.footer, fit: 'shrink', at: { col: 1, row, cols: p.qr ? 3 : 4, rows: foot } });
  if (p.qr) blocks.push({ type: 'qr', url: p.qr.url || '', caption: p.qr.caption || '', at: { col: 4, row, cols: 1, rows: foot } });
  return {
    format: 'custom', width: Math.round(wmm), height: Math.round(hmm), unit: 'mm',
    margin: Math.round(Math.min(wmm, hmm) * 0.035),
    grid: { columns: 4, rows, gutter: Math.round(Math.min(wmm, hmm) * 0.01) },
    background: p.background || '#ffffff',
    theme: { accent: p.accent || '#1f4e79' },
    blocks,
  };
}
