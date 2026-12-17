// ============================================================
// SERVICES — A WORK WITH SEVERAL RECIPES: the project's `use:`
// ============================================================
// A project file (the same `vispectra.yaml`, `vispectra: project`, the
// one that already names samples and their styles) can also say which
// recipe goes with which files, without editing the recipes:
//
//   vispectra: project
//   project: TiO₂ deposit
//   use:
//     - {recipe: drs.yaml, files: ['drs/*.csv']}
//     - {recipe: recipes/xrd_tio2.yaml, files: ['xrd/*.xy']}
//     - {recipe: drs.yaml, files: [blanks/blank_01.csv], name: Blanks}
//     - recipe: {pipeline: [{type: normalize.max}]}   # a recipe written here
//       files: ['raman/*.txt']
//
// A recipe is found by its path in the folder, or by its name alone when
// only one has it. The same recipe may serve several groups. The files
// are names or patterns (`*`, `?`; with a folder they test the path),
// and replace the recipe's own `files:`. Recipes in the folder that the
// project does not name are left out, and said. Each file then goes to
// its recipe as route.js decides (by name, then the most specific
// pattern). Pure.
// ============================================================
import { parseYAML, stringifyYAML } from './yaml.js';
import { cleanPath } from './expected.js';
import { isProjectConfig } from './samples.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** A project that assigns recipes to files (`use:`). */
export function isWorkProject(config) {
  return isObj(config) && config.vispectra === 'project' && Array.isArray(config.use);
}

/** A project's list of files as a recipe's `files:` (names, or patterns when they have * or ?). */
export function filesOfUse(files) {
  const list = Array.isArray(files) ? files : (files === undefined || files === null ? [] : [files]);
  return list.flatMap((f) => {
    if (typeof f === 'string' && f.trim()) return [/[*?]/.test(f) ? { match: f.trim() } : { name: f.trim() }];
    if (isObj(f) && (typeof f.name === 'string' || typeof f.match === 'string')) return [f];
    return [];
  });
}

/**
 * The recipes of a work: each `use:` entry with its recipe found.
 * @param {object} config        the parsed project
 * @param {Array<{ id, path?, text }>} yamls  the YAML files that came with it (path: with its folder)
 * @returns {{ name, recipes: Array<{ id, name, text, config, files, of }>, problems: Array<{ code, params }>, unused: string[] }}
 *   recipes[].of: the YAML it came from (or null: written in the project)
 */
export function projectRecipes(config, yamls = []) {
  const out = { name: typeof config?.project === 'string' ? config.project : '', recipes: [], problems: [], unused: [] };
  if (!isWorkProject(config)) return out;
  const byPath = (p) => {
    const want = cleanPath(p).toLowerCase();
    const exact = yamls.filter((y) => {
      const yp = cleanPath(y.path || y.id).toLowerCase();
      return yp === want || yp.endsWith(`/${want}`);
    });
    if (exact.length) return exact;
    const base = want.split('/').pop();
    return yamls.filter((y) => cleanPath(y.path || y.id).toLowerCase().split('/').pop() === base);
  };
  const used = new Set();
  const ids = new Map();
  config.use.forEach((entry, k) => {
    const where = `use[${k}]`;
    if (!isObj(entry)) { out.problems.push({ code: 'PROJECT_USE_NOT_A_MAPPING', params: { path: where } }); return; }
    const files = filesOfUse(entry.files);
    if (!files.length) out.problems.push({ code: 'PROJECT_USE_NO_FILES', params: { path: `${where}.files` } });
    let text = null, of = null, recipeConfig = null;
    if (typeof entry.recipe === 'string' && entry.recipe.trim()) {
      const found = byPath(entry.recipe);
      if (found.length !== 1) {
        out.problems.push({ code: found.length ? 'PROJECT_RECIPE_AMBIGUOUS' : 'PROJECT_RECIPE_NOT_FOUND', params: { path: `${where}.recipe`, recipe: entry.recipe, n: found.length } });
        return;
      }
      of = found[0];
      text = of.text;
      used.add(of);
      try { recipeConfig = parseYAML(text) || {}; } catch { recipeConfig = null; }
      if (!isObj(recipeConfig)) { out.problems.push({ code: 'PROJECT_RECIPE_UNREADABLE', params: { path: `${where}.recipe`, recipe: entry.recipe } }); return; }
    } else if (isObj(entry.recipe)) {
      recipeConfig = entry.recipe;
      text = stringifyYAML(entry.recipe);
    } else {
      out.problems.push({ code: 'PROJECT_USE_NO_RECIPE', params: { path: `${where}.recipe` } });
      return;
    }
    // The project's files replace the recipe's own.
    const withFiles = { ...recipeConfig, files };
    const base = of ? cleanPath(of.path || of.id) : `${where}.recipe`;
    const n = (ids.get(base) || 0) + 1;
    ids.set(base, n);
    const name = (typeof entry.name === 'string' && entry.name.trim()) || recipeConfig.recipe?.name || (of ? base.split('/').pop().replace(/\.ya?ml$/i, '') : `${k + 1}`);
    out.recipes.push({
      id: n > 1 ? `${base} #${n}` : base,
      name: n > 1 && !entry.name ? `${name} (${n})` : name,
      text, config: withFiles, files, of: of ? cleanPath(of.path || of.id) : null,
    });
  });
  for (const y of yamls) {
    if (used.has(y)) continue;
    let c = null;
    try { c = parseYAML(y.text); } catch { c = null; }
    if (isObj(c) && !isProjectConfig(c)) out.unused.push(cleanPath(y.path || y.id));
  }
  return out;
}

/** The first work project among YAML files: { yaml, config } or null. */
export function findWorkProject(yamls = []) {
  for (const y of yamls) {
    let c = null;
    try { c = parseYAML(y.text); } catch { c = null; }
    if (isWorkProject(c)) return { yaml: y, config: c };
  }
  return null;
}
