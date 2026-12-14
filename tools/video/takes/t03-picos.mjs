// ============================================================
// TAKE — t03-picos: peaks, their errors, an area, copy the results
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t03-picos). The Raman
// spectrum is cleaned before the first frame (median, arPLS, max = 1).
// It opens on the question (drawn: the same spectrum, from the example
// file) and closes on a recap.
// ============================================================
import { curveOf } from '../lib/curve.mjs';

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
    // 1 · The question, over the spectrum it is about.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel),
        curve: curveOf(v.root, RAMAN, 'calcite', { clean: true }),
        xticks: [500, 1000, 1500, 2000, 2500, 3000],
        marks: [156, 281, 712, 1086].map((x) => ({ x })),
      });
    },
    // 2 · Peaks by prominence.
    async (v, s) => {
      await v.draw(null);
      await v.focus('#plotWrapper');
      await v.wait(900);
      await add(v, 'measure', 'peaks.find');
      // The noise has peaks too (up to ~5 % of the tallest band): a prominence of 0.1 keeps the bands.
      await v.focusAll(['#sciStepEditor', '#plotWrapper']);
      await v.type('#sciStepEditor [data-param="prominence"] input', '0.1');
      await v.wait(1000); // the editor settles (its threshold line) before the note is aimed
      await v.note('#sciStepEditor [data-param="prominence"] input', v.L(s.notes.field), { side: 'below' });
      await v.wait(2600);
      await v.note(null);
      await v.click(row);
      await v.focus('#plotWrapper');
      await v.wait(1200);
      await v.note('#plotWrapper .point-labels', v.L(s.notes.peaks), { side: 'below', pad: 10 });
      await v.wait(3200);
    },
    // 3 · Each position refined, with its standard error.
    async (v, s) => {
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(700);
      // The table's first columns (position to FWHM), close enough to read.
      const head = '#sciResults table tr:first-child th', last = '#sciResults table tr:last-child td';
      await v.focusAll([`${head}:first-child`, `${last}:nth-child(5)`], 12);
      await v.wait(1400);
      await v.note({ sel: '#sciResults td', has: '1086.04' }, v.L(s.notes.pos), { side: 'above', pad: 4 });
      await v.wait(2800);
      const a = await v.rect({ sel: '#sciResults tr', has: '1086.04' }), b = await v.rect(`${head}:nth-child(5)`);
      await v.note({ rect: { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h } }, v.L(s.notes.row), { side: 'below', pad: 2 });
      await v.wait(3000);
    },
    // 4 · The area over a range, and its result.
    async (v, s) => {
      await v.click('.inspector__tab[data-tab="step"]');
      await v.wait(500);
      await add(v, 'measure', 'integrate.area');
      await v.focus('#sciStepEditor');
      await v.type('#sciStepEditor [data-param="range"] input:first-of-type', 1050);
      await v.type('#sciStepEditor [data-param="range"] input:last-of-type', 1120);
      await v.wait(800);
      await v.note('#sciStepEditor [data-param="range"]', v.L(s.notes.range), { side: 'above' });
      await v.wait(2600);
      await v.note(null);
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(700);
      await v.focus('#sciResults .sci-result');
      await v.wait(1200);
      await v.note('#sciResults .sci-result .sci-kv', v.L(s.notes.area), { side: 'right' });
      await v.wait(3000);
    },
    // 5 · Results, ready to copy (and pasted in a spreadsheet).
    async (v) => {
      await v.click('#sciResults .sci-result .sci-copy');
      await v.wait(1200);
      await v.pasted(T('Pegado en tu hoja de cálculo', 'Pasted in your spreadsheet', 'Colado na sua planilha'));
      await v.wait(3600);
    },
    // 6 · What was done, and the file to try it with.
    async (v, s) => {
      await v.hidePeek();
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
