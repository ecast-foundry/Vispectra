// ============================================================
// VISPECTRA — MAIN ORCHESTRATOR (v5.7)
// ============================================================

import { readFile } from './compiler/00_reading.js';
import { readDates } from './compiler/dates.js';
import { sample, proseLike } from './compiler/01_sampling.js';
import { detectTrailingCommaPolicy } from './compiler/01b_trailing_comma.js';
import { lex } from './compiler/02_lexer.js';
import { buildIR } from './compiler/03_ir.js';
import { buildCanon } from './compiler/04_canon.js';
import { detectAmbiguities } from './compiler/04b_disambiguation.js';
import { buildBlockCanon } from './compiler/04c_block_canon.js';
import { fixCanon } from './compiler/05_fixation.js';
import { parseLine } from './compiler/06_parser.js';
import { verify } from './compiler/07_semantics.js';
import { createColumns, inject } from './compiler/08_codegen.js';
import { createLog } from './compiler/09_diagnostics.js';
import { tokenize } from './compiler/tokenizer.js';
import { isJcamp, parseJcamp, toTable } from './formats/jcamp.js';
import { isVamas, parseVamas } from './formats/vamas.js';
import { sheetToTable } from './formats/xlsx.js';
import { initDesktop } from './desktop.js';

const DEFAULT_MAX_FAILURE_RATIO = 0.20;

export async function compile(file, options = {}) {
  const hold = {};
  const r = await compileOnce(file, options, hold);
  // A first column of dates or times, read as seconds (compiler/dates.js).
  return hold.datetime && r.columns ? { ...r, datetime: hold.datetime } : r;
}

