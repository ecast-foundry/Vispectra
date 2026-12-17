// ============================================================
// SERVICES — RUN: recipes on files, without the app (the command line)
// ============================================================
// The same steps the app takes when a recipe meets a file, with nobody
// to ask: each file is read (compile), its table turned if it needs it,
// its columns chosen by the recipe, its treatment applied, and what
// came out kept: results, warnings, the record of each step, a Markdown
// summary and a long table of every value.
//
// Where the app would ask (which column, a file that does not look like
// what the recipe expects), the proposed answer is taken and said
// (`by_default`), as ADR-0107 asks: never in silence. A file that does
// not look like the recipe's (`expect`) is left untreated unless `force`.
//
// Several recipes: each file goes to its recipe as in the app
// (services/route.js: by name, pattern, content, or the only one).
//
// Pure apart from the injected `compile` (src/main.js compile).
// ============================================================

import { readDiagText } from './readDiag.js';
import { parseYAML } from './yaml.js';
import { recipeFromConfig, resolveColumns, checkExpect, relabel, exportPlan } from './recipe.js';
import { validateRecipe } from './recipeSchema.js';
import { routeFiles, configForFile, contentOf } from './route.js';
import { findWorkProject, projectRecipes } from './project.js';
import { detectLayouts, applyLayout, layoutNames } from './layout.js';
import { deduplicateColumns, guessXColumn, columnProfile, isUninformative } from './columns.js';
import { guessColumnNames, guessColumnTimes } from './seriesTimes.js';
import { applyPipelineDetailed } from './pipeline.js';
import { flattenValues, runBatch } from './batch.js';
import { readingOf, auditForAssistant } from './audit.js';
import { measureSvg, figureChecks } from '../plot/checks.js';
import { figureLimits } from '../plot/sizes.js';
import { analyzeDesign, designValues, designSummary } from '../science/doe/index.js';
import { parseRunTable, resolveDesignSpec } from '../science/doe/table.js';

export const RUN_FORMAT = 1;

/** A recipe from its text: { id, name, config, problems } (problems: validateRecipe's). */
export function loadRecipe(text, id = 'recipe') {
  let config;
  try { config = parseYAML(String(text ?? '')); } catch (e) {
    return { id, name: id, config: null, problems: [{ path: '', code: 'RECIPE_YAML', params: { message: String(e?.message || e) } }] };
  }
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return { id, name: id, config: null, problems: [{ path: '', code: 'RECIPE_NOT_A_MAPPING', params: { got: Array.isArray(config) ? 'list' : typeof config } }] };
  }
  // Problems are said, and the recipe is still applied, as in the app:
  // what it does not understand is left out.
  const problems = validateRecipe(config);
  const r = recipeFromConfig(config);
  return { id, name: r.meta.name || id, config, problems };
}

const label = (names, i) => (names?.[i] ? String(names[i]) : `Col ${i}`);

/**
 * One recipe (its config, already chosen for this file) on one file.
 * @param {object} file    { name, path?, size? } plus what compile needs
 * @param {object|null} config  the recipe's YAML as an object (null: just read the file)
 * @param {object} o       { compile, force, recipeName, t }
 */
