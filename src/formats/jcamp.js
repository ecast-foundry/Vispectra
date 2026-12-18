// ============================================================
// FORMATS — JCAMP-DX (IUPAC, versions 4.24 to 6.0)
// ============================================================
// JCAMP-DX is a published standard, not a layout to infer: a file that
// starts with `##TITLE=` and declares `##JCAMP-DX=` is decoded by the
// standard instead of by the compiler, which would read a compressed
// line such as `65535b020M4j96r2Jj03` as text.
//
// Read:
//   ##XYDATA=(X++(Y..Y))     one abscissa per line, then ordinates, in
//                            AFFN (plain numbers) or ASDF: SQZ, DIF, DUP
//                            and `?` (missing). With DIF, the last
//                            ordinate of a line is repeated at the start
//                            of the next one (Y check); it is dropped
//                            and compared.
//   ##XYPOINTS=(XY..XY), ##PEAK TABLE=(XY..XY), (XYW..XYW), (XYM..XYM)
//   ##NTUPLES (one dimension): each ##PAGE with a ##DATA TABLE is one
//                            series (an NMR spectrum's real and
//                            imaginary parts), with ##FACTOR, ##FIRST,
//                            ##LAST and ##VAR_DIM per symbol.
//   Blocks: every ##TITLE= … ##END= with data is a series; LINK blocks
//   (##BLOCKS=) only hold others. `$$` starts a comment.
// Not read: two-dimensional NTUPLES (2D NMR, `(F2++(Y..Y))` with an F1
//   per page): the file is refused with JCAMP_2D_UNSUPPORTED.
//
// Output (parseJcamp): { series: [{ name, x, y, xLabel, yLabel, kind,
//   meta }], diagnostics }. kind is 'continuous' or 'peaks'.
// toTable(series) puts them in columns for the app (see main.js).
// encodeJcamp writes one spectrum in DIFDUP: the examples generator and
// the tests use it.
// ============================================================

const SQZ = { '@': 0, A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, I: 9, a: -1, b: -2, c: -3, d: -4, e: -5, f: -6, g: -7, h: -8, i: -9 };
const DIF = { '%': 0, J: 1, K: 2, L: 3, M: 4, N: 5, O: 6, P: 7, Q: 8, R: 9, j: -1, k: -2, l: -3, m: -4, n: -5, o: -6, p: -7, q: -8, r: -9 };
const DUP = { S: 1, T: 2, U: 3, V: 4, W: 5, X: 6, Y: 7, Z: 8, s: 9 };
// Characters that only appear in compressed (ASDF) lines. E and e are
// left out: in a plain line they are the exponent of a number.
const ASDF_ONLY = /[@A-DF-Ia-df-i%J-Rj-rS-Zs?]/;

/** True when the text is a JCAMP-DX file. */
export function isJcamp(text) {
  const head = String(text).slice(0, 4096);
  return /^\s*##TITLE\s*=/m.test(head) && /^\s*##JCAMP-?DX\s*=/im.test(head);
}

/** `##DATA TABLE` → DATATABLE; `##.OBSERVE FREQUENCY` → .OBSERVEFREQUENCY. */
const normLabel = (l) => l.toUpperCase().replace(/[\s\-/_]/g, '');
const stripComment = (s) => {
  const i = s.indexOf('$$');
  return i < 0 ? s : s.slice(0, i);
};
const num = (s) => {
  const t = String(s ?? '').trim();
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
};
const list = (s) => String(s ?? '').split(',').map((c) => c.trim());

// ── Data lines ──────────────────────────────────────────────

const AFFN = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[Ee][-+]?\d+)?/;

/**
 * Tokens of one data line: { kind: 'affn'|'sqz'|'dif'|'dup'|'missing', value }.
 * DUP carries the count; DIF the difference.
 */
