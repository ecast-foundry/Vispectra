// ============================================================
// PLOT — ANNOTATIONS: text, arrows, braces, shapes, reference lines, images
// ============================================================
// The things people add to a figure by hand: a note, an arrow to a
// peak, a brace over a region, a box, the line x = 382 nm, a logo or a
// mechanism as a picture. They live in state.annotations, are drawn
// over the data (so they are exported and go into a mosaic) and are
// edited with plot/annotationEditor.js and ui/annotationsPanel.js.
//
// Every point is anchored either to the data (space 'data': [x, y] in
// data units, it follows zoom and axis changes) or to the frame (space
// 'frame': [fx, fy], fractions of the plot area from its top-left
// corner; for a logo or a note that stays put).
//
//   { id, type, space, p1, p2?, color, width, dash, segment?, ...per type }
//   segment  in a stacked figure, the segment (1, 2…) it is drawn in
//            (none: the top one)
//   text     text (lines; ^sup _sub; {x} {y} = its position), size, bold, italic, align,
//            rotate (degrees), halo (a white outline under the letters), boxed
//            (a box of colour `background` behind it, `border` around it)
//   arrow    head: none | end | start | both, headSize     (a line: head none)
//   bracket  shape: brace | bracket, depth, flip, text, size
//   rect, ellipse  fill, fillOpacity, behind (under the curves: a shaded band),
//            text inside (centred, size), radius (rounded corners of a rect)
//   vline, hline   text ({x} / {y}: the value), size        (x = …, y = …)
//   image    href (data:image/…), opacity
//   curve    a curved arrow (mechanisms): bend (−1…1 of its length, the
//            middle handle), head, headSize, barb: full | half (one electron)
//   molecules  structures from SMILES or InChI in a grid over the box p1–p2:
//            items [{ smiles, name }], columns (0: the best), names, nameSize,
//            colors: mono | element, place: free | auto | top-left … (as the
//            legend: a spot of the plot; 'auto' where the curves leave room)
// ============================================================

import { setSvgRichText } from './richText.js';
import { structureOf, layoutGrid, drawPrims, cleanSmiles } from '../chem/structures.js';
import { legendBox, LEGEND_CANDIDATES } from './layout.js';
import { SVG_NS, svgEl as el } from '../util/dom.js';

export const ANNOTATION_TYPES = ['text', 'arrow', 'curve', 'bracket', 'rect', 'ellipse', 'vline', 'hline', 'image', 'molecules'];
export const TWO_POINT = new Set(['arrow', 'curve', 'bracket', 'rect', 'ellipse', 'image', 'molecules']);
/** Where a box of molecules can sit (a 3 × 3 grid of the plot), besides free and auto. */
export const PLACES = ['top-left', 'top-center', 'top-right', 'middle-left', 'middle-center', 'middle-right', 'bottom-left', 'bottom-center', 'bottom-right'];
const MAX_MOLECULES = 24;
const DASHES = ['solid', 'dashed', 'dotted'];
const HEADS = ['none', 'end', 'start', 'both'];
const IMAGE_URL = /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i;
const HEX = /^#[0-9a-f]{6}$/i;

let seq = 0;
const newId = () => `a${Date.now().toString(36)}${(seq++).toString(36)}`;

/** A new annotation of a type, with the defaults of that type. */
export function newAnnotation(type, p1, p2 = null, space = 'data', extra = {}) {
  const base = { id: newId(), type, space, p1: [...p1], color: '#222222', width: 1.2, dash: 'solid' };
  const two = TWO_POINT.has(type) ? { p2: [...(p2 || p1)] } : {};
  const byType = {
    text: { text: 'Texto', size: 13, bold: false, italic: false, align: 'start', rotate: 0, halo: false, boxed: false, background: '#ffffff', border: false },
    arrow: { head: 'end', headSize: 8 },
    bracket: { shape: 'brace', depth: 10, flip: false, text: '', size: 12 },
    rect: { fill: '#1f77b4', fillOpacity: 0, behind: true, radius: 0, text: '', size: 12 },
    ellipse: { fill: '#1f77b4', fillOpacity: 0, behind: true, text: '', size: 12 },
    // The label: where along the line (0…1), on which side, how far, turned.
    vline: { text: '{x}', size: 11, dash: 'dashed', color: '#555555', labelAt: 0, labelSide: 'after', labelOffset: 3, labelRotate: 0 },
    hline: { text: '{y}', size: 11, dash: 'dashed', color: '#555555', labelAt: 1, labelSide: 'after', labelOffset: 3, labelRotate: 0 },
    image: { href: '', opacity: 1, aspect: 0, behind: false },
    curve: { head: 'end', headSize: 8, bend: 0.35, barb: 'full' },
    molecules: { items: [], columns: 0, names: true, nameSize: 11, colors: 'mono', place: 'free', gap: 12, width: 1 },
  }[type] || {};
  return { ...base, ...two, ...byType, ...extra };
}

