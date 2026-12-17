import { SVG_NS } from '../util/dom.js';
// ============================================================
// SERVICES — PDF FONTS: Unicode text in the PDF (λ, μ, ≈, −, ⁻, Å…)
// ============================================================
// jsPDF's standard fonts know only Latin-1: "λ" came out as "»" and
// "cm⁻¹" lost its "−". Before the SVG is converted, the fonts of the
// figure are embedded as TrueType (Identity-H: any Unicode):
//
//   figure font   in the PDF        (metrics close to the screen font)
//   cm / KaTeX    CMU Serif         Computer Modern, as on screen
//   serif         Tinos             metric-compatible with Times
//   sans          Arimo             metric-compatible with Arial
//
// A character the font lacks (CMU has no ≈ ≤ ≥ ∞) goes in a tspan in
// Tinos, which has them: coverage is read from the font's cmap table.
// Only the families and styles the figure uses are read, once per
// session, from assets/fonts/pdf/ (kept in the repository: no request to
// a third party, and the PDF works offline and in the desktop app).
// Sources and licences (SIL OFL 1.1): assets/fonts/pdf/README.md.
// ============================================================

// Relative to this module, so it works from any folder the page is served from.
const BASE = (() => {
  try { return new URL('../../assets/fonts/pdf/', import.meta.url).href; } catch { return 'assets/fonts/pdf/'; }
})();
const CMU = 'cmu/';
const TINOS = 'tinos/';
const ARIMO = 'arimo/';
const INTER = 'inter/';
const SSERIF = 'source-serif-4/';

/** The URL of a font file of this folder (for the screen's FontFace too). */
export const pdfFontUrl = (file) => `${BASE}${file}`;

export const PDF_FONTS = {
  cm: {
    family: 'VxCMUSerif',
    files: {
      normal: `${CMU}cmu-serif-500-roman.ttf`, bold: `${CMU}cmu-serif-700-roman.ttf`,
      italic: `${CMU}cmu-serif-500-italic.ttf`, bolditalic: `${CMU}cmu-serif-700-italic.ttf`,
    },
  },
  serif: {
    family: 'VxTinos',
    files: {
      normal: `${TINOS}Tinos_400Regular.ttf`, bold: `${TINOS}Tinos_700Bold.ttf`,
      italic: `${TINOS}Tinos_400Regular_Italic.ttf`, bolditalic: `${TINOS}Tinos_700Bold_Italic.ttf`,
    },
  },
  // A page's own fonts (services/page.js): Inter and Source Serif 4.
  inter: {
    family: 'VxInter',
    files: {
      normal: `${INTER}Inter_400Regular.ttf`, bold: `${INTER}Inter_700Bold.ttf`,
      italic: `${INTER}Inter_400Regular_Italic.ttf`, bolditalic: `${INTER}Inter_700Bold_Italic.ttf`,
    },
  },
  sourceserif: {
    family: 'VxSourceSerif4',
    files: {
      normal: `${SSERIF}SourceSerif4_400Regular.ttf`, bold: `${SSERIF}SourceSerif4_700Bold.ttf`,
      italic: `${SSERIF}SourceSerif4_400Regular_Italic.ttf`, bolditalic: `${SSERIF}SourceSerif4_700Bold_Italic.ttf`,
    },
  },
  sans: {
    family: 'VxArimo',
    files: {
      normal: `${ARIMO}Arimo_400Regular.ttf`, bold: `${ARIMO}Arimo_700Bold.ttf`,
      italic: `${ARIMO}Arimo_400Regular_Italic.ttf`, bolditalic: `${ARIMO}Arimo_700Bold_Italic.ttf`,
    },
  },
};
/** Where a character the font lacks is looked for. */
const FALLBACK = 'serif';

/** The font set of a CSS font-family list (as plot/renderer.js writes them). */
export function fontKeyOf(fontFamily) {
  const s = String(fontFamily || '').toLowerCase();
  if (/katex|latin modern|cmu|computer modern/.test(s)) return 'cm';
  // A list names its first choice first: Inter or Source Serif 4 before the generic ones.
  const first = s.split(',')[0];
  if (/\binter\b/.test(first)) return 'inter';
  if (/source serif/.test(first)) return 'sourceserif';
  if (/system-ui|sans-serif|helvetica|arial|arimo|roboto|segoe/.test(s)) return 'sans';
  if (/times|serif/.test(s)) return 'serif';
  return 'cm';
}

