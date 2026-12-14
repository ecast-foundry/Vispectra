// ============================================================
// TAKE — t02-limpiar: smoothing and baseline on a Raman spectrum
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t02-limpiar).
// ============================================================

const RAMAN = 'examples/raman/synthetic/raman_minerals_fluorescence.csv';
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const row = '#pipelineContainer .sci-row:last-of-type';

export default {
  tile: { sym: 'Li', color: '#5B9BD5' }, // Limpiar
  async setup(v) {
    await v.open(RAMAN);
  },
  steps: [
    null,
    // 1 · The tools by stage.
    async (v) => {
      await v.focus('#sciencePanel');
      for (const k of ['prepare', 'clean', 'scale', 'measure', 'series']) {
        await v.click(stage(k));
        await v.wait(650);
      }
      await v.click(stage('clean'));
      await v.wait(1200);
    },
    // 2 · Rest the pointer on a tile: its help card.
    async (v) => {
      await v.hover(tile('smooth.savgol'));
      await v.wait(900);
      await v.focusAll([tile('smooth.savgol'), '#helpCard'], 24);
      await v.wait(2400);
    },
    // 3 · Savitzky–Golay: window and order.
    async (v) => {
      await v.click(tile('smooth.savgol'));
      await v.wait(900);
      await v.focusAll(['#sciStepEditor', '#plotWrapper']);
      await v.wait(800);
      await v.type('#sciStepEditor [data-param="window"] input', 31);
      await v.wait(1600);
    },
    // 4 · arPLS subtracts the fluorescence.
    async (v) => {
      await v.click(stage('clean'));
      await v.wait(500);
      await v.click(tile('baseline.arpls'));
      await v.wait(1400);
      // Deselected, the plot shows the result (selected, the fitted baseline over the input).
      await v.click(row);
      await v.focus('#plotWrapper');
      await v.wait(2600);
    },
    // 5 · Every step in the list: untick to compare.
    async (v) => {
      await v.focusAll(['#pipelineContainer', '#plotWrapper']);
      await v.wait(700);
      await v.click(`${row} .sci-step__enabled`);
      await v.wait(1800);
      await v.click(`${row} .sci-step__enabled`);
      await v.wait(1500);
    },
    // 6 · Ctrl + Z undoes: the step switched off comes back.
    async (v) => {
      await v.focusAll(['#pipelineContainer', '#plotWrapper']);
      await v.click(`${row} .sci-step__enabled`);
      await v.wait(1300);
      await v.evaluate('document.activeElement?.blur(); 1');
      await v.keys(['Ctrl', 'Z'], { key: 'z', ctrl: true });
      await v.wait(1800);
    },
  ],
};
