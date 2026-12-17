// ============================================================
// SERVICES — PIPELINE
// ============================================================
// Pure math pipeline over the column table. Returns NEW columns
// (no mutation).
//
// Two families of operations:
//
//   Legacy (processor.js; kept for API compatibility):
//     { type: 'smooth', window } | { type: 'derivative' }
//     { type: 'baseline', start, end } | { type: 'minmax' } | { type: 'max' }
//
//   Scientific module (ids with a dot, see docs/science/):
//     { type: 'baseline.arpls', lambda: 1e5 }, { type: 'smooth.savgol', ... }
//
// How science steps map onto the table:
//   - Ordinary transforms run per selected y column, on (x, column),
//     and come back in the original row order.
//   - changesX: 'map' (convert.axis) rewrites x point by point. It is
//     applied to every non-x column so the table stays consistent, and
//     the x column is replaced.
//   - changesX: 'resample' (interpolate.uniform) builds one grid from
//     the x column's range and resamples every non-x column onto it:
//     the table gets new rows.
//   - Units travel with the data: after convert.axis the next step sees
//     eV; after %T → A it sees absorbance.
//   - Analyses (kind 'analyze': peaks, Tauc, fits…) run per selected
//     column on that step's input and never change the table. Their
//     results come back in `results`; their curves are aligned to the
//     table rows (linear interpolation along the curve, null outside it)
//     and their point marks go to the nearest row, so the plot can draw
//     them like any other series.
//
//   - Series steps (kind 'series': difference spectra, isosbestic
//     points, SVD, kinetics…) take all selected columns at once as one
//     series: rows where x is a number, sorted by x; times come from
//     options.series.times[column], concentrations (calibration
//     standards) from options.series.conc[column], temperatures from
//     options.series.temps[column] (unit options.series.tempUnit), the run and
//     replicate from options.series.samples / .replicates[column]. Results carry column: null. A step
//     that returns a new series (difference spectra) writes its rows
//     back into the table.
//
// Any step may carry `enabled: false` to be skipped (UI toggle) and
// `figure: false` to keep its marks and curves out of the figure; the
// flags are never passed to the science module.
//
// figureOverlays: what analysis steps drew (peak and shoulder marks,
// fitted bands, onsets) that still fits the final data, so the figure
// and its export show it. Marks follow later changes of y (they are
// moved onto the final curve); curves are left out when a later step
// changed the data they were fitted on; anything is left out when a
// later step changed x.
// ============================================================

import {
  smoothGaussian,
  derivative,
  correctBaseline,
  normalizeMinMax,
  normalizeMax,
} from '../processor.js';
import { summarize, change, paramsOf, resultKeys, now } from './audit.js';
import {
  createSpectrum, runPipeline, getOperation, toSourceColumn, toSourceXColumn,
  createSeries, runSeriesPipeline, runTraceStep,
} from '../science/index.js';
import { toNumber as num } from '../util/text.js';

const LEGACY = {
  smooth: (x, y, op) => smoothGaussian(y, op.window),
  derivative: (x, y) => derivative(x, y),
  baseline: (x, y, op) => correctBaseline(x, y, op.start, op.end),
  minmax: (x, y) => normalizeMinMax(y),
  max: (x, y) => normalizeMax(y),
};

const hasData = (col) => Array.isArray(col) && col.some((v) => v !== null && v !== undefined && Number.isFinite(Number(v)));

/**
 * Applies a pipeline and returns everything the UI needs.
 *
 * @param {Array<Array<number|null>>} columns
 * @param {number} xIndex
 * @param {number[]} yIndices
 * @param {object[]} pipeline   steps as in YAML: { type, ...params, enabled? }
 * @param {object} [options]    { xUnit, yQuantity } of the input data
 * @returns {{
 *   columns: Array<Array<number|null>>,
 *   overlays: { step: number, op: string, name: string, column: number, values: Array<number|null> }[],
 *   diagnostics: { severity: string, code: string, params: object }[],
 *   units: { xUnit: string, yQuantity: string },
 *   figureOverlays: object[]   (see the header)
 * }}
 *   Diagnostics carry params.step (index in `pipeline`) and params.column.
 *   `units` are those of the output, after every step.
 */
