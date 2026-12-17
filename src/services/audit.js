// ============================================================
// SERVICES — AUDIT: what each function did, as it ran
// ============================================================
// Every time the data are processed, each step leaves a record: what it
// was asked (the parameters written, and those left at their default),
// what it got (points, range, gaps, units), what it gave back, how much
// the curve changed and where, what it decided on the way (the notes the
// operation writes: iterations, the window it used, points left out…),
// its results and warnings, and how long it took. The app shows it as it
// happens (the Record tab); the same record, as JSON, tells an assistant
// what happened behind each function (AUDIT_FORMAT).
//
//   { format, steps: [{ step, op, kind, version, skipped?, params: { given, defaults },
//       units: { in, out }, columns: [{ column, label, in, out, change }],
//       x: { in, out }?, results, notes: [{ code, params, column?, row? }],
//       diagnostics: [{ severity, code, column? }], ms }],
//     file?, recipe?, totalMs }
//
//   summary:  { n, missing, xMin, xMax, yMin, yMax }
//   change:   { changed (points), maxAbs, rms, at (x of the largest), delta? (a sample of Δy for a sparkline) }
//
// Pure: arrays in, plain objects out.
// ============================================================

export const AUDIT_FORMAT = 1;

const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));
const round = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)) : null);

/** What a column holds: its points, gaps and ranges (x from the x column, row by row). */
export function summarize(xCol = [], yCol = []) {
  let n = 0, missing = 0, xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  const len = Math.max(xCol.length, yCol.length);
  for (let i = 0; i < len; i++) {
    const x = num(xCol[i]), y = num(yCol[i]);
    if (!Number.isFinite(y)) { if (Number.isFinite(x)) missing++; continue; }
    n++;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
    if (Number.isFinite(x)) { if (x < xMin) xMin = x; if (x > xMax) xMax = x; }
  }
  return { n, missing, xMin: round(xMin === Infinity ? NaN : xMin), xMax: round(xMax === -Infinity ? NaN : xMax), yMin: round(yMin === Infinity ? NaN : yMin), yMax: round(yMax === -Infinity ? NaN : yMax) };
}

/**
 * How much a column changed, row by row (same rows before and after):
 * points that changed, the largest change and where, the RMS of the
 * change, and a thinned Δy (at most `samples` points) to draw it.
 */
export function change(xCol = [], before = [], after = [], { samples = 120 } = {}) {
  if (before.length !== after.length) return { resampled: true, rowsBefore: before.length, rowsAfter: after.length };
  let changed = 0, maxAbs = 0, at = null, sum = 0, count = 0;
  const delta = [];
  const scale = [];
  for (let i = 0; i < before.length; i++) {
    const a = num(before[i]), b = num(after[i]);
    const x = num(xCol[i]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const d = b - a;
      const tol = 1e-12 * Math.max(1, Math.abs(a));
      if (Math.abs(d) > tol) changed++;
      if (Math.abs(d) > maxAbs) { maxAbs = Math.abs(d); at = Number.isFinite(x) ? x : i; }
      sum += d * d; count++;
      delta.push([x, d]);
      scale.push(Math.abs(a));
    } else if (Number.isFinite(a) !== Number.isFinite(b)) {
      changed++;
    }
  }
  const step = Math.max(1, Math.ceil(delta.length / samples));
  const thin = [];
  for (let i = 0; i < delta.length; i += step) thin.push([round(delta[i][0]), round(delta[i][1])]);
  const typical = scale.length ? scale.reduce((s, v) => s + v, 0) / scale.length : 0;
  return {
    changed,
    maxAbs: round(maxAbs),
    at: round(at),
    rms: round(count ? Math.sqrt(sum / count) : 0),
    // Relative to the curve's own size: 0.3 % reads differently from 30 %.
    relative: round(typical > 0 ? Math.sqrt(sum / Math.max(1, count)) / typical : 0),
    ...(changed ? { delta: thin } : {}),
  };
}