/** The font set and style of every tspan that sets its own weight or style. */
function styledPieces(svg) {
  return [...svg.querySelectorAll('tspan[font-weight], tspan[font-style]')].map((ts) => ({
    key: fontKeyOf(inherited(ts, 'font-family')),
    style: styleKey(inherited(ts, 'font-weight'), inherited(ts, 'font-style')),
  }));
}

/** 'normal' | 'bold' | 'italic' | 'bolditalic' from font-weight and font-style. */
export function styleKey(weight, style) {
  const bold = /bold|[6-9]00/.test(String(weight || ''));
  const italic = /italic|oblique/.test(String(style || ''));
  return bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal';
}

/**
 * Which characters a TrueType font has: a lookup in its cmap table
 * (format 12, else format 4). Returns has(codePoint) → boolean.
 */
export function cmapCoverage(buffer) {
  const dv = new DataView(buffer);
  const numTables = dv.getUint16(4);
  let cmap = -1;
  for (let i = 0; i < numTables; i++) {
    const r = 12 + 16 * i;
    if (String.fromCharCode(dv.getUint8(r), dv.getUint8(r + 1), dv.getUint8(r + 2), dv.getUint8(r + 3)) === 'cmap') { cmap = dv.getUint32(r + 8); break; }
  }
  if (cmap < 0) return () => false;
  let f4 = -1, f12 = -1;
  const n = dv.getUint16(cmap + 2);
  for (let i = 0; i < n; i++) {
    const r = cmap + 4 + 8 * i;
    const pid = dv.getUint16(r), eid = dv.getUint16(r + 2), at = cmap + dv.getUint32(r + 4);
    const unicode = pid === 0 || (pid === 3 && (eid === 1 || eid === 10));
    if (!unicode) continue;
    const fmt = dv.getUint16(at);
    if (fmt === 12 && f12 < 0) f12 = at;
    if (fmt === 4 && f4 < 0) f4 = at;
  }
  if (f12 >= 0) {
    const groups = dv.getUint32(f12 + 12);
    return (code) => {
      let lo = 0, hi = groups - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1, g = f12 + 16 + 12 * mid;
        const start = dv.getUint32(g), end = dv.getUint32(g + 4);
        if (code < start) hi = mid - 1;
        else if (code > end) lo = mid + 1;
        else return dv.getUint32(g + 8) + (code - start) !== 0;
      }
      return false;
    };
  }
  if (f4 < 0) return () => false;
  const segX2 = dv.getUint16(f4 + 6), segs = segX2 / 2;
  const endAt = f4 + 14, startAt = endAt + segX2 + 2, deltaAt = startAt + segX2, rangeAt = deltaAt + segX2;
  return (code) => {
    if (code > 0xffff) return false;
    for (let i = 0; i < segs; i++) {
      if (dv.getUint16(endAt + 2 * i) < code) continue;
      const start = dv.getUint16(startAt + 2 * i);
      if (start > code) return false;
      const delta = dv.getUint16(deltaAt + 2 * i), ro = dv.getUint16(rangeAt + 2 * i);
      if (ro === 0) return ((code + delta) & 0xffff) !== 0;
      const g = dv.getUint16(rangeAt + 2 * i + ro + 2 * (code - start));
      return g !== 0 && ((g + delta) & 0xffff) !== 0;
    }
    return false;
  };
}

/**
 * Splits a text into runs by font: [{ text, fallback }] where fallback
 * marks characters the main font lacks (and the fallback font has).
 */
export function splitByCoverage(text, has, hasFallback = () => true) {
  const runs = [];
  for (const ch of String(text)) {
    const cp = ch.codePointAt(0);
    const fb = !has(cp) && cp > 0x20 && hasFallback(cp);
    const last = runs[runs.length - 1];
    if (last && last.fallback === fb) last.text += ch;
    else runs.push({ text: ch, fallback: fb });
  }
  return runs;
}

// ── In the page ─────────────────────────────────────────────

const cache = new Map(); // path → Promise<{ base64, has }>

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fetchFont(path, fetcher = fetch) {
  if (!cache.has(path)) {
    const p = fetcher(BASE + path).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return r.arrayBuffer();
    }).then((buf) => ({ base64: toBase64(buf), has: cmapCoverage(buf), buffer: buf }));
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return cache.get(path);
}

