// ============================================================
// TAKE — t03-picos: peaks, their errors, an area, copy the results
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t03-picos). The Raman
// spectrum is cleaned before the first frame (median, arPLS, max = 1).
// ============================================================

const RAMAN = 'examples/raman/synthetic/raman_minerals_fluorescence.csv';
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const row = '#pipelineContainer .sci-row:last-of-type';
const T = (es, en, pt) => ({ es, en, pt });

/** Adds the operation `op` of stage `k`, opening the stage only if its tiles are folded. */
async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(stage(k)); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}

export default {
  tile: { sym: 'Pk', color: '#E06C55' }, // Medir
  async setup(v) {
    await v.open(RAMAN);
    await add(v, 'clean', 'smooth.median');
    await add(v, 'clean', 'baseline.arpls');
    await add(v, 'scale', 'normalize.max');
    await v.click(row);
  },
  steps: [
    null,
    // 1 · Peaks by prominence.
    async (v) => {
      await v.focus('#plotWrapper');
      await add(v, 'measure', 'peaks.find');
      // The noise has peaks too (up to ~5 % of the tallest band): a prominence of 0.1 keeps the bands.
      await v.focusAll(['#sciStepEditor', '#plotWrapper']);
      await v.type('#sciStepEditor [data-param="prominence"] input', '0.1');
      await v.wait(1200);
      await v.click(row);
      await v.focus('#plotWrapper');
      await v.wait(2500);
    },
    // 2 · Each position refined, with its standard error.
    async (v) => {
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(700);
      await v.focus('#inspector');
      await v.wait(3500);
    },
    // 3 · The area over a range.
    async (v) => {
      await v.click('.inspector__tab[data-tab="step"]');
      await v.wait(500);
      await add(v, 'measure', 'integrate.area');
      await v.focusAll(['#sciStepEditor', '#plotWrapper']);
      await v.type('#sciStepEditor [data-param="range"] input:first-of-type', 1050);
      await v.type('#sciStepEditor [data-param="range"] input:last-of-type', 1120);
      await v.wait(1800);
    },
    // 4 · Results, ready to copy (and pasted in a spreadsheet).
    async (v) => {
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(700);
      await v.focus('#inspector');
      await v.click('#sciResults .sci-result .sci-copy');
      await v.wait(1200);
      await v.pasted(T('Pegado en tu hoja de cálculo', 'Pasted in your spreadsheet', 'Colado na sua planilha'));
      await v.wait(2600);
    },
  ],
};
