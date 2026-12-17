// ============================================================
// SCIENCE — DESIGN OF EXPERIMENTS — THE TABLE OF RUNS
// ============================================================
// A designed experiment is a table: one row per run, one column per
// factor (or mixture component) and per response. The recipe's `design:`
// section says which column is which, by name:
//
//   design:
//     factors:    {Temperature: [150, 250], Time: [1, 5], Lamp: [UV, Vis]}
//     components: {TiO2: [0.6, 1], N: [0, 0.2], C: [0, 0.2]}   # bounds
//     total: 1
//     responses:  {Eg: {goal: minimize, low: 2.8, high: 3.2}}
//     model: quadratic | scheffe_quadratic | …   (models.js)
//     process_model: linear | interactions | quadratic   # components and
//     crossing: kcv | full                                 factors together
//     reduce: 0.1        # drop terms with p above it (hierarchy kept)
//   A response can come from the spectra: {from: 'Eg', file_column: File}
//   takes, for each run, the result field of the file named in its row.
//   A response measured several times per run: {replicates: [Y1, Y2, Y3]}
//   (or a number n: the columns "<name> 1" … "<name> n"); its value in a
//   run is their mean, and the repeats give the run's spread (S/N).
//     taguchi: {sn: larger | smaller | nominal}   # Taguchi's analysis
//                (none: from each response's goal); main effects model
//
// A factor's range (low, high) codes it to −1 … +1 (none: the range of
// its column); a categorical factor (text, or levels listed) is coded by
// effects (−1, +1 for two levels). Components with lower bounds become
// L-pseudo-components, x' = (x − L) / (total − ΣL), so the model and the
// ternary plot use the region that can be made.
// Components and factors together (a mixture made under process
// conditions): the point is the pseudo-components, then the coded
// factors; the model crosses the two (models.js mixtureProcessTerms).
// Pure: the table and the section in, the runs and their roles out.
// ============================================================

import { MODELS, PROCESS_MODELS, CROSSINGS, isMixtureModel } from './models.js';

export const GOALS = ['maximize', 'minimize', 'target', 'none'];

const norm = (s) => String(s ?? '').trim().toLowerCase();

/** The column a name stands for: exact, then any case, then the column name starting with it ("Temp" → "Temp (°C)"). */
export function findColumn(name, names) {
  const n = norm(name);
  let i = names.findIndex((c) => c === name);
  if (i < 0) i = names.findIndex((c) => norm(c) === n);
  if (i < 0) i = names.findIndex((c) => norm(c).startsWith(n) && /^[\s(\[/_-]/.test(norm(c).slice(n.length)));
  return i;
}

const asNumber = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v.replace(',', '.'))) ? Number(v.replace(',', '.')) : NaN);

/** A map {name: spec} or a list of names → [[name, spec]]. */
const entries = (m) => (Array.isArray(m) ? m.map((k) => [String(k), null]) : m && typeof m === 'object' ? Object.entries(m) : []);

/**
 * The design section with defaults, before any table.
 * @returns {{ factors, components, total, responses, model, reduce, figure }}
 */
