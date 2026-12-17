// ============================================================
// SERVICES — RECIPES: a YAML that says what to do with a file
// ============================================================
// A recipe is a YAML with only the parts someone wants to share:
// "this one smooths with Savitzky–Golay, takes the columns whose name
// starts with t_, zooms on the main band and fades the middle
// spectra". It is applied to the file on screen and, while it stays
// active, to every file opened after it.
//
//   recipe:    name, description, author (shown, not applied)
//   data, pipeline, axis, graph, frame, series, view
//              the same sections as a saved config (services/config.js)
//   columns:   x and y by index, as in a saved config, or by criteria:
//                x: "wavelength|nm"            a name (regex, any case)
//                x: {match: ..., monotonic: true}
//                y: all | first | [1, 2]
//                y: {match: "^t_", exclude: "blank", drop_flat: true,
//                    min_range: 0.01, top: 3, by: max|range|area|mean|last}
//   labels:    {replace: '^t_(\d+)s$', with: '$1 s'}  legend names
//   times:     header — take the times written in the column names
//              (t_30s, 15 min…) for kinetics, without asking
//   layout:    apply | keep | ask — files whose table needs one more
//              step (spectra in rows, X declared in the header, x/y
//              pairs on different grids; services/layout.js): take the
//              proposed reading, keep the table as read, or ask (default)
//   open_several: together | each — several files at once (no export.auto):
//              curves of one figure, or one figure each (listed); absent,
//              asked once with a proposal, and the answer saved with the recipe
//   focus:     the view window, found on the *treated* data:
//                x: [300, 600]
//                x: {around: max|min|<x>, width: 80, in: [250, 700]}
//                x: {signal: 0.05}     where any curve is above 5 % of its peak
//                y: auto | [0, 1] | {pad: 0.08, from: 0}
//   highlight: which series stand out, the rest fade (or hide):
//                series: "t_0s|t_600s" | {top: 2, by: area} | [1, 4]
//                others: fade | hide | keep
//   expect:    what the recipe was written for; when a file does not
//              look like that, the user is asked before applying:
//                x_range: [190, 1100], min_series: 2
//   export:    format, transparent, width, height, dpi (PNG/JPEG, 72–2400),
//              name ("{file}_{recipe}"),
//              auto (export each file right after the recipe is applied)
//   files:     the data it expects, so that it can wait for them and
//              check them: a name, or {name, size, sha256, url}, or
//              {match: "*.csv", count: 40}
//   source:    where those data live: {doi: 10.5281/zenodo.…} or {url}
//   per_file:  the few keys that change for some files, by pattern on the
//              file's name: {'muestra_07*': {focus: {x: [10, 40]}}}
//              (services/route.js configForFile)
// What each key accepts, and the check of a whole recipe, are in
// services/recipeSchema.js.
//
// Nothing here guesses in silence: every choice made from a criterion
// becomes a note ("Y: 6 columns match ^t_"), and a criterion that
// matches nothing, or several things where one is needed, becomes a
// question with a proposed answer (ADR-0107: suggest, the user decides).
// Pure: no DOM, no state.
// ============================================================

import { EXPORT_FORMATS } from './raster.js';
import { safeRegExp, safeTest } from './safeRegex.js';
import { parseYAML } from './yaml.js';
import { configToStatePatch } from './config.js';
import { columnProfile, isUninformative, isMonotonic, guessXColumn } from './columns.js';

/** Sections that only a recipe has (a saved config never writes them). */
const RECIPE_SECTIONS = ['vispectra', 'recipe', 'focus', 'highlight', 'expect', 'export', 'labels', 'times', 'layout', 'files', 'source', 'per_file', 'design', 'open_several'];
export const METRICS = ['max', 'range', 'area', 'mean', 'last'];
/**
 * The recipe format this Vispectra writes and reads (`vispectra: 1` at the
 * top of a recipe). A recipe without it is format 1. When the format
 * changes, old recipes are read by their number; a recipe from a newer
 * Vispectra is still applied, what this one does not know is left out,
 * and that is said (recipeSchema.js, RECIPE_NEWER_FORMAT).
 */
export const RECIPE_FORMAT = 1;
/** The grey of the curves a highlight puts in the background. */
export const FADED = '#b9b9b9';
/** A curve put in the background by a highlight (marked so; older ones by their grey). */
export const isFaded = (conf) => !!conf && (conf.faded === true || conf.color === FADED);


