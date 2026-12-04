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
//   { id, type, space, p1, p2?, color, width, dash, ...per type }
//   text     text (lines; ^sup _sub; {x} {y} = its position), size, bold, italic, align
//   arrow    head: none | end | start | both, headSize     (a line: head none)
//   bracket  shape: brace | bracket, depth, flip, text, size
//   rect, ellipse  fill, fillOpacity, behind (under the curves: a shaded band)
//   vline, hline   text ({x} / {y}: the value), size        (x = …, y = …)
//   image    href (data:image/…), opacity
// ============================================================

import { setSvgRichText } from './richText.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const ANNOTATION_TYPES = ['text', 'arrow', 'bracket', 'rect', 'ellipse', 'vline', 'hline', 'image'];
export const TWO_POINT = new Set(['arrow', 'bracket', 'rect', 'ellipse', 'image']);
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
    text: { text: 'Texto', size: 13, bold: false, italic: false, align: 'start' },
    arrow: { head: 'end', headSize: 8 },
    bracket: { shape: 'brace', depth: 10, flip: false, text: '', size: 12 },
    rect: { fill: '#1f77b4', fillOpacity: 0, behind: true },
    ellipse: { fill: '#1f77b4', fillOpacity: 0, behind: true },
    vline: { text: '{x}', size: 11, dash: 'dashed', color: '#555555' },
    hline: { text: '{y}', size: 11, dash: 'dashed', color: '#555555' },
    image: { href: '', opacity: 1, aspect: 0, behind: false },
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
    if (!DASHES.includes(a.dash)) a.dash = 'solid';
    if (a.head !== undefined && !HEADS.includes(a.head)) a.head = 'end';
    if (a.shape !== undefined && !['brace', 'bracket'].includes(a.shape)) a.shape = 'brace';
    if (a.align !== undefined && !['start', 'middle', 'end'].includes(a.align)) a.align = 'start';
    if (typeof raw.id === 'string' && raw.id && !out.some((o) => o.id === raw.id)) a.id = raw.id;
    out.push(a);
  }
  return out;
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
export function hitTest(hits, x, y, { selectedId = null, tol = 5 } = {}) {
  const sel = hits.find((h) => h.id === selectedId);
  for (const hd of sel?.handles || []) {
    if (Math.abs(hd.x - x) <= tol + 1 && Math.abs(hd.y - y) <= tol + 1) return { id: sel.id, handle: hd.key };
  }
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if ((h.boxes || []).some((b) => x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol)) return { id: h.id };
    if ((h.segs || []).some((s) => distToSeg(x, y, ...s) <= tol)) return { id: h.id };
  }
  return null;
}

// ── Drawing ─────────────────────────────────────────────────

const el = (name, attrs = {}) => {
  const e = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) e.setAttribute(k, String(v));
  return e;
};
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
      const t = drawText(g, fillTemplate(a.text, a, view), x1, y1, { size: a.size, color: a.color, fontStack, anchor: a.align, bold: a.bold, italic: a.italic });
      const b = bbox(t);
      if (b) hit.boxes.push(b);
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
      g.appendChild(a.type === 'rect'
        ? el('rect', { x: f(x), y: f(y), width: f(w), height: f(h), ...stroke, ...fill })
        : el('ellipse', { cx: f(x + w / 2), cy: f(y + h / 2), rx: f(w / 2), ry: f(h / 2), ...stroke, ...fill }));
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
        const t = v
          ? drawText(g, label, x1 + 3, top + a.size + 2, { size: a.size, color: a.color, fontStack })
          : drawText(g, label, left + width - 3, y1 - 3, { size: a.size, color: a.color, fontStack, anchor: 'end' });
        const bb = bbox(t);
        if (bb) hit.boxes.push(bb);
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
      const b = bbox(g);
      if (b) {
        root.appendChild(el('rect', {
          x: f(b.x - 3), y: f(b.y - 3), width: f(b.w + 6), height: f(b.h + 6),
          fill: 'none', stroke: '#2f6fde', 'stroke-width': 0.8, 'stroke-dasharray': '3 2', class: 'annotation-selection',
        }));
      }
      for (const hd of hit.handles) {
        root.appendChild(el('rect', { x: f(hd.x - 3.5), y: f(hd.y - 3.5), width: 7, height: 7, fill: '#ffffff', stroke: '#2f6fde', 'stroke-width': 1.2, class: 'annotation-handle' }));
      }
    }
    hits.push(hit);
  }
  return hits;
}
