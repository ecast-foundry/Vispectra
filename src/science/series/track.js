// ============================================================
// SCIENCE — SERIES — FOLLOWING A BAND (series.track_maximum)
// ============================================================
// In every spectrum, inside `range`: the maximum (vertex of a
// least-squares parabola over its cap, ± SE), its height, the area
// over the range (trapezoid) and, when the axis is spectral, the
// position in eV. A band that shifts during a degradation (e.g.
// Rhodamine B de-ethylation, 554 → 498 nm) shows up here: reading A
// at a fixed wavelength would mix species.
//
// Against what: the time of each spectrum when all have one, else its
// temperature (a series read from names like …_300K), else its index.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { rangeIndices } from '../core/grid.js';
import { capVertex } from '../core/vertex.js';
import { axisValue } from '../core/constants.js';
import { estimate, makeResult } from '../model/result.js';

/** Maximum, height and area of one row inside [i0, i1]. Exported for kinetics. */
export function bandAt(x, y, i0, i1) {
  let im = -1;
  for (let i = i0; i <= i1; i++) if (Number.isFinite(y[i]) && (im < 0 || y[i] > y[im])) im = i;
  if (im < 0) return null;
  let lo = Infinity;
  for (let i = i0; i <= i1; i++) if (Number.isFinite(y[i]) && y[i] < lo) lo = y[i];
  let area = 0;
  for (let i = i0; i < i1; i++) {
    if (Number.isFinite(y[i]) && Number.isFinite(y[i + 1])) area += 0.5 * (x[i + 1] - x[i]) * (y[i] + y[i + 1]);
  }
  const inside = im > i0 && im < i1;
  const v = inside ? capVertex(x, y, im, Math.max(y[im] - lo, 1e-300)) : null;
  return { x: v ? v.x : x[im], se: v ? v.se : null, height: v && Number.isFinite(v.y) ? v.y : y[im], area, atEdge: !inside };
}

export function trackMaximum(series, { range }) {
  const op = 'series.track_maximum';
  const { x } = series;
  const [i0, i1] = range ? rangeIndices(x, range[0], range[1]) : [0, x.length - 1];
  if (i0 < 0 || i1 - i0 < 4) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: Math.max(0, i1 - i0 + 1), required: 5 });
  const spectral = ['nm', 'eV', 'cm-1'].includes(series.xUnit);
  const diagnostics = [];
  const rows = series.Y.map((y, r) => {
    const b = bandAt(x, y, i0, i1);
    const meta = series.rows[r];
    const at = { label: meta.label ?? r + 1, time: Number.isFinite(meta.time) ? meta.time : null, ...(Number.isFinite(meta.temp) ? { temp: meta.temp } : {}) };
    if (!b) return { ...at, x: null, height: null, area: null };
    if (b.atEdge) diagnostics.push({ severity: 'warn', code: 'SCI_MAXIMUM_AT_EDGE', params: { spectrum: meta.label ?? r + 1 } });
    const row = { ...at, x: b.x, x_se: b.se, height: b.height, area: b.area };
    if (spectral && series.xUnit !== 'eV') row.energy_eV = axisValue(b.x, series.xUnit, 'eV');
    return row;
  });
  const xs = rows.map((r) => r.x).filter(Number.isFinite);
  const values = {
    maxima: rows,
    shift: xs.length > 1 ? estimate(xs[xs.length - 1] - xs[0], { unit: series.xUnit, method: 'last − first' }) : null,
    range: [x[i0], x[i1]],
  };
  const result = makeResult('table', values, { diagnostics });
  const tAxis = rows.every((r) => Number.isFinite(r.time));
  const kAxis = !tAxis && rows.every((r) => Number.isFinite(r.temp));
  if (!kAxis) rows.forEach((r) => { delete r.temp; });
  result.plot = {
    x: rows.map((r, i) => (tAxis ? r.time : kAxis ? r.temp : i + 1)), y: rows.map((r) => r.x),
    xUnit: tAxis ? series.timeUnit || 'time' : kAxis ? series.tempUnit || 'K' : 'index', yLabel: series.xUnit,
  };
  return result;
}
