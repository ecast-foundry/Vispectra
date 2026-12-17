// ============================================================
// SERVICES — EXPECTED FILES: are the recipe's data here, and the same?
// ============================================================
// A recipe may list the data it was made for (`files:`, services/recipe.js
// expectedFiles): by name, or by a pattern ("t_*.csv") and how many. The
// files received are matched by name first, then by SHA-256 (a download
// renamed "muestra_01 (1).csv" is still the file); a file whose name
// matches but whose SHA-256 or size does not is "not the original".
// Names may carry their folder (`drs/blanco.csv`): a file is matched by
// its path first (a dropped folder, an archive keep theirs), then by its
// name alone (the same file downloaded on its own), then by SHA-256.
// Paths are names only, never used on disk.
// Pure: hashes are computed by the caller (crypto.subtle, offline).
// ============================================================

/**
 * A pattern of names as a RegExp: * any run of characters, ? one; the
 * rest literal. No user regex is run (a hostile one could freeze the tab).
 */
export function globToRegExp(glob) {
  const g = String(glob).slice(0, 200);
  const body = g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp(`^${body}$`, 'i');
}

/** A relative path, cleaned: / separators, no empty, "." or ".." parts. */
export function cleanPath(p) {
  return String(p ?? '').split(/[\\/]+/).filter((s) => s && s !== '.' && s !== '..').join('/');
}

/** A file's path as received: an archive's or a dropped folder's (file.path), else its name. */
export function pathOf(f) {
  return cleanPath(f?.path || f?.webkitRelativePath || '') || String(f?.name ?? '');
}

const baseOf = (p) => { const s = cleanPath(p); return s.slice(s.lastIndexOf('/') + 1); };

/** A name with its folder matches a path that is it, or ends with it (the folder dropped inside another). */
function pathIs(want, path) {
  const w = cleanPath(want).toLowerCase(), p = cleanPath(path).toLowerCase();
  return p === w || p.endsWith(`/${w}`);
}

/**
 * Whether a pattern takes a file: a pattern with a folder (`drs/*.csv`)
 * is tested on the path and on its tails from each folder; one without,
 * on the name alone.
 */
export function globTakes(glob, name, path = name) {
  const g = String(glob);
  if (!g.includes('/')) return globToRegExp(g).test(String(name));
  const re = globToRegExp(cleanPath(g));
  const parts = cleanPath(path).split('/');
  return parts.some((_, i) => re.test(parts.slice(i).join('/')));
}

const sameHash = (want, got) => !!want && !!got && got.toLowerCase().startsWith(want.toLowerCase());

/**
 * @param {Array} expected  from expectedFiles(): { name | match, count?, size?, sha256? }
 * @param {Array} received  [{ name, path?, size, sha256? }]
 * @returns {{ entries: Array<{ expect, files: Array<{ name, check }>, need, have, done }>,
 *   extra: string[], complete: boolean, missing: number }}
 *   check per file: 'same' (its SHA-256 matches), 'renamed' (found by its
 *   SHA-256 under another name), 'differs' (SHA-256 or size does not
 *   match), 'unchecked' (the recipe gives no SHA-256 or size)
 */
export function matchExpected(expected, received) {
  const used = new Set();
  const entries = expected.map((e) => ({ expect: e, files: [], need: e.name ? 1 : (e.count || 1), have: 0, done: false }));
  const checkOf = (e, f) => {
    if (e.sha256) return f.sha256 ? (sameHash(e.sha256, f.sha256) ? 'same' : 'differs') : 'unchecked';
    if (Number.isInteger(e.size)) return f.size === e.size ? 'unchecked' : 'differs';
    return 'unchecked';
  };
  const take = (en, hit) => {
    const e = en.expect;
    received.forEach((f, k) => {
      if (used.has(k)) return;
      if (en.files.length >= (e.match && !e.count ? Infinity : en.need)) return;
      if (!hit(f)) return;
      used.add(k);
      en.files.push({ name: f.name, path: f.path || f.name, index: k, check: checkOf(e, f) });
    });
  };
  const named = entries.filter((en) => en.expect.name);
  // 1. By path, for names that carry a folder; then by name alone (any
  // case); then by pattern (a file is not taken by a pattern listed
  // before it).
  named.filter((en) => en.expect.name.includes('/')).forEach((en) => take(en, (f) => pathIs(en.expect.name, f.path || f.name)));
  named.forEach((en) => { if (!en.files.length) take(en, (f) => f.name.toLowerCase() === baseOf(en.expect.name).toLowerCase()); });
  entries.filter((en) => !en.expect.name).forEach((en) => take(en, (f) => globTakes(en.expect.match, f.name, f.path || f.name)));
  // 2. By SHA-256, for a named file not found by its name.
  entries.forEach((en) => {
    const e = en.expect;
    if (!e.name || !e.sha256 || en.files.length) return;
    received.forEach((f, k) => {
      if (used.has(k) || en.files.length || !sameHash(e.sha256, f.sha256)) return;
      used.add(k);
      en.files.push({ name: f.name, path: f.path || f.name, index: k, check: 'renamed' });
    });
  });
  for (const en of entries) {
    en.have = en.files.length;
    en.done = en.have >= en.need;
  }
  const missing = entries.reduce((a, en) => a + Math.max(0, en.need - en.have), 0);
  return {
    entries,
    extra: received.filter((_, k) => !used.has(k)).map((f) => f.name),
    complete: missing === 0,
    missing,
  };
}

/** Whether a file (its name, and its path when it has one) is one of the expected files: for archives. */
export function isExpectedName(expected, name, path = name) {
  const n = String(name).toLowerCase();
  return expected.some((e) => (e.name
    ? (e.name.includes('/') && pathIs(e.name, path)) || baseOf(e.name).toLowerCase() === n
    : globTakes(e.match, name, path)));
}

/** The SHA-256 of bytes, as hex (crypto.subtle: offline, in the browser and Node). */
export async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
