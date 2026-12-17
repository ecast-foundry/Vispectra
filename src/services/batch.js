// ============================================================
// SERVICES — BATCH (batch.run; docs/science/batch-and-automation.md)
// ============================================================
// One treatment, many files. Every file is compiled and processed the
// same way; a file that fails is reported and the rest continue.
//
// Two modes:
//   files   each file on its own (its y columns may themselves be a
//           series, e.g. a wide file with one column per time);
//   series  all files together as ONE series: each file's y columns
//           become spectra, with time/concentration from the file name
//           (filenameMeta.js). Grids that differ are interpolated onto
//           the first file's grid, and that is reported.
//
// Output:
//   files[]   per file: { name, status, meta, diagnostics, codes, results }
//   tidy[]    one row per file × column × step × field (long format):
//             { file, …meta, column, step, op, field, value, stderr, unit }
//   series    in series mode: the combined table and its results
//
// Pure apart from the injected `compile` (so the browser and the tests
// use the same code). Runs file after file, yielding between them;
// onProgress(done, total, name) reports progress.
// ============================================================

import { deduplicateColumns } from './columns.js';
import { applyPipelineDetailed } from './pipeline.js';
import { compilePattern, parseFileName } from './filenameMeta.js';
import { convertTime } from './seriesTimes.js';
import { detectLayouts, applyLayout } from './layout.js';
import { toNumber as num } from '../util/text.js';
import { auditForAssistant, readingOf, AUDIT_FORMAT } from './audit.js';

const yieldToBrowser = () => new Promise((r) => setTimeout(r, 0));
const isEstimate = (v) => v && typeof v === 'object' && 'value' in v && 'stderr' in v;
const hasData = (col) => Array.isArray(col) && col.some((v) => Number.isFinite(num(v)));

/**
 * Flattens a result's values into rows { field, value, stderr, unit }.
 * Estimates give value ± SE; tables give one row per entry and field
 * ("maxima.t_0.x"); plain numeric arrays (curves) are left out.
 */
export function flattenValues(values, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(values || {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v === null || v === undefined) continue;
    if (isEstimate(v)) out.push({ field: key, value: v.value, stderr: v.stderr, unit: v.unit ?? '' });
    else if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') out.push({ field: key, value: v, stderr: null, unit: '' });
    else if (Array.isArray(v)) {
      if (!v.length || typeof v[0] !== 'object') continue;
      v.forEach((row, i) => {
        const id = row.label ?? row.spectrum ?? row.model ?? row.index ?? i + 1;
        const rest = { ...row };
        delete rest.label;
        out.push(...flattenValues(rest, `${key}.${id}`));
      });
    } else if (typeof v === 'object' && k !== 'correlation') out.push(...flattenValues(v, key));
  }
  return out;
}

/** Column choice for one file: the configured x and y if they fit, else x = 0 and every other column with data. */
function pickColumns(columns, { x = 0, y = null } = {}) {
  const xi = Number.isInteger(x) && x >= 0 && x < columns.length ? x : 0;
  const valid = (i) => Number.isInteger(i) && i !== xi && i >= 0 && i < columns.length && hasData(columns[i]);
  const ys = Array.isArray(y) && y.some(valid) ? y.filter(valid) : columns.map((_, i) => i).filter(valid);
  return { x: xi, y: ys };
}

const severityRank = { error: 3, warn: 2, info: 1 };

/**
 * @param {{name: string, text: () => Promise<string>}[]} files
 * @param {object} opts
 *   compile      async (file, options) => compile result (main.js compile)
 *   pipeline     steps as in YAML
 *   units        { xUnit, yQuantity }
 *   columns      { x, y } table columns to use (optional)
 *   pattern      file-name pattern (optional; required for series kinetics)
 *   mode         'files' | 'series'
 *   concUnit     unit of {conc} values
 *   onProgress   (done, total, name) => void
 */
/**
 * The record of a batch (services/audit.js), one per file and one for
 * the series: how each file was read, and what each step did and decided.
 */
export function batchRecord(res, { recipe = null } = {}) {
  return {
    format: AUDIT_FORMAT,
    ...(recipe ? { recipe } : {}),
    files: res.files.map((f) => ({ name: f.name, status: f.status, ...(f.meta && Object.keys(f.meta).length ? { meta: f.meta } : {}), reading: f.reading || null, ...(f.record ? { record: f.record } : {}) })),
    ...(res.series?.record ? { series: res.series.record } : {}),
  };
}

