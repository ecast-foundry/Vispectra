// ============================================================
// SERVICES — SVG PICTURES AS DRAWINGS (for export)
// ============================================================
// A note can be a picture made elsewhere: a mechanism from ChemDraw or
// Ketcher, a scheme from Inkscape. On screen it is an <image> (the browser
// draws an SVG inside an <image> without running anything in it). On
// export, an <image> holding an SVG would be lost (svg2pdf leaves it out of
// the PDF) or stay a sealed box (in an SVG file). So the copy that is
// exported gets the picture's own drawing in its place, as vectors:
//
//   - parsed apart (DOMParser: nothing in it runs), then cleaned: no
//     scripts, no foreign HTML, no event handlers, no links out (only
//     #ids and pictures carried inside as data: URLs);
//   - its ids and classes renamed, and its CSS scoped to it, so nothing
//     of it touches the figure (nor two pictures each other);
//   - fitted into the picture's box as the <image> was (viewBox, "meet"),
//     clipped to it, with the picture's opacity.
//
// inlineSvgImages(svg) does that to every such <image> of a copy.
// ============================================================

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';

/** The SVG text of a data: URL (base64, or percent-encoded); null if not one. */
export function svgFromDataUrl(href) {
  const m = /^data:image\/svg\+xml(;[^,]*)?,(.*)$/is.exec(String(href || ''));
  if (!m) return null;
  try {
    if (/;base64/i.test(m[1] || '')) {
      const bin = atob(m[2].replace(/\s+/g, ''));
      return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    }
    return decodeURIComponent(m[2]);
  } catch {
    return null;
  }
}

/** An SVG text as a data: URL (for a picture pasted as markup). */
export function svgToDataUrl(text) {
  const bytes = new TextEncoder().encode(String(text));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}

/** The <svg>…</svg> in a text (pasted markup, or HTML around it); null if none. */
export function svgInText(text) {
  const m = /<svg[\s>][\s\S]*<\/svg>/i.exec(String(text || ''));
  return m ? m[0] : null;
}