export function applyPipelineDetailed(columns, xIndex, yIndices, pipeline, options = {}) {
  let table = columns.map((col) => [...col]);
  const overlays = [];
  const diagnostics = [];
  const results = [];
  let units = { xUnit: options.xUnit || 'unknown', yQuantity: options.yQuantity || 'unknown' };
  // The last step that changed each column, and x (for figureOverlays).
  const changedAt = {};
  let xChangedAt = -1;
  const firstOverlay = overlays.length;
  const inFigure = {};
  // The record of what each step did (services/audit.js).
  const audit = { steps: [], totalMs: 0 };
  let stepNotes = [];
  const t00 = now();

  const runStep = (raw, stepIndex) => {
    if (!raw || raw.enabled === false) return;
    const { enabled, figure, ...op } = raw;
    inFigure[stepIndex] = figure !== false;
    const tag = (d, column) => diagnostics.push({ ...d, params: { ...d.params, step: stepIndex, ...(column !== undefined ? { column } : {}) } });

    if (!(typeof op.type === 'string' && op.type.includes('.'))) {
      const fn = LEGACY[op.type];
      if (!fn) return; // unknown legacy types are ignored (forward-compatible)
      for (const idx of yIndices) {
        if (idx !== xIndex && table[idx]) table[idx] = fn(table[xIndex], [...table[idx]], op);
      }
      return;
    }

    const def = getOperation(op.type);
    if (def && (def.kind === 'trace' || def.kind === 'traces')) {
      traceStep(table, xIndex, yIndices, op, stepIndex, units, options.series || {}, { results, overlays, tag, notes: stepNotes });
      return;
    }
    if (def && def.kind === 'series') {
      const before = table.map((c) => c);
      runSeriesStep(table, xIndex, yIndices, op, stepIndex, units, options.series || {}, { results, overlays, tag, notes: stepNotes });
      table.forEach((c, i) => { if (c !== before[i]) changedAt[i] = stepIndex; });
      return;
    }
    const kindX = def ? def.changesX : false;
    const targets = kindX
      ? table.map((_, i) => i).filter((i) => i !== xIndex)
      : yIndices.filter((i) => i !== xIndex && i >= 0 && i < table.length);

    // Shared grid for resampling: the x column's range.
    let stepOp = op;
    if (kindX === 'resample') {
      // Empty cells are null, and Number(null) is 0: drop them before converting.
      const xs = table[xIndex].filter((v) => v !== null && v !== '').map(Number).filter(Number.isFinite);
      const lo = Math.min(...xs), hi = Math.max(...xs);
      stepOp = { range: [lo, hi], step: (hi - lo) / Math.max(xs.length - 1, 1), ...op };
    }

    let newX = null;
    let nextUnits = null;
    const newCols = {};
    for (const idx of targets) {
      if (kindX && !hasData(table[idx])) continue;
      const r = runOne(table[xIndex], table[idx], stepOp, units);
      r.diagnostics.forEach((d) => tag(d, idx));
      (r.notes || []).forEach(({ step, op: _op, ...n }) => stepNotes.push({ ...n, column: idx }));
      if (!r.ok) continue;
      nextUnits = nextUnits || r.units;
      if (kindX === 'resample') {
        newX = newX || Array.from(r.spectrum.x);
        newCols[idx] = Array.from(r.spectrum.y, (v) => (Number.isFinite(v) ? v : null));
      } else if (kindX === 'map') {
        newX = newX || toSourceXColumn(r.spectrum);
        newCols[idx] = toSourceColumn(r.spectrum);
      } else if (def && def.kind === 'analyze') {
        for (const { result } of r.results) {
          results.push({ step: stepIndex, op: op.type, column: idx, result });
          for (const o of result.overlays || []) {
            overlays.push({
              step: stepIndex, op: op.type, name: o.name, column: idx, index: o.index,
              values: alignCurve(table[xIndex], o.x, o.y),
              // A curve with a fine grid of its own (a trendline over a few
              // points) is plotted on that grid, not on the data rows.
              ...(o.dense ? { curve: { x: o.x, y: o.y } } : {}),
            });
          }
          if (result.markers?.length) {
            for (const kind of new Set(result.markers.map((m) => m.kind))) {
              overlays.push({
                step: stepIndex, op: op.type, name: kind, column: idx, marker: true,
                values: alignMarkers(table[xIndex], result.markers.filter((m) => m.kind === kind)),
              });
            }
          }
        }
      } else {
        newCols[idx] = toSourceColumn(r.spectrum);
        r.overlays.forEach((o) => overlays.push({ step: stepIndex, op: op.type, name: o.name, column: idx, values: toSourceColumn(o.spectrum) }));
      }
    }

    for (const i of Object.keys(newCols)) changedAt[i] = stepIndex;
    if (kindX) {
      if (!newX) return; // nothing succeeded: table unchanged, diagnostics already reported
      xChangedAt = stepIndex;
      const rows = newX.length;
      table = table.map((col, i) => {
        if (i === xIndex) return newX;
        if (newCols[i]) return newCols[i];
        // Columns without data (or that failed) keep their shape as missing values.
        return kindX === 'map' ? [...col] : new Array(rows).fill(null);
      });
    } else {
      for (const [i, col] of Object.entries(newCols)) table[i] = col;
    }
    if (nextUnits) units = nextUnits;
  };

  pipeline.forEach((raw, stepIndex) => {
    const type = raw?.type;
    const def = typeof type === 'string' ? getOperation(type) : null;
    if (!raw || raw.enabled === false) {
      if (raw) audit.steps.push({ step: stepIndex, op: type, skipped: true });
      return;
    }
    const t0 = now();
    const before = table.slice();
    const xBefore = table[xIndex];
    const unitsIn = { ...units };
    const d0 = diagnostics.length, r0 = results.length;
    stepNotes = [];
    runStep(raw, stepIndex);
    const labels = options.series?.labels || {};
    const shown = yIndices.filter((i) => i !== xIndex && i >= 0 && i < table.length && hasData(before[i] || table[i])).slice(0, 24);
    const xMoved = table[xIndex] !== xBefore;
    audit.steps.push({
      step: stepIndex,
      op: type,
      kind: def?.kind || 'legacy',
      ...(def ? { version: def.version } : {}),
      params: paramsOf(def, raw),
      units: { in: unitsIn, out: { ...units } },
      ...(xMoved ? { x: { in: summarize(xBefore, xBefore), out: summarize(table[xIndex], table[xIndex]) } } : {}),
      columns: shown.map((c) => ({
        column: c,
        ...(labels[c] !== undefined ? { label: labels[c] } : {}),
        in: summarize(xBefore, before[c] || []),
        out: summarize(table[xIndex], table[c] || []),
        change: table[c] === before[c] ? { changed: 0 } : change(table[xIndex], before[c] || [], table[c] || []),
      })),
      results: results.slice(r0).map((r) => ({ column: r.column, keys: resultKeys(r.result) })),
      notes: stepNotes,
      diagnostics: diagnostics.slice(d0).map((d) => {
        const { step: _s, column, ...params } = d.params || {};
        return { severity: d.severity, code: d.code, params, ...(column !== undefined ? { column } : {}) };
      }),
      ms: Math.round((now() - t0) * 100) / 100,
    });
  });
  audit.totalMs = Math.round((now() - t00) * 100) / 100;

  const figureOverlays = [];
  for (const o of overlays.slice(firstOverlay)) {
    const def = getOperation(o.op);
    if (!def || def.kind === 'transform' || !inFigure[o.step]) continue;
    if (xChangedAt > o.step) continue;
    const stale = (changedAt[o.column] ?? -1) > o.step;
    if (!stale) { figureOverlays.push(o); continue; }
    if (!o.marker) continue;
    const col = table[o.column];
    figureOverlays.push({ ...o, values: o.values.map((v, i) => (v === null || v === undefined ? null : (col[i] ?? null))) });
  }

  // Columns whose values some step changed (error bars from another
  // column no longer apply to them).
  const changed = Object.keys(changedAt).map(Number);
  return { columns: table, overlays, diagnostics, units, results, figureOverlays, changed, audit };
}