async function compileOnce(file, options, hold) {
  const {
    resolutions: userResolutions = undefined,
    // How to read commas the file leaves open (a recipe's data.commas):
    // 'decimal' | 'thousands' | 'separator'. Only for blocks that would be asked.
    commas: commaChoice = null,
    maxFailureRatio = DEFAULT_MAX_FAILURE_RATIO,
  } = options;

  const log = createLog();
  const diagnostics = [];

  const collect = (diags, context = {}) => {
    for (const d of diags) {
      const merged = { ...d, params: { ...context, ...d.params } };
      log.add(merged);
      diagnostics.push(merged);
    }
  };

  // --- Phase 00 ---
  const read = await readFile(file);
  const { sheet, decoded, diagnostics: d00 } = read;
  let { text } = read;
  collect(d00, { phase: '00_reading', fileName: file.name });

  // An Excel sheet says what each cell is: decoded, not inferred.
  if (sheet) return compileSheet(sheet, log, diagnostics);
  // So does an instrument's binary file read by its format (SPC, SPA, OPUS, Shimadzu).
  if (decoded) return compileSeries(decoded.series, decoded.diagnostics, decoded.format, collect, file, log, diagnostics);

  // Not a table of text (an old .xls, an image, an instrument's binary
  // format…): the reading diagnostics say what it was.
  if (text === null) {
    return finalize({
      status: 'failed', columns: null, segments: [], ambiguities: null,
      body: { start: 0, end: 0 }, log, diagnostics,
    });
  }

  // JCAMP-DX is a published standard: decoded by it, not inferred.
  if (isJcamp(text)) return compileJcamp(text, collect, file, log, diagnostics);
  // So is VAMAS (ISO 14976, XPS and other surface analyses).
  if (isVamas(text)) {
    const { series, diagnostics: dv } = parseVamas(text);
    return compileSeries(series, dv, 'vamas', collect, file, log, diagnostics);
  }

  // Dates or times in the first column: numbers before the compiler reads them.
  const dates = readDates(text);
  if (dates) {
    text = dates.text;
    hold.datetime = dates.meta;
    collect(dates.diagnostics, { phase: '00b_dates', fileName: file.name });
  }

  // --- Phase 01 ---
  const { lines: rawLines, centralBlock, sample: sampleIndices, diagnostics: d01 } = sample(text);
  collect(d01, { phase: '01_sampling', fileName: file.name });

  // --- Phase 01b: Trailing comma policy ---
  const { lines, policy: trailingPolicy, diagnostics: d01b } = detectTrailingCommaPolicy(rawLines, centralBlock);
  collect(d01b, { phase: '01b_trailing_comma', fileName: file.name });

  // --- Phases 02 + 03 ---
  // Prose with numbers in it never gives the shape of a row (R118).
  const structures = sampleIndices.filter((idx) => !proseLike(lines[idx].content)).map((idx) => ({
    index: idx,
    structure: lex(lines[idx].content).structure,
  }));
  const ir = buildIR(structures);
  collect(ir.diagnostics, { phase: '03_ir', fileName: file.name });

  // --- Phase 04 ---
  const { canonLiteral, body, blocks, diagnostics: d04 } = buildCanon(ir, lines, centralBlock);
  collect(d04, { phase: '04_canon', fileName: file.name });

  if (body.end <= body.start) {
    return finalize({
      status: 'failed', columns: null, segments: [],
      ambiguities: null, body, canonLiteral, numColumns: null,
      failedRows: 0, totalRows: 0, log, diagnostics,
    });
  }

  // --- Phase 04b ---
  const {
    blocks: enrichedBlocks,
    hasAmbiguity,
    diagnostics: d04b,
  } = detectAmbiguities(blocks, lines);
  collect(d04b, { phase: '04b_disambiguation', fileName: file.name });

  // --- Resolve ambiguities ---
  let chosen = selectResolutions(enrichedBlocks, userResolutions, hasAmbiguity, commaChoice);

  if (chosen === 'NEEDS_DECISION') {
    const ambiguities = buildAmbiguitiesReport(enrichedBlocks, lines);

    if (ambiguities.blocks.length === 0) {
      chosen = new Map();
      for (const b of enrichedBlocks) chosen.set(b.pattern, defaultResolutionFor(b));
    } else {
      return finalize({
        status: 'needs_disambiguation', columns: null, segments: [],
        ambiguities,
        body, canonLiteral, numColumns: null,
        failedRows: 0, totalRows: body.end - body.start, log, diagnostics,
      });
    }
  }

  // --- Phases 04c + 05 (per block) ---
  const plans = [];
  let maxNumColumns = 0;
  // R116: rows with an empty cell ('v') do not decide the columns; they are
  // read with the main block's plan, cell by cell (below). Only a file made
  // of nothing else is read by them.
  const shaped = enrichedBlocks.filter((b) => !b.pattern.includes('v'));
  const gapped = shaped.length ? enrichedBlocks.filter((b) => b.pattern.includes('v')) : [];
  const ownBlocks = shaped.length ? shaped : enrichedBlocks;

  for (const block of ownBlocks) {
    const resolution = chosen.get(block.pattern);
    const blockCanon = buildBlockCanon(block, lines, resolution);
    if (!blockCanon.canon) continue;
    const fixed = fixCanon(blockCanon, resolution, block.pattern);
    if (!fixed.plan) continue;
    if (fixed.plan.numColumns > maxNumColumns) maxNumColumns = fixed.plan.numColumns;
  }

  if (maxNumColumns === 0) {
    return finalize({
      status: 'failed', columns: null, segments: [],
      ambiguities: null, body, canonLiteral, numColumns: 0,
      failedRows: 0, totalRows: body.end - body.start, log, diagnostics,
    });
  }

  const numColumns = maxNumColumns;

  // R109: dominant block = most rows, tiebreak by column count.
  // Needed so a wide-but-short header does not steal dominance from the
  // real data block, and so equal-row-count blocks still pick the wider.
  let biggestBlock = null;
  let biggestBlockCols = 0;
  for (const block of ownBlocks) {
    const resolution = chosen.get(block.pattern);
    const blockCanon = buildBlockCanon(block, lines, resolution);
    if (!blockCanon.canon) continue;
    const fixed = fixCanon(blockCanon, resolution, block.pattern);
    if (!fixed.plan) continue;
    const cols = fixed.plan.numColumns;
    const rows = block.instances.length;
    if (!biggestBlock) {
      biggestBlock = block;
      biggestBlockCols = cols;
      continue;
    }
    const currentRows = biggestBlock.instances.length;
    if (rows > currentRows || (rows === currentRows && cols > biggestBlockCols)) {
      biggestBlock = block;
      biggestBlockCols = cols;
    }
  }

  const ignoreSmallerBlocks = (biggestBlockCols === maxNumColumns);

  for (const block of ownBlocks) {
    const resolution = chosen.get(block.pattern);
    const blockCanon = buildBlockCanon(block, lines, resolution);
    collect(blockCanon.diagnostics, { phase: '04c_block_canon', fileName: file.name, pattern: block.pattern });
    if (!blockCanon.canon) continue;
    const fixed = fixCanon(blockCanon, resolution, block.pattern);
    collect(fixed.diagnostics, { phase: '05_fixation', fileName: file.name, pattern: block.pattern });
    if (!fixed.plan) continue;
    if (ignoreSmallerBlocks && fixed.plan.numColumns < maxNumColumns) continue;
    plans.push({ block, plan: fixed.plan, resolution, canon: blockCanon.canon });
  }

  // --- Phases 06 + 07 + 08 ---
  const columns = createColumns(numColumns);
  const lineToPlan = new Map();
  for (const p of plans) {
    for (const idx of p.block.instances) lineToPlan.set(idx, p);
  }
  // R115: a row of numbers with its last cells missing ("3,0.3,",
  // "3\t0.3\t") has the start of the main block's shape. It is read with
  // that block's plan, the missing cells left empty, and said; before, it
  // formed a block of its own that was left out, and the whole row was lost.
  const main = plans.find((p) => p.block === biggestBlock) || plans[0];
  const shortRows = [];
  const gapRows = [];
  if (main) {
    for (const block of ownBlocks) {
      if (plans.some((p) => p.block === block)) continue;
      // A whole other table is not a row cut short: at most half as many rows.
      if (block.instances.length * 2 > main.block.instances.length) continue;
      const P = block.pattern;
      const next = main.plan.pattern[P.length];
      if (!/[,|]/.test(P) || !main.plan.pattern.startsWith(P) || (next !== ',' && next !== '|')) continue;
      const k = (P.match(/,/g) || []).length;
      const plan = { ...main.plan, pattern: P, commaRoles: main.plan.commaRoles.slice(0, k), short: true };
      for (const idx of block.instances) {
        if (hasWords(lines[idx].content)) continue;
        lineToPlan.set(idx, { ...main, plan, short: true });
        shortRows.push(idx);
      }
    }
    // R116: rows with empty cells, read cell by cell against the main
    // block: an empty cell stands for one whole cell of it, with its commas.
    for (const block of gapped) {
      const fit = alignCells(block.pattern, main.plan.pattern, main.plan.commaRoles);
      if (!fit) continue;
      const plan = { ...main.plan, pattern: block.pattern, commaRoles: fit.roles, short: fit.short };
      for (const idx of block.instances) {
        if (hasWords(lines[idx].content)) continue;
        lineToPlan.set(idx, { ...main, plan, short: true });
        gapRows.push(idx);
      }
    }
    // R119: a row that starts with commas and no label (",,,0.22,0.5")
    // starts with empty cells. R13 drops leading commas so a label reads
    // like the others ("p0A1,4.0"); with no label they are cells, and the
    // row is read against the main block with them empty. Such rows right
    // above or below the body belong to it too (a second table beside the
    // first that starts earlier or ends later).
    const fitRow = (i) => {
      if (hasWords(lines[i].content)) return null;
      const lead = lines[i].content.match(/^\s*(,+)/);
      const struct = lex(lines[i].content).structure.replace(/[nz]/g, '_');
      if (!struct || (!lead && !/[v,]/.test(struct))) return null;
      const pattern = (lead ? 'v,'.repeat(lead[1].length) : '') + struct;
      const fit = alignCells(pattern, main.plan.pattern, main.plan.commaRoles);
      // Cut short with nothing marking its empty cells, it may be another
      // table: that is R115's to judge (at most half the main block).
      if (fit && fit.short && !lead && !/v|,,|,$/.test(struct)) return null;
      return fit ? { ...main, plan: { ...main.plan, pattern, commaRoles: fit.roles, short: fit.short, keepLeading: !!lead }, short: true } : null;
    };
    const take = (i) => { const f = fitRow(i); if (f) { lineToPlan.set(i, f); gapRows.push(i); } return !!f; };
    for (let i = body.start; i < body.end; i++) if (!lineToPlan.has(i)) take(i);
    while (body.start > 0 && !indexHeader(lines[body.start - 1].content) && take(body.start - 1)) body.start--;
    while (body.end < lines.length && take(body.end)) body.end++;
  }

  const segments = [];
  let currentSegment = null;
  let failedRows = 0;
  const totalRows = body.end - body.start;

  for (let i = body.start; i < body.end; i++) {
    const p = lineToPlan.get(i);
    if (!p) { pushNullRow(columns); continue; }

    const parsed = parseLine(lines[i], p.plan);
    collect(parsed.diagnostics, { phase: '06_parser', fileName: file.name, index: i });

    if (!parsed.ok) {
      failedRows++;
      pushNullRow(columns);
      collect([{ severity: 'info', code: 'ROW_SKIPPED', params: { index: i, reason: parsed.diagnostics[0]?.code ?? 'PARSE_FAILED' } }], { phase: 'main', fileName: file.name });
      continue;
    }

    if (p.short) while (parsed.values.length < numColumns) parsed.values.push(null);
    const verified = verify(parsed, p.short ? main.plan : p.plan);
    collect(verified.diagnostics, { phase: '07_semantics', fileName: file.name, index: i });

    if (!verified.ok) {
      failedRows++;
      pushNullRow(columns);
      collect([{ severity: 'info', code: 'ROW_SKIPPED', params: { index: i, reason: verified.diagnostics[0]?.code ?? 'VERIFY_FAILED' } }], { phase: 'main', fileName: file.name });
      continue;
    }

    const finalValues = [...verified.values];
    while (finalValues.length < numColumns) finalValues.push(null);
    inject(finalValues, columns);

    if (!currentSegment || currentSegment.pattern !== p.block.pattern) {
      if (currentSegment) segments.push(currentSegment);
      currentSegment = {
        startRow: i, endRow: i + 1,
        pattern: p.block.pattern,
        resolution: [...p.resolution.commas],
        canon: p.canon, isException: false,
      };
    } else {
      currentSegment.endRow = i + 1;
    }
  }
  if (currentSegment) segments.push(currentSegment);
  markExceptions(segments);
  if (gapRows.length) {
    const written = [...new Set(gapRows.flatMap((i) => tokenize(lines[i].content).filter((t) => t.type === 'gap' && t.written).map((t) => t.raw)))];
    collect([{ severity: 'info', code: 'CELLS_EMPTY', params: { n: gapRows.length, index: Math.min(...gapRows), written: written.join(' ') } }], { phase: 'main', fileName: file.name });
  }
  if (shortRows.length) {
    collect([{ severity: 'warn', code: 'ROWS_SHORT', params: { n: shortRows.length, index: Math.min(...shortRows), expected: numColumns } }], { phase: 'main', fileName: file.name });
  }
  // Rows of numbers inside the data that no block read: said, and the file
  // is 'partial', never 'ok' (they do not count as failed rows: the rest is
  // read as before).
  const lost = [];
  for (let i = body.start; i < body.end; i++) {
    if (!lineToPlan.has(i) && /\d/.test(lines[i].content) && !hasWords(lines[i].content)) lost.push(i);
  }
  // And rows of numbers right against the body, above or below it, that
  // it did not take in (another shape of the same table).
  // Not a lone number (the last of k counts per row, read by the layout
  // step from looseRows), nor a header of whole numbers that go up
  // (column numbers, or the wavelengths of spectra in rows).
  const numeric = (i) => lex(lines[i].content).structure !== '' && !hasWords(lines[i].content);
  const counted = (i) => tokenize(lines[i].content).filter((t) => t.type === 'number').length >= 2 && !(i < body.start && indexHeader(lines[i].content));
  for (let i = body.start - 1; i >= 0 && numeric(i); i--) if (counted(i)) lost.push(i);
  for (let i = body.end; i < lines.length && numeric(i); i++) if (counted(i)) lost.push(i);
  lost.sort((a, b) => a - b);
  if (lost.length) {
    collect([{ severity: 'warn', code: 'ROWS_LEFT_OUT', params: { n: lost.length, index: lost[0], example: lines[lost[0]].content.trim().slice(0, 60) } }], { phase: 'main', fileName: file.name });
  }

  const failureRatio = totalRows > 0 ? failedRows / totalRows : 0;
  let status;
  if (failureRatio === 0) status = lost.length ? 'partial' : 'ok';
  else if (failureRatio <= maxFailureRatio) status = 'partial';
  else status = 'failed';

  return finalize({
    status,
    columns: status === 'failed' ? null : columns,
    segments,
    ambiguities: null,
    body, canonLiteral, numColumns,
    failedRows, totalRows, failureRatio,
    log, diagnostics,
    // Lines before the data (titles, column headers): the UI reads
    // suggestions from them, e.g. the time of each spectrum.
    preamble: lines.slice(0, body.start).map((l) => l.content),
    // The first data line: it tells which header cell names which column
    // when the data has text cells (services/seriesTimes.js).
    firstRow: lines[body.start]?.content ?? null,
    // The text before the first number of each row (`p0A1`, `ID01 ISS`),
    // or ''. A file with spectra in rows names them this way
    // (services/layout.js).
    rowLabels: lines.slice(body.start, body.end).map((l) => rowLabel(l.content)),
    // Rows of numbers no block read: inside the body, and the few right
    // after it (a shorter last row of counts, k per row, falls outside).
    // { row, content }, row counted from the body start. At most 50.
    looseRows: looseRows(lines, body, lineToPlan),
  });
}