export function tokenizeData(line, compressed = null) {
  const s = stripComment(line);
  if (compressed === null) compressed = ASDF_ONLY.test(s);
  const out = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === '\t' || ch === ',' || ch === ';') { i++; continue; }
    if (ch === '?') { out.push({ kind: 'missing', value: NaN }); i++; continue; }
    const digits = () => {
      let j = i + 1;
      while (j < s.length && /[\d.]/.test(s[j])) j++;
      const text = s.slice(i + 1, j);
      i = j;
      return text;
    };
    // An E that starts a token is SQZ (+5); inside a number it is the
    // exponent, read below, unless the table is compressed.
    if (ch in SQZ) {
      const d = SQZ[ch];
      const rest = digits();
      out.push({ kind: 'sqz', value: Number(`${d < 0 ? '-' : ''}${Math.abs(d)}${rest}`) });
      continue;
    }
    if (ch in DIF) {
      const d = DIF[ch];
      const rest = digits();
      out.push({ kind: 'dif', value: Number(`${d < 0 ? '-' : ''}${Math.abs(d)}${rest}`) });
      continue;
    }
    if (ch in DUP) {
      const d = DUP[ch];
      const rest = digits();
      out.push({ kind: 'dup', value: Number(`${d}${rest}`) });
      continue;
    }
    // AFFN: a sign also separates (`1.2-3.4` is two numbers). In a
    // compressed line an E is SQZ, never an exponent.
    const m = AFFN.exec(s.slice(i));
    if (m) {
      let text = m[0];
      if (compressed) text = text.replace(/[Ee].*$/, '');
      out.push({ kind: 'affn', value: Number(text) });
      i += text.length;
      continue;
    }
    i++; // anything else is noise between values
  }
  return out;
}

/**
 * Decodes the lines of an (X++(Y..Y)) table.
 * @returns {{ rows: Array<{x0:number, y:number[]}>, checks: number, checkFailures: number }}
 */
export function decodeXppYY(lines) {
  // Compressed or plain is decided for the whole table: a line made only
  // of digits and E's is still SQZ when the others are compressed.
  const compressed = lines.some((l) => ASDF_ONLY.test(stripComment(l)));
  const rows = [];
  let prev = null;          // last ordinate written
  let lastDif = null;       // the last DIF, for a DUP that follows it
  let endsInDif = false;    // the previous line ended in DIF form (Y check)
  let checks = 0, checkFailures = 0;
  for (const line of lines) {
    const toks = tokenizeData(line, compressed);
    if (!toks.length) continue;
    const [first, ...rest] = toks;
    const ys = [];
    let lastKind = null;
    for (const t of rest) {
      if (t.kind === 'affn' || t.kind === 'sqz') {
        prev = t.value; ys.push(prev); lastKind = 'abs'; lastDif = null;
      } else if (t.kind === 'missing') {
        prev = NaN; ys.push(NaN); lastKind = 'abs'; lastDif = null;
      } else if (t.kind === 'dif') {
        prev = (prev ?? 0) + t.value; ys.push(prev); lastKind = 'dif'; lastDif = t.value;
      } else if (t.kind === 'dup') {
        for (let k = 1; k < t.value; k++) {
          prev = lastDif === null ? prev : prev + lastDif;
          ys.push(prev);
        }
      }
    }
    // The Y check: after a line in DIF form, the first ordinate repeats
    // the last one of that line.
    // The line's abscissa is then that repeated point's (check: true).
    let check = false;
    if (endsInDif && rows.length && ys.length) {
      const before = rows[rows.length - 1].y.at(-1);
      checks++;
      if (!(Math.abs(ys[0] - before) <= 1e-9 * Math.max(1, Math.abs(before)))) checkFailures++;
      ys.shift();
      check = true;
    }
    endsInDif = lastKind === 'dif';
    rows.push({ x0: first.value, y: ys, check });
  }
  return { rows, checks, checkFailures };
}

/** All numbers of an (XY..XY) table, in order, grouped by `width` (2 for XY, 3 for XYW). */
function decodeXYXY(lines, width) {
  const vals = [];
  for (const line of lines) for (const t of tokenizeData(line)) vals.push(t.kind === 'missing' ? NaN : t.value);
  const out = [];
  for (let i = 0; i + width - 1 < vals.length; i += width) out.push(vals.slice(i, i + width));
  return out;
}

// ── Blocks ──────────────────────────────────────────────────