export async function runOne(file, config, { compile, force = false, recipeName = '', t = null, compiled = null, figure = null, doeFigure = null, earlier = [], givenNames = null } = {}) {
  const say = (key, params = {}) => (t ? t(key, params) : key);
  const out = { name: file.name, recipe: recipeName || null, status: 'ok', notes: [], by_default: [], diagnostics: [], results: [] };
  let result;
  // A recipe's data.commas answers how to read the commas a file leaves open.
  const commas = config?.data?.commas || null;
  try {
    result = compiled || await compile(file, commas ? { commas } : {});
    if (commas && result?.status === 'needs_disambiguation' && compiled) result = await compile(file, { commas });
  } catch (e) {
    return { ...out, status: 'failed', diagnostics: [{ severity: 'error', code: 'RUN_READ_FAILED', params: { message: String(e?.message || e) } }] };
  }
  if (!result || !result.columns || ['failed', 'needs_disambiguation'].includes(result.status)) {
    const first = (result?.diagnostics || []).find((d) => d.severity === 'error');
    return { ...out, status: 'failed', reading: readingOf(result), diagnostics: [{ severity: 'error', code: result?.status === 'needs_disambiguation' ? 'RUN_AMBIGUOUS_FORMAT' : 'RUN_COMPILE_FAILED', params: { reason: first ? readDiagText(first, { ...(t ? { t } : {}), name: file.name }) : result?.status || 'no columns', ...(first ? { code: first.code } : {}) } }] };
  }
  const own = config ? configForFile(config, file.name, file.path || file.name) : null;
  const recipe = own ? recipeFromConfig(own) : null;
  const patch = recipe?.patch || {};

  // Spectra in rows, X in the header, x/y pairs: the proposed reading,
  // unless the recipe says keep. Without a recipe's word, it is said.
  const [proposal] = detectLayouts(result);
  let table, names, after = {}, datesAt = null;
  if (proposal && recipe?.layout !== 'keep') {
    const lay = applyLayout(proposal, result, 0);
    table = lay.columns;
    names = layoutNames(lay, result, guessColumnNames) || {};
    after.layout = proposal.kind;
    if (!recipe?.layout) out.by_default.push({ question: 'layout', answer: 'apply', kind: proposal.kind });
  } else {
    // Repeated columns are merged, unless the recipe counts the file's columns as they are.
    const keepAll = Boolean(own?.columns);
    const d = deduplicateColumns(result.columns);
    const merged = !keepAll && d.unique.length < result.columns.length;
    table = merged ? d.unique : result.columns;
    const idx = merged ? d.originalIndices : result.columns.map((_, i) => i);
    names = givenNames || guessColumnNames(result.preamble || [], idx, result.firstRow) || {};
    // A first column of dates or times (compiler/dates.js): where it is now.
    if (result.datetime) datesAt = { ...result.datetime, column: idx.indexOf(result.datetime.column ?? 0) };
    if (merged) after.duplicate_columns_merged = result.columns.length - d.unique.length;
  }
  out.reading = readingOf(result, after);

  // A designed experiment (design:): the table of runs, its models and figure.
  if (recipe?.design) return runDesign(out, { file, recipe, recipeName, table, names, doeFigure, earlier });

  // Columns: the recipe's criteria, its indices, or a guess (said).
  let x, y;
  if (recipe?.columns) {
    const r = resolveColumns(recipe.columns, { columns: table, names });
    out.notes.push(...r.notes);
    for (const q of r.questions) out.by_default.push({ question: q.id, key: q.key, params: q.params, answer: q.default });
    x = r.x;
    y = r.y;
  } else {
    const cc = patch.columnConfig || {};
    x = Number.isInteger(cc.x) && cc.x < table.length ? cc.x : guessXColumn(table, names);
    if (Array.isArray(cc.selectedY)) y = cc.selectedY.filter((i) => i !== x && i < table.length);
    else if (cc.selectedY === 'first') y = null;
  }
  const candidates = table.map((_, i) => i).filter((i) => i !== x && !isUninformative(columnProfile(table[i])) && columnProfile(table[i]).kind !== 'index');
  if (!Array.isArray(y) || !y.length) y = patch.columnConfig?.selectedY === 'first' ? candidates.slice(0, 1) : candidates;
  if (!y.length) return { ...out, status: 'failed', diagnostics: [{ severity: 'error', code: 'RUN_NO_Y_COLUMNS', params: {} }] };
  out.x = { index: x, name: label(names, x), ...(datesAt && datesAt.column === x ? { dates: datesAt.kind } : {}) };
  out.y = y.map((i) => ({ index: i, name: label(names, i) }));

  // Does the file look like what the recipe was written for?
  let treat = true;
  if (recipe?.expect) {
    const qs = checkExpect(recipe.expect, { x: table[x] || [], nSeries: y.length });
    for (const q of qs) {
      const answer = force ? 'apply' : q.default;
      out.by_default.push({ question: q.id, key: q.key, params: q.params, answer });
      if (answer === 'style' || answer === 'cancel') treat = false;
    }
    if (!treat) {
      out.status = 'not_its_data';
      out.notes.push({ key: 'recipe.note.style_only', params: {}, severity: 'warn' });
    }
  }

  // Legend names, series times and units.
  const legend = recipe?.labels ? { ...names, ...relabel(recipe.labels, names, y) } : names;
  const sc = patch.science || {};
  const units = {
    xUnit: sc.xUnit || result.units?.xUnit || 'unknown',
    yQuantity: sc.yQuantity || result.units?.yQuantity || 'unknown',
  };
  const times = {}, conc = {}, temps = {}, labels = {};
  for (const i of y) {
    const s = patch.seriesConfig?.[i] || {};
    if (Number.isFinite(Number(s.time)) && s.time !== null && s.time !== '') times[i] = Number(s.time);
    if (Number.isFinite(Number(s.conc)) && s.conc !== null && s.conc !== '') conc[i] = Number(s.conc);
    if (Number.isFinite(Number(s.temp)) && s.temp !== null && s.temp !== '') temps[i] = Number(s.temp);
    labels[i] = s.label || legend[i] || label(names, i);
  }
  let timeUnit = sc.timeUnit || 'min';
  if (recipe?.times === 'header') {
    const g = guessColumnTimes(result.preamble || [], table.map((_, i) => i), result.firstRow);
    const found = g ? y.filter((i) => Number.isFinite(g.times[i])) : [];
    if (found.length) { found.forEach((i) => { times[i] = g.times[i]; }); timeUnit = g.unit; out.notes.push({ key: 'recipe.note.times', params: { n: found.length } }); }
    else out.notes.push({ key: 'recipe.note.no_times', params: {}, severity: 'warn' });
  }

  const pipeline = treat ? (sc.pipeline || []) : [];
  if (pipeline.length) out.notes.push({ key: 'recipe.note.treatment', params: { n: pipeline.length } });
  const r = applyPipelineDetailed(table, x, y, pipeline, { ...units, series: { times, conc, temps, labels, timeUnit, concUnit: sc.concUnit || 'mg/L', tempUnit: 'K' } });
  out.units = units;
  out.outUnits = r.units;
  out.pipeline = pipeline;
  out.results = r.results;
  out.diagnostics = r.diagnostics;
  out.labels = labels;
  out.processed = { x: r.columns[x], y: y.map((i) => ({ name: labels[i], values: r.columns[i] })) };
  out.record = auditForAssistant({ ...r.audit, file: { name: file.name, rows: table[0]?.length ?? 0, columns: table.length, x: out.x.name, ...units, reading: out.reading }, ...(recipe ? { recipe: { name: recipeName, columns: { x: out.x.name, y: out.y.map((c) => c.name) }, decided: out.notes.map((n) => say(n.key, n.params)) } } : {}) });
  // The figure, drawn as the app exports it (injected: plot/headless.js figureSVG).
  if (figure) {
    try {
      const f = figure({
        columns: r.columns, xIndex: x, yIndices: y, patch, labels, units: r.units,
        dates: datesAt && datesAt.column === x ? datesAt : null,
        // Each series' time, concentration, temperature: for graph.colorBy.
        values: { time: times, conc, temp: temps, timeUnit, concUnit: sc.concUnit || 'mg/L', tempUnit: 'K' },
        overlays: r.figureOverlays || [], results: r.results, steps: pipeline, changed: r.changed || [],
        focus: treat ? recipe?.focus : null, highlight: treat ? recipe?.highlight : null,
        transparent: recipe?.export?.transparent === true,
      });
      if (f) {
        out.figure = { svg: f.svg, width: f.width, height: f.height };
        out.notes.push(...(f.notes || []));
        // Text and lines at the printed size, as the app checks them before export (plot/checks.js).
        const limits = figureLimits(patch.graphConfig?.template);
        out.figure.checks = { ...figureChecks(measureSvg(f.svg), limits), journal: limits.journal, widthCm: Number((f.width * 2.54 / 96).toFixed(1)), heightCm: Number((f.height * 2.54 / 96).toFixed(1)) };
        for (const p of out.figure.checks.problems) out.notes.push({ ...p, severity: 'warn' });
        const plan = recipe?.export ? exportPlan(recipe.export, { file: file.name, recipe: recipeName }) : null;
        if (plan?.name) out.figure.name = plan.name;
        if (plan?.format && plan.format !== 'svg') out.figure.asked = plan.format;
      }
    } catch (e) {
      out.diagnostics.push({ severity: 'warn', code: 'RUN_FIGURE_FAILED', params: { message: String(e?.message || e) } });
    }
  }
  out.tidy = [];
  for (const res of r.results) {
    const column = res.column === null || res.column === undefined ? 'series' : labels[res.column] ?? `Col ${res.column}`;
    for (const row of flattenValues(res.result.values)) out.tidy.push({ file: file.name, recipe: recipeName || '', column, step: res.step + 1, op: res.op, ...row });
  }
  const worst = Math.max(0, ...out.diagnostics.map((d) => ({ error: 3, warn: 2, info: 1 }[d.severity] || 0)));
  if (out.status === 'ok' && worst >= 3) out.status = 'errors';
  else if (out.status === 'ok' && worst === 2) out.status = 'warnings';
  return out;
}