export async function runBatch(files, opts) {
  const { compile, pipeline = [], units = {}, columns = {}, pattern = '', mode = 'files', concUnit = 'mg/L', onProgress = () => {} } = opts;
  const compiled = pattern ? compilePattern(pattern) : null;
  const out = { files: [], tidy: [], series: null, patternError: compiled?.error || null };
  const loaded = [];

  for (let k = 0; k < files.length; k++) {
    const file = files[k];
    const entry = { name: file.name, status: 'ok', meta: {}, units: {}, diagnostics: [], results: [] };
    out.files.push(entry);
    onProgress(k, files.length, file.name);
    await yieldToBrowser();
    if (compiled && !compiled.error) {
      const m = parseFileName(file.name, compiled);
      if (m.ok) { entry.meta = m.meta; entry.units = m.units; }
      else entry.diagnostics.push({ severity: 'warn', code: 'BATCH_NAME_NOT_MATCHED', params: { name: file.name } });
    }
    let result;
    try {
      result = await compile(file, {});
    } catch (err) {
      entry.status = 'failed';
      entry.diagnostics.push({ severity: 'error', code: 'BATCH_READ_FAILED', params: { message: String(err?.message || err) } });
      continue;
    }
    if (!result || result.status === 'failed' || result.status === 'needs_disambiguation' || !result.columns) {
      entry.status = 'failed';
      const code = file.size === 0 ? 'BATCH_EMPTY_FILE' : result?.status === 'needs_disambiguation' ? 'BATCH_AMBIGUOUS_FORMAT' : 'BATCH_COMPILE_FAILED';
      const first = (result?.diagnostics || []).find((d) => d.severity === 'error');
      entry.diagnostics.push({ severity: 'error', code, params: { reason: first?.code || result?.status || 'no columns' } });
      continue;
    }
    entry.reading = readingOf(result);
    if (result.status === 'partial') entry.diagnostics.push({ severity: 'warn', code: 'BATCH_PARTIAL', params: { failed: result.failedRows, rows: result.totalRows } });
    // A file that needs one more step (spectra in rows, X declared in the
    // header, x/y pairs) gets the proposed reading: a batch cannot ask
    // file by file. The diagnostic says so.
    const [layout] = detectLayouts(result);
    let table;
    if (layout) {
      table = applyLayout(layout, result, 0).columns;
      entry.reading = readingOf(result, { layout: layout.kind });
      entry.diagnostics.push({ severity: 'info', code: 'BATCH_LAYOUT_APPLIED', params: { kind: layout.kind } });
    } else {
      table = deduplicateColumns(result.columns).unique;
    }
    const pick = pickColumns(table, columns);
    if (!pick.y.length) {
      entry.status = 'failed';
      entry.diagnostics.push({ severity: 'error', code: 'BATCH_NO_Y_COLUMNS', params: {} });
      continue;
    }
    loaded.push({ entry, table, pick });

    if (mode === 'files') {
      const r = applyPipelineDetailed(table, pick.x, pick.y, pipeline, { ...units });
      entry.diagnostics.push(...r.diagnostics);
      entry.results = r.results;
      entry.processed = { columns: r.columns, x: pick.x, y: pick.y };
      entry.outUnits = r.units;
      entry.record = auditForAssistant({ ...r.audit, file: { name: file.name, rows: table[0]?.length ?? 0, columns: table.length, x: pick.x, y: pick.y, ...units } });
      for (const res of r.results) {
        const column = res.column === null ? 'series' : `Col ${res.column}`;
        for (const row of flattenValues(res.result.values)) {
          out.tidy.push({ file: file.name, ...entry.meta, column, step: res.step + 1, op: res.op, ...row });
        }
      }
    }
  }

  if (mode === 'series') out.series = runAsSeries(loaded, { pipeline, units, concUnit, out });

  for (const f of out.files) {
    const worst = Math.max(0, ...f.diagnostics.map((d) => severityRank[d.severity] || 0));
    if (f.status === 'ok' && worst >= 3) f.status = 'errors';
    else if (f.status === 'ok' && worst === 2) f.status = 'warnings';
  }
  onProgress(files.length, files.length, '');
  return out;
}

