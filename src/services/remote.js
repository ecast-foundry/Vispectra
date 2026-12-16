// ============================================================
// SERVICES — DOWNLOADING A RECIPE'S DATA
// ============================================================
// The data a recipe lists (`files:` with `url`, or `source: {doi}` of a
// Zenodo deposit) are downloaded in the browser from the repositories in
// WEB_HOSTS: they let another page download their files, and the web
// page's own policy (tools/csp.mjs, built from this list) lets it reach
// them and nothing else. Elsewhere (Google Drive, OneDrive, Dropbox, any
// other site) the file stays a link the user follows, and the waiting
// panel takes the file dropped; the desktop app downloads those itself.
//
// Only https; a limit on the bytes, counted as they arrive; nothing is
// sent but the request for the file (no data of the user). The app asks
// once before downloading (ui/waitPanel.js): a recipe from someone else
// could point anywhere. What arrives is checked against the recipe's
// SHA-256 like any file dropped, and read by the same readers.
// This is the engine the links and QR codes (#doi=…) drive.
// In the desktop app the downloads go through the app (src-tauri,
// fetch_url: the window itself connects to no site), which also takes
// Google Drive, OneDrive and Dropbox links (cloudDirect: their download
// address).
// ============================================================
import { globToRegExp } from './expected.js';
import { archiveKind } from './archive.js';

/** The sites the web page downloads from (and its policy allows). */
export const WEB_HOSTS = ['zenodo.org', 'raw.githubusercontent.com', 'huggingface.co', 'cdn-lfs.huggingface.co', 'cdn-lfs-us-1.hf.co'];

/** Sites that do not let another page download their files. */
const NO_DIRECT = [
  /(^|\.)drive\.google\.com$/, /(^|\.)docs\.google\.com$/, /(^|\.)drive\.usercontent\.google\.com$/,
  /(^|\.)onedrive\.live\.com$/, /^1drv\.ms$/, /(^|\.)sharepoint\.com$/,
  /(^|\.)dropbox\.com$/, /(^|\.)icloud\.com$/, /(^|\.)box\.com$/, /(^|\.)mega\.nz$/, /(^|\.)wetransfer\.com$/,
];

/** The host of an https URL, or null. */
export function hostOf(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.hostname.toLowerCase() : null;
  } catch { return null; }
}

/** Whether the web page can download a URL (https, from WEB_HOSTS). */
export function isDirect(url) {
  const h = hostOf(url);
  return !!h && WEB_HOSTS.includes(h) && !NO_DIRECT.some((r) => r.test(h));
}

/** Whether a URL can be downloaded here: directly, or (desktop) any https through the app. */
export function canFetch(url, { desktop = false } = {}) {
  return desktop ? !!hostOf(url) : isDirect(url);
}

const b64url = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');

/**
 * The download address of a cloud's share link (Drive, Sheets, OneDrive,
 * SharePoint, Dropbox); any other address as it is. For the desktop app:
 * a page cannot download these, the app can.
 */
export function cloudDirect(url) {
  let u;
  try { u = new URL(url); } catch { return url; }
  const h = u.hostname.toLowerCase();
  if (h === 'drive.google.com') {
    const id = /\/file\/d\/([\w-]+)/.exec(u.pathname)?.[1] || u.searchParams.get('id');
    if (id) return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
  }
  if (h === 'docs.google.com') {
    const m = /\/spreadsheets\/d\/([\w-]+)/.exec(u.pathname);
    if (m) {
      const gid = u.searchParams.get('gid') || /gid=(\d+)/.exec(u.hash)?.[1];
      return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
    }
  }
  if (h === '1drv.ms' || h === 'onedrive.live.com') {
    return `https://api.onedrive.com/v1.0/shares/u!${b64url(url)}/root/content`;
  }
  if (h.endsWith('.sharepoint.com')) { u.searchParams.set('download', '1'); return u.href; }
  if (h === 'www.dropbox.com' || h === 'dropbox.com') { u.searchParams.set('dl', '1'); return u.href; }
  return url;
}

/** The record number of a Zenodo DOI (10.5281/zenodo.N), or null. */
export function zenodoId(doi) {
  const m = /^10\.5281\/zenodo\.(\d+)$/i.exec(String(doi || '').trim());
  return m ? m[1] : null;
}