/**
 * Recipes on files. Each file to its recipe (route.js); a file no recipe
 * takes is read only. With no recipe, every file is only read.
 * @param {{ recipes: Array<{ id, text }>, files: Array<{ name, path? }>, compile, force?, t?, onFile? }} o
 */
export async function runRecipes({ recipes = [], files = [], compile, force = false, t = null, figure = null, doeFigure = null, onFile = () => {} }) {
  // A project that says which recipe goes with which files (project.js):
  // its recipes, with its files, and only those.
  const proj = findWorkProject(recipes.map((r) => ({ ...r, path: r.path || r.id })));
  let loaded, project = null;
  if (proj) {
    const others = recipes.filter((r) => r !== proj.yaml && r.id !== proj.yaml.id).map((r) => ({ ...r, path: r.path || r.id }));
    const p = projectRecipes(proj.config, others);
    project = { file: proj.yaml.id, name: p.name, problems: p.problems, unused: p.unused, uses: p.recipes.map((r) => ({ id: r.id, name: r.name, recipe: r.of, files: r.files })) };
    loaded = p.recipes.map((r) => {
      const l = loadRecipe(r.text, r.id);
      return { ...l, text: r.text, name: r.name, config: l.config ? { ...l.config, files: r.files } : null };
    });
  } else loaded = recipes.map((r) => ({ ...loadRecipe(r.text, r.id), text: r.text }));
  const usable = loaded.filter((r) => r.config);
  // A project names its files: the rest (its figures, a README, a
  // manifest) are left aside, and said.
  if (project) {
    const taken = routeFiles(usable.map((r) => ({ id: r.id, files: recipeFromConfig(r.config).files })), files.map((f) => ({ name: f.name, path: f.path || f.name })));
    const keep = files.filter((_, k) => taken[k].recipe || taken[k].candidates.length);
    if (keep.length < files.length) project.aside = files.filter((f) => !keep.includes(f)).map((f) => f.path || f.name);
    files = keep;
  }
  // Several recipes: each file is read first, so that its X range can
  // choose the recipe when its name does not (route.js, by content).
  const read = [];
  if (usable.length > 1) {
    for (const f of files) {
      let r = null;
      try { r = await compile(f, {}); } catch { r = null; }
      read.push(r);
    }
  }
  const route = usable.length
    ? routeFiles(usable.map((r) => ({ id: r.id, files: recipeFromConfig(r.config).files, expect: r.config.expect, config: r.config })), files.map((f, k) => ({ name: f.name, path: f.path || f.name, ...(contentOf(read[k]) || {}) })))
    : files.map((f) => ({ name: f.name, recipe: null, by: null, candidates: [] }));
  const out = { format: RUN_FORMAT, ...(project ? { project } : {}), recipes: loaded.map(({ id, name, problems, text }) => ({ id, name, problems, text })), files: [], tidy: [] };
  // Tables of runs last: their responses may come from the spectra's results.
  const isDesign = (k) => !!usable.find((r) => r.id === route[k]?.recipe)?.config?.design;
  const order = files.map((_, k) => k).sort((a, b) => Number(isDesign(a)) - Number(isDesign(b)));
  const done = [];
  // A recipe that opens several files together (open_several: together):
  // its files become the curves of one figure (batch.js series mode: one
  // X, the others interpolated onto it), run once, as the app does.
  const together = new Set();
  for (const rec of usable) {
    if (recipeFromConfig(rec.config).openSeveral !== 'together' || rec.config.design) continue;
    const ks = order.filter((k) => route[k]?.recipe === rec.id);
    if (ks.length < 2) continue;
    const group = ks.map((k) => files[k]);
    const b = await runBatch(group, { compile: (f) => read[files.indexOf(f)] || compile(f, {}), mode: 'series' });
    if (!b.series) continue;
    ks.forEach((k) => together.add(k));
    const stem = (n) => String(n).replace(/\.[^.]+$/, '');
    const name = `${stem(group[0].name)}+${group.length - 1}`;
    const compiled = { status: 'ok', columns: b.series.rawColumns, diagnostics: b.series.diagnostics || [] };
    // The curves by their files' names; X by the first file's own name for it.
    const first = read[ks[0]] || await compile(group[0], {}).catch(() => null);
    const xName = first?.columns ? (guessColumnNames(first.preamble || [], first.columns.map((_, i) => i), first.firstRow) || {})[guessXColumn(deduplicateColumns(first.columns).unique, {})] : '';
    const curves = Object.fromEntries(Object.entries(b.series.labels).map(([i, v]) => [i, stem(v)]));
    const one = await runOne({ name, path: name }, rec.config, { compile, force, recipeName: rec.name, t, compiled, figure, earlier: out.tidy, givenNames: { 0: xName || 'X', ...curves } });
    one.together = group.map((f) => f.name);
    const failed = b.files.filter((e) => e.status !== 'ok');
    if (failed.length) one.notes.push({ key: 'several.left_out', params: { list: failed.map((e) => e.name).join(', ') }, severity: 'warn' });
    one.routed = { recipe: rec.id, by: 'together' };
    done.push([ks[0], one]);
    out.tidy.push(...(one.tidy || []));
    onFile(one, ks[0], files.length);
  }
  for (const k of order) {
    if (together.has(k)) continue;
    const f = files[k];
    const rt = route[k] || {};
    // Undecided between recipes: read only, and the candidates said (the app
    // would ask; here the answer is to name the file in a recipe's files:).
    const rec = usable.find((r) => r.id === rt.recipe) || null;
    const one = await runOne(f, rec?.config || null, { compile, force, recipeName: rec?.name || '', t, compiled: read[k] || null, figure: rec ? figure : null, doeFigure: rec ? doeFigure : null, earlier: out.tidy });
    one.routed = rec ? { recipe: rec.id, by: rt.by, ...(rt.evidence ? { evidence: rt.evidence } : {}) } : (rt.candidates?.length ? { recipe: null, by: 'undecided', candidates: rt.candidates } : null);
    done.push([k, one]);
    out.tidy.push(...(one.tidy || []));
    onFile(one, k, files.length);
  }
  // The files in the order they were given.
  out.files = done.sort((a, b) => a[0] - b[0]).map(([, one]) => one);
  return out;
}

