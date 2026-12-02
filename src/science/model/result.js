// ============================================================
// SCIENCE — MODEL — RESULT (ADR-0103, ADR-0112)
// ============================================================
// Every estimated quantity is an Estimate:
//   { value, stderr, unit, method }
// stderr is null (never 0) when it cannot be computed.
// ============================================================

export function estimate(value, { stderr = null, unit = null, method = null, ci95 = undefined } = {}) {
  const e = { value, stderr: Number.isFinite(stderr) ? stderr : null, unit, method };
  if (ci95) e.ci95 = ci95;
  return e;
}

/**
 * @param {string} kind      'scalar' | 'table' | 'fit' | ...
 * @param {object} values    named Estimates or tables
 * @param {object} [extra]   { overlays, diagnostics }
 */
export function makeResult(kind, values, { overlays = [], diagnostics = [] } = {}) {
  return { kind, values, overlays, diagnostics };
}