/** Width / height of an SVG from its viewBox (or width and height); 0 if unknown. */
export function svgAspect(text) {
  const head = /<svg[^>]*>/i.exec(String(text || ''))?.[0] || '';
  const vb = /viewBox\s*=\s*["']([^"']+)["']/i.exec(head)?.[1]?.trim().split(/[\s,]+/).map(Number);
  if (vb?.length === 4 && vb[2] > 0 && vb[3] > 0) return vb[2] / vb[3];
  const w = parseFloat(/\swidth\s*=\s*["']([\d.]+)/i.exec(head)?.[1]), hh = parseFloat(/\sheight\s*=\s*["']([\d.]+)/i.exec(head)?.[1]);
  return w > 0 && hh > 0 ? w / hh : 0;
}

/**
 * The transform that puts a viewBox [vx, vy, vw, vh] into the box
 * (x, y, w, h) as preserveAspectRatio "xMidYMid meet" does.
 */
export function fitViewBox([vx, vy, vw, vh], x, y, w, h) {
  if (!(vw > 0 && vh > 0 && w > 0 && h > 0)) return null;
  const s = Math.min(w / vw, h / vh);
  return { s, tx: x + (w - vw * s) / 2 - vx * s, ty: y + (h - vh * s) / 2 - vy * s };
}

// What a picture may link to: its own parts, or pictures carried inside it.
const SAFE_HREF = /^(#|data:image\/(png|jpe?g|gif|webp);)/i;
/** Whether a link inside a picture may stay. */
export const safeHref = (v) => SAFE_HREF.test(String(v || '').trim());

// url(…) in CSS or attributes: only #ids and carried pictures.
const URL_REF = /url\(\s*(['"]?)([^'")]*)\1\s*\)/gi;
/** CSS or an attribute value with its links out taken away (url(#a) stays). */
export function cleanUrls(text, rename = (id) => id) {
  return String(text).replace(URL_REF, (whole, q, ref) => {
    if (ref.startsWith('#')) return `url(#${rename(ref.slice(1))})`;
    if (safeHref(ref)) return whole;
    return 'none';
  });
}

/**
 * A stylesheet of a picture made to touch only the picture: every rule
 * under `.scope`, classes and ids renamed with `prefix`. Only plain rules
 * stay: @import, @media and the other at-rules go.
 */
export function scopeCss(css, scope, prefix) {
  const text = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  // Rules: "selectors { declarations }", not nested (at-rules are dropped).
  const re = /([^{}@;]+)\{([^{}]*)\}/g;
  const body = text.replace(/@[^{;]*(\{[^{}]*(\{[^{}]*\}[^{}]*)*\}|;)/g, '');
  let m;
  while ((m = re.exec(body))) {
    const sels = m[1].split(',').map((s) => s.trim()).filter(Boolean)
      .map((s) => `.${scope} ${s.replace(/([.#])(-?[A-Za-z_][\w-]*)/g, (_, k, n) => `${k}${prefix}${n}`)}`);
    if (!sels.length) continue;
    const decl = cleanUrls(m[2], (id) => `${prefix}${id}`).replace(/expression\s*\(|javascript:/gi, '');
    out.push(`${sels.join(', ')} {${decl}}`);
  }
  return out.join('\n');
}

// Elements a picture never needs (they run, embed or reach out).
const DROP = 'script, foreignObject, iframe, object, embed, audio, video, canvas, animate, animateMotion, animateTransform, set, discard, handler, listener';

/** Cleans a parsed picture in place: what runs or reaches out goes. */
function clean(root, prefix, scope) {
  root.querySelectorAll(DROP).forEach((e) => e.remove());
  const all = [root, ...root.querySelectorAll('*')];
  const ids = new Set(all.map((e) => e.getAttribute('id')).filter(Boolean));
  const rename = (id) => (ids.has(id) ? `${prefix}${id}` : id);
  for (const e of all) {
    for (const at of [...e.attributes]) {
      const name = at.name.toLowerCase();
      const v = at.value;
      if (name.startsWith('on')) { e.removeAttribute(at.name); continue; }
      if (name === 'href' || name === 'xlink:href' || at.localName === 'href') {
        if (!safeHref(v)) { e.removeAttributeNS(at.namespaceURI, at.localName); continue; }
        if (v.startsWith('#')) e.setAttributeNS(at.namespaceURI, at.name, `#${rename(v.slice(1))}`);
        continue;
      }
      if (name === 'id') { e.setAttribute('id', rename(v)); continue; }
      if (name === 'class') { e.setAttribute('class', v.split(/\s+/).filter(Boolean).map((c) => `${prefix}${c}`).join(' ')); continue; }
      if (v.includes('url(')) e.setAttribute(at.name, cleanUrls(v, rename));
      if (/javascript:/i.test(v)) e.removeAttribute(at.name);
    }
  }
  for (const st of root.querySelectorAll('style')) st.textContent = scopeCss(st.textContent, scope, prefix);
  // A picture whose link went (it pointed outside) has nothing to show.
  root.querySelectorAll('image').forEach((e) => { if (!e.getAttribute('href') && !e.getAttributeNS(XLINK, 'href')) e.remove(); });
}

let seq = 0;

/**
 * The drawing of one SVG picture, cleaned, as a <g> fitted into the box
 * (x, y, w, h), or null when it cannot be read.
 */
export function svgPictureGroup(doc, text, { x, y, w, h, opacity = 1 }) {
  let parsed;
  try { parsed = new DOMParser().parseFromString(text, 'image/svg+xml'); } catch { return null; }
  const src = parsed?.documentElement;
  if (!src || src.localName !== 'svg' || parsed.querySelector('parsererror')) return null;
  const n = ++seq;
  const prefix = `vi${n}-`;
  const scope = `vi${n}`;
  clean(src, prefix, scope);
  let vb = (src.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || !vb.every(Number.isFinite)) {
    const pw = parseFloat(src.getAttribute('width')), ph = parseFloat(src.getAttribute('height'));
    vb = [0, 0, pw > 0 ? pw : w, ph > 0 ? ph : h];
  }
  const fit = fitViewBox(vb, x, y, w, h);
  if (!fit) return null;
  const outer = doc.createElementNS(SVG_NS, 'g');
  outer.setAttribute('class', scope);
  if (opacity < 1) outer.setAttribute('opacity', String(opacity));
  // Cut at the picture's box, as the <image> was.
  const clipId = `${prefix}clip`;
  const defs = doc.createElementNS(SVG_NS, 'defs');
  const clip = doc.createElementNS(SVG_NS, 'clipPath');
  clip.setAttribute('id', clipId);
  const r = doc.createElementNS(SVG_NS, 'rect');
  for (const [k, v] of Object.entries({ x: vb[0], y: vb[1], width: vb[2], height: vb[3] })) r.setAttribute(k, String(v));
  clip.appendChild(r);
  defs.appendChild(clip);
  const inner = doc.createElementNS(SVG_NS, 'g');
  inner.setAttribute('transform', `matrix(${fit.s} 0 0 ${fit.s} ${fit.tx} ${fit.ty})`);
  inner.appendChild(defs);
  const body = doc.createElementNS(SVG_NS, 'g');
  body.setAttribute('clip-path', `url(#${clipId})`);
  // The picture's own presentation (fill, stroke, font…) carried by its root.
  for (const at of src.attributes) {
    if (/^(fill|stroke|stroke-width|font-family|font-size|color|opacity|style)$/.test(at.name)) body.setAttribute(at.name, at.value);
  }
  for (const c of [...src.childNodes]) body.appendChild(doc.importNode(c, true));
  inner.appendChild(body);
  outer.appendChild(inner);
  return outer;
}

/** Every SVG picture of `svg` (a copy for export) replaced by its drawing. */
export function inlineSvgImages(svg) {
  const doc = svg.ownerDocument || document;
  let n = 0;
  for (const im of [...svg.querySelectorAll('image')]) {
    const href = im.getAttribute('href') || im.getAttributeNS(XLINK, 'href');
    const text = svgFromDataUrl(href);
    if (!text) continue;
    const num = (k) => parseFloat(im.getAttribute(k)) || 0;
    const op = parseFloat(im.getAttribute('opacity'));
    const g = svgPictureGroup(doc, text, { x: num('x'), y: num('y'), w: num('width'), h: num('height'), opacity: Number.isFinite(op) ? op : 1 });
    if (!g) continue;
    if (im.getAttribute('transform')) g.setAttribute('transform', im.getAttribute('transform'));
    im.replaceWith(g);
    n++;
  }
  return n;
}