/**
 * A table of runs under a recipe's design: section (science/doe). The
 * table is read again from the file's text, so text factors (a lamp, a
 * precursor) are kept; the columns read as spectra are the fallback.
 */
async function runDesign(out, { file, recipe, recipeName, table, names, doeFigure, earlier = [] }) {
  let tab = null;
  try { if (typeof file.text === 'function') tab = parseRunTable(await file.text()); } catch { tab = null; }
  if (!tab) tab = { columns: table, names: table.map((_, i) => label(names, i)) };
  const filled = fillFromResults(resolveDesignSpec(recipe.design), tab, earlier);
  if (filled.length) out.design_filled = filled;
  const a = analyzeDesign(recipe.design, tab);
  out.design = { ...designSummary(a), ...(filled.length ? { filled } : {}) };
  out.notes.push(...a.problems.map((p) => ({ ...p, severity: 'warn' })));
  for (const f of a.fits) {
    if (f.error) out.notes.push({ ...f.error, severity: 'warn' });
    else out.notes.push(...(f.fit.notes || []).map((n) => ({ ...n, severity: 'info' })));
  }
  const values = designValues(a);
  out.results = [{ step: 0, op: 'doe.fit', column: null, result: { values } }];
  out.tidy = flattenValues(values).map((row) => ({ file: file.name, recipe: recipeName || '', column: 'design', step: 1, op: 'doe.fit', ...row }));
  if (doeFigure && a.fits.some((f) => f.fit)) {
    try {
      const f = doeFigure({ analysis: a, patch: recipe.patch || {}, figure: recipe.design.figure || {}, transparent: recipe.export?.transparent === true });
      if (f) {
        out.figure = { svg: f.svg, width: f.width, height: f.height, kind: f.kind };
        const limits = figureLimits(recipe.patch?.graphConfig?.template);
        out.figure.checks = { ...figureChecks(measureSvg(f.svg), limits), journal: limits.journal, widthCm: Number((f.width * 2.54 / 96).toFixed(1)), heightCm: Number((f.height * 2.54 / 96).toFixed(1)) };
        for (const p of out.figure.checks.problems) out.notes.push({ ...p, severity: 'warn' });
        const plan = recipe.export ? exportPlan(recipe.export, { file: file.name, recipe: recipeName }) : null;
        if (plan?.name) out.figure.name = plan.name;
        if (plan?.format && plan.format !== 'svg') out.figure.asked = plan.format;
      }
    } catch (e) {
      out.diagnostics.push({ severity: 'warn', code: 'RUN_FIGURE_FAILED', params: { message: String(e?.message || e) } });
    }
  }
  if (!a.fits.some((f) => f.fit)) out.status = 'errors';
  else if (a.problems.length || a.fits.some((f) => f.error)) out.status = 'warnings';
  return out;
}

