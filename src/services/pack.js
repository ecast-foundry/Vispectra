// ============================================================
// SERVICES — PACKAGE FOR SHARING: the work as a deposit
// ============================================================
// One .zip, made in the browser, offline:
//   <name>/vispectra.yaml   the figure on screen as a recipe (its whole
//                           configuration), with `files:` (name, size,
//                           SHA-256 of each data file as opened) and, if
//                           given, `source: {doi}` (a DOI reserved on
//                           Zenodo before publishing)
//   <name>/<data files>     as they were opened
//   <name>/figure.svg       the figure
//   <name>/README.txt       how to open it
// Uploaded to Zenodo, its link …/Vispectra/#doi=… opens the same figure
// (services/link.js).
//
// The same for a work of many files and a few recipes (packWork): the
// project (vispectra.yaml, `use:` with each file's size and SHA-256),
// the recipes, the data, the figures under figures/; and for an
// infographic: its YAML (with `source: {doi}`), its data and pictures,
// the poster. Both carry MANIFEST.sha256 (`sha256sum -c`). Pure: the
// bytes come from the caller.
// ============================================================
import { cleanDoi, linkFor, appLinkFor } from './link.js';
import { zenodoId } from './remote.js';
import { RECIPE_FORMAT } from './recipe.js';

export const RECIPE_FILE = 'vispectra.yaml';

/** A plain folder name (letters, digits, _ and -). */
export function packName(name) {
  const s = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  return s || 'vispectra';
}

/** A DOI for the deposit, if it is a Zenodo one: '10.5281/zenodo.N' or ''. */
export function packDoi(text) {
  const d = cleanDoi(text);
  return zenodoId(d) ? d : '';
}

/**
 * The recipe of the package: the configuration on screen, named, with its
 * data files and (if given) its deposit.
 * @param {object} config  stateToConfig()
 * @param {object} o       name, description, files: [{ name, size, sha256 }], doi
 */
export function packRecipe(config, { name = '', description = '', files = [], doi = '' } = {}) {
  const { version: _v, ...rest } = config || {};
  return {
    vispectra: RECIPE_FORMAT,
    recipe: { name: name || 'Vispectra', ...(description ? { description } : {}) },
    ...rest,
    files: files.map((f) => ({ name: f.name, ...(Number.isFinite(f.size) ? { size: f.size } : {}), sha256: f.sha256 })),
    ...(packDoi(doi) ? { source: { doi: packDoi(doi) } } : {}),
  };
}

/**
 * README.txt, in the user's language (t: the app's translator).
 * @param {object} o  name, files: [{ name }], doi, base (the public page);
 *   kind: 'figure' (one recipe), 'work' (a project and its recipes) or
 *   'poster' (an infographic); main: its YAML; recipes: [names] (work);
 *   figures: [names]; manifest: true when MANIFEST.sha256 is there
 */
export function packReadme({ name, files = [], doi = '', base, kind = 'figure', main = RECIPE_FILE, recipes = [], figures = ['figure.svg'], manifest = false }, t) {
  const d = packDoi(doi);
  const mainNote = { figure: 'pack_readme_recipe', work: 'pack_readme_project', poster: 'pack_readme_poster' }[kind];
  const lines = [
    name, '='.repeat(Math.max(4, String(name).length)), '',
    t('pack_readme_what'), '',
    ...files.map((f) => `  - ${f.name}`),
    `  - ${main}  ${t(mainNote)}`,
    ...recipes.map((r) => `  - ${r}  ${t('pack_readme_a_recipe')}`),
    ...figures.map((f) => `  - ${f}  ${t('pack_readme_figure')}`),
    ...(manifest ? [`  - MANIFEST.sha256  ${t('pack_readme_manifest')}`] : []), '',
    t(kind === 'figure' ? 'pack_readme_open' : 'pack_readme_open_work', { url: base }), '',
  ];
  if (d) lines.push(t('pack_readme_link'), `  ${linkFor(base, { doi: d })}`, t('pack_readme_app'), `  ${appLinkFor({ doi: d })}`, '', `DOI: https://doi.org/${d}`, '');
  else lines.push(t('pack_readme_later'), '');
  lines.push(t(kind === 'figure' ? 'pack_readme_check' : 'pack_readme_check_manifest'), '', t('pack_readme_made', { url: base }), '');
  return lines.join('\r\n');
}

/** MANIFEST.sha256: `sha256sum -c MANIFEST.sha256` checks every file. */
export function packManifest(files) {
  return files.map((f) => `${f.sha256}  ${f.name}`).join('\n') + '\n';
}

/** A recipe's file name in the package: its own, or one made from its name. */
export function recipeFileName(id, used = new Set()) {
  const base = /\.ya?ml$/i.test(String(id)) ? String(id).split(/[\\/]/).pop() : `${packName(String(id).replace(/\.ya?ml$/i, ''))}.yaml`;
  let n = base;
  for (let k = 2; used.has(n.toLowerCase()) || n.toLowerCase() === RECIPE_FILE; k++) n = base.replace(/(\.ya?ml)$/i, `_${k}$1`);
  used.add(n.toLowerCase());
  return n;
}

/**
 * The project of a packed work: which recipe for which files, each file
 * by its name, size and SHA-256 (project.js reads it back; files no entry
 * takes, such as the figures and the README, are left aside).
 * @param {object} o  name, groups: [{ recipe: file name | null, label?, files: [{ name, size, sha256 }] }]
 */
export function packWork({ name = '', groups = [] } = {}) {
  return {
    vispectra: 'project',
    project: name || 'Vispectra',
    use: groups.filter((g) => g.files.length).map((g) => ({
      recipe: g.recipe || { recipe: { name: g.label || 'Without a recipe' } },
      files: g.files.map((f) => ({ name: f.name, ...(Number.isFinite(f.size) ? { size: f.size } : {}), sha256: f.sha256 })),
    })),
  };
}
