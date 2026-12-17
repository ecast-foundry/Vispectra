// ============================================================
// SERVICES — TIMES OF A SERIES FROM COLUMN HEADERS
// ============================================================
// Instruments label each scan in the header: "t_0", "t_5s", "t_2min",
// "15 min", "t=30", "3h", or after a run name ("P25_r1_30min"). This reads those labels into times so the
// user does not type them. It is only a suggestion (ADR-0107): the UI
// shows it and the user accepts it.
// ============================================================

export const TIME_UNITS = ['s', 'min', 'h'];
const TO_SECONDS = { s: 1, min: 60, h: 3600 };
const UNIT_ALIASES = {
  s: 's', sec: 's', secs: 's', seg: 's', second: 's', seconds: 's', segundos: 's',
  m: 'min', min: 'min', mins: 'min', minute: 'min', minutes: 'min', minutos: 'min',
  h: 'h', hr: 'h', hrs: 'h', hour: 'h', hours: 'h', hora: 'h', horas: 'h',
};

/**
 * One header label as a time: { value, unit } (unit null when none is
 * written, e.g. "t_0"), or null when the label is not a time.
 * A bare number counts only with a unit ("15 min"), so wavelengths and
 * sample numbers are not taken for times.
 */
export function parseTimeLabel(label) {
  const s = String(label ?? '').trim().toLowerCase().replace(',', '.');
  if (!s) return null;
  let m = s.match(/^t\s*[_=:\s-]?\s*(\d+(?:\.\d+)?)\s*([a-z]*)$/);
  if (!m) m = s.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)$/);
  // A run name first ("P25_r1_30min", "N-TiO2 t=45 min"): the unit is then
  // required, so "sample_2" is not a time.
  if (!m) {
    const r = s.match(/^\S.*?[\s_-]+t?\s*[=:]?\s*(\d+(?:\.\d+)?)\s*([a-z]+)$/);
    if (r && UNIT_ALIASES[r[2]]) m = r;
  }
  if (!m) return null;
  const unit = m[2] ? UNIT_ALIASES[m[2]] : null;
  if (m[2] && !unit) return null;
  if (!m[2] && !s.startsWith('t')) return null;
  return { value: Number(m[1]), unit };
}

const SEPARATORS = [';', '\t', ','];

const isText = (c) => /\p{L}/u.test(c) && !isNumeric(c);

/**
 * Where each column of the compiled data sits among the cells of a line
 * split on `sep`. Text cells in the data ("peanut shells;300;1;D;1388.5")
 * are not columns, so the header cell of column k is not always cell k.
 * The first data row tells: its cells that are numbers or empty are the
 * columns, from its first number on (text and commas before it are
 * dropped by the compiler). null when the row does not split on `sep`.
 */
function cellPositions(firstRow, sep) {
  if (!firstRow) return null;
  const cells = String(firstRow).split(sep).map((c) => c.trim().replace(/^(["'])(.*)\1$/, '$2'));
  if (cells.length < 2) return null;
  const first = cells.findIndex((c) => isNumeric(c));
  if (first < 0) return null;
  const pos = [];
  for (let k = first; k < cells.length; k++) if (!isText(cells[k])) pos.push(k);
  return pos;
}

const cellOf = (positions, oi) => (positions && positions[oi] !== undefined ? positions[oi] : oi);

/**
 * Times for the columns of a file, from its preamble.
 * @param {string[]} preamble       lines before the data
 * @param {number[]} originalIndices  column of the file behind each table column
 * @returns {{ unit: string, times: Record<number, number>, line: number } | null}
 *   times keyed by table column; null when no header line has times.
 */
export function guessColumnTimes(preamble, originalIndices, firstRow = null) {
  let best = null;
  preamble.forEach((line, ln) => {
    for (const sep of SEPARATORS) {
      const cells = String(line).split(sep);
      if (cells.length < 2) continue;
      const pos = cellPositions(firstRow, sep);
      const parsed = originalIndices.map((oi) => parseTimeLabel(cells[cellOf(pos, oi)]));
      const n = parsed.filter(Boolean).length;
      if (n >= 2 && (!best || n > best.n)) best = { n, parsed, ln };
    }
  });
  if (!best) return null;
  // One unit for all: the one written most often (ties: the larger).
  const count = {};
  best.parsed.forEach((p) => { if (p && p.unit) count[p.unit] = (count[p.unit] || 0) + 1; });
  const unit = Object.keys(count).sort((a, b) => count[b] - count[a] || TO_SECONDS[b] - TO_SECONDS[a])[0] || 'min';
  const times = {};
  best.parsed.forEach((p, i) => {
    if (!p) return;
    times[i] = (p.value * TO_SECONDS[p.unit || unit]) / TO_SECONDS[unit];
  });
  return { unit, times, line: best.ln };
}

const isPlaceholder = (s) => /^(Unnamed:?\s*\d+(_level_\d+)?|Column\s*\d+)$/i.test(String(s).trim());
const isNumeric = (s) => /^[-+]?(\d+([.,]\d*)?|[.,]\d+)([eE][-+]?\d+)?$/.test(s);

/**
 * Names of the columns from the preamble: the header line whose cells
 * under the table columns are filled, not numbers, and most varied
 * (sample names beat repeated "Abs" or "nm" lines). Placeholder cells
 * ("Unnamed: 3", "Column 3") don't count; on a tie, the line closest to
 * the data wins.
 * @returns {Record<number, string> | null}  names keyed by table column
 */
export function guessColumnNames(preamble, originalIndices, firstRow = null) {
  let best = null;
  preamble.forEach((line) => {
    for (const sep of SEPARATORS) {
      const cells = String(line).split(sep).map((c) => c.trim().replace(/^(["'])(.*)\1$/, '$2'));
      if (cells.length < 2) continue;
      const pos = cellPositions(firstRow, sep);
      // Placeholders written by pandas or spreadsheets ("Unnamed: 3") are not names.
      const names = originalIndices.map((oi) => cells[cellOf(pos, oi)] ?? '').map((c) => (isPlaceholder(c) ? '' : c));
      const good = names.filter((c) => c && !isNumeric(c));
      const distinct = new Set(good).size;
      // Ties go to the later line: the one right above the data.
      if (good.length >= 2 && distinct >= 2 && (!best || distinct >= best.distinct)) best = { distinct, names };
    }
  });
  if (!best) return null;
  const out = {};
  best.names.forEach((c, i) => { if (c && !isNumeric(c)) out[i] = c; });
  return out;
}

/** Converts a time between units. */
export function convertTime(v, from, to) {
  return (v * TO_SECONDS[from]) / TO_SECONDS[to];
}
