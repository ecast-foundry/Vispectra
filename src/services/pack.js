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
// (services/link.js). Pure: the bytes come from the caller.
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
 * @param {object} o  name, files: [{ name }], doi, base (the public page)
 */
export function packReadme({ name, files = [], doi = '', base }, t) {
  const d = packDoi(doi);
  const lines = [
    name, '='.repeat(Math.max(4, String(name).length)), '',
    t('pack_readme_what'), '',
    ...files.map((f) => `  - ${f.name}`),
    `  - ${RECIPE_FILE}  ${t('pack_readme_recipe')}`,
    `  - figure.svg  ${t('pack_readme_figure')}`, '',
    t('pack_readme_open', { url: base }), '',
  ];
  if (d) lines.push(t('pack_readme_link'), `  ${linkFor(base, { doi: d })}`, t('pack_readme_app'), `  ${appLinkFor({ doi: d })}`, '', `DOI: https://doi.org/${d}`, '');
  else lines.push(t('pack_readme_later'), '');
  lines.push(t('pack_readme_check'), '', t('pack_readme_made', { url: base }), '');
  return lines.join('\r\n');
}
