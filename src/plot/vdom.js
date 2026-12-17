// ============================================================
// PLOT — A SMALL SVG DOM, for drawing without a browser
// ============================================================
// The figure code (renderer.js, annotations.js, richText.js, chem/)
// builds an SVG with createElementNS, setAttribute and appendChild. Here
// is that much of the DOM, and no more, so the same code draws in Node
// (the command line, a server) and its result is the same SVG text:
//   elements, text nodes, attributes, children, classList, dataset,
//   style; innerHTML for small SVG markup; querySelector(All) for simple
//   selectors; getBBox and getComputedTextLength measured with the
//   bundled fonts' own metrics (fontMetrics.js), not with a screen.
// installDocument() puts a `document` on globalThis when there is none.
//
// What it does not do: layout of HTML, events, CSS. Not needed to draw.
// ============================================================

import { readFontMetrics, textEm } from './fontMetrics.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';

// ── Text measures ──────────────────────────────────────────────

let loadFont = null;              // (relativePath) => ArrayBuffer | null
const fontCache = new Map();

/** How font files are read here: a function from 'tinos/Tinos_400Regular.ttf' to its bytes. */
export function setFontLoader(fn) { loadFont = fn; fontCache.clear(); }

const FILES = {
  cm: ['cmu/cmu-serif-500-roman.ttf', 'cmu/cmu-serif-700-roman.ttf', 'cmu/cmu-serif-500-italic.ttf', 'cmu/cmu-serif-700-italic.ttf'],
  serif: ['tinos/Tinos_400Regular.ttf', 'tinos/Tinos_700Bold.ttf', 'tinos/Tinos_400Regular_Italic.ttf', 'tinos/Tinos_700Bold_Italic.ttf'],
  sans: ['arimo/Arimo_400Regular.ttf', 'arimo/Arimo_700Bold.ttf', 'arimo/Arimo_400Regular_Italic.ttf', 'arimo/Arimo_700Bold_Italic.ttf'],
  inter: ['inter/Inter_400Regular.ttf', 'inter/Inter_700Bold.ttf', 'inter/Inter_400Regular_Italic.ttf', 'inter/Inter_700Bold_Italic.ttf'],
  sourceserif: ['source-serif-4/SourceSerif4_400Regular.ttf', 'source-serif-4/SourceSerif4_700Bold.ttf', 'source-serif-4/SourceSerif4_400Regular_Italic.ttf', 'source-serif-4/SourceSerif4_700Bold_Italic.ttf'],
};

/** Which bundled font a font-family list means (the PDF's choice: services/pdfFonts.js). */
export function fontKey(family) {
  const s = String(family || '').toLowerCase();
  if (/katex|latin modern|cmu|computer modern/.test(s)) return 'cm';
  const first = s.split(',')[0];
  if (/\binter\b/.test(first)) return 'inter';
  if (/source serif/.test(first)) return 'sourceserif';
  if (/system-ui|sans-serif|helvetica|arial|arimo|roboto|segoe/.test(s)) return 'sans';
  if (/times|serif/.test(s)) return 'serif';
  return 'cm';
}

function metricsFor(family, weight, style) {
  const bold = /bold|[6-9]00/.test(String(weight || ''));
  const italic = /italic|oblique/.test(String(style || ''));
  const file = FILES[fontKey(family)][(bold ? 1 : 0) + (italic ? 2 : 0)];
  if (!fontCache.has(file)) {
    let m = null;
    try { const b = loadFont?.(file); if (b) m = readFontMetrics(b); } catch { m = null; }
    fontCache.set(file, m);
  }
  return fontCache.get(file);
}

/** Width (px) of a text at a size, in a font; an estimate when no font file is at hand. */
export function measureText(text, sizePx, family, weight = '', style = '') {
  const m = metricsFor(family, weight, style);
  return m ? textEm(m, text) * sizePx : String(text).length * sizePx * 0.55;
}

function verticalOf(family, weight, style) {
  const m = metricsFor(family, weight, style);
  return m ? { ascent: m.ascent, descent: m.descent } : { ascent: 0.9, descent: 0.22 };
}

// ── Nodes ──────────────────────────────────────────────────────

