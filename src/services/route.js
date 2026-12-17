// ============================================================
// SERVICES — WHICH RECIPE FOR EACH FILE
// ============================================================
// A folder (or an archive, or a deposit) with many files and a few
// recipes: one per kind of measurement, each saying which files it serves
// (`files:`, by name or pattern). Each file goes to its recipe:
//   1. a recipe that names it exactly;
//   2. a recipe whose pattern takes it (the most specific pattern: the one
//      with more fixed characters; a tie is a question);
//   3. its content, when its name says nothing (headerless files, names
//      such as data1.txt): each piece of evidence weighs for or against
//      each recipe (contentScore):
//        X range       fits `expect.x_range` (most of the file inside the
//                      range, the file covering a fair part of it)  +0.7…2
//                      outside it                                   −2
//        X unit        the header's words (2θ, cm⁻¹, nm, eV, V) or the
//                      X range, against the recipe's (data.x_unit, or the
//                      words of columns.x.match and axis.x.label)  +1 / −2
//        Y quantity    the header's words (absorbance, %T, %R, counts,
//                      current) against data.y_quantity            +0.5 / −1
//        X column      a name the recipe's columns.x.match takes   +0.5 / −0.5
//        columns       `expect.columns` (n or [min, max])          +0.5 / −2
//        header        `expect.header` (a regex on the header)     +1 / −1
//        curves        fewer than `expect.min_series`               −2
//      the best recipe above zero, clear of the next by 0.2 or more;
//      otherwise a question with the candidates, best first;
//   4. the only recipe there is.
// Otherwise it is a question, with the best guess proposed (ADR-0107:
// nothing guessed in silence).
// Also: `per_file`, the few keys of a recipe that change for some files.
// Pure.
// ============================================================
import { globTakes, cleanPath } from './expected.js';
import { deduplicateColumns, guessXColumn } from './columns.js';
import { guessColumnNames } from './seriesTimes.js';
import { suggestXUnit } from '../science/model/units.js';

