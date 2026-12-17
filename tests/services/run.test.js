import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import '../../src/science/index.js';
import { compile } from '../../src/main.js';
import { runRecipes, loadRecipe } from '../../src/services/run.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const fileOf = (rel) => {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  return { name: path.basename(rel), path: rel, size: buf.length, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), text: async () => buf.toString('utf8') };
};
const recipe = (rel) => ({ id: path.basename(rel), text: fs.readFileSync(path.join(ROOT, rel), 'utf8') });

test('a recipe on its file, without the app: columns, times, treatment, results, record', async () => {
  const r = await runRecipes({ recipes: [recipe('examples/recipes/uvvis_cinetica_fotodegradacion.yaml')], files: [fileOf('examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv')], compile });
  const [f] = r.files;
  assert.equal(f.status, 'ok');
  assert.equal(f.routed.by, 'only');
  assert.equal(f.x.name, 'Wavelength (nm)');
  assert.equal(f.y.length, 61);
  assert.ok(f.notes.some((n) => n.key === 'recipe.note.times'));
  const k = f.results.find((q) => q.op === 'kinetics.pseudo_first_order').result.values.k_app;
  assert.ok(k.value > 0 && k.stderr > 0 && k.unit);
  assert.equal(f.record.steps.length, 4, 'the record of each step');
  assert.equal(f.record.file.reading.reader, 'text');
  assert.ok(r.tidy.some((row) => row.field === 'k_app' && row.step === 4));
});

test('nobody to ask: the proposed answers are taken and said; data that is not the recipe\'s is left untreated', async () => {
  const kin = recipe('examples/recipes/uvvis_cinetica_fotodegradacion.yaml');
  const xps = fileOf('examples/xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx');
  const r = await runRecipes({ recipes: [kin], files: [xps], compile });
  const [f] = r.files;
  assert.equal(f.status, 'not_its_data');
  assert.deepEqual(f.by_default.map((d) => d.question), ['x', 'y', 'expect']);
  assert.equal(f.results.length, 0);
  const forced = await runRecipes({ recipes: [kin], files: [xps], compile, force: true });
  assert.equal(forced.files[0].by_default.find((d) => d.question === 'expect').answer, 'apply');
});

test('two recipes that both could take a file: read only, the candidates said', async () => {
  const r = await runRecipes({ recipes: [recipe('examples/recipes/xps_ti2p.yaml'), recipe('examples/recipes/xps_ti2p_real.yaml')], files: [fileOf('examples/xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx')], compile });
  assert.equal(r.files[0].routed.by, 'undecided');
  assert.equal(r.files[0].results.length, 0);
  assert.equal(loadRecipe('pipeline: [{type: smooth.savgol, windw: 9}]').problems.length > 0, true, 'a problem in a recipe is reported');
});

