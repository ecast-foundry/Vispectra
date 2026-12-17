// ============================================================
// SERVICES — BIBTEX: references for a page, offline
// ============================================================
// Reads pasted BibTeX (as a reference manager or a journal exports it)
// into entries, and writes them in a chosen style. Nothing is looked up:
// what is pasted is what is printed.
//
//   parseBibtex(text) → { entries: [{ key, type, fields }], problems }
//   formatReference(entry, style) → text in our markup (\textit{…}, \textbf{…})
//   citeOrder(texts, keys) → the keys in the order the texts first cite them
//
// Styles: 'acs' (Author, A. B.; … Title. J. Abbr. Year, Vol, Pages.),
// 'nature' (Author, A. B. et al. Title. J. Abbr. Vol, Pages (Year).),
// 'short' (Author et al., J. Abbr. Year, Vol, Pages: for posters).
// In a text, \cite{key} or \cite{a,b} becomes [1] or [1,2].
// Pure.
// ============================================================

export const REFERENCE_STYLES = ['acs', 'nature', 'short'];

// LaTeX accents and a few commands to plain characters.
const ACCENTS = { "'": '́', '`': '̀', '^': '̂', '"': '̈', '~': '̃', c: '̧', v: '̌', '=': '̄', '.': '̇', u: '̆', H: '̋' };
function delatex(s) {
  return String(s)
    .replace(/\\([`'^"~=.]|[cvuH](?![a-zA-Z]))\s*\{?\\?([a-zA-Z])\}?/g, (_, a, ch) => (ACCENTS[a] ? (ch + ACCENTS[a]).normalize('NFC') : ch))
    .replace(/\\ss\b\s*/g, 'ß').replace(/\\o\b\s*/g, 'ø').replace(/\\O\b\s*/g, 'Ø').replace(/\\aa\b\s*/g, 'å').replace(/\\ae\b\s*/g, 'æ')
    .replace(/\\&/g, '&').replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/--/g, '–').replace(/~/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The value after `=`: {…} with nested braces, "…", or a bare word or number; with # joins. */
function readValue(src, i) {
  const parts = [];
  for (;;) {
    while (/\s/.test(src[i] || '')) i++;
    if (src[i] === '{') {
      let depth = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (depth === 0) break; } }
      parts.push(src.slice(i + 1, j)); i = j + 1;
    } else if (src[i] === '"') {
      let j = i + 1, depth = 0;
      for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; else if (src[j] === '"' && depth === 0) break; }
      parts.push(src.slice(i + 1, j)); i = j + 1;
    } else {
      const m = /^[^,}\s#]+/.exec(src.slice(i));
      parts.push(m ? m[0] : ''); i += m ? m[0].length : 0;
    }
    while (/\s/.test(src[i] || '')) i++;
    if (src[i] === '#') { i++; continue; }
    return { value: parts.join(''), end: i };
  }
}

export function parseBibtex(text) {
  const src = String(text || '');
  const entries = [], problems = [];
  const re = /@(\w+)\s*[{(]/g;
  let m;
  while ((m = re.exec(src))) {
    const type = m[1].toLowerCase();
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;
    let i = re.lastIndex;
    const km = /^\s*([^,\s]+)\s*,/.exec(src.slice(i));
    if (!km) { problems.push({ code: 'BIB_NO_KEY', at: m.index }); continue; }
    const key = km[1];
    i += km[0].length;
    const fields = {};
    for (;;) {
      while (/[\s,]/.test(src[i] || '')) i++;
      if (i >= src.length || src[i] === '}' || src[i] === ')' || src[i] === '@') break;
      const fm = /^([A-Za-z][\w-]*)\s*=/.exec(src.slice(i));
      if (!fm) { problems.push({ code: 'BIB_BAD_FIELD', key }); break; }
      i += fm[0].length;
      const { value, end } = readValue(src, i);
      fields[fm[1].toLowerCase()] = value;
      i = end;
    }
    re.lastIndex = i;
    if (entries.some((e) => e.key === key)) problems.push({ code: 'BIB_DUPLICATE', key });
    else entries.push({ key, type, fields });
  }
  return { entries, problems };
}

/** "Last, First Middle and Other, A." → [{ last, initials }]; "and others" → et al. */
export function splitAuthors(s) {
  const out = [];
  let etal = false;
  for (const raw of String(s || '').split(/\s+and\s+/i)) {
    const a = raw.trim();
    if (!a) continue;
    if (/^others$/i.test(a)) { etal = true; continue; }
    let last, first;
    if (a.includes(',')) { [last, first = ''] = a.split(',').map((q) => q.trim()); }
    else {
      // "First von Last": the last word (with a lower-case particle before it) is the surname.
      const words = a.split(/\s+/);
      let k = words.length - 1;
      while (k > 0 && /^[a-z]/.test(words[k - 1])) k--;
      last = words.slice(k).join(' '); first = words.slice(0, k).join(' ');
    }
    const initials = delatex(first).split(/[\s.]+/).filter(Boolean)
      .map((w) => w.split('-').map((p) => `${p[0].toUpperCase()}.`).join('-')).join(' ');
    out.push({ last: delatex(last), initials });
  }
  return { authors: out, etal };
}

const field = (e, k) => (e.fields[k] ? delatex(e.fields[k]) : '');

export function formatReference(e, style = 'acs') {
  const { authors, etal } = splitAuthors(e.fields.author || e.fields.editor || '');
  const year = field(e, 'year') || (field(e, 'date').match(/\d{4}/) || [''])[0];
  const title = field(e, 'title').replace(/\.$/, '');
  const journal = field(e, 'journal') || field(e, 'journaltitle') || field(e, 'booktitle') || field(e, 'publisher') || field(e, 'howpublished');
  const vol = field(e, 'volume'), num = field(e, 'number'), pages = field(e, 'pages');
  const doi = field(e, 'doi').replace(/^https?:\/\/(dx\.)?doi\.org\//, '');
  const full = (a) => `${a.last}${a.initials ? `, ${a.initials}` : ''}`;
  const doiTail = doi ? ` doi:${doi}` : '';
  if (style === 'short') {
    const who = authors.length ? `${authors[0].last}${authors.length > 1 || etal ? ' et al.' : ''}` : '';
    const where = [journal ? `\\textit{${journal}}` : '', year ? `\\textbf{${year}}` : '', vol, pages].filter(Boolean).join(', ');
    return `${[who, where].filter(Boolean).join(', ')}.`;
  }
  if (style === 'nature') {
    const names = authors.map(full);
    const who = !names.length ? '' : names.length > 5 || etal ? `${names[0]} et al.` : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
    const where = `${journal ? `\\textit{${journal}}` : ''}${vol ? ` \\textbf{${vol}}` : ''}${pages ? `, ${pages}` : ''}`.trim();
    return `${[who ? `${who}${who.endsWith('.') ? '' : '.'}` : '', title ? `${title}.` : '', where, year ? `(${year}).` : ''].filter(Boolean).join(' ')}${doiTail}`;
  }
  // ACS
  const who = `${authors.map(full).join('; ')}${etal ? '; et al.' : ''}`;
  const where = [journal ? `\\textit{${journal}}` : '', year ? `\\textbf{${year}}` : ''].filter(Boolean).join(' ');
  const tail = [where, vol ? `\\textit{${vol}}${num && e.type !== 'article' ? ` (${num})` : ''}` : '', pages].filter(Boolean).join(', ');
  return `${[who ? `${who}${who.endsWith('.') ? '' : '.'}` : '', title ? `${title}.` : '', tail ? `${tail}.` : ''].filter(Boolean).join(' ')}${doiTail}`;
}

const CITE = /\\cite[pt]?\{([^}]*)\}/g;

/** The keys in the order the texts first cite them (\cite{a,b}). */
export function citeOrder(texts = []) {
  const seen = [];
  for (const s of texts) for (const m of String(s || '').matchAll(CITE)) for (const k of m[1].split(',').map((q) => q.trim()).filter(Boolean)) if (!seen.includes(k)) seen.push(k);
  return seen;
}

/** A text with each \cite{…} as its numbers: [1], [1,2], [2–4]; unknown keys as [?]. */
export function replaceCites(text, numberOf) {
  return String(text || '').replace(CITE, (_, keys) => {
    const ns = keys.split(',').map((q) => numberOf(q.trim())).map((n) => (Number.isInteger(n) ? n : null));
    if (ns.some((n) => n === null)) return `[${ns.map((n) => n ?? '?').join(',')}]`;
    const sorted = [...new Set(ns)].sort((a, b) => a - b);
    const runs = [];
    for (const n of sorted) { const r = runs[runs.length - 1]; if (r && n === r[1] + 1) r[1] = n; else runs.push([n, n]); }
    return `[${runs.map(([a, b]) => (b - a >= 2 ? `${a}–${b}` : a === b ? `${a}` : `${a},${b}`)).join(',')}]`;
  });
}
