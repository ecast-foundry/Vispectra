// ============================================================
// FORMATS — XLSX (Office Open XML: ECMA-376, ISO/IEC 29500)
// ============================================================
// A .xlsx is a ZIP of XML files. Its cells say what they are (a number,
// a text, empty), so the sheet is decoded, not inferred (ADR-0113): the
// text compiler's guessing about separators and decimals does not apply.
//
//   isZip(bytes)          the four bytes every ZIP starts with
//   isXlsx(bytes)         a ZIP that holds xl/workbook.xml
//   readXlsx(bytes)       → { rows, sheet, diagnostics }: the first sheet
//                           with numbers (the others are named in a
//                           diagnostic); rows of number | string | null
//   sheetToTable(rows)    → the parts of a compile result (columns,
//                           preamble, firstRow, rowLabels, body)
//   unzip(bytes)          → Map name → () => Promise<Uint8Array>
//
// The ZIP is inflated with the browser's DecompressionStream
// ('deflate-raw'): no library, no network. Not read: the old binary
// .xls (Excel 97–2003), charts, formats and formulas (a formula cell
// gives the value Excel saved with it).
// ============================================================

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;

export const isZip = (b) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;

/** The old binary Office files (.xls, .doc): an OLE2 compound document. */
export const isOle2 = (b) => b.length >= 8 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0
  && b[4] === 0xa1 && b[5] === 0xb1 && b[6] === 0x1a && b[7] === 0xe1;

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

/** The entries of a ZIP, from its central directory. Throws on a broken one. */
function entries(b) {
  // The end record is in the last 22 bytes, or before a comment (≤ 64 KB).
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 0xffff); i--) {
    if (u32(b, i) === SIG_END) { end = i; break; }
  }
  if (end < 0) throw new Error('zip');
  const count = u16(b, end + 10);
  let p = u32(b, end + 16);
  const out = [];
  for (let k = 0; k < count; k++) {
    if (p + 46 > b.length || u32(b, p) !== SIG_CENTRAL) throw new Error('zip');
    const method = u16(b, p + 10);
    const size = u32(b, p + 20);
    const usize = u32(b, p + 24);
    const nameLen = u16(b, p + 28), extraLen = u16(b, p + 30), commentLen = u16(b, p + 32);
    const local = u32(b, p + 42);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nameLen));
    out.push({ name, method, size, usize, local });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function inflateRaw(data) {
  if (typeof DecompressionStream === 'undefined') throw new Error('inflate');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * The entries of a ZIP with their unpacked size (as declared), each read
 * only when asked: [{ name, size, read() → Promise<Uint8Array> }].
 * For archives of data (services/archive.js), which check the sizes first.
 */
export function zipEntries(b) {
  const map = unzip(b);
  return entries(b).map((e) => ({ name: e.name, size: e.usize, read: map.get(e.name) }));
}

/** name → () => Promise<Uint8Array>; entries are inflated only when asked. */
export function unzip(b) {
  const map = new Map();
  for (const e of entries(b)) {
    map.set(e.name, async () => {
      const l = e.local;
      if (u32(b, l) !== SIG_LOCAL) throw new Error('zip');
      const start = l + 30 + u16(b, l + 26) + u16(b, l + 28);
      const data = b.subarray(start, start + e.size);
      if (e.method === 0) return data;
      if (e.method === 8) return inflateRaw(data);
      throw new Error('zip');
    });
  }
  return map;
}

export function isXlsx(b) {
  if (!isZip(b)) return false;
  try { return unzip(b).has('xl/workbook.xml'); } catch { return false; }
}

// ── XML (machine-written and regular: read with patterns) ──

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescapeXml = (s) => s
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) => (
    hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENT[name] ?? m))
  // Excel's escape for control characters inside text: _x000D_
  .replace(/_x([0-9a-f]{4})_/gi, (m, hex) => String.fromCharCode(parseInt(hex, 16)));

const attr = (attrs, name) => {
  const m = new RegExp(`(?:^|\\s)(?:\\w+:)?${name}="([^"]*)"`).exec(attrs);
  return m ? unescapeXml(m[1]) : null;
};

// Elements may carry a namespace prefix (<x:c>); P matches it.
const P = '(?:\\w+:)?';
const tag = (name) => new RegExp(`<${P}${name}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${P}${name}>)`, 'g');

