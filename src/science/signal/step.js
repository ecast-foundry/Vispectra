// ============================================================
// SCIENCE — SIGNAL — STEP CORRECTION
// ============================================================
// Removes the jump produced at a lamp or detector changeover.
// A straight line is fitted to `points` finite points on each side
// of `at`; both lines are evaluated at `at`, and one side is shifted
// by the difference so the two sides meet.
// ============================================================

import { polyfit } from '../core/poly.js';
import { ScienceError } from '../core/errors.js';

export function stepCorrection(s, { at, side = 'left', points = 5 }) {
  const left = [], right = [];
  for (let i = 0; i < s.x.length; i++) {
    if (!Number.isFinite(s.y[i])) continue;
    if (s.x[i] < at) left.push(i); else right.push(i);
  }
  const L = left.slice(-points), R = right.slice(0, points);
  if (L.length < 2 || R.length < 2) {
    throw new ScienceError('SCI_TOO_FEW_POINTS', { op: 'correct.step', n: Math.min(L.length, R.length), left: L.length, right: R.length, required: 2 });
  }
  const fitAt = (idx) => polyfit(idx.map((i) => s.x[i]), idx.map((i) => s.y[i]), 1).evaluate([at])[0];
  const delta = fitAt(R) - fitAt(L);
  const y = s.y.map((v, i) => {
    if (side === 'left') return s.x[i] < at ? v + delta : v;
    return s.x[i] >= at ? v - delta : v;
  });
  return { y, report: { step: delta, at, side } };
}
