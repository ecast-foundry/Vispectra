// ============================================================
// SERVICES — METADATA FROM FILE NAMES (batch.filename_meta)
// ============================================================
// A pattern written once, e.g.
//     {sample}_{time:min}min_r{replicate}
// reads sample, time and replicate from every file name of a batch.
//
//   {name}        a field; text unless the name is a numeric field
//   {name:unit}   a numeric field with its unit, e.g. {time:min}
//   *             any text, not kept
// Numeric fields: time, conc, replicate, temp, dose (decimal comma
// accepted). Matching is on the whole name without its extension
// (unless the pattern has one), case-insensitive. A name that does not
// match is reported, never guessed.
// ============================================================

const NUMERIC = new Set(['time', 'conc', 'replicate', 'temp', 'dose']);
const NUM_RE = '([-+]?\\d+(?:[.,]\\d+)?)';

/** Compiles a pattern: { regex, fields: [{ name, unit, numeric }] } or { error }. */
export function compilePattern(pattern) {
  const p = String(pattern ?? '').trim();
  if (!p) return { error: 'empty' };
  const fields = [];
  let re = '';
  let i = 0;
  while (i < p.length) {
    const ch = p[i];
    if (ch === '{') {
      const end = p.indexOf('}', i);
      if (end < 0) return { error: 'unclosed' };
      const [rawName, unit] = p.slice(i + 1, end).split(':').map((s) => s.trim());
      const name = rawName.toLowerCase();
      if (!/^[a-z_][a-z0-9_]*$/.test(name)) return { error: 'bad_name', name: rawName };
      if (fields.some((f) => f.name === name)) return { error: 'duplicate', name };
      const numeric = NUMERIC.has(name) || !!unit;
      fields.push({ name, unit: unit || null, numeric });
      re += numeric ? NUM_RE : '(.+?)';
      i = end + 1;
    } else if (ch === '*') {
      re += '.*?';
      i++;
    } else {
      re += ch.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
      i++;
    }
  }
  if (!fields.length) return { error: 'no_fields' };
  return { regex: new RegExp(`^${re}$`, 'i'), fields, hasExtension: /\.[a-z0-9]+$/i.test(p) };
}

/** The name a pattern is matched against: without folders and (usually) the extension. */
function baseName(fileName, keepExtension) {
  const name = String(fileName).split(/[\\/]/).pop();
  return keepExtension ? name : name.replace(/\.[^.]+$/, '');
}

/**
 * Reads the metadata of one file name.
 * @returns {{ ok: true, meta: object, units: object } | { ok: false }}
 *   meta: { field: number|string }; units: { field: unit } for fields with a unit.
 */
export function parseFileName(fileName, compiled) {
  if (!compiled || compiled.error) return { ok: false };
  const m = baseName(fileName, compiled.hasExtension).match(compiled.regex);
  if (!m) return { ok: false };
  const meta = {}, units = {};
  compiled.fields.forEach((f, k) => {
    const raw = m[k + 1];
    meta[f.name] = f.numeric ? Number(raw.replace(',', '.')) : raw;
    if (f.unit) units[f.name] = f.unit;
  });
  return { ok: true, meta, units };
}

/** Preview for many names: [{ name, ok, meta }]. */
export function previewNames(names, pattern) {
  const compiled = compilePattern(pattern);
  return {
    error: compiled.error || null,
    rows: names.map((name) => ({ name, ...parseFileName(name, compiled) })),
  };
}