test('the command line: run writes its files; --json for a program; check and read', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-'));
  const bin = path.join(ROOT, 'bin/vispectra.mjs');
  execFileSync('node', [bin, 'run', 'examples/recipes/xps_ti2p_real.yaml', 'examples/xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx', '--out', out, '--lang', 'en'], { cwd: ROOT, stdio: 'pipe' });
  for (const f of ['run.json', 'results.csv', 'xps_TiO2_300C_Ti2p_O1s.md', 'xps_TiO2_300C_Ti2p_O1s.treated.csv', 'xps_TiO2_300C_Ti2p_O1s.svg', 'xps_TiO2_300C_Ti2p_O1s.html', 'xps_TiO2_300C_Ti2p_O1s.report.json']) assert.ok(fs.existsSync(path.join(out, f)), f);
  const svg = fs.readFileSync(path.join(out, 'xps_TiO2_300C_Ti2p_O1s.svg'), 'utf8');
  assert.match(svg, /^<svg xmlns=/);
  assert.ok((svg.match(/<path /g) || []).length >= 4, 'the data and the fit drawn');
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8')).files[0].figure.file, 'xps_TiO2_300C_Ti2p_O1s.svg');
  const report = JSON.parse(fs.readFileSync(path.join(out, 'xps_TiO2_300C_Ti2p_O1s.report.json'), 'utf8'));
  assert.match(report.data.sha256, /^[0-9a-f]{64}$/);
  assert.match(report.recipe_yaml, /fit\.deconvolve/, 'the recipe to redo it');
  assert.ok(report.references.some((r) => r.op === 'fit.deconvolve'));
  assert.match(fs.readFileSync(path.join(out, 'xps_TiO2_300C_Ti2p_O1s.html'), 'utf8'), /<figure class="fig"><svg/);
  const csv = fs.readFileSync(path.join(out, 'results.csv'), 'utf8');
  assert.match(csv, /components\.1\.center,458\.79/);
  const json = JSON.parse(execFileSync('node', [bin, 'run', 'examples/recipes/xps_ti2p_real.yaml', 'examples/xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx', '--json'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  assert.equal(json.format, 1);
  assert.ok(json.files[0].summary.startsWith('# '));
  const read = JSON.parse(execFileSync('node', [bin, 'read', 'examples/edge-cases/synthetic/abstract_messy_instrument_export.txt', '--json'], { cwd: ROOT, encoding: 'utf8' }));
  assert.equal(read.files[0].reading.decimal, 'comma');
  assert.throws(() => execFileSync('node', [bin, 'check', path.join(ROOT, 'tests/fixtures/none.yaml')], { stdio: 'pipe' }));
  fs.rmSync(out, { recursive: true, force: true });
});

test('open_several: together runs several files as the curves of one figure; each (or absent) one by one', async () => {
  const raman = ['N-TiO2', 'P25', 'TiO2-SG'].map((n) => fileOf(`examples/batch/${n}_raman.csv`));
  const text = (how) => `vispectra: 1\nrecipe: {name: Raman}\n${how ? `open_several: ${how}\n` : ''}`;
  const together = await runRecipes({ recipes: [{ id: 'r.yaml', text: text('together') }], files: raman, compile, figure: null });
  assert.equal(together.files.length, 1);
  const one = together.files[0];
  assert.equal(one.status, 'ok');
  assert.equal(one.name, 'N-TiO2_raman+2');
  assert.deepEqual(one.together, ['N-TiO2_raman.csv', 'P25_raman.csv', 'TiO2-SG_raman.csv']);
  assert.deepEqual(one.y.map((y) => y.name), ['N-TiO2_raman', 'P25_raman', 'TiO2-SG_raman']);
  assert.equal(one.x.name, 'Raman shift (cm-1)');
  assert.equal(one.routed.by, 'together');
  for (const how of ['each', null]) {
    const r = await runRecipes({ recipes: [{ id: 'r.yaml', text: text(how) }], files: raman, compile });
    assert.equal(r.files.length, 3, String(how));
  }
  assert.deepEqual(loadRecipe(text('both')).problems.map((p) => p.path), ['open_several']);
});

test('a packed work (pack.js packWork) reads back: each file to its recipe, the figures and README left aside', async () => {
  const { packWork, packManifest, packReadme, recipeFileName } = await import('../../src/services/pack.js');
  const { stringifyYAML } = await import('../../src/services/yaml.js');
  const drs = fileOf('examples/batch/P25_drs.csv'), raman = fileOf('examples/batch/P25_raman.csv');
  const used = new Set();
  assert.equal(recipeFileName('drs.yaml', used), 'drs.yaml');
  assert.equal(recipeFileName('drs.yaml', used), 'drs_2.yaml');
  assert.equal(recipeFileName('Raman (sin patrón)', used), 'Raman_sin_patron.yaml');
  assert.equal(recipeFileName('vispectra.yaml', used), 'vispectra_2.yaml');
  const project = packWork({ name: 'TiO₂', groups: [
    { recipe: 'drs.yaml', files: [{ name: 'P25_drs.csv', size: 5503, sha256: 'a'.repeat(64) }] },
    { recipe: null, label: 'Without a recipe', files: [{ name: 'P25_raman.csv', size: 7136, sha256: 'b'.repeat(64) }] },
    { recipe: 'x.yaml', files: [] },
  ] });
  assert.equal(project.use.length, 2);
  assert.deepEqual(project.use[1].recipe, { recipe: { name: 'Without a recipe' } });
  assert.equal(packManifest([{ name: 'a.csv', sha256: 'f'.repeat(64) }]), `${'f'.repeat(64)}  a.csv\n`);
  const readme = packReadme({ name: 'W', files: [{ name: 'a.csv' }], base: 'https://x/', kind: 'work', recipes: ['drs.yaml'], figures: ['figures/a.svg'], manifest: true }, (k) => k);
  assert.match(readme, /drs\.yaml {2}pack_readme_a_recipe/);
  assert.match(readme, /MANIFEST\.sha256 {2}pack_readme_manifest/);
  assert.match(readme, /pack_readme_check_manifest/);
  const readme1 = packReadme({ name: 'F', files: [], base: 'https://x/' }, (k) => k);
  assert.match(readme1, /figure\.svg {2}pack_readme_figure/);
  assert.match(readme1, /pack_readme_check\r\n/);
  const recipe = { id: 'drs.yaml', text: 'vispectra: 1\nrecipe: {name: DRS}\n' };
  const proj = { id: 'vispectra.yaml', text: stringifyYAML(project) };
  const readmeFile = { name: 'README.txt', path: 'README.txt', size: 3, arrayBuffer: async () => new TextEncoder().encode('hi\n').buffer, text: async () => 'hi\n' };
  const r = await runRecipes({ recipes: [proj, recipe], files: [drs, raman, readmeFile], compile });
  assert.deepEqual(r.files.map((f) => [f.name, f.routed?.recipe]), [['P25_drs.csv', 'drs.yaml'], ['P25_raman.csv', 'use[1].recipe']]);
  assert.deepEqual(r.project.aside, ['README.txt']);
});
