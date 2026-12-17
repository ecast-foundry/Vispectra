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
import { loadRecipe, recipeProblemText, RUN_FORMAT } from '../src/services/run.js';
import { readingOf } from '../src/services/audit.js';
import { readDiagText } from '../src/services/readDiag.js';
import { CITATION } from '../src/citation.js';
import { compile, t, useLanguage, expand, fileFor, DATA_SKIP, isRecipeFile, runAndDescribe, writeRun, writeBundle } from '../src/cli/common.js';

const HELP = `Vispectra ${CITATION.version} — spectra from files, with recipes, on the command line.

  vispectra run   <recipe.yaml…> <data files or folders…> [options]
  vispectra check <recipe.yaml…>
  vispectra read  <data files…>

  run     applies each recipe to its files (a project's use:, the recipe's
          files:, its expect:, or the only one) and writes, in --out:
          report.html (the whole work), results.csv, run.json, and per
          file <file>.html (its report), .report.json, .md, .treated.csv
          and .svg
  check   says what a recipe does and what in it is not understood
  read    says how each file is read: separator, decimal mark, columns

Options
  --out <folder>   where to write (default: vispectra-out)
  --json           print everything as JSON on the standard output
  --no-figure      no figure (by default each treated file gets its SVG)
  --zip            also <out>.zip: in/ the data and recipes, out/ all of
                   the above, MANIFEST.sha256 (sha256sum -c checks it)
  --force          treat files even when they do not look like the
                   recipe's (expect:); by default they are left untreated
  --lang en|es|pt  language of the texts (default: from LANG, else en)
  -h, --help       this help
  -v, --version    the version

Nothing leaves this computer. Docs: https://ecast-foundry.github.io/Vispectra/docs/`;

function parseArgs(argv) {
  const o = { cmd: argv[0], paths: [], out: 'vispectra-out', json: false, force: false, lang: null, figure: true };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = argv[++i];
    else if (a === '--json') o.json = true;
    else if (a === '--force') o.force = true;
    else if (a === '--no-figure') o.figure = false;
    else if (a === '--zip') o.zip = true;
    else if (a === '--lang') o.lang = argv[++i];
    else if (a === '-h' || a === '--help') o.cmd = 'help';
    else if (a.startsWith('--')) { o.bad = a; }
    else o.paths.push(a);
  }
  return o;
}

const ICON = { ok: '✓', warnings: '⚠', errors: '✗', failed: '✗', not_its_data: '–' };

async function cmdRun(o) {
  const all = expand(o.paths, { skip: [o.out] });
  const recipes = all.filter((f) => isRecipeFile(f.abs)).map((f) => ({ id: f.rel, path: f.rel, text: fs.readFileSync(f.abs, 'utf8') }));
  const data = all.filter((f) => !isRecipeFile(f.abs) && !DATA_SKIP.test(path.basename(f.abs)));
  if (!data.length) throw Object.assign(new Error('no data files given'), { usage: true });
  const run = await runAndDescribe({
    recipes, files: data.map(fileFor), force: o.force, figure: o.figure,
    onFile: (f, k, n) => { if (!o.json) process.stderr.write(`[${k + 1}/${n}] ${f.name}\n`); },
  });
  for (const r of run.recipes) r.problems = r.problems.map((p) => ({ ...p, text: recipeProblemText(p, t) }));
  const failed = run.files.some((f) => ['failed', 'errors'].includes(f.status)) ? 1 : 0;
  if (o.json) {
    const json = { ...run, vispectra: CITATION.version, files: run.files.map(({ processed, tidy, ...rest }) => rest) };
    process.stdout.write(`${JSON.stringify(json, null, 2)}\n`);
    return failed;
  }
  const { written } = writeRun(run, o.out);
  if (run.project) {
    console.log(`${t('run.project', { name: run.project.name || run.project.file, file: run.project.file, n: run.project.uses.length })}`);
    for (const p of run.project.problems) console.log(`  ⚠ ${p.text}`);
    if (run.project.unused.length) console.log(`  ${t('sci.work.unused', { list: run.project.unused.join(', ') })}`);
    if (run.project.aside?.length) console.log(`  ${t('sci.work.aside', { n: run.project.aside.length, list: run.project.aside.join(', ') })}`);
  }
  // The recipes that took a file, or that have something to say.
  const took = new Set(run.files.map((f) => f.routed?.recipe).filter(Boolean));
  for (const r of run.recipes.filter((q) => took.has(q.id) || q.problems.length)) {
    console.log(`${t('run.recipe')}: ${r.name}${r.problems.length ? ` — ${t('run.problems', { n: r.problems.length })}` : ''}`);
    for (const p of r.problems) console.log(`  ⚠ ${p.path ? `${p.path}: ` : ''}${p.text}`);
  }
  for (const f of run.files) {
    const head = `${ICON[f.status] || '•'} ${f.name}${f.recipe ? ` ← ${f.recipe}` : ''}`;
    console.log(f.headline ? `${head}: ${f.headline}` : head);
    if (f.routed?.by === 'undecided') console.log(`    ${t('run.undecided', { n: f.routed.candidates.length, which: f.routed.candidates.slice(0, 4).join(', ') })}`);
    else if (!f.routed && run.recipes.length) console.log(`    ${t('run.no_recipe')}`);
    for (const d of f.by_default) console.log(`    ${t('run.by_default')}: ${d.text}`);
    for (const d of f.diagnostics.filter((q) => q.severity !== 'info').slice(0, 6)) console.log(`    ${d.severity === 'error' ? '✗' : '⚠'} ${d.text}`);
    if (f.status === 'not_its_data') console.log(`    ${t('run.not_its_data')}`);
    if (f.figure?.asked) console.log(`    ${t('run.figure_svg_only', { format: f.figure.asked.toUpperCase() })}`);
  }
  console.log(t('run.written', { dir: o.out, n: run.tidy.length }));
  if (o.zip) {
    const zipPath = `${o.out.replace(/[\/]+$/, '')}.zip`;
    const b = await writeBundle({ inputs: [...all.filter((f) => isRecipeFile(f.abs)), ...data], dir: o.out, written, zipPath, name: path.basename(path.resolve(o.out)) });
    console.log(t('run.zip', { zip: zipPath, n: b.files.length }));
  }
  return failed;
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
    // What the reader said, in words: warnings and errors, and the
    // first rows it left out.
    const said = (r.diagnostics || []).filter((d) => d.severity !== 'info' || d.code === 'ROW_SKIPPED' || d.code === 'XLSX_SHEET' || d.code === 'ENCODING');
    const notes = [...new Set(said.map((d) => readDiagText(d, { name: f.name })))].slice(0, 8);
    out.push({ name: f.name, reading: readingOf(r), columns: r.columns ? r.columns.length : 0, preamble: (r.preamble || []).slice(-3), ...(notes.length ? { notes } : {}) });
  }
  if (o.json) process.stdout.write(`${JSON.stringify({ format: RUN_FORMAT, files: out }, null, 2)}\n`);
  else for (const f of out) {
    console.log(`${f.reading?.status === 'failed' ? '✗' : '✓'} ${f.name}: ${JSON.stringify(f.reading)}`);
    for (const n of f.notes || []) console.log(`    ${n}`);
  }
  return out.some((f) => f.reading?.status === 'failed') ? 1 : 0;
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  useLanguage(o.lang);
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