/** Labeled records and data tables of each block, in order. */
function readBlocks(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  const stack = [];
  let cur = null;
  let data = null; // { label, value, lines }
  const closeData = () => {
    if (data && cur) cur.tables.push(data);
    data = null;
  };
  for (const raw of lines) {
    const line = raw.replace(/^\s+/, '');
    if (line.startsWith('$$')) continue;
    const m = /^##([^=]*)=(.*)$/.exec(line);
    if (!m) {
      if (data) data.lines.push(raw);
      else if (cur && cur.last) cur.ldr[cur.last] += `\n${stripComment(raw).trim()}`;
      continue;
    }
    closeData();
    const label = normLabel(m[1]);
    const value = stripComment(m[2]).trim();
    if (label === 'TITLE') {
      cur = { ldr: {}, tables: [], pages: [], last: null, parent: stack.at(-1) || null };
      stack.push(cur);
      blocks.push(cur);
    }
    if (!cur) continue;
    if (label === 'END') { stack.pop(); cur = stack.at(-1) || null; continue; }
    if (label === 'PAGE') { cur.pages.push({ value, ldr: {} }); cur.last = null; continue; }
    if (['XYDATA', 'XYPOINTS', 'PEAKTABLE', 'DATATABLE'].includes(label)) {
      data = { label, value, lines: [], page: cur.pages.at(-1) || null };
      continue;
    }
    // Inside a page, records such as ##NPOINTS belong to the page.
    const target = cur.pages.length ? cur.pages.at(-1).ldr : cur.ldr;
    target[label] = value;
    cur.last = cur.pages.length ? null : label;
  }
  closeData();
  return blocks;
}

const UNITS_X = {
  '1/CM': 'cm-1', CM1: 'cm-1', 'CM-1': 'cm-1', WAVENUMBERS: 'cm-1', 'CM^-1': 'cm-1',
  NANOMETERS: 'nm', NM: 'nm', NANOMETER: 'nm', EV: 'eV',
  DEGREES: 'deg2theta', '2THETA': 'deg2theta', DEG: 'deg2theta',
};
const UNITS_Y = {
  ABSORBANCE: 'absorbance', TRANSMITTANCE: 'transmittance', REFLECTANCE: 'reflectance',
  'KUBELKA-MUNK': 'kubelka_munk', COUNTS: 'intensity', 'ARBITRARY UNITS': 'intensity',
  INTENSITY: 'intensity', 'RELATIVE ABUNDANCE': 'intensity', EMISSION: 'intensity',
};

/** App units for a block's XUNITS/YUNITS, when they are ones the app knows. */
export function appUnits(xUnits, yUnits, dataType = '', y = []) {
  const X = String(xUnits || '').trim().toUpperCase();
  const Y = String(yUnits || '').trim().toUpperCase();
  let xUnit = UNITS_X[X] || null;
  if (xUnit === 'deg2theta' && !/X-?RAY|XRD|DIFFRACT/i.test(dataType)) xUnit = null;
  let yQuantity = UNITS_Y[Y] || null;
  // Transmittance or reflectance written as a percent.
  if ((yQuantity === 'transmittance' || yQuantity === 'reflectance') && y.some((v) => v > 1.5)) yQuantity += '_pct';
  return { xUnit, yQuantity };
}

