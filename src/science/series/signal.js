// ============================================================
// SCIENCE — SERIES — ONE NUMBER PER SPECTRUM
// ============================================================
// Kinetics and calibration both reduce each spectrum to one signal:
//   at_x  value at one x (`at`, linear interpolation)
//   max   height of the band maximum inside `range`
//   area  area inside `range` (trapezoid)
// A maximum on the edge of the range is flagged: it is not a band
// maximum, the range is too wide or misplaced.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { rangeIndices } from '../core/grid.js';
import { bandAt } from './track.js';

/** read(y) → { s, edge } for the grid x and the signal parameters. */
export function signalReader(x, { signal = 'at_x', at = null, range = null }, op) {
  if (signal === 'at_x') {
    if (!Number.isFinite(at)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'at' });
    if (at < x[0] || at > x[x.length - 1]) throw new ScienceError('SCI_OUT_OF_RANGE', { op, param: 'at', value: at, range: [x[0], x[x.length - 1]] });
    let j = 0;
    while (j < x.length - 2 && x[j + 1] < at) j++;
    const w = (at - x[j]) / (x[j + 1] - x[j]);
    return (y) => ({ s: y[j] + w * (y[j + 1] - y[j]), edge: false });
  }
  const [i0, i1] = range ? rangeIndices(x, range[0], range[1]) : [0, x.length - 1];
  if (i0 < 0 || i1 - i0 < 4) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: Math.max(0, i1 - i0 + 1), required: 5 });
  return (y) => {
    const b = bandAt(x, y, i0, i1);
    return b ? { s: signal === 'area' ? b.area : b.height, edge: b.atEdge } : { s: NaN, edge: false };
  };
}

/** "a, b, c" or "a, b … (17)" for messages. */
export const shortList = (items) => (items.length > 3 ? `${items.slice(0, 2).join(', ')} … (${items.length})` : items.join(', '));

/** The warning for maxima on the edge of the range, or null. */
export const edgeDiagnostic = (labels) => (labels.length
  ? { severity: 'warn', code: 'SCI_MAXIMUM_AT_EDGE', params: { spectrum: shortList(labels) } }
  : null);