/**
 * A case-insensitive matcher from a pattern; an invalid regex, or one that
 * could freeze the tab (services/safeRegex.js), matches literally.
 */
export function matcher(pattern) {
  if (pattern === null || pattern === undefined) return () => true;
  return safeTest(pattern, 'i');
}

const isIndexSpec = (v) => v === null || Number.isInteger(v);
const isIndexList = (v) => Array.isArray(v) && v.every(Number.isInteger);

/** True when the columns section needs a file to be resolved (criteria, not indices). */
export function columnsNeedFile(columns) {
  if (!columns || typeof columns !== 'object') return false;
  const xCriteria = 'x' in columns && !isIndexSpec(columns.x) && columns.x !== 'auto';
  const y = columns.y ?? columns.selected_y;
  const yCriteria = y !== undefined && !isIndexSpec(y) && !isIndexList(y) && y !== 'all' && y !== 'first';
  return xCriteria || yCriteria || ('y' in columns);
}

/** True for a YAML that is a recipe, not a full saved config. */
export function isRecipe(config) {
  if (!config || typeof config !== 'object') return false;
  if (RECIPE_SECTIONS.some((k) => k in config)) return true;
  if (columnsNeedFile(config.columns)) return true;
  // A saved config always has these three; anything less is a partial
  // config, which is shared and applied like a recipe.
  return !('frame' in config && 'axis' in config && 'graph' in config);
}

/**
 * Reads a recipe: the state patch it applies as it is (treatment,
 * style, units) and the parts resolved against each file.
 * @returns {{ meta, patch, columns, labels, focus, highlight, expect, export, contents: string[] }}
 */
export function parseRecipe(text) {
  const config = parseYAML(String(text ?? '')) || {};
  if (typeof config !== 'object' || Array.isArray(config)) throw new Error('A recipe is a YAML mapping (key: value)');
  return recipeFromConfig(config);
}

export function recipeFromConfig(config) {
  const rest = { ...config };
  // Columns by criteria (or "y" written as in a recipe) are resolved per
  // file; plain indices stay in the patch as in a saved config.
  let columns = null;
  // The series shown, as a saved panel writes them (selected_y: [1, 2, 3]):
  // a recipe applies them to its file like y.
  const c = rest.columns;
  const shown = c && typeof c === 'object' && !('y' in c) && isIndexList(c.selected_y) && c.selected_y.length > 0;
  if (columnsNeedFile(rest.columns) || shown) {
    columns = { ...rest.columns };
    if (!('y' in columns) && 'selected_y' in columns) columns.y = columns.selected_y;
    delete rest.columns;
  }
  // A focus replaces the fixed view of a saved config.
  if (rest.focus) delete rest.view;
  const patch = configToStatePatch(rest);
  const m = config.recipe && typeof config.recipe === 'object' ? config.recipe : {};
  const meta = {
    name: typeof config.recipe === 'string' ? config.recipe : (m.name ? String(m.name) : ''),
    description: m.description ? String(m.description) : '',
    author: m.author ? String(m.author) : '',
  };
  const recipe = {
    format: Number.isInteger(config.vispectra) && config.vispectra >= 1 ? config.vispectra : 1,
    meta,
    patch,
    columns,
    labels: config.labels && typeof config.labels === 'object' ? config.labels : null,
    times: config.times === 'header' ? 'header' : null,
    layout: ['apply', 'keep'].includes(config.layout) ? config.layout : null,
    openSeveral: ['together', 'each'].includes(config.open_several) ? config.open_several : null,
    focus: config.focus && typeof config.focus === 'object' ? config.focus : null,
    highlight: config.highlight ?? null,
    expect: config.expect && typeof config.expect === 'object' ? config.expect : null,
    export: config.export && typeof config.export === 'object' ? config.export : null,
    files: expectedFiles(config.files),
    source: sourceOf(config.source),
    // A designed experiment: the table's factors, components, responses and model (science/doe).
    design: config.design && typeof config.design === 'object' && !Array.isArray(config.design) ? config.design : null,
  };
  recipe.contents = describeRecipe(recipe);
  return recipe;
}

