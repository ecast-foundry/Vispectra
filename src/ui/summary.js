// What one analysis was and gave: the data (its file and SHA-256, how it
// was read), the steps in order with their parameters, every result with
// its standard error and method, Vispectra's warnings, where each method
// comes from, and the recipe that redoes it.
//
// One model of the work (buildReport), written three ways that therefore
// never disagree: Markdown for a notebook or an AI assistant ("Copy
// summary", reportMarkdown), HTML for people, ready to print to PDF
// (ui/reportHtml.js), and JSON for programs (the model itself).
// Nothing leaves the app unless the user copies or saves it.

import { t, hasTranslation } from '../i18n.js';
import { formatValue, resultLabel, isEstimate } from './resultsPanel.js';
import { groupDiagnostics, formatDiagnostic } from './sciencePanel.js';
import { CITATION } from '../citation.js';
import { SITE_URL } from './aboutPanel.js';
import { REFERENCES } from '../science/references.js';

/** The report's own format, for programs that read its JSON. */
export const REPORT_FORMAT = 1;

/** Rows of a table shown in full; the rest are counted (the TSV copy has them all). */
export const MAX_ROWS = 25;
const SKIP = new Set(['correlation', 'iterations', 'x_grid', 'width_height']);
const ICON = { error: '✗', warn: '⚠', info: 'ℹ' };

const opName = (id) => (hasTranslation(`sci.op.${id}`) ? t(`sci.op.${id}`) : id);
const paramName = (op, name) => {
  const own = `sci.op.${op}.param.${name}`;
  return t(hasTranslation(own) ? own : `sci.param.${name}`);
};
/** A cell of a Markdown table: no pipes or line breaks inside. */
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function paramValue(v) {
  if (Array.isArray(v)) return v.length === 2 && v.every((x) => typeof x === 'number') ? `${v[0]}–${v[1]}` : v.join('; ');
  if (typeof v === 'string' && hasTranslation(`sci.enum.${v}`)) return t(`sci.enum.${v}`);
  if (typeof v === 'boolean') return t(v ? 'sci.ui.yes' : 'sci.ui.no');
  return String(v);
}

/** "1. Savitzky–Golay (`smooth.savgol`): window 15, order 2". */
export function stepLine(step, i) {
  const params = Object.entries(step).filter(([k]) => !['type', 'enabled', 'pinned', 'id'].includes(k));
  const text = params.map(([k, v]) => `${paramName(step.type, k)} ${paramValue(v)}`).join(', ');
  const off = step.enabled === false ? ` — ${t('sci.summary.off')}` : '';
  return `${i + 1}. ${opName(step.type)} (\`${step.type}\`)${text ? `: ${text}` : ''}${off}`;
}

/** Splits a result's values: one-line values, and tables (lists of rows). */
function split(values) {
  const scalars = [], tables = [];
  for (const [k, v] of Object.entries(values || {})) {
    if (SKIP.has(k)) continue;
    if (Array.isArray(v) && v.length && typeof v[0] === 'object') tables.push([k, v]);
    else if (v && typeof v === 'object' && !isEstimate(v) && !Array.isArray(v)) tables.push([k, [v]]);
    else {
      const text = formatValue(v, k);
      if (text !== null) scalars.push([k, text]);
    }
  }
  return { scalars, tables };
}

/** A list of rows ({ center, center_se, fwhm… }) as a table: its head and its cells as text. */
function rowsTable(rows) {
  const cols = [];
  rows.forEach((r) => Object.keys(r).forEach((k) => { if (!cols.includes(k) && !k.endsWith('_se') && !SKIP.has(k)) cols.push(k); }));
  const used = cols.filter((c) => rows.some((r) => r[c] !== null && r[c] !== undefined && r[c] !== ''));
  return {
    head: used.map(resultLabel),
    rows: rows.map((r) => used.map((c) => {
      const v = typeof r[c] === 'number' && typeof r[`${c}_se`] === 'number' ? { value: r[c], stderr: r[`${c}_se`], unit: null } : r[c];
      return formatValue(v, c) ?? '';
    })),
  };
}

