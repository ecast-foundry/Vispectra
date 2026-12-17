// ============================================================
// CLI — WHAT THE COMMAND LINE AND THE MCP SERVER SHARE (Node only)
// ============================================================
// Files from disk as compile() reads them, recipes run on them with the
// figure drawn (services/run.js, plot/headless.js), and every code given
// its sentence in the chosen language.
// ============================================================
import { wallText } from '../plot/timeTicks.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { compile } from '../main.js';
import { runRecipes } from '../services/run.js';
import { t, hasTranslation, setLanguage } from '../i18n.js';
import { formatDiagnostic, stepSummary } from '../ui/sciencePanel.js';
import { buildReport, reportMarkdown, reportJSON, buildWorkReport, workReportMarkdown } from '../ui/summary.js';
import { reportHtml, workReportHtml } from '../ui/reportHtml.js';
import { makeBundle } from '../services/bundle.js';
import { resultLabel } from '../ui/resultsPanel.js';
import { setFontLoader } from '../plot/vdom.js';
import { figureSVG, doeFigureSVG } from '../plot/headless.js';
import { designMarkdown } from '../science/doe/index.js';
import { unitSymbol } from '../services/numberFormat.js';
import { toCSV } from '../services/batch.js';
import { CITATION } from '../citation.js';
import '../science/index.js';

export { compile, t };

// Text is measured with the fonts Vispectra carries (the same as the PDF's).
const FONTS = new URL('../../assets/fonts/pdf/', import.meta.url);
// In the single executable (tools/build-exe.mjs) the files are inside it:
// globalThis.__VISPECTRA_FILES maps their names to paths it can read.
export const embedded = (name) => globalThis.__VISPECTRA_FILES?.[name] || null;
/**
 * A file written whole. By descriptor rather than fs.writeFileSync, which
 * the Windows executable (Bun) cannot do under Wine, where it is tested.
 */
export function writeWhole(file, data) {
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data.buffer ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : data);
  const fd = fs.openSync(file, 'w');
  try { for (let at = 0; at < buf.length;) at += fs.writeSync(fd, buf, at, buf.length - at); } finally { fs.closeSync(fd); }
}
setFontLoader((rel) => { const b = fs.readFileSync(embedded(`fonts/${rel}`) || new URL(rel, FONTS)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); });

/** The language of the texts: asked, else LANG, else English. */
export function useLanguage(lang) {
  const l = String(lang || process.env.LANG || '').slice(0, 2);
  setLanguage(['en', 'es', 'pt'].includes(l) ? l : 'en');
}

/** Files that are not data: recipes, documents, pictures, outputs. */
export const DATA_SKIP = /^\.|^~\$|\.(ya?ml|md|pdf|png|jpe?g|svg|zip|json|html?)$/i;
export const isRecipeFile = (p) => /\.ya?ml$/i.test(p);

/**
 * Files under the given paths (folders walked in natural order; hidden
 * files left out; `skip` folders, e.g. the output, left out too).
 * @returns {{ abs, rel, size }[]}
 */
export function expand(paths, { skip = [], max = 5000 } = {}) {
  const out = [];
  const skipped = skip.map((s) => path.resolve(s));
  const walk = (p, rel) => {
    if (out.length >= max) return;
    if (skipped.includes(path.resolve(p))) return;
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      for (const n of fs.readdirSync(p).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
        if (n.startsWith('.')) continue;
        walk(path.join(p, n), rel ? `${rel}/${n}` : n);
      }
    } else if (st.isFile()) out.push({ abs: p, rel: rel || path.basename(p), size: st.size });
  };
  for (const p of paths) {
    if (!fs.existsSync(p)) throw Object.assign(new Error(`not found: ${p}`), { usage: true });
    walk(p, fs.statSync(p).isDirectory() ? '' : null);
  }
  return out;
}

/** What compile() reads: name, size, bytes, text. */
export function fileFor({ abs, rel, size }) {
  const buf = fs.readFileSync(abs);
  return {
    name: path.basename(abs), path: rel || path.basename(abs), size,
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    async arrayBuffer() { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length); },
    async text() { return buf.toString('utf8'); },
  };
}

/** A file name made safe to write. */
export const stem = (name) => String(name).replace(/\.[^.]+$/, '').replace(/[^\w.\-]+/g, '_');

/** Per step, its one short value (as the app's step list shows it): "Band gap 3.21 ± 0.02 eV". */
export function oneLineResults(f) {
  const bits = [];
  const steps = [...new Set((f.results || []).map((r) => r.step))];
  for (const st of steps) {
    const s = stepSummary(f.results.filter((r) => r.step === st));
    if (s) bits.push(`${resultLabel(s.field)} ${s.text}`);
  }
  return bits.slice(0, 4).join('; ');
}

function byDefaultText(d) {
  if (d.key && hasTranslation(d.key)) return `${t(d.key, d.params || {})} → ${JSON.stringify(d.answer)}`;
  return `${d.question} → ${JSON.stringify(d.answer)}${d.kind ? ` (${d.kind})` : ''}`;
}

/** A diagnostic's sentence: the science's, the run's, or its code. */
export function diagnosticText(d) {
  if (hasTranslation(`sci.diag.${d.code}`)) return formatDiagnostic(d);
  if (hasTranslation(`run.diag.${d.code}`)) return t(`run.diag.${d.code}`, d.params);
  return d.code;
}