export function resolveDesignSpec(spec = {}) {
  const s = spec && typeof spec === 'object' ? spec : {};
  const factors = entries(s.factors).map(([name, v]) => {
    const list = Array.isArray(v) ? v : v && typeof v === 'object' ? (v.levels || [v.low, v.high]) : null;
    const nums = list ? list.map(asNumber) : [];
    const categorical = (v && typeof v === 'object' && !Array.isArray(v) && v.type === 'categorical') || (list && list.some((x) => typeof x === 'string' && !Number.isFinite(asNumber(x))));
    return categorical
      ? { name, type: 'categorical', levels: list ? list.map(String) : null }
      : { name, type: 'numeric', low: list && Number.isFinite(nums[0]) ? Math.min(nums[0], nums[1] ?? nums[0]) : null, high: list && Number.isFinite(nums[1]) ? Math.max(nums[0], nums[1]) : null };
  });
  const components = entries(s.components).map(([name, v]) => {
    const b = Array.isArray(v) ? v.map(asNumber) : [];
    return { name, lower: Number.isFinite(b[0]) ? b[0] : 0, upper: Number.isFinite(b[1]) ? b[1] : null };
  });
  const responses = entries(s.responses).map(([name, v]) => {
    const o = v && typeof v === 'object' ? v : {};
    const num = (k) => (Number.isFinite(asNumber(o[k])) ? asNumber(o[k]) : null);
    return {
      name,
      goal: GOALS.includes(o.goal) ? o.goal : 'none',
      low: num('low'), high: num('high'), target: num('target'),
      weight: num('weight') ?? 1, importance: num('importance') ?? 1,
      // Filled from the spectra's results in the same run (services/run.js):
      // the result field, and the column with each run's file.
      ...(typeof o.from === 'string' && o.from ? { from: o.from, fileColumn: typeof o.file_column === 'string' ? o.file_column : 'File' } : {}),
      // Repeats of the measurement in each run: their columns, or how many ("<name> 1" …).
      ...(Array.isArray(o.replicates) && o.replicates.length >= 2 ? { replicates: o.replicates.map(String) }
        : Number.isInteger(o.replicates) && o.replicates >= 2 && o.replicates <= 50 ? { replicates: Array.from({ length: o.replicates }, (_, i) => `${name} ${i + 1}`) } : {}),
    };
  });
  const tg = s.taguchi === true ? {} : s.taguchi && typeof s.taguchi === 'object' ? s.taguchi : null;
  const mixture = components.length > 0;
  const model = MODELS.includes(s.model) && isMixtureModel(s.model) === mixture
    // Taguchi's arrays hold main effects only: a linear model unless another is asked for.
    ? s.model : (mixture ? 'scheffe_quadratic' : tg ? 'linear' : 'quadratic');
  const both = mixture && factors.length > 0;
  return {
    factors, components, responses, model, mixture,
    // With both: the process model and how it is crossed with the mixture's.
    ...(both ? {
      processModel: PROCESS_MODELS.includes(s.process_model) ? s.process_model : 'linear',
      crossing: CROSSINGS.includes(s.crossing) ? s.crossing : 'kcv',
    } : {}),
    total: Number.isFinite(asNumber(s.total)) && asNumber(s.total) > 0 ? asNumber(s.total) : null,
    reduce: Number.isFinite(asNumber(s.reduce)) && asNumber(s.reduce) > 0 && asNumber(s.reduce) < 1 ? asNumber(s.reduce) : null,
    figure: s.figure && typeof s.figure === 'object' ? s.figure : {},
    taguchi: tg ? { sn: ['larger', 'smaller', 'nominal'].includes(tg.sn) ? tg.sn : null } : null,
  };
}

/**
 * The runs of a table under a design section.
 * @param {object} spec    resolveDesignSpec()'s, or the raw section
 * @param {{ columns: Array<Array>, names: string[] }} table  columns of values (numbers or text)
 * @returns {{ spec, factors, components, responses, runs: number, coded: number[][] (each run's model point),
 *             real: number[][], problems: [{ key, params }] }}
 */
