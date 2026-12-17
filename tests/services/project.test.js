// A work with several recipes (services/project.js), the run that follows
// it (services/run.js), and one bundle for what went in and came out
// (services/bundle.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import '../../src/science/index.js';
import { compile } from '../../src/main.js';
import { parseYAML } from '../../src/services/yaml.js';
import { projectRecipes, isWorkProject, filesOfUse } from '../../src/services/project.js';
import { isProjectConfig } from '../../src/services/samples.js';
import { runRecipes } from '../../src/services/run.js';
import { makeBundle } from '../../src/services/bundle.js';
import { unpack } from '../../src/services/archive.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const fileOf = (rel) => {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  return { name: path.basename(rel), path: path.basename(rel), size: buf.length, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), text: async () => buf.toString('utf8') };
};
const DRS = read('examples/recipes/en/drs_band_gap_tauc.yaml');
const XRD = read('examples/recipes/en/xrd_tio2.yaml');

test('a project names its recipes by path or by name, and gives them its files', () => {
  const config = parseYAML(`
vispectra: project
project: Deposit
use:
  - {recipe: drs/drs.yaml, files: ['*_drs.csv']}
  - {recipe: xrd.yaml, files: [P25_xrd.csv]}
  - {recipe: drs/drs.yaml, files: [blank.csv], name: Blanks}
  - recipe: {pipeline: [{type: normalize.max}]}
    files: 'raman/*.txt'
  - {recipe: nowhere.yaml, files: [a.csv]}
  - {recipe: same.yaml, files: [b.csv]}
  - {recipe: xrd.yaml}
  - just text
`);
  assert.ok(isWorkProject(config) && isProjectConfig(config));
  const yamls = [
    { id: 'drs/drs.yaml', text: DRS }, { id: 'recipes/xrd.yaml', text: XRD },
    { id: 'a/same.yaml', text: DRS }, { id: 'b/same.yaml', text: DRS }, { id: 'old.yaml', text: 'pipeline: []\n' },
  ];
  const p = projectRecipes(config, yamls);
  assert.equal(p.name, 'Deposit');
  assert.deepEqual(p.recipes.map((r) => [r.id, r.name]), [
    ['drs/drs.yaml', 'Band gap by Tauc (DRS)'], ['recipes/xrd.yaml', 'XRD — TiO2, phases and crystallite size'],
    ['drs/drs.yaml #2', 'Blanks'], ['use[3].recipe', '4'], ['recipes/xrd.yaml #2', 'XRD — TiO2, phases and crystallite size (2)'],
  ]);
  assert.deepEqual(p.recipes[0].files, [{ match: '*_drs.csv' }]);
  assert.deepEqual(p.recipes[1].files, [{ name: 'P25_xrd.csv' }]);
  assert.deepEqual(p.recipes[3].files, [{ match: 'raman/*.txt' }]);
  assert.deepEqual(p.recipes[0].config.files, [{ match: '*_drs.csv' }], 'the project’s files replace the recipe’s');
  assert.deepEqual(p.problems.map((q) => q.code), ['PROJECT_RECIPE_NOT_FOUND', 'PROJECT_RECIPE_AMBIGUOUS', 'PROJECT_USE_NO_FILES', 'PROJECT_USE_NOT_A_MAPPING']);
  assert.deepEqual(p.unused, ['a/same.yaml', 'b/same.yaml', 'old.yaml']);
  assert.deepEqual(filesOfUse(['x?.csv', 'y.csv', { match: 'z*' }, 3]), [{ match: 'x?.csv' }, { name: 'y.csv' }, { match: 'z*' }]);
  // A samples-only project is not a work project.
  assert.equal(isWorkProject(parseYAML('vispectra: project\nsamples: {A: {match: a}}\n')), false);
});