const pageFonts = new Set();
async function addPageFont(family, style, f) {
  const id = `${family}|${style}`;
  if (pageFonts.has(id) || typeof FontFace === 'undefined') return;
  const face = new FontFace(family, f.buffer, {
    weight: style.startsWith('bold') ? '700' : '400',
    style: style.endsWith('italic') ? 'italic' : 'normal',
  });
  await face.load();
  document.fonts.add(face);
  pageFonts.add(id);
}

const inherited = (el, attr) => el.closest?.(`[${attr}]`)?.getAttribute(attr) || '';

/**
 * Embeds the fonts the SVG uses into the jsPDF document and rewrites the
 * SVG (a copy, about to be converted) to use them, with tspans in the
 * fallback font where a character is missing. Returns true when done,
 * false when the fonts could not be had (the PDF then uses the standard ones).
 */
export async function embedPdfFonts(doc, svg, { fetcher } = {}) {
  const texts = [...svg.querySelectorAll('text')];
  if (!texts.length) return true;
  // What is needed: font set and style of every text.
  const uses = texts.map((t) => ({
    t,
    key: fontKeyOf(inherited(t, 'font-family')),
    style: styleKey(inherited(t, 'font-weight'), inherited(t, 'font-style')),
  }));
  const wanted = new Map();
  const want = (key, style) => wanted.set(`${key}|${style}`, { key, style });
  for (const u of uses) want(u.key, u.style);
  // Bold and italic pieces inside a text (\textbf, \textit: tspans).
  for (const s of styledPieces(svg)) want(s.key, s.style);
  let fonts;
  try {
    const load = async (map) => Object.fromEntries(await Promise.all([...map.values()].map(async ({ key, style }) => [`${key}|${style}`, await fetchFont(PDF_FONTS[key].files[style], fetcher)])));
    fonts = await load(wanted);
    // The fallback font in the styles of texts that need it.
    const extra = new Map();
    for (const u of uses) {
      if (u.key === FALLBACK) continue;
      const has = fonts[`${u.key}|${u.style}`].has;
      if ([...u.t.textContent].some((ch) => !has(ch.codePointAt(0)) && ch.codePointAt(0) > 0x20)) extra.set(`${FALLBACK}|${u.style}`, { key: FALLBACK, style: u.style });
    }
    for (const k of wanted.keys()) extra.delete(k);
    Object.assign(fonts, await load(extra));
  } catch (err) {
    console.warn('PDF fonts not available, standard fonts used:', err);
    return false;
  }
  for (const [id, f] of Object.entries(fonts)) {
    const [key, style] = id.split('|');
    const file = `${PDF_FONTS[key].family}-${style}.ttf`;
    doc.addFileToVFS(file, f.base64);
    doc.addFont(file, PDF_FONTS[key].family, style, undefined, 'Identity-H');
    // svg2pdf measures text in the page (canvas): the page must know the
    // font too, or the pieces of a line (sub- and superscripts) overlap.
    await addPageFont(PDF_FONTS[key].family, style, f);
  }
  for (const u of uses) {
    u.t.setAttribute('font-family', PDF_FONTS[u.key].family);
    const fb = fonts[`${FALLBACK}|${u.style}`];
    if (u.key === FALLBACK || !fb) continue;
    const has = fonts[`${u.key}|${u.style}`].has;
    // Text nodes of this <text> and its tspans (not nested texts).
    const walker = document.createTreeWalker(u.t, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const runs = splitByCoverage(node.nodeValue, has, fb.has);
      if (!runs.some((r) => r.fallback)) continue;
      const frag = document.createDocumentFragment();
      for (const r of runs) {
        if (!r.fallback) { frag.appendChild(document.createTextNode(r.text)); continue; }
        const ts = document.createElementNS(SVG_NS, 'tspan');
        ts.setAttribute('font-family', PDF_FONTS[FALLBACK].family);
        ts.textContent = r.text;
        frag.appendChild(ts);
      }
      node.parentNode.replaceChild(frag, node);
    }
  }
  return true;
}

// ── The same fonts in a PNG/JPEG ────────────────────────────
// A SVG drawn as an image cannot see the page's fonts: without them a
// raster export falls back to whatever the system has. The fonts the
// figure uses go inside the SVG copy as @font-face with data: URLs.

