// ============================================================
// PLOT — CHECKS BEFORE EXPORT (docs/figure-practice.md §1)
// ============================================================
// The figure as drawn is measured, not its settings: every text and
// every stroke in the SVG, notes and legend included. The SVG is
// exported at its own size (1 px = 1/96 in), so a size in px is the
// size on paper: pt = px × 0.75.
//
// What is checked, against the template's journal or the general limits
// (plot/sizes.js figureLimits):
//   text below the minimum (5 pt; a journal's own), above a journal's
//   maximum (Nature 7 pt); strokes thinner than 0.25 pt.
// ============================================================

import { parseMarkup } from './vdom.js';

const PX_TO_PT = 0.75;
const round = (v, d = 2) => Number(v.toFixed(d));

/** What is on screen only (pointer layers, a pinned point, selection handles), never exported. */
export const SCREEN_ONLY = '[data-ui], .annotation-layer, .annotation-selection, .annotation-handle, .direct-hits';
const STROKED = new Set(['line', 'path', 'polyline', 'polygon', 'rect', 'circle', 'ellipse']);
const HIDDEN = new Set(['defs', 'clipPath', 'mask', 'symbol', 'title', 'desc', 'style', 'script', 'marker', 'pattern']);
const SCREEN_CLASSES = ['annotation-layer', 'annotation-selection', 'annotation-handle', 'direct-hits'];

/** A presentation property of an element: its attribute, else its style="…". */
function prop(el, k) {
  const a = el.getAttribute(k);
  if (a !== null && a !== '') return a;
  const st = el.getAttribute('style') || '';
  const m = new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`).exec(st);
  return m ? m[1].trim() : null;
}
/** How much a transform enlarges lengths (√|det|; translate and rotate keep them). */
export function transformScale(tr) {
  let k = 1;
  for (const m of String(tr || '').matchAll(/(scale|matrix)\s*\(([^)]*)\)/g)) {
    const v = m[2].split(/[\s,]+/).filter(Boolean).map(Number);
    if (m[1] === 'scale') k *= Math.sqrt(Math.abs((v[0] ?? 1) * (v[1] ?? v[0] ?? 1)));
    else if (v.length === 6) k *= Math.sqrt(Math.abs(v[0] * v[3] - v[1] * v[2]));
  }
  return k;
}
/** A font size in px from "12px", "9pt", "0.7em", "70%" or "12" (parent: px). */
function fontPx(v, parent) {
  const m = /^\s*([\d.]+)\s*(px|pt|em|%)?\s*$/.exec(String(v));
  if (!m) return parent;
  const n = Number(m[1]);
  return m[2] === 'pt' ? n * 4 / 3 : m[2] === 'em' ? n * parent : m[2] === '%' ? (n / 100) * parent : n;
}

/**
 * Sizes in a drawn SVG, in pt at the size it prints (1 px = 1/96 in):
 * { texts: [{ pt, text }], lines: [{ pt }] }. Reads the markup itself
 * (attributes, style="…", inherited from groups, scaled by transforms),
 * so it works the same on the page, without a browser (plot/vdom.js) and
 * on a figure placed in a poster at another size (`scale`).
 * A text counts where it has characters of its own (a subscript in a
 * smaller size counts at its size). What is on screen only, hidden or
 * transparent is left out.
 */
export function measureNodes(nodes, { scale = 1 } = {}) {
  const texts = [], lines = [];
  const walk = (el, inh) => {
    if (el.nodeType !== 1) return;
    const tag = el.localName || el.tagName;
    if (HIDDEN.has(tag) || el.getAttribute('data-ui') !== null) return;
    const cls = ` ${el.getAttribute('class') || ''} `;
    if (SCREEN_CLASSES.some((c) => cls.includes(` ${c} `))) return;
    if (prop(el, 'display') === 'none' || prop(el, 'visibility') === 'hidden' || Number(prop(el, 'opacity') ?? 1) === 0) return;
    const k = inh.k * transformScale(el.getAttribute('transform'));
    const fs = prop(el, 'font-size');
    const sw = prop(el, 'stroke-width');
    const me = {
      k,
      font: fs !== null ? fontPx(fs, inh.font) : inh.font,
      stroke: prop(el, 'stroke') ?? inh.stroke,
      width: sw !== null && Number.isFinite(parseFloat(sw)) ? parseFloat(sw) : inh.width,
      strokeOpacity: prop(el, 'stroke-opacity') ?? inh.strokeOpacity,
    };
    if (tag === 'text' || tag === 'tspan') {
      const own = el.childNodes.filter ? el.childNodes : [...el.childNodes];
      const txt = own.filter((n) => n.nodeType === 3).map((n) => n.nodeValue ?? n.data ?? '').join('').trim();
      if (txt && me.font > 0) texts.push({ pt: me.font * k * PX_TO_PT, text: txt });
    } else if (STROKED.has(tag) && me.stroke && me.stroke !== 'none' && Number(me.strokeOpacity ?? 1) !== 0 && me.width > 0) {
      lines.push({ pt: me.width * k * PX_TO_PT });
    }
    for (const c of el.childNodes) walk(c, me);
  };
  const root = { k: scale, font: 16, stroke: null, width: 1, strokeOpacity: null };
  for (const n of nodes) walk(n, root);
  return { texts, lines };
}

/** The same, from SVG markup (a figure's or a poster panel's string). */
export function measureSvg(markup, opts) {
  return measureNodes(parseMarkup(String(markup || '')), opts);
}

/** The same, from a drawn <svg> element (the page's, or plot/vdom.js's). */
export function measureFigure(svg, opts) {
  if (!svg) return { texts: [], lines: [] };
  return measureNodes([svg], opts);
}

/**
 * What to say about the measured sizes, as status-like messages:
 * { text: [min, max] | null, line: min | null, problems: [{ key, params }] }.
 * limits: figureLimits(template) — { journal, text: [min, max|null], minLine }.
 */
export function figureChecks({ texts = [], lines = [] }, limits) {
  const [tmin, tmax] = limits.text;
  const sizes = texts.map((x) => x.pt);
  const lo = sizes.length ? Math.min(...sizes) : null, hi = sizes.length ? Math.max(...sizes) : null;
  const thin = lines.length ? Math.min(...lines.map((x) => x.pt)) : null;
  const problems = [];
  const eps = 0.005; // 5 pt typed is 6.667 px, measured back as 5.000…
  const small = texts.filter((x) => x.pt < tmin - eps);
  if (small.length) {
    small.sort((a, b) => a.pt - b.pt);
    problems.push({ key: 'check_text_small', params: { size: round(small[0].pt, 1), min: tmin, n: small.length, sample: small[0].text.slice(0, 24) } });
  }
  if (tmax != null) {
    const big = texts.filter((x) => x.pt > tmax + eps);
    if (big.length) {
      big.sort((a, b) => b.pt - a.pt);
      problems.push({ key: 'check_text_large', params: { size: round(big[0].pt, 1), max: tmax, journal: limits.journal || '', n: big.length, sample: big[0].text.slice(0, 24) } });
    }
  }
  const fine = lines.filter((x) => x.pt < limits.minLine - eps);
  if (fine.length) problems.push({ key: 'check_line_thin', params: { size: round(thin, 2), min: limits.minLine, n: fine.length } });
  return { text: lo == null ? null : [round(lo, 1), round(hi, 1)], line: thin == null ? null : round(thin, 2), problems };
}
