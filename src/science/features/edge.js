// ============================================================
// SCIENCE — FEATURES — ABSORPTION ONSET (tangent method)
// ============================================================
// 1. Local straight lines of `window` points slide over the range;
//    the steepest one is the tangent at the inflection of the edge
//    (a local fit is far less noisy than a point derivative).
// 2. Baseline: a straight-line fit over `baseline_range`, or, if not
//    given, a horizontal line at the minimum of the low side of the
//    edge (reported as the method used).
// 3. Onset = intersection of the two lines, with its standard error
//    from the fit covariances (delta method).
// Works on any spacing. The onset is reported in the native axis and,
// when it converts, in eV and nm (ADR-0109).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { rangeIndices, requireComplete } from '../core/grid.js';
import { linfit, intersect } from '../core/linfit.js';
import { axisValue } from '../core/constants.js';
import { estimate, makeResult } from '../model/result.js';

function indices(x, range, op) {
  if (!range) return [0, x.length - 1];
  const r = rangeIndices(x, range[0], range[1]);
  if (!r) throw new ScienceError('SCI_EMPTY_RANGE', { op, from: range[0], to: range[1] });
  return r;
}

export function absorptionOnset(s, p = {}) {
  const op = 'optical.absorption_onset';
  const [i0, i1] = indices(s.x, p.range, op);
  const win = p.window ?? 7;
  if (i1 - i0 + 1 < win + 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: i1 - i0 + 1, required: win + 2 });
  requireComplete(s.y.subarray(i0, i1 + 1), op);

  let tangent = null;
  for (let i = i0; i + win - 1 <= i1; i++) {
    const f = linfit(s.x, s.y, i, i + win - 1);
    if (f && (!tangent || Math.abs(f.a) > Math.abs(tangent.a))) tangent = f;
  }
  if (!tangent || tangent.a === 0) throw new ScienceError('SCI_RANK_DEFICIENT', { op });

  // The low side is where the tangent goes down.
  const lowRight = tangent.a < 0;
  let baseline, baselineMethod;
  if (p.baseline_range) {
    const [b0, b1] = indices(s.x, p.baseline_range, op);
    baseline = linfit(s.x, s.y, b0, b1);
    if (!baseline) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: b1 - b0 + 1, required: 3 });
    baselineMethod = 'line fitted over baseline_range';
  } else {
    const [a, b] = lowRight ? [tangent.i1, i1] : [i0, tangent.i0];
    let min = Infinity;
    for (let i = a; i <= b; i++) if (s.y[i] < min) min = s.y[i];
    baseline = { a: 0, b: min, varA: 0, varB: 0, covAB: 0 };
    baselineMethod = 'horizontal at the minimum of the low side';
  }

  const onset = intersect(tangent, baseline);
  const xc = (s.x[tangent.i0] + s.x[tangent.i1]) / 2;
  const eV = axisValue(onset.value, s.xUnit, 'eV');
  const nm = axisValue(onset.value, s.xUnit, 'nm');
  const values = {
    onset: estimate(onset.value, { stderr: onset.stderr, unit: s.xUnit, method: 'tangent ∩ baseline' }),
    tangent_slope: estimate(tangent.a, { stderr: Math.sqrt(tangent.varA), unit: `${s.yQuantity}/${s.xUnit}` }),
    tangent_at: xc,
    baseline_method: baselineMethod,
  };
  // E = k/λ and E = k′·ν̃ both give |dE/du| = E/u.
  if (Number.isFinite(eV) && s.xUnit !== 'eV') {
    values.onset_eV = estimate(eV, { stderr: onset.stderr === null ? null : Math.abs(eV / onset.value) * onset.stderr, unit: 'eV' });
  }
  if (Number.isFinite(nm) && s.xUnit !== 'nm') values.onset_nm = estimate(nm, { unit: 'nm' });

  const line = (f, xa, xb) => ({ x: [xa, xb], y: [f.a * xa + f.b, f.a * xb + f.b] });
  const result = makeResult('scalar', values, {
    overlays: [
      { name: 'tangent', ...line(tangent, Math.min(xc, onset.value), Math.max(xc, onset.value)) },
      { name: 'edge_baseline', ...line(baseline, s.x[i0], s.x[i1]) },
    ],
  });
  result.markers = [{ x: onset.value, y: baseline.a * onset.value + baseline.b, kind: 'onset' }];
  result.xUnit = s.xUnit;
  return result;
}
