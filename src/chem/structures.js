// ============================================================
// CHEM — STRUCTURES FROM SMILES, drawn into the figure
// ============================================================
// SmilesDrawer (assets/vendor, MIT) lays a SMILES out in 2D and writes an
// SVG of its own: positions in CSS transforms, fonts by class, masks that
// cut the bonds around atom labels, nested <svg> in a reaction. That SVG
// is read here into plain shapes ("prims": lines, polygons, circles,
// texts) in one coordinate system, the bonds already cut, so a structure
// goes into the figure like the rest: drawn with the figure's font,
// exported to PDF as vectors, and to a mosaic.
//
//   loadChem()                     the library, once (lazily: only a figure
//                                  with structures pays for it)
//   structureOf(smiles, { colors }) → { prims, box, bond } | { error } | null
//                                  (null: the library is still loading; a
//                                  'vispectra:chem-ready' event follows)
//   layoutGrid(sizes, box, opts)   molecules in a grid, one scale for all
//   drawPrims(group, prims, …)     the shapes into an SVG group
//
// A reaction is a SMILES with '>': "CCO.O=O>[Pt]>CC(=O)O".
// An InChI ("InChI=1S/…") works where a SMILES does: chem/inchi.js.
// ============================================================

import { SVG_NS } from '../util/dom.js';
import { isInchi, inchiSmiles } from './inchi.js';
const LIB = '../../assets/vendor/smiles-drawer.min.mjs';

// Drawing units of the library: a bond is BOND long; text is in pt.
const BOND = 30;
// Atom labels ≈ 0.65 of a bond (as journals set them: 10 pt on 14.4 pt bonds).
const FONT_PT = 14.5;
const PT = 4 / 3;

let lib = null;
let loading = null;
let failed = null;

/** The library (a promise); 'vispectra:chem-ready' is sent when it is in. */
export function loadChem() {
  if (lib) return Promise.resolve(lib);
  if (!loading) {
    loading = import(LIB).then((m) => {
      lib = m.default || m.SmilesDrawer || m;
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('vispectra:chem-ready'));
      return lib;
    }).catch((err) => { failed = err; loading = null; throw err; });
  }
  return loading;
}

/** Element colours, a little darker than the usual ones (they print). */
export const ELEMENT_COLORS = {
  O: '#d62728', N: '#1f4fbf', S: '#b58900', P: '#d35400', F: '#2e8b57', CL: '#2e8b57', BR: '#a0522d', I: '#6a3d9a', B: '#c46200', SI: '#8c6d31', H: '#555555',
};
const THEME_KEYS = ['FOREGROUND', 'BACKGROUND', 'C', 'O', 'N', 'F', 'CL', 'BR', 'I', 'P', 'S', 'B', 'SI', 'H'];

function theme(colors, ink) {
  const t = {};
  for (const k of THEME_KEYS) t[k] = colors === 'element' && ELEMENT_COLORS[k] ? ELEMENT_COLORS[k] : ink;
  t.BACKGROUND = '#ffffff';
  return { vispectra: t };
}

const cache = new Map();
const MAX_CACHE = 200;

/** Cleans what was pasted: spaces and line breaks out (a SMILES or an InChI has none). */
export const cleanSmiles = (s) => String(s ?? '').replace(/\s+/g, '').slice(0, 4000);

/**
 * A structure as shapes, in the library's units (a bond is `bond` long).
 * Drawn in `ink`; colors: 'mono' | 'element'.
 */
export function structureOf(smiles, { colors = 'mono', ink = '#000000' } = {}) {
  const s = cleanSmiles(smiles);
  if (!s) return { error: 'empty' };
  const key = `${s}|${colors}|${ink}`;
  if (cache.has(key)) return cache.get(key);
  if (!lib) {
    if (!failed) loadChem().catch(() => {});
    return failed ? { error: 'library' } : null;
  }
  // An InChI is read by its own library into a SMILES first (chem/inchi.js).
  let text = s;
  if (isInchi(s)) {
    const r = inchiSmiles(s);
    if (r === null) return null;
    if (typeof r !== 'string') return r;
    text = r;
  }
  let out;
  try {
    out = { ...flatten(draw(text, colors, ink)), bond: BOND };
  } catch (err) {
    out = { error: String(err?.message || err).slice(0, 200) };
  }
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(key, out);
  return out;
}