/** The text of an <si> or <is>: its <t> runs, without phonetic guides. */
function richText(xml) {
  const plain = xml.replace(new RegExp(`<${P}rPh\\b[\\s\\S]*?</${P}rPh>`, 'g'), '');
  let s = '';
  for (const m of plain.matchAll(tag('t'))) s += unescapeXml(m[2] ?? '');
  return s;
}

function sharedStrings(xml) {
  if (!xml) return [];
  return [...xml.matchAll(tag('si'))].map((m) => richText(m[2] ?? ''));
}

/** "AB12" → column index 27 (zero-based). */
function columnOf(ref) {
  const m = /^([A-Z]+)/i.exec(ref || '');
  if (!m) return -1;
  let n = 0;
  for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/**
 * The cells of a worksheet: rows of (number | string | null), and how
 * many of them are numbers.
 */
// Excel's own limits: a cell beyond them is a damaged sheet (a row
// numbered in the billions would build an array that fills the memory).
const MAX_ROWS = 1048576, MAX_COLS = 16384;

export function readSheet(xml, strings) {
  const rows = [];
  let numbers = 0;
  let next = 0;
  for (const rm of xml.matchAll(tag('row'))) {
    const r = Number(attr(rm[1], 'r'));
    const at = Number.isInteger(r) && r > 0 ? r - 1 : next;
    if (at >= MAX_ROWS) throw new Error('xlsx_damaged');
    next = at + 1;
    const row = [];
    let col = 0;
    for (const cm of (rm[2] ?? '').matchAll(tag('c'))) {
      const ref = attr(cm[1], 'r');
      const c = ref ? columnOf(ref) : col;
      if (!(c >= 0 && c < MAX_COLS)) throw new Error('xlsx_damaged');
      col = c + 1;
      const type = attr(cm[1], 't') || 'n';
      const body = cm[2] ?? '';
      const vm = new RegExp(`<${P}v>([\\s\\S]*?)</${P}v>`).exec(body);
      const raw = vm ? unescapeXml(vm[1]) : null;
      let value = null;
      if (type === 's') value = raw == null ? null : strings[Number(raw)] ?? null;
      else if (type === 'inlineStr') value = richText(new RegExp(`<${P}is>([\\s\\S]*?)</${P}is>`).exec(body)?.[1] ?? '');
      else if (type === 'str' || type === 'd') value = raw;
      else if (type === 'b') value = raw == null ? null : raw === '1' ? 'TRUE' : 'FALSE';
      else if (type === 'e') value = null;
      else if (raw != null && raw.trim() !== '') {
        const n = Number(raw);
        if (Number.isFinite(n)) { value = n; numbers++; } else value = raw;
      }
      if (value !== null && value !== '') row[c] = value;
    }
    rows[at] = row;
  }
  return { rows, numbers };
}

/** Cell text for header lines: numbers as JS writes them (point decimal). */
const cellText = (v) => (v == null ? '' : typeof v === 'number' ? String(v) : String(v).replace(/[\t\r\n]+/g, ' ').trim());
const isNum = (v) => typeof v === 'number';
const hasNumber = (r) => !!r && r.some(isNum);
const isEmpty = (r) => !r || !r.some((v) => v != null && v !== '');
const firstNumberAt = (r) => (r ? r.findIndex(isNum) : -1);

/**
 * A sheet as the parts of a compile result, laid out as the text
 * compiler would give them for the same table saved as a TSV:
 *   body       the longest run of rows with numbers (up to 2 empty rows
 *              inside it; a row of text only ends it). Rows at its edges
 *              whose X cell is not a number (headers with times written
 *              as numbers, a footer of totals) are left out of it.
 *   columns    from the X column on, every column with a number in the
 *              body; a text cell inside them is a missing value (null).
 *   preamble   the lines before the body, cells joined by a tab, over the
 *              same cells as the columns (label cells first)
 *   firstRow   a body row in the same layout, all of its column cells
 *              numbers if one is (services/seriesTimes.js finds the
 *              header cell of each column from it)
 *   rowLabels  the text before the X cell of each body row
 */
export function sheetToTable(rows) {
  // Runs of rows with numbers.
  const runs = [];
  let run = null, blanks = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (hasNumber(r)) {
      if (!run) { run = { start: i, end: i + 1, n: 0 }; runs.push(run); }
      run.end = i + 1; run.n++; blanks = 0;
    } else if (run && isEmpty(r) && ++blanks <= 2) {
      // an empty row may sit inside a run
    } else { run = null; blanks = 0; }
  }
  if (!runs.length) return null;
  const best = runs.reduce((a, b) => (b.n > a.n ? b : a));
  let { start, end } = best;

  // The X column: where most rows have their first number.
  const votes = new Map();
  for (let i = start; i < end; i++) {
    const k = firstNumberAt(rows[i]);
    if (k >= 0) votes.set(k, (votes.get(k) || 0) + 1);
  }
  const x = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const xIsNumber = (i) => isNum(rows[i]?.[x]);
  while (start < end - 1 && !xIsNumber(start)) start++;
  while (end > start + 1 && !xIsNumber(end - 1)) end--;

  const width = rows.slice(start, end).reduce((w, r) => Math.max(w, r ? r.length : 0), 0);
  const keep = [];
  for (let k = x; k < width; k++) {
    for (let i = start; i < end; i++) if (isNum(rows[i]?.[k])) { keep.push(k); break; }
  }

  const columns = keep.map((k) => {
    const col = [];
    for (let i = start; i < end; i++) col.push(isNum(rows[i]?.[k]) ? rows[i][k] : null);
    return col;
  });
  const labelOf = (r) => (r || []).slice(0, x).map(cellText).filter(Boolean).join(' ');
  // Label cells first, only when the sheet has columns before X.
  const line = (r, cells) => (x > 0 ? [labelOf(r), ...cells] : cells).join('\t');
  const preamble = [];
  for (let i = 0; i < start; i++) preamble.push(line(rows[i], keep.map((k) => cellText(rows[i]?.[k]))));
  let fr = start;
  for (let i = start; i < end; i++) if (keep.every((k) => isNum(rows[i]?.[k]))) { fr = i; break; }
  const firstRow = line(rows[fr], keep.map((k) => (isNum(rows[fr]?.[k]) ? String(rows[fr][k]) : '')));
  const rowLabels = [];
  for (let i = start; i < end; i++) rowLabels.push(labelOf(rows[i]));
  return { columns, preamble, firstRow, rowLabels, body: { start, end } };
}

