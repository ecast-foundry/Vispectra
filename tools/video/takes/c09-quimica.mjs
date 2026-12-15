// ============================================================
// TAKE — c09-quimica: decolorizing is not mineralizing
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c09-quimica). The five real
// methylene blue spectra of c04 (Raditya, 2026) as one series; where
// the N-demethylated dyes would absorb; the band maximum followed with
// its ±; then the figure with the structure. Numbers from
// lib/science.mjs.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { table, clean, createSeries, runSeriesPipeline, fix, shown } from '../lib/science.mjs';

const DIR = 'examples/uv-vis/public/mb_kinetics_one_file_per_time';
const RANGE = [550, 750];
// λmax of the N-demethylated products (water): azure B, azure A, thionine.
const PRODUCTS = [[648, T('azur B', 'azure B', 'azur B')], [633, T('azur A', 'azure A', 'azur A')], [600, T('tionina', 'thionine', 'tionina')]];
function T(es, en, pt) { return { es, en, pt }; }
const tile = (op) => `.sci-op[data-op="${op}"]`;
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };
const layer = '.annotation-layer';
const TOOLS = ['text', 'arrow', 'curve', 'line', 'brace', 'bracket', 'rect', 'ellipse', 'vline', 'hline', 'image', 'molecules'];
const tool = (name) => `.ann-tools .ann-tool:nth-child(${TOOLS.indexOf(name) + 1})`;

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(`.sci-stage[data-stage="${k}"]`); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}
const files = (root) => fs.readdirSync(path.join(root, DIR)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
/** Screen position of (x nm, y A), from the plot's tick labels. */
const px = (v, x, y) => v.evaluate(`(() => {
  const at = (s) => { const t = [...document.querySelectorAll('#spectrumSvg text')].find((e) => e.textContent.trim() === s);
    const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [x6] = at('600'), [x7] = at('700'), [, y0] = at('0.00'), [, y1] = at('1.00');
  return { x: x6 + (x7 - x6) * (${x} - 600) / 100, y: y0 + (y1 - y0) * ${y} };
})()`);
async function place(v, at) {
  await v.moveTo(at.x, at.y);
  await v.wait(200);
  await v.drag(layer, 0, 0, 120, at);
}

async function numbers(root) {
  const names = files(root);
  const times = names.map((n) => Number(n.match(/(\d+)min/)[1]));
  const sp = [];
  for (const n of names) { const r = await table(root, `${DIR}/${n}`); sp.push(clean(r.columns[0], r.columns[1])); }
  const s = createSeries({ x: sp[0].x, Y: sp.map((q) => q.y), rows: times.map((t) => ({ time: t })), xUnit: 'nm', yQuantity: 'absorbance', timeUnit: 'min' });
  const maxima = runSeriesPipeline(s, [{ type: 'series.track_maximum', range: RANGE }]).results[0].result.values.maxima;
  const top = Math.max(...sp[0].y);
  return { maxima, curves: sp.map((q) => Array.from(q.x, (x, j) => [x, q.y[j] / top])), t0: Array.from(sp[0].x, (x, j) => [x, sp[0].y[j]]) };
}

let N = null;

export default {
  tile: { sym: 'Ch', color: '#3FA796' },
  async setup(v) {
    N = await numbers(v.root);
    await v.open(`${DIR}/${files(v.root)[0]}`);
    await v.choose('#sciXUnit', 'nm');
    await v.choose('#sciYQuantity', 'absorbance');
    await v.wait(500);
    await add(v, 'series', 'series.track_maximum');
    await v.click('.inspector__tab[data-tab="step"]');
    await v.wait(400);
  },
  steps: [
    null,
    // 1 · The question.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve: N.curves[0], curves: N.curves.slice(1).reverse(), xticks: [400, 500, 600, 700, 800],
      });
    },
    // 2 · The series.
    async (v) => {
      await v.draw(null);
      await v.wait(300);
      await v.click('#btnBatch');
      await v.wait(500);
      await v.focus('#batchDialog');
      await v.setFile('#batchFiles', files(v.root).map((n) => `${DIR}/${n}`));
      await v.wait(500);
      await v.typeText('#batchPattern', '{sample}_{time:min}min', { cps: 26 });
      await v.wait(400);
      await v.click('#batchModeSeries');
      await v.wait(400);
      await v.click('#batchRun');
      for (let i = 0; i < 40; i++) {
        if (await v.evaluate(`(() => { const b = document.querySelectorAll('#batchDownloads button')[3]; if (b) b.dataset.vid = 'openSeries'; return !!b; })()`)) break;
        await v.wait(250);
      }
      await v.wait(500);
      await v.click('[data-vid="openSeries"]');
      await v.wait(900);
      await v.focus('#plotWrapper');
      await v.wait(1400);
    },
    // 3 · Drawn: where the demethylated dyes would absorb.
    async (v, s) => {
      const ys = N.t0.filter(([x]) => x >= 450 && x <= 800);
      const top = Math.max(...ys.map((p) => p[1]));
      await v.draw('plot', {
        kicker: v.L(T('La suposición', 'The assumption', 'A suposição')), title: v.L(s.text),
        xr: [450, 800], yr: [0, top * 1.25], xticks: [500, 600, 700, 800], yticks: [],
        xlabel: v.L(T('Longitud de onda (nm)', 'Wavelength (nm)', 'Comprimento de onda (nm)')), ylabel: v.L(T('Absorbancia, 0 min', 'Absorbance, 0 min', 'Absorbância, 0 min')),
        series: [{ pts: ys, kind: 'line', tone: 'chalk', width: 4, at: 0.4 }],
        marks: [
          { x: 664, label: v.L(T('azul de metileno, 664', 'methylene blue, 664', 'azul de metileno, 664')), tone: 'gold', h: 440, dx: 90, at: 1.6 },
          ...PRODUCTS.map(([x, name], k) => ({ x, label: `${v.L(name)}, ${x}`, tone: 'red', h: 360 - 90 * k, dx: -190, at: 3.0 + 0.6 * k })),
        ],
        foot: v.L(T('Cada metilo que pierde la molécula corre su banda hacia el azul. Si eso pasara, A a 664 nm bajaría aunque el colorante siguiera ahí, transformado.',
          'Every methyl the molecule loses shifts its band to the blue. If that happened, A at 664 nm would fall even with the dye still there, transformed.',
          'Cada metila que a molécula perde desloca sua banda para o azul. Se isso acontecesse, A a 664 nm cairia mesmo com o corante ainda lá, transformado.')),
        footAt: 5.6,
      });
    },
    // 4 · The maximum, followed.
    async (v) => {
      await v.draw(null);
      if (await v.evaluate(`document.querySelector('.sci-row[data-step="0"]')?.getAttribute('aria-pressed') !== 'true'`)) await v.click('.sci-row[data-step="0"]');
      await v.wait(700);
      await v.focus('#sciStepEditor');
      await v.type('#sciStepEditor [data-param="range"] input:first-of-type', RANGE[0]);
      await v.type('#sciStepEditor [data-param="range"] input:last-of-type', RANGE[1]);
      await v.wait(1000);
      await tab(v, 'results');
      await v.focus('#sciResults .sci-result table');
      await v.wait(700);
      const last = N.maxima.at(-1);
      await v.note({ sel: '#sciResults .sci-result table td', has: shown(last.x, last.x_se) }, T('120 min: el mismo máximo', '120 min: the same maximum', '120 min: o mesmo máximo'), { side: 'right' });
      await v.wait(3000);
      await v.note(null);
    },
    // 5 · Drawn: the maximum against time, and where the products would be.
    async (v, s) => {
      await v.draw('plot', {
        kicker: v.L(T('Posición del máximo contra el tiempo', 'Position of the maximum against time', 'Posição do máximo contra o tempo')), title: v.L(s.text),
        xr: [-8, 128], yr: [590, 675], xticks: [0, 30, 60, 90, 120], yticks: [600, 633, 648, 664],
        xlabel: v.L(T('Tiempo (min)', 'Time (min)', 'Tempo (min)')), ylabel: v.L(T('Máximo (nm)', 'Maximum (nm)', 'Máximo (nm)')),
        series: [
          ...PRODUCTS.map(([y, name], k) => ({ pts: [[-8, y], [128, y]], kind: 'line', tone: 'red', width: 2.5, dash: true, at: 2.4 + 0.4 * k, label: v.L(name), lx: 104, ly: y + 3 })),
          { pts: N.maxima.map((m) => [m.time, m.x]), kind: 'line', tone: 'gold', width: 4, at: 0.8 },
          { pts: N.maxima.map((m) => [m.time, m.x]), kind: 'dots', tone: 'gold', r: 12, at: 0.6 },
        ],
        foot: v.L(T('Dentro de lo que el UV-Vis ve, no hay corrimiento: la banda baja sin cambiar de lugar. Eso descarta intermedios coloreados acumulados, no productos incoloros.',
          'Within what UV-Vis sees, there is no shift: the band falls without moving. That rules out coloured intermediates building up, not colourless products.',
          'Dentro do que o UV-Vis vê, não há deslocamento: a banda cai sem mudar de lugar. Isso descarta intermediários coloridos acumulados, não produtos incolores.')),
        footAt: 4.6,
      });
    },
    // 6 · The figure: one column, the structure and the band.
    async (v) => {
      await v.draw(null);
      await v.click('[data-mode-tab="figure"]');
      await v.wait(800);
      await v.click('#framePanel input[value="single_column"]');
      await v.wait(900);
      await v.click('#figTabs [data-tab="legend"]');
      await v.wait(300);
      await v.evaluate(`(() => { const c = document.getElementById('ap-legend-show'); if (c && c.checked) c.click(); return 1; })()`);
      await v.click('#figTabs [data-tab="notes"]');
      await v.wait(600);
      await v.focusAll(['#annotationsPanel', '#plotWrapper']);
      await v.click('.ann-edit');
      await v.wait(300);
      await v.click(tool('vline'));
      await place(v, await px(v, 664, 0.9));
      await v.wait(900);
      await v.click(tool('text'));
      await place(v, await px(v, 410, 0.6));
      await v.wait(400);
      await v.typeText('#annotationsPanel textarea', v.L(T('664 nm, de 0 a 120 min', '664 nm, from 0 to 120 min', '664 nm, de 0 a 120 min')), { clear: true, cps: 24 });
      await v.wait(600);
      await v.click(tool('molecules'));
      await v.wait(800);
      await v.evaluate(`(() => { const d = document.querySelector('.mol-add'); if (d) d.open = true; return 1; })()`);
      await v.click('.mol-add input');
      await v.typeText('.mol-add input', v.L(T('metileno', 'methylene', 'metileno')), { cps: 12 });
      await v.wait(500);
      await v.click('.mol-catalog__item');
      await v.wait(1200);
      await v.focus('#plotWrapper');
      await v.wait(2600);
    },
    // 7 · Drawn: what to write.
    async (v, s) => {
      const a = N.maxima[0], b = N.maxima.at(-1), drop = 1 - b.height / a.height;
      await v.draw('report', {
        kicker: v.L(T('Decoloración, con sus límites', 'Decolorization, with its limits', 'Descoloração, com seus limites')), title: v.L(s.text),
        paras: [v.L(T(
          `La absorbancia del azul de metileno a su máximo cayó [[${fix(100 * drop, 0)} %]] en 120 min. El máximo permaneció en [[${shown(a.x, a.x_se)} → ${shown(b.x, b.x_se)} nm]], sin el corrimiento hipsocrómico de la N-desmetilación (azur B, ≈ 648 nm; tionina, ≈ 600 nm): no se acumulan intermedios coloreados. Esto mide [[decoloración]]; la mineralización requiere COT o CO₂.`,
          `The absorbance of methylene blue at its maximum fell [[${fix(100 * drop, 0)} %]] in 120 min. The maximum stayed at [[${shown(a.x, a.x_se)} → ${shown(b.x, b.x_se)} nm]], without the hypsochromic shift of N-demethylation (azure B, ≈ 648 nm; thionine, ≈ 600 nm): no coloured intermediates build up. This measures [[decolorization]]; mineralization requires TOC or CO₂.`,
          `A absorbância do azul de metileno no seu máximo caiu [[${fix(100 * drop, 0)} %]] em 120 min. O máximo permaneceu em [[${shown(a.x, a.x_se)} → ${shown(b.x, b.x_se)} nm]], sem o deslocamento hipsocrômico da N-desmetilação (azur B, ≈ 648 nm; tionina, ≈ 600 nm): não se acumulam intermediários coloridos. Isto mede [[descoloração]]; a mineralização requer COT ou CO₂.`))],
        note: v.L(T('COT: carbono orgánico total.', 'TOC: total organic carbon.', 'COT: carbono orgânico total.')),
      });
    },
    // 8 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
