// What one analysis was and gave, as Markdown: the data, the steps in
// order with their parameters, every result with its standard error and
// method, Vispectra's warnings, and the recipe that redoes it. For a lab
// notebook, a report, or an AI assistant that explains it (llms.txt);
// nothing leaves the app unless the user copies or saves it.

import { t, hasTranslation } from '../i18n.js';
import { formatValue, resultLabel, isEstimate } from './resultsPanel.js';
import { groupDiagnostics, formatDiagnostic } from './sciencePanel.js';
import { CITATION } from '../citation.js';
import { SITE_URL } from './aboutPanel.js';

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

function mdTable(head, rows) {
  const out = [`| ${head.map(cell).join(' | ')} |`, `|${head.map(() => '---').join('|')}|`];
  rows.slice(0, MAX_ROWS).forEach((r) => out.push(`| ${r.map(cell).join(' | ')} |`));
  if (rows.length > MAX_ROWS) out.push('', t('sci.summary.more_rows', { n: rows.length - MAX_ROWS }));
  return out;
}

/** A list of rows ({ center, center_se, fwhm… }) as a Markdown table. */
function rowsTable(rows) {
  const cols = [];
  rows.forEach((r) => Object.keys(r).forEach((k) => { if (!cols.includes(k) && !k.endsWith('_se') && !SKIP.has(k)) cols.push(k); }));
  const used = cols.filter((c) => rows.some((r) => r[c] !== null && r[c] !== undefined && r[c] !== ''));
  return mdTable(used.map(resultLabel), rows.map((r) => used.map((c) => {
    const v = typeof r[c] === 'number' && typeof r[`${c}_se`] === 'number' ? { value: r[c], stderr: r[`${c}_se`], unit: null } : r[c];
    return formatValue(v, c) ?? '';
  })));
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

function stepResults(step, list, pipeline, columnLabel) {
  const op = list[0].op;
  const out = [`### ${step + 1}. ${opName(op)} (\`${op}\`)`, ''];
  if (list.length === 1) {
    const r = list[0];
    if (list[0].column !== null && list[0].column !== undefined) out.push(`${t('sci.summary.series')}: ${columnLabel(r.column)}`, '');
    const { scalars, tables } = split(r.result.values);
    scalars.forEach(([k, text]) => out.push(`- ${resultLabel(k)}: ${text}`));
    for (const [k, rows] of tables) out.push('', `${resultLabel(k)}:`, '', ...rowsTable(rows));
  } else {
    // One row per series, a column per value.
    const parts = list.map((r) => ({ r, ...split(r.result.values) }));
    const keys = [];
    parts.forEach((p) => p.scalars.forEach(([k]) => { if (!keys.includes(k)) keys.push(k); }));
    out.push(...mdTable([t('sci.summary.series'), ...keys.map(resultLabel)],
      parts.map((p) => [columnLabel(p.r.column), ...keys.map((k) => p.scalars.find(([q]) => q === k)?.[1] ?? '')])));
    const nested = [...new Set(parts.flatMap((p) => p.tables.map(([k]) => k)))];
    if (nested.length) out.push('', t('sci.summary.tables_per_series', { names: nested.map(resultLabel).join(', ') }));
  }
  const methods = methodsOf(list);
  if (methods.length) out.push('', `${t('sci.summary.method')}: ${methods.join('; ')}`);
  return out;
}

const unitText = (u) => [u?.xUnit && u.xUnit !== 'unknown' ? t(`sci.unit.${u.xUnit}`) : null, u?.yQuantity && u.yQuantity !== 'unknown' ? t(`sci.qty.${u.yQuantity}`) : null].filter(Boolean).join(' · ');

/**
 * @param {object} o
 *   file, shape ("62 columns · 1201 rows"), recipeName, x (its name),
 *   series: [names], units (in), outUnits (after the steps), pipeline,
 *   results, diagnostics (applyPipelineDetailed), columnLabel(i),
 *   recipeYaml (to redo it), date (ISO day)
 */
export function buildSummary(o) {
  const { pipeline = [], results = [], diagnostics = [], columnLabel = (i) => `Col ${i}` } = o;
  const out = [`# ${t('sci.summary.title')}: ${o.file || t('sci.summary.no_file')}`, ''];
  out.push(`${o.date || ''} · Vispectra ${CITATION.version} (DOI ${CITATION.zenodoVersion})`.replace(/^ · /, ''), '');

  out.push(`## ${t('sci.summary.data')}`, '');
  if (o.file) out.push(`- ${t('sci.summary.file')}: ${o.file}${o.shape ? ` (${o.shape})` : ''}`);
  if (o.x) out.push(`- X: ${o.x}`);
  if (o.series?.length) {
    const s = o.series;
    out.push(`- Y: ${s.length === 1 ? s[0] : t('sci.summary.series_n', { n: s.length, first: s[0], last: s[s.length - 1] })}`);
  }
  const uin = unitText(o.units), uout = unitText(o.outUnits);
  if (uin) out.push(`- ${t('sci.summary.units')}: ${uin}${uout && uout !== uin ? ` → ${t('sci.summary.after')}: ${uout}` : ''}`);
  if (o.recipeName) out.push(`- ${t('sci.summary.recipe')}: ${o.recipeName}`);
  out.push('');

  out.push(`## ${t('sci.summary.treatment')}`, '');
  if (pipeline.length) pipeline.forEach((s, i) => out.push(stepLine(s, i)));
  else out.push(t('sci.summary.no_steps'));
  out.push('');

  out.push(`## ${t('sci.summary.results')}`, '');
  const bySteps = new Map();
  results.forEach((r) => { if (!bySteps.has(r.step)) bySteps.set(r.step, []); bySteps.get(r.step).push(r); });
  if (!bySteps.size) out.push(t('sci.summary.no_results'), '');
  for (const [step, list] of [...bySteps].sort((a, b) => a[0] - b[0])) out.push(...stepResults(step, list, pipeline, columnLabel), '');

  out.push(`## ${t('sci.summary.warnings')}`, '');
  const grouped = groupDiagnostics(diagnostics);
  const lines = [];
  for (const [step, list] of grouped) {
    for (const e of list) {
      const where = Number.isInteger(step) ? `${t('sci.summary.step', { n: step + 1 })}: ` : '';
      lines.push(`- ${ICON[e.severity] || '•'} ${where}${formatDiagnostic(e, columnLabel)}`);
    }
  }
  out.push(...(lines.length ? lines : [t('sci.summary.no_warnings')]), '');

  if (o.recipeYaml) out.push(`## ${t('sci.summary.reproduce')}`, '', '```yaml', o.recipeYaml.trim(), '```', '');
  out.push('---', '', t('sci.summary.footer', { ops: `${SITE_URL}docs/operations.md`, llms: `${SITE_URL}llms.txt` }));
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

