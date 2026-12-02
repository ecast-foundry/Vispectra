// ============================================================
// SCIENCE — PIPELINE — RUNNER (ADR-0104, ADR-0110)
// ============================================================
// runPipeline(spectrum, steps) executes a list of YAML-shaped steps
//   [{ type: 'baseline.arpls', lambda: 1e5 }, { type: 'smooth.savgol', ... }]
//
// 1. Validates every step first and reports all problems at once.
// 2. Runs transforms in order; analyses read the current spectrum.
// 3. Stops at the first refusal (ScienceError) and returns the last
//    good spectrum with the diagnostics collected so far.
//
// Returns:
//   { ok, spectrum, overlays[], results[], reports[], diagnostics[], provenance[] }
// ============================================================

import { getOperation, resolveParams, checkRequires } from './registry.js';
import { withY, withXY } from '../model/spectrum.js';
import { createSeries, rowSpectrum } from '../model/series.js';
import { ScienceError } from '../core/errors.js';

export function validatePipeline(steps) {
  const diagnostics = [];
  const resolved = [];
  steps.forEach((step, index) => {
    const { type, ...given } = step || {};
    const op = getOperation(type);
    if (!op) {
      diagnostics.push({ severity: 'error', code: 'SCI_UNKNOWN_OPERATION', params: { step: index, type } });
      return;
    }
    const r = resolveParams(op, given);
    r.diagnostics.forEach((d) => diagnostics.push({ ...d, params: { ...d.params, step: index } }));
    resolved.push({ index, op, params: r.params });
  });
  return { ok: !diagnostics.some((d) => d.severity === 'error'), resolved, diagnostics };
}

export function runPipeline(spectrum, steps) {
  const v = validatePipeline(steps);
  const out = {
    ok: v.ok, spectrum, overlays: [], results: [], reports: [], diagnostics: [...v.diagnostics], provenance: [],
  };
  if (!v.ok) return out;

  let current = spectrum;
  for (const { index, op, params } of v.resolved) {
    const tag = (d) => ({ ...d, params: { ...d.params, op: op.id, step: index } });
    try {
      checkRequires(op, current);
      if (op.kind === 'transform') {
        const r = op.run(current, params) || {};
        const next = r.x
          ? withXY(current, r.x, r.y, r.changes || {})
          : withY(current, r.y ?? current.y, r.changes || {});
        for (const o of r.overlays || []) {
          out.overlays.push({ step: index, op: op.id, name: o.name, spectrum: withY(current, o.y, { meta: { overlay: o.name } }) });
        }
        if (r.report) out.reports.push({ step: index, op: op.id, report: r.report });
        (r.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d)));
        current = next;
      } else if (op.kind === 'analyze') {
        const result = op.run(current, params);
        out.results.push({ step: index, op: op.id, result });
        (result.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d)));
      } else {
        // Series steps run in runSeriesPipeline, on all spectra at once.
        throw new ScienceError('SCI_SERIES_STEP_NEEDS_SERIES', { op: op.id });
      }
      out.provenance.push({ step: index, operation: { id: op.id, version: op.version, params } });
    } catch (e) {
      if (!(e instanceof ScienceError)) throw e;
      out.diagnostics.push(tag(e.toDiagnostic()));
      out.ok = false;
      break;
    }
  }
  out.spectrum = current;
  return out;
}

/**
 * runSeriesPipeline(series, steps): the same steps over a whole series.
 *   transform → applied to every spectrum (rows stay aligned: a step
 *               that resamples must give every row the same grid);
 *   analyze   → one result per spectrum ({ row });
 *   series    → one result for the series, or a new series for the
 *               following steps (e.g. difference spectra).
 * Returns { ok, series, results[], overlays[], diagnostics[], provenance[] }.
 */
export function runSeriesPipeline(series, steps) {
  const v = validatePipeline(steps);
  const out = { ok: v.ok, series, results: [], overlays: [], diagnostics: [...v.diagnostics], provenance: [] };
  if (!v.ok) return out;
  let current = series;
  for (const { index, op, params } of v.resolved) {
    const tag = (d, row) => ({ ...d, params: { ...d.params, op: op.id, step: index, ...(row !== undefined ? { row } : {}) } });
    try {
      if (op.kind === 'transform') {
        const rows = current.Y.map((_, r) => {
          const s = rowSpectrum(current, r);
          checkRequires(op, s);
          const res = op.run(s, params) || {};
          (res.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d, r)));
          return res.x ? withXY(s, res.x, res.y, res.changes || {}) : withY(s, res.y ?? s.y, res.changes || {});
        });
        const x = rows[0].x;
        if (rows.some((s) => s.x.length !== x.length || s.x.some((xv, i) => xv !== x[i]))) {
          throw new ScienceError('SCI_GRIDS_DIFFER', { op: op.id });
        }
        current = createSeries({ ...current, x, Y: rows.map((s) => s.y), xUnit: rows[0].xUnit, yQuantity: rows[0].yQuantity });
      } else if (op.kind === 'analyze') {
        current.Y.forEach((_, r) => {
          const s = rowSpectrum(current, r);
          checkRequires(op, s);
          const result = op.run(s, params);
          out.results.push({ step: index, op: op.id, row: r, result });
          (result.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d, r)));
        });
      } else {
        checkRequires(op, current);
        const r = op.run(current, params);
        if (r && r.series) current = r.series;
        else {
          out.results.push({ step: index, op: op.id, result: r });
          (r.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d)));
        }
      }
      out.provenance.push({ step: index, operation: { id: op.id, version: op.version, params } });
    } catch (e) {
      if (!(e instanceof ScienceError)) throw e;
      out.diagnostics.push(tag(e.toDiagnostic()));
      out.ok = false;
      break;
    }
  }
  out.series = current;
  return out;
}