export function designTable(rawSpec, { columns, names }) {
  const spec = rawSpec?.model !== undefined && Array.isArray(rawSpec?.factors) ? rawSpec : resolveDesignSpec(rawSpec);
  const problems = [];
  const rowsN = Math.max(0, ...columns.map((c) => c.length));
  const col = (name, role) => {
    const i = findColumn(name, names);
    if (i < 0) problems.push({ key: 'doe.problem.no_column', params: { name, role } });
    return i;
  };
  const factors = spec.factors.map((f) => ({ ...f, index: col(f.name, 'factor') })).filter((f) => f.index >= 0);
  const components = spec.components.map((c) => ({ ...c, index: col(c.name, 'component') })).filter((c) => c.index >= 0);
  const responses = spec.responses.map((r) => {
    if (!r.replicates) return { ...r, index: col(r.name, 'response') };
    // Its repeats: each a column (those not found are said once).
    const idx = r.replicates.map((n) => findColumn(n, names));
    const missing = r.replicates.filter((_, i) => idx[i] < 0);
    if (missing.length) problems.push({ key: 'doe.problem.no_column', params: { name: missing.join(', '), role: 'response' } });
    const found = idx.filter((i) => i >= 0);
    return { ...r, index: found.length ? found[0] : -1, repeatIndex: found };
  }).filter((r) => r.index >= 0);
  if (!factors.length && !components.length) problems.push({ key: 'doe.problem.no_factors', params: {} });

  // Each factor's range or levels, from its column when not given.
  for (const f of factors) {
    const vals = columns[f.index];
    if (f.type === 'numeric') {
      const nums = vals.map(asNumber);
      if (nums.some((v, r) => !Number.isFinite(v) && vals[r] !== null && vals[r] !== undefined && String(vals[r]).trim() !== '')) {
        // Text in a factor: it is categorical.
        f.type = 'categorical';
      } else {
        const fin = nums.filter(Number.isFinite);
        if (f.low === null) f.low = Math.min(...fin);
        if (f.high === null) f.high = Math.max(...fin);
        if (!(f.high > f.low)) problems.push({ key: 'doe.problem.one_level', params: { name: f.name } });
        continue;
      }
    }
    if (!f.levels) f.levels = [...new Set(vals.filter((v) => v !== null && v !== undefined && String(v).trim() !== '').map(String))];
    if (f.levels.length < 2) problems.push({ key: 'doe.problem.one_level', params: { name: f.name } });
  }
  // Mixture: the total (from the rows when not given) and the bounds.
  let total = spec.total;
  if (components.length) {
    const sums = Array.from({ length: rowsN }, (_, r) => components.reduce((a, c) => a + asNumber(columns[c.index][r]), 0)).filter(Number.isFinite);
    if (total === null) total = sums.length ? Math.round(median(sums) * 1e6) / 1e6 : 1;
    if (sums.some((s) => Math.abs(s - total) > 1e-3 * total)) problems.push({ key: 'doe.problem.total', params: { total } });
    const sumL = components.reduce((a, c) => a + c.lower, 0);
    if (sumL >= total) problems.push({ key: 'doe.problem.bounds', params: { total } });
    for (const c of components) if (c.upper === null) c.upper = total - (sumL - c.lower);
  }

  // Each factor's coded columns: one for a numeric factor (−1…+1), k − 1
  // for a categorical one with k levels (effect coding).
  const codeFactor = (f, v) => {
    if (f.type === 'numeric') return [((2 * (asNumber(v) - f.low)) / (f.high - f.low)) - 1];
    const k = f.levels.indexOf(String(v));
    if (k < 0) return f.levels.slice(1).map(() => NaN);
    return f.levels.slice(1).map((_, j) => (k === j + 1 ? 1 : k === 0 ? -1 : 0));
  };
  const sumL = components.reduce((a, c) => a + c.lower, 0);
  const pseudo = (c, v) => (asNumber(v) - c.lower) / ((total ?? 1) - sumL);

  // A point: the pseudo-components first, then the coded factors.
  const coded = [], real = [], kept = [];
  for (let r = 0; r < rowsN; r++) {
    const point = [...components.map((c) => pseudo(c, columns[c.index][r])), ...factors.flatMap((f) => codeFactor(f, columns[f.index][r]))];
    const raw = [...components.map((c) => asNumber(columns[c.index][r])), ...factors.map((f) => (f.type === 'numeric' ? asNumber(columns[f.index][r]) : String(columns[f.index][r])))];
    if (point.some((v) => !Number.isFinite(v))) continue;
    coded.push(point);
    real.push(raw);
    kept.push(r);
  }
  if (coded.length < rowsN) problems.push({ key: 'doe.problem.rows_skipped', params: { n: rowsN - coded.length } });
  // The variables of the model: a numeric factor is one, a categorical one k − 1.
  const variables = [
    ...components.map((c) => ({ name: c.name, numeric: true, component: c })),
    ...factors.flatMap((f) => (f.type === 'numeric' ? [{ name: f.name, numeric: true, factor: f }] : f.levels.slice(1).map((lv) => ({ name: f.levels.length > 2 ? `${f.name}[${lv}]` : f.name, numeric: false, factor: f })))),
  ];
  const q = components.length;
  // Where each factor's coded columns start in a point.
  const at = [];
  factors.reduce((o, f) => { at.push(o); return o + (f.type === 'numeric' ? 1 : f.levels.length - 1); }, q);
  const factorReal = (point) => factors.map((f, i) => {
    if (f.type === 'numeric') return f.low + ((point[at[i]] + 1) / 2) * (f.high - f.low);
    // A categorical factor: the level its effect columns point to.
    const cols = point.slice(at[i], at[i] + f.levels.length - 1);
    const k = cols.findIndex((v) => v > 0.5);
    return k >= 0 ? f.levels[k + 1] : cols.every((v) => v < -0.5) ? f.levels[0] : null;
  });
  return {
    spec, factors, components, responses, total, variables,
    mixture: components.length > 0, q, factorAt: at,
    runs: coded.length, rowIndex: kept, coded, real,
    // A response's value in each run (the mean of its repeats), and its repeats.
    response: (resp) => kept.map((r) => {
      if (!resp.repeatIndex) return asNumber(columns[resp.index][r]);
      const v = resp.repeatIndex.map((i) => asNumber(columns[i][r])).filter(Number.isFinite);
      return v.length ? v.reduce((a, x) => a + x, 0) / v.length : NaN;
    }),
    repeats: (resp) => kept.map((r) => (resp.repeatIndex || [resp.index]).map((i) => asNumber(columns[i][r]))),
    problems,
    // From the model's point back to real units, and the other way.
    // Real values: the components' proportions, then each factor's value
    // (a categorical one: its level).
    toReal: (point) => [...components.map((c, i) => c.lower + point[i] * ((total ?? 1) - sumL)), ...factorReal(point)],
    fromReal: (values) => [...components.map((c, i) => pseudo(c, values[i])), ...factors.flatMap((f, i) => codeFactor(f, values[q + i]))],
  };
}