/** Annotations read from a YAML: known types, finite points, safe images only. */
export function sanitizeAnnotations(list) {
  if (!Array.isArray(list)) return [];
  const pt = (p) => (Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(Number(v))) ? p.map(Number) : null);
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object' || !ANNOTATION_TYPES.includes(raw.type)) continue;
    const p1 = pt(raw.p1);
    const p2 = TWO_POINT.has(raw.type) ? pt(raw.p2) : null;
    if (!p1 || (TWO_POINT.has(raw.type) && !p2)) continue;
    if (raw.type === 'image' && !IMAGE_URL.test(String(raw.href || ''))) continue;
    const a = newAnnotation(raw.type, p1, p2, raw.space === 'frame' ? 'frame' : 'data');
    for (const [k, v] of Object.entries(raw)) {
      if (['id', 'type', 'space', 'p1', 'p2'].includes(k) || !(k in a)) continue;
      const d = a[k];
      if (typeof d === 'number' && Number.isFinite(Number(v))) a[k] = Number(v);
      else if (typeof d === 'boolean') a[k] = v === true;
      else if (typeof d === 'string' && typeof v === 'string') a[k] = v;
    }
    if (!HEX.test(a.color)) a.color = '#222222';
    if (a.fill !== undefined && !HEX.test(a.fill)) a.fill = '#1f77b4';
    if (a.background !== undefined && !HEX.test(a.background)) a.background = '#ffffff';
    if (a.rotate !== undefined) a.rotate = Math.max(-180, Math.min(180, a.rotate));
    if (a.radius !== undefined) a.radius = Math.max(0, Math.min(200, a.radius));
    if (!DASHES.includes(a.dash)) a.dash = 'solid';
    if (a.head !== undefined && !HEADS.includes(a.head)) a.head = 'end';
    if (a.shape !== undefined && !['brace', 'bracket'].includes(a.shape)) a.shape = 'brace';
    if (a.align !== undefined && !['start', 'middle', 'end'].includes(a.align)) a.align = 'start';
    if (a.labelAt !== undefined) a.labelAt = Math.max(0, Math.min(1, a.labelAt));
    if (a.labelSide !== undefined && !['before', 'after'].includes(a.labelSide)) a.labelSide = 'after';
    if (a.labelOffset !== undefined) a.labelOffset = Math.max(0, Math.min(60, a.labelOffset));
    if (a.labelRotate !== undefined && ![0, 90, -90].includes(a.labelRotate)) a.labelRotate = 0;
    if (a.type === 'curve') {
      a.bend = Math.max(-1.5, Math.min(1.5, a.bend));
      if (!['full', 'half'].includes(a.barb)) a.barb = 'full';
    }
    if (a.type === 'molecules') {
      a.items = sanitizeItems(raw.items);
      if (!['mono', 'element'].includes(a.colors)) a.colors = 'mono';
      if (!['free', 'auto', ...PLACES].includes(a.place)) a.place = 'free';
      a.columns = Math.max(0, Math.min(12, Math.round(a.columns)));
      a.nameSize = Math.max(5, Math.min(48, a.nameSize));
      a.gap = Math.max(0, Math.min(200, a.gap));
    }
    if (typeof raw.id === 'string' && raw.id && !out.some((o) => o.id === raw.id)) a.id = raw.id;
    if (Number.isInteger(raw.segment) && raw.segment >= 1 && raw.segment <= 12) a.segment = raw.segment;
    out.push(a);
  }
  return out;
}

/** The molecules of a box, from a YAML: { smiles, name } strings, at most 24. */
export function sanitizeItems(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_MOLECULES).map((it) => (typeof it === 'string' ? { smiles: it } : it))
    .filter((it) => it && typeof it === 'object' && typeof it.smiles === 'string')
    .map((it) => ({ smiles: cleanSmiles(it.smiles), name: typeof it.name === 'string' ? it.name.slice(0, 200) : '' }));
}

// ── Coordinates ─────────────────────────────────────────────
// view: { mapX, mapY, unmapX, unmapY, plot: { left, top, width, height } }

export function toPx(p, space, view) {
  if (space === 'frame') return [view.plot.left + p[0] * view.plot.width, view.plot.top + p[1] * view.plot.height];
  return [view.mapX(p[0]), view.mapY(p[1])];
}

export function fromPx(q, space, view) {
  if (space === 'frame') return [(q[0] - view.plot.left) / view.plot.width, (q[1] - view.plot.top) / view.plot.height];
  return [view.unmapX(q[0]), view.unmapY(q[1])];
}

/** The same place in the other space (anchoring changed). */
export function reanchor(a, space, view) {
  if (a.space === space) return a;
  const conv = (p) => fromPx(toPx(p, a.space, view), space, view);
  return { ...a, space, p1: conv(a.p1), ...(a.p2 ? { p2: conv(a.p2) } : {}) };
}

/** A value for a label: 4 significant digits, no trailing zeros. */
export function formatValue(v) {
  if (!Number.isFinite(v)) return '';
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e5 || a < 1e-3)) return v.toExponential(2).replace(/\.?0+e/, 'e');
  return String(Number(v.toPrecision(4)));
}

/** {x} and {y} in a label: the annotation's own position, in data units. */
export function fillTemplate(text, a, view) {
  const s = String(text ?? '');
  if (!/\{[xy]\}/.test(s)) return s;
  const d = a.space === 'data' ? a.p1 : fromPx(toPx(a.p1, a.space, view), 'data', view);
  return s.replace(/\{x\}/g, formatValue(d[0])).replace(/\{y\}/g, formatValue(d[1]));
}

