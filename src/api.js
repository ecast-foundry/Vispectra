// ============================================================
// THE JAVASCRIPT API: Vispectra as a library (Node 18+, Bun)
// ============================================================
// What the command line does, for a program: read a file, treat its
// columns, draw the figure, run recipes. The same code as the app and
// the command line; nothing goes to the network. docs/api.md.
//
//   import { read, treat, figure, run } from 'vispectra';
//   const r = await read('examples/uv-vis/…/sample.csv');
//   const t = treat(r, { pipeline: [{ type: 'smooth.savgol' }] });
//   const f = figure(r, { treated: t });      // { svg, width, height }
//   const w = await run({ recipes: ['recipe.yaml'], files: ['a.csv'] });
//
// Stable: the names exported here and the fields documented in
// docs/api.md. Anything imported from src/… directly may change.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './science/index.js';
import { compile, runAndDescribe, t, useLanguage } from './cli/common.js';
import { deduplicateColumns, guessXColumn, columnProfile, isUninformative } from './services/columns.js';
import { guessColumnNames } from './services/seriesTimes.js';
import { applyPipelineDetailed } from './services/pipeline.js';
import { loadRecipe } from './services/run.js';
import { validateRecipe } from './services/recipeSchema.js';
import { configToStatePatch } from './services/config.js';
import { figureSVG } from './plot/headless.js';
import { unitSymbol } from './services/numberFormat.js';
import { listOperations } from './science/index.js';
import { readDiagText } from './services/readDiag.js';
import { CITATION } from './citation.js';

export const version = CITATION.version.replace(/^v/, '');
export { listOperations, loadRecipe, validateRecipe };

/** The language of the texts (sentences, axis titles): 'en', 'es' or 'pt'. */
export function setLanguage(lang) { useLanguage(lang); }

/** A file: URL (or URL object) as a path of this system; anything else as it is. */
function asPath(src) {
  if (src instanceof URL) return src.protocol === 'file:' ? fileURLToPath(src) : src;
  if (typeof src === 'string' && src.startsWith('file:')) return fileURLToPath(src);
  return src;
}

/**
 * A file as compile() reads it, from a path, a file: URL or bytes.
 * @param {string|{ name: string, bytes: Uint8Array|ArrayBuffer|string }} src
 */
export function fileOf(src) {
  src = asPath(src);
  if (typeof src === 'string') {
    const buf = fs.readFileSync(src);
    return { name: path.basename(src), path: src, size: buf.length, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), text: async () => buf.toString('utf8') };
  }
  if (src && typeof src.arrayBuffer === 'function') return src;
  const bytes = typeof src.bytes === 'string' ? new TextEncoder().encode(src.bytes) : new Uint8Array(src.bytes);
  return { name: src.name, path: src.path || src.name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), text: async () => new TextDecoder().decode(bytes) };
}

/**
 * Reads a data file: its table, the column names and which is X.
 * @param {string|object} src  a path, or { name, bytes }
 * @param {object} [o]  commas: 'decimal' | 'thousands' | 'separator', for commas the file leaves open (as a recipe's data.commas)
 * @returns {Promise<{ status, columns, names, x, y, dates, units, diagnostics, raw }>}
 *   status: 'ok' | 'partial' | 'failed' | 'needs_disambiguation';
 *   columns: arrays of numbers (null where a cell is empty), repeated
 *   columns merged; names: { index: name }; x: the X column guessed; y:
 *   the curves worth drawing; dates: the X of dates or times (seconds,
 *   compiler/dates.js), or null; diagnostics: each with its sentence (text)
 */
export async function read(src, { commas = null } = {}) {
  const file = fileOf(src);
  const raw = await compile(file, commas ? { commas } : {});
  const say = (d) => ({ ...d, text: readDiagText(d, { t, name: file.name }) });
  if (!raw?.columns) return { status: raw?.status || 'failed', columns: null, names: {}, x: null, y: [], dates: null, units: raw?.units || null, diagnostics: (raw?.diagnostics || []).map(say), raw };
  const d = deduplicateColumns(raw.columns);
  const columns = d.unique;
  const names = guessColumnNames(raw.preamble || [], d.originalIndices, raw.firstRow) || {};
  const x = guessXColumn(columns, names);
  const all = columns.map((_, i) => i).filter((i) => i !== x);
  const informative = all.filter((i) => !isUninformative(columnProfile(columns[i])) && columnProfile(columns[i]).kind !== 'index');
  // None worth drawing by the rules (a short column 25, 26, 27 looks like an index): all of them.
  const y = informative.length ? informative : all;
  const at = raw.datetime ? d.originalIndices.indexOf(raw.datetime.column ?? 0) : -1;
  return {
    status: raw.status, columns, names, x, y,
    dates: at >= 0 ? { ...raw.datetime, column: at } : null,
    units: raw.units || null,
    diagnostics: (raw.diagnostics || []).map(say),
    raw,
  };
}

/**
 * Treats the curves with a pipeline (docs/operations.md).
 * @param {object} table  read()'s result, or { columns, x, y }
 * @param {object} o  pipeline: [{ type, …params }], x, y (override), xUnit, yQuantity
 * @returns {{ columns, results, diagnostics, units, record }}
 *   results: [{ step, op, column, result: { values } }], as the Results panel shows them
 */
export function treat(table, { pipeline = [], x = table.x, y = table.y, xUnit = 'unknown', yQuantity = 'unknown' } = {}) {
  const r = applyPipelineDetailed(table.columns, x, y, pipeline, { xUnit, yQuantity });
  return { columns: r.columns, results: r.results, diagnostics: r.diagnostics, units: r.units, record: r.audit };
}

/**
 * The figure, drawn as the app exports it (SVG, fonts measured as in the PDF).
 * @param {object} table  read()'s result (or { columns, names, x, y, dates })
 * @param {object} o  treated: treat()'s result (drawn instead of the raw columns);
 *   config: the figure's settings as in a recipe (graph, axis, frame, series…);
 *   labels: { index: legend name }; units: { xUnit, yQuantity }
 * @returns {{ svg: string, width: number, height: number, notes }}
 */
export function figure(table, { treated = null, config = {}, labels = null, units = {}, x = table.x, y = table.y } = {}) {
  const columns = treated?.columns || table.columns;
  const names = labels || Object.fromEntries(y.map((i) => [i, table.names?.[i] ?? `Col ${i}`]));
  const f = figureSVG({
    columns, xIndex: x, yIndices: y, dates: table.dates && table.dates.column === x ? table.dates : null,
    patch: configToStatePatch(config || {}), labels: names, units, results: treated?.results || [], t, unitSymbol,
  });
  return { svg: f.svg, width: f.width, height: f.height, notes: f.notes || [] };
}

/**
 * Recipes on files, as `vispectra run` (without writing anything): each
 * file to its recipe, treated, its figure drawn, every code in words.
 * @param {object} o  recipes: paths or { id, text }; files: paths or { name, bytes }; figure (true)
 * @returns {Promise<object>}  the run (run.json's content: files[], tidy[], recipes, project)
 */
export async function run({ recipes = [], files = [], figure: draw = true, force = false } = {}) {
  const rs = recipes.map(asPath).map((r) => (typeof r === 'string' ? { id: path.basename(r), path: r, text: fs.readFileSync(r, 'utf8') } : r));
  const fs2 = files.map(fileOf);
  return runAndDescribe({ recipes: rs, files: fs2, force, figure: draw });
}