/** An Excel sheet (formats/xlsx.js) as a compile result. */
function compileSheet(sheet, log, diagnostics) {
  const t = sheetToTable(sheet.rows);
  if (!t) {
    return finalize({ status: 'failed', columns: null, body: { start: 0, end: 0 }, log, diagnostics, format: 'xlsx' });
  }
  const rows = t.body.end - t.body.start;
  return finalize({
    status: 'ok',
    columns: t.columns,
    segments: [{ startRow: t.body.start, endRow: t.body.end, pattern: 'xlsx', resolution: [], canon: 'xlsx', isException: false }],
    body: t.body, numColumns: t.columns.length,
    failedRows: 0, totalRows: rows,
    log, diagnostics,
    preamble: t.preamble, firstRow: t.firstRow, rowLabels: t.rowLabels,
    format: 'xlsx',
  });
}

/**
 * A JCAMP-DX file as a compile result. The header line carries the names
 * (a tab between cells), `units` the units the file declares (suggested,
 * not applied: ADR-0107) and `format` says how it was read.
 */
function compileJcamp(text, collect, file, log, diagnostics) {
  const { series, diagnostics: dj } = parseJcamp(text);
  return compileSeries(series, dj, 'jcamp', collect, file, log, diagnostics);
}

/**
 * Spectra decoded by a format (JCAMP-DX, VAMAS, SPC, SPA, OPUS, Shimadzu) as a compile result: in
 * columns (toTable), with the units they declare. xUnit/yQuantity come
 * already mapped (SPC) or from the file's XUNITS/YUNITS (JCAMP-DX).
 */
