// ============================================================
// SERVICES — EXPECTED FILES: are the recipe's data here, and the same?
// ============================================================
// A recipe may list the data it was made for (`files:`, services/recipe.js
// expectedFiles): by name, or by a pattern ("t_*.csv") and how many. The
// files received are matched by name first, then by SHA-256 (a download
// renamed "muestra_01 (1).csv" is still the file); a file whose name
// matches but whose SHA-256 or size does not is "not the original".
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

const sameHash = (want, got) => !!want && !!got && got.toLowerCase().startsWith(want.toLowerCase());

/**
 * @param {Array} expected  from expectedFiles(): { name | match, count?, size?, sha256? }
 * @param {Array} received  [{ name, size, sha256? }]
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
  // 1. By name (exact, any case), then by pattern (a name is not taken
  // by a pattern listed before it).
  [...entries.filter((en) => en.expect.name), ...entries.filter((en) => !en.expect.name)].forEach((en) => {
    const e = en.expect;
    const re = e.match ? globToRegExp(e.match) : null;
    received.forEach((f, k) => {
      if (used.has(k)) return;
      if (en.files.length >= (e.match && !e.count ? Infinity : en.need)) return;
      const hit = e.name ? f.name.toLowerCase() === e.name.toLowerCase() : re.test(f.name);
      if (!hit) return;
      used.add(k);
      en.files.push({ name: f.name, check: checkOf(e, f) });
    });
  });
  // 2. By SHA-256, for a named file not found by its name.
  entries.forEach((en) => {
    const e = en.expect;
    if (!e.name || !e.sha256 || en.files.length) return;
    received.forEach((f, k) => {
      if (used.has(k) || en.files.length || !sameHash(e.sha256, f.sha256)) return;
      used.add(k);
      en.files.push({ name: f.name, check: 'renamed' });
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

/** Whether a name (or path) is one of the expected files: for archives. */
export function isExpectedName(expected, name) {
  return expected.some((e) => (e.name ? e.name.toLowerCase() === String(name).toLowerCase() : globToRegExp(e.match).test(name)));
}

/** The SHA-256 of bytes, as hex (crypto.subtle: offline, in the browser and Node). */
export async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