/**
 * Responses that come from the spectra (design.responses.X.from): each
 * run's file, named in its row, gives the value of that result field from
 * the files already treated in this run. Written into the table (a column
 * added when it is not there); what was taken, and from where, returned.
 */
export function fillFromResults(spec, tab, tidy) {
  const out = [];
  const base = (s) => String(s ?? '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '').toLowerCase();
  for (const r of spec.responses) {
    if (!r.from) continue;
    const fc = tab.names.findIndex((n) => n.toLowerCase() === r.fileColumn.toLowerCase());
    if (fc < 0) continue;
    let rc = tab.names.findIndex((n) => n === r.name);
    if (rc < 0) { tab.names.push(r.name); tab.columns.push(tab.columns[0].map(() => null)); rc = tab.names.length - 1; }
    const want = r.from.toLowerCase();
    tab.columns[fc].forEach((f, row) => {
      if (f === null || f === undefined) return;
      const hit = tidy.find((t) => base(t.file) === base(f) && (String(t.field).toLowerCase() === want || String(t.field).toLowerCase().endsWith(`.${want}`)) && Number.isFinite(Number(t.value)));
      if (!hit) return;
      tab.columns[rc][row] = Number(hit.value);
      out.push({ response: r.name, run: row + 1, file: hit.file, field: hit.field, step: hit.step, value: Number(hit.value), ...(Number.isFinite(hit.stderr) ? { stderr: hit.stderr } : {}) });
    });
  }
  return out;
}

/** A recipe problem as a sentence (the wording the app's recipe chip uses). */
export function recipeProblemText(p, t) {
  const params = { path: p.path || '—' };
  for (const [k, v] of Object.entries(p.params || {})) params[k] = Array.isArray(v) ? v.join(', ') : (v ?? '—');
  if (p.params?.format) params.format = t(`recipe.problem.format.${p.params.format}`);
  if (p.code === 'RECIPE_UNSAFE_PATTERN') params.reason = t(`recipe.unsafe.${p.params.reason}`);
  const exp = String(p.params?.expected ?? '');
  const EXPECTED = { 'odd integer': 'odd', integer: 'integer', number: 'number', boolean: 'boolean', 'list of numbers': 'numbers' };
  if (EXPECTED[exp]) params.expected = t(`recipe.problem.expected.${EXPECTED[exp]}`);
  else if (exp.startsWith('one of ')) params.expected = t('recipe.problem.expected.one_of', { values: exp.slice(7) });
  return t(`recipe.problem.${p.code}`, params) + (p.params?.suggestion ? ` ${t('recipe.problem.suggest', params)}` : '');
}
