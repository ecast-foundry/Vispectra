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
  if (count === rows && vals.every((v) => Number.isInteger(v))) {
    const step = vals[1] - vals[0];
    if ((step === 1 || step === -1) && vals.every((v, i) => i === 0 || v - vals[i - 1] === step)) return { kind: 'index', count };
  }
  return { kind: 'data', count };
}

/** True for columns with nothing worth plotting (empty, sparse, constant, flag). */
export const isUninformative = (profile) => ['empty', 'sparse', 'constant', 'flag'].includes(profile?.kind);