function compileSeries(series, dj, format, collect, file, log, diagnostics) {
  const table = toTable(series);
  const odd = implausible(table.columns, table.header);
  if (odd) dj = [...dj, { severity: 'warn', code: 'VALUES_IMPLAUSIBLE', params: odd }];
  const back = series.map((s) => (s.x ? xAgainst(s.x) : 0)).reduce((a, v) => a + v, 0);
  if (back) dj = [...dj, { severity: 'warn', code: 'X_NOT_MONOTONIC', params: { count: back } }];
  // Not-a-number where the file holds numbers: never in an x axis; in a
  // binary format's values neither (JCAMP's "?" is a missing value).
  const holes = series.reduce((a, s) => a + count(s.x, (v) => !Number.isFinite(v)) + (BINARY.has(format) ? count(s.y, (v) => !Number.isFinite(v)) : 0), 0);
  if (holes) dj = [...dj, { severity: 'warn', code: 'VALUES_NOT_NUMBERS', params: { count: holes } }];
  collect(dj, { phase: format, fileName: file.name });
  const rows = table.columns[0]?.length ?? 0;
  const failed = !rows || dj.some((d) => d.severity === 'error');
  // A damaged file read as far as it goes is not 'ok'.
  const damaged = dj.some((d) => DAMAGE.has(d.code));
  collect([{ severity: 'info', code: `${format.toUpperCase()}_READ`, params: { series: series.length, points: rows, layout: table.layout } }], { phase: format, fileName: file.name });
  const first = series[0];
  return finalize({
    status: failed ? 'failed' : damaged ? 'partial' : 'ok',
    columns: failed ? null : table.columns,
    body: { start: 1, end: 1 + rows },
    canonLiteral: '',
    numColumns: table.columns.length,
    totalRows: rows,
    log, diagnostics,
    preamble: [table.header.join('\t')],
    format,
    units: first ? { xUnit: first.xUnit, yQuantity: series.every((s) => s.yQuantity === first.yQuantity) ? first.yQuantity : null, x: first.meta.xUnits ?? first.meta.xType, y: first.meta.yUnits ?? first.meta.yType } : null,
  });
}