/** @font-face rules for the fonts the SVG's texts use; '' when there is no text. */
export async function rasterFontFaces(svg, { fetcher } = {}) {
  const texts = [...svg.querySelectorAll('text')];
  if (!texts.length) return '';
  const uses = texts.map((t) => ({
    t,
    key: fontKeyOf(inherited(t, 'font-family')),
    style: styleKey(inherited(t, 'font-weight'), inherited(t, 'font-style')),
  }));
  const wanted = new Map();
  for (const u of [...uses, ...styledPieces(svg)]) {
    wanted.set(`${u.key}|${u.style}`, { key: u.key, style: u.style });
    // The fallback font in the same style, for the characters a font lacks.
    wanted.set(`${FALLBACK}|${u.style}`, { key: FALLBACK, style: u.style });
  }
  const fonts = await Promise.all([...wanted.values()].map(async ({ key, style }) => ({ key, style, f: await fetchFont(PDF_FONTS[key].files[style], fetcher) })));
  for (const u of uses) {
    const orig = inherited(u.t, 'font-family');
    u.t.setAttribute('font-family', `${PDF_FONTS[u.key].family}, ${PDF_FONTS[FALLBACK].family}${orig ? `, ${orig}` : ''}`);
  }
  return fonts.map(({ key, style, f }) => `@font-face{font-family:${PDF_FONTS[key].family};src:url(data:font/ttf;base64,${f.base64}) format("truetype");font-weight:${style.startsWith('bold') ? 700 : 400};font-style:${style.endsWith('italic') ? 'italic' : 'normal'}}`).join('');
}

// ── Raised and lowered text for the PDF ─────────────────────
// svg2pdf ignores baseline-shift (super/sub): the text would stay on the
// line. Each shifted tspan gets the same shift as a dy, and the text
// after it a dy back (summed into a dy it already has).

const SHIFT = { super: -0.35, sub: 0.2 };

/** Font size in user units of an element (px, a number, or em of its parent's). */
export function fontSizeOf(el, fallback = 16) {
  if (!el || el.nodeType !== 1) return fallback;
  const v = el.getAttribute('font-size');
  const parent = () => fontSizeOf(el.parentNode, fallback);
  if (!v) return parent();
  const m = /^\s*([\d.]+)\s*(px|em|%)?\s*$/.exec(v);
  if (!m) return parent();
  const n = Number(m[1]);
  return m[2] === 'em' ? n * parent() : m[2] === '%' ? (n / 100) * parent() : n;
}

/** A dy in user units ('1.2em' is of the element's own font size). */
function dyOf(el) {
  const v = el.getAttribute('dy');
  if (!v) return 0;
  const m = /^\s*(-?[\d.]+)\s*(em|px)?\s*$/.exec(v);
  if (!m) return 0;
  return m[2] === 'em' ? Number(m[1]) * fontSizeOf(el) : Number(m[1]);
}

export function flattenBaselineShift(svg, doc = svg.ownerDocument) {
  const fmt = (v) => String(Math.round(v * 1000) / 1000);
  for (const ts of [...svg.querySelectorAll('tspan[baseline-shift]')]) {
    const v = ts.getAttribute('baseline-shift');
    ts.removeAttribute('baseline-shift');
    // A keyword (of the text's size), or a length ('-0.3em': of its own size; up is +).
    const len = /^\s*(-?[\d.]+)(em|px)?\s*$/.exec(v);
    let shift;
    if (SHIFT[v] !== undefined) shift = SHIFT[v] * fontSizeOf(ts.parentNode);
    else if (len) shift = -Number(len[1]) * (len[2] === 'em' ? fontSizeOf(ts) : 1);
    else continue;
    ts.setAttribute('dy', fmt(dyOf(ts) + shift));
    // What follows it on the same line goes back by the same amount.
    let node = ts;
    const text = ts.closest('text');
    while (node && !node.nextSibling && node.parentNode !== text) node = node.parentNode;
    const next = node?.nextSibling;
    if (!next) continue;
    if (next.nodeType === 3) {
      const back = doc.createElementNS(SVG_NS, 'tspan');
      back.setAttribute('dy', fmt(-shift));
      next.parentNode.replaceChild(back, next);
      back.appendChild(next);
    } else if (next.nodeType === 1) {
      next.setAttribute('dy', fmt(dyOf(next) - shift));
    }
  }
}