function seriesFromXppYY(lines, { firstX, lastX, nPoints, deltaX = null, xFactor, yFactor }) {
  const { rows, checks, checkFailures } = decodeXppYY(lines);
  const yRaw = rows.flatMap((r) => r.y);
  const diagnostics = [];
  if (checkFailures) diagnostics.push({ severity: 'warn', code: 'JCAMP_Y_CHECK_FAILED', params: { failed: checkFailures, checks } });
  let x;
  if (nPoints && yRaw.length === nPoints && firstX !== null && lastX !== null) {
    const dx = nPoints > 1 ? (lastX - firstX) / (nPoints - 1) : 0;
    x = yRaw.map((_, i) => firstX + i * dx);
  } else {
    if (nPoints && yRaw.length !== nPoints) diagnostics.push({ severity: 'warn', code: 'JCAMP_NPOINTS_MISMATCH', params: { declared: nPoints, read: yRaw.length } });
    // The step from DELTAX, else from FIRSTX/LASTX/NPOINTS. With FIRSTX,
    // x runs from it point by point (some writers put a point index, not
    // x, at the start of each line); without it, from each line's abscissa.
    let dx = deltaX ?? (nPoints > 1 && firstX !== null && lastX !== null ? (lastX - firstX) / (nPoints - 1) : null);
    // From the lines' own abscissas, first to last (one line's count can
    // be off by its check point).
    if (dx === null && rows.length > 1) {
      const before = rows.slice(0, -1).reduce((a, r) => a + r.y.length, 0);
      if (before) dx = ((rows.at(-1).x0 - rows[0].x0) * xFactor) / before;
    }
    x = [];
    if (firstX !== null && dx !== null) for (let i = 0; i < yRaw.length; i++) x.push(firstX + i * dx);
    else for (const r of rows) r.y.forEach((_, j) => x.push(r.x0 * xFactor + j * (dx ?? 0)));
  }
  // X-check: each line starts with the abscissa of its first point (or,
  // for some writers, its index). A line that disagrees with the x made
  // from the header by more than half a step: the header or the lines are
  // damaged, or the header does not belong to the data.
  if (rows.length > 1 && x.length > 1) {
    const step = Math.abs(x[1] - x[0]) || Math.abs(x.at(-1) - x[0]) / (x.length - 1);
    let at = 0, bad = 0;
    for (const r of rows) {
      const i = r.check ? at - 1 : at;
      if (i >= 0 && i < x.length && Number.isFinite(r.x0)) {
        const okX = Math.abs(r.x0 * xFactor - x[i]) <= 0.5 * step + 1e-9 * Math.abs(x[i]);
        const okIndex = Math.abs(r.x0 - i) < 0.5 || Math.abs(r.x0 - (i + 1)) < 0.5;
        if (!okX && !okIndex) bad++;
      }
      at += r.y.length;
    }
    if (bad) diagnostics.push({ severity: 'warn', code: 'JCAMP_X_CHECK_FAILED', params: { failed: bad, checks: rows.length } });
  }
  return { x, y: yRaw.map((v) => v * yFactor), diagnostics };
}

/**
 * Decodes a JCAMP-DX file.
 * @returns {{ series: object[], diagnostics: object[] }}
 */
export function parseJcamp(text) {
  const diagnostics = [];
  const series = [];
  for (const b of readBlocks(text)) {
    const L = b.ldr;
    const title = (L.TITLE || '').trim();
    const dataType = L.DATATYPE || '';
    if (L.NTUPLES !== undefined || /NTUPLES/i.test(L.DATACLASS || '')) {
      series.push(...ntuples(b, title, dataType, diagnostics));
      continue;
    }
    for (const t of b.tables) {
      const form = t.value.replace(/\s/g, '').toUpperCase();
      const xFactor = num(L.XFACTOR) ?? 1;
      const yFactor = num(L.YFACTOR) ?? 1;
      const meta = { title, dataType, xUnits: L.XUNITS || '', yUnits: L.YUNITS || '', label: t.label };
      if (/^\(X\+\+\(Y\.\.Y\)\)/.test(form)) {
        const r = seriesFromXppYY(t.lines, { firstX: num(L.FIRSTX), lastX: num(L.LASTX), nPoints: num(L.NPOINTS), deltaX: num(L.DELTAX), xFactor, yFactor });
        diagnostics.push(...r.diagnostics.map((d) => ({ ...d, params: { ...d.params, title } })));
        series.push({ name: title, x: r.x, y: r.y, kind: 'continuous', meta });
      } else if (/^\(XY[WM]?\.\.XY[WM]?\)/.test(form)) {
        const width = /XY[WM]/.test(form) ? 3 : 2;
        const pts = decodeXYXY(t.lines, width);
        series.push({
          name: title,
          x: pts.map((p) => p[0] * xFactor),
          y: pts.map((p) => p[1] * yFactor),
          kind: t.label === 'PEAKTABLE' ? 'peaks' : 'continuous',
          meta,
        });
      } else {
        diagnostics.push({ severity: 'warn', code: 'JCAMP_FORM_UNSUPPORTED', params: { title, form: t.value } });
      }
    }
  }
  for (const s of series) {
    s.xLabel = s.meta.xUnits ? `X (${s.meta.xUnits})` : 'X';
    s.yLabel = s.name || s.meta.yUnits || 'Y';
    Object.assign(s, appUnits(s.meta.xUnits, s.meta.yUnits, s.meta.dataType, s.y));
  }
  if (!series.length && !diagnostics.some((d) => d.severity === 'error')) diagnostics.push({ severity: 'error', code: 'JCAMP_NO_DATA', params: {} });
  return { series, diagnostics };
}

