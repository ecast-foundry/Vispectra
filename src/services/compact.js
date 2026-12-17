// ============================================================
// SERVICES — A RECIPE IN A LINK: the compact notation (version 1)
// ============================================================
// The analysis part of a recipe, short enough for a link or a QR:
//
//   #r=1;x=nm;y=reflectance_pct;Rf;Km;Tb,transition=indirect
//
//   1                     the notation's version (always first)
//   x= y=                 data.x_unit, data.y_quantity; time_unit=,
//                         conc_unit= by their own names
//   c=0_1_2               columns by number: X, then the Y's (c=_1: Y only;
//                         c=0_all: every other column)
//   t=header              times from the column names
//   Rf  Km  Tb,k=v,…      each step: the operation's symbol (ui/elements.js
//                         SYMBOLS) or its full id (optical.tauc), then
//                         only the parameters that differ from their
//                         defaults, by their own names; enabled=no for a
//                         step that is off
//
// Values: numbers as written, lists joined by _ (450_472), yes/no for
// booleans; any other character a URL would change is percent-encoded
// (_ too inside a text). Each value is read back by its parameter's type
// in the registry, so pseudo_voigt stays one word and 450_472 a range.
//
// Frozen (decided 2026-12-17): the version 1 grammar and the symbols
// already given (tests/services/compact.test.js keeps them). A new
// operation gets a new symbol, or is written by its id; a new parameter
// is named, so no old link changes meaning. Titles, styles, focus,
// highlight, export and long lists stay in the YAML (or a deposit's link,
// #doi=…): toCompact says what it left out. YAML is the canonical form.
// Pure.
// ============================================================
import { getOperation } from '../science/pipeline/registry.js';
import { SYMBOLS } from '../ui/elements.js';

export const COMPACT_VERSION = '1';
const BY_SYMBOL = new Map(Object.entries(SYMBOLS).map(([id, s]) => [s, id]));
const HEAD = { x: 'x_unit', y: 'y_quantity' };
const DATA_KEYS = ['x_unit', 'y_quantity', 'time_unit', 'conc_unit'];
const STEP_META = new Set(['type', 'id', 'pinned']);

/** A text value, safe in a link: what a URL would change, and the list separator, encoded. */
const encText = (s) => encodeURIComponent(String(s)).replace(/_/g, '%5F').replace(/%2F/g, '/');
/** A number as written, without a + a URL could read as a space (1e+21 → 1e21). */
const encNum = (n) => String(n).replace('e+', 'e');

function encValue(v, spec) {
  if (Array.isArray(v)) {
    if (v.some((x) => Array.isArray(x) || (x && typeof x === 'object'))) return null;
    return v.map((x) => (typeof x === 'number' ? encNum(x) : encText(x))).join('_');
  }
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'number') return Number.isFinite(v) ? encNum(v) : null;
  if (typeof v === 'string') return spec?.type === 'enum' || /^[\w.\-]+$/.test(v) ? v.replace(/_/g, spec?.type === 'enum' ? '_' : '%5F') : encText(v);
  return null;
}

function decValue(raw, spec) {
  const text = (s) => decodeURIComponent(s);
  const num = (s) => (s !== '' && Number.isFinite(Number(s)) ? Number(s) : text(s));
  switch (spec?.type) {
    case 'number': case 'integer': return num(raw);
    case 'boolean': return raw === 'yes' ? true : raw === 'no' ? false : text(raw);
    case 'enum': return text(raw);
    case 'string': return text(raw);
    case 'range': case 'numbers': return raw === '' ? [] : raw.split('_').map(num);
    case 'strings': return raw === '' ? [] : raw.split('_').map(text);
    default:
      // A parameter the registry does not know: as a list if it has _, a number if it reads as one.
      if (raw.includes('_')) return raw.split('_').map(num);
      if (raw === 'yes' || raw === 'no') return raw === 'yes';
      return num(raw);
  }
}

/** The symbol of an operation in a link: its frozen symbol, else its id. */
export const linkSymbol = (id) => SYMBOLS[id] || id;

/**
 * A recipe (parsed YAML) in the compact notation.
 * @returns {{ text: string|null, left: string[] }} text null when its steps
 *   cannot be written (a parameter that is a table); left: the sections
 *   and keys it carries no further (title, axis, focus…), to say so.
 */