function median(a) {
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/**
 * A table of runs from text (CSV, semicolon or tab separated, quotes
 * allowed; with ';' or tabs a decimal comma is read): the first row with
 * as many cells as the widest row is the header. Numbers stay numbers,
 * the rest text; an empty cell is null.
 * @returns {{ names: string[], columns: Array<Array<number|string|null>> } | null}
 */
export function parseRunTable(text) {
  const lines = String(text ?? '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '' && !/^\s*#/.test(l));
  if (lines.length < 2) return null;
  const counts = { '\t': 0, ';': 0, ',': 0 };
  for (const d of Object.keys(counts)) counts[d] = lines.slice(0, 10).reduce((a, l) => a + (l.split(d).length - 1), 0);
  const delim = counts['\t'] >= lines.length - 1 && counts['\t'] > 0 ? '\t' : counts[';'] >= lines.length - 1 && counts[';'] > 0 ? ';' : ',';
  const decimalComma = delim !== ',';
  const split = (l) => {
    const out = [];
    let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === delim) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };
  const rows = lines.map(split);
  const width = Math.max(...rows.map((r) => r.length));
  const h = rows.findIndex((r) => r.length === width);
  const names = rows[h].map((s, i) => s || `Col ${i}`);
  const value = (s) => {
    if (s === undefined || s === '') return null;
    const t = decimalComma ? s.replace(/^(-?\d+),(\d+)$/, '$1.$2') : s;
    return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t) ? Number(t) : s;
  };
  const columns = names.map((_, c) => rows.slice(h + 1).map((r) => value(r[c])));
  return { names, columns };
}
