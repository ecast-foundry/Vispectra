// ============================================================
// SERVICES — A LINK THAT OPENS AN ANALYSIS
// ============================================================
// https://…/Vispectra/#doi=10.5281/zenodo.N opens the deposit: its
// recipes and its data, downloaded after one question, and the figure
// made. #url=https://… does the same with one file (a .zip, a recipe, a
// data file). The link is short whatever the size of the data, so it
// fits a QR on a poster. Only Zenodo DOIs for now (their API lists the
// files and lets a page download them); a #url must be https and from a
// site the web page may reach (services/remote.js WEB_HOSTS).
// The hash is never sent to a server: only the app reads it.
// Pure.
// ============================================================
import { zenodoId, isDirect } from './remote.js';
import { archiveKind } from './archive.js';

/** A DOI as written in a link or a citation: bare, doi:…, or https://doi.org/… */
export function cleanDoi(text) {
  return String(text || '').trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '');
}

/**
 * What a page's hash asks to open.
 * @returns {{ doi: string } | { url: string } | { error: 'LINK_DOI_NOT_ZENODO'|'LINK_URL_NOT_DIRECT', value: string } | null}
 */
export function parseLink(hash) {
  const h = String(hash || '').replace(/^#/, '');
  if (!h) return null;
  // #r=1;…: a recipe in the link itself (services/compact.js), read raw.
  const r = /^r=([^&]*)/.exec(h);
  if (r) return { recipe: r[1] };
  let params;
  try { params = new URLSearchParams(h); } catch { return null; }
  // #zenodo=N: the record number alone.
  const zen = params.get('zenodo');
  if (zen && /^\d+$/.test(zen.trim())) return { doi: `10.5281/zenodo.${zen.trim()}` };
  const doi = params.get('doi');
  if (doi) {
    const d = cleanDoi(doi);
    return zenodoId(d) ? { doi: d } : { error: 'LINK_DOI_NOT_ZENODO', value: d };
  }
  const url = params.get('url');
  if (url) return isDirect(url.trim()) ? { url: url.trim() } : { error: 'LINK_URL_NOT_DIRECT', value: url.trim() };
  return null;
}

/**
 * What a desktop link asks to open: vispectra://doi/10.5281/zenodo.N,
 * vispectra://zenodo/N, vispectra://url/<https, encoded>, or
 * vispectra://open#doi=… (the page's own form). null if it is none.
 */
export function parseAppLink(text) {
  const s = String(text || '').trim();
  const m = /^vispectra:(?:\/\/)?(.*)$/i.exec(s);
  if (!m) return null;
  const rest = m[1];
  const hash = rest.indexOf('#');
  if (hash >= 0) return parseLink(rest.slice(hash));
  const [kind, ...tail] = rest.split('/');
  const value = decodeURIComponent(tail.join('/'));
  if (/^doi$/i.test(kind)) return parseLink(`#doi=${encodeURIComponent(value)}`);
  if (/^zenodo$/i.test(kind)) return parseLink(`#zenodo=${encodeURIComponent(value)}`);
  if (/^url$/i.test(kind)) return parseLink(`#url=${encodeURIComponent(value)}`);
  return null;
}

/** The desktop app's link for a deposit or a file. */
export function appLinkFor({ doi, url, recipe } = {}) {
  if (doi) return `vispectra://doi/${cleanDoi(doi)}`;
  if (recipe) return `vispectra://open#r=${recipe}`;
  if (url) return `vispectra://url/${encodeURIComponent(url)}`;
  return '';
}

/** The link that opens a deposit or a file, on the public page. */
export function linkFor(base, { doi, url, recipe } = {}) {
  const b = String(base).replace(/#.*$/, '');
  if (doi) return `${b}#doi=${cleanDoi(doi)}`;
  if (recipe) return `${b}#r=${recipe}`;
  if (url) return `${b}#url=${encodeURIComponent(url)}`;
  return b;
}

const isYaml = (n) => /\.ya?ml$/i.test(n);

/**
 * What to download first from a deposit's files ([{ name, size, url }]).
 * @returns {{ recipes: Array, data: Array, archives: Array }}
 *   recipes: its YAMLs; data: the other files (not archives); archives:
 *   archives that can be opened (they may hold the recipe or the data)
 */
export function sortDeposit(listing) {
  const recipes = [], data = [], archives = [];
  for (const f of listing || []) {
    if (isYaml(f.name)) recipes.push(f);
    else if (archiveKind(f.name)) { if (archiveKind(f.name) !== 'unread') archives.push(f); }
    else data.push(f);
  }
  return { recipes, data, archives };
}
