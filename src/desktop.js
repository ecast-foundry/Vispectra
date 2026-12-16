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
//     reaches the page once it starts, read the same way (launchedFiles).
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