function ntuples(b, title, dataType, diagnostics) {
  const L = b.ldr;
  const symbols = list(L.SYMBOL).map((s) => s.toUpperCase());
  const at = (key, sym) => list(L[key])[symbols.indexOf(sym)];
  const out = [];
  for (const t of b.tables) {
    const page = t.page;
    const pageL = page?.ldr || {};
    const m = /^\((\w+)\+\+\((\w+)\.\.\w+\)\)/i.exec(t.value.replace(/\s/g, ''));
    const mxy = /^\((\w)(\w)\.\.\w+\)/i.exec(t.value.replace(/\s/g, ''));
    // A page variable other than the page number (an F1 or T1 value) makes it 2D.
    if (/^F1|^T1/i.test(page?.value || '') || /PROFILE/i.test(t.value) && /^F\d|^T\d/i.test(m?.[1] || '')) {
      diagnostics.push({ severity: 'error', code: 'JCAMP_2D_UNSUPPORTED', params: { title } });
      return [];
    }
    if (!m && !mxy) {
      diagnostics.push({ severity: 'warn', code: 'JCAMP_FORM_UNSUPPORTED', params: { title, form: t.value } });
      continue;
    }
    const xs = (m || mxy)[1].toUpperCase(), ys = (m || mxy)[2].toUpperCase();
    const fac = (sym) => num(at('FACTOR', sym)) ?? 1;
    const name = at('VARNAME', ys) || ys;
    const meta = { title, dataType, xUnits: at('UNITS', xs) || '', yUnits: at('UNITS', ys) || '', label: 'DATATABLE', page: page?.value || '' };
    if (m) {
      const nPoints = num(pageL.NPOINTS) ?? num(at('VARDIM', ys)) ?? num(at('VARDIM', xs));
      const r = seriesFromXppYY(t.lines, {
        firstX: num(pageL.FIRSTX) ?? num(at('FIRST', xs)),
        lastX: num(pageL.LASTX) ?? num(at('LAST', xs)),
        nPoints, xFactor: fac(xs), yFactor: num(at('FACTOR', ys)) ?? 1,
      });
      diagnostics.push(...r.diagnostics.map((d) => ({ ...d, params: { ...d.params, title } })));
      out.push({ name: title ? `${title} — ${name}` : name, x: r.x, y: r.y, kind: 'continuous', meta });
    } else {
      const pts = decodeXYXY(t.lines, 2);
      out.push({ name: title ? `${title} — ${name}` : name, x: pts.map((p) => p[0] * fac(xs)), y: pts.map((p) => p[1] * (num(at('FACTOR', ys)) ?? 1)), kind: /PEAK/i.test(t.value) ? 'peaks' : 'continuous', meta });
    }
  }
  return out;
}

// ── Into the app's table ────────────────────────────────────

const sameGrid = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 1e-9 * Math.max(1, Math.abs(v)));

/**
 * The columns for the app:
 *   - one grid shared by all series → [x, y1, y2, …];
 *   - peak tables on different positions → their union of positions,
 *     with empty cells where a series has no peak (nothing is invented);
 *   - continuous series on different grids → x/y pairs, with the same
 *     name over every x, so services/layout.js proposes one X.
 * @returns {{ columns: Array<Array<number|null>>, header: string[], note: string }}
 */
