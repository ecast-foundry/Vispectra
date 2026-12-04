// ============================================================
// SERVICES — LAYOUT: files whose table is not "X, then one column
// per spectrum"
// ============================================================
// The compiler reads numbers into columns; it does not know what the
// columns mean. Three shapes found in real instrument files need one
// more step before the table can be plotted:
//
//   transpose    one spectrum per row; the axis is a row of the body
//                (`Sample,ID,350,351,…`) or the header (`,250,251,…`).
//                A header may hold two axes (`250…749` and `e400…e550`):
//                each is offered.
//   header_axis  X is declared in the header (`*START = 10`, `*STEP =
//                0.02`, `*COUNT = 4001`; JCAMP `##FIRSTX`, `##DELTAX`,
//                `##NPOINTS`) and the body holds only counts, k per row.
//   xy_pairs     x/y pairs, one X per series, on grids that differ.
//                The series are put on the X of the pair with most
//                points; a grid that matches row by row is copied, any
//                other is interpolated linearly (never extrapolated).
//
// detectLayouts(result) only proposes; the UI asks (ADR-0107: suggest,
// the user decides) and applyLayout(proposal, result, choice) builds the
// new table. Pure functions, no DOM.
//
// Returned table: { columns, originalIndices, names, note }.
//   originalIndices  for each new column, the compiled column it comes
//                    from (null when it is new), so header names still
//                    apply (services/seriesTimes.js).
//   names            names that do not come from the header (row labels
//                    of a transposed file, units of a declared axis).
// ============================================================

const MIN_POINTS = 20;

const isNum = Number.isFinite;

function dataColumns(columns) {
  return columns.map((c, i) => (c.some(isNum) ? i : -1)).filter((i) => i >= 0);
}

/** Strictly monotonic (up or down) over its finite values, at least 3 of them. */
function monotonic(values) {
  const v = values.filter(isNum);
  if (v.length < 3) return false;
  let up = 0, down = 0;
  for (let i = 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    if (d > 0) up++;
    else if (d < 0) down++;
    else return false;
  }
  return up === 0 || down === 0;
}

const round12 = (v) => Number(v.toPrecision(12));

// ── transpose ───────────────────────────────────────────────