/** All files as one series: one table (x + one column per spectrum), then the pipeline. */
function runAsSeries(loaded, { pipeline, units, concUnit, out }) {
  if (!loaded.length) return null;
  const first = loaded[0];
  const gridRows = first.table[first.pick.x].map(num).map((v, r) => [v, r]).filter(([v]) => Number.isFinite(v)).sort((a, b) => a[0] - b[0]);
  const grid = gridRows.map(([v]) => v);
  const columns = [grid];
  const times = {}, conc = {}, temps = {}, labels = {}, samples = {}, replicates = {};
  const diagnostics = [];
  // Time unit: the one written in the pattern ({time:min}); others converted.
  const timeUnit = loaded.map((l) => l.entry.units.time).find(Boolean) || 'min';
  const tempUnit = loaded.map((l) => l.entry.units.temp).find(Boolean) || 'K';
  let resampled = 0;
  for (const { entry, table, pick } of loaded) {
    const fx = table[pick.x].map(num);
    const same = fx.length === first.table[first.pick.x].length && fx.every((v, i) => v === num(first.table[first.pick.x][i]));
    for (const yi of pick.y) {
      const pts = fx.map((v, r) => [v, num(table[yi][r])]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)).sort((a, b) => a[0] - b[0]);
      let col;
      if (same) col = gridRows.map(([, r]) => num(table[yi][r]));
      else {
        resampled++;
        col = grid.map((x) => {
          if (pts.length < 2 || x < pts[0][0] || x > pts[pts.length - 1][0]) return null;
          let a = 0, b = pts.length - 1;
          while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] <= x) a = m; else b = m; }
          const [x0, y0] = pts[a], [x1, y1] = pts[b];
          return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
        });
      }
      const c = columns.length;
      columns.push(col.map((v) => (Number.isFinite(v) ? v : null)));
      labels[c] = pick.y.length > 1 ? `${entry.name} · ${yi}` : entry.name;
      if (Number.isFinite(entry.meta.time)) times[c] = convertTime(entry.meta.time, entry.units.time || timeUnit, timeUnit);
      if (Number.isFinite(entry.meta.conc)) conc[c] = entry.meta.conc;
      if (Number.isFinite(entry.meta.temp)) temps[c] = entry.meta.temp;
      if (entry.meta.sample !== undefined && entry.meta.sample !== null && entry.meta.sample !== '') samples[c] = String(entry.meta.sample);
      if (entry.meta.replicate !== undefined && entry.meta.replicate !== null && entry.meta.replicate !== '') replicates[c] = entry.meta.replicate;
      entry.seriesColumns = [...(entry.seriesColumns || []), c];
    }
  }
  if (resampled) diagnostics.push({ severity: 'warn', code: 'BATCH_GRIDS_RESAMPLED', params: { n: resampled } });
  // Series in the order of what varies: time, else temperature, else
  // concentration (from the file names), else the names in natural
  // order (4 K before 10 K before 300 K). Plots and tracks read better.
  const yIdx = columns.map((_, i) => i).slice(1);
  const metaOf = (c) => loaded.find((l) => l.entry.seriesColumns?.includes(c))?.entry.meta || {};
  const by = (get) => yIdx.every((i) => Number.isFinite(get(i))) && ((a, b) => get(a) - get(b));
  const order = by((i) => times[i]) || by((i) => metaOf(i).temp) || by((i) => conc[i])
    || ((a, b) => String(labels[a]).localeCompare(String(labels[b]), undefined, { numeric: true }));
  yIdx.sort(order);
  const r = applyPipelineDetailed(columns, 0, yIdx, pipeline, {
    ...units, series: { times, conc, temps, labels, samples, replicates, timeUnit, concUnit, tempUnit },
  });
  diagnostics.push(...r.diagnostics);
  for (const res of r.results) {
    const column = res.column === null ? 'series' : labels[res.column];
    const fileOf = res.column === null ? '(series)' : labels[res.column];
    const meta = res.column === null ? {} : (loaded.find((l) => l.entry.seriesColumns?.includes(res.column))?.entry.meta || {});
    for (const row of flattenValues(res.result.values)) {
      out.tidy.push({ file: fileOf, ...meta, column, step: res.step + 1, op: res.op, ...row });
    }
  }
  // rawColumns: the combined table before the pipeline (to open it in the app).
  const record = auditForAssistant({ ...r.audit, file: { name: '(series)', files: loaded.map((l) => l.entry.name), rows: grid.length, columns: columns.length, ...units } });
  return { record, rawColumns: columns, columns: r.columns, labels, times, conc, temps, timeUnit, concUnit, tempUnit, results: r.results, diagnostics, x: 0, y: yIdx, units: r.units };
}

/** CSV text from rows of objects (columns = union of keys, in first-seen order). */
export function toCSV(rows, columns = null) {
  const cols = columns || [...rows.reduce((s, r) => { Object.keys(r).forEach((k) => s.add(k)); return s; }, new Set())];
  const cell = (v) => {
    if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return '';
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
}
