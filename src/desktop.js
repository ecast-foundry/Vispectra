// ============================================================
// DESKTOP — what changes when Vispectra runs as the desktop app (Tauri)
// ============================================================
// The same files run in the browser and in the desktop app. Three things a
// browser does by itself need the app's help there:
//   - saving: a browser downloads; the app asks where, with the system's
//     "Save as" dialog, and writes the file (src-tauri/src/lib.rs, save_file);
//   - links to other sites (GitHub, Zenodo, the guide's sources) open in the
//     system's browser, not inside the app's window (open_external);
//   - dropped files: the window takes the drop (a webview would open the file
//     as a page) and tells the page; the page reads those files, and only
//     those, with read_dropped (onDesktopDrop);
//   - opened files: a file opened with the app (double click, "Open with")
//     reaches the page once it starts, read the same way (launchedFiles);
//     opened while the app is open, it goes to the same window
//     (onDesktopOpened);
//   - a phone without internet: the app can serve itself on the network
//     (lanStart, lanStop; only its own files);
//   - a picture edited in another program, brought back on each save
//     (editExternal, editStop).
// Everywhere else (a browser) isDesktop() is false and nothing here runs.
// ============================================================

/** The app's bridge, also from the guide's frame (same origin), or null in a browser. */
function bridge() {
  try {
    const own = globalThis.window?.__TAURI__?.core;
    if (own) return own;
    const parent = window.parent !== window ? window.parent.__TAURI__?.core : null;
    return parent || null;
  } catch { return null; }
}

export const isDesktop = () => !!bridge();

/** The bytes of what downloadBlob() is given (text, bytes or a Blob). */
async function bytesOf(data, type) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Save through the system dialog. Resolves to the path written, or null if
 * the person cancelled. The bytes travel as they are (not as JSON).
 */
export async function saveDesktop(data, fileName, type = 'application/octet-stream') {
  const core = bridge();
  const bytes = await bytesOf(data, type);
  return core.invoke('save_file', bytes, { headers: { 'x-file-name': encodeURIComponent(fileName) } });
}

/**
 * Downloads through the app (src-tauri fetch_url): https only, at most
 * `limit` bytes. Throws { code, params } with the page's codes
 * (services/remote.js): REMOTE_NOT_HTTPS, REMOTE_STATUS, REMOTE_TOO_BIG,
 * REMOTE_PAGE (a cloud answered with a page), REMOTE_REFUSED.
 */
export async function fetchViaApp(url, limit) {
  try {
    const bytes = await bridge().invoke('fetch_url', { url, limit: Math.floor(limit) });
    return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  } catch (e) {
    const [code, host = '', status = ''] = String(e?.message || e).split('|');
    const known = /^REMOTE_[A-Z_]+$/.test(code) ? code : 'REMOTE_REFUSED';
    throw Object.assign(new Error(known), { code: known, params: { host: host.split(':')[0], status } });
  }
}

/** Open an address in the system's browser (or mail program). */
export function openExternal(url) {
  return bridge()?.invoke('open_external', { url });
}

// The type a browser gives a dropped file, for those the app tells by type.
const TYPES = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  bmp: 'image/bmp', svg: 'image/svg+xml', csv: 'text/csv', txt: 'text/plain', json: 'application/json',
  yaml: 'application/x-yaml', yml: 'application/x-yaml', zip: 'application/zip', pdf: 'application/pdf',
};
const typeOf = (name) => TYPES[String(name).split('.').pop().toLowerCase()] || '';

/** The files the window lets the page read, as File objects (those it cannot read are left out). */
async function readGranted(files) {
  const core = bridge();
  const read = await Promise.all(files.map(async (f) => {
    try {
      const bytes = await core.invoke('read_dropped', { path: f.path });
      return new File([bytes], f.name, { type: typeOf(f.name) });
    } catch { return null; }
  }));
  return read.filter(Boolean);
}

/** In the desktop app, the vispectra:// link it was opened with (once), or ''. */
export async function launchedLink() {
  const core = bridge();
  if (!core) return '';
  try { return (await core.invoke('launch_link')) || ''; } catch { return ''; }
}

/** In the desktop app, the files it was opened with (once); none in a browser. */
export async function launchedFiles() {
  const core = bridge();
  if (!core) return [];
  try { return await readGranted(await core.invoke('launch_files') || []); }
  catch { return []; }
}