/** What a recipe does, as keys: treatment, units, columns, focus, highlight, style, export… */
export function describeRecipe(r) {
  const out = [];
  const p = r.patch || {};
  if (p.science?.pipeline?.length) out.push('treatment');
  if (p.science && (p.science.xUnit || p.science.yQuantity)) out.push('units');
  if (r.columns || p.columnConfig) out.push('columns');
  if (r.labels) out.push('labels');
  if (r.times) out.push('times');
  if (r.layout) out.push('layout');
  if (r.focus || p.viewLimits) out.push('focus');
  if (r.highlight) out.push('highlight');
  if (p.axisConfig || p.graphConfig || p.frame || p.seriesConfig) out.push('style');
  if (p.annotations?.length) out.push('annotations');
  if (r.expect) out.push('expect');
  if (r.export) out.push('export');
  if (r.files?.length) out.push('files');
  if (r.design) out.push('design');
  return out;
}

/**
 * The files a recipe expects, each { name } or { match, count }, with
 * size, sha256 (lower case) and url when given. Entries that name no
 * file are left out (the schema reports them).
 */
export function expectedFiles(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const f of list) {
    if (typeof f === 'string' && f.trim()) { out.push({ name: f.trim() }); continue; }
    if (!f || typeof f !== 'object') continue;
    const e = {};
    if (typeof f.name === 'string' && f.name.trim()) e.name = f.name.trim();
    else if (typeof f.match === 'string' && f.match.trim()) {
      e.match = f.match.trim();
      if (Number.isInteger(f.count) && f.count > 0) e.count = f.count;
    } else continue;
    if (Number.isInteger(f.size) && f.size >= 0) e.size = f.size;
    if (typeof f.sha256 === 'string' && /^[0-9a-f]{16,64}$/i.test(f.sha256)) e.sha256 = f.sha256.toLowerCase();
    if (typeof f.url === 'string' && /^https:\/\/\S+$/.test(f.url)) e.url = f.url;
    out.push(e);
  }
  return out;
}

/** Where a recipe's data live: { doi } and/or { url }, or null. */
export function sourceOf(s) {
  if (!s || typeof s !== 'object') return null;
  const out = {};
  if (typeof s.doi === 'string' && /^10\.\d{4,9}\/\S+$/.test(s.doi.trim())) out.doi = s.doi.trim();
  if (typeof s.url === 'string' && /^https:\/\/\S+$/.test(s.url.trim())) out.url = s.url.trim();
  return Object.keys(out).length ? out : null;
}

// ── Columns ──

