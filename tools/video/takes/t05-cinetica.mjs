// ============================================================
// TAKE — t05-cinetica: a photodegradation series in one file
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t05-cinetica).
// Methylene blue bleaching: one column per time (t_0s … t_1800s).
// ============================================================

const KIN = 'examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv';
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const row = '#pipelineContainer .sci-row:last-of-type';
const field = (p) => `#sciStepEditor [data-param="${p}"]`;

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(stage(k)); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}

export default {
  tile: { sym: 'K1', color: '#9C7FD0' }, // Serie
  async setup(v) {
    await v.open(KIN);
    await v.choose('#sciXUnit', 'nm');
    await v.wait(600);
  },
  steps: [
    null,
    // 1 · One file, every time: each column a spectrum (all shown; the
    //     times read from the header, t_0s … t_1800s).
    async (v) => {
      await v.focusAll(['#rolePanel', '#plotWrapper']);
      await v.wait(900);
      await v.click('#btnSelectAll');
      await v.wait(1400);
      await v.click('#seriesTimesSuggest button');
      await v.wait(1000);
      await v.focus('#plotWrapper');
      await v.wait(1200);
    },
    // 2 · The lamp step at 350 nm.
    async (v) => {
      await add(v, 'prepare', 'correct.step');
      await v.focusAll(['#sciStepEditor', '#plotWrapper']);
      await v.type(`${field('at')} input`, 350);
      await v.wait(1400);
      await v.click(row);
      await v.wait(1500);
    },
    // 3 · Smooth, and the baseline.
    async (v) => {
      await add(v, 'clean', 'smooth.savgol');
      // Zero where methylene blue no longer absorbs: x = 790 nm, then the tile.
      await v.click(stage('clean'));
      await v.wait(400);
      await v.type('#sciPalette .sci-quick__x', 790);
      await v.wait(300);
      await v.click(tile('baseline.offset'));
      await v.wait(1000);
      // The x field would hand 790 to the next step with an x (the kinetics).
      await v.evaluate(`(() => { const i = document.querySelector('#sciPalette .sci-quick__x'); if (i) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); } return 1; })()`);
      await v.click(row);
      await v.focus('#plotWrapper');
      await v.wait(1800);
    },
    // 4 · Pseudo-first order on the band (600–700 nm): k ± error.
    async (v) => {
      await add(v, 'series', 'kinetics.pseudo_first_order');
      await v.focusAll(['#sciStepEditor']);
      await v.type(`${field('range')} input:first-of-type`, 600);
      await v.type(`${field('range')} input:last-of-type`, 700);
      await v.wait(1200);
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(800);
      await v.focus('#inspector');
      await v.wait(2500);
    },
    // 5 · ln(C₀/C) against t, its residuals, and the order that fits best (AIC).
    async (v) => {
      await v.focus('#sciResults .sci-result:last-of-type svg');
      await v.wait(2600);
      await v.focus('#sciResults .sci-result:last-of-type table');
      await v.wait(2400);
    },
  ],
};