export function toTable(series) {
  if (!series.length) return { columns: [], header: [], layout: 'empty' };
  const clean = (v) => (Number.isFinite(v) ? v : null);
  const xLabel = series[0].xLabel;
  if (series.every((s) => sameGrid(s.x, series[0].x))) {
    return {
      columns: [series[0].x.map(clean), ...series.map((s) => s.y.map(clean))],
      header: [xLabel, ...series.map((s) => s.yLabel)],
      layout: 'shared',
    };
  }
  if (series.every((s) => s.kind === 'peaks')) {
    const xs = [...new Set(series.flatMap((s) => s.x))].filter(Number.isFinite).sort((a, b) => a - b);
    const cols = series.map((s) => {
      const at = new Map(s.x.map((x, i) => [x, s.y[i]]));
      return xs.map((x) => (at.has(x) ? clean(at.get(x)) : null));
    });
    return { columns: [xs, ...cols], header: [xLabel, ...series.map((s) => s.yLabel)], layout: 'union' };
  }
  const n = Math.max(...series.map((s) => s.x.length));
  const pad = (a) => Array.from({ length: n }, (_, i) => (i < a.length ? clean(a[i]) : null));
  return {
    columns: series.flatMap((s) => [pad(s.x), pad(s.y)]),
    header: series.flatMap((s) => [xLabel, s.yLabel]),
    layout: 'pairs',
  };
}

// ── Writing (DIFDUP) ────────────────────────────────────────

const SQZ_CH = ['@', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const SQZ_NEG = ['@', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
const DIF_CH = ['%', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'];
const DIF_NEG = ['%', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r'];
const DUP_CH = ['', '', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 's'];

const code = (v, pos, neg) => {
  const s = String(Math.abs(v));
  return (v < 0 ? neg : pos)[Number(s[0])] + s.slice(1);
};
const dupCode = (n) => {
  const s = String(n);
  return (s.length === 1 ? DUP_CH[n] : ['', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 's'][Number(s[0])] + s.slice(1));
};

/**
 * One spectrum as a JCAMP-DX 5.01 file, (X++(Y..Y)) in DIFDUP with the
 * Y check. x must be evenly spaced. yFactor sets the resolution: y is
 * stored as round(y / yFactor).
 */
export function encodeJcamp({ title, x, y, xUnits = '1/CM', yUnits = 'ABSORBANCE', dataType = 'INFRARED SPECTRUM', yFactor = 1e-5, records = {}, perLine = 10 }) {
  const n = x.length;
  const ints = y.map((v) => Math.round(v / yFactor));
  const dx = n > 1 ? (x[n - 1] - x[0]) / (n - 1) : 0;
  const fmt = (v) => Number(v.toPrecision(10)).toString();
  const head = [
    `##TITLE=${title}`, '##JCAMP-DX=5.01', `##DATA TYPE=${dataType}`,
    ...Object.entries(records).map(([k, v]) => `##${k}=${v}`),
    `##XUNITS=${xUnits}`, `##YUNITS=${yUnits}`,
    '##XFACTOR=1', `##YFACTOR=${yFactor}`,
    `##FIRSTX=${fmt(x[0])}`, `##LASTX=${fmt(x[n - 1])}`, `##DELTAX=${fmt(dx)}`,
    `##NPOINTS=${n}`, `##FIRSTY=${fmt(ints[0] * yFactor)}`,
    '##XYDATA=(X++(Y..Y))',
  ];
  const lines = [];
  let i = 0;
  while (i < n) {
    const start = i;
    let s = fmt(x[start]) + code(ints[start], SQZ_CH, SQZ_NEG);
    let k = 1;
    let lastD = null, run = 0;
    const flush = () => { if (run > 1) s += dupCode(run); };
    while (k < perLine && start + k < n) {
      const d = ints[start + k] - ints[start + k - 1];
      if (d === lastD) run++;
      else { flush(); s += code(d, DIF_CH, DIF_NEG); lastD = d; run = 1; }
      k++;
    }
    flush();
    lines.push(s);
    i = start + k;
    // Y check: the next line starts again from the last ordinate written.
    if (i < n) i -= 1;
    if (i < n && i === start) i++; // a line of one value cannot be repeated
  }
  return [...head, ...lines, '##END='].join('\n') + '\n';
}