// ── Geometry ────────────────────────────────────────────────

const f = (v) => (Math.round(v * 100) / 100).toString();

/**
 * A curly brace (or a square bracket) from (x1, y1) to (x2, y2), bulging
 * `depth` px to the left of the way from the first point to the second.
 * Returns { d, tip: [x, y], normal: [nx, ny] } (tip: where its label goes).
 */
export function bracePath(x1, y1, x2, y2, depth, shape = 'brace') {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const nx = uy, ny = -ux; // left of the direction, in screen coordinates (y down)
  const w = depth;
  if (shape === 'bracket') {
    const d = `M${f(x1)} ${f(y1)}L${f(x1 + nx * w)} ${f(y1 + ny * w)}L${f(x2 + nx * w)} ${f(y2 + ny * w)}L${f(x2)} ${f(y2)}`;
    return { d, tip: [(x1 + x2) / 2 + nx * w, (y1 + y2) / 2 + ny * w], normal: [nx, ny] };
  }
  const q = 0.6;
  const at = (t, k) => [x1 + ux * len * t + nx * w * k, y1 + uy * len * t + ny * w * k];
  const [qx1, qy1] = at(0, q), [qx2, qy2] = at(0.25, 1 - q), [tx, ty] = at(0.5, 1);
  const [qx3, qy3] = at(1, q), [qx4, qy4] = at(0.75, 1 - q);
  const d = `M${f(x1)} ${f(y1)}Q${f(qx1)} ${f(qy1)} ${f(qx2)} ${f(qy2)}T${f(tx)} ${f(ty)}`
    + `M${f(x2)} ${f(y2)}Q${f(qx3)} ${f(qy3)} ${f(qx4)} ${f(qy4)}T${f(tx)} ${f(ty)}`;
  return { d, tip: [tx, ty], normal: [nx, ny] };
}

/** A filled arrow head with its tip at (x2, y2), coming from (x1, y1). */
export function arrowHead(x1, y1, x2, y2, size) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const bx = x2 - ux * size, by = y2 - uy * size;
  const h = size * 0.42;
  return `M${f(x2)} ${f(y2)}L${f(bx - uy * h)} ${f(by + ux * h)}L${f(bx + uy * h)} ${f(by - ux * h)}Z`;
}

/**
 * A curved arrow from (x1, y1) to (x2, y2): a quadratic curve whose middle
 * stands `bend` × its length to the left of the way. Returns the control
 * point, the middle (where its handle is) and a point at t.
 */
export function curveGeom(x1, y1, x2, y2, bend) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = (y2 - y1) / len, ny = -(x2 - x1) / len;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const h = bend * len;
  const cx = mx + nx * 2 * h, cy = my + ny * 2 * h;
  const at = (t) => [(1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2];
  return { cx, cy, apex: [mx + nx * h, my + ny * h], len, nx, ny, at };
}

/** The bend that puts the middle of a curve at (qx, qy) (its handle dragged). */
export function bendFrom(x1, y1, x2, y2, qx, qy) {
  const { nx, ny, len } = curveGeom(x1, y1, x2, y2, 0);
  const b = ((qx - (x1 + x2) / 2) * nx + (qy - (y1 + y2) / 2) * ny) / len;
  return Math.max(-1.5, Math.min(1.5, Math.round(b * 1000) / 1000));
}

/** The part [t0, t1] of a quadratic curve, as its own control point. */
function subQuad(x1, y1, cx, cy, x2, y2, t0, t1) {
  const bl = (a, b, c) => (1 - t0) * (1 - t1) * a + ((1 - t0) * t1 + t0 * (1 - t1)) * b + t0 * t1 * c;
  return [bl(x1, cx, x2), bl(y1, cy, y2)];
}

/** The t at which a curve is `d` px from its end (or its start). */
function trimAt(at, end, d) {
  const [ex, ey] = at(end ? 1 : 0);
  let lo = end ? 0.5 : 0, hi = end ? 1 : 0.5;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const [x, y] = at(mid);
    const far = Math.hypot(x - ex, y - ey) > d;
    if (end ? far : !far) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** A head with one barb (a fishhook: one electron), on side `side` (±1). */
export function halfHead(x1, y1, x2, y2, size, side) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const bx = x2 - ux * size, by = y2 - uy * size;
  const h = size * 0.5 * side;
  return `M${f(x2)} ${f(y2)}L${f(bx - uy * h)} ${f(by + ux * h)}L${f(bx + ux * size * 0.25)} ${f(by + uy * size * 0.25)}Z`;
}

/** Shift held: the second point snapped to a multiple of 45° from the first. */
export function snap45(x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ang = Math.round(Math.atan2(y2 - y1, x2 - x1) / (Math.PI / 4)) * (Math.PI / 4);
  return [x1 + len * Math.cos(ang), y1 + len * Math.sin(ang)];
}