/** The parameters of a step: those written, and those the operation took by default. */
export function paramsOf(op, given = {}) {
  const defaults = {};
  for (const [name, spec] of Object.entries(op?.params || {})) {
    if ((given[name] === undefined || given[name] === null) && spec.default !== undefined) defaults[name] = spec.default;
  }
  const own = {};
  for (const [k, v] of Object.entries(given)) if (k !== 'type' && k !== 'enabled' && k !== 'figure') own[k] = v;
  return { given: own, defaults };
}

/** The keys of a result worth naming (its values, not its curves). */
export function resultKeys(result) {
  const v = result?.values || result || {};
  return Object.keys(v).filter((k) => !['overlays', 'markers', 'diagnostics', 'points', 'profiles', 'spectra'].includes(k)).slice(0, 24);
}

/** A clock in ms (performance.now where there is one). */
export const now = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

/**
 * The record as an assistant reads it: plain JSON, the operation's
 * description by its id (the reference documents each one), Δy left out
 * unless asked (it is for drawing).
 */
export function auditForAssistant(audit, { withDelta = false } = {}) {
  const strip = (c) => {
    if (!c || withDelta) return c;
    const { delta, ...rest } = c;
    return rest;
  };
  return {
    format: AUDIT_FORMAT,
    about: 'Vispectra processing record: one entry per step, in order. params.given were written in the recipe or the panel; params.defaults were taken from the operation. columns[].in/out summarise each curve before and after; change says how much it moved (rms, maxAbs and where). notes are what the operation decided while running (codes documented with each operation). Operations: docs/operations.md.',
    ...(audit.file ? { file: audit.file } : {}),
    ...(audit.recipe ? { recipe: audit.recipe } : {}),
    totalMs: audit.totalMs,
    steps: audit.steps.map((s) => ({ ...s, columns: (s.columns || []).map((c) => ({ ...c, change: strip(c.change) })) })),
  };
}

/**
 * How a file was read, for the record's head: the reader (the compiler
 * for text; a format's own reader), the separator and decimal mark it
 * settled on, the lines before the data, the rows read and those it
 * could not, the lines that looked like data and were left out, and
 * what was done after (spectra in rows turned, duplicate columns
 * merged). From compile()'s result; `after` from the app.
 */
export function readingOf(result, after = {}) {
  if (!result) return null;
  const segs = result.segments || [];
  const res = segs.flatMap((s) => s.resolution || []);
  const first = String(result.firstRow || '');
  const hard = first.includes('\t') ? 'tab' : first.includes(';') ? 'semicolon' : /\S\s+\S/.test(first.trim()) && !first.includes(',') ? 'space' : null;
  const separator = result.format !== 'text' ? null
    : res.includes('sep') ? (hard ? `${hard}+comma` : 'comma') : hard || (first.includes(',') ? 'comma' : null);
  const decimal = result.format !== 'text' ? null
    : res.includes('dec') ? 'comma' : /\d\.\d/.test(first) ? 'point' : null;
  return {
    reader: result.format || 'text',
    status: result.status,
    ...(separator ? { separator } : {}),
    ...(decimal ? { decimal } : {}),
    // Commas read as thousands separators (R114): said, so it can be checked.
    ...(res.includes('thou') ? { thousands: 'comma' } : {}),
    header_lines: result.body?.start ?? 0,
    rows: result.totalRows ?? 0,
    rows_failed: result.failedRows ?? 0,
    columns: result.numColumns ?? result.columns?.length ?? null,
    ...(segs.length > 1 ? { formats_in_file: segs.length } : {}),
    ...(result.looseRows?.length ? { lines_left_out: result.looseRows.length, first_left_out: String(result.looseRows[0].content).slice(0, 80) } : {}),
    // A first column of dates or times, read as seconds (compiler/dates.js).
    ...(result.datetime ? { dates: { kind: result.datetime.kind, written: result.datetime.form, order: result.datetime.order, zone: result.datetime.zone } } : {}),
    ...(result.units ? { declared: { x: result.units.x ?? result.units.xUnit ?? null, y: result.units.y ?? result.units.yQuantity ?? null } } : {}),
    ...after,
  };
}