class VText {
  constructor(text) { this.nodeType = 3; this.nodeName = '#text'; this.data = String(text); this.parentNode = null; }
  get textContent() { return this.data; }
  set textContent(v) { this.data = String(v ?? ''); }
  get nodeValue() { return this.data; }
  cloneNode() { return new VText(this.data); }
  remove() { this.parentNode?.removeChild(this); }
}

const toKebab = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const toCamel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function styleObject(owner) {
  const props = new Map();
  const target = {
    setProperty(k, v) { if (v === '' || v === null || v === undefined) props.delete(k); else props.set(k, String(v)); },
    getPropertyValue(k) { return props.get(k) ?? ''; },
    removeProperty(k) { props.delete(k); },
    get cssText() { return [...props].map(([k, v]) => `${k}: ${v}`).join('; '); },
    set cssText(s) { props.clear(); for (const part of String(s).split(';')) { const i = part.indexOf(':'); if (i > 0) props.set(part.slice(0, i).trim(), part.slice(i + 1).trim()); } },
  };
  owner._style = props;
  return new Proxy(target, {
    get(t, k) { if (k in t) return t[k]; return typeof k === 'string' ? props.get(toKebab(k)) ?? '' : undefined; },
    set(t, k, v) { if (k === 'cssText') { t.cssText = v; return true; } t.setProperty(toKebab(String(k)), v); return true; },
  });
}

export class VElement {
  constructor(tag, ns = SVG_NS, doc = null) {
    this.nodeType = 1;
    this.tagName = tag;
    this.nodeName = tag;
    this.localName = tag;
    this.namespaceURI = ns;
    this.ownerDocument = doc;
    this.attrs = new Map();
    this.childNodes = [];
    this.parentNode = null;
    this.style = styleObject(this);
    const el = this;
    this.classList = {
      add: (...c) => { const s = new Set(el.className.split(/\s+/).filter(Boolean)); c.forEach((x) => s.add(x)); el.className = [...s].join(' '); },
      remove: (...c) => { const s = new Set(el.className.split(/\s+/).filter(Boolean)); c.forEach((x) => s.delete(x)); el.className = [...s].join(' '); },
      contains: (c) => el.className.split(/\s+/).includes(c),
      toggle: (c, on) => { const has = el.classList.contains(c); const want = on === undefined ? !has : !!on; if (want && !has) el.classList.add(c); if (!want && has) el.classList.remove(c); return want; },
    };
    this.dataset = new Proxy({}, {
      get: (_, k) => (typeof k === 'string' ? el.getAttribute(`data-${toKebab(k)}`) ?? undefined : undefined),
      set: (_, k, v) => { el.setAttribute(`data-${toKebab(String(k))}`, String(v)); return true; },
      deleteProperty: (_, k) => { el.removeAttribute(`data-${toKebab(String(k))}`); return true; },
      has: (_, k) => el.hasAttribute(`data-${toKebab(String(k))}`),
      ownKeys: () => [...el.attrs.keys()].filter((a) => a.startsWith('data-')).map((a) => toCamel(a.slice(5))),
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    });
  }

