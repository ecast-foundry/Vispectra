// ============================================================
// SERVICES — SHEETS: one infographic, repeated for many samples
// ============================================================
// "Same sample, different techniques", in batches. The infographic on
// screen is the template: each panel is a technique (XRD, Raman…). The
// files of a folder are read as {sample}_{technique} (a pattern,
// services/filenameMeta.js), and the batch makes:
//   • one sheet per sample: each panel redrawn from that sample's file
//     of its technique, with the panel's recipe;
//   • one comparison sheet: per technique, the files of every sample in
//     one figure (columns put on one x grid), each curve in its sample's
//     style.
// Here: grouping by name, the template's techniques, the joined table,
// the sample's name in the poster's texts. Pure: no DOM.
// ============================================================

import { compilePattern, parseFileName } from './filenameMeta.js';
import { infographicToConfig } from './infographic.js';
import { toNumber as num } from '../util/text.js';

export const DEFAULT_PATTERN = '{sample}_{technique}';

/** A pattern that can split names into sample and technique, or its problem. */
export function sheetPattern(pattern) {
  const compiled = compilePattern(pattern);
  if (compiled.error) return { error: compiled.error };
  const names = compiled.fields.map((f) => f.name);
  if (!names.includes('sample') || !names.includes('technique')) return { error: 'needs_fields' };
  return { compiled };
}

const key = (s) => String(s).trim();

/**
 * Files by sample and technique. names: file names (data files only).
 * Returns { error, samples: [ids, in order of appearance], techniques,
 * grid: { sample: { technique: index } }, unmatched: [names],
 * duplicates: [names that repeat a sample × technique] }.
 */
export function groupFiles(names, pattern) {
  const { compiled, error } = sheetPattern(pattern);
  const out = { error: error || null, samples: [], techniques: [], grid: {}, unmatched: [], duplicates: [] };
  if (error) return out;
  names.forEach((name, i) => {
    const r = parseFileName(name, compiled);
    if (!r.ok) { out.unmatched.push(name); return; }
    const s = key(r.meta.sample), tech = key(r.meta.technique).toLowerCase();
    if (!out.grid[s]) { out.grid[s] = {}; out.samples.push(s); }
    if (!out.techniques.includes(tech)) out.techniques.push(tech);
    if (out.grid[s][tech] !== undefined) { out.duplicates.push(name); return; }
    out.grid[s][tech] = i;
  });
  return out;
}

/**
 * The technique of each template panel: the one set on it; else a
 * technique of the batch named in its file name (the longest, so
 * "uvvis_kinetics" beats "uv"); else what the pattern reads in it.
 */
export function panelTechniques(panels, pattern, techniques = []) {
  const { compiled } = sheetPattern(pattern);
  const known = [...techniques].sort((a, b) => b.length - a.length);
  return panels.map((p) => {
    if (p.technique) return key(p.technique).toLowerCase();
    const name = String(p.fileName || '').toLowerCase();
    const hit = known.find((tech) => name.includes(tech));
    if (hit) return hit;
    if (!compiled || !p.fileName) return null;
    const r = parseFileName(p.fileName, compiled);
    return r.ok ? key(r.meta.technique).toLowerCase() : null;
  });
}

/**
 * What a batch will make: per sample, the file of each panel (null if
 * that sample has no file of the panel's technique), and which samples
 * go into the comparison of each panel.
 */
export function batchPlan(group, techniques) {
  const sheets = group.samples.map((s) => ({
    sample: s,
    files: techniques.map((tech) => (tech && group.grid[s][tech] !== undefined ? group.grid[s][tech] : null)),
  }));
  const comparison = techniques.map((tech) => group.samples.filter((s) => tech && group.grid[s][tech] !== undefined));
  return { sheets, comparison };
}

/** {sample} in a text: the sample's name (its id if it has none). */
export const fillSample = (text, name) => String(text ?? '').replace(/\{sample\}/g, name);

/** A poster with {sample} filled in every text. */
export function posterFor(poster, name) {
  if (!poster) return null;
  return {
    ...poster,
    title: fillSample(poster.title, name), subtitle: fillSample(poster.subtitle, name),
    authors: fillSample(poster.authors, name), footer: fillSample(poster.footer, name),
    notes: (poster.notes || []).map((n) => fillSample(n, name)),
  };
}

/**
 * A designed page with {sample} filled in every text of its blocks: the
 * same page (header, footer, logos…) for every sheet of a batch, each
 * with its own sample's name where the page says {sample}.
 */
export function pageFor(page, name) {
  if (!page || typeof page !== 'object') return page ?? null;
  const FIELDS = ['text', 'caption', 'label', 'heading', 'tex', 'alt', 'contact', 'value', 'unit'];
  return {
    ...page,
    blocks: (Array.isArray(page.blocks) ? page.blocks : []).map((b) => {
      const out = { ...b };
      for (const f of FIELDS) if (typeof b[f] === 'string') out[f] = fillSample(b[f], name);
      return out;
    }),
  };
}

