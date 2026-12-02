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
        throw new ScienceError('SCI_KIND_NOT_SUPPORTED', { kind: op.kind });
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