function finiteValues(col) {
  const out = [];
  for (const v of col || []) {
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

/** A metric of one curve: max, range, area (trapezoid on |y|), mean or last. */
export function metric(values, by = 'max', x = null) {
  const pts = [];
  for (let i = 0; i < (values?.length || 0); i++) {
    const y = Number(values[i]);
    const xv = x ? Number(x[i]) : i;
    if (values[i] !== null && values[i] !== undefined && Number.isFinite(y) && Number.isFinite(xv)) pts.push([xv, y]);
  }
  if (!pts.length) return NaN;
  const ys = pts.map((p) => p[1]);
  if (by === 'range') return Math.max(...ys) - Math.min(...ys);
  if (by === 'mean') return ys.reduce((a, b) => a + b, 0) / ys.length;
  if (by === 'last') return ys[ys.length - 1];
  if (by === 'area') {
    let a = 0;
    for (let i = 1; i < pts.length; i++) a += Math.abs(pts[i][0] - pts[i - 1][0]) * (Math.abs(pts[i][1]) + Math.abs(pts[i - 1][1])) / 2;
    return a;
  }
  return Math.max(...ys);
}

/**
 * Columns of a file from the recipe's criteria.
 * @param {object} spec  recipe.columns ({ x, y })
 * @param {{ columns: any[][], names?: Record<number,string> }} ctx
 * @param {object} [answers]  answers to earlier questions ({ x, y })
 * @returns {{ x: number|null, y: number[]|null, notes: object[], questions: object[] }}
 *   y null when the recipe does not choose Y.
 */
export function resolveColumns(spec, ctx, answers = {}) {
  const columns = ctx.columns || [];
  const names = ctx.names || {};
  const name = (i) => names[i] || '';
  const label = (i) => (names[i] ? `${names[i]} (#${i})` : `#${i}`);
  const profiles = columns.map((c) => columnProfile(c));
  const informative = columns.map((_, i) => i).filter((i) => !isUninformative(profiles[i]));
  const notes = [];
  const questions = [];
  const s = spec || {};

  // ── X ──
  let x = null;
  const guessX = () => guessXColumn(columns, names);
  if (Number.isInteger(answers.x)) {
    x = answers.x;
  } else if (Number.isInteger(s.x)) {
    x = s.x < columns.length ? s.x : guessX();
    if (s.x >= columns.length) notes.push({ key: 'recipe.note.x_missing', params: { index: s.x, column: label(x) }, severity: 'warn' });
  } else if (s.x === undefined || s.x === null || s.x === 'auto') {
    x = guessX();
  } else {
    const xs = typeof s.x === 'object' ? s.x : { match: s.x };
    const test = matcher(xs.match);
    let found = informative.filter((i) => (xs.match === undefined || test(name(i))));
    if (xs.monotonic !== false) {
      const mono = found.filter((i) => isMonotonic(columns[i]));
      if (mono.length) found = mono;
    }
    if (found.length === 1) {
      x = found[0];
      notes.push({ key: 'recipe.note.x', params: { column: label(x), pattern: xs.match ?? '' } });
    } else {
      const proposal = found.length ? found[0] : guessX();
      // Offer what can be an axis: monotonic columns (at most 15).
      const axisLike = informative.filter((i) => isMonotonic(columns[i]));
      const pool = found.length ? found : (axisLike.length ? axisLike : informative);
      const options = [...new Set([proposal, ...pool])].slice(0, 15).map((i) => ({ value: i, label: label(i) }));
      questions.push({
        id: 'x',
        key: found.length ? 'recipe.q.x_many' : 'recipe.q.x_none',
        params: { pattern: xs.match ?? '', n: found.length },
        options,
        default: proposal,
      });
      x = proposal;
    }
  }

  // ── Y ──
  let y = null;
  const ySpec = s.y;
  const candidates = informative.filter((i) => i !== x && profiles[i].kind !== 'index');
  if (Array.isArray(answers.y)) {
    y = answers.y;
  } else if (ySpec === undefined || ySpec === null) {
    y = null;
  } else if (ySpec === 'all') {
    y = candidates;
  } else if (ySpec === 'first') {
    y = candidates.slice(0, 1);
  } else if (isIndexList(ySpec)) {
    y = ySpec.filter((i) => i !== x && i >= 0 && i < columns.length);
  } else {
    const ys = typeof ySpec === 'object' ? ySpec : { match: ySpec };
    const test = matcher(ys.match);
    const not = ys.exclude !== undefined ? matcher(ys.exclude) : () => false;
    let found = candidates.filter((i) => (ys.match === undefined || test(name(i))) && !not(name(i)));
    const matched = found.length;
    if (ys.match !== undefined) notes.push({ key: 'recipe.note.y_match', params: { n: matched, pattern: ys.match } });

    // Discriminate: drop flat curves, keep the strongest.
    const ranges = new Map(found.map((i) => [i, metric(columns[i], 'range')]));
    if (Number.isFinite(ys.min_range)) {
      const before = found.length;
      found = found.filter((i) => ranges.get(i) >= ys.min_range);
      if (found.length < before) notes.push({ key: 'recipe.note.y_flat', params: { n: before - found.length, limit: ys.min_range } });
    }
    if (ys.drop_flat) {
      const sorted = [...ranges.values()].filter(Number.isFinite).sort((a, b) => a - b);
      const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
      const before = found.length;
      found = found.filter((i) => ranges.get(i) >= 0.02 * median);
      if (found.length < before) notes.push({ key: 'recipe.note.y_flat_rel', params: { n: before - found.length } });
    }
    if (Number.isInteger(ys.top) && ys.top > 0 && found.length > ys.top) {
      const by = METRICS.includes(ys.by) ? ys.by : 'max';
      const xs = columns[x];
      found = [...found].sort((a, b) => metric(columns[b], by, xs) - metric(columns[a], by, xs)).slice(0, ys.top).sort((a, b) => a - b);
      notes.push({ key: 'recipe.note.y_top', params: { n: ys.top, by } });
    }
    if (found.length) {
      y = found;
    } else {
      const proposal = candidates.slice(0, 1);
      questions.push({
        id: 'y',
        key: 'recipe.q.y_none',
        params: { pattern: ys.match ?? '', n: candidates.length },
        options: [
          { value: 'all', label: '', key: 'recipe.opt.y_all', params: { n: candidates.length } },
          { value: 'first', label: '', key: 'recipe.opt.y_first', params: { column: candidates.length ? label(candidates[0]) : '—' } },
        ],
        default: 'all',
      });
      y = candidates.length ? candidates : proposal;
    }
  }
  return { x, y, notes, questions };
}

/** Turns the answer to a Y question into column indices. */
export function yFromAnswer(answer, ctx, x) {
  const columns = ctx.columns || [];
  const profiles = columns.map((c) => columnProfile(c));
  const candidates = columns.map((_, i) => i).filter((i) => i !== x && !isUninformative(profiles[i]) && profiles[i].kind !== 'index');
  return answer === 'first' ? candidates.slice(0, 1) : candidates;
}

/**
 * Legend names from the column names: {replace: regex, with: "$1 s"}.
 * @returns {Record<number,string>} new names, only those that changed
 */
export function relabel(spec, names, indices) {
  const out = {};
  if (!spec || spec.replace === undefined) return out;
  let re;
  re = safeRegExp(String(spec.replace), 'i');
  if (!re) return out;
  const by = spec.with === undefined ? '' : String(spec.with);
  for (const i of indices || []) {
    const n = names?.[i];
    if (!n || !re.test(n)) continue;
    const v = n.replace(re, by).trim();
    if (v && v !== n) out[i] = v;
  }
  return out;
}

// ── Focus ──

const numbers = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isFinite(n));
const pairOrNull = (v) => (numbers(v) ? [Math.min(v[0], v[1]), Math.max(v[0], v[1])] : null);
const round = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)) : v);

