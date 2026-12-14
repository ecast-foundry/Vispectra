// ============================================================
// TAKE — t07-figura: the figure for the journal
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t07-figura). Anatase and
// quartz from the Raman example, baseline removed and normalized before
// the first frame; then Figure mode.
// ============================================================

const RAMAN = 'examples/raman/synthetic/raman_minerals_fluorescence.csv';
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const svg = '#spectrumSvg';
const T = (es, en, pt) => ({ es, en, pt });

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(stage(k)); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}
/** Shows only the series in `cols` (column numbers). */
const only = (cols) => `(() => { for (const cb of document.querySelectorAll('#checkboxesY .checkbox-y')) {
  const want = ${JSON.stringify(cols)}.includes(Number(cb.closest('.y-row').dataset.col));
  if (cb.checked !== want) cb.click(); } return 1; })()`;

export default {
  tile: { sym: 'Fg', color: '#3FA796' },
  async setup(v) {
    await v.open(RAMAN);
    await v.evaluate(only([2, 3]));
    await v.wait(600);
    await add(v, 'clean', 'smooth.median');
    await add(v, 'clean', 'smooth.savgol');
    await add(v, 'clean', 'baseline.arpls');
    await add(v, 'scale', 'normalize.max');
    await v.click('#pipelineContainer .sci-row:last-of-type');
    // The bands of both, 100–900 cm⁻¹ (fewer than 2000 points: the curves
    // are SVG, and a click on one opens its style).
    await v.evaluate(`(() => { for (const [id, val] of [['rangeXMin', '100'], ['rangeXMax', '900']]) { const i = document.getElementById(id); i.value = val;
      i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); } return 1; })()`);
    await v.wait(800);
    await v.click('[data-mode-tab="figure"]');
    await v.wait(800);
  },
  steps: [
    null,
    // 1 · Templates: one column or two.
    async (v) => {
      await v.focusAll(['#framePanel', '#plotWrapper']);
      await v.wait(900);
      await v.click('#framePanel input[value="single_column"]');
      await v.wait(1500);
      await v.click('#framePanel input[value="double_column"]');
      await v.wait(1500);
    },
    // 2 · Click a title to edit it.
    async (v) => {
      await v.focus('#plotWrapper');
      await v.click(`${svg} [data-edit="y-label"]`);
      await v.wait(500);
      await v.typeText('.direct-input', 'Intensidad normalizada', { clear: true, enter: true });
      await v.wait(1200);
    },
    // 3 · Text as in LaTeX: E_{g}, cm^{-1}.
    async (v) => {
      await v.click(`${svg} [data-edit="x-label"]`);
      await v.wait(500);
      await v.typeText('.direct-input', 'Desplazamiento Raman (cm^{-1})', { clear: true, enter: true });
      await v.wait(1000);
      await v.click('#figTabs [data-tab="text"]');
      await v.wait(600);
      await v.focusAll(['#figText', '#plotWrapper']);
      await v.click('#ap-title');
      await v.typeText('#ap-title', 'TiO');
      await v.press('#figText .tex-bar__btn--sub');
      await v.typeText(null, '2');
      await v.press('#figText .tex-bar__btn--sub');
      await v.typeText(null, ' anatasa: modo E');
      await v.press('#figText .tex-bar__btn--sub');
      await v.typeText(null, 'g');
      await v.press('#figText .tex-bar__btn--sub');
      await v.wait(1500);
    },
    // 4 · Drag the legend; click a curve for its style.
    async (v) => {
      await v.focus('#plotWrapper');
      await v.drag(`${svg} [data-edit="legend"]`, -520, 0);
      await v.wait(1200);
      await v.clickPath(`${svg} path[data-series]`, 0.12, `${svg} .direct-hit`);
      await v.wait(900);
      await v.evaluate(`(() => { const c = document.querySelector('.direct-pop [data-k="color"]'); c.value = '#1f5fa8';
        c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
      await v.wait(900);
      await v.type('.direct-pop [data-k="width"]', '1.5');
      await v.wait(1400);
    },
    // 5 · Vector PDF and SVG with the fonts; PNG at the dpi you choose.
    async (v) => {
      await v.evaluate(`document.querySelector('.direct-pop__close')?.click(); 1`);
      await v.focusAll(['#exportGroup']);
      await v.choose('#selectFormat', 'pdf');
      await v.wait(900);
      await v.choose('#selectFormat', 'svg');
      await v.wait(900);
      await v.choose('#selectFormat', 'png');
      await v.wait(600);
      await v.choose('#exportDpi', '600');
      await v.wait(700);
      await v.click('#botonExportar');
      await v.wait(1800);
    },
  ],
};