const BINARY = new Set(['spc', 'spa', 'opus', 'shimadzu']);
const count = (arr, f) => (arr ? Array.prototype.reduce.call(arr, (a, v) => a + (f(v) ? 1 : 0), 0) : 0);
const DAMAGE = new Set(['VALUES_NOT_NUMBERS', 'SPC_TRUNCATED', 'SHIMADZU_TRUNCATED', 'FILE_TRUNCATED', 'VALUES_IMPLAUSIBLE', 'JCAMP_X_CHECK_FAILED', 'X_NOT_MONOTONIC']);

/**
 * Numbers no instrument writes, in a file read by its format: bytes read
 * as numbers where the file is damaged. Beyond 1e30, nonzero below 1e-30,
 * or (relative) 10⁸ times the column's 99th percentile. Said, not changed.
 * Text files get the absolute bounds only (1e37 is VAMAS's "no value").
 * → { column, count, example } for the worst column, or null.
 */
export function implausible(columns, header = [], { relative = true } = {}) {
  let worst = null;
  columns.forEach((col, j) => {
    const mags = [];
    for (const v of col) if (v !== null && Number.isFinite(v) && v !== 0) mags.push(Math.abs(v));
    if (!mags.length && col.every((v) => v === null || Number.isFinite(v))) return;
    // The percentile needs a few values; the absolute bounds do not.
    const sorted = [...mags].sort((a, b) => a - b);
    const p99 = mags.length >= 3 ? sorted[Math.min(sorted.length - 1, Math.floor(0.99 * sorted.length))] : Infinity;
    const bad = col.filter((v) => v !== null && (!Number.isFinite(v) || (v !== 0 && (Math.abs(v) > 1e30 || Math.abs(v) < 1e-30 || (relative && Math.abs(v) > 1e8 * p99)))));
    if (bad.length && (!worst || bad.length > worst.count)) {
      worst = { column: header[j] ?? `${j + 1}`, count: bad.length, example: Number(bad[0]).toPrecision(3) };
    }
  });
  return worst;
}

