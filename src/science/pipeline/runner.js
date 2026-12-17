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
//   { ok, spectrum, overlays[], results[], reports[], diagnostics[], provenance[], notes[] }
//
// The audit (what each function did behind the scenes): every run gets a
// third argument, `audit`, with note(code, params): what it decided (the
// window it used, the iterations it took, the points it left out…).
// Notes come back in `notes` ({ step, op, code, params }, with row or
// column for series and traces); an operation that writes none still
// has the rest of its record (services/audit.js).
// ============================================================

import { getOperation, resolveParams, checkRequires } from './registry.js';
import { withY, withXY } from '../model/spectrum.js';
import { createSeries, rowSpectrum } from '../model/series.js';
import { ScienceError } from '../core/errors.js';

/** A notebook for one run of an operation: note(code, params) adds to `into`, tagged. */
export function auditFor(into, tag) {
  return {
    note(code, params = {}) {
      if (typeof code === 'string' && into.length < 2000) into.push({ ...tag, code, params });
    },
  };
}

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
    ok: v.ok, spectrum, overlays: [], results: [], reports: [], diagnostics: [...v.diagnostics], provenance: [], notes: [],
  };
  if (!v.ok) return out;

  let current = spectrum;
  for (const { index, op, params } of v.resolved) {
    const tag = (d) => ({ ...d, params: { ...d.params, op: op.id, step: index } });
    try {
      checkRequires(op, current);
      if (op.kind === 'transform') {
        const r = op.run(current, params, auditFor(out.notes, { step: index, op: op.id })) || {};
        const next = r.x
          ? withXY(current, r.x, r.y, r.changes || {})
          : withY(current, r.y ?? current.y, r.changes || {});
        for (const o of r.overlays || []) {
          out.overlays.push({ step: index, op: op.id, name: o.name, spectrum: withY(current, o.y, { meta: { overlay: o.name } }) });
        }
        if (r.report) out.reports.push({ step: index, op: op.id, report: r.report });
        // What it reports of itself (iterations, convergence, hull points…) goes in the record too.
        if (r.report) out.notes.push({ step: index, op: op.id, code: 'AUDIT_REPORT', params: r.report });
        (r.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d)));
        current = next;
      } else if (op.kind === 'analyze') {
        const result = op.run(current, params, auditFor(out.notes, { step: index, op: op.id }));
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
 * runTraceStep(traces, step): one step of kind 'trace' or 'traces' on
 * curves kept in file order ({ x, y, rows, label, column }, x may go and
 * come back, as in a voltammogram; no sorting, no grid).
 *   trace  → one result per curve ({ column });
 *   traces → one result for all of them.
 * Returns { ok, results[], diagnostics[] } (diagnostics carry column).
 */
export function runTraceStep(traces, step, units) {
  const v = validatePipeline([step]);
  const out = { ok: v.ok, results: [], diagnostics: [...v.diagnostics], notes: [] };
  if (!v.ok) return out;
  const [{ op, params }] = v.resolved;
  const tag = (d, column) => ({ ...d, params: { ...d.params, op: op.id, ...(column !== undefined ? { column } : {}) } });
  const attempt = (fn, column) => {
    try {
      checkRequires(op, units);
      const result = fn();
      out.results.push({ op: op.id, column, result });
      (result.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d, column)));
    } catch (e) {
      if (!(e instanceof ScienceError)) throw e;
      out.diagnostics.push(tag(e.toDiagnostic(), column));
      out.ok = false;
    }
  };
  if (op.kind === 'trace') {
    for (const t of traces) attempt(() => op.run({ ...t, ...units }, params, auditFor(out.notes, { op: op.id, column: t.column })), t.column);
  } else if (op.kind === 'traces') {
    attempt(() => op.run({ traces, ...units }, params, auditFor(out.notes, { op: op.id })), undefined);
  } else {
    out.diagnostics.push({ severity: 'error', code: 'SCI_UNKNOWN_OPERATION', params: { type: step.type } });
    out.ok = false;
  }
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
  const out = { ok: v.ok, series, results: [], overlays: [], diagnostics: [...v.diagnostics], provenance: [], notes: [] };
  if (!v.ok) return out;
  let current = series;
  for (const { index, op, params } of v.resolved) {
    const tag = (d, row) => ({ ...d, params: { ...d.params, op: op.id, step: index, ...(row !== undefined ? { row } : {}) } });
    try {
      if (op.kind === 'transform') {
        const rows = current.Y.map((_, r) => {
          const s = rowSpectrum(current, r);
          checkRequires(op, s);
          const res = op.run(s, params, auditFor(out.notes, { step: index, op: op.id, row: r })) || {};
          if (res.report) out.notes.push({ step: index, op: op.id, row: r, code: 'AUDIT_REPORT', params: res.report });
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
          const result = op.run(s, params, auditFor(out.notes, { step: index, op: op.id, row: r }));
          out.results.push({ step: index, op: op.id, row: r, result });
          (result.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d, r)));
        });
      } else {
        checkRequires(op, current);
        const r = op.run(current, params, auditFor(out.notes, { step: index, op: op.id }));
        if (r && r.series) {
          current = r.series;
          (r.diagnostics || []).forEach((d) => out.diagnostics.push(tag(d)));
        } else {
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
