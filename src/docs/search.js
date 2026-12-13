// ============================================================
// DOCS — SEARCH over the guide (every page, every section)
// ============================================================
// Pages are cut at their headings; a query matches a section when all
// its words are found (accents and case ignored: "linea" finds "línea").
// Score: words in the page title, then in the heading, then in the text.
// Pure.
// ============================================================

/** Lower case, no accents: what is compared. */
export const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Markdown → plain text (for the index and the snippets). */
export function plainText(md) {
  return String(md)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#|]/g, ' ')
    .replace(/-{3,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A page's sections: [{ heading, id, text }], the part before the first
 * heading under the page title. `idOf(text)` gives heading ids (the same
 * slugs the renderer gives).
 */
export function sectionsOf(md, idOf) {
  const out = [];
  let cur = { heading: '', id: '', body: [] };
  let inCode = false;
  for (const line of String(md).split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inCode = !inCode;
    const h = !inCode && line.match(/^#{1,4}\s+(.*?)\s*#*\s*$/);
    if (h) {
      out.push(cur);
      const heading = h[1].replace(/`/g, '');
      cur = { heading, id: idOf(heading), body: [] };
    } else cur.body.push(line);
  }
  out.push(cur);
  return out
    .map((s) => ({ heading: s.heading, id: s.id, text: plainText(s.body.join('\n')) }))
    .filter((s) => s.heading || s.text);
}

/** pages: [{ id, title, section, sections }] → a flat index. */
export function buildIndex(pages) {
  const entries = [];
  for (const p of pages) {
    for (const s of p.sections) {
      entries.push({
        page: p.id, pageTitle: p.title, group: p.section || '', heading: s.heading, id: s.id, text: s.text,
        fTitle: fold(p.title), fHeading: fold(s.heading), fText: fold(s.text),
      });
    }
  }
  return entries;
}

/** Up to `limit` matches: [{ page, pageTitle, heading, id, snippet, score }]; snippet marks with \u0001…\u0002. */
export function search(index, query, { limit = 12 } = {}) {
  const words = fold(query).split(/[^a-z0-9µλ%-]+/i).filter((w) => w.length >= 2);
  if (!words.length) return [];
  const hits = [];
  for (const e of index) {
    let score = 0;
    let ok = true;
    for (const w of words) {
      const inTitle = e.fTitle.includes(w), inHead = e.fHeading.includes(w), inText = e.fText.includes(w);
      if (!inTitle && !inHead && !inText) { ok = false; break; }
      score += (inTitle ? 6 : 0) + (inHead ? 4 : 0) + (inText ? 1 + Math.min(3, e.fText.split(w).length - 2) * 0.25 : 0);
    }
    if (!ok) continue;
    if (!e.heading) score -= 0.5; // the page's intro, after its named sections
    hits.push({ page: e.page, pageTitle: e.pageTitle, group: e.group, heading: e.heading, id: e.id, snippet: snippet(e.text, e.fText, words), score });
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

/** ~140 characters around the first word found, words marked. */
export function snippet(text, folded, words, size = 140) {
  let at = -1;
  for (const w of words) { const k = folded.indexOf(w); if (k !== -1 && (at === -1 || k < at)) at = k; }
  const start = Math.max(0, at === -1 ? 0 : at - 40);
  const end = Math.min(text.length, start + size);
  let s = text.slice(start, end);
  let f = folded.slice(start, end);
  // Mark on the folded copy, copy the marks to the original (same length: NFD folding of
  // precomposed letters keeps one char per char after removing marks).
  const marks = new Array(s.length).fill(0);
  for (const w of words) {
    let k = f.indexOf(w);
    while (k !== -1) { for (let j = k; j < k + w.length && j < marks.length; j++) marks[j] = 1; k = f.indexOf(w, k + w.length); }
  }
  let out = '';
  for (let j = 0; j < s.length; j++) {
    if (marks[j] && !marks[j - 1]) out += '\u0001';
    out += s[j];
    if (marks[j] && !marks[j + 1]) out += '\u0002';
  }
  return (start > 0 ? '…' : '') + out + (end < text.length ? '…' : '');
}