/**
 * In the desktop app, files dropped on the window:
 *   over(true|false)  while files are dragged over it (and when they leave);
 *   drop(files, at)   File objects, as a browser's drop gives, and where
 *                     ({ clientX, clientY }).
 * Returns false in a browser (its own drop events do it there).
 */
export function onDesktopDrop({ over = () => {}, drop }) {
  const events = globalThis.window?.__TAURI__?.event;
  if (!isDesktop() || !events) return false;
  events.listen('vispectra://drag', (e) => over(!!e.payload));
  events.listen('vispectra://drop', async (e) => {
    const { files = [], x = 0, y = 0 } = e.payload || {};
    drop(await readGranted(files), { clientX: x, clientY: y });
  });
  return true;
}

/** A link that leaves the app: another site, or mail. */
function external(a) {
  const href = a.getAttribute('href') || '';
  if (/^mailto:/i.test(href)) return a.href;
  if (!/^https?:/i.test(a.href)) return '';
  return new URL(a.href).origin === location.origin ? '' : a.href;
}

/** In the desktop app, links to other sites open in the system's browser. */
export function initDesktop(doc = document) {
  if (!isDesktop()) return false;
  doc.documentElement.classList.add('is-desktop');
  doc.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented) return;
    const url = external(a);
    if (!url) return;
    e.preventDefault();
    openExternal(url);
  });
  return true;
}

/**
 * In the desktop app, files or a link opened while it is open (a double
 * click, "Open with", a vispectra:// link): the app keeps one window and
 * hands them to it. take(files, link) gets File objects and the link ('' if none).
 */
export function onDesktopOpened(take) {
  const events = globalThis.window?.__TAURI__?.event;
  if (!isDesktop() || !events) return false;
  events.listen('vispectra://opened', async (e) => {
    const { files = [], link = null } = e.payload || {};
    take(await readGranted(files), link || '');
  });
  return true;
}

/**
 * Serving the app on this computer's network (for a phone on the same
 * Wi-Fi): { port, urls } (urls empty when no network is found). Only the
 * app's own files; nothing of the person's.
 */
export const lanStart = () => bridge().invoke('lan_start');
export const lanStop = () => bridge().invoke('lan_stop');

// The pictures being edited in another program: id → what to do on each save.
const editing = new Map();
let editedListening = false;

/** A picture's extension from its data: URL (svg, png, jpg, gif, webp), or ''. */
export function pictureExt(href) {
  const type = String(href).match(/^data:image\/([a-z+.-]+)[;,]/i)?.[1]?.toLowerCase() || '';
  return { 'svg+xml': 'svg', png: 'png', jpeg: 'jpg', jpg: 'jpg', gif: 'gif', webp: 'webp' }[type] || '';
}

/** The bytes of a data: URL (the window's content policy fetches no data: URLs). */
export function dataUrlBytes(href) {
  const comma = String(href).indexOf(',');
  const head = String(href).slice(0, comma), body = String(href).slice(comma + 1);
  if (/;base64$/i.test(head)) {
    const bin = atob(body);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new TextEncoder().encode(decodeURIComponent(body));
}

/**
 * Opens a picture (a data: URL) in the program the system uses for it and
 * watches the copy: each time it is saved there, saved(bytes, ext) runs.
 * Resolves to the copy's path.
 */
export async function editExternal(id, href, saved) {
  const core = bridge();
  const ext = pictureExt(href);
  if (!core || !ext) throw new Error('not a picture');
  const events = globalThis.window?.__TAURI__?.event;
  if (!editedListening && events) {
    editedListening = true;
    events.listen('vispectra://edited', async (e) => {
      const key = String(e.payload || '');
      const entry = editing.get(key);
      if (!entry) return;
      try {
        const bytes = await core.invoke('read_edited', { id: key });
        entry.saved(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), entry.ext);
      } catch { /* being written: the next save tells again */ }
    });
  }
  const bytes = dataUrlBytes(href);
  const safeId = String(id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'picture';
  editing.set(safeId, { saved, ext });
  return core.invoke('edit_external', bytes, { headers: { 'x-edit-id': safeId, 'x-file-name': encodeURIComponent(`picture.${ext}`) } });
}

/** Stops watching a picture's copy (and removes it). */
export function editStop(id) {
  const safeId = String(id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'picture';
  editing.delete(safeId);
  return bridge()?.invoke('edit_stop', { id: safeId });
}