/** A found window widened to round numbers, so the axis ends on a tick (441.63 → 440). */
export function niceWindow(lo, hi) {
  const span = hi - lo;
  if (!(span > 0)) return [lo, hi];
  const step = 10 ** Math.floor(Math.log10(span / 8));
  return [round(Math.floor(lo / step) * step), round(Math.ceil(hi / step) * step)];
}

/** Points (x, y) of a series inside [lo, hi]. */
function inside(x, values, lo = -Infinity, hi = Infinity) {
  const pts = [];
  for (let i = 0; i < x.length; i++) {
    const xv = Number(x[i]);
    const yv = values[i];
    if (yv === null || yv === undefined) continue;
    const yn = Number(yv);
    if (Number.isFinite(xv) && Number.isFinite(yn) && xv >= lo && xv <= hi) pts.push([xv, yn]);
  }
  return pts;
}

/**
 * The view window from the recipe's focus, on the treated data.
 * @param {object} spec  recipe.focus
 * @param {{ x: number[], series: { index: number, label: string, values: number[] }[] }} data
 * @param {object} [answers]  { focus: 'all' | <series index> }
 * @returns {{ limits: {minX,maxX,minY,maxY}|null, notes: object[], questions: object[] }}
 */
export function resolveFocus(spec, data, answers = {}) {
  const notes = [];
  const questions = [];
  if (!spec) return { limits: null, notes, questions };
  const x = data.x || [];
  const series = (data.series || []).filter((s) => inside(x, s.values).length);
  if (!series.length) return { limits: null, notes, questions };
  const allX = finiteValues(x);
  const xMin = Math.min(...allX);
  const xMax = Math.max(...allX);

  let lo = null, hi = null;
  const fx = spec.x;
  if (numbers(fx)) {
    [lo, hi] = pairOrNull(fx);
    notes.push({ key: 'recipe.note.focus_fixed', params: { from: round(lo), to: round(hi) } });
  } else if (fx && typeof fx === 'object') {
    const [sLo, sHi] = pairOrNull(fx.in) || [xMin, xMax];
    if (fx.signal !== undefined) {
      // Where the signal is: any curve above `signal` × its own peak.
      const frac = Number.isFinite(fx.signal) ? fx.signal : 0.05;
      let a = Infinity, b = -Infinity;
      for (const s of series) {
        const pts = inside(x, s.values, sLo, sHi);
        const top = Math.max(...pts.map((p) => Math.abs(p[1])));
        for (const [xv, yv] of pts) if (Math.abs(yv) >= frac * top) { a = Math.min(a, xv); b = Math.max(b, xv); }
      }
      if (b > a) {
        const pad = 0.05 * (b - a);
        [lo, hi] = niceWindow(Math.max(xMin, a - pad), Math.min(xMax, b + pad));
        notes.push({ key: 'recipe.note.focus_signal', params: { pct: round(frac * 100), from: round(lo), to: round(hi) } });
      }
    } else if (fx.around !== undefined) {
      const width = Number.isFinite(fx.width) && fx.width > 0 ? fx.width : 0.2 * (sHi - sLo);
      let centers;
      if (Number.isFinite(fx.around)) {
        centers = [{ index: null, label: '', at: fx.around }];
      } else {
        const sign = fx.around === 'min' ? -1 : 1;
        centers = series.map((s) => {
          const pts = inside(x, s.values, sLo, sHi);
          let best = pts[0];
          for (const p of pts) if (sign * p[1] > sign * best[1]) best = p;
          return { index: s.index, label: s.label, at: best[0] };
        });
      }
      const ats = centers.map((c) => c.at);
      const spread = Math.max(...ats) - Math.min(...ats);
      let center;
      let span = width;
      // The curves peak at different places: one window for all, or the
      // window of one curve? Ask, proposing the window that covers all.
      if (centers.length > 1 && spread > width / 2) {
        const choice = answers.focus;
        const pick = centers.find((c) => String(c.index) === String(choice));
        if (pick) {
          center = pick.at;
        } else {
          center = (Math.max(...ats) + Math.min(...ats)) / 2;
          span = spread + width;
          if (choice !== 'all') {
            questions.push({
              id: 'focus',
              key: 'recipe.q.focus_spread',
              params: { from: round(Math.min(...ats)), to: round(Math.max(...ats)), width: round(width) },
              options: [
                { value: 'all', label: '', key: 'recipe.opt.focus_all' },
                ...centers.slice(0, 12).map((c) => ({ value: c.index, label: '', key: 'recipe.opt.focus_series', params: { series: c.label, at: round(c.at) } })),
              ],
              default: 'all',
            });
          }
        }
      } else {
        center = ats.reduce((a, b) => a + b, 0) / ats.length;
      }
      [lo, hi] = niceWindow(Math.max(xMin, center - span / 2), Math.min(xMax, center + span / 2));
      notes.push({
        key: Number.isFinite(fx.around) ? 'recipe.note.focus_at' : `recipe.note.focus_${fx.around === 'min' ? 'min' : 'max'}`,
        params: { at: round(center), from: round(lo), to: round(hi) },
      });
    }
  }

  // ── Y: fitted to what is visible, unless written ──
  const fy = spec.y ?? 'auto';
  let minY = null, maxY = null;
  if (numbers(fy)) {
    [minY, maxY] = pairOrNull(fy);
  } else {
    const opts = fy && typeof fy === 'object' ? fy : {};
    const ys = [];
    for (const s of series) for (const p of inside(x, s.values, lo ?? -Infinity, hi ?? Infinity)) ys.push(p[1]);
    if (ys.length) {
      const lowest = Math.min(...ys);
      const b = Math.max(...ys);
      const a = Number.isFinite(opts.from) ? Math.min(lowest, opts.from) : lowest;
      const pad = (Number.isFinite(opts.pad) ? opts.pad : 0.05) * ((b - a) || Math.abs(b) || 1);
      // `from` anchors the axis (y from 0): noise a hair below it does not
      // move it; a curve that really goes below does.
      const anchored = Number.isFinite(opts.from) && lowest >= opts.from - 0.02 * ((b - a) || 1);
      [minY, maxY] = niceWindow(anchored ? opts.from : a - pad, b + pad);
    }
  }
  const limits = { minX: round(lo), maxX: round(hi), minY: round(minY), maxY: round(maxY) };
  if (lo === null && minY === null) return { limits: null, notes, questions };
  return { limits, notes, questions };
}

