#!/usr/bin/env node
// ============================================================
// VISPECTRA — THE COMMAND LINE
// ============================================================
//   vispectra run  receta.yaml datos/*.csv [--out carpeta] [--json] [--force] [--lang es]
//   vispectra check receta.yaml …
//   vispectra read archivo.csv …
//
// The same code as the app (src/main.js compile, services/run.js), on
// files on disk, with no browser and no network. What it would ask in
// the app it answers with the proposed answer, and says so.
// Writes, in --out (default vispectra-out/):
//   results.csv          every value, one row per file × series × step × field
//   run.json             all of it: readings, columns, results, warnings, records
//   <file>.md            the summary of each file (as "Copy summary" in the app)
//   <file>.treated.csv   the treated data (x and each series)
//   <file>.svg           the figure, drawn as the app exports it (plot/headless.js)
// --json prints run.json to the standard output instead (for a program).
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { compile } from '../src/main.js';
import { runRecipes, loadRecipe, recipeProblemText, RUN_FORMAT } from '../src/services/run.js';
import { toCSV } from '../src/services/batch.js';
import { setLanguage, t, hasTranslation } from '../src/i18n.js';
import { formatDiagnostic, stepSummary } from '../src/ui/sciencePanel.js';
import { buildSummary } from '../src/ui/summary.js';
import { resultLabel } from '../src/ui/resultsPanel.js';
import { readingOf } from '../src/services/audit.js';
import { CITATION } from '../src/citation.js';
import '../src/science/index.js';
import { setFontLoader } from '../src/plot/vdom.js';
import { figureSVG } from '../src/plot/headless.js';
import { unitSymbol } from '../src/services/numberFormat.js';

// Text is measured with the fonts Vispectra carries (the same as the PDF's).
const FONTS = new URL('../assets/fonts/pdf/', import.meta.url);
setFontLoader((rel) => { const b = fs.readFileSync(new URL(rel, FONTS)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); });

const HELP = `Vispectra ${CITATION.version} — spectra from files, with recipes, on the command line.

  vispectra run   <recipe.yaml…> <data files or folders…> [options]
  vispectra check <recipe.yaml…>
  vispectra read  <data files…>

  run     applies each recipe to its files (by the recipe's files:, its
          expect:, or the only one) and writes, in --out:
          results.csv, run.json, <file>.md, <file>.treated.csv, <file>.svg
  check   says what a recipe does and what in it is not understood
  read    says how each file is read: separator, decimal mark, columns

Options
  --out <folder>   where to write (default: vispectra-out)
  --json           print everything as JSON on the standard output
  --no-figure      no figure (by default each treated file gets its SVG)
  --force          treat files even when they do not look like the
                   recipe's (expect:); by default they are left untreated
  --lang en|es|pt  language of the texts (default: from LANG, else en)
  -h, --help       this help
  -v, --version    the version

Nothing leaves this computer. Docs: https://ecast-foundry.github.io/Vispectra/docs/`;

const DATA_SKIP = /^\.|^~\$|\.(ya?ml|md|pdf|png|jpe?g|svg|zip|json)$/i;

function parseArgs(argv) {
  const o = { cmd: argv[0], paths: [], out: 'vispectra-out', json: false, force: false, lang: null, figure: true };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = argv[++i];
    else if (a === '--json') o.json = true;
    else if (a === '--force') o.force = true;
    else if (a === '--no-figure') o.figure = false;
    else if (a === '--lang') o.lang = argv[++i];
    else if (a === '-h' || a === '--help') o.cmd = 'help';
    else if (a.startsWith('--')) { o.bad = a; }
    else o.paths.push(a);
  }
  return o;
}

/** Files under the given paths (folders walked; hidden files and outputs left out). */
function expand(paths) {
  const out = [];
  const walk = (p, rel) => {
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      for (const n of fs.readdirSync(p).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
        if (n.startsWith('.')) continue;
        walk(path.join(p, n), rel ? `${rel}/${n}` : n);
      }
    } else out.push({ abs: p, rel: rel || path.basename(p), size: st.size });
  };
  for (const p of paths) {
    if (!fs.existsSync(p)) throw Object.assign(new Error(`not found: ${p}`), { usage: true });
    walk(p, fs.statSync(p).isDirectory() ? '' : null);
  }
  return out;
}