/** Whether a SMILES reads (for the panel: a mark by a wrong one). */
export function checkSmiles(smiles) {
  const r = structureOf(smiles);
  return r === null ? 'loading' : r.error ? r.error : 'ok';
}

function draw(smiles, colors, ink) {
  const SD = lib;
  const opts = {
    width: 500, height: 500, bondThickness: 1, bondLength: BOND, shortBondLength: 0.8,
    // compactDrawing off: the skeleton drawn out (on, small groups collapse
    // into labels such as "COOHCH₃").
    fontSizeLarge: FONT_PT, fontSizeSmall: FONT_PT * 0.7, padding: 0, compactDrawing: false,
    terminalCarbons: false, explicitHydrogens: true, themes: theme(colors, ink),
  };
  const svgDrawer = new SD.SvgDrawer(opts);
  if (smiles.includes('>')) {
    let reaction = null, error = null;
    SD.parseReaction(smiles, (r) => { reaction = r; }, (e) => { error = e; });
    if (error || !reaction) throw new Error(String(error || 'reaction'));
    const rd = new SD.ReactionDrawer({ spacing: 10, plus: { size: 9, thickness: 1 }, arrow: { length: BOND * 3, headSize: 6, thickness: 1, margin: 4 } },
      JSON.parse(JSON.stringify(svgDrawer.opts)));
    return rd.draw(reaction, 'svg', 'vispectra', null, '{reagents}', '');
  }
  let tree = null, error = null;
  SD.parse(smiles, (t) => { tree = t; }, (e) => { error = e; });
  if (error || !tree) throw new Error(String(error?.message || error || 'smiles'));
  return svgDrawer.draw(tree, 'svg', 'vispectra');
}

// ── Reading the library's SVG ───────────────────────────────

const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };

/** A uniform scale and a shift: { s, x, y } (all the library uses). */
const apply = (m, x, y) => [x * m.s + m.x, y * m.s + m.y];
const compose = (m, s, x, y) => ({ s: m.s * s, x: m.x + x * m.s, y: m.y + y * m.s });

/** The transform a nested <svg> adds (viewBox fitted, centred: 'meet'). */
function svgTransform(el) {
  const vb = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || !vb.every(Number.isFinite) || vb[2] <= 0 || vb[3] <= 0) {
    return { s: 1, x: num(el.getAttribute('x')), y: num(el.getAttribute('y')) };
  }
  const w = num(el.getAttribute('width'), vb[2]), h = num(el.getAttribute('height'), vb[3]);
  const s = Math.min(w / vb[2], h / vb[3]);
  return {
    s,
    x: num(el.getAttribute('x')) + (w - vb[2] * s) / 2 - vb[0] * s,
    y: num(el.getAttribute('y')) + (h - vb[3] * s) / 2 - vb[1] * s,
  };
}

/** translate(…) / translateX(…px) translateY(…px) of a group. */
function groupShift(el) {
  let x = 0, y = 0;
  const style = el.getAttribute('style') || '';
  const tx = /translateX\(\s*([-\d.e]+)px\)/.exec(style), ty = /translateY\(\s*([-\d.e]+)px\)/.exec(style);
  if (tx) x += Number(tx[1]);
  if (ty) y += Number(ty[1]);
  const tr = /translate\(\s*([-\d.e]+)[\s,]*([-\d.e]+)?\s*\)/.exec(el.getAttribute('transform') || '');
  if (tr) { x += Number(tr[1]); y += Number(tr[2] || 0); }
  return [x, y];
}

/**
 * The parts of segment a→b that lie outside every circle ([cx, cy, r]),
 * as [x1, y1, x2, y2] pieces.
 */
export function clipOutsideCircles(x1, y1, x2, y2, circles) {
  let spans = [[0, 1]];
  const dx = x2 - x1, dy = y2 - y1;
  const A = dx * dx + dy * dy;
  if (A < 1e-12) return [];
  for (const [cx, cy, r] of circles) {
    const fx = x1 - cx, fy = y1 - cy;
    const B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - r * r;
    const disc = B * B - 4 * A * C;
    if (disc <= 0) continue;
    const q = Math.sqrt(disc);
    const t0 = (-B - q) / (2 * A), t1 = (-B + q) / (2 * A);
    if (t1 <= 0 || t0 >= 1) continue;
    const next = [];
    for (const [a, b] of spans) {
      if (t1 <= a || t0 >= b) { next.push([a, b]); continue; }
      if (t0 > a) next.push([a, t0]);
      if (t1 < b) next.push([t1, b]);
    }
    spans = next;
  }
  return spans.filter(([a, b]) => b - a > 1e-3).map(([a, b]) => [x1 + dx * a, y1 + dy * a, x1 + dx * b, y1 + dy * b]);
}