const distToSeg = (px, py, x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

/**
 * What is under (x, y): a handle of the selected annotation first, then
 * the topmost annotation. hits: [{ id, segs: [[x1,y1,x2,y2]], boxes: [{x,y,w,h}], handles: [{key,x,y}] }].
 */
/** Handle size and hit tolerance, in units of the drawing (set by the editor from the screen). */
const handle = { size: 7, tol: 5 };

/**
 * Sizes for handles that keep the same size on screen: `unitsPerPx` is
 * drawing units per CSS pixel; a finger (coarse) gets 18 px handles and
 * 16 px of tolerance, a mouse 8 and 5.
 */
export function handleSize(unitsPerPx, coarse = false) {
  const k = Number.isFinite(unitsPerPx) && unitsPerPx > 0 ? unitsPerPx : 1;
  handle.size = Math.max(7, (coarse ? 18 : 8) * k);
  handle.tol = Math.max(5, (coarse ? 16 : 5) * k);
  return { ...handle };
}

/**
 * Where each handle is drawn: `off` away from its point, outward from the
 * middle of the shape (an arrow: along its line; a box: past its corner).
 */
export function placeHandles(handles, off) {
  const n = handles.length;
  const cx = handles.reduce((a, h) => a + h.x, 0) / (n || 1);
  const cy = handles.reduce((a, h) => a + h.y, 0) / (n || 1);
  handles.forEach((h, k) => {
    let dx = h.x - cx, dy = h.y - cy;
    let len = Math.hypot(dx, dy);
    if (len < 1e-6) { dx = k ? -1 : 1; dy = k ? -1 : 1; len = Math.SQRT2; }
    h.hx = h.x + (dx / len) * off;
    h.hy = h.y + (dy / len) * off;
  });
  return handles;
}

export function hitTest(hits, x, y, { selectedId = null, tol = handle.tol } = {}) {
  const sel = hits.find((h) => h.id === selectedId);
  const reach = Math.max(tol, handle.size / 2) + 1;
  for (const hd of sel?.handles || []) {
    // The handle where it is drawn, and its point too (a mouse aims there).
    const hx = hd.hx ?? hd.x, hy = hd.hy ?? hd.y;
    if (Math.abs(hx - x) <= reach && Math.abs(hy - y) <= reach) return { id: sel.id, handle: hd.key };
  }
  for (const hd of sel?.handles || []) {
    if (Math.abs(hd.x - x) <= reach * 0.6 && Math.abs(hd.y - y) <= reach * 0.6) return { id: sel.id, handle: hd.key };
  }
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if ((h.boxes || []).some((b) => x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol)) return { id: h.id };
    if ((h.segs || []).some((s) => distToSeg(x, y, ...s) <= tol)) return { id: h.id };
  }
  return null;
}

// ── Drawing ─────────────────────────────────────────────────

const dashOf = (a) => (a.dash === 'dashed' ? `${f(4 * a.width + 2)} ${f(3 * a.width + 2)}` : a.dash === 'dotted' ? `${f(Math.max(1, a.width))} ${f(2 * a.width + 2)}` : null);

/** Multi-line rich text at (x, y) (first baseline); returns the element. */
function drawText(group, text, x, y, { size, color, fontStack, anchor = 'start', bold = false, italic = false }) {
  const t = el('text', {
    x: f(x), y: f(y), 'font-size': `${size}px`, 'font-family': fontStack, fill: color, 'text-anchor': anchor,
    'font-weight': bold ? 'bold' : null, 'font-style': italic ? 'italic' : null,
  });
  String(text).split('\n').forEach((line, i) => {
    const ts = el('tspan', { x: f(x), dy: i ? '1.2em' : null });
    setSvgRichText(ts, line || ' ', { subscripts: true });
    t.appendChild(ts);
  });
  group.appendChild(t);
  return t;
}

/**
 * Where the label of a reference line goes: `labelAt` along it (0: top or
 * left), on a side ('after': right of a vertical, above a horizontal),
 * `labelOffset` away, turned `labelRotate` degrees (to read along it).
 */
export function refLabel(a, vertical, { x1, y1, left, top, width, height }) {
  const at = Number.isFinite(a.labelAt) ? Math.max(0, Math.min(1, a.labelAt)) : (vertical ? 0 : 1);
  const off = Number.isFinite(a.labelOffset) ? a.labelOffset : 3;
  const after = a.labelSide !== 'before';
  const rot = [90, -90].includes(a.labelRotate) ? a.labelRotate : 0;
  const size = a.size || 11;
  const edge = (u, from, len, pad) => from + pad + u * Math.max(0, len - 2 * pad);
  if (vertical) {
    if (!rot) {
      return { x: x1 + (after ? off : -off), y: edge(at, top + size, height - size, 2), anchor: after ? 'start' : 'end', rotate: 0 };
    }
    // Turned: the text runs along the line; its letters stand on the chosen side.
    const y = edge(at, top, height, 3);
    const lift = rot === -90 ? (after ? size * 0.8 : 0) : (after ? 0 : size * 0.8);
    const x = x1 + (after ? off + lift : -off - lift);
    const anchor = at < 0.15 ? (rot === -90 ? 'end' : 'start') : at > 0.85 ? (rot === -90 ? 'start' : 'end') : 'middle';
    return { x, y, anchor, rotate: rot };
  }
  const x = edge(at, left, width, 3);
  const anchor = at < 0.15 ? 'start' : at > 0.85 ? 'end' : 'middle';
  const y = after ? y1 - off : y1 + off + size * 0.8;
  return { x, y, anchor, rotate: rot };
}

