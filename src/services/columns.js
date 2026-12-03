// ============================================================
// SERVICES — COLUMNS
// ============================================================
// Pure functions for column manipulation. No DOM, no side effects.
// ============================================================

/**
 * Removes duplicate columns (same length, values within epsilon).
 *
 * Rules:
 *   - Empty columns (all null) are never collapsed. Each keeps its
 *     own index so the user sees the real column count.
 *   - Non-empty columns are compared pairwise. A column identical to
 *     another (within epsilon) is collapsed.
 *
 * Returns { unique, originalIndices } where originalIndices[i] is
 * the original index of unique[i].
 */
export function deduplicateColumns(columns, epsilon = 1e-6) {
  const unique = [];
  const originalIndices = [];

  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
    const isColEmpty = col.every(v => v === null || v === undefined);

    if (isColEmpty) {
      unique.push(col);
      originalIndices.push(i);
      continue;
    }

    let isDuplicate = false;

    for (let j = 0; j < unique.length; j++) {
      const other = unique[j];

      if (other.length !== col.length) continue;

      // Don't compare against empty columns (they were preserved as-is)
      const otherEmpty = other.every(v => v === null || v === undefined);
      if (otherEmpty) continue;

      let match = true;
      for (let k = 0; k < col.length; k++) {
        const av = col[k];
        const bv = other[k];

        if (av === null && bv === null) continue;
        if (av === null || bv === null) { match = false; break; }
        if (Math.abs(Number(av) - Number(bv)) > epsilon) { match = false; break; }
      }

      if (match) { isDuplicate = true; break; }
    }

    if (!isDuplicate) {
      unique.push(col);
      originalIndices.push(i);
    }
  }

  return { unique, originalIndices };
}

// ── Column profile ──
// What a column holds, so the UI offers only columns that can be a
// spectrum or an axis:
//
//   empty      no values
//   sparse     fewer than 3 values, or under 2 % of the rows (e.g. a
//              lone -1 in the last row of an otherwise blank column)
//   constant   one value everywhere
//   flag       one value everywhere but at most 1 % of the rows (e.g.
//              a "Visible" column: 0 in every row, -1 in the last one)
//   index      consecutive integers (row numbers: 1, 2, 3…)
//   data       anything else
//
// empty, sparse, constant and flag carry no information to plot
// (uninformative); index is a valid x but a poor y.

const PROFILE_EPS = 1e-12;

/** @returns {{ kind: 'empty'|'sparse'|'constant'|'flag'|'index'|'data', count: number }} */
export function columnProfile(col) {
  const rows = Array.isArray(col) ? col.length : 0;
  const vals = [];
  for (let i = 0; i < rows; i++) {
    const v = col[i];
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) vals.push(n);
  }
  const count = vals.length;
  if (!count) return { kind: 'empty', count };
  if (count < 3 || count < 0.02 * rows) return { kind: 'sparse', count };
  // Dominant value (values compared within a relative tolerance).
  const freq = new Map();
  for (const v of vals) {
    const key = Math.abs(v) < PROFILE_EPS ? 0 : Number(v.toPrecision(12));
    freq.set(key, (freq.get(key) || 0) + 1);
  }
  if (freq.size === 1) return { kind: 'constant', count };
  const top = Math.max(...freq.values());
  if (count - top <= Math.max(1, Math.floor(0.01 * count))) return { kind: 'flag', count };
  // Row numbers: the value follows the row (n, n+1, n+2… or down),
  // even when some rows are empty (a hole in the file keeps its number).
  if (count >= 0.9 * rows && vals.every((v) => Number.isInteger(v))) {
    let offset = null;
    let sign = 0;
    let ok = true;
    for (let i = 0; i < rows && ok; i++) {
      const v = col[i];
      if (v === null || v === undefined || v === '') continue;
      const n = Number(v);
      if (!sign) {
        const j = col.findIndex((w, k) => k > i && w !== null && w !== undefined && w !== '');
        if (j === -1) break;
        sign = Math.sign((Number(col[j]) - n) / (j - i));
        if (Math.abs(Number(col[j]) - n) !== j - i) { ok = false; break; }
        offset = n - sign * i;
      }
      if (n !== offset + sign * i) ok = false;
    }
    if (ok && sign) return { kind: 'index', count };
  }
  return { kind: 'data', count };
}

/** True for columns with nothing worth plotting (empty, sparse, constant, flag). */
export const isUninformative = (profile) => ['empty', 'sparse', 'constant', 'flag'].includes(profile?.kind);

// ── Which column is X ──

/** Column names that usually hold the x axis, in any language. */
export const X_NAME = /wave|λ|lambda|longitud|nm\b|cm-?1|cm⁻¹|número de onda|wavenumber|energ|\bev\b|2θ|2theta|two.?theta|angle|ángulo|shift|desplaz|freq|frec|time|tiempo|\bx\b/i;

/** True when the finite values only go up, or only go down. */
export function isMonotonic(col) {
  const v = [];
  for (const raw of col || []) {
    if (raw === null || raw === undefined || raw === '') continue;
    const n = Number(raw);
    if (Number.isFinite(n)) v.push(n);
  }
  if (v.length < 3) return false;
  let inc = true, dec = true;
  for (let i = 1; i < v.length; i++) {
    if (v[i] <= v[i - 1]) inc = false;
    if (v[i] >= v[i - 1]) dec = false;
    if (!inc && !dec) return false;
  }
  return true;
}

/**
 * The column that is most likely X: a monotonic column with an x-like
 * name (Wavelength, Raman shift, 2θ, Freq…), else a monotonic column
 * that is not a row number, else any monotonic one, else the first
 * informative one. A wavelength in whole nm looks like a row number,
 * which is why the name comes first.
 * @param {any[][]} columns
 * @param {Record<number,string>} [names]
 * @param {Set<number>} [exclude]  columns not to consider (discarded)
 */
export function guessXColumn(columns, names = {}, exclude = new Set()) {
  const profiles = columns.map((c) => columnProfile(c));
  const informative = columns.map((_, i) => i).filter((i) => !exclude.has(i) && !isUninformative(profiles[i]));
  const mono = informative.filter((i) => isMonotonic(columns[i]));
  return mono.find((i) => X_NAME.test(names?.[i] || ''))
    ?? mono.find((i) => profiles[i].kind !== 'index')
    ?? mono[0] ?? informative[0] ?? 0;
}