/** The library's SVG → { prims, box } (box: what they cover). */
function flatten(root) {
  const prims = [];
  const gradients = new Map();
  // A bond to a heteroatom is stroked with a gradient: its colour at the
  // atom (radial: centred on it; linear: from x1, y1), the other further on.
  for (const g of root.querySelectorAll('linearGradient, radialGradient')) {
    const stops = [...g.querySelectorAll('stop')].map((s) => s.getAttribute('stop-color'));
    const radial = g.tagName.toLowerCase() === 'radialgradient';
    gradients.set(g.id, { stops, x1: num(g.getAttribute(radial ? 'cx' : 'x1')), y1: num(g.getAttribute(radial ? 'cy' : 'y1')) });
  }
  const masks = new Map();
  const colorOf = (v, fallback = '#000000') => {
    if (!v || v === 'none') return v || fallback;
    const m = /^url\(#([^)]+)\)$/.exec(v);
    if (!m) return v;
    return gradients.get(m[1])?.stops?.[0] || fallback;
  };

  const walk = (el, m, cut) => {
    for (const c of el.children) {
      const tag = c.tagName.toLowerCase();
      if (tag === 'style' || tag === 'defs' || tag === 'lineargradient' || tag === 'radialgradient' || tag === 'marker') continue;
      if (tag === 'mask') {
        masks.set(c.id, [...c.querySelectorAll('circle')].map((ci) => {
          const [cx, cy] = apply(m, num(ci.getAttribute('cx')), num(ci.getAttribute('cy')));
          return [cx, cy, num(ci.getAttribute('r')) * m.s];
        }));
        continue;
      }
      if (tag === 'svg') {
        const t = svgTransform(c);
        walk(c, compose(m, t.s, t.x, t.y), null);
        continue;
      }
      if (tag === 'g') {
        const [x, y] = groupShift(c);
        const mk = /url\(#([^)]+)\)/.exec(c.getAttribute('mask') || '');
        walk(c, compose(m, 1, x, y), mk ? masks.get(mk[1]) || cut : cut);
        continue;
      }
      if (tag === 'line') line(c, m, cut);
      else if (tag === 'polygon') {
        const pts = (c.getAttribute('points') || '').trim().split(/\s+/).map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));
        if (pts.length >= 3) prims.push({ t: 'poly', pts: pts.map(([x, y]) => apply(m, x, y)), fill: colorOf(c.getAttribute('fill')) });
      } else if (tag === 'circle') {
        const [cx, cy] = apply(m, num(c.getAttribute('cx')), num(c.getAttribute('cy')));
        const fill = c.getAttribute('fill'), stroke = c.getAttribute('stroke');
        prims.push({ t: 'circle', cx, cy, r: num(c.getAttribute('r')) * m.s, fill: fill && fill !== 'none' ? colorOf(fill) : 'none', stroke: stroke ? colorOf(stroke) : null, w: num(c.getAttribute('stroke-width'), 1) });
      } else if (tag === 'rect') {
        // The '+' of a reaction.
        const [x, y] = apply(m, num(c.getAttribute('x')), num(c.getAttribute('y')));
        prims.push({ t: 'poly', pts: [[x, y], [x + num(c.getAttribute('width')) * m.s, y], [x + num(c.getAttribute('width')) * m.s, y + num(c.getAttribute('height')) * m.s], [x, y + num(c.getAttribute('height')) * m.s]], fill: colorOf(c.getAttribute('fill')) });
      } else if (tag === 'text') text(c, m);
    }
  };

  const line = (c, m, cut) => {
    const [x1, y1] = apply(m, num(c.getAttribute('x1')), num(c.getAttribute('y1')));
    const [x2, y2] = apply(m, num(c.getAttribute('x2')), num(c.getAttribute('y2')));
    // Thickness as the library gives it (1): every bond alike, at any scale.
    const w = num(c.getAttribute('stroke-width'), 1);
    const dash = c.getAttribute('stroke-dasharray') ? (c.getAttribute('stroke-dasharray').split(/[\s,]+/).map((v) => num(v) * m.s)) : null;
    const stroke = c.getAttribute('stroke') || '#000000';
    const pieces = cut?.length ? clipOutsideCircles(x1, y1, x2, y2, cut) : [[x1, y1, x2, y2]];
    // A bond between atoms of two colours: half in each.
    const gm = /^url\(#([^)]+)\)$/.exec(stroke);
    const grad = gm && gradients.get(gm[1]);
    for (const p of pieces) {
      if (grad && grad.stops.length >= 2 && grad.stops[0] !== grad.stops[grad.stops.length - 1]) {
        // The gradient runs from its own (x1, y1): which end of the line is that?
        const [gx, gy] = apply(m, grad.x1, grad.y1);
        const fromStart = Math.hypot(gx - x1, gy - y1) <= Math.hypot(gx - x2, gy - y2);
        const [ca, cb] = fromStart ? [grad.stops[0], grad.stops[grad.stops.length - 1]] : [grad.stops[grad.stops.length - 1], grad.stops[0]];
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        for (const [q, col] of [[clipToHalf(p, x1, y1, mx, my), ca], [clipToHalf(p, mx, my, x2, y2), cb]]) if (q) prims.push({ t: 'line', p: q, w, color: col, dash });
      } else {
        prims.push({ t: 'line', p, w, color: colorOf(stroke), dash });
      }
    }
    if (c.getAttribute('marker-end')) {
      // The reaction arrow's head (the library's marker is not kept).
      prims.push({ t: 'head', p: [x1, y1, x2, y2], size: 7 * m.s, color: colorOf(stroke) });
    }
  };

  const text = (c, m) => {
    const size = FONT_PT * PT * m.s * (c.getAttribute('class') === 'sub' ? 0.7 : 1);
    const dir = c.getAttribute('data-direction') || 'right';
    const anchor = c.getAttribute('text-anchor') || 'start';
    const [x0, y0] = apply(m, 0, 0);
    const spans = [...c.querySelectorAll('tspan')].map((ts) => ({ text: ts.textContent, color: colorOf(ts.getAttribute('fill')) }));
    if (!spans.length && c.textContent) spans.push({ text: c.textContent, color: colorOf(c.getAttribute('fill')) });
    if (dir === 'up' || dir === 'down') {
      // One line per part, stacked; 'central' baseline ≈ 0.35em lower.
      spans.forEach((sp, i) => prims.push({ t: 'text', x: x0, y: y0 + ((dir === 'up' ? -0.9 : 0.9) * i + 0.35) * size, size, anchor: 'start', runs: [sp] }));
    } else {
      prims.push({ t: 'text', x: x0, y: y0 + num(c.getAttribute('y')) * size, size, anchor, runs: spans });
    }
  };

  walk(root, { s: 1, x: 0, y: 0 }, null);
  return { prims, box: bounds(prims) };
}

/** The part of piece p that lies on the segment a→b (p lies on the same line). */
function clipToHalf(p, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  if (L < 1e-12) return null;
  const t = (x, y) => ((x - ax) * dx + (y - ay) * dy) / L;
  const t0 = Math.max(0, Math.min(t(p[0], p[1]), t(p[2], p[3]))), t1 = Math.min(1, Math.max(t(p[0], p[1]), t(p[2], p[3])));
  if (t1 - t0 < 1e-3) return null;
  return [ax + dx * t0, ay + dy * t0, ax + dx * t1, ay + dy * t1];
}

/** The box the shapes cover (texts estimated: 0.6em a character). */
export function bounds(prims) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const p of prims) {
    if (p.t === 'line' || p.t === 'head') { add(p.p[0], p.p[1]); add(p.p[2], p.p[3]); }
    else if (p.t === 'poly') p.pts.forEach(([x, y]) => add(x, y));
    else if (p.t === 'circle') { add(p.cx - p.r, p.cy - p.r); add(p.cx + p.r, p.cy + p.r); }
    else if (p.t === 'text') {
      const w = p.runs.reduce((n, r) => n + [...r.text].length, 0) * 0.6 * p.size;
      const xa = p.anchor === 'end' ? p.x - w : p.anchor === 'middle' ? p.x - w / 2 : p.x;
      add(xa, p.y - 0.75 * p.size); add(xa + w, p.y + 0.25 * p.size);
    }
  }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// ── A grid of molecules ─────────────────────────────────────