  // attributes
  setAttribute(k, v) { this.attrs.set(String(k), String(v)); }
  setAttributeNS(_ns, k, v) { this.setAttribute(k, v); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  getAttributeNS(_ns, k) { return this.getAttribute(k) ?? this.getAttribute(`xlink:${k}`); }
  hasAttribute(k) { return this.attrs.has(k); }
  removeAttribute(k) { this.attrs.delete(k); }
  get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })); }
  get id() { return this.getAttribute('id') || ''; }
  set id(v) { this.setAttribute('id', v); }
  get className() { return this.getAttribute('class') || ''; }
  set className(v) { if (v) this.setAttribute('class', v); else this.removeAttribute('class'); }

  // tree
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { const c = this.children; return c[c.length - 1] || null; }
  get childElementCount() { return this.children.length; }
  get nextSibling() { const p = this.parentNode; if (!p) return null; const i = p.childNodes.indexOf(this); return p.childNodes[i + 1] || null; }
  get previousSibling() { const p = this.parentNode; if (!p) return null; const i = p.childNodes.indexOf(this); return i > 0 ? p.childNodes[i - 1] : null; }
  get isConnected() { return true; }
  _adopt(n) {
    if (typeof n === 'string' || typeof n === 'number') n = new VText(n);
    if (n && n.nodeType === 11) return n.childNodes.splice(0).map((c) => { c.parentNode = null; return c; });
    n.parentNode?.removeChild(n);
    n.parentNode = this;
    return [n];
  }
  appendChild(n) { const list = this._adopt(n); list.forEach((c) => { c.parentNode = this; this.childNodes.push(c); }); return n; }
  append(...ns) { ns.forEach((n) => this.appendChild(n)); }
  prepend(...ns) { [...ns].reverse().forEach((n) => this.insertBefore(n, this.firstChild)); }
  insertBefore(n, ref) {
    if (!ref) return this.appendChild(n);
    const list = this._adopt(n);
    const i = this.childNodes.indexOf(ref);
    list.forEach((c) => { c.parentNode = this; });
    this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, ...list);
    return n;
  }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) { this.childNodes.splice(i, 1); n.parentNode = null; } return n; }
  replaceChild(n, old) { this.insertBefore(n, old); return this.removeChild(old); }
  replaceChildren(...ns) { this.childNodes.forEach((c) => { c.parentNode = null; }); this.childNodes = []; this.append(...ns); }
  remove() { this.parentNode?.removeChild(this); }
  contains(n) { for (let p = n; p; p = p.parentNode) if (p === this) return true; return false; }
  closest(sel) { for (let p = this; p && p.nodeType === 1; p = p.parentNode) if (matches(p, sel)) return p; return null; }
  matches(sel) { return matches(this, sel); }
  cloneNode(deep = false) {
    const c = new VElement(this.tagName, this.namespaceURI, this.ownerDocument);
    for (const [k, v] of this.attrs) c.attrs.set(k, v);
    for (const [k, v] of this._style) c._style.set(k, v);
    if (deep) for (const ch of this.childNodes) c.appendChild(ch.cloneNode(true));
    return c;
  }

  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) { this.childNodes.forEach((c) => { c.parentNode = null; }); this.childNodes = []; if (v !== '' && v !== null && v !== undefined) this.appendChild(new VText(v)); }
  get innerHTML() { return this.childNodes.map((n) => serialize(n)).join(''); }
  set innerHTML(s) { this.replaceChildren(...parseMarkup(String(s), this.ownerDocument)); }
  get outerHTML() { return serialize(this); }
  insertAdjacentHTML(where, s) { const nodes = parseMarkup(String(s), this.ownerDocument); if (/^afterbegin$/i.test(where)) this.prepend(...nodes); else this.append(...nodes); }

  querySelectorAll(sel) { const out = []; walk(this, (n) => { if (n !== this && matches(n, sel)) out.push(n); }); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  getElementsByTagName(tag) { return this.querySelectorAll(tag); }

  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() { return true; }
  focus() {}
  getBoundingClientRect() { const b = this.getBBox(); return { x: b.x, y: b.y, left: b.x, top: b.y, width: b.width, height: b.height, right: b.x + b.width, bottom: b.y + b.height }; }
  getScreenCTM() { return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return this; } }; }
  get viewBox() {
    const v = (this.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    return { baseVal: v.length === 4 && v.every(Number.isFinite) ? { x: v[0], y: v[1], width: v[2], height: v[3] } : null };
  }

  /** The font of this element, as it would be inherited. */
  _font() {
    const get = (k) => { for (let p = this; p && p.nodeType === 1; p = p.parentNode) { const v = p.getAttribute(k) ?? p._style.get(k); if (v !== null && v !== undefined && v !== '' && v !== 'inherit') return v; } return null; };
    return { family: get('font-family') || 'serif', weight: get('font-weight') || '', style: get('font-style') || '' };
  }
  _fontSize(parentPx = null) {
    const own = this.getAttribute('font-size') ?? this._style.get('font-size');
    const up = parentPx ?? (this.parentNode?.nodeType === 1 ? this.parentNode._fontSize() : 16);
    if (own === null || own === undefined || own === '') return up;
    const s = String(own).trim();
    if (s.endsWith('em')) return parseFloat(s) * up;
    if (s.endsWith('%')) return (parseFloat(s) / 100) * up;
    const v = parseFloat(s);
    return Number.isFinite(v) ? (s.endsWith('pt') ? (v * 4) / 3 : v) : up;
  }
  /** Width of a text element's characters, each run in its own size and style. */
  getComputedTextLength() {
    let w = 0;
    const run = (node, px) => {
      for (const c of node.childNodes) {
        if (c.nodeType === 3) { const f = node._font(); w += measureText(c.data, px, f.family, f.weight, f.style); }
        else if (c.nodeType === 1 && c.getAttribute('display') !== 'none') run(c, c._fontSize(px));
      }
    };
    run(this, this._fontSize());
    return w;
  }
  getBBox() { return bboxOf(this); }
}