// Words that say a unit or a quantity (in a header, a regex, an axis title).
const X_WORDS = [
  ['deg2theta', /2\s*[θϑ]|2\s*-?\s*theta|two[\s-]*theta|\b2th\b|\bdeg(rees?)?\b|°\s*\)?\s*$/i],
  ['cm-1', /cm\s*[-−⁻^]?\s*1|cm⁻¹|wave\s*numbers?|raman\s*shift|\bshift\b/i],
  ['nm', /\bnm\b|wave\s*length|λ|lambda/i],
  ['eV', /\bev\b|binding\s*energy|photon\s*energy|\benergy\b/i],
  ['V', /potential|\bvolts?\b|\bv\s*(vs|\))|\(\s*v\s*\)|\b(e|ewe)\s*[/(]\s*v\b|vs\.?\s*(ag|sce|rhe|she|fc)/i],
];
const Y_WORDS = [
  ['absorbance', /absorb|\babs\b|\bA\s*\(?\s*a\.?u/i],
  ['transmittance', /%\s*T\b|transmit/i],
  ['reflectance', /%\s*R\b|reflect/i],
  ['intensity', /counts|\bcps\b|intens|\bcts\b/i],
  ['current', /current|\bi\s*\(\s*[mµu]?a\s*\)|\b[mµu]a\b/i],
];
const FAMILY = { transmittance_pct: 'transmittance', reflectance_pct: 'reflectance' };
const wordsSay = (list, text) => {
  const hit = list.filter(([, re]) => re.test(text)).map(([u]) => u);
  return hit.length === 1 ? hit[0] : null;
};
/** The X unit and Y quantity some text says, when it says only one: { x, y }. */
export function unitWords(text) {
  const s = String(text || '');
  return { x: wordsSay(X_WORDS, s), y: wordsSay(Y_WORDS, s) };
}

/**
 * What a read file says about itself, for routing: its X range, its
 * columns, its header's words, the X unit and Y quantity they say (the X
 * range too, when it is unambiguous: units.js).
 * @param {object} result  compile()'s result
 * @returns {{ x, y, columns, names, header, xUnit, yQuantity } | null}
 */
export function contentOf(result) {
  if (!result?.columns?.length) return null;
  const cols = deduplicateColumns(result.columns);
  const table = cols.unique;
  const names = guessColumnNames(result.preamble || [], cols.originalIndices, result.firstRow) || {};
  const xi = guessXColumn(table, names);
  const nums = (c) => (c || []).map((v) => (v === null || v === '' ? NaN : Number(v))).filter(Number.isFinite);
  const xs = nums(table[xi]);
  if (!xs.length) return null;
  let ylo = Infinity, yhi = -Infinity;
  table.forEach((c, i) => { if (i !== xi) for (const v of nums(c)) { if (v < ylo) ylo = v; if (v > yhi) yhi = v; } });
  const header = [...(result.preamble || []), ...Object.values(names)].join('\n').slice(0, 4000);
  const xName = names[xi] || '';
  const yText = Object.entries(names).filter(([i]) => Number(i) !== xi).map(([, v]) => v).join('\n') + '\n' + (result.preamble || []).join('\n');
  return {
    x: [Math.min(...xs), Math.max(...xs)],
    y: ylo <= yhi ? [ylo, yhi] : null,
    columns: table.length,
    names: Object.values(names),
    header,
    xUnit: unitWords(xName).x || (xName ? null : unitWords(header).x) || suggestXUnit(xs)?.xUnit || null,
    yQuantity: unitWords(yText).y,
  };
}

/** What a recipe says about the data it serves: its X unit and Y quantity (said or implied), its X column pattern. */
function recipeSays(r) {
  const c = r.config || {};
  const xm = c.columns?.x && typeof c.columns.x === 'object' ? c.columns.x.match : typeof c.columns?.x === 'string' ? c.columns.x : null;
  const label = c.axis?.x?.label || c.axis?.x?.title || '';
  const xUnit = (c.data?.x_unit && c.data.x_unit !== 'unknown' ? c.data.x_unit : null) || unitWords(`${xm || ''} ${label}`).x;
  const yq = c.data?.y_quantity && c.data.y_quantity !== 'unknown' ? c.data.y_quantity : unitWords(c.axis?.y?.label || '').y;
  return { xUnit, yQuantity: yq ? FAMILY[yq] || yq : null, xMatch: xm };
}

/**
 * How much a file's content says it is a recipe's: { score, why } (why:
 * the evidence, each { what, weight }). No evidence: score 0.
 */
export function contentScore(r, f) {
  const why = [];
  const add = (what, weight) => why.push({ what, weight });
  const e = r.expect || r.config?.expect || {};
  const fit = rangeFit(e.x_range, f.x);
  if (fit) {
    if (fit.ofFile >= 0.5 && fit.ofRange >= 0.2) add('x_range', fit.ofFile + fit.ofRange);
    else add('x_range', -2);
  }
  const says = recipeSays(r);
  if (says.xUnit && f.xUnit) add('x_unit', says.xUnit === f.xUnit ? 1 : -2);
  if (says.yQuantity && f.yQuantity) add('y_quantity', (FAMILY[says.yQuantity] || says.yQuantity) === f.yQuantity ? 0.5 : -1);
  if (says.xMatch && f.names?.length) {
    let re = null;
    try { re = new RegExp(says.xMatch, 'i'); } catch { re = null; }
    if (re) add('x_column', f.names.some((n) => re.test(n)) ? 0.5 : -0.5);
  }
  if (e.columns !== undefined && Number.isInteger(f.columns)) {
    const [lo, hi] = Array.isArray(e.columns) ? e.columns : [e.columns, e.columns];
    add('columns', f.columns >= lo && f.columns <= (hi ?? Infinity) ? 0.5 : -2);
  }
  if (typeof e.header === 'string' && typeof f.header === 'string') {
    let re = null;
    try { re = new RegExp(e.header, 'i'); } catch { re = null; }
    if (re) add('header', re.test(f.header) ? 1 : -1);
  }
  if (Number.isInteger(e.min_series) && Number.isInteger(f.columns) && f.columns - 1 < e.min_series) add('min_series', -2);
  return { score: why.reduce((a, w) => a + w.weight, 0), why };
}

/** How specific a pattern is: its fixed characters. */
const fixedChars = (glob) => String(glob).replace(/[*?]/g, '').length;

/** How a file's X range fits a recipe's expected one: { ofFile, ofRange } (0…1). */
export function rangeFit(range, x) {
  if (!Array.isArray(range) || !Array.isArray(x)) return null;
  const [lo, hi] = [Math.min(...range), Math.max(...range)];
  const [a, b] = [Math.min(...x), Math.max(...x)];
  if (![lo, hi, a, b].every(Number.isFinite)) return null;
  const overlap = Math.max(0, Math.min(b, hi) - Math.max(a, lo));
  return { ofFile: overlap / Math.max(b - a, 1e-12), ofRange: overlap / Math.max(hi - lo, 1e-12) };
}

/**
 * @param {Array<{ id, files?: Array, expect?: object, config?: object }>} recipes  config: the recipe's YAML (data, columns, axis say what it serves)
 * @param {Array<{ name, path?, x?: [lo, hi], ...contentOf() }>} files   x…: the file's content, when read; path: with its folder
 * @returns {Array<{ name, recipe: id|null, by: 'name'|'pattern'|'content'|'only'|null, candidates: id[] }>}
 *   candidates: the recipes in question when it was not decided (best first)
 */
export function routeFiles(recipes, files) {
  return files.map((f) => {
    const lower = f.name.toLowerCase();
    const path = cleanPath(f.path || f.name).toLowerCase();
    // 1. Named exactly: by its path when the name has a folder, else by name.
    const isIt = (e) => (e.name.includes('/')
      ? path === cleanPath(e.name).toLowerCase() || path.endsWith(`/${cleanPath(e.name).toLowerCase()}`)
      : e.name.toLowerCase() === lower);
    const named = recipes.filter((r) => (r.files || []).some((e) => e.name && isIt(e)));
    if (named.length === 1) return { name: f.name, recipe: named[0].id, by: 'name', candidates: [] };
    if (named.length > 1) return { name: f.name, recipe: null, by: null, candidates: named.map((r) => r.id) };
    // 2. By pattern, the most specific.
    const byPattern = recipes
      .map((r) => ({ id: r.id, score: Math.max(-1, ...(r.files || []).filter((e) => e.match && globTakes(e.match, f.name, f.path || f.name)).map((e) => fixedChars(e.match))) }))
      .filter((r) => r.score >= 0)
      .sort((a, b) => b.score - a.score);
    if (byPattern.length === 1 || (byPattern.length > 1 && byPattern[0].score > byPattern[1].score)) {
      return { name: f.name, recipe: byPattern[0].id, by: 'pattern', candidates: [] };
    }
    if (byPattern.length > 1) {
      return { name: f.name, recipe: null, by: null, candidates: byPattern.filter((r) => r.score === byPattern[0].score).map((r) => r.id) };
    }
    // 3. By content: every piece of evidence, weighed (contentScore).
    if (f.x) {
      const fits = recipes
        .map((r) => ({ id: r.id, ...contentScore(r, f) }))
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score);
      const evidence = (r) => r.why.map((w) => w.what + (w.weight < 0 ? '−' : '+'));
      if (fits.length === 1 || (fits.length > 1 && fits[0].score - fits[1].score >= 0.2)) {
        return { name: f.name, recipe: fits[0].id, by: 'content', candidates: [], evidence: evidence(fits[0]) };
      }
      if (fits.length > 1) return { name: f.name, recipe: null, by: null, candidates: fits.map((r) => r.id) };
    }
    // 4. The only recipe there is.
    if (recipes.length === 1) return { name: f.name, recipe: recipes[0].id, by: 'only', candidates: [] };
    return { name: f.name, recipe: null, by: null, candidates: [] };
  });
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) && isObj(a[k]) ? merge(a[k], v) : v;
  return out;
}

/**
 * A recipe for one file: its `per_file` entries whose pattern takes the
 * file's name, merged over the rest in their order (key by key; a list
 * is replaced whole). The `per_file` section itself goes.
 *   per_file: {'muestra_07*': {focus: {x: [10, 40]}}}
 */
export function configForFile(config, fileName, filePath = fileName) {
  if (!isObj(config)) return config;
  const { per_file: perFile, ...rest } = config;
  if (!isObj(perFile)) return rest;
  let out = rest;
  for (const [glob, part] of Object.entries(perFile)) {
    if (isObj(part) && globTakes(glob, String(fileName || ''), String(filePath || fileName || ''))) out = merge(out, part);
  }
  return out;
}
