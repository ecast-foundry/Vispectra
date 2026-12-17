// ============================================================
// SCIENCE — PUBLIC API (ADR-0101)
// ============================================================
// The only module the rest of Vispectra imports from src/science/.
// ============================================================

import './pipeline/builtins.js';
import './pipeline/builtins_s2.js';
import './pipeline/builtins_s3.js';
import './pipeline/builtins_tech.js';

export { createSpectrum, withY, withXY, toSourceColumn, toSourceXColumn, X_UNITS, Y_QUANTITIES } from './model/spectrum.js';
export { runPipeline, runSeriesPipeline, validatePipeline, runTraceStep } from './pipeline/runner.js';
export { createSeries, seriesFromSpectra, rowSpectrum } from './model/series.js';
export { getOperation, listOperations } from './pipeline/registry.js';
export { ScienceError } from './core/errors.js';
export { suggestXUnit, suggestYQuantity, looksLikeQuantityName } from './model/units.js';
export { TECHNIQUES, detectTechnique, axisDefaults, checkTechnique, techniqueFamilies } from './model/technique.js';
export { suggest, SUGGESTIONS } from './pipeline/suggest.js';
export { HC_EV_NM, convertAxisValue } from './optical/axes.js';