/**
 * A 'trace' or 'traces' step: each selected column as a curve in file
 * order (rows with x and y), so a voltammogram keeps its sweeps. Curves
 * and marks come back by row: { rows, y } and { row, y }.
 */
function traceStep(table, xIndex, yIndices, op, stepIndex, units, opts, { results, overlays, tag, notes = [] }) {
  const labels = opts.labels || {};
  const cols = yIndices.filter((i) => i !== xIndex && i >= 0 && i < table.length && hasData(table[i]));
  const traces = cols.map((c) => {
    const rows = [], x = [], y = [];
    table[xIndex].forEach((raw, r) => {
      const xv = num(raw), yv = num(table[c][r]);
      if (Number.isFinite(xv) && Number.isFinite(yv)) { rows.push(r); x.push(xv); y.push(yv); }
    });
    return { column: c, label: labels[c] ?? `Col ${c}`, rows, x: Float64Array.from(x), y: Float64Array.from(y) };
  });
  if (!traces.length) return;
  const r = runTraceStep(traces, op, { xUnit: units.xUnit, yQuantity: units.yQuantity });
  (r.notes || []).forEach(({ op: _op, ...n }) => notes.push(n));
  r.diagnostics.forEach((d) => {
    const { column, ...rest } = d.params || {};
    tag({ ...d, params: rest }, column);
  });
  const nRows = table[xIndex].length;
  for (const { column, result } of r.results) {
    results.push({ step: stepIndex, op: op.type, column: column ?? null, result });
    // Overlays of one curve with the same name (the anodic and the cathodic
    // baseline) share a column: one legend entry, the line broken between.
    const byName = new Map();
    for (const o of result.overlays || []) {
      let entry = byName.get(o.name);
      if (!entry) {
        entry = { step: stepIndex, op: op.type, name: o.name, column: o.column ?? column ?? cols[0], index: o.index, values: new Array(nRows).fill(null) };
        byName.set(o.name, entry);
        overlays.push(entry);
      }
      (o.rows || []).forEach((row, k) => { if (Number.isFinite(o.y[k])) entry.values[row] = o.y[k]; });
    }
    const marks = result.markers || [];
    for (const kind of new Set(marks.map((m) => m.kind))) {
      const values = new Array(nRows).fill(null);
      marks.filter((m) => m.kind === kind && Number.isInteger(m.row)).forEach((m) => { values[m.row] = m.y; });
      overlays.push({ step: stepIndex, op: op.type, name: kind, column: column ?? cols[0], marker: true, values });
    }
  }
}