/**
 * Where a w × h box goes at a place of the plot ('auto': the corner or side
 * with the least ink, away from the legend).
 */
export function placeBox(place, view, w, h, pad = 8, avoid = []) {
  if (place !== 'auto') return legendBox(PLACES.includes(place) ? place : 'top-right', view.plot, w, h, pad);
  const ink = typeof view.ink === 'function' ? view.ink() : null;
  // The legend and other boxes (`avoid`): covering them costs more than any ink.
  const others = [view.legend, ...avoid].filter(Boolean);
  const overlap = (b, o) => Math.max(0, Math.min(b.x + w, o.x + o.w) - Math.max(b.x, o.x)) * Math.max(0, Math.min(b.y + h, o.y + o.h) - Math.max(b.y, o.y)) / (w * h || 1);
  let best = null;
  for (const pos of [...LEGEND_CANDIDATES, 'middle-center']) {
    const b = legendBox(pos, view.plot, w, h, pad);
    let cost = ink ? ink.fraction(b.x, b.y, w, h) : 0;
    for (const o of others) cost += overlap(b, o) > 0 ? 1 + overlap(b, o) : 0;
    if (!best || cost < best.cost - 1e-9) best = { ...b, cost };
  }
  return best;
}

/** Boxes of molecules not placed 'auto' (an automatic one keeps clear of them). */
function fixedBoxes(list, view) {
  const out = [];
  for (const a of list) {
    if (a.type !== 'molecules' || a.place === 'auto' || !a.p2) continue;
    const [x1, y1] = toPx(a.p1, a.space, view), [x2, y2] = toPx(a.p2, a.space, view);
    if (![x1, y1, x2, y2].every(Number.isFinite)) continue;
    const w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
    out.push(a.place && a.place !== 'free' ? { ...placeBox(a.place, view, w, h), w, h } : { x: Math.min(x1, x2), y: Math.min(y1, y2), w, h });
  }
  return out;
}

// Largest scale of a structure (library units → px): a bond of ~21 px,
// atom labels of ~10 px; a big box makes room, not giants.
const MAX_STRUCTURE_SCALE = 0.7;

/** The molecules of a box in a grid, each with its name under it. */
function drawMolecules(g, a, box, { fontStack, editing }) {
  const items = (a.items || []).filter((it) => cleanSmiles(it.smiles));
  const pending = el('g', { 'data-ui': '' });
  const note = (text) => {
    // On screen only (a placeholder is not part of the figure).
    pending.appendChild(el('rect', { x: f(box.x), y: f(box.y), width: f(box.w), height: f(box.h), fill: 'none', stroke: '#2f6fde', 'stroke-width': 0.8, 'stroke-dasharray': '4 3' }));
    const t = el('text', { x: f(box.x + box.w / 2), y: f(box.y + box.h / 2 + 4), 'text-anchor': 'middle', 'font-size': '11px', 'font-family': 'sans-serif', fill: '#2f6fde' });
    t.textContent = text;
    pending.appendChild(t);
    g.appendChild(pending);
  };
  if (!items.length) { if (editing) note('SMILES / InChI'); return; }
  const shapes = items.map((it) => structureOf(it.smiles, { colors: a.colors, ink: a.color }));
  if (shapes.some((s) => s === null)) { note('…'); return; }
  const label = a.names && items.some((it) => it.name) ? a.nameSize * 1.9 : 0;
  const sizes = shapes.map((s) => (s.error ? { w: 60, h: 30 } : s.box));
  const lay = layoutGrid(sizes, box, { columns: a.columns, gap: a.gap, label, maxScale: MAX_STRUCTURE_SCALE });
  // Per row: the tallest structure sets where the names go (one line),
  // and the block (structures and names) is centred in its cells.
  const s = lay.scale;
  const rowOf = (k) => Math.floor(k / Math.max(1, lay.columns));
  const tallest = new Map();
  shapes.forEach((shape, k) => { const hh = shape.error ? 14 : shape.box.h * s; tallest.set(rowOf(k), Math.max(tallest.get(rowOf(k)) || 0, hh)); });
  shapes.forEach((shape, k) => {
    const cell = lay.cells[k];
    if (!cell) return;
    const cx = cell.x + cell.w / 2;
    const rowH = tallest.get(rowOf(k));
    const top = cell.y + (cell.h + label - rowH - label) / 2;
    if (shape.error) {
      if (editing) {
        const t = el('text', { x: f(cx), y: f(top + rowH / 2), 'text-anchor': 'middle', 'font-size': '11px', 'font-family': 'sans-serif', fill: '#c0392b', 'data-ui': '' });
        t.textContent = `✗ ${items[k].smiles.slice(0, 22)}`;
        g.appendChild(t);
      }
      return;
    }
    const w = shape.box.w * s, h = shape.box.h * s;
    const mol = el('g', { class: 'molecule' });
    drawPrims(mol, shape, { s, x: cx - w / 2, y: top + (rowH - h) / 2, width: a.width, fontStack });
    g.appendChild(mol);
    if (label && items[k].name) drawText(g, items[k].name, cx, top + rowH + a.nameSize * 1.6, { size: a.nameSize, color: a.color, fontStack, anchor: 'middle' });
  });
}

