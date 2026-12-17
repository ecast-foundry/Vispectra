// The English copies of the example recipes (examples/recipes/en/) do
// exactly what their Spanish originals do: only names, descriptions,
// comments, axis titles, series labels and export names are translated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseYAML } from '../../src/services/yaml.js';
import { loadRecipe } from '../../src/services/run.js';
import '../../src/science/index.js';

const dir = new URL('../../examples/recipes/', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, dir), 'utf8');
const yamls = (rel) => readdirSync(new URL(rel, dir)).filter((n) => n.endsWith('.yaml')).sort();

/** The recipe without what is said in words. */
function behaviour(text) {
  const r = structuredClone(parseYAML(text));
  delete r.recipe;
  for (const a of Object.values(r.axis || {})) delete a.label;
  for (const s of Object.values(r.series || {})) delete s.label;
  if (r.export) delete r.export.name;
  return r;
}

test('every example recipe has an English copy that does the same', () => {
  const copies = new Map();
  for (const f of yamls('en/')) {
    const text = read(`en/${f}`);
    const of = /^# English copy of \.\.\/([\w.-]+\.yaml)\n/.exec(text)?.[1];
    assert.ok(of, `${f}: its first line names its original`);
    assert.ok(!copies.has(of), `${of}: copied twice`);
    copies.set(of, f);
    assert.deepEqual(behaviour(text), behaviour(read(of)), `${f} does what ${of} does`);
    const en = loadRecipe(text, f).problems.map((p) => p.code);
    const es = loadRecipe(read(of), of).problems.map((p) => p.code);
    assert.deepEqual(en, es, `${f}: the same problems as its original`);
    // Nothing left in Spanish in what is shown or said.
    const shown = text.split('\n').filter((l) => /^\s*#|name:|description:|label:|author:/.test(l)).join('\n');
    assert.doesNotMatch(shown, /\b(Ejemplo|Resultado|Cuidado|Absorbancia|Longitud de onda|Intensidad|Energía|Cuentas|muestra|ciclo|sintético|hecho con)\b/, f);
  }
  assert.deepEqual([...copies.keys()].sort(), yamls(''), 'one copy per recipe');
});
