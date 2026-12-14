// ============================================================
// TAKE — t04-bandgap: reflectance → Kubelka–Munk → Tauc → Eg, Urbach
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t04-bandgap). TiO₂
// calcined at 300 °C, no header, semicolons and decimal commas; the
// units (nm, %R) are set before the first frame.
// ============================================================

const DRS = 'examples/reflectance/public/drs_TiO2_300C_no_header_eu.csv';
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const row = '#pipelineContainer .sci-row:last-of-type';

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(stage(k)); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}

export default {
  tile: { sym: 'Tc', color: '#E06C55' }, // Medir
  async setup(v) {
    await v.open(DRS);
    await v.choose('#sciXUnit', 'nm');
    await v.wait(400);
    await v.choose('#sciYQuantity', 'reflectance_pct');
    await v.wait(800);
  },
  steps: [
    null,
    // 1 · Diffuse reflectance → Kubelka–Munk.
    async (v) => {
      await v.focus('#plotWrapper');
      await v.wait(1500);
      await add(v, 'prepare', 'convert.reflectance_pct_to_fraction');
      await add(v, 'measure', 'optical.kubelka_munk');
      await v.click(row);
      await v.wait(2200);
    },
    // 2 · Choose the transition.
    async (v) => {
      await add(v, 'measure', 'optical.tauc');
      await v.focusAll(['#sciStepEditor']);
      await v.wait(900);
      await v.choose('#sciStepEditor [data-param="transition"] select', 'direct');
      await v.wait(1800);
    },
    // 3 · The linear region is suggested; you decide.
    async (v) => {
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(800);
      await v.focus('#inspector');
      await v.wait(4200);
    },
    // 4 · Eg with its uncertainty, and the Urbach energy.
    async (v) => {
      await v.click('.inspector__tab[data-tab="step"]');
      await v.wait(500);
      await add(v, 'measure', 'optical.urbach');
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(800);
      await v.focus('#inspector');
      await v.wait(3500);
    },
  ],
};