/** The API address of a Zenodo record (a concept's leads to its latest version). */
export const zenodoApi = (id) => `https://zenodo.org/api/records/${encodeURIComponent(id)}`;

/** The files of a Zenodo record (its API answer): [{ name, path, size, url }]. */
export function zenodoFilesOf(record) {
  return (Array.isArray(record?.files) ? record.files : [])
    .map((f) => ({
      path: String(f.key || ''),
      name: String(f.key || '').split('/').pop(),
      size: Number.isFinite(f.size) ? f.size : null,
      url: f.links?.self || f.links?.content || '',
    }))
    .filter((f) => f.name && hostOf(f.url));
}

/**
 * What can be downloaded of what is missing.
 * @param {object} match    matchExpected() result
 * @param {object} o        listing: the deposit's files ([{ name, size, url }])
 * @returns {{ direct: Array<{ name, url, size }>, manual: Array<{ name, url }>, archives: Array<{ name, url, size }> }}
 *   direct: files found by name or pattern; manual: links a site will not
 *   let download; archives: the deposit's archives, when files are still
 *   missing that it may hold
 */
export function planDownloads(match, { listing = [], desktop = false } = {}) {
  const direct = [], manual = [];
  const taken = new Set();
  let unplaced = 0;
  for (const en of match.entries) {
    let want = en.need - en.have;
    if (want <= 0) continue;
    const e = en.expect;
    if (e.name) {
      const inList = listing.find((f) => f.name.toLowerCase() === e.name.toLowerCase());
      if (e.url && canFetch(e.url, { desktop })) direct.push({ name: e.name, url: e.url, size: e.size ?? null });
      else if (inList) direct.push({ name: inList.name, url: inList.url, size: inList.size });
      else if (e.url) manual.push({ name: e.name, url: e.url });
      else unplaced++;
      continue;
    }
    const re = globToRegExp(e.match);
    const have = new Set(en.files.map((f) => f.name));
    for (const f of listing) {
      if (want <= 0 && e.count) break;
      if (!re.test(f.name) || have.has(f.name) || taken.has(f.name)) continue;
      taken.add(f.name);
      direct.push({ name: f.name, url: f.url, size: f.size });
      want--;
    }
    if (want > 0 && e.count) unplaced += want;
  }
  const archives = unplaced ? listing.filter((f) => archiveKind(f.name) && archiveKind(f.name) !== 'unread') : [];
  return { direct, manual, archives };
}

/**
 * One file, downloaded with its bytes counted (stops past `limit`).
 * @throws {Error} code: REMOTE_NOT_HTTPS, REMOTE_REFUSED (the site does not
 *   allow it: CORS, network), REMOTE_STATUS (an HTTP error), REMOTE_TOO_BIG
 */
export async function fetchFile(url, name, { limit = Infinity, fetchImpl = globalThis.fetch, onBytes = null, viaApp = null } = {}) {
  const err = (code, params = {}) => Object.assign(new Error(code), { code, params });
  if (!hostOf(url)) throw err('REMOTE_NOT_HTTPS', { url });
  // The desktop app downloads it (src/desktop.js fetchViaApp).
  if (viaApp) return new File([await viaApp(cloudDirect(url), Number.isFinite(limit) ? limit : 2 ** 31)], name);
  let r;
  try { r = await fetchImpl(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw err('REMOTE_REFUSED', { host: hostOf(url) }); }
  if (!r.ok) throw err('REMOTE_STATUS', { host: hostOf(url), status: r.status });
  const declared = Number(r.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > limit) throw err('REMOTE_TOO_BIG', { name });
  const chunks = [];
  let total = 0;
  if (r.body?.getReader) {
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) { reader.cancel(); throw err('REMOTE_TOO_BIG', { name }); }
      chunks.push(value);
      onBytes?.(total);
    }
  } else {
    const b = new Uint8Array(await r.arrayBuffer());
    total = b.length;
    if (total > limit) throw err('REMOTE_TOO_BIG', { name });
    chunks.push(b);
  }
  return new File(chunks, name);
}