class VFragment extends VElement {
  constructor(doc) { super('#document-fragment', null, doc); this.nodeType = 11; }
}

function walk(n, fn) { for (const c of n.childNodes) if (c.nodeType === 1) { fn(c); walk(c, fn); } }

// ── Selectors (simple: tag, .class, #id, [attr], [attr=v], lists, descendants) ──

function matchSimple(el, part) {
  const re = /([a-zA-Z][\w-]*)|\.([\w-]+)|#([\w-]+)|\[([\w:-]+)(?:([~^$*|]?=)["']?([^"'\]]*)["']?)?\]|(\*)/g;
  let m, any = false;
  while ((m = re.exec(part))) {
    any = true;
    if (m[1] && el.tagName.toLowerCase() !== m[1].toLowerCase()) return false;
    if (m[2] && !el.classList.contains(m[2])) return false;
    if (m[3] && el.id !== m[3]) return false;
    if (m[4]) {
      const v = el.getAttribute(m[4]);
      if (v === null) return false;
      if (m[5] === '=' && v !== m[6]) return false;
      if (m[5] === '^=' && !v.startsWith(m[6])) return false;
      if (m[5] === '*=' && !v.includes(m[6])) return false;
    }
  }
  return any;
}
function matches(el, sel) {
  return String(sel).split(',').some((alt) => {
    const parts = alt.trim().split(/\s+/);
    if (!matchSimple(el, parts[parts.length - 1])) return false;
    let p = el.parentNode;
    for (let i = parts.length - 2; i >= 0; i--) {
      while (p && p.nodeType === 1 && !matchSimple(p, parts[i])) p = p.parentNode;
      if (!p || p.nodeType !== 1) return false;
      p = p.parentNode;
    }
    return true;
  });
}

// ── Boxes ──────────────────────────────────────────────────────

const num = (v, d = 0) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; };

function translateOf(el) {
  const tr = el.getAttribute('transform');
  if (!tr) return [0, 0, 1];
  let x = 0, y = 0, s = 1;
  for (const m of tr.matchAll(/(translate|scale)\(([^)]*)\)/g)) {
    const a = m[2].split(/[\s,]+/).map(Number);
    if (m[1] === 'translate') { x += (a[0] || 0) * s; y += (a[1] || 0) * s; } else s *= a[0] || 1;
  }
  return [x, y, s];
}