// ── Highlight ──

/**
 * Which series stand out.
 * @param spec  recipe.highlight: a pattern, a list of indices, or
 *              { series, top, by, others: fade|hide }
 * @param {{ x: number[], series: { index, label, values }[] }} data
 * @returns {{ emphasize: number[], fade: number[], hide: number[], notes, questions }}
 */
export function resolveHighlight(spec, data, answers = {}) {
  const out = { emphasize: [], fade: [], hide: [], notes: [], questions: [] };
  if (spec === null || spec === undefined) return out;
  const h = typeof spec === 'object' && !Array.isArray(spec) ? spec : { series: spec };
  const series = data.series || [];
  let chosen;
  if (Array.isArray(answers.highlight)) {
    chosen = answers.highlight;
  } else if (Number.isInteger(h.top) && h.top > 0) {
    const by = METRICS.includes(h.by) ? h.by : 'max';
    chosen = [...series].sort((a, b) => metric(b.values, by, data.x) - metric(a.values, by, data.x)).slice(0, h.top).map((s) => s.index);
    out.notes.push({ key: 'recipe.note.highlight_top', params: { n: chosen.length, by } });
  } else if (isIndexList(h.series)) {
    chosen = h.series.filter((i) => series.some((s) => s.index === i));
  } else if (h.series === 'first' || h.series === 'last' || h.series === 'ends') {
    const idx = series.map((s) => s.index);
    chosen = h.series === 'first' ? idx.slice(0, 1) : h.series === 'last' ? idx.slice(-1) : [...new Set([idx[0], idx[idx.length - 1]])];
    out.notes.push({ key: `recipe.note.highlight_${h.series}` , params: {} });
  } else {
    const test = matcher(h.series);
    chosen = series.filter((s) => test(s.label)).map((s) => s.index);
    out.notes.push({ key: 'recipe.note.highlight_match', params: { n: chosen.length, pattern: String(h.series ?? '') } });
    if (!chosen.length && series.length) {
      out.questions.push({
        id: 'highlight',
        key: 'recipe.q.highlight_none',
        params: { pattern: String(h.series ?? '') },
        options: [
          { value: 'none', label: '', key: 'recipe.opt.highlight_none' },
          { value: 'ends', label: '', key: 'recipe.opt.highlight_ends' },
          ...series.slice(0, 12).map((s) => ({ value: s.index, label: s.label })),
        ],
        default: 'none',
      });
    }
  }
  if (!chosen.length) return out;
  const keep = new Set(chosen);
  out.emphasize = series.map((s) => s.index).filter((i) => keep.has(i));
  const rest = series.map((s) => s.index).filter((i) => !keep.has(i));
  if (h.others === 'hide') out.hide = rest;
  else if (h.others !== 'keep') out.fade = rest;
  return out;
}