/**
 * Steps of an instrument's x axis that go against its direction, stand
 * still, or jump a thousand typical steps: a few are damage (a value
 * flipped, a block zeroed); a
 * sweep that comes back (a voltammogram) turns about half, and is not
 * counted. → how many, or 0.
 */
export function xAgainst(x) {
  const d = [];
  for (let i = 1; i < x.length; i++) if (Number.isFinite(x[i]) && Number.isFinite(x[i - 1])) d.push(x[i] - x[i - 1]);
  if (d.length < 3) return 0;
  const sorted = [...d].sort((a, b) => a - b);
  const mid = sorted[Math.floor(d.length / 2)];
  const dir = Math.sign(mid);
  if (!dir) return 0;
  // Against the direction, standing still, or a jump a thousand typical
  // steps long (an axis that falls to zero where the file was cut).
  const bad = d.filter((v) => Math.sign(v) !== dir || Math.abs(v) > 1000 * Math.abs(mid)).length;
  return bad <= 0.2 * d.length ? bad : 0;
}

function finalize(partial) {
  // A text file: the absolute bounds (implausible) also apply.
  if ((partial.format ?? 'text') === 'text' && partial.columns && partial.status !== 'failed') {
    const odd = implausible(partial.columns, [], { relative: false });
    if (odd) {
      const d = { severity: 'warn', code: 'VALUES_IMPLAUSIBLE', params: { phase: '07_semantics', ...odd } };
      partial.log?.add(d);
      partial.diagnostics.push(d);
      if (partial.status === 'ok') partial.status = 'partial';
    }
  }
  return {
    status: partial.status,
    columns: partial.columns,
    segments: partial.segments ?? [],
    ambiguities: partial.ambiguities ?? null,
    body: partial.body,
    canonLiteral: partial.canonLiteral ?? '',
    numColumns: partial.numColumns ?? null,
    failedRows: partial.failedRows ?? 0,
    totalRows: partial.totalRows ?? 0,
    failureRatio: partial.failureRatio ?? 0,
    log: partial.log,
    diagnostics: partial.diagnostics,
    preamble: partial.preamble ?? [],
    firstRow: partial.firstRow ?? null,
    rowLabels: partial.rowLabels ?? [],
    looseRows: partial.looseRows ?? [],
    // How the file was read ('text' by the compiler, 'jcamp' by the
    // standard) and the units it declares, if any.
    format: partial.format ?? 'text',
    units: partial.units ?? null,
  };
}