/** What compile() reads: name, size, bytes, text. */
function fileFor({ abs, rel, size }) {
  const buf = fs.readFileSync(abs);
  return {
    name: path.basename(abs), path: rel || path.basename(abs), size,
    async arrayBuffer() { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length); },
    async text() { return buf.toString('utf8'); },
  };
}

const stem = (name) => name.replace(/\.[^.]+$/, '').replace(/[^\w.\-]+/g, '_');
const ICON = { ok: '✓', warnings: '⚠', errors: '✗', failed: '✗', not_its_data: '–' };

function oneLineResults(f) {
  // Per step, its one short value (as the app's step list shows it): "Band gap 3.21 ± 0.02 eV".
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

async function cmdRun(o) {
  const all = expand(o.paths);
  const recipes = all.filter((f) => /\.ya?ml$/i.test(f.abs)).map((f) => ({ id: path.basename(f.abs), text: fs.readFileSync(f.abs, 'utf8') }));
  const data = all.filter((f) => !/\.ya?ml$/i.test(f.abs) && !DATA_SKIP.test(path.basename(f.abs)));
  if (!data.length) throw Object.assign(new Error('no data files given'), { usage: true });
  const files = data.map(fileFor);
  const run = await runRecipes({
    recipes, files, compile, force: o.force, t,
    figure: o.figure ? (args) => figureSVG({ ...args, t, unitSymbol }) : null,
    onFile: (f, k, n) => { if (!o.json) process.stderr.write(`[${k + 1}/${n}] ${f.name}\n`); },
  });
  // Texts, in the chosen language, next to every code.
  for (const r of run.recipes) r.problems = r.problems.map((p) => ({ ...p, text: recipeProblemText(p, t) }));
  for (const f of run.files) {
    f.diagnostics = (f.diagnostics || []).map((d) => ({ ...d, text: hasTranslation(`sci.diag.${d.code}`) ? formatDiagnostic(d) : (hasTranslation(`run.diag.${d.code}`) ? t(`run.diag.${d.code}`, d.params) : d.code) }));
    f.notes = f.notes.map((n) => ({ ...n, text: t(n.key, n.params) }));
    f.by_default = f.by_default.map((d) => ({ ...d, text: byDefaultText(d) }));
    if (f.pipeline) {
      f.summary = buildSummary({
        file: f.name, recipeName: f.recipe || '', x: f.x?.name, series: f.y?.map((c) => f.labels?.[c.index] || c.name),
        units: f.units, outUnits: f.outUnits, pipeline: f.pipeline, results: f.results, diagnostics: f.diagnostics,
        columnLabel: (i) => (i === null || i === undefined ? t('sci.ui.whole_series') : f.labels?.[i] ?? `Col ${i}`),
        date: new Date().toISOString().slice(0, 10),
      });
    }
  }
  const json = { ...run, vispectra: CITATION.version, files: run.files.map(({ processed, tidy, figure, ...rest }) => ({ ...rest, ...(figure ? { figure: o.json ? figure : { width: figure.width, height: figure.height, file: null } } : {}) })) };
  if (o.json) { process.stdout.write(`${JSON.stringify(json, null, 2)}\n`); return run.files.some((f) => ['failed', 'errors'].includes(f.status)) ? 1 : 0; }

  fs.mkdirSync(o.out, { recursive: true });
  fs.writeFileSync(path.join(o.out, 'results.csv'), toCSV(run.tidy));
  const used = new Set();
  for (const f of run.files) {
    let base = stem(f.name);
    while (used.has(base)) base += '_';
    used.add(base);
    if (f.summary) fs.writeFileSync(path.join(o.out, `${base}.md`), f.summary);
    if (f.figure) {
      let fig = stem(f.figure.name || base);
      while (used.has(`fig:${fig}`)) fig += '_';
      used.add(`fig:${fig}`);
      fs.writeFileSync(path.join(o.out, `${fig}.svg`), f.figure.svg);
      const entry = json.files.find((q) => q.name === f.name && q.figure && !q.figure.file);
      if (entry) entry.figure.file = `${fig}.svg`;
    }
    if (f.processed?.x) {
      const rows = f.processed.x.map((xv, i) => Object.fromEntries([[f.x.name, xv], ...f.processed.y.map((c) => [c.name, c.values[i]])]));
      fs.writeFileSync(path.join(o.out, `${base}.treated.csv`), toCSV(rows));
    }
  }
  // The recipes that took a file, or that have something to say.
  const took = new Set(run.files.map((f) => f.routed?.recipe).filter(Boolean));
  fs.writeFileSync(path.join(o.out, 'run.json'), JSON.stringify(json, null, 2));
  for (const r of run.recipes.filter((q) => took.has(q.id) || q.problems.length)) {
    console.log(`${t('run.recipe')}: ${r.name}${r.problems.length ? ` — ${t('run.problems', { n: r.problems.length })}` : ''}`);
    for (const p of r.problems) console.log(`  ⚠ ${p.path ? `${p.path}: ` : ''}${p.text}`);
  }
  for (const f of run.files) {
    const head = `${ICON[f.status] || '•'} ${f.name}${f.recipe ? ` ← ${f.recipe}` : ''}`;
    const res = oneLineResults(f);
    console.log(res ? `${head}: ${res}` : head);
    if (f.routed?.by === 'undecided') console.log(`    ${t('run.undecided', { n: f.routed.candidates.length, which: f.routed.candidates.slice(0, 4).join(', ') })}`);
    else if (!f.routed && run.recipes.length) console.log(`    ${t('run.no_recipe')}`);
    for (const d of f.by_default) console.log(`    ${t('run.by_default')}: ${d.text}`);
    for (const d of f.diagnostics.filter((q) => q.severity !== 'info').slice(0, 6)) console.log(`    ${d.severity === 'error' ? '✗' : '⚠'} ${d.text}`);
    if (f.status === 'not_its_data') console.log(`    ${t('run.not_its_data')}`);
    if (f.figure?.asked) console.log(`    ${t('run.figure_svg_only', { format: f.figure.asked.toUpperCase() })}`);
  }
  console.log(t('run.written', { dir: o.out, n: run.tidy.length }));
  return run.files.some((f) => ['failed', 'errors'].includes(f.status)) ? 1 : 0;
}

function cmdCheck(o) {
  let worst = 0;
  for (const p of o.paths) {
    const r = loadRecipe(fs.readFileSync(p, 'utf8'), path.basename(p));
    console.log(`${r.problems.length ? '⚠' : '✓'} ${p}${r.name !== path.basename(p) ? ` — ${r.name}` : ''}`);
    for (const q of r.problems) console.log(`    ${q.path ? `${q.path}: ` : ''}${recipeProblemText(q, t)}`);
    if (r.problems.length) worst = 1;
  }
  return worst;
}

async function cmdRead(o) {
  const files = expand(o.paths).filter((f) => !DATA_SKIP.test(path.basename(f.abs))).map(fileFor);
  const out = [];
  for (const f of files) {
    const r = await compile(f, {});
    out.push({ name: f.name, reading: readingOf(r), columns: r.columns ? r.columns.length : 0, preamble: (r.preamble || []).slice(-3) });
  }
  if (o.json) process.stdout.write(`${JSON.stringify({ format: RUN_FORMAT, files: out }, null, 2)}\n`);
  else for (const f of out) console.log(`${f.reading?.status === 'failed' ? '✗' : '✓'} ${f.name}: ${JSON.stringify(f.reading)}`);
  return out.some((f) => f.reading?.status === 'failed') ? 1 : 0;
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const lang = o.lang || (process.env.LANG || '').slice(0, 2);
  setLanguage(['en', 'es', 'pt'].includes(lang) ? lang : 'en');
  if (o.cmd === '-v' || o.cmd === '--version') { console.log(CITATION.version); return 0; }
  if (!o.cmd || o.cmd === 'help' || o.cmd === '-h' || o.cmd === '--help') { console.log(HELP); return 0; }
  if (o.bad) throw Object.assign(new Error(`unknown option: ${o.bad}`), { usage: true });
  if (!o.paths.length) throw Object.assign(new Error('no files given'), { usage: true });
  if (o.cmd === 'run') return cmdRun(o);
  if (o.cmd === 'check') return cmdCheck(o);
  if (o.cmd === 'read') return cmdRead(o);
  throw Object.assign(new Error(`unknown command: ${o.cmd}`), { usage: true });
}

main().then((code) => { process.exitCode = code; }, (e) => {
  console.error(`vispectra: ${e.message}`);
  if (e.usage) console.error('vispectra --help');
  process.exitCode = e.usage ? 2 : 1;
});
