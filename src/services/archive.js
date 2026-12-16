// ============================================================
// SERVICES — ARCHIVES: the data files inside a .zip, .tar, .tar.gz, .gz
// ============================================================
// A deposit (Zenodo, a colleague's folder) often comes packed. Its files
// are taken out in the browser, offline: .zip (the inflate already used
// for .xlsx), .tar, .tar.gz / .tgz and .gz (the browser's
// DecompressionStream). .rar and .7z are not read (proprietary, or too
// heavy to carry): the app says to unpack them, or to pack them as .zip.
//
// Limits, against archives built to explode (a "zip bomb"): at most
// MAX_FILES files and MAX_BYTES unpacked in all, checked from the sizes
// the archive declares before anything is unpacked, and again while it
// is. Names are names, never paths on disk: only the last part is kept
// (folders are shown, not created). Folders such as __MACOSX and hidden
// files (.DS_Store) are left out.
// ============================================================
import { zipEntries, isZip } from '../formats/xlsx.js';

export const MAX_FILES = 2000;
export const MAX_BYTES = 512 * 1024 * 1024;

const ARCHIVE = /\.(zip|tar|tgz|tar\.gz|gz)$/i;
const UNREAD = /\.(rar|7z|tar\.xz|txz|tar\.bz2|tbz2?|xz|bz2|zst)$/i;

/** 'zip' | 'tar' | 'tgz' | 'gz' | 'unread' (an archive not read) | null. */
export function archiveKind(name) {
  const n = String(name || '').toLowerCase();
  if (UNREAD.test(n)) return 'unread';
  if (!ARCHIVE.test(n)) return null;
  if (n.endsWith('.zip')) return 'zip';
  if (n.endsWith('.tar')) return 'tar';
  if (n.endsWith('.tgz') || n.endsWith('.tar.gz')) return 'tgz';
  return 'gz';
}

/** An entry worth taking: a file, not hidden, not a resource fork. */
export function keepEntry(path) {
  const parts = String(path).split('/').filter(Boolean);
  if (!parts.length || String(path).endsWith('/')) return false;
  if (parts.some((p) => p === '__MACOSX' || p.startsWith('.'))) return false;
  return true;
}

const baseName = (path) => String(path).split(/[\\/]/).filter(Boolean).pop() || '';

class ArchiveError extends Error {
  constructor(code, params = {}) { super(code); this.code = code; this.params = params; }
}

/** Gunzip, stopping past `limit` bytes. */
async function gunzip(bytes, limit) {
  if (typeof DecompressionStream === 'undefined') throw new ArchiveError('ARCHIVE_NO_INFLATE');
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) { reader.cancel(); throw new ArchiveError('ARCHIVE_TOO_BIG', { mb: Math.round(limit / 1048576) }); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

/**
 * The entries of a tar (ustar, GNU long names): [{ path, data }].
 * Pure; throws ArchiveError on a broken one.
 */
export function untar(b) {
  const out = [];
  const dec = new TextDecoder();
  const str = (i, n) => dec.decode(b.subarray(i, i + n)).replace(/\0.*$/s, '');
  let p = 0;
  let longName = null;
  while (p + 512 <= b.length) {
    // Two empty blocks end the archive.
    if (b.subarray(p, p + 512).every((x) => x === 0)) break;
    const size = parseInt(str(p + 124, 12).trim() || '0', 8);
    if (!Number.isFinite(size) || size < 0) throw new ArchiveError('ARCHIVE_BROKEN');
    const type = String.fromCharCode(b[p + 156] || 48);
    const prefix = str(p + 345, 155);
    let path = longName ?? (prefix ? `${prefix}/${str(p, 100)}` : str(p, 100));
    longName = null;
    const start = p + 512;
    if (start + size > b.length) throw new ArchiveError('ARCHIVE_BROKEN');
    if (type === 'L') longName = dec.decode(b.subarray(start, start + size)).replace(/\0.*$/s, '');
    else if (type === '0' || type === '\0' || type === '7') out.push({ path, data: b.subarray(start, start + size) });
    p = start + Math.ceil(size / 512) * 512;
  }
  return out;
}

/**
 * The files inside an archive.
 * @param {File} file
 * @param {object} [o]  want(path) → whether to take an entry (the files a
 *   recipe expects); limits { files, bytes }
 * @returns {Promise<{ files: File[], left: string[] }>}  files: taken (named
 *   by their last part; `file.path` keeps the folder); left: entries not
 *   taken because `want` refused them
 * @throws {ArchiveError} code: ARCHIVE_UNREAD, ARCHIVE_BROKEN,
 *   ARCHIVE_TOO_BIG, ARCHIVE_TOO_MANY, ARCHIVE_NO_INFLATE
 */
export async function unpack(file, { want = () => true, limits = {} } = {}) {
  const maxFiles = limits.files ?? MAX_FILES, maxBytes = limits.bytes ?? MAX_BYTES;
  const kind = archiveKind(file.name);
  if (kind === 'unread') throw new ArchiveError('ARCHIVE_UNREAD', { name: file.name });
  const bytes = new Uint8Array(await file.arrayBuffer());
  let raw = [];   // { path, size, read }
  if (kind === 'zip') {
    if (!isZip(bytes)) throw new ArchiveError('ARCHIVE_BROKEN');
    let list;
    try { list = zipEntries(bytes); } catch { throw new ArchiveError('ARCHIVE_BROKEN'); }
    raw = list.map((e) => ({ path: e.name, size: e.size, read: e.read }));
  } else if (kind === 'tar' || kind === 'tgz') {
    const tar = kind === 'tgz' ? await gunzip(bytes, maxBytes) : bytes;
    raw = untar(tar).map((e) => ({ path: e.path, size: e.data.length, read: async () => e.data }));
  } else if (kind === 'gz') {
    const data = await gunzip(bytes, maxBytes);
    raw = [{ path: file.name.replace(/\.gz$/i, ''), size: data.length, read: async () => data }];
  } else {
    return { files: [file], left: [] };
  }
  const usable = raw.filter((e) => keepEntry(e.path));
  const taken = usable.filter((e) => want(e.path, baseName(e.path)));
  const left = usable.filter((e) => !taken.includes(e)).map((e) => e.path);
  if (taken.length > maxFiles) throw new ArchiveError('ARCHIVE_TOO_MANY', { n: taken.length, max: maxFiles });
  // The sizes the archive declares, before anything is unpacked.
  if (taken.reduce((a, e) => a + e.size, 0) > maxBytes) throw new ArchiveError('ARCHIVE_TOO_BIG', { mb: Math.round(maxBytes / 1048576) });
  const files = [];
  let total = 0;
  for (const e of taken) {
    let data;
    try { data = await e.read(); } catch (err) { throw err instanceof ArchiveError ? err : new ArchiveError('ARCHIVE_BROKEN'); }
    // And the sizes found while unpacking (a declared size can lie).
    total += data.length;
    if (total > maxBytes) throw new ArchiveError('ARCHIVE_TOO_BIG', { mb: Math.round(maxBytes / 1048576) });
    const f = new File([data], baseName(e.path), { type: /\.ya?ml$/i.test(e.path) ? 'application/yaml' : '' });
    try { Object.defineProperty(f, 'path', { value: e.path }); } catch { /* frozen */ }
    files.push(f);
  }
  return { files, left };
}