function looseRows(lines, body, lineToPlan) {
  const out = [];
  for (let i = body.start; i < body.end && out.length < 50; i++) {
    if (!lineToPlan.has(i) && lines[i].content.trim()) out.push({ row: i - body.start, content: lines[i].content });
  }
  for (let i = body.end; i < Math.min(lines.length, body.end + 5); i++) {
    if (!/^[\s\d.,;eE+-]+$/.test(lines[i].content) || !/\d/.test(lines[i].content)) break;
    out.push({ row: i - body.start, content: lines[i].content });
  }
  return out;
}

/**
 * R116: a row pattern with empty cells ('v') against the main block's
 * pattern. The main pattern is cut into cells at its column boundaries
 * ('|', and commas whose role is 'sep'); the row must have, cell by cell,
 * the same cell or a 'v', with the same boundaries. Returns the row's
 * comma roles, and whether it ends early; or null when it does not fit.
 */
function alignCells(row, main, roles) {
  const cells = [];
  let cur = { text: '', roles: [] }, k = 0;
  const bounds = [];
  for (const ch of main) {
    if (ch === '|' || (ch === ',' && roles[k] === 'sep')) {
      if (ch === ',') k++;
      cells.push(cur); bounds.push(ch); cur = { text: '', roles: [] };
    } else {
      if (ch === ',') cur.roles.push(roles[k++]);
      cur.text += ch;
    }
  }
  cells.push(cur);
  const out = [];
  let pos = 0, filled = 0;
  for (let c = 0; c < cells.length; c++) {
    if (pos >= row.length) return filled && c > 1 ? { roles: out, short: true } : null;
    if (row[pos] === 'v') pos++;
    // An empty cell between two commas (",,") stands for any cell.
    else if (c < cells.length - 1 && row[pos] === bounds[c] && bounds[c] === ',') { /* empty */ }
    else if (row.startsWith(cells[c].text, pos)) { out.push(...cells[c].roles); pos += cells[c].text.length; if (cells[c].text) filled++; }
    else return null;
    if (c < cells.length - 1) {
      if (pos >= row.length) return filled && c >= 1 ? { roles: out, short: true } : null;
      if (row[pos] !== bounds[c]) return null;
      if (bounds[c] === ',') out.push('sep');
      pos++;
    }
  }
  return pos === row.length && filled ? { roles: out, short: false } : null;
}

/** A header of whole numbers that go up: column numbers, or the wavelengths of spectra in rows. */
function indexHeader(content) {
  const v = tokenize(content).filter((t) => t.type === 'number').map((t) => t.value);
  return v.length >= 2 && v.every((x, k) => Number.isInteger(x) && (k === 0 || x > v[k - 1]));
}

/**
 * Words between the numbers of a line ("Sample 2", "Vis"): not the
 * letters inside a number (1.2e-5) nor a written missing value (NaN,
 * n/a, R116), which the tokenizer reads apart.
 */
function hasWords(content) {
  return tokenize(content).some((t) => t.type === 'separator' && /\p{L}/u.test(t.raw));
}