/** Turns the answer to a highlight question into indices. */
export function highlightFromAnswer(answer, data) {
  const idx = (data.series || []).map((s) => s.index);
  if (answer === 'none') return [];
  if (answer === 'ends') return [...new Set([idx[0], idx[idx.length - 1]])].filter((v) => v !== undefined);
  return [Number(answer)];
}

/**
 * Series styles for a highlight: emphasized keep their color, a bit
 * wider; the rest grey and thin, sharing one legend entry
 * (`othersLabel`, e.g. "59 other series") so the legend stays short.
 */
export function highlightStyles(h, seriesConfig, masterWidth = 1.5, { othersLabel = '', palette = null } = {}) {
  const out = {};
  // Emphasized curves: solid, the first colors of the palette, in order
  // (the 61st series of a file would otherwise get a dash-dot style).
  h.emphasize.forEach((i, k) => {
    const c = seriesConfig[i] || {};
    out[i] = { ...c, width: Math.max((c.width ?? masterWidth) * 1.4, masterWidth + 0.5) };
    if (palette?.length) { out[i].color = palette[k % palette.length]; out[i].style = 'solid'; }
    delete out[i].legendGroup;
    delete out[i].legendGroupLabel;
    delete out[i].faded;
  });
  for (const i of h.fade) {
    const c = seriesConfig[i] || {};
    // Background: grey, thin and solid (the dashes the palette gives past
    // its end would only add noise behind the curves that matter).
    out[i] = { ...c, faded: true, color: FADED, width: Math.max(0.5, (c.width ?? masterWidth) * 0.6), ...(['dashed', 'dotted', 'dashdot'].includes(c.style) ? { style: 'solid' } : {}) };
    if (othersLabel && h.fade.length > 1) { out[i].legendGroup = 'recipe:others'; out[i].legendGroupLabel = othersLabel; }
  }
  return out;
}

// ── Expectations ──

/**
 * Does the file look like what the recipe was written for?
 * @param {object} expect  recipe.expect ({ x_range, min_series })
 * @param {{ x: number[], nSeries: number }} data
 * @returns {object[]} questions (empty when it fits)
 */