/** y at x by linear interpolation on (xs ascending, ys); NaN outside. */
function interp(xs, ys, x) {
  if (!(x >= xs[0] && x <= xs[xs.length - 1])) return NaN;
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid; else hi = mid;
  }
  if (xs[hi] === xs[lo]) return ys[lo];
  const f = (x - xs[lo]) / (xs[hi] - xs[lo]);
  return ys[lo] + f * (ys[hi] - ys[lo]);
}

/**
 * Curves of several files in one table: x of the first (ascending), each
 * other curve interpolated onto it (empty outside its range).
 * curves: [{ label, x: [], y: [] }]. Returns { columns: [x, y1, …],
 * interpolated: [labels that needed it] }.
 */
export function joinCurves(curves) {
  const clean = curves.map((c) => {
    const pts = c.x.map((v, i) => [num(v), num(c.y[i])]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)).sort((a, b) => a[0] - b[0]);
    return { label: c.label, xs: pts.map((p) => p[0]), ys: pts.map((p) => p[1]) };
  });
  if (!clean.length || !clean[0].xs.length) return { columns: [[]], interpolated: [] };
  const grid = clean[0].xs;
  const interpolated = [];
  const columns = [grid.slice()];
  clean.forEach((c, k) => {
    const same = k === 0 || (c.xs.length === grid.length && c.xs.every((v, i) => v === grid[i]));
    if (!same) interpolated.push(c.label);
    columns.push(same ? c.ys.slice() : grid.map((x) => interp(c.xs, c.ys, x)));
  });
  return { columns, interpolated };
}

/** CSV text of columns with a header row (empty cells for NaN). */
export function columnsToCSV(header, columns) {
  const q = (s) => (/[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
  const rows = [header.map(q).join(',')];
  const n = Math.max(...columns.map((c) => c.length));
  for (let i = 0; i < n; i++) rows.push(columns.map((c) => (Number.isFinite(c[i]) ? String(c[i]) : '')).join(','));
  return `${rows.join('\n')}\n`;
}

/**
 * The recipe of a template panel for one sample's file (annotations kept
 * or not), or for a comparison: every joined column shown, no per-column
 * styles or annotations of the template (they were for one file).
 */
export function recipeForSample(recipe, { annotations = true } = {}) {
  const r = JSON.parse(JSON.stringify(recipe || {}));
  if (!annotations) delete r.annotations;
  // The template's series had its file's name and sample: each file's
  // series takes its own (and is tied to its sample by name or file).
  for (const conf of Object.values(r.series || {})) {
    if (conf && typeof conf === 'object') for (const k of ['sample', 'label', 'name', 'linkedSample']) delete conf[k];
  }
  return r;
}
export function recipeForComparison(recipe, n) {
  const r = JSON.parse(JSON.stringify(recipe || {}));
  // The look of the template's first series (points, width…) for every
  // curve; its colour, sample, name and error column were its own.
  const cols = recipe?.columns || {};
  const first = [...(cols.selected_y || cols.y || [])][0] ?? Object.keys(r.series || {})[0];
  const look = { ...(r.series?.[first] || {}) };
  for (const k of ['color', 'sample', 'label', 'name', 'errorColumn', 'linkedSample']) delete look[k];
  delete r.annotations;
  delete r.series;
  delete r.highlight;
  const ys = Array.from({ length: n }, (_, i) => i + 1);
  if (Object.keys(look).length) r.series = Object.fromEntries(ys.map((i) => [i, { ...look }]));
  r.columns = { x: 0, selected_y: ys };
  return r;
}

/**
 * The YAML (object) of a batch: the infographic with each panel naming
 * its technique instead of its file, and the `batch` section.
 */
export function batchToConfig(mosaic, { project = null, pattern = DEFAULT_PATTERN, techniques = [], sheets = true, comparison = true } = {}) {
  // Every panel with a recipe counts, file or not.
  const panels = mosaic.panels.map((p, k) => ({ ...p, fileName: p.fileName || `panel_${k + 1}` }));
  const { config, skipped } = infographicToConfig({ ...mosaic, panels }, { project });
  const kept = panels.map((_, k) => k).filter((k) => !skipped.includes(k));
  config.panels = config.panels.map((p, i) => {
    const { file: _file, ...rest } = p;
    return { technique: techniques[kept[i]] || '', ...rest };
  });
  const out = {};
  for (const [k, v] of Object.entries(config)) {
    if (k === 'panels') out.batch = { pattern, sheets, comparison };
    out[k] = v;
  }
  return { config: out, skipped, missing: kept.filter((k) => !techniques[k]) };
}

/** A name safe in a .zip and on any disk (ASCII, no spaces). */
export const asciiName = (s, fallback = 'x') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || fallback;