const dec = (bytes) => (bytes ? new TextDecoder().decode(bytes) : '');

/** The sheets of the workbook, in order: [{ name, path, hidden }]. */
function sheetList(workbook, rels) {
  const targets = new Map();
  for (const m of rels.matchAll(tag('Relationship'))) {
    const id = attr(m[1], 'Id'), target = attr(m[1], 'Target');
    if (!id || !target) continue;
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
    targets.set(id, path.replace(/[^/]+\/\.\.\//g, ''));
  }
  return [...workbook.matchAll(tag('sheet'))].map((m) => ({
    name: attr(m[1], 'name') || '',
    path: targets.get(attr(m[1], 'id')) || null,
    hidden: /hidden/i.test(attr(m[1], 'state') || ''),
  })).filter((s) => s.path);
}

/**
 * The first sheet that has numbers: its rows, its name, and a
 * diagnostic naming the others with numbers.
 * Throws Error('zip' | 'inflate' | 'xlsx_empty' | 'xlsx_damaged').
 */
export async function readXlsx(bytes) {
  const zip = unzip(bytes);
  const get = async (name) => (zip.has(name) ? dec(await zip.get(name)()) : '');
  const sheets = sheetList(await get('xl/workbook.xml'), await get('xl/_rels/workbook.xml.rels'));
  const strings = sharedStrings(await get('xl/sharedStrings.xml'));
  const withData = [];
  let chosen = null;
  for (const s of sheets) {
    if (s.hidden || !zip.has(s.path)) continue;
    const sheet = readSheet(await get(s.path), strings);
    if (sheet.numbers < 2) continue;
    withData.push(s.name);
    if (!chosen) chosen = { ...s, ...sheet };
  }
  if (!chosen) throw new Error('xlsx_empty');
  const diagnostics = [{
    severity: withData.length > 1 ? 'warn' : 'info',
    code: 'XLSX_SHEET',
    params: { sheet: chosen.name, sheets: withData.length, others: withData.slice(1).join(', ') },
  }];
  return { rows: chosen.rows, sheet: chosen.name, diagnostics };
}