export function checkExpect(expect, data) {
  if (!expect) return [];
  const questions = [];
  const xs = finiteValues(data.x);
  const range = pairOrNull(expect.x_range);
  if (range && xs.length) {
    const a = Math.min(...xs), b = Math.max(...xs);
    // Two ways not to fit: most of the file lies outside the expected
    // range (IR data in a UV recipe), or the file covers a small corner
    // of it (UV data, 200–800, in an IR recipe, 400–4000).
    const overlap = Math.max(0, Math.min(b, range[1]) - Math.max(a, range[0]));
    const ofFile = overlap / Math.max(b - a, 1e-12);
    const ofRange = overlap / Math.max(range[1] - range[0], 1e-12);
    if (ofFile < 0.5 || ofRange < 0.2) {
      questions.push({
        id: 'expect',
        key: 'recipe.q.expect_x',
        params: { from: round(range[0]), to: round(range[1]), a: round(a), b: round(b) },
        options: [
          { value: 'style', label: '', key: 'recipe.opt.style_only' },
          { value: 'apply', label: '', key: 'recipe.opt.apply_anyway' },
          { value: 'cancel', label: '', key: 'recipe.opt.cancel' },
        ],
        default: 'style',
      });
    }
  }
  if (Number.isInteger(expect.min_series) && data.nSeries < expect.min_series) {
    questions.push({
      id: 'expect_series',
      key: 'recipe.q.expect_series',
      params: { n: data.nSeries, min: expect.min_series },
      options: [
        { value: 'apply', label: '', key: 'recipe.opt.apply_anyway' },
        { value: 'cancel', label: '', key: 'recipe.opt.cancel' },
      ],
      default: 'apply',
    });
  }
  return questions;
}

// ── Export ──

export const FORMATS = EXPORT_FORMATS;

/** Export settings of a recipe for one file: { format, transparent, width, height, name, auto }. */
export function exportPlan(spec, { file = '', recipe = '', date = new Date() } = {}) {
  if (!spec) return null;
  const base = String(file).replace(/\.[^.]+$/, '');
  const day = date.toISOString().slice(0, 10);
  const plan = {};
  if (FORMATS.includes(String(spec.format).toLowerCase())) plan.format = String(spec.format).toLowerCase();
  if (typeof spec.transparent === 'boolean') plan.transparent = spec.transparent;
  if (Number.isFinite(spec.width) && spec.width > 0) plan.width = spec.width;
  if (Number.isFinite(spec.height) && spec.height > 0) plan.height = spec.height;
  if (Number.isFinite(spec.dpi) && spec.dpi >= 72 && spec.dpi <= 2400) plan.dpi = Math.round(spec.dpi);
  if (spec.name !== undefined) {
    plan.name = String(spec.name)
      .replace(/\{file\}/g, base || 'vispectra')
      .replace(/\{recipe\}/g, recipe || 'recipe')
      .replace(/\{date\}/g, day);
  }
  plan.auto = spec.auto === true;
  // With the figure, its report: true is the HTML one (the figure inside).
  const rep = spec.report === true ? 'html' : String(spec.report ?? '').toLowerCase();
  plan.report = ['html', 'md', 'json'].includes(rep) ? rep : null;
  return plan;
}

// ── From the current state to a recipe ──

/**
 * The parts of the current work worth sharing as a recipe: units,
 * treatment, axes, style, frame; the X column by name when it has one.
 * Not the file's own columns by index or the zoom.
 */
export function stateToRecipe(config, { name = '', xName = '', openSeveral = null } = {}) {
  const out = { vispectra: RECIPE_FORMAT, recipe: { name: name || 'Vispectra recipe' } };
  if (xName) out.columns = { x: { match: `^${xName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$` } };
  // How several files were opened (asked once): kept, so it is not asked again.
  if (openSeveral === 'together' || openSeveral === 'each') out.open_several = openSeveral;
  if (config.data) out.data = { ...config.data };
  if (Array.isArray(config.pipeline) && config.pipeline.length) out.pipeline = config.pipeline.map((s) => ({ ...s }));
  if (config.axis) out.axis = { x: { ...config.axis.x }, y: { ...config.axis.y } };
  if (config.graph) out.graph = { ...config.graph };
  if (config.frame) out.frame = { ...config.frame };
  return out;
}