test('a run follows the project: each file to the recipe it names, recipes and files it does not name left out', async () => {
  const project = read('examples/project/tio2_drs_xrd.yaml');
  const files = ['N-TiO2_drs.csv', 'P25_drs.csv', 'P25_xrd.csv', 'P25_raman.csv'].map((n) => fileOf(`examples/batch/${n}`));
  const run = await runRecipes({
    recipes: [{ id: 'tio2_drs_xrd.yaml', text: project }, { id: 'drs_band_gap_tauc.yaml', text: DRS }, { id: 'xrd_tio2.yaml', text: XRD }, { id: 'raman_band_area.yaml', text: read('examples/recipes/en/raman_band_area.yaml') }],
    files, compile, figure: null,
  });
  assert.equal(run.project.name, 'TiO₂ — three samples by DRS and XRD');
  assert.deepEqual(run.project.unused, ['raman_band_area.yaml']);
  assert.deepEqual(run.files.map((f) => [f.name, f.routed?.recipe ?? null, f.routed?.by ?? null]), [
    ['N-TiO2_drs.csv', 'drs_band_gap_tauc.yaml', 'pattern'], ['P25_drs.csv', 'drs_band_gap_tauc.yaml', 'pattern'],
    ['P25_xrd.csv', 'xrd_tio2.yaml', 'pattern'],
  ]);
  // A file the project does not name is left aside, and said.
  assert.deepEqual(run.project.aside, ['P25_raman.csv']);
  const gap = run.tidy.find((r) => r.file === 'P25_drs.csv' && r.field === 'band_gap');
  assert.ok(Math.abs(gap.value - 3.17) < 0.02, `${gap.value}`);
  assert.ok(run.tidy.some((r) => r.file === 'P25_xrd.csv' && r.field === 'rutile_fraction'));
  assert.match(run.recipes[0].text, /optical\.tauc_baseline_corrected/, 'each recipe as it was used');
});

test('one bundle: in/ and out/, and a manifest that sha256sum can check', async () => {
  const b = await makeBundle({
    name: 'work 1',
    inputs: [{ path: 'data/a.csv', bytes: '1,2\n' }, { path: '../escape.csv', bytes: 'x' }, { path: 'data/a.csv', bytes: 'other' }],
    outputs: [{ path: 'results.csv', bytes: new TextEncoder().encode('file,value\n') }],
    date: new Date('2026-12-17T10:00:00Z'),
  });
  assert.deepEqual(b.files.map((f) => f.path), ['in/data/a.csv', 'in/escape.csv', 'in/data/a_2.csv', 'out/results.csv']);
  const zip = await unpack({ name: 'w.zip', arrayBuffer: async () => b.bytes.buffer.slice(b.bytes.byteOffset, b.bytes.byteOffset + b.bytes.length) });
  const got = new Map(await Promise.all(zip.files.map(async (f) => [f.path || f.name, new Uint8Array(await f.arrayBuffer())])));
  assert.ok([...got.keys()].some((k) => k.endsWith('work_1/MANIFEST.sha256')));
  for (const line of b.manifest.split('\n').filter((l) => /^[0-9a-f]{64}  /.test(l))) {
    const [sum, rel] = line.split('  ');
    const key = [...got.keys()].find((k) => k.endsWith(`work_1/${rel}`));
    assert.ok(key, rel);
    assert.equal(crypto.createHash('sha256').update(got.get(key)).digest('hex'), sum, rel);
  }
});

test('the command line: a project, a page for the whole work, and --zip', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-project-'));
  try {
    const dir = path.join(out, 'res');
    const log = execFileSync('node', [path.join(ROOT, 'bin/vispectra.mjs'), 'run', 'examples/project/tio2_drs_xrd.yaml',
      'examples/recipes/en/drs_band_gap_tauc.yaml', 'examples/recipes/en/xrd_tio2.yaml', 'examples/batch/P25_drs.csv', 'examples/batch/P25_xrd.csv',
      '--out', dir, '--zip', '--no-figure', '--lang', 'en'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    assert.match(log, /Project: TiO₂ — three samples by DRS and XRD \(examples\/project\/tio2_drs_xrd\.yaml\)|Project: TiO₂ — three samples by DRS and XRD \(tio2_drs_xrd\.yaml\)/);
    const page = fs.readFileSync(path.join(dir, 'report.html'), 'utf8');
    assert.match(page, /<a href="P25_drs\.html">P25_drs\.csv<\/a>/);
    assert.match(page, /Rutile|rutile/);
    assert.match(fs.readFileSync(path.join(dir, 'report.md'), 'utf8'), /2 files: 2 treated with a recipe/);
    const zip = path.join(out, 'res.zip');
    assert.ok(fs.existsSync(zip));
    // Read back with Vispectra's own reader (no unzip on every system).
    const buf = fs.readFileSync(zip);
    const entries = (await unpack({ name: 'res.zip', arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) })).files;
    const m = entries.find((e) => e.path === 'res/MANIFEST.sha256');
    assert.ok(m, 'the manifest is in the zip');
    const manifest = new TextDecoder().decode(await m.arrayBuffer());
    assert.match(manifest, /  in\/tio2_drs_xrd\.yaml\n/);
    assert.match(manifest, /  out\/report\.html\n/);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});