/**
 * One series step on the selected columns (mutates `table` in place
 * for steps that return a new series).
 */
function runSeriesStep(table, xIndex, yIndices, op, stepIndex, units, opts, { results, overlays, tag, notes = [] }) {
  let cols = yIndices.filter((i) => i !== xIndex && i >= 0 && i < table.length && hasData(table[i]));
  const times = opts.times || {};
  const labels = opts.labels || {};
  const hasTime = (c) => times[c] !== undefined && times[c] !== null && times[c] !== '' && Number.isFinite(Number(times[c]));
  // Kinetics reads the time of each spectrum: spectra without one (a
  // baseline scan, a reference) are left out and named, as long as
  // some spectra do have a time; otherwise the step reports it.
  if (op.type.startsWith('kinetics.') && cols.some(hasTime) && !cols.every(hasTime)) {
    const skipped = cols.filter((c) => !hasTime(c));
    cols = cols.filter(hasTime);
    tag({ severity: 'warn', code: 'SCI_SPECTRA_WITHOUT_TIME', params: { spectra: skipped.map((c) => labels[c] ?? `Col ${c}`).join(', ') } });
  }
  // Rows where none of the spectra has a value carry nothing (the ends
  // series.align blanked, or another file's longer range): left out.
  const rowsIdx = table[xIndex]
    .map((v, r) => [num(v), r])
    .filter(([v, r]) => Number.isFinite(v) && cols.some((c) => Number.isFinite(num(table[c][r]))))
    .sort((a, b) => a[0] - b[0]);
  if (cols.length === 0 || rowsIdx.length === 0) return;
  const series = createSeries({
    x: rowsIdx.map(([v]) => v),
    Y: cols.map((c) => rowsIdx.map(([, r]) => num(table[c][r]))),
    rows: cols.map((c) => {
      const conc = opts.conc?.[c];
      return {
        column: c, label: labels[c] ?? `Col ${c}`,
        ...(hasTime(c) ? { time: Number(times[c]) } : {}),
        ...(conc !== undefined && conc !== null && conc !== '' && Number.isFinite(Number(conc)) ? { conc: Number(conc) } : {}),
        ...(Number.isFinite(opts.temps?.[c]) ? { temp: opts.temps[c] } : {}),
        ...(opts.samples?.[c] !== undefined ? { sample: opts.samples[c] } : {}),
        ...(opts.replicates?.[c] !== undefined ? { replicate: opts.replicates[c] } : {}),
      };
    }),
    xUnit: units.xUnit, yQuantity: units.yQuantity, timeUnit: opts.timeUnit || 'min', concUnit: opts.concUnit || null, tempUnit: opts.tempUnit || null,
  });
  const r = runSeriesPipeline(series, [op]);
  (r.notes || []).forEach(({ step, op: _op, row, ...n }) => notes.push({ ...n, ...(row !== undefined ? { column: cols[row] } : {}) }));
  r.diagnostics.forEach((d) => {
    const { step, row, ...rest } = d.params || {};
    tag({ ...d, params: rest }, row !== undefined ? cols[row] : undefined);
  });
  if (!r.ok) return;
  if (r.results.length === 0) {
    // A new series: write it back (same rows, same columns).
    r.series.Y.forEach((y, k) => {
      const col = [...table[cols[k]]];
      rowsIdx.forEach(([, row], j) => { col[row] = Number.isFinite(y[j]) ? y[j] : null; });
      table[cols[k]] = col;
    });
    return;
  }
  for (const { result } of r.results) {
    results.push({ step: stepIndex, op: op.type, column: null, result });
    for (const o of result.overlays || []) {
      overlays.push({
        // Curves of one spectrum (o.row) go with its column; others with the first.
        step: stepIndex, op: op.type, name: o.name, column: cols[o.row ?? 0], series: true,
        values: alignCurve(table[xIndex], o.x, o.y),
      });
    }
  }
}

