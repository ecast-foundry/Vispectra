// ============================================================
// DOCS — MARKDOWN to HTML (the guide's pages, docs/*.md)
// ============================================================
// What the docs use, no more: headings (with ids), paragraphs, lists
// (nested by indentation), quotes, fenced code, tables, rules, images,
// links, `code`, **bold**, *italic*; an image alone in its paragraph with
// a "caption" is a figure. Everything else is text, escaped.
// Pure: string in, string out. Links go through `link(href)` so the guide
// can turn "recipes.es.md" into its own route.
// ============================================================

import { escapeHtml } from '../util/text.js';
export { escapeHtml };

/** "Ajuste de bandas (fit)" → "ajuste-de-bandas-fit": ids for headings. */
export function slugify(text) {
  return String(text).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
}

/**
 * An <img>. The guide's screenshots (img/<lang>/…, tools/docs/shots.mjs)
 * have twice the pixels: given only as srcset 2x they show at their CSS
 * size, sharp (with a src too, a 1x screen would take src at full size).
 */
function imgTag(url, alt, extra = '') {
  const u = escapeHtml(url);
  const at = /(^|\/)img\/[a-z]{2}\/[^/]+\.webp$/.test(url) ? `srcset="${u} 2x"` : `src="${u}"`;
  return `<img ${at} alt="${alt}" loading="lazy"${extra}>`;
}

/** Inline markup of one line of text (already split from blocks). */
export function inline(text, { link = (h) => h } = {}) {
  const codes = [];
  // Code spans first: their content is not markup.
  let s = String(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = escapeHtml(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => imgTag(link(src, 'image'), alt));
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const to = link(href.replace(/&amp;/g, '&'), 'link');
    const ext = /^https?:/.test(to);
    return `<a href="${escapeHtml(to)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
  return s;
}

/**
 * A paragraph that is only an image, `![alt](src "caption")`: a figure
 * with its caption (the caption is inline markup). Else null.
 */
export function figure(text, { link = (h) => h } = {}) {
  const m = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/.exec(text.trim());
  if (!m) return null;
  const [, alt, src, caption] = m;
  const img = imgTag(link(src, 'image'), escapeHtml(alt), ' decoding="async"');
  return `<figure class="doc-figure">${img}${caption ? `<figcaption>${inline(caption, { link })}</figcaption>` : ''}</figure>`;
}

const isTableSep = (line) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line) && line.includes('-');
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

/**
 * Markdown → { html, headings: [{ level, text, id }] }.
 * options.link(href, kind): rewrite link and image targets.
 */
export function renderMarkdown(md, options = {}) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  const headings = [];
  const used = new Map();
  const il = (s) => inline(s, options);
  let i = 0;

  const uniqueId = (text) => {
    const base = slugify(text);
    const n = used.get(base) || 0;
    used.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };

  const list = (start) => {
    // Items at the indentation of `start`; deeper lines belong to the item.
    const indent = lines[start].match(LIST)[1].length;
    const ordered = /\d/.test(lines[start].match(LIST)[2]);
    const items = [];
    let j = start;
    while (j < lines.length) {
      const m = lines[j].match(LIST);
      if (m && m[1].length === indent && /\d/.test(m[2]) !== ordered) break; // another kind of list
      if (m && m[1].length === indent) {
        items.push({ text: [m[3]], sub: [] });
        j++;
      } else if (lines[j].trim() !== '' && items.length && (/^\s/.test(lines[j]) && lines[j].search(/\S/) > indent)) {
        const it = items[items.length - 1];
        if (LIST.test(lines[j])) { const r = list(j); it.sub.push(r.html); j = r.end; } else { it.text.push(lines[j].trim()); j++; }
      } else if (lines[j].trim() === '' && j + 1 < lines.length && (lines[j + 1].match(LIST)?.[1].length ?? -1) >= indent
        && (lines[j + 1].match(LIST)[1].length > indent || /\d/.test(lines[j + 1].match(LIST)[2]) === ordered)) {
        j++;
      } else break;
    }
    const tag = ordered ? 'ol' : 'ul';
    const html = `<${tag}>${items.map((it) => `<li>${il(it.text.join(' '))}${it.sub.join('')}</li>`).join('')}</${tag}>`;
    return { html, end: j };
  };

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') { i++; continue; }

    const fence = line.match(/^\s*(```|~~~)\s*([\w-]*)/);
    if (fence) {
      const body = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++;
      out.push(`<pre class="code"${fence[2] ? ` data-lang="${escapeHtml(fence[2])}"` : ''}><code>${escapeHtml(body.join('\n'))}</code></pre>`);
      continue;
    }

    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      const level = h[1].length;
      const text = h[2];
      const id = uniqueId(text.replace(/`/g, ''));
      headings.push({ level, text: text.replace(/`/g, ''), id });
      out.push(`<h${level} id="${id}">${il(text)}</h${level}>`);
      i++;
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

    if (/^\s*>/.test(line)) {
      const body = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${renderMarkdown(body.join('\n'), options).html}</blockquote>`);
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(line);
      const align = cells(lines[i + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : ''));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') rows.push(cells(lines[i++]));
      const td = (tag, c, k) => `<${tag}${align[k] ? ` style="text-align:${align[k]}"` : ''}>${il(c)}</${tag}>`;
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c, k) => td('th', c, k)).join('')}</tr></thead><tbody>${
        rows.map((r) => `<tr>${head.map((_, k) => td('td', r[k] ?? '', k)).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }

    if (LIST.test(line)) {
      const r = list(i);
      out.push(r.html);
      i = r.end;
      continue;
    }

    // Paragraph: until a blank line or another block.
    const para = [];
    while (i < lines.length && lines[i].trim() !== '' && !/^(#{1,6}\s|\s*(```|~~~)|\s*>)/.test(lines[i]) && !LIST.test(lines[i])
      && !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))) {
      para.push(lines[i++].trim());
    }
    if (para.length) out.push(figure(para.join(' '), options) || `<p>${il(para.join(' '))}</p>`);
    else i++;
  }
  return { html: out.join('\n'), headings };
}

/** The language switch of a Markdown file ("> English · [Español](x.es.md)"),
 *  for GitHub: in the guide the language is chosen at the top of the page. */
export function stripSwitch(md) {
  return String(md).replace(/^[ \t]*>[^\n]*English[^\n]*Español[^\n]*\n+/gm, '');
}