/** The box of a label turned ±90° about (x, y). */
/** The box that holds box b turned `deg` degrees about (x, y). */
export function rotatedBox(b, deg, x, y) {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const pts = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]
    .map(([px, py]) => [x + c * (px - x) - s * (py - y), y + s * (px - x) + c * (py - y)]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

const bbox = (node) => { try { const b = node.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; } catch { return null; } };

/**
 * Draws the annotations over the plot. Returns what the editor needs to
 * find them under the pointer (hitTest). With `editing`, the selected one
 * shows its box and the handles of its points.
 */
export function drawAnnotations(svg, list, view, { fontStack = 'serif', selectedId = null, editing = false, clipId = null, under = null } = {}) {
  const hits = [];
  if (!list?.length) return hits;
  const root = el('g', { class: 'annotations' });
  svg.appendChild(root);
  const { left, top, width, height } = view.plot;
  const inside = (x, y) => x >= left - 0.5 && x <= left + width + 0.5 && y >= top - 0.5 && y <= top + height + 0.5;
  const fixed = list.some((a) => a.type === 'molecules' && a.place === 'auto') ? fixedBoxes(list, view) : [];
  const autoPlaced = [];
  for (const a of list) {
    const g = el('g', { class: `annotation annotation-${a.type}`, 'data-annotation': a.id });
    // Anchored to the data: cut at the frame like the curves (a text
    // shows while its anchor is in view). Anchored to the frame: never.
    if (clipId && a.space === 'data' && a.type !== 'text') g.setAttribute('clip-path', `url(#${clipId})`);
    // Behind the data: before the curves' group (`under`).
    if (a.behind && under?.parentNode === svg) svg.insertBefore(g, under);
    else root.appendChild(g);
    const hit = { id: a.id, segs: [], boxes: [], handles: [] };
    const [x1, y1] = toPx(a.p1, a.space, view);
    if (![x1, y1].every(Number.isFinite)) continue;
    if (a.space === 'data' && a.type === 'text' && !inside(x1, y1)) continue;
    const [x2, y2] = a.p2 ? toPx(a.p2, a.space, view) : [x1, y1];
    if (a.p2 && ![x2, y2].every(Number.isFinite)) continue;
    const stroke = { stroke: a.color, 'stroke-width': a.width, 'stroke-dasharray': dashOf(a), fill: 'none' };

    if (a.type === 'text') {
      // Turned about its anchor; a box or a halo behind the letters.
      const deg = Number.isFinite(a.rotate) ? a.rotate : 0;
      const gt = deg ? el('g', { transform: `rotate(${f(deg)} ${f(x1)} ${f(y1)})` }) : g;
      if (deg) g.appendChild(gt);
      const opts = { size: a.size, color: a.color, fontStack, anchor: a.align, bold: a.bold, italic: a.italic };
      const label = fillTemplate(a.text, a, view);
      const t = drawText(gt, label, x1, y1, opts);
      let b = bbox(t);
      if (a.halo) {
        const back = drawText(gt, label, x1, y1, { ...opts, color: '#ffffff' });
        back.setAttribute('stroke', '#ffffff');
        back.setAttribute('stroke-width', f(Math.max(2, a.size * 0.22)));
        back.setAttribute('stroke-linejoin', 'round');
        gt.insertBefore(back, t);
      }
      if (a.boxed && b) {
        const pad = Math.max(2, a.size * 0.3);
        b = { x: b.x - pad, y: b.y - pad * 0.6, w: b.w + 2 * pad, h: b.h + 1.2 * pad };
        gt.insertBefore(el('rect', {
          x: f(b.x), y: f(b.y), width: f(b.w), height: f(b.h), rx: f(pad * 0.6),
          fill: a.background, stroke: a.border ? a.color : 'none', 'stroke-width': a.border ? 0.8 : null,
        }), gt.firstChild);
      }
      if (b) hit.boxes.push(deg ? rotatedBox(b, deg, x1, y1) : b);
    } else if (a.type === 'arrow') {
      const s = a.headSize * Math.max(0.8, a.width / 1.2);
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const end = a.head === 'end' || a.head === 'both', start = a.head === 'start' || a.head === 'both';
      const sx = start ? x1 + ux * s * 0.8 : x1, sy = start ? y1 + uy * s * 0.8 : y1;
      const ex = end ? x2 - ux * s * 0.8 : x2, ey = end ? y2 - uy * s * 0.8 : y2;
      g.appendChild(el('line', { x1: f(sx), y1: f(sy), x2: f(ex), y2: f(ey), ...stroke, 'stroke-linecap': a.dash === 'dotted' ? 'round' : 'butt' }));
      if (end) g.appendChild(el('path', { d: arrowHead(x1, y1, x2, y2, s), fill: a.color }));
      if (start) g.appendChild(el('path', { d: arrowHead(x2, y2, x1, y1, s), fill: a.color }));
      hit.segs.push([x1, y1, x2, y2]);
      hit.handles.push({ key: 'p1', x: x1, y: y1 }, { key: 'p2', x: x2, y: y2 });
    } else if (a.type === 'curve') {
      const s = a.headSize * Math.max(0.8, a.width / 1.2);
      const c = curveGeom(x1, y1, x2, y2, a.bend);
      const end = a.head === 'end' || a.head === 'both', start = a.head === 'start' || a.head === 'both';
      const t1 = end ? trimAt(c.at, true, s * 0.8) : 1, t0 = start ? trimAt(c.at, false, s * 0.8) : 0;
      const [p0x, p0y] = c.at(t0), [p1x, p1y] = c.at(t1);
      const [qx, qy] = subQuad(x1, y1, c.cx, c.cy, x2, y2, t0, t1);
      g.appendChild(el('path', { d: `M${f(p0x)} ${f(p0y)}Q${f(qx)} ${f(qy)} ${f(p1x)} ${f(p1y)}`, ...stroke, 'stroke-linecap': 'round' }));
      // The barb on the outside of the bend.
      const side = (from, tip) => {
        const ux = tip[0] - from[0], uy = tip[1] - from[1];
        return Math.sign((-uy) * (c.apex[0] - (x1 + x2) / 2) + ux * (c.apex[1] - (y1 + y2) / 2)) || 1;
      };
      const head = (fx, fy, tx, ty) => (a.barb === 'half' ? halfHead(fx, fy, tx, ty, s, side([fx, fy], [tx, ty])) : arrowHead(fx, fy, tx, ty, s));
      if (end) g.appendChild(el('path', { d: head(c.cx, c.cy, x2, y2), fill: a.color }));
      if (start) g.appendChild(el('path', { d: head(c.cx, c.cy, x1, y1), fill: a.color }));
      let prev = [x1, y1];
      for (let k = 1; k <= 16; k++) { const q = c.at(k / 16); hit.segs.push([prev[0], prev[1], q[0], q[1]]); prev = q; }
      hit.handles.push({ key: 'p1', x: x1, y: y1 }, { key: 'p2', x: x2, y: y2 }, { key: 'c', x: c.apex[0], y: c.apex[1] });
    } else if (a.type === 'molecules') {
      const w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      let bx = Math.min(x1, x2), by = Math.min(y1, y2);
      if (a.place === 'auto') {
        ({ x: bx, y: by } = placeBox('auto', view, w, h, 8, [...fixed, ...autoPlaced]));
        autoPlaced.push({ x: bx, y: by, w, h });
      } else if (a.place && a.place !== 'free') ({ x: bx, y: by } = placeBox(a.place, view, w, h));
      drawMolecules(g, a, { x: bx, y: by, w, h }, { fontStack, editing });
      hit.boxes.push({ x: bx, y: by, w, h });
      hit.handles.push({ key: 'p1', x: bx, y: by }, { key: 'p2', x: bx + w, y: by + h });
      hit.frame = [bx, by, bx + w, by + h];
    } else if (a.type === 'bracket') {
      const b = bracePath(x1, y1, x2, y2, a.flip ? -a.depth : a.depth, a.shape);
      g.appendChild(el('path', { d: b.d, ...stroke, 'stroke-linejoin': 'round' }));
      hit.segs.push([x1, y1, x2, y2], [x1, y1, b.tip[0], b.tip[1]], [b.tip[0], b.tip[1], x2, y2]);
      if (a.text) {
        // Beyond the tip, on the side the brace opens to.
        const [nx, ny] = b.normal.map((v) => v * Math.sign(a.flip ? -1 : 1));
        const gap = 4 + a.size * 0.3;
        const anchor = Math.abs(nx) < 0.35 ? 'middle' : nx > 0 ? 'start' : 'end';
        const lines = String(a.text).split('\n').length;
        const ty = b.tip[1] + ny * gap + (ny > 0.35 ? a.size * 0.8 : ny < -0.35 ? -(lines - 1) * 1.2 * a.size - a.size * 0.15 : a.size * 0.35);
        const t = drawText(g, fillTemplate(a.text, a, view), b.tip[0] + nx * gap, ty, { size: a.size, color: a.color, fontStack, anchor });
        const bb = bbox(t);
        if (bb) hit.boxes.push(bb);
      }
      hit.handles.push({ key: 'p1', x: x1, y: y1 }, { key: 'p2', x: x2, y: y2 });
    } else if (a.type === 'rect' || a.type === 'ellipse') {
      const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      const fill = a.fillOpacity > 0 ? { fill: a.fill, 'fill-opacity': a.fillOpacity } : { fill: 'none' };
      const rr = a.type === 'rect' && a.radius > 0 ? f(Math.min(a.radius, w / 2, h / 2)) : null;
      g.appendChild(a.type === 'rect'
        ? el('rect', { x: f(x), y: f(y), width: f(w), height: f(h), rx: rr, ry: rr, ...stroke, ...fill })
        : el('ellipse', { cx: f(x + w / 2), cy: f(y + h / 2), rx: f(w / 2), ry: f(h / 2), ...stroke, ...fill }));
      if (a.text) {
        // Centred in the shape, the lines stacked about the middle.
        const n = String(a.text).split('\n').length;
        const t = drawText(g, fillTemplate(a.text, a, view), x + w / 2, y + h / 2 + a.size * 0.35 - ((n - 1) * 1.2 * a.size) / 2, { size: a.size, color: a.color, fontStack, anchor: 'middle' });
        const bb = bbox(t);
        if (bb) hit.boxes.push(bb);
      }
      if (a.fillOpacity > 0) hit.boxes.push({ x, y, w, h });
      else if (a.type === 'rect') hit.segs.push([x, y, x + w, y], [x + w, y, x + w, y + h], [x, y + h, x + w, y + h], [x, y, x, y + h]);
      else {
        // The outline, as segments.
        for (let k = 0; k < 24; k++) {
          const t0 = (k / 24) * 2 * Math.PI, t1 = ((k + 1) / 24) * 2 * Math.PI;
          hit.segs.push([x + w / 2 + (w / 2) * Math.cos(t0), y + h / 2 + (h / 2) * Math.sin(t0), x + w / 2 + (w / 2) * Math.cos(t1), y + h / 2 + (h / 2) * Math.sin(t1)]);
        }
      }
      hit.handles.push({ key: 'p1', x: x1, y: y1 }, { key: 'p2', x: x2, y: y2 });
    } else if (a.type === 'vline' || a.type === 'hline') {
      const v = a.type === 'vline';
      if (v ? x1 < left - 0.5 || x1 > left + width + 0.5 : y1 < top - 0.5 || y1 > top + height + 0.5) continue;
      const seg = v ? [x1, top, x1, top + height] : [left, y1, left + width, y1];
      g.appendChild(el('line', { x1: f(seg[0]), y1: f(seg[1]), x2: f(seg[2]), y2: f(seg[3]), ...stroke }));
      hit.segs.push(seg);
      if (a.text) {
        const label = fillTemplate(a.text, a, view);
        const at = refLabel(a, v, { x1, y1, left, top, width, height });
        const t = drawText(g, label, at.x, at.y, { size: a.size, color: a.color, fontStack, anchor: at.anchor });
        if (at.rotate) t.setAttribute('transform', `rotate(${at.rotate} ${f(at.x)} ${f(at.y)})`);
        const bb = bbox(t);
        if (bb) hit.boxes.push(at.rotate ? rotatedBox(bb, at.rotate, at.x, at.y) : bb);
      }
    } else if (a.type === 'image') {
      const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      if (a.href && IMAGE_URL.test(a.href)) {
        // Fitted to its proportions here (centred in the box): PDF export
        // ignores preserveAspectRatio and would stretch it.
        let [ix, iy, iw, ih] = [x, y, w, h];
        if (a.aspect > 0 && w > 0 && h > 0) {
          if (w / h > a.aspect) { iw = h * a.aspect; ix = x + (w - iw) / 2; } else { ih = w / a.aspect; iy = y + (h - ih) / 2; }
        }
        const im = el('image', { x: f(ix), y: f(iy), width: f(iw), height: f(ih), preserveAspectRatio: 'xMidYMid meet', opacity: a.opacity < 1 ? a.opacity : null });
        im.setAttribute('href', a.href);
        im.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', a.href);
        g.appendChild(im);
      }
      hit.boxes.push({ x, y, w, h });
      hit.handles.push({ key: 'p1', x: x1, y: y1 }, { key: 'p2', x: x2, y: y2 });
    }

    if (editing && a.id === selectedId) {
      // A box of molecules: the box itself (its content may be smaller).
      const b = hit.frame ? { x: hit.frame[0], y: hit.frame[1], w: hit.frame[2] - hit.frame[0], h: hit.frame[3] - hit.frame[1] } : bbox(g);
      if (b) {
        root.appendChild(el('rect', {
          x: f(b.x - 3), y: f(b.y - 3), width: f(b.w + 6), height: f(b.h + 6),
          fill: 'none', stroke: '#2f6fde', 'stroke-width': 0.8, 'stroke-dasharray': '3 2', class: 'annotation-selection',
        }));
      }
      // Handles keep a size on screen (larger for a finger): see handleSize.
      // They stand off the point on a short stem (outward from the shape),
      // so the tip of an arrow or a corner stays in sight under the finger;
      // solid, to be seen on any plot.
      const hs = handle.size;
      placeHandles(hit.handles, hs * 1.3);
      for (const hd of hit.handles) {
        root.appendChild(el('line', { x1: f(hd.x), y1: f(hd.y), x2: f(hd.hx), y2: f(hd.hy), stroke: '#2f6fde', 'stroke-width': f(Math.max(1, hs / 9)), class: 'annotation-handle' }));
        root.appendChild(el('circle', { cx: f(hd.x), cy: f(hd.y), r: f(Math.max(1.5, hs / 7)), fill: '#2f6fde', class: 'annotation-handle' }));
        root.appendChild(el('rect', { x: f(hd.hx - hs / 2), y: f(hd.hy - hs / 2), width: f(hs), height: f(hs), fill: '#2f6fde', stroke: '#ffffff', 'stroke-width': f(Math.max(1.2, hs / 7)), class: 'annotation-handle' }));
      }
    }
    hits.push(hit);
  }
  return hits;
}