/** The methods named by a step's estimates, once each. */
function methodsOf(list) {
  const out = new Set();
  const walk = (v) => {
    if (isEstimate(v)) { if (v.method) out.add(v.method); return; }
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  list.forEach((r) => walk(r.result?.values));
  return [...out];
}

/** A value for JSON: an estimate as {value, stderr, unit, method}; numbers as numbers. */
function plain(v) {
  if (isEstimate(v)) return { value: v.value, stderr: v.stderr ?? null, unit: v.unit ?? null, ...(v.method ? { method: v.method } : {}) };
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}

/** One step's results: its values (one series) or one row per series, and its tables. */
function stepResults(step, list, columnLabel) {
  const op = list[0].op;
  const out = { step: step + 1, op, name: opName(op), values: [], tables: [], per_series: null, nested: [], methods: methodsOf(list) };
  if (list.length === 1) {
    const r = list[0];
    if (r.column !== null && r.column !== undefined) out.series = columnLabel(r.column);
    const { scalars, tables } = split(r.result.values);
    out.values = scalars.map(([k, text]) => ({ key: k, label: resultLabel(k), text, data: plain(r.result.values[k]) }));
    out.tables = tables.map(([k, rows]) => ({ key: k, label: resultLabel(k), ...rowsTable(rows), data: plain(rows) }));
  } else {
    // One row per series, a column per value.
    const parts = list.map((r) => ({ r, ...split(r.result.values) }));
    const keys = [];
    parts.forEach((p) => p.scalars.forEach(([k]) => { if (!keys.includes(k)) keys.push(k); }));
    out.per_series = {
      keys,
      head: [t('sci.summary.series'), ...keys.map(resultLabel)],
      rows: parts.map((p) => [columnLabel(p.r.column), ...keys.map((k) => p.scalars.find(([q]) => q === k)?.[1] ?? '')]),
      data: parts.map((p) => ({ series: columnLabel(p.r.column), ...Object.fromEntries(keys.map((k) => [k, plain(p.r.result.values[k])])) })),
    };
    out.nested = [...new Set(parts.flatMap((p) => p.tables.map(([k]) => k)))].map(resultLabel);
  }
  return out;
}

/** How a file was read, in one sentence (services/audit.js readingOf). */
export function readingText(rd) {
  if (!rd) return '';
  const bits = [t('audit_read_by', { reader: hasTranslation(`audit_reader_${rd.reader}`) ? t(`audit_reader_${rd.reader}`) : rd.reader })];
  if (rd.separator) bits.push(t('audit_read_sep', { sep: rd.separator.split('+').map((q) => t(`audit_sep_${q}`)).join(' + ') }));
  if (rd.decimal) bits.push(t(`audit_read_dec_${rd.decimal}`));
  if (rd.thousands) bits.push(t(`audit_read_thousands_${rd.thousands}`));
  if (rd.header_lines) bits.push(t('audit_read_header', { n: rd.header_lines }));
  bits.push(t('audit_read_rows', { n: rd.rows, failed: rd.rows_failed }));
  if (rd.lines_left_out) bits.push(t('audit_read_left', { n: rd.lines_left_out, first: rd.first_left_out }));
  if (rd.formats_in_file) bits.push(t('audit_read_formats', { n: rd.formats_in_file }));
  if (rd.duplicate_columns_merged) bits.push(t('audit_read_dupes', { n: rd.duplicate_columns_merged }));
  if (rd.layout_note) bits.push(rd.layout_note);
  return `${bits.join('; ')}.`;
}

const unitText = (u) => [u?.xUnit && u.xUnit !== 'unknown' ? t(`sci.unit.${u.xUnit}`) : null, u?.yQuantity && u.yQuantity !== 'unknown' ? t(`sci.qty.${u.yQuantity}`) : null].filter(Boolean).join(' · ');

/**
 * The model of one analysis: everything the three writings show.
 * @param {object} o
 *   file, shape ("62 columns · 1201 rows"), size, sha256, reading (how it
 *   was read, services/audit.js readingOf), recipeName, x (its name),
 *   series: [names], units (in), outUnits (after the steps), pipeline,
 *   results, diagnostics (applyPipelineDetailed), columnLabel(i),
 *   recipeYaml (to redo it), record (the record of each step, optional),
 *   figure ({svg, width, height}, optional), date (ISO day)
 */
export function buildReport(o = {}) {
  const { pipeline = [], results = [], diagnostics = [], columnLabel = (i) => `Col ${i}` } = o;
  const bySteps = new Map();
  results.forEach((r) => { if (!bySteps.has(r.step)) bySteps.set(r.step, []); bySteps.get(r.step).push(r); });
  const warnings = [];
  for (const [step, list] of groupDiagnostics(diagnostics)) {
    for (const e of list) warnings.push({ severity: e.severity, step: Number.isInteger(step) ? step + 1 : null, code: e.code, text: formatDiagnostic(e, columnLabel) });
  }
  const used = [...new Set(pipeline.filter((s) => s.enabled !== false).map((s) => s.type))];
  return {
    format: REPORT_FORMAT,
    kind: 'vispectra-report',
    title: `${t('sci.summary.title')}: ${o.file || t('sci.summary.no_file')}`,
    date: o.date || null,
    vispectra: { version: CITATION.version, doi: CITATION.zenodoVersion, site: SITE_URL },
    data: {
      file: o.file || null,
      ...(o.shape ? { shape: o.shape } : {}),
      ...(Number.isFinite(o.size) ? { size: o.size } : {}),
      ...(o.sha256 ? { sha256: o.sha256 } : {}),
      ...(o.reading ? { reading: o.reading, reading_text: readingText(o.reading) } : {}),
      x: o.x || null,
      series: o.series || [],
      units: { in: o.units || null, out: o.outUnits || null, text: unitText(o.units), after: unitText(o.outUnits) },
      recipe: o.recipeName || null,
    },
    steps: pipeline.map((s, i) => ({
      step: i + 1, op: s.type, name: opName(s.type), enabled: s.enabled !== false, text: stepLine(s, i),
      params: Object.fromEntries(Object.entries(s).filter(([k]) => !['type', 'enabled', 'pinned', 'id'].includes(k))),
    })),
    results: [...bySteps].sort((a, b) => a[0] - b[0]).map(([step, list]) => stepResults(step, list, columnLabel)),
    warnings,
    references: used.filter((id) => REFERENCES[id]).map((id) => ({ op: id, name: opName(id), text: REFERENCES[id].text, page: `${SITE_URL}${REFERENCES[id].page}` })),
    recipe_yaml: o.recipeYaml ? o.recipeYaml.trim() : null,
    ...(o.record ? { record: o.record } : {}),
    ...(o.figure?.svg ? { figure: { svg: o.figure.svg, width: o.figure.width, height: o.figure.height } } : {}),
    links: { operations: `${SITE_URL}docs/operations.md`, llms: `${SITE_URL}llms.txt` },
  };
}

function mdTable(head, rows, { cut = true } = {}) {
  const out = [`| ${head.map(cell).join(' | ')} |`, `|${head.map(() => '---').join('|')}|`];
  (cut ? rows.slice(0, MAX_ROWS) : rows).forEach((r) => out.push(`| ${r.map(cell).join(' | ')} |`));
  if (cut && rows.length > MAX_ROWS) out.push('', t('sci.summary.more_rows', { n: rows.length - MAX_ROWS }));
  return out;
}

/** The report as Markdown: "Copy summary", the .md, and what an assistant reads. */
export function reportMarkdown(m) {
  const out = [`# ${m.title}`, ''];
  out.push(`${m.date || ''} · Vispectra ${m.vispectra.version} (DOI ${m.vispectra.doi})`.replace(/^ · /, ''), '');

  const d = m.data;
  out.push(`## ${t('sci.summary.data')}`, '');
  if (d.file) out.push(`- ${t('sci.summary.file')}: ${d.file}${d.shape ? ` (${d.shape})` : ''}`);
  if (d.sha256) out.push(`- SHA-256: \`${d.sha256}\``);
  if (d.reading_text) out.push(`- ${d.reading_text}`);
  if (d.x) out.push(`- X: ${d.x}`);
  if (d.series.length) {
    const s = d.series;
    out.push(`- Y: ${s.length === 1 ? s[0] : t('sci.summary.series_n', { n: s.length, first: s[0], last: s[s.length - 1] })}`);
  }
  if (d.units.text) out.push(`- ${t('sci.summary.units')}: ${d.units.text}${d.units.after && d.units.after !== d.units.text ? ` → ${t('sci.summary.after')}: ${d.units.after}` : ''}`);
  if (d.recipe) out.push(`- ${t('sci.summary.recipe')}: ${d.recipe}`);
  out.push('');

  out.push(`## ${t('sci.summary.treatment')}`, '');
  if (m.steps.length) m.steps.forEach((s) => out.push(s.text));
  else out.push(t('sci.summary.no_steps'));
  out.push('');

  out.push(`## ${t('sci.summary.results')}`, '');
  if (!m.results.length) out.push(t('sci.summary.no_results'), '');
  for (const r of m.results) {
    out.push(`### ${r.step}. ${r.name} (\`${r.op}\`)`, '');
    if (r.per_series) {
      out.push(...mdTable(r.per_series.head, r.per_series.rows));
      if (r.nested.length) out.push('', t('sci.summary.tables_per_series', { names: r.nested.join(', ') }));
    } else {
      if (r.series) out.push(`${t('sci.summary.series')}: ${r.series}`, '');
      r.values.forEach((v) => out.push(`- ${v.label}: ${v.text}`));
      for (const tb of r.tables) out.push('', `${tb.label}:`, '', ...mdTable(tb.head, tb.rows));
    }
    if (r.methods.length) out.push('', `${t('sci.summary.method')}: ${r.methods.join('; ')}`);
    out.push('');
  }

  out.push(`## ${t('sci.summary.warnings')}`, '');
  const lines = m.warnings.map((w) => `- ${ICON[w.severity] || '•'} ${w.step ? `${t('sci.summary.step', { n: w.step })}: ` : ''}${w.text}`);
  out.push(...(lines.length ? lines : [t('sci.summary.no_warnings')]), '');

  if (m.references.length) {
    out.push(`## ${t('sci.summary.references')}`, '');
    m.references.forEach((r) => out.push(`- ${r.name} (\`${r.op}\`): ${r.text}.`));
    out.push('');
  }
  if (m.recipe_yaml) out.push(`## ${t('sci.summary.reproduce')}`, '', '```yaml', m.recipe_yaml, '```', '');
  out.push('---', '', t('sci.summary.footer', { ops: m.links.operations, llms: m.links.llms }));
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** The report as JSON for programs: the model, every number with its error, unit and method. */
export function reportJSON(m) {
  return `${JSON.stringify(m, null, 2)}\n`;
}

/** The Markdown summary from the same inputs as buildReport. */
export function buildSummary(o) {
  return reportMarkdown(buildReport(o));
}

// ── A work: many files, one or more recipes ──

/**
 * The model of a whole run (services/run.js runRecipes, described by
 * cli/common.js): each file with its recipe, status, headline result,
 * warnings and SHA-256, the recipes used (verbatim), and the project
 * that assigned them, if any. links: by file name, { report, figure }.
 */
export function buildWorkReport(run, { date = null, links = {} } = {}) {
  const files = run.files.map((f) => ({
    name: f.name,
    sha256: f.report?.data?.sha256 || f.sha256 || null,
    recipe: f.recipe || null,
    by: f.routed?.by || null,
    candidates: f.routed?.candidates || [],
    status: f.status,
    headline: f.headline || '',
    warnings: (f.diagnostics || []).filter((d) => d.severity === 'warn' || d.severity === 'error').length,
    ...(links[f.name] || {}),
  }));
  const used = new Map();
  run.files.forEach((f) => { if (f.routed?.recipe) used.set(f.routed.recipe, (used.get(f.routed.recipe) || 0) + 1); });
  return {
    format: REPORT_FORMAT,
    kind: 'vispectra-work',
    title: run.project?.name || t('sci.work.title'),
    date,
    vispectra: { version: CITATION.version, doi: CITATION.zenodoVersion, site: SITE_URL },
    ...(run.project ? { project: { file: run.project.file, name: run.project.name, problems: run.project.problems || [], unused: run.project.unused || [] } } : {}),
    counts: { files: files.length, treated: files.filter((f) => f.recipe).length, warnings: files.filter((f) => f.warnings).length, failed: files.filter((f) => ['failed', 'errors'].includes(f.status)).length },
    files,
    recipes: (run.recipes || []).map((r) => ({ id: r.id, name: r.name, files: used.get(r.id) || 0, problems: (r.problems || []).map((p) => p.text || p.code), text: r.text || '' })),
    links: { operations: `${SITE_URL}docs/operations.md`, llms: `${SITE_URL}llms.txt` },
  };
}

/** A file's status in words. */
export const workStatus = (s) => (hasTranslation(`sci.work.status.${s}`) ? t(`sci.work.status.${s}`) : s);

/** The work as Markdown. */
export function workReportMarkdown(w) {
  const out = [`# ${w.title}`, '', `${w.date || ''} · Vispectra ${w.vispectra.version} (DOI ${w.vispectra.doi})`.replace(/^ · /, ''), ''];
  out.push(t('sci.work.counts', w.counts), '');
  if (w.project) {
    out.push(`${t('sci.work.project')}: \`${w.project.file}\``, '');
    w.project.problems.forEach((p) => out.push(`- ⚠ ${p.text || p.code}`));
    if (w.project.unused.length) out.push(`- ${t('sci.work.unused', { list: w.project.unused.join(', ') })}`);
    out.push('');
  }
  out.push(`## ${t('sci.work.files')}`, '');
  out.push(...mdTable([t('sci.summary.file'), t('sci.summary.recipe'), t('sci.work.status'), t('sci.work.result'), t('sci.work.report')],
    w.files.map((f) => [f.name, f.recipe || (f.by === 'undecided' ? t('sci.work.undecided', { which: f.candidates.join(', ') }) : t('sci.work.no_recipe')), `${workStatus(f.status)}${f.warnings ? ` (${f.warnings} ⚠)` : ''}`, f.headline, f.report || '']), { cut: false }));
  out.push('', `## ${t('sci.work.recipes')}`, '');
  for (const r of w.recipes) {
    out.push(`### ${r.name} (\`${r.id}\`): ${t('sci.work.recipe_files', { n: r.files })}`, '');
    r.problems.forEach((p) => out.push(`- ⚠ ${p}`));
    if (r.text) out.push('```yaml', r.text.trim(), '```', '');
  }
  out.push(`## SHA-256`, '', ...w.files.filter((f) => f.sha256).map((f) => `- \`${f.sha256}\`  ${f.name}`), '');
  out.push('---', '', t('sci.summary.footer', { ops: w.links.operations, llms: w.links.llms }));
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}