const CELL = /^\s*["']?([A-Za-z_]*)\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*["']?\s*$/;
const isNumericCell = (c) => /^\s*["']?[-+]?(?:\d+[.,]?\d*|[.,]\d+)(?:[eE][-+]?\d+)?["']?\s*$/.test(c);
const isTextCell = (c) => /\p{L}/u.test(c) && !isNumericCell(c);

/** Header cell of each compiled column (text cells in the data are skipped, as the compiler skips them). */
function headerCells(line, firstRow, sep, nColumns) {
  const cells = String(line).split(sep);
  if (cells.length < MIN_POINTS) return null;
  const row = firstRow ? String(firstRow).split(sep) : null;
  let pos = null;
  if (row && row.length >= 2) {
    const first = row.findIndex((c) => isNumericCell(c));
    if (first >= 0) {
      pos = [];
      for (let k = first; k < row.length; k++) if (!isTextCell(row[k])) pos.push(k);
    }
  }
  return Array.from({ length: nColumns }, (_, k) => cells[pos && pos[k] !== undefined ? pos[k] : k]);
}

function transposeProposal(result) {
  const columns = result.columns || [];
  const cols = dataColumns(columns);
  if (cols.length < MIN_POINTS) return null;
  const nRows = columns[0]?.length || 0;
  const rows = [];
  for (let r = 0; r < nRows; r++) {
    let n = 0;
    for (const c of cols) if (isNum(columns[c][r])) n++;
    if (n >= cols.length / 2) rows.push(r);
  }
  if (!rows.length) return null;
  // In a file with spectra in columns, X is a column that runs
  // monotonically. With spectra in rows, no column does: each one is a
  // single wavelength across the samples.
  if (cols.some((c) => monotonic(columns[c]) && columns[c].filter(isNum).length >= 10)) return null;

  const axes = [];
  // A row of the body that runs monotonically across the columns.
  for (const r of rows.slice(0, 3)) {
    const vals = cols.map((c) => columns[c][r]);
    const fin = vals.filter(isNum);
    if (fin.length >= 0.9 * cols.length && monotonic(vals)) {
      const keep = cols.filter((c) => isNum(columns[c][r]));
      axes.push({ source: 'row', row: r, prefix: '', columns: keep, values: keep.map((c) => columns[c][r]) });
      break;
    }
  }
  // Or the header: numbers, possibly behind a letter prefix (e549.0).
  if (!axes.length) {
    const pre = (result.preamble || []).filter((l) => String(l).trim()).slice(-3).reverse();
    outer: for (const line of pre) {
      for (const sep of [',', ';', '\t']) {
        const cells = headerCells(line, result.firstRow, sep, columns.length);
        if (!cells) continue;
        const groups = new Map();
        for (const c of cols) {
          const m = CELL.exec(cells[c] ?? '');
          if (!m) continue;
          const g = groups.get(m[1]) || { source: 'header', prefix: m[1], columns: [], values: [] };
          g.columns.push(c);
          g.values.push(Number(m[2]));
          groups.set(m[1], g);
        }
        const found = [...groups.values()].filter((g) => g.columns.length >= MIN_POINTS && monotonic(g.values));
        if (found.length) {
          axes.push(...found.sort((a, b) => b.columns.length - a.columns.length));
          break outer;
        }
      }
    }
  }
  if (!axes.length) return null;
  const spectra = rows.filter((r) => !axes.some((a) => a.row === r));
  if (!spectra.length) return null;
  return {
    kind: 'transpose',
    rows: spectra,
    axes: axes.map((a) => ({
      ...a,
      n: a.columns.length,
      from: a.values[0],
      to: a.values[a.values.length - 1],
    })),
  };
}

function applyTranspose(p, result, choice = 0) {
  const columns = result.columns;
  const axis = p.axes[choice] || p.axes[0];
  const labels = result.rowLabels || [];
  const out = [axis.values.slice()];
  const names = {};
  const seen = new Map();
  p.rows.forEach((r, j) => {
    out.push(axis.columns.map((c) => (isNum(columns[c][r]) ? columns[c][r] : null)));
    const base = labels[r] || `row ${r + 1}`;
    const k = (seen.get(base) || 0) + 1;
    seen.set(base, k);
    names[j + 1] = k > 1 ? `${base} (${k})` : base;
  });
  // A label repeated by every row (`ID01 ISS`, `ID01 ISS`) is numbered from its first use.
  for (const [base, k] of seen) if (k > 1) for (const [i, n] of Object.entries(names)) if (n === base) names[i] = `${base} (1)`;
  return {
    columns: out,
    originalIndices: out.map(() => null),
    names,
    note: { key: 'layout.note.transposed', params: { n: p.rows.length, points: axis.n } },
  };
}

// ── header_axis ─────────────────────────────────────────────

const KEYS = {
  start: /^(start|firstx|start_?angle|startposition|start_?position|x_?start)$/i,
  stop: /^(stop|end|lastx|stop_?angle|end_?position|x_?end)$/i,
  step: /^(step|deltax|step_?size|stepwidth|step_?width|increment|x_?step)$/i,
  count: /^(count|npoints|points|npts|n_?points|nb_?points)$/i,
  xunit: /^(xunit|xunits|x_?unit)$/i,
  yunit: /^(yunit|yunits|y_?unit)$/i,
  axis: /^(scan_?axis|xlabel)$/i,
};
const KV = /^[\s*#@$]*([A-Za-z_]+)\s*[=:]\s*(.*?)\s*$/;

function headerKeys(preamble) {
  const out = {};
  for (const line of preamble || []) {
    const m = KV.exec(String(line));
    if (!m) continue;
    for (const [key, re] of Object.entries(KEYS)) {
      if (!re.test(m[1])) continue;
      if (key === 'xunit' || key === 'yunit' || key === 'axis') { out[key] = m[2].replace(/^["']|["']$/g, ''); continue; }
      const v = Number(String(m[2]).split(/[\s,;]+/)[0]);
      if (isNum(v)) out[key] = v; // the last one wins: it is the closest to the data
    }
  }
  return out;
}

function headerAxisProposal(result) {
  const columns = result.columns || [];
  const cols = dataColumns(columns);
  if (!cols.length || cols.length > 16) return null;
  if (cols.some((c) => monotonic(columns[c]) && columns[c].filter(isNum).length >= 10)) return null; // X is already in the body
  const k = headerKeys(result.preamble);
  if (!isNum(k.start)) return null;
  let { step, count } = k;
  if (!isNum(step) && isNum(k.stop) && isNum(count) && count > 1) step = (k.stop - k.start) / (count - 1);
  if (!isNum(step) || step === 0) return null;
  if (!isNum(count) && isNum(k.stop)) count = Math.round((k.stop - k.start) / step) + 1;
  let n = 0;
  for (let r = 0; r < columns[0].length; r++) for (const c of cols) if (isNum(columns[c][r])) n++;
  n += (result.looseRows || []).length * cols.length; // at most
  if (isNum(count) && (n > count + 2 * cols.length || n < 0.9 * count)) return null;
  return {
    kind: 'header_axis',
    start: k.start, step: round12(step), count: isNum(count) ? count : n, values: n, perRow: cols.length,
    xunit: k.xunit || null, yunit: k.yunit || null, axis: k.axis || null,
  };
}

function applyHeaderAxis(p, result) {
  const columns = result.columns;
  const cols = dataColumns(columns);
  // Counts in reading order. A shorter row (the last one, usually) was
  // not read into the columns: its numbers come from the raw line.
  const loose = new Map((result.looseRows || []).map((l) => [l.row, l.content]));
  const y = [];
  const rows = Math.max(columns[0].length, ...[...loose.keys()].map((r) => r + 1));
  for (let r = 0; r < rows; r++) {
    if (loose.has(r)) {
      for (const m of loose.get(r).matchAll(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)) y.push(Number(m[0]));
      continue;
    }
    for (const c of cols) if (isNum(columns[c]?.[r])) y.push(columns[c][r]);
  }
  const ys = y.slice(0, p.count);
  const x = ys.map((_, i) => round12(p.start + i * p.step));
  const names = {};
  if (p.xunit || p.axis) names[0] = p.axis && p.xunit ? `${p.axis} (${p.xunit})` : (p.axis || p.xunit);
  if (p.yunit) names[1] = p.yunit;
  return {
    columns: [x, ys],
    originalIndices: [null, null],
    names,
    note: { key: 'layout.note.header_axis', params: { n: ys.length, count: p.count } },
  };
}

// ── xy_pairs ────────────────────────────────────────────────

function sameOnShared(a, b) {
  const n = Math.min(a.length, b.length);
  let shared = 0;
  for (let i = 0; i < n; i++) {
    if (!isNum(a[i]) || !isNum(b[i])) continue;
    if (a[i] !== b[i]) return false;
    shared++;
  }
  return shared >= 3;
}

function range(values) {
  const v = values.filter(isNum);
  return [Math.min(...v), Math.max(...v)];
}

function pairedHeader(preamble, pairs) {
  for (const line of (preamble || []).slice(-4)) {
    for (const sep of [',', ';', '\t']) {
      const cells = String(line).split(sep).map((c) => c.trim().replace(/^(["'])(.*)\1$/, '$2'));
      const first = cells[pairs[0][0]];
      if (first && /\p{L}/u.test(first) && pairs.every(([x]) => cells[x] === first)) return true;
    }
  }
  return false;
}

function pairsProposal(result) {
  const columns = result.columns || [];
  const cols = dataColumns(columns);
  if (cols.length < 4 || cols.length % 2) return null;
  const pairs = [];
  for (let i = 0; i < cols.length; i += 2) pairs.push([cols[i], cols[i + 1]]);
  if (!pairs.every(([x]) => monotonic(columns[x]) && columns[x].filter(isNum).length >= 10)) return null;
  // Evidence that these are x/y pairs: a header line gives every x column
  // the same name (`Wavelength (nm),Abs,Wavelength (nm),Abs`), or most y
  // columns turn somewhere, as spectra do, unlike a table of monotonic
  // quantities.
  const named = pairedHeader(result.preamble, pairs);
  if (!named && pairs.filter(([, y]) => monotonic(columns[y])).length > pairs.length / 2) return null;
  const [lo0, hi0] = range(columns[pairs[0][0]]);
  for (const [x] of pairs) {
    const [lo, hi] = range(columns[x]);
    const overlap = Math.min(hi, hi0) - Math.max(lo, lo0);
    if (overlap < 0.5 * Math.min(hi - lo, hi0 - lo0)) return null;
  }
  const ref = pairs.reduce((best, p, i) => (columns[p[0]].filter(isNum).length > columns[pairs[best][0]].filter(isNum).length ? i : best), 0);
  const exact = pairs.every(([x]) => x === pairs[ref][0] || sameOnShared(columns[x], columns[pairs[ref][0]]));
  // Every X equal to the others is a plain duplicate: deduplicateColumns handles it.
  const identical = pairs.every(([x]) => {
    const a = columns[x], b = columns[pairs[0][0]];
    return a.length === b.length && a.every((v, i) => v === b[i] || (!isNum(v) && !isNum(b[i])));
  });
  if (identical) return null;
  return { kind: 'xy_pairs', pairs, ref, sameGrid: exact, n: pairs.length };
}

function interpolateOnto(xs, ys, grid) {
  const pts = xs.map((x, i) => [x, ys[i]]).filter(([a, b]) => isNum(a) && isNum(b)).sort((a, b) => a[0] - b[0]);
  const exact = new Map(pts.map(([a, b]) => [a, b]));
  return grid.map((x) => {
    if (!isNum(x)) return null;
    if (exact.has(x)) return exact.get(x);
    if (pts.length < 2 || x < pts[0][0] || x > pts[pts.length - 1][0]) return null;
    let a = 0, b = pts.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] <= x) a = m; else b = m; }
    const [x0, y0] = pts[a], [x1, y1] = pts[b];
    return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  });
}

function applyPairs(p, result) {
  const columns = result.columns;
  const [rx] = p.pairs[p.ref];
  const grid = columns[rx].filter(isNum);
  const out = [grid];
  const originalIndices = [rx];
  for (const [x, y] of p.pairs) {
    out.push(interpolateOnto(columns[x], columns[y], grid));
    originalIndices.push(y);
  }
  return {
    columns: out,
    originalIndices,
    // The x column of each pair: some exports write the sample name
    // above it, and a generic `Abs` above the y.
    pairIndices: [null, ...p.pairs.map(([x]) => x)],
    names: {},
    note: { key: p.sameGrid ? 'layout.note.pairs_copied' : 'layout.note.pairs_interpolated', params: { n: p.n } },
  };
}

// ── public API ──────────────────────────────────────────────

/**
 * Shapes that need one more step, most specific first. At most one
 * proposal per file: a transposed file is not also read as pairs.
 * @param {object} result  compile() result (columns, preamble, firstRow, rowLabels)
 */
export function detectLayouts(result) {
  if (!result?.columns?.length) return [];
  const t = transposeProposal(result);
  if (t) return [t];
  const h = headerAxisProposal(result);
  if (h) return [h];
  const p = pairsProposal(result);
  if (p) return [p];
  return [];
}

/**
 * The table for a proposal. `choice` picks the axis of a transposed file
 * (index into proposal.axes).
 */
export function applyLayout(proposal, result, choice = 0) {
  if (proposal.kind === 'transpose') return applyTranspose(proposal, result, choice);
  if (proposal.kind === 'header_axis') return applyHeaderAxis(proposal, result);
  if (proposal.kind === 'xy_pairs') return applyPairs(proposal, result);
  throw new Error(`unknown layout: ${proposal.kind}`);
}

/**
 * Names for the new table: the header names of the compiled columns it
 * comes from, then the layout's own. A name repeated across series
 * (`Abs`, `Abs`…) gives way to the one above the pair's x column.
 * @param {Function} guess  guessColumnNames (services/seriesTimes.js)
 */
export function layoutNames(table, result, guess) {
  const byIndex = (idx) => guess(result.preamble || [], idx.map((i) => i ?? -1), result.firstRow) || {};
  const names = byIndex(table.originalIndices);
  if (table.pairIndices) {
    const alt = byIndex(table.pairIndices);
    const count = {};
    for (let i = 1; i < table.columns.length; i++) if (names[i]) count[names[i]] = (count[names[i]] || 0) + 1;
    for (let i = 1; i < table.columns.length; i++) {
      if (alt[i] && (!names[i] || count[names[i]] > 1)) names[i] = alt[i];
    }
  }
  return { ...names, ...table.names };
}

/** The question for the ask modal (src/ui/askModal.js), proposed answer first. */
export function layoutQuestion(p) {
  const keep = { value: 'keep', key: 'layout.opt.keep' };
  if (p.kind === 'transpose') {
    const options = p.axes.map((a, i) => ({
      value: `axis:${i}`,
      key: a.prefix ? 'layout.opt.transpose_prefixed' : 'layout.opt.transpose',
      params: { from: a.from, to: a.to, n: a.n, prefix: a.prefix },
    }));
    return { id: 'layout', key: 'layout.q.transpose', params: { rows: p.rows.length, points: p.axes[0].n }, options: [...options, keep], default: 'axis:0' };
  }
  if (p.kind === 'header_axis') {
    return {
      id: 'layout', key: 'layout.q.header_axis',
      params: { start: p.start, step: p.step, count: p.count, perRow: p.perRow },
      options: [{ value: 'apply', key: 'layout.opt.header_axis' }, keep], default: 'apply',
    };
  }
  return {
    id: 'layout', key: 'layout.q.pairs', params: { n: p.n },
    options: [{ value: 'apply', key: p.sameGrid ? 'layout.opt.pairs_same' : 'layout.opt.pairs_interpolate' }, keep],
    default: 'apply',
  };
}

/** The choice index for an answer ('axis:1' → 1; 'apply' → 0), or null for 'keep'. */
export function layoutChoice(answer) {
  if (answer == null || answer === 'keep') return null;
  const m = /^axis:(\d+)$/.exec(String(answer));
  return m ? Number(m[1]) : 0;
}