/** The label written before the first number of a row, cells joined by a blank. */
function rowLabel(content) {
  if (!/^\s*["']?[\p{L}_]/u.test(content)) return '';
  const words = [];
  for (const tok of tokenize(content)) {
    if (tok.type === 'number') break;
    if (tok.type === 'separator') words.push(tok.raw);
    else words.push(',');
  }
  return words.join('').split(/[,;\t]+/).map((c) => c.trim().replace(/^(["'])(.*)\1$/, '$2')).filter(Boolean).join(' ');
}

function pushNullRow(columns) {
  for (const col of columns) col.push(null);
}

function markExceptions(segments) {
  if (segments.length === 0) return;
  const dominant = segments.reduce((a, b) => b.endRow - b.startRow > a.endRow - a.startRow ? b : a);
  for (const seg of segments) seg.isException = seg !== dominant;
}

function countCommasInPattern(pattern) {
  let n = 0;
  for (const ch of pattern) if (ch === ',') n++;
  return n;
}

function defaultResolutionFor(block) {
  if (block.resolutions.length > 0) {
    const def = block.resolutions.find(r => r.isDefault);
    return def ?? block.resolutions[0];
  }
  return { commas: Array(countCommasInPattern(block.pattern)).fill('sep') };
}

const COMMA_ROLE = { decimal: 'dec', thousands: 'thou', separator: 'sep' };

/** For an asked block, the resolution that reads its open commas as `role` (the others separate). */
function resolutionFor(block, role) {
  const fits = block.resolutions.filter((r) => r.commas.every((c) => c === role || c === 'sep'));
  const count = (r) => r.commas.filter((c) => c === role).length;
  return fits.sort((a, b) => count(b) - count(a))[0] || null;
}

function selectResolutions(blocks, input, hasAmbiguity, commaChoice = null) {
  // A recipe's data.commas answers the question where it can.
  const role = COMMA_ROLE[commaChoice] || null;
  if (role && hasAmbiguity && !(input && typeof input === 'object')) {
    const map = new Map();
    let open = false;
    for (const b of blocks) {
      const r = b.isAmbiguous ? resolutionFor(b, role) : null;
      if (b.isAmbiguous && !r) open = true;
      map.set(b.pattern, r || defaultResolutionFor(b));
    }
    if (!open) return map;
  }
  if (input === 'auto') {
    const map = new Map();
    for (const b of blocks) map.set(b.pattern, defaultResolutionFor(b));
    return map;
  }

  if (input && typeof input === 'object') {
    const map = new Map();
    for (const b of blocks) {
      const userRes = input[b.pattern];
      if (userRes) {
        const match = b.resolutions.find(r => r.id === userRes || (Array.isArray(userRes) && JSON.stringify(r.commas) === JSON.stringify(userRes)));
        map.set(b.pattern, match ?? { commas: userRes });
      } else {
        map.set(b.pattern, defaultResolutionFor(b));
      }
    }
    return map;
  }

  if (hasAmbiguity) return 'NEEDS_DECISION';

  const map = new Map();
  for (const b of blocks) map.set(b.pattern, defaultResolutionFor(b));
  return map;
}

function buildAmbiguitiesReport(blocks, lines) {
  const totalRows = blocks.reduce((sum, b) => sum + b.instances.length, 0);
  const ambiguous = blocks.filter(b => b.isAmbiguous && b.resolutions.length > 0 && (b.instances.length / totalRows) > 0.05);

  return {
    blocks: ambiguous.map(b => {
      const exampleIndex = b.instances[0];
      const exampleText = lines && lines[exampleIndex] ? lines[exampleIndex].content : '';
      return { pattern: b.pattern, instances: b.instances.length, resolutions: b.resolutions, example: exampleText };
    }),
  };
}

// ------------------------------------------------------------
// Bootstrap
// ------------------------------------------------------------

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  const { initUI } = await import('./ui.js');
  const { drawPlot } = await import('./plot/index.js');
  const { translateDOM } = await import('./i18n.js');

  try { translateDOM(); } catch (err) { console.warn('i18n: translateDOM failed (non-fatal):', err); }

  try {
    initUI(
      async (archivo, options = {}) => await compile(archivo, options),
      (processedColumns, xIndex, yIndices) => {
        try { drawPlot(processedColumns, xIndex, yIndices); }
        catch (error) { console.error('Plot failed:', error); }
      }
    );
  } catch (err) {
    console.warn('UI bootstrap failed (non-fatal, compile() still works):', err);
  }
  // Built: the loading screen (index.html) goes.
  document.documentElement.classList.remove('booting');

// In the desktop app: links to other sites open in the system's browser.
initDesktop();

// Installable as an app and usable offline (sw.js). Only on the published
// site: local servers and the desktop app load their files directly.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* the app works without it */ });
}
}