/**
 * Recipes on files, the figure drawn, and every code with its sentence
 * (diagnostics, notes, answers taken by default) and each treated file's
 * Markdown summary.
 */
export async function runAndDescribe({ recipes, files, force = false, figure = true, onFile }) {
  const run = await runRecipes({
    recipes, files, compile, force, t,
    figure: figure ? (args) => figureSVG({ ...args, t, unitSymbol }) : null,
    doeFigure: figure ? (args) => doeFigureSVG(args) : null,
    onFile,
  });
  if (run.project) run.project.problems = run.project.problems.map((p) => ({ ...p, text: t(`sci.work.problem.${p.code}`, p.params) }));
  for (const f of run.files) {
    f.diagnostics = (f.diagnostics || []).map((d) => ({ ...d, text: diagnosticText(d) }));
    f.notes = (f.notes || []).map((n) => ({ ...n, text: t(n.key, n.params) }));
    f.by_default = (f.by_default || []).map((d) => ({ ...d, text: byDefaultText(d) }));
    f.headline = oneLineResults(f);
    if (f.design && !f.pipeline) f.summary = designMarkdown(f.design, t);
    if (f.pipeline) {
      const src = files.find((q) => q.name === f.name);
      f.report = buildReport({
        file: f.name, ...(src ? { size: src.size, sha256: src.sha256 } : {}), ...(f.reading ? { reading: f.reading } : {}),
        recipeName: f.recipe || '', x: f.x?.name, series: f.y?.map((c) => f.labels?.[c.index] || c.name),
        units: f.units, outUnits: f.outUnits, pipeline: f.pipeline, results: f.results, diagnostics: f.diagnostics,
        columnLabel: (i) => (i === null || i === undefined ? t('sci.ui.whole_series') : f.labels?.[i] ?? `Col ${i}`),
        date: new Date().toISOString().slice(0, 10),
        ...(f.record ? { record: f.record } : {}),
        recipeYaml: run.recipes.find((q) => q.id === f.routed?.recipe)?.text || '',
      });
      f.summary = reportMarkdown(f.report);
    }
  }
  return run;
}

/**
 * Writes a run in `dir`: results.csv, run.json, and per file its summary
 * (.md), treated data (.treated.csv) and figure (.svg). Returns what
 * run.json holds (each figure by its file name).
 * @returns {{ json, written: string[] }}
 */
export function writeRun(run, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  const put = (name, data) => { writeWhole(path.join(dir, name), data); written.push(name); };
  put('results.csv', toCSV(run.tidy));
  const used = new Set();
  const files = [];
  for (const f of run.files) {
    const { processed, tidy, figure, report, ...rest } = f;
    const entry = { ...rest };
    let base = stem(f.name);
    while (used.has(base)) base += '_';
    used.add(base);
    if (f.summary) { put(`${base}.md`, f.summary); entry.summary_file = `${base}.md`; }
    if (report) {
      // The report for people (with its figure inline) and for programs.
      put(`${base}.html`, reportHtml(figure ? { ...report, figure: { svg: figure.svg, width: figure.width, height: figure.height } } : report));
      put(`${base}.report.json`, reportJSON(report));
      entry.report_files = { html: `${base}.html`, json: `${base}.report.json` };
    }
    if (figure) {
      let fig = stem(figure.name || base);
      while (used.has(`fig:${fig}`)) fig += '_';
      used.add(`fig:${fig}`);
      put(`${fig}.svg`, figure.svg);
      entry.figure = { file: `${fig}.svg`, width: figure.width, height: figure.height, ...(figure.asked ? { asked: figure.asked } : {}), ...(figure.checks ? { checks: figure.checks } : {}) };
    }
    if (processed?.x) {
      // An X of dates or times: written as they read (2026-12-17 10:15:00).
      const xv0 = f.x.dates ? (v) => wallText(Number(v), f.x.dates) : (v) => v;
      const rows = processed.x.map((xv, i) => Object.fromEntries([[f.x.name, xv0(xv)], ...processed.y.map((c) => [c.name, c.values[i]])]));
      put(`${base}.treated.csv`, toCSV(rows));
      entry.treated_file = `${base}.treated.csv`;
    }
    files.push(entry);
  }
  // The whole work on one page: every file, its recipe, status and result.
  const links = Object.fromEntries(files.map((e) => [e.name, { ...(e.report_files ? { report: e.report_files.html } : {}), ...(e.figure ? { figure: e.figure.file } : {}) }]));
  const work = buildWorkReport(run, { date: new Date().toISOString().slice(0, 10), links });
  put('report.html', workReportHtml(work));
  put('report.md', workReportMarkdown(work));
  const json = { ...run, vispectra: CITATION.version, files };
  delete json.tidy;
  json.results_file = 'results.csv';
  json.report_files = { html: 'report.html', md: 'report.md' };
  put('run.json', JSON.stringify(json, null, 2));
  return { json, written };
}

/**
 * One .zip with what went in and what came out (services/bundle.js):
 * in/ the data and recipes as given (by their paths), out/ what writeRun
 * wrote, and MANIFEST.sha256.
 */
export async function writeBundle({ inputs, dir, written, zipPath, name }) {
  const outputs = written.map((n) => ({ path: n, bytes: fs.readFileSync(path.join(dir, n)) }));
  const ins = inputs.map((f) => ({ path: f.rel, bytes: fs.readFileSync(f.abs) }));
  const b = await makeBundle({ inputs: ins, outputs, name });
  writeWhole(zipPath, b.bytes);
  return b;
}
