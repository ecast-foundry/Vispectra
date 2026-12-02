// ============================================================
// SERVICES — PIPELINE
// ============================================================
// Pure math pipeline. Applies a list of operations to selected
// y-columns, returning NEW column arrays (no mutation).
//
// Two families of operations:
//
//   Legacy (consumed from processor.js, used by the current UI):
//     { type: 'smooth', window }
//     { type: 'derivative' }
//     { type: 'baseline', start, end }
//     { type: 'minmax' }
//     { type: 'max' }
//
//   Scientific module (ids with a dot, see docs/science/):
//     { type: 'baseline.arpls', lambda: 1e5 }, { type: 'smooth.savgol', ... }
//   Each is run through src/science/ on (x, column) and mapped back
//   to the original row order. Operations that rewrite the x axis
//   (changesX) cannot be expressed per column and are refused here.
// ============================================================

import {
  smoothGaussian,
  derivative,
  correctBaseline,
  normalizeMinMax,
  normalizeMax,
} from '../processor.js';
import { createSpectrum, runPipeline, getOperation, toSourceColumn } from '../science/index.js';

/**
 * Applies a pipeline of operations to the specified y-columns.
 * Returns a NEW array of columns; input is not mutated.
 *
 * @param {object} [options]
 * @param {string} [options.xUnit]       unit of the x column (default 'unknown')
 * @param {string} [options.yQuantity]   quantity of the y columns (default 'unknown')
 * @param {(d: object) => void} [options.onDiagnostic]  receives science diagnostics
 */
export function applyPipeline(columns, xIndex, yIndices, pipeline, options = {}) {
  const processed = columns.map((col) => [...col]);
  const xData = processed[xIndex];

  for (const op of pipeline) {
    for (const idx of yIndices) {
      if (idx === xIndex) continue;
      if (idx < 0 || idx >= processed.length) continue;

      const yData = [...processed[idx]];

      if (typeof op.type === 'string' && op.type.includes('.')) {
        processed[idx] = applyScience(xData, yData, op, idx, options);
        continue;
      }

      switch (op.type) {
        case 'smooth':
          processed[idx] = smoothGaussian(yData, op.window);
          break;
        case 'derivative':
          processed[idx] = derivative(xData, yData);
          break;
        case 'baseline':
          processed[idx] = correctBaseline(xData, yData, op.start, op.end);
          break;
        case 'minmax':
          processed[idx] = normalizeMinMax(yData);
          break;
        case 'max':
          processed[idx] = normalizeMax(yData);
          break;
        // unknown types are silently ignored (forward-compatible)
      }
    }
  }

  return processed;
}

/** Runs one scientific operation on (x, y). On refusal the column is returned unchanged. */
function applyScience(xData, yData, step, column, { xUnit = 'unknown', yQuantity = 'unknown', onDiagnostic } = {}) {
  const report = (d) => onDiagnostic && onDiagnostic({ ...d, params: { ...d.params, column } });
  const op = getOperation(step.type);
  if (op && op.changesX) {
    report({ severity: 'error', code: 'SCI_CHANGES_X_NOT_SUPPORTED_PER_COLUMN', params: { op: step.type } });
    return yData;
  }
  let spectrum;
  try {
    spectrum = createSpectrum({ x: xData, y: yData, xUnit, yQuantity });
  } catch (e) {
    if (e.toDiagnostic) { report(e.toDiagnostic()); return yData; }
    throw e;
  }
  const r = runPipeline(spectrum, [step]);
  r.diagnostics.forEach(report);
  return r.ok ? toSourceColumn(r.spectrum) : yData;
}
