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
//      such as data1.txt): the recipe whose `expect.x_range` it fits (the
//      same test as checkExpect: most of the file inside the range, and
//      the file covering a fair part of it);
//   4. the only recipe there is.
// Otherwise it is a question, with the best guess proposed (ADR-0107:
// nothing guessed in silence).
// Also: `per_file`, the few keys of a recipe that change for some files.
// Pure.
// ============================================================
import { globTakes, cleanPath } from './expected.js';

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
 * @param {Array<{ id, files?: Array, expect?: { x_range } }>} recipes
 * @param {Array<{ name, path?, x?: [lo, hi] }>} files   x: the file's X range, when read; path: with its folder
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
    // 3. By content.
    if (f.x) {
      const fits = recipes
        .map((r) => ({ id: r.id, fit: rangeFit(r.expect?.x_range, f.x) }))
        .filter((r) => r.fit && r.fit.ofFile >= 0.5 && r.fit.ofRange >= 0.2)
        .map((r) => ({ id: r.id, score: r.fit.ofFile + r.fit.ofRange }))
        .sort((a, b) => b.score - a.score);
      if (fits.length === 1 || (fits.length > 1 && fits[0].score - fits[1].score >= 0.2)) {
        return { name: f.name, recipe: fits[0].id, by: 'content', candidates: [] };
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