/**
 * Places n structures (their sizes { w, h } in library units) in a box
 * { x, y, w, h } (px): `columns` (0: the count that draws them largest),
 * `gap` px between cells, `label` px under each for its name. One scale
 * for all, so their bonds are the same length.
 * Returns { scale, columns, cells: [{ x, y, w, h }] } (cells in px).
 */
export function layoutGrid(sizes, box, { columns = 0, gap = 10, label = 0, maxScale = Infinity } = {}) {
  const n = sizes.length;
  if (!n) return { scale: 0, columns: 0, cells: [] };
  const fit = (c) => {
    const rows = Math.ceil(n / c);
    const cw = (box.w - gap * (c - 1)) / c;
    const ch = (box.h - gap * (rows - 1)) / rows - label;
    if (cw <= 0 || ch <= 0) return { c, rows, cw, ch, s: 0 };
    let s = maxScale;
    for (const z of sizes) {
      if (z.w > 0) s = Math.min(s, cw / z.w);
      if (z.h > 0) s = Math.min(s, ch / z.h);
    }
    return { c, rows, cw, ch, s: Number.isFinite(s) ? s : 1 };
  };
  let best;
  if (columns > 0) best = fit(Math.min(columns, n));
  else for (let c = 1; c <= n; c++) { const f = fit(c); if (!best || f.s > best.s + 1e-9) best = f; }
  const cells = sizes.map((_, k) => {
    const r = Math.floor(k / best.c), col = k % best.c;
    // The last row, if short, centred.
    const inRow = r === best.rows - 1 ? n - r * best.c : best.c;
    const offset = (best.c - inRow) * (best.cw + gap) / 2;
    return { x: box.x + offset + col * (best.cw + gap), y: box.y + r * (best.ch + label + gap), w: best.cw, h: best.ch };
  });
  return { scale: Math.max(0, best.s), columns: best.c, cells };
}

