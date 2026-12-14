// ============================================================
// TAKE — t06-calibracion: a calibration curve with LOD and LOQ
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t06-calibracion).
// Methylene blue standards (0.25–5 mg/L) and two samples in one file
// (examples/uv-vis/synthetic/uvvis_calibration_MB_standards.csv).
// ============================================================

const CAL = 'examples/uv-vis/synthetic/uvvis_calibration_MB_standards.csv';
const CONC = [0.25, 0.5, 1, 2, 3, 4, 5];
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const results = '.inspector__tab[data-tab="results"]', treatment = '.inspector__tab[data-tab="step"]';

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(stage(k)); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}

export default {
  tile: { sym: 'Cl', color: '#9C7FD0' },
  async setup(v) {
    await v.open(CAL);
    await v.choose('#sciXUnit', 'nm');
    await v.wait(300);
    await v.click('#btnSelectAll');
    await v.wait(600);
  },
  steps: [
    null,
    // 1 · Standards of known concentration (typed next to each spectrum).
    async (v) => {
      await v.focus('#plotWrapper');
      await v.wait(1200);
      await add(v, 'series', 'calibration.linear');
      await v.focus('#seriesTimesPanel');
      for (const [k, c] of CONC.entries()) {
        await v.evaluate(`(() => { document.querySelectorAll('#seriesTimesList input').forEach((i, n) => { i.dataset.vid = 'c' + n; }); return 1; })()`);
        await v.click(`#seriesTimesList [data-vid="c${k}"]`);
        await v.typeText(`#seriesTimesList [data-vid="c${k}"]`, String(c), { cps: 14 });
        await v.evaluate(`(() => { const i = document.querySelector('#seriesTimesList [data-vid="c${k}"]'); i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
      }
      console.log('  concentrations:', await v.evaluate(`[...document.querySelectorAll('#seriesTimesList input')].map((i) => i.value).join(' ')`));
      await v.wait(1200);
    },
    // 2 · Linear, quadratic or through zero.
    async (v) => {
      await v.focusAll(['#sciPalette', '#sciStepEditor']);
      if (!(await v.evaluate(`!!document.querySelector('${tile('calibration.quadratic')}')`))) { await v.click(stage('series')); await v.wait(500); }
      await v.hover(tile('calibration.quadratic'));
      await v.wait(1800);
      await v.click('#sciStepEditor [data-param="through_origin"] input');
      await v.wait(1300);
      await v.click('#sciStepEditor [data-param="through_origin"] input');
      await v.wait(900);
    },
    // 3 · Residuals, LOD and LOQ.
    async (v) => {
      await add(v, 'series', 'calibration.figures_of_merit');
      await v.click(results);
      await v.wait(900);
      await v.focus('#sciResults .sci-result:last-of-type');
      await v.wait(3200);
    },
    // 4 · The samples, with their uncertainty.
    async (v) => {
      await v.click(treatment);
      await v.wait(400);
      await add(v, 'series', 'calibration.inverse');
      await v.click(results);
      await v.wait(900);
      await v.focus('#sciResults .sci-result:last-of-type table');
      await v.wait(3200);
    },
  ],
};
