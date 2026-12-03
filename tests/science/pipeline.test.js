// science/pipeline.test.js — registry, validation, provenance (ADR-0104, ADR-0110)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, normalize, sep } from 'node:path';
import { createSpectrum, runPipeline, validatePipeline, listOperations } from '../../src/science/index.js';

const spec = () => createSpectrum({ x: [1, 2, 3, 4, 5, 6, 7], y: [1, 2, 3, 9, 3, 2, 1], xUnit: 'nm', yQuantity: 'absorbance' });

test('validation reports every problem at once, before running anything', () => {
  const v = validatePipeline([
    { type: 'smooth.nope' },
    { type: 'smooth.savgol', window: 4 },
    { type: 'baseline.arpls', lamda: 1e5 },
    { type: 'baseline.spline' },
  ]);
  assert.equal(v.ok, false);
  assert.deepEqual(v.diagnostics.map((d) => [d.code, d.params.step]), [
    ['SCI_UNKNOWN_OPERATION', 0],
    ['SCI_BAD_PARAM', 1],
    ['SCI_UNKNOWN_PARAM', 2],
    ['SCI_MISSING_PARAM', 3],
  ]);
});

test('provenance records resolved parameters, defaults included (ADR-0107)', () => {
  const r = runPipeline(spec(), [{ type: 'smooth.savgol', window: 5 }]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.provenance[0].operation, { id: 'smooth.savgol', version: 1, params: { window: 5, order: 3, grid: 'auto' } });
});

test('a refusal stops the pipeline and keeps the last good spectrum', () => {
  const r = runPipeline(spec(), [
    { type: 'normalize.max' },
    { type: 'convert.transmittance_to_absorbance' },
    { type: 'normalize.minmax' },
  ]);
  assert.equal(r.ok, false);
  assert.equal(r.provenance.length, 1);
  assert.equal(r.spectrum.y[3], 1);
  assert.equal(r.diagnostics.at(-1).code, 'SCI_QUANTITY_REQUIRED');
});

test('analyze steps return results without changing the spectrum', () => {
  const s = createSpectrum({ x: Array.from({ length: 50 }, (_, i) => i), y: Array.from({ length: 50 }, (_, i) => Math.sin(i / 5)) });
  const r = runPipeline(s, [{ type: 'noise.estimate' }]);
  assert.equal(r.results[0].result.kind, 'scalar');
  assert.ok('sigma' in r.results[0].result.values);
  assert.equal(r.spectrum, s);
});

test('every registered operation is documented in docs/science/', () => {
  const docs = readdirSync('docs/science').filter((f) => f.endsWith('.md') && !f.endsWith('.es.md'))
    .map((f) => readFileSync(join('docs/science', f), 'utf8')).join('\n');
  const missing = listOperations().map((o) => o.id).filter((id) => !docs.includes(`\`${id}\``));
  assert.deepEqual(missing, []);
});

test('layering (ADR-0102): science/ never imports UI, plot, compiler or the DOM; core/ imports nothing above it', () => {
  const files = [];
  const walk = (d) => readdirSync(d).forEach((f) => {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p);
  });
  walk('src/science');
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const imports = [...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    for (const i of imports) {
      const target = normalize(join(dirname(f), i));
      assert.ok(target.startsWith(normalize('src/science/')), `${f} imports ${i} (outside src/science/)`);
      if (f.includes(`${sep}core${sep}`)) {
        assert.ok(target.startsWith(normalize('src/science/core/')), `${f} (core) imports ${i}`);
      }
    }
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/\b(document|window)\.[A-Za-z_]/.test(code), `${f} touches the DOM`);
  }
});
