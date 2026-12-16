import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRY_CASES, tryCaseFiles } from '../../src/services/tryCases.js';
import { isRecipe, recipeFromConfig } from '../../src/services/recipe.js';
import { parseYAML } from '../../src/services/yaml.js';
import { getOperation } from '../../src/science/index.js';
import { shellFiles } from '../../tools/preload.mjs';
import { DESKTOP_FILES } from '../../tools/stage-desktop.mjs';
import en from '../../locales/en.js';
import es from '../../locales/es.js';
import pt from '../../locales/pt.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

test('every case has its data file and a recipe the app can apply', () => {
  for (const c of TRY_CASES) {
    assert.ok(read(c.file).length > 0, c.file);
    const config = parseYAML(read(c.recipe));
    assert.ok(isRecipe(config), `${c.recipe} is a recipe`);
    assert.doesNotThrow(() => recipeFromConfig(config), c.recipe);
    for (const step of config.pipeline) assert.ok(getOperation(step.type), `${c.recipe}: ${step.type}`);
  }
});

test('every case has its texts in every language', () => {
  for (const [lang, table] of Object.entries({ en, es, pt })) {
    for (const k of ['try_title', 'try_real', 'try_simulated', 'try_loading']) assert.ok(table[k], `${lang}: ${k}`);
    for (const c of TRY_CASES) {
      for (const part of ['title', 'what', 'src']) assert.ok(table[`try_${c.id}_${part}`], `${lang}: try_${c.id}_${part}`);
    }
  }
});

test('the cases open offline and in the desktop app', () => {
  const kept = new Set(shellFiles());
  for (const f of tryCaseFiles()) {
    assert.ok(kept.has(f), `the service worker keeps ${f}`);
    assert.ok(DESKTOP_FILES.includes(f), `the desktop app carries ${f}`);
  }
});
