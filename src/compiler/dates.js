// ============================================================
// COMPILER — DATES AND TIMES IN THE FIRST COLUMN (before phase 01)
// ============================================================
// A log written by an instrument or a data logger starts each row with
// when it was measured: "2026-12-17 10:15:00,26.3", "17/12/2026;10:15;26,3",
// "10:15:30 26.3". The compiler reads numbers; here each such first cell
// becomes one: the seconds of that wall-clock time counted as if it were
// UTC (so the axis says what the file says, in any time zone).
//
// Taken only when it is a column: at least three rows whose first cell
// is a date or a time of the same form, followed by numbers. Preamble
// lines ("Date: 2026-12-17") are left as they are.
//   ISO        2026-12-17, 2026-12-17 10:15[:00[.5]] (a point before the
//              fraction: a comma is a separator), …T…, with Z or ±hh:mm
//              (then the instant, in UTC), also 2026/12/17
//   day first  17/12/2026, 17.12.2026, 17-12-26, with a time after
//   month first 12/17/2026 (US)
//   time only  10:15, 10:15:30[.25], with AM/PM; past midnight a day is added
//   a date and a time in two cells: joined
// Day or month first: a number above 12 decides, or points (17.12.2026,
// only ever day first); when none does, day first is taken, and said
// (DATE_ORDER_ASSUMED). Pure.
// ============================================================

const TIME = '(\\d{1,2}):(\\d{2})(?::(\\d{2})(?:[.](\\d+))?)?(?:\\s*([AaPp])\\.?[Mm]\\.?)?';
const ISO = new RegExp(`^(\\d{4})([-/.])(\\d{1,2})\\2(\\d{1,2})(?:(?:[T ]|, ?)${TIME})?\\s*(Z|[+-]\\d{2}:?\\d{2})?`);
const DMY = new RegExp(`^(\\d{1,2})([/.-])(\\d{1,2})\\2(\\d{4}|\\d{2})(?![\\d.])(?:(?:[T ]|, ?)${TIME})?`);
const HMS = new RegExp(`^${TIME}(?![\\d/.-])`);

const SEP = /^["']?\s*([,;\t]|\s+)/;

/** Seconds of a wall-clock time (as UTC). */
const wall = (y, mo, d, h = 0, mi = 0, s = 0, frac = 0) => Date.UTC(y, mo - 1, d, h, mi, s) / 1000 + frac;
const fracOf = (digits) => (digits ? Number(`0.${digits}`) : 0);
const hour12 = (h, ap) => (ap ? (ap.toLowerCase() === 'p' ? (h % 12) + 12 : h % 12) : h);
const zoneOf = (z) => {
  if (!z) return null;
  if (z === 'Z') return 0;
  const m = z.match(/([+-])(\d{2}):?(\d{2})/);
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 3600 + Number(m[3]) * 60);
};

