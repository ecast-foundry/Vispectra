// ============================================================
// SCIENCE — PUBLIC API (ADR-0101)
// ============================================================
// The only module the rest of Vispectra imports from src/science/.
// ============================================================

import './pipeline/builtins.js';

export { createSpectrum, withY, withXY, toSourceColumn, toSourceXColumn, X_UNITS, Y_QUANTITIES } from './model/spectrum.js';
export { runPipeline, validatePipeline } from './pipeline/runner.js';
export { getOperation, listOperations } from './pipeline/registry.js';
export { ScienceError } from './core/errors.js';
export { suggestXUnit } from './model/units.js';
export { HC_EV_NM, convertAxisValue } from './optical/axes.js';