/** A curve (px, py) as a column aligned to the x column: interpolated inside its span, null outside. */
export function alignCurve(xColumn, px, py) {
  const pts = px.map((x, i) => [x, py[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)).sort((a, b) => a[0] - b[0]);
  if (pts.length < 2) return xColumn.map(() => null);
  const lo = pts[0][0], hi = pts[pts.length - 1][0];
  return xColumn.map((raw) => {
    const x = num(raw);
    if (!(x >= lo && x <= hi)) return null;
    let a = 0, b = pts.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] <= x) a = m; else b = m; }
    const [x0, y0] = pts[a], [x1, y1] = pts[b];
    return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  });
}

/** Point marks placed on the nearest row (within the data). */
export function alignMarkers(xColumn, markers) {
  const out = xColumn.map(() => null);
  for (const m of markers) {
    let best = -1, dist = Infinity;
    xColumn.forEach((raw, r) => {
      const d = Math.abs(num(raw) - m.x);
      if (d < dist) { dist = d; best = r; }
    });
    if (best >= 0 && Number.isFinite(m.y)) out[best] = m.y;
  }
  return out;
}

/**
 * Column-only API (export, legacy callers).
 * @param {object} [options]  { xUnit, yQuantity, onDiagnostic }
 */
export function applyPipeline(columns, xIndex, yIndices, pipeline, options = {}) {
  const r = applyPipelineDetailed(columns, xIndex, yIndices, pipeline, options);
  if (options.onDiagnostic) r.diagnostics.forEach(options.onDiagnostic);
  return r.columns;
}

/** Runs one scientific step on (x, y) with the current units. */
function runOne(xData, yData, step, units) {
  let spectrum;
  try {
    spectrum = createSpectrum({ x: xData, y: yData, xUnit: units.xUnit, yQuantity: units.yQuantity });
  } catch (e) {
    if (!e.toDiagnostic) throw e;
    return { ok: false, diagnostics: [e.toDiagnostic()] };
  }
  const r = runPipeline(spectrum, [step]);
  return {
    ok: r.ok,
    spectrum: r.spectrum,
    overlays: r.overlays,
    results: r.results,
    diagnostics: r.diagnostics,
    notes: r.notes,
    units: { xUnit: r.spectrum.xUnit, yQuantity: r.spectrum.yQuantity },
  };
}
