// ============================================================
// SCIENCE — PIPELINE — REGISTRY (ADR-0104)
// ============================================================
// Every operation is registered once:
//
//   {
//     id:       'smooth.savgol'          // YAML `type`, never changes
//     kind:     'transform' | 'analyze' | 'series' | 'trace' | 'traces'
//               (trace: one curve in file order, x may go and come back,
//               as in a voltammogram; traces: several such curves)
//     version:  1                        // bump when numbers change (ADR-0110)
//     params:   { name: ParamSpec }      // YAML names (snake_case)
//     requires: { xUnit?: [...], yQuantity?: [...] }
//     missing:  'propagate' | 'weight' | 'require-complete'   (ADR-0108)
//     changesX: false | 'map' | 'resample'
//               'map':      x is rewritten point by point, rows are kept (convert.axis)
//               'resample': a new grid replaces the rows (interpolate.uniform)
//     overlays: string[]                 // names of curves it can draw (e.g. 'baseline')
//     run:      (spectrum, params) => output
//   }
//
// ParamSpec: { type, default?, required?, min?, max?, values?, odd? }
//   type ∈ number | integer | boolean | enum | range | numbers
// ============================================================

import { ScienceError } from '../core/errors.js';

const registry = new Map();

export function register(op) {
  if (registry.has(op.id)) throw new Error(`Operation already registered: ${op.id}`);
  registry.set(op.id, Object.freeze({ params: {}, requires: {}, changesX: false, overlays: [], ...op }));
}

export function getOperation(id) {
  return registry.get(id) || null;
}

export function listOperations() {
  return [...registry.values()].map(({ id, kind, version, params, requires, missing, changesX, overlays }) =>
    ({ id, kind, version, params, requires, missing, changesX, overlays }));
}

/**
 * Validates and resolves a step's parameters against the spec.
 * Returns { params, diagnostics } where params has every default
 * filled in (the "resolved" values written to YAML, ADR-0107).
 */
export function resolveParams(op, given = {}) {
  const diagnostics = [];
  const params = {};
  const err = (code, p) => diagnostics.push({ severity: 'error', code, params: { op: op.id, ...p } });

  for (const key of Object.keys(given)) {
    if (!(key in op.params)) err('SCI_UNKNOWN_PARAM', { param: key, known: Object.keys(op.params) });
  }
  for (const [name, spec] of Object.entries(op.params)) {
    let v = given[name];
    if (v === undefined || v === null) {
      if (spec.required) { err('SCI_MISSING_PARAM', { param: name }); continue; }
      if (spec.default === undefined) continue;
      v = spec.default;
    }
    const problem = checkType(spec, v);
    if (problem) { err('SCI_BAD_PARAM', { param: name, value: v, expected: problem }); continue; }
    params[name] = Array.isArray(v) ? [...v] : v;
  }
  return { params, diagnostics };
}

function checkType(spec, v) {
  switch (spec.type) {
    case 'number':
    case 'integer': {
      if (typeof v !== 'number' || !Number.isFinite(v)) return spec.type;
      if (spec.type === 'integer' && !Number.isInteger(v)) return 'integer';
      if (spec.min !== undefined && v < spec.min) return `≥ ${spec.min}`;
      if (spec.max !== undefined && v > spec.max) return `≤ ${spec.max}`;
      if (spec.exclusiveMin !== undefined && !(v > spec.exclusiveMin)) return `> ${spec.exclusiveMin}`;
      if (spec.odd && v % 2 === 0) return 'odd integer';
      return null;
    }
    case 'boolean':
      return typeof v === 'boolean' ? null : 'boolean';
    case 'enum':
      return spec.values.includes(v) ? null : `one of ${spec.values.join(', ')}`;
    case 'range':
      return Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? null : '[from, to]';
    case 'numbers':
      return Array.isArray(v) && v.length > 0 && v.every(Number.isFinite) ? null : 'list of numbers';
    case 'string':
      return typeof v === 'string' && v.length <= 200 ? null : 'text';
    case 'strings':
      return Array.isArray(v) && v.length > 0 && v.every((q) => typeof q === 'string' || Number.isFinite(q)) ? null : 'list of names';
    default:
      return `unknown spec type ${spec.type}`;
  }
}

/** Checks a spectrum against an operation's unit/quantity requirements. */
export function checkRequires(op, s) {
  const { xUnit, yQuantity } = op.requires;
  if (xUnit && !xUnit.includes(s.xUnit)) {
    throw new ScienceError('SCI_UNIT_REQUIRED', { op: op.id, xUnit: s.xUnit, expected: xUnit });
  }
  if (yQuantity && !yQuantity.includes(s.yQuantity)) {
    throw new ScienceError('SCI_QUANTITY_REQUIRED', { op: op.id, yQuantity: s.yQuantity, expected: yQuantity });
  }
}