export function toCompact(config) {
  const left = [];
  const parts = [COMPACT_VERSION];
  const c = config || {};
  for (const k of Object.keys(c)) if (!['vispectra', 'recipe', 'data', 'columns', 'times', 'pipeline'].includes(k)) left.push(k);
  for (const [k, v] of Object.entries(c.data || {})) {
    if (!DATA_KEYS.includes(k) || typeof v !== 'string') { left.push(`data.${k}`); continue; }
    const short = Object.entries(HEAD).find(([, full]) => full === k)?.[0] || k;
    // One word each (no list here): _ and / stay as they are.
    parts.push(`${short}=${encodeURIComponent(v).replace(/%2F/g, '/')}`);
  }
  const cols = c.columns;
  if (cols !== undefined && cols !== null) {
    const x = cols.x;
    const y = cols.y;
    const simple = (x === undefined || x === null || Number.isInteger(x)) && (y === undefined || y === 'all' || (Array.isArray(y) && y.every(Number.isInteger)))
      && Object.keys(cols).every((k) => ['x', 'y'].includes(k));
    if (simple && (x !== undefined || y !== undefined)) parts.push(`c=${[Number.isInteger(x) ? x : '', ...(y === 'all' ? ['all'] : y || [])].join('_')}`);
    else left.push('columns');
  }
  if (c.times === 'header') parts.push('t=header');
  else if (c.times !== undefined) left.push('times');
  for (const step of c.pipeline || []) {
    if (!step || typeof step.type !== 'string') return { text: null, left };
    const op = getOperation(step.type);
    const bits = [linkSymbol(step.type)];
    for (const [k, v] of Object.entries(step)) {
      if (STEP_META.has(k)) continue;
      if (k === 'enabled') { if (v === false) bits.push('enabled=no'); continue; }
      const spec = op?.params?.[k];
      if (spec && JSON.stringify(spec.default) === JSON.stringify(v)) continue;
      const e = encValue(v, spec);
      if (e === null) return { text: null, left };
      bits.push(`${k}=${e}`);
    }
    parts.push(bits.join(','));
  }
  return { text: parts.join(';'), left };
}

/**
 * The recipe a compact text stands for.
 * @returns {{ config: object|null, problems: Array<{ code, params }> }}
 */
export function fromCompact(text) {
  const problems = [];
  const parts = String(text || '').trim().split(';').filter((p, i) => i === 0 || p !== '');
  if (parts[0] !== COMPACT_VERSION) {
    return { config: null, problems: [{ code: parts[0] && /^\d+$/.test(parts[0]) ? 'COMPACT_NEWER' : 'COMPACT_NOT_ONE', params: { version: parts[0] || '' } }] };
  }
  const config = { vispectra: 1, recipe: { name: '' } };
  const data = {};
  const pipeline = [];
  for (const part of parts.slice(1)) {
    const [head, ...rest] = part.split(',');
    const eq = head.indexOf('=');
    if (!pipeline.length && eq > 0) {
      const k = head.slice(0, eq), v = head.slice(eq + 1);
      if (rest.length) problems.push({ code: 'COMPACT_BAD_PART', params: { part } });
      if (HEAD[k] || DATA_KEYS.includes(k)) data[HEAD[k] || k] = decodeURIComponent(v);
      else if (k === 'c') {
        const [x, ...ys] = v.split('_');
        config.columns = { ...(x !== '' ? { x: Number(x) } : {}), ...(ys.length ? { y: ys[0] === 'all' ? 'all' : ys.map(Number) } : {}) };
      } else if (k === 't') config.times = decodeURIComponent(v);
      else problems.push({ code: 'COMPACT_UNKNOWN_KEY', params: { key: k } });
      continue;
    }
    // A step: its symbol or id, then its parameters.
    const id = BY_SYMBOL.get(head) || (getOperation(head) ? head : null);
    if (!id) { problems.push({ code: 'COMPACT_UNKNOWN_OPERATION', params: { symbol: head } }); continue; }
    const op = getOperation(id);
    const step = { type: id };
    for (const p of rest) {
      const i = p.indexOf('=');
      if (i <= 0) { problems.push({ code: 'COMPACT_BAD_PART', params: { part: p } }); continue; }
      const k = p.slice(0, i), v = p.slice(i + 1);
      if (k === 'enabled') { step.enabled = v !== 'no'; continue; }
      step[k] = decValue(v, op?.params?.[k]);
    }
    pipeline.push(step);
  }
  if (Object.keys(data).length) config.data = data;
  if (pipeline.length) config.pipeline = pipeline;
  return { config, problems };
}

/** The link of a recipe: base#r=…, or null when it cannot be written. */
export function compactLink(base, config) {
  const { text } = toCompact(config);
  return text ? `${String(base).replace(/#.*$/, '')}#r=${text}` : null;
}