/** The first cell of a line, read as a date or a time: { kind, form, parts, end } or null. */
function firstCell(line) {
  const lead = line.match(/^\s*["']?/)[0];
  const s = line.slice(lead.length);
  let m = s.match(ISO);
  if (m) return { form: 'iso', kind: m[5] !== undefined ? 'datetime' : 'date', m, start: lead.length, end: lead.length + m[0].length };
  m = s.match(DMY);
  if (m) return { form: 'dmy', kind: m[5] !== undefined ? 'datetime' : 'date', m, start: lead.length, end: lead.length + m[0].length };
  m = s.match(HMS);
  if (m) return { form: 'time', kind: 'time', m, start: lead.length, end: lead.length + m[0].length };
  return null;
}

/** After the cell: a separator, then (a time in the next cell, joined) the rest with a number in it. */
function restOf(line, cell) {
  let at = cell.end;
  const sep = line.slice(at).match(SEP);
  if (!sep) return null;
  at += sep[0].length;
  let time = null;
  if (cell.kind === 'date') {
    const t = line.slice(at).match(new RegExp(`^["']?${TIME}["']?`));
    if (t && /^["']?\s*([,;\t]|\s+)/.test(line.slice(at + t[0].length))) {
      time = t;
      at += t[0].length;
    }
  }
  const rest = line.slice(at);
  if (!/[-+]?\d/.test(rest)) return null;
  return { time, restAt: time ? at : cell.end, sep: sep[1] };
}

/**
 * @param {string} text  the file's text
 * @returns {null | { text, meta: { column: 0, kind, form, order, zone }, diagnostics }}
 *   kind: 'datetime' | 'date' | 'time'; order: 'ymd' | 'dmy' | 'mdy';
 *   zone: 'wall' (as written) or 'utc' (written with a zone)
 */
export function readDates(text) {
  if (typeof text !== 'string' || !/\d:\d\d|\d[-/.]\d{1,2}[-/.]\d/.test(text)) return null;
  const lines = text.split(/\r?\n/);
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    const cell = firstCell(lines[i]);
    if (!cell) continue;
    const rest = restOf(lines[i], cell);
    if (!rest) continue;
    rows.push({ i, cell, rest });
  }
  if (rows.length < 3) return null;
  // One form for the column: the most common.
  const count = {};
  for (const r of rows) count[r.cell.form] = (count[r.cell.form] || 0) + 1;
  const form = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  const mine = rows.filter((r) => r.cell.form === form);
  if (mine.length < 3) return null;
  const diagnostics = [];
  // Day or month first.
  let order = form === 'iso' ? 'ymd' : form === 'dmy' ? 'dmy' : null;
  if (form === 'dmy') {
    const a = mine.some((r) => Number(r.cell.m[1]) > 12), b = mine.some((r) => Number(r.cell.m[3]) > 12);
    if (a && b) return null;
    if (b) order = 'mdy';
    // With points (17.12.2026) the day comes first: no one writes the month first so.
    else if (!a && !mine.every((r) => r.cell.m[2] === '.')) diagnostics.push({ severity: 'info', code: 'DATE_ORDER_ASSUMED', params: { example: mine[0].cell.m[0].trim() } });
  }
  let zoned = false;
  let day = 0, prev = -Infinity;
  const value = (r) => {
    const m = r.cell.m;
    const t = r.rest.time;
    if (form === 'time') {
      let v = hour12(Number(m[1]), m[5]) * 3600 + Number(m[2]) * 60 + Number(m[3] || 0) + fracOf(m[4]);
      // Past midnight: the next day.
      if (v + day * 86400 < prev - 43200) day++;
      v += day * 86400;
      prev = v;
      return v;
    }
    let y, mo, d;
    if (form === 'iso') { y = Number(m[1]); mo = Number(m[3]); d = Number(m[4]); }
    else {
      const [p, q] = order === 'mdy' ? [m[3], m[1]] : [m[1], m[3]];
      d = Number(p); mo = Number(q); y = Number(m[4]);
      if (m[4].length === 2) y += y >= 70 ? 1900 : 2000;
    }
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
    const tm = m[5] !== undefined ? m.slice(5, 10) : t ? t.slice(1, 6) : null;
    let v = tm ? wall(y, mo, d, hour12(Number(tm[0]), tm[4]), Number(tm[1]), Number(tm[2] || 0), fracOf(tm[3])) : wall(y, mo, d);
    const z = form === 'iso' ? zoneOf(m[10]) : null;
    if (z !== null) { v -= z; zoned = true; }
    return v;
  };
  const out = lines.slice();
  let kind = form === 'time' ? 'time' : 'date';
  for (const r of mine) {
    const v = value(r);
    if (!Number.isFinite(v)) return null;
    if (r.cell.kind === 'datetime' || r.rest.time) kind = form === 'time' ? 'time' : 'datetime';
    const line = lines[r.i];
    // With commas between cells, a whole number gets ".0": "1797501600,25" could
    // be read as one decimal number; "1797501600.0,25" cannot.
    const num = Number.isInteger(v) ? (r.rest.sep === ',' ? `${v}.0` : String(v)) : String(Math.round(v * 1000) / 1000);
    // The cell (and a joined time cell) becomes the number; quotes around it go.
    const head = line.slice(0, r.cell.start).replace(/["']$/, '');
    const tail = line.slice(r.rest.restAt).replace(/^["']/, '');
    out[r.i] = `${head}${num}${tail}`;
  }
  // A date and a time joined: the header's first two names too
  // ("Date;Time;T" → "Date Time;T"), so the names stay over their columns.
  const joined = mine.find((r) => r.rest.time);
  if (joined) {
    const h = mine[0].i - 1;
    if (h >= 0 && out[h].trim() && !mine.some((r) => r.i === h)) {
      const sep = joined.rest.sep;
      const at = /\s/.test(sep) && !sep.includes('\t') ? out[h].search(/\S\s+\S/) + 1 : out[h].indexOf(sep);
      if (at > 0) {
        const after = out[h].slice(at).match(/^(\s+|[,;\t]\s*)/)[0].length;
        out[h] = `${out[h].slice(0, at)} ${out[h].slice(at + after)}`;
      }
    }
  }
  diagnostics.unshift({ severity: 'info', code: 'DATE_COLUMN', params: { n: mine.length, kind, example: mine[0].cell.m[0].trim() } });
  return { text: out.join('\n'), meta: { column: 0, kind, form, order, zone: zoned ? 'utc' : 'wall' }, diagnostics };
}
