// The JavaScript API (src/api.js, docs/api.md): Vispectra as a library.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read, treat, figure, run, fileOf, version, listOperations, loadRecipe, validateRecipe, setLanguage } from '../src/api.js';

// A path on any system (on Windows a URL's pathname is /D:/…).
const ex = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

test('read, treat, figure: the same steps as the app, from a program', async () => {
  setLanguage('en');
  const r = await read(ex('examples/batch/P25_raman.csv'));
  assert.equal(r.status, 'ok');
  assert.equal(r.names[r.x], 'Raman shift (cm-1)');
  assert.deepEqual(r.y, [1]);
  assert.equal(r.dates, null);
  const tr = treat(r, { pipeline: [{ type: 'smooth.savgol' }, { type: 'normalize.max' }] });
  assert.equal(tr.columns[1].length, r.columns[1].length);
  assert.ok(Math.abs(Math.max(...tr.columns[1].filter(Number.isFinite)) - 1) < 1e-9);
  const f = figure(r, { treated: tr, config: { graph: { template: 'single_column' } } });
  assert.match(f.svg, /^<svg/);
  assert.ok(f.width > 0 && f.height > 0);
  assert.match(f.svg, /P25/);
});

test('bytes instead of a path; an X of dates; what cannot be read says why', async () => {
  const csv = 'Time,T\n2026-12-17 10:00:00,25\n2026-12-17 10:15:00,26\n2026-12-17 10:30:00,27\n';
  const r = await read({ name: 'log.csv', bytes: csv });
  assert.equal(r.dates.kind, 'datetime');
  assert.match(figure(r).svg, /10:15/);
  const bad = await read({ name: 'x.csv', bytes: 'nothing here\nat all\n' });
  assert.equal(bad.columns, null);
  assert.ok(bad.diagnostics.every((d) => typeof d.text === 'string' && d.text.length > 0));
  const f = fileOf({ name: 'a.txt', bytes: new Uint8Array([49, 10]) });
  assert.equal(await f.text(), '1\n');
});

test('run: recipes on files, without writing anything', async () => {
  const w = await run({ recipes: [ex('examples/recipes/en/raman_band_area.yaml')], files: [ex('examples/batch/P25_raman.csv')], figure: false });
  assert.equal(w.files.length, 1);
  assert.equal(w.files[0].status === 'failed', false);
  assert.ok(w.tidy.length > 0);
  assert.match(version, /^\d+\.\d+\.\d+/);
  assert.ok(listOperations().some((o) => o.id === 'smooth.savgol'));
  assert.deepEqual(validateRecipe({ graph: { template: 'nope' } }).map((p) => p.path), ['graph.template']);
  assert.equal(loadRecipe('vispectra: 1\nrecipe: {name: X}\n').name, 'X');
  // The package's entry point is this module.
  assert.equal(JSON.parse(fs.readFileSync(ex('package.json'), 'utf8')).exports['.'], './src/api.js');
});

test('a file: URL works as a path, on any system', async () => {
  const url = new URL('../examples/batch/P25_raman.csv', import.meta.url);
  assert.equal(fileOf(url).name, 'P25_raman.csv');
  assert.equal(fileOf(url.href).size, fs.statSync(fileURLToPath(url)).size);
  const r = await read(url);
  assert.equal(r.status, 'ok');
});
