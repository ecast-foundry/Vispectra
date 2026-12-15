// ============================================================
// TAKE — c06-temperatura: a band from 4 to 300 K
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c06-temperatura). Thirteen
// real PL spectra of Cs₂NaCrF₆ (Tzanetopoulos & Gamelin, 2020), one
// file per temperature, joined by Batch… with {temp:K}. The maximum
// taken as is jumps to the detector edge and onto a cosmic ray; with a
// median and a range it follows the band. Every number from the app's
// own science module (lib/science.mjs).
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { table, clean, createSeries, runSeriesPipeline, fix, shown } from '../lib/science.mjs';

const DIR = 'examples/fluorescence/public/pl_vs_temperature_Cs2NaCrF6';
const RANGE = [700, 950];
const T = (es, en, pt) => ({ es, en, pt });
const tile = (op) => `.sci-op[data-op="${op}"]`;
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };
const td = (has) => ({ sel: '#sciResults .sci-result table td', has });

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(`.sci-stage[data-stage="${k}"]`); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}
const files = (root) => fs.readdirSync(path.join(root, DIR)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

async function numbers(root) {
  const names = files(root);
  const temps = names.map((n) => Number(n.match(/_(\d+)K/)[1]));
  const sp = [];
  for (const n of names) { const r = await table(root, `${DIR}/${n}`); sp.push(clean(r.columns[0], r.columns[1])); }
  const s = createSeries({ x: sp[0].x, Y: sp.map((q) => q.y), rows: temps.map((t, i) => ({ temp: t, label: names[i] })), xUnit: 'nm', yQuantity: 'intensity', tempUnit: 'K' });
  const raw = runSeriesPipeline(s, [{ type: 'series.track_maximum' }]).results[0].result.values.maxima;
  // The app runs the median on each spectrum, then follows the band in the range.
  const med = createSeries({ ...s, x: Array.from(s.x), Y: s.Y.map((y) => Array.from(y)), rows: s.rows });
  const { runPipeline, createSpectrum } = await import('../../../src/science/index.js');
  const smooth = med.Y.map((y) => runPipeline(createSpectrum({ x: med.x, y, xUnit: 'nm', yQuantity: 'intensity' }), [{ type: 'smooth.median' }]).spectrum.y);
  const s2 = createSeries({ x: Array.from(s.x), Y: smooth.map((y) => Array.from(y)), rows: s.rows, xUnit: 'nm', yQuantity: 'intensity', tempUnit: 'K' });
  const good = runSeriesPipeline(s2, [{ type: 'series.track_maximum', range: RANGE }]).results[0].result.values.maxima;
  const top = Math.max(...sp[0].y);
  const i250 = temps.indexOf(250);
  return {
    temps, raw, good,
    curves: sp.map((q) => Array.from(q.x, (x, j) => [x, q.y[j] / top])),
    t250: Array.from(sp[i250].x, (x, j) => [x, sp[i250].y[j]]),
  };
}

let N = null;

export default {
  tile: { sym: 'PL', color: '#5B9BD5' },
  async setup(v) {
    N = await numbers(v.root);
    await v.open(`${DIR}/${files(v.root)[0]}`);
    await v.choose('#sciXUnit', 'nm');
    await v.choose('#sciYQuantity', 'intensity');
    await v.wait(500);
    await add(v, 'series', 'series.track_maximum');
    await v.click('.inspector__tab[data-tab="step"]');
    await v.wait(500);
  },
  steps: [
    null,
    // 1 · The question, over the thirteen spectra.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve: N.curves[0].map(([x, y]) => [x, Math.max(0, y)]), curves: N.curves.slice(1).reverse().map((c) => c.map(([x, y]) => [x, Math.min(1, Math.max(0, y))])),
        xticks: [700, 800, 900, 1000, 1100],
      });
    },
    // 2 · Batch…: the temperature from each name; one series.
    async (v) => {
      await v.draw(null);
      await v.wait(400);
      await v.click('#btnBatch');
      await v.wait(600);
      await v.focus('#batchDialog');
      await v.point('#batchFiles');
      await v.setFile('#batchFiles', files(v.root).map((n) => `${DIR}/${n}`));
      await v.wait(700);
      await v.typeText('#batchPattern', 'Cs2NaCrF6_VTPL_{temp:K}K', { cps: 20 });
      await v.wait(500);
      await v.focus('#batchPreview');
      await v.note('#batchPreview', T('La temperatura de cada archivo', 'The temperature of each file', 'A temperatura de cada arquivo'), { side: 'below' });
      await v.wait(2400);
      await v.note(null);
      await v.click('#batchModeSeries');
      await v.wait(500);
      await v.click('#batchRun');
      for (let i = 0; i < 60; i++) {
        if (await v.evaluate(`(() => { const b = document.querySelectorAll('#batchDownloads button')[3]; if (b) b.dataset.vid = 'openSeries'; return !!b; })()`)) break;
        await v.wait(250);
      }
      await v.focus('#batchDialog');
      await v.wait(700);
      await v.click('[data-vid="openSeries"]');
      await v.wait(900);
      await v.focus('#plotWrapper');
      await v.wait(1500);
    },
    // 3 · The maximum as is: the detector edge, a cosmic ray.
    async (v) => {
      await tab(v, 'results');
      await v.focus('#sciResults .sci-result table');
      await v.wait(900);
      const edge = N.raw.find((r) => r.temp === 125), ray = N.raw.find((r) => r.temp === 250);
      await v.note(td(shown(edge.x)), T('125 K: el borde del detector', '125 K: the detector edge', '125 K: a borda do detector'), { side: 'right' });
      await v.wait(2000);
      await v.note(td(shown(ray.x)), T('250 K: un rayo cósmico', '250 K: a cosmic ray', '250 K: um raio cósmico'), { side: 'right' });
      await v.wait(2600);
      await v.note(null);
    },
    // 4 · Drawn: the 250 K spectrum, and what its maximum was.
    async (v, s) => {
      const ray = N.raw.find((r) => r.temp === 250), band = N.good.find((r) => r.temp === 250);
      const ys = N.t250.map((p) => p[1]);
      const hi = Math.max(...ys), lo = Math.min(...ys);
      await v.draw('plot', {
        kicker: v.L(T('El espectro a 250 K, tal como se midió', 'The 250 K spectrum, as measured', 'O espectro a 250 K, como foi medido')), title: v.L(s.text),
        xr: [660, 1110], yr: [lo - 0.05 * (hi - lo), hi * 1.1], xticks: [700, 800, 900, 1000, 1100], yticks: [],
        xlabel: v.L(T('Longitud de onda (nm)', 'Wavelength (nm)', 'Comprimento de onda (nm)')), ylabel: v.L(T('Intensidad', 'Intensity', 'Intensidade')),
        spans: [{ a: RANGE[0], b: RANGE[1], tone: 'gold', at: 5.6, label: v.L(T('el rango', 'the range', 'a faixa')) }],
        series: [{ pts: N.t250, kind: 'line', tone: 'chalk', width: 3, at: 0.4 }],
        marks: [
          { x: band.x, label: v.L(T(`la banda, ${fix(band.x, 0)} nm`, `the band, ${fix(band.x, 0)} nm`, `a banda, ${fix(band.x, 0)} nm`)), tone: 'gold', h: 330, at: 2.4 },
          { x: ray.x, label: v.L(T('rayo cósmico', 'cosmic ray', 'raio cósmico')), tone: 'red', h: 400, dx: -120, at: 3.4 },
          { x: 1099, label: v.L(T('borde', 'edge', 'borda')), tone: 'red', h: 150, dx: -20, at: 4.3 },
        ],
        foot: v.L(T('El pico de 1082 nm tiene un solo punto de ancho: no es luz de la muestra. Y el detector sube al final del rango. Ninguno es la banda.',
          'The 1082 nm peak is a single point wide: it is not light from the sample. And the detector rises at the end of its range. Neither is the band.',
          'O pico de 1082 nm tem um só ponto de largura: não é luz da amostra. E o detector sobe no fim da faixa. Nenhum é a banda.')),
        footAt: 6.4,
      });
    },
    // 5 · Median and a range.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await add(v, 'clean', 'smooth.median');
      await v.click('.sci-row[data-step="1"]');
      await v.wait(800);
      await v.focus('#sciStepEditor');
      await v.type('#sciStepEditor [data-param="range"] input:first-of-type', RANGE[0]);
      await v.type('#sciStepEditor [data-param="range"] input:last-of-type', RANGE[1]);
      await v.wait(1000);
      await tab(v, 'results');
      await v.focus('#sciResults .sci-result table');
      await v.wait(700);
      await v.wait(1200);
      const last = N.good.at(-1);
      await v.note(td(shown(last.x, last.x_se)), T('300 K: la banda, no el borde', '300 K: the band, not the edge', '300 K: a banda, não a borda'), { side: 'right' });
      await v.wait(2600);
      await v.note(null);
    },
    // 6 · Drawn: position and area against temperature.
    async (v, s) => {
      const a0 = N.good[0].area;
      await v.draw('trend', {
        kicker: v.L(T('La banda, seguida bien', 'The band, followed properly', 'A banda, seguida direito')), title: v.L(s.text),
        panels: [
          { xlabel: v.L(T('Temperatura (K)', 'Temperature (K)', 'Temperatura (K)')), ylabel: v.L(T('Máximo (nm)', 'Maximum (nm)', 'Máximo (nm)')), tone: 'gold',
            points: N.good.map((r) => [r.temp, r.x, r.x_se]), xr: [0, 310], yr: [786, 811], xticks: [0, 100, 200, 300], yticks: [790, 800, 810] },
          { xlabel: v.L(T('Temperatura (K)', 'Temperature (K)', 'Temperatura (K)')), ylabel: v.L(T('Área relativa a 4 K', 'Area relative to 4 K', 'Área relativa a 4 K')), tone: 'chalk',
            points: N.good.map((r) => [r.temp, r.area / a0]), xr: [0, 310], yr: [0, 1.05], xticks: [0, 100, 200, 300], yticks: [0, 0.5, 1] },
        ],
        foot: v.L(T(`De 4 a 300 K el máximo se corre ${fix(N.good.at(-1).x - N.good[0].x, 1)} nm al rojo y el área cae a ${fix((100 * N.good.at(-1).area) / a0, 0)} %: apagamiento térmico.`,
          `From 4 to 300 K the maximum shifts ${fix(N.good.at(-1).x - N.good[0].x, 1)} nm to the red and the area falls to ${fix((100 * N.good.at(-1).area) / a0, 0)} %: thermal quenching.`,
          `De 4 a 300 K o máximo se desloca ${fix(N.good.at(-1).x - N.good[0].x, 1)} nm para o vermelho e a área cai a ${fix((100 * N.good.at(-1).area) / a0, 0)} %: extinção térmica.`)),
      });
    },
    // 7 · Drawn: what to write.
    async (v, s) => {
      const f = N.good[0], l = N.good.at(-1), ratio = f.area / l.area;
      await v.draw('report', {
        kicker: v.L(T('La serie, con su método', 'The series, with its method', 'A série, com seu método')), title: v.L(s.text),
        paras: [v.L(T(
          `Los espectros de fotoluminiscencia (4–300 K) se filtraron con una mediana para quitar picos de un punto (rayos cósmicos) y la banda se siguió entre ${RANGE[0]} y ${RANGE[1]} nm, fuera del borde del detector. Al calentar de 4 a 300 K, el máximo se desplaza de [[${shown(f.x, f.x_se)}]] a [[${shown(l.x, l.x_se)} nm]] y el área integrada disminuye [[${fix(ratio, 0)} veces]].`,
          `Photoluminescence spectra (4–300 K) were median-filtered to remove one-point spikes (cosmic rays), and the band was followed between ${RANGE[0]} and ${RANGE[1]} nm, away from the detector edge. On warming from 4 to 300 K the maximum shifts from [[${shown(f.x, f.x_se)}]] to [[${shown(l.x, l.x_se)} nm]] and the integrated area decreases [[${fix(ratio, 0)}-fold]].`,
          `Os espectros de fotoluminescência (4–300 K) foram filtrados com uma mediana para tirar picos de um ponto (raios cósmicos) e a banda foi seguida entre ${RANGE[0]} e ${RANGE[1]} nm, longe da borda do detector. Ao aquecer de 4 a 300 K, o máximo se desloca de [[${shown(f.x, f.x_se)}]] a [[${shown(l.x, l.x_se)} nm]] e a área integrada diminui [[${fix(ratio, 0)} vezes]].`))],
        note: v.L(T('Cada máximo, con el ± del vértice de una parábola sobre su cima.', 'Each maximum with the ± of a parabola vertex over its top.', 'Cada máximo, com o ± do vértice de uma parábola sobre o topo.')),
      });
    },
    // 8 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