function union(boxes) {
  const b = boxes.filter(Boolean);
  if (!b.length) return null;
  const x0 = Math.min(...b.map((q) => q.x)), y0 = Math.min(...b.map((q) => q.y));
  const x1 = Math.max(...b.map((q) => q.x + q.width)), y1 = Math.max(...b.map((q) => q.y + q.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

function pathBox(d) {
  // Absolute and relative moves and lines, curves by their points: a box that holds the shape.
  const toks = String(d || '').match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || [];
  let cx = 0, cy = 0, cmd = 'M', i = 0;
  const xs = [], ys = [];
  const nums = () => { const out = []; while (i < toks.length && !/^[a-zA-Z]$/.test(toks[i])) out.push(Number(toks[i++])); return out; };
  while (i < toks.length) {
    if (/^[a-zA-Z]$/.test(toks[i])) cmd = toks[i++];
    const a = nums();
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const step = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 }[C] ?? 2;
    if (!step) { continue; }
    for (let k = 0; k + step <= a.length; k += step) {
      const seg = a.slice(k, k + step);
      if (C === 'H') { cx = rel ? cx + seg[0] : seg[0]; } else if (C === 'V') { cy = rel ? cy + seg[0] : seg[0]; } else if (C === 'A') { cx = rel ? cx + seg[5] : seg[5]; cy = rel ? cy + seg[6] : seg[6]; } else {
        for (let q = 0; q < step; q += 2) { const px = rel ? cx + seg[q] : seg[q], py = rel ? cy + seg[q + 1] : seg[q + 1]; xs.push(px); ys.push(py); }
        cx = rel ? cx + seg[step - 2] : seg[step - 2]; cy = rel ? cy + seg[step - 1] : seg[step - 1];
      }
      xs.push(cx); ys.push(cy);
    }
  }
  if (!xs.length) return null;
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { x: x0, y: y0, width: Math.max(...xs) - x0, height: Math.max(...ys) - y0 };
}

function textBox(el) {
  const px = el._fontSize();
  const f = el._font();
  const w = el.getComputedTextLength();
  const v = verticalOf(f.family, f.weight, f.style);
  let x = num(el.getAttribute('x')), y = num(el.getAttribute('y'));
  x += num(el.getAttribute('dx')); y += num(el.getAttribute('dy'));
  const anchor = el.getAttribute('text-anchor') || el._style.get('text-anchor') || 'start';
  if (anchor === 'middle') x -= w / 2; else if (anchor === 'end') x -= w;
  const base = el.getAttribute('dominant-baseline') || '';
  if (/middle|central/.test(base)) y += ((v.ascent - v.descent) / 2) * px;
  else if (/hanging|text-before-edge/.test(base)) y += v.ascent * px;
  return { x, y: y - v.ascent * px, width: w, height: (v.ascent + v.descent) * px };
}

function bboxOf(el) {
  const tag = el.tagName.toLowerCase();
  if (tag === 'text') return el.textContent ? textBox(el) : { x: num(el.getAttribute('x')), y: num(el.getAttribute('y')), width: 0, height: 0 };
  if (tag === 'rect' || tag === 'image' || tag === 'use' || tag === 'foreignobject') return { x: num(el.getAttribute('x')), y: num(el.getAttribute('y')), width: num(el.getAttribute('width')), height: num(el.getAttribute('height')) };
  if (tag === 'line') { const x1 = num(el.getAttribute('x1')), x2 = num(el.getAttribute('x2')), y1 = num(el.getAttribute('y1')), y2 = num(el.getAttribute('y2')); return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }; }
  if (tag === 'circle' || tag === 'ellipse') { const rx = num(el.getAttribute('r') ?? el.getAttribute('rx')), ry = num(el.getAttribute('r') ?? el.getAttribute('ry')); return { x: num(el.getAttribute('cx')) - rx, y: num(el.getAttribute('cy')) - ry, width: 2 * rx, height: 2 * ry }; }
  if (tag === 'path') return pathBox(el.getAttribute('d')) || { x: 0, y: 0, width: 0, height: 0 };
  if (tag === 'polyline' || tag === 'polygon') return pathBox(`M${el.getAttribute('points') || ''}`) || { x: 0, y: 0, width: 0, height: 0 };
  if (['defs', 'clippath', 'mask', 'lineargradient', 'radialgradient', 'title', 'desc', 'style', 'marker', 'pattern', 'symbol'].includes(tag)) return null;
  // A group (or an svg): its children's boxes, each moved by its own translate.
  const boxes = el.children.map((c) => {
    if (c.getAttribute('display') === 'none' || c.getAttribute('visibility') === 'hidden') return null;
    const b = bboxOf(c);
    if (!b) return null;
    const [tx, ty, s] = translateOf(c);
    return { x: tx + b.x * s, y: ty + b.y * s, width: b.width * s, height: b.height * s };
  });
  return union(boxes) || { x: 0, y: 0, width: 0, height: 0 };
}

// ── Markup in and out ──────────────────────────────────────────

const ESC_TEXT = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const ESC_ATTR = { ...ESC_TEXT, '"': '&quot;' };
const escText = (s) => String(s).replace(/[&<>]/g, (c) => ESC_TEXT[c]);
const escAttr = (s) => String(s).replace(/[&<>"]/g, (c) => ESC_ATTR[c]);

/** The SVG (or any node) as XML text. */
export function serialize(n, { root = false } = {}) {
  if (n.nodeType === 3) return escText(n.data);
  if (n.nodeType === 11) return n.childNodes.map((c) => serialize(c)).join('');
  const attrs = [...n.attrs];
  if (root && n.tagName === 'svg') {
    if (!n.attrs.has('xmlns')) attrs.unshift(['xmlns', SVG_NS]);
    if (!n.attrs.has('xmlns:xlink') && [...walkAll(n)].some((e) => e.attrs?.has('xlink:href'))) attrs.push(['xmlns:xlink', XLINK]);
  }
  if (n._style.size) attrs.push(['style', [...n._style].map(([k, v]) => `${k}: ${v}`).join('; ')]);
  const open = `<${n.tagName}${attrs.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('')}`;
  if (!n.childNodes.length) return `${open}/>`;
  return `${open}>${n.childNodes.map((c) => serialize(c)).join('')}</${n.tagName}>`;
}
function* walkAll(n) { yield n; for (const c of n.childNodes || []) if (c.nodeType === 1) yield* walkAll(c); }

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const unEnt = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m));

/** Well-formed SVG markup into nodes (for innerHTML, and to read a picture). */
export function parseMarkup(s, doc = null) {
  const root = new VFragment(doc);
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/gi;
  let m;
  while ((m = re.exec(s))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.appendChild(new VText(m[1]));
    else if (m[2]) { if (stack.length > 1) stack.pop(); }
    else if (m[3]) {
      const el = new VElement(m[3], SVG_NS, doc);
      for (const a of m[4].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) el.setAttribute(a[1], unEnt(a[2] ?? a[3]));
      top.appendChild(el);
      if (!m[5]) stack.push(el);
    } else if (m[6] !== undefined && m[6] !== '') {
      if (stack.length > 1 || m[6].trim()) top.appendChild(new VText(unEnt(m[6])));
    }
  }
  return root.childNodes.splice(0).map((c) => { c.parentNode = null; return c; });
}

// ── The document ───────────────────────────────────────────────

/** A canvas whose 2D context only measures text (what the figure asks of it). */
function fakeCanvas(doc) {
  const c = new VElement('canvas', 'http://www.w3.org/1999/xhtml', doc);
  let font = '16px serif';
  const ctx = {
    get font() { return font; }, set font(v) { font = String(v); },
    measureText(text) {
      const m = /(?:(italic|oblique)\s+)?(?:(bold|[1-9]00)\s+)?([\d.]+)px\s+(.+)$/i.exec(font.trim()) || [];
      return { width: measureText(text, Number(m[3]) || 16, m[4] || 'serif', m[2] || '', m[1] || '') };
    },
  };
  for (const k of ['clearRect', 'fillRect', 'strokeRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'stroke', 'fill', 'rect', 'clip', 'save', 'restore', 'setTransform', 'scale', 'translate', 'arc', 'setLineDash', 'fillText']) ctx[k] = () => {};
  c.getContext = () => ctx;
  c.width = 300; c.height = 150;
  return c;
}

export function createDocument() {
  const doc = {
    nodeType: 9,
    createElementNS: (ns, tag) => new VElement(tag, ns, doc),
    createElement: (tag) => (String(tag).toLowerCase() === 'canvas' ? fakeCanvas(doc) : new VElement(tag, 'http://www.w3.org/1999/xhtml', doc)),
    createTextNode: (s) => new VText(s),
    createDocumentFragment: () => new VFragment(doc),
    getElementById: (id) => (doc.body.querySelector(`#${id}`)),
    querySelector: (s) => doc.body.querySelector(s),
    querySelectorAll: (s) => doc.body.querySelectorAll(s),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    fonts: { ready: Promise.resolve(), check: () => true, load: async () => [] },
  };
  doc.body = new VElement('body', 'http://www.w3.org/1999/xhtml', doc);
  doc.documentElement = doc.body;
  return doc;
}

/**
 * A `document` for code that draws, when there is none (Node). Returns
 * the document in use (the real one in a browser).
 */
export function installDocument() {
  if (typeof globalThis.document !== 'undefined') return globalThis.document;
  const doc = createDocument();
  globalThis.document = doc;
  // No `window`: code that checks for one (to start the app) must not think it is in a browser.
  if (typeof globalThis.requestAnimationFrame === 'undefined') globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0);
  if (typeof globalThis.XMLSerializer === 'undefined') globalThis.XMLSerializer = class { serializeToString(n) { return serialize(n, { root: true }); } };
  return doc;
}
