// ============================================================
// TAKE — t10-recetas: save a treatment as a recipe, use it again
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t10-recetas). A Raman
// spectrum cleaned before the first frame; the recipe saved here (to the
// take's downloads folder) is opened and applied to the next file.
// ============================================================

import fs from 'node:fs';
import path from 'node:path';

// Photoluminescence of Cs₂NaCrF₆: one file per temperature, the same columns.
const PL = (k) => `examples/fluorescence/public/pl_vs_temperature_Cs2NaCrF6/Cs2NaCrF6_VTPL_${k}K.csv`;
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const T = (es, en, pt) => ({ es, en, pt });

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(stage(k)); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}
/** The recipe the take saved (newest .recipe.yaml in its downloads), relative to the repository. */
function saved(v) {
  const dir = v.downloads;
  const f = fs.readdirSync(dir).filter((n) => n.endsWith('.yaml')).map((n) => path.join(dir, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  return f;
}

export default {
  tile: { sym: 'Rc', color: '#E3B93A' },
  async setup(v) {
    await v.open(PL(10));
    await add(v, 'clean', 'smooth.savgol');
    await add(v, 'scale', 'normalize.max');
    await v.click('#pipelineContainer .sci-row:last-of-type');
    await v.click('[data-mode-tab="figure"]');
    await v.wait(600);
    await v.click('#figTabs [data-tab="more"]');
    await v.evaluate(`(() => { const b = document.getElementById('toggleConfigPanel'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); return 1; })()`);
    await v.wait(600);
  },
  steps: [
    null,
    // 1 · Everything you did, in a YAML (the config panel's text, in a window).
    async (v) => {
      await v.focus('#configPanel');
      await v.wait(1200);
      const yaml = await v.evaluate(`document.getElementById('configTextarea').value`);
      const file = path.join(v.downloads, '..', 'config.yaml');
      fs.writeFileSync(file, yaml);
      const lines = yaml.split('\n');
      const p0 = lines.findIndex((l) => /^pipeline:/.test(l)) + 1;
      await v.peek(path.relative(v.root, file), { lines: [[1, 4], [p0, Math.min(lines.length, p0 + 7)]], mark: [p0, p0 + 1, p0 + 2, p0 + 3], width: 820 });
      await v.wait(3000);
      await v.hidePeek();
    },
    // 2 · Save it as a recipe.
    async (v) => {
      await v.focus('#btnSaveRecipe');
      await v.click('#btnSaveRecipe');
      await v.wait(2400);
    },
    // 3 · Open it with the next file: it applies itself.
    async (v) => {
      await v.setFileFromPath('#entradaArchivos', saved(v));
      await v.wait(1500);
      await v.focusAll(['#recipeChip']);
      await v.wait(1500);
      await v.click('[data-mode-tab="analysis"]');
      await v.focus(null);
      await v.open(PL(300));
      await v.wait(1500);
      await v.focusAll(['#pipelineContainer', '#plotWrapper']);
      await v.wait(2000);
    },
    // 4 · Share it: it is only text.
    async (v) => {
      await v.peek(path.relative(v.root, saved(v)), { head: 16, width: 820 });
      await v.wait(3500);
    },
  ],
};