// ── Into the figure ─────────────────────────────────────────

const f = (v) => (Math.round(v * 100) / 100).toString();
const el = (name, attrs) => {
  const e = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) e.setAttribute(k, String(v));
  return e;
};

/**
 * Draws a structure's shapes into `group`, its box `src` mapped to scale
 * `s` with its top-left at (x, y). Lines `width` px wide (any scale).
 */
export function drawPrims(group, { prims, box: src }, { s, x, y, width = 1, fontStack = 'sans-serif' }) {
  const X = (v) => x + (v - src.x) * s, Y = (v) => y + (v - src.y) * s;
  const k = width; // bonds: the library's 1 unit → `width` px
  for (const p of prims) {
    if (p.t === 'line') {
      group.appendChild(el('line', {
        x1: f(X(p.p[0])), y1: f(Y(p.p[1])), x2: f(X(p.p[2])), y2: f(Y(p.p[3])),
        stroke: p.color, 'stroke-width': f(p.w * k), 'stroke-linecap': 'round',
        'stroke-dasharray': p.dash ? p.dash.map((d) => f(d * s)).join(' ') : null,
      }));
    } else if (p.t === 'head') {
      const [x1, y1, x2, y2] = [X(p.p[0]), Y(p.p[1]), X(p.p[2]), Y(p.p[3])];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const size = Math.max(5, p.size * s), bx = x2 - ux * size, by = y2 - uy * size, h = size * 0.42;
      group.appendChild(el('path', { d: `M${f(x2)} ${f(y2)}L${f(bx - uy * h)} ${f(by + ux * h)}L${f(bx + uy * h)} ${f(by - ux * h)}Z`, fill: p.color }));
    } else if (p.t === 'poly') {
      group.appendChild(el('polygon', { points: p.pts.map(([px, py]) => `${f(X(px))},${f(Y(py))}`).join(' '), fill: p.fill }));
    } else if (p.t === 'circle') {
      group.appendChild(el('circle', { cx: f(X(p.cx)), cy: f(Y(p.cy)), r: f(p.r * s), fill: p.fill, stroke: p.stroke, 'stroke-width': p.stroke ? f(p.w * k) : null }));
    } else if (p.t === 'text') {
      const t = el('text', { x: f(X(p.x)), y: f(Y(p.y)), 'font-size': `${f(p.size * s)}px`, 'font-family': fontStack, 'text-anchor': p.anchor === 'start' ? null : p.anchor, fill: p.runs[0]?.color || '#000000' });
      for (const r of p.runs) {
        const ts = el('tspan', { fill: r.color });
        ts.textContent = r.text;
        t.appendChild(ts);
      }
      group.appendChild(t);
    }
  }
}
