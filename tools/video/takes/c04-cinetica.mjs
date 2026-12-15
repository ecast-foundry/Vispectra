// ============================================================
// TAKE — c04-cinetica: is it really first order?
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c04-cinetica). Five real
// spectra of methylene blue (Raditya, 2026), one file per time, joined
// by Batch… into a series. Pseudo-first order: R² 0.98; AIC weight
// 0.003 against 0.997 for second order. The drawn scenes' numbers come
// from the app's own science module (lib/science.mjs).
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { table, clean, createSeries, runSeriesPipeline, fix } from '../lib/science.mjs';

const DIR = 'examples/uv-vis/public/mb_kinetics_one_file_per_time';
const T = (es, en, pt) => ({ es, en, pt });
const tile = (op) => `.sci-op[data-op="${op}"]`;
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };
const dd = (has) => ({ sel: '#sciResults dd', has });
const MODEL = { zero_order: T('Orden cero', 'Zero order', 'Ordem zero'), first_order: T('Primer orden', 'First order', 'Primeira ordem'), second_order: T('Segundo orden', 'Second order', 'Segunda ordem') };

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(`.sci-stage[data-stage="${k}"]`); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}

const files = (root) => fs.readdirSync(path.join(root, DIR)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

async function numbers(root) {
  const names = files(root);
  const times = names.map((n) => Number(n.match(/(\d+)min/)[1]));
  const spectra = [];
  for (const n of names) { const r = await table(root, `${DIR}/${n}`); spectra.push(clean(r.columns[0], r.columns[1])); }
  const x = spectra[0].x;
  const s = createSeries({ x, Y: spectra.map((q) => q.y), rows: times.map((t) => ({ time: t, label: `${t} min` })), xUnit: 'nm', yQuantity: 'absorbance', timeUnit: 'min' });
  const fit = (op) => runSeriesPipeline(s, [{ type: op }]).results[0].result;
  const first = fit('kinetics.pseudo_first_order'), second = fit('kinetics.pseudo_second_order');
  // The signal of each spectrum (its maximum), as the fit read it.
  const pts = times.map((t, i) => [t, Math.max(...spectra[i].y.filter((_, j) => x[j] >= 550))]).sort((a, b) => a[0] - b[0]);
  const top = Math.max(...spectra[0].y);
  const res = (r) => r.residuals.x.map((t, i) => [t, r.residuals.y[i]]);
  return {
    spectra: spectra.map((q) => Array.from(q.x, (xx, j) => [xx, q.y[j] / top])), times, pts, res1: res(first), res2: res(second),
    first: first.values, second: second.values, models: first.values.models,
  };
}

let N = null;

export default {
  tile: { sym: 'k', color: '#9C7FD0' },
  async setup(v) {
    N = await numbers(v.root);
    // The treatment the batch will repeat: the first spectrum, its units, pseudo-first order.
    await v.open(`${DIR}/${files(v.root)[0]}`);
    await v.choose('#sciXUnit', 'nm');
    await v.choose('#sciYQuantity', 'absorbance');
    await v.wait(500);
    await add(v, 'series', 'kinetics.pseudo_first_order');
    await tab(v, 'step');
  },
  steps: [
    null,
    // 1 · The question, over the five spectra.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve: N.spectra[0], curves: N.spectra.slice(1).reverse(), xticks: [400, 500, 600, 700, 800],
      });
    },
    // 2 · Batch…: five files, the time from each name, one series.
    async (v) => {
      await v.draw(null);
      await v.wait(400);
      await v.click('#btnBatch');
      await v.wait(600);
      await v.focus('#batchDialog');
      await v.point('#batchFiles');
      await v.setFile('#batchFiles', files(v.root).map((n) => `${DIR}/${n}`));
      await v.wait(700);
      await v.typeText('#batchPattern', '{sample}_{time:min}min', { cps: 18 });
      await v.wait(500);
      await v.focus('#batchPreview');
      await v.note('#batchPreview', T('El tiempo, leído de cada nombre', 'The time, read from each name', 'O tempo, lido de cada nome'), { side: 'below' });
      await v.wait(2400);
      await v.note(null);
      await v.click('#batchModeSeries');
      await v.wait(500);
      await v.click('#batchRun');
      for (let i = 0; i < 40; i++) {
        if (await v.evaluate(`(() => { const b = document.querySelectorAll('#batchDownloads button')[3]; if (b) b.dataset.vid = 'openSeries'; return !!b; })()`)) break;
        await v.wait(250);
      }
      await v.focus('#batchDialog');
      await v.wait(800);
      await v.click('[data-vid="openSeries"]');
      await v.wait(900);
      await v.focus('#plotWrapper');
      await v.wait(1200);
    },
    // 3 · Pseudo-first order: what almost anyone would report.
    async (v) => {
      await tab(v, 'results');
      await v.focusAll(['#sciResults .sci-result__head', dd(fix(N.first.r2, 5))], 24);
      await v.wait(600);
      await v.note(dd('0.00570'), T('k con su error', 'k with its error', 'k com seu erro'), { side: 'right' });
      await v.wait(900);
      await v.note(dd(fix(N.first.r2, 5)), T('R² = 0.98: «suficiente»', 'R² = 0.98: "good enough"', 'R² = 0,98: "suficiente"'), { side: 'right' });
      await v.wait(2800);
    },
    // 4 · The check: three orders by AIC; the linear form bends.
    async (v) => {
      await v.focus('#sciResults .sci-result table');
      await v.wait(700);
      const w = N.models.find((m) => m.model === 'second_order').weight;
      await v.note({ sel: '#sciResults .sci-result table tr', has: v.L(MODEL.second_order) }, T(`Peso de Akaike ${fix(w, 3)}`, `Akaike weight ${fix(w, 3)}`, `Peso de Akaike ${fix(w, 3)}`), { side: 'left' });
      await v.wait(2600);
      await v.note(null);
      await v.evaluate(`document.querySelector('#sciResults .sci-result .sci-mini').scrollIntoView({ block: 'start' }), 1`);
      await v.focus('#sciResults .sci-result .sci-mini');
      await v.wait(700);
      await v.note('#sciResults .sci-result .sci-mini', T('Los puntos se curvan: no es una recta', 'The points bend: not a straight line', 'Os pontos se curvam: não é uma reta'), { side: 'right' });
      await v.wait(3400);
    },
    // 5 · Drawn: the residuals of both models.
    async (v, s) => {
      const r1 = N.res1, r2 = N.res2;
      const big = Math.max(...r1.map((p) => Math.abs(p[1]))), small = Math.max(...r2.map((p) => Math.abs(p[1])));
      await v.draw('plot', {
        kicker: v.L(T('Lo que cada modelo no explica', 'What each model leaves unexplained', 'O que cada modelo não explica')), title: v.L(s.text),
        xr: [-5, 130], yr: [-0.045, 0.045], xticks: [0, 30, 60, 90, 120], yticks: [-0.04, -0.02, 0, 0.02, 0.04],
        xlabel: v.L(T('Tiempo (min)', 'Time (min)', 'Tempo (min)')), ylabel: v.L(T('Residuo (absorbancia)', 'Residual (absorbance)', 'Resíduo (absorbância)')),
        series: [
          { pts: [[-5, 0], [130, 0]], kind: 'line', tone: 'muted', width: 3, dash: true, at: 0.6 },
          { pts: r1, kind: 'line', tone: 'red', width: 4, at: 1.6, label: v.L(T('primer orden', 'first order', 'primeira ordem')), lx: 60, ly: r1[2][1] + 0.004 },
          { pts: r1, kind: 'dots', tone: 'red', r: 12, at: 1.4 },
          { pts: r2, kind: 'line', tone: 'gold', width: 4, at: 4.2, label: v.L(T('segundo orden', 'second order', 'segunda ordem')), lx: 104, ly: r2[3][1] - 0.019 },
          { pts: r2, kind: 'dots', tone: 'gold', r: 12, at: 4.0 },
        ],
        foot: v.L(T(`Los residuos del primer orden dibujan un arco ${Math.round(big / small)} veces más alto: el modelo no sigue la forma de los datos. El segundo también se curva un poco: con cinco puntos, hay que medir más.`,
          `First-order residuals trace an arch ${Math.round(big / small)} times taller: the model does not follow the shape of the data. Second order bends a little too: with five points, measure more.`,
          `Os resíduos da primeira ordem desenham um arco ${Math.round(big / small)} vezes mais alto: o modelo não segue a forma dos dados. A segunda também se curva um pouco: com cinco pontos, é preciso medir mais.`)),
        footAt: 6.2,
      });
    },
    // 6 · Drawn: R² against Akaike weight.
    async (v, s) => {
      const order = ['zero_order', 'first_order', 'second_order'];
      await v.draw('bars', {
        kicker: v.L(T('Los tres órdenes, los mismos cinco puntos', 'The three orders, the same five points', 'As três ordens, os mesmos cinco pontos')),
        title: v.L(s.text), sub: v.L(T('Peso de Akaike: la probabilidad de que cada modelo sea el mejor de los tres', 'Akaike weight: the probability that each model is the best of the three', 'Peso de Akaike: a probabilidade de cada modelo ser o melhor dos três')),
        range: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], digits: 3, tickDigits: 2,
        bars: order.map((m) => { const q = N.models.find((x) => x.model === m); return { label: v.L(MODEL[m]), tag: `R² = ${fix(q.r2, 3)}`, value: q.weight, tone: m === 'second_order' ? 'good' : m === 'first_order' ? 'bad' : 'plain' }; }),
        foot: v.L(T('R² 0.982 contra 0.998 parece un empate. El AIC pesa el tamaño de los residuos y da 99.7 % contra 0.3 %.',
          'R² 0.982 against 0.998 looks like a tie. AIC weighs the size of the residuals and gives 99.7 % against 0.3 %.',
          'R² 0,982 contra 0,998 parece um empate. O AIC pesa o tamanho dos resíduos e dá 99,7 % contra 0,3 %.')),
      });
    },
    // 7 · The right model, with its units.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await add(v, 'series', 'kinetics.pseudo_second_order');
      await v.wait(800);
      await tab(v, 'results');
      await v.focusAll(['#sciResults .sci-result__head', dd(fix(N.second.r2, 5))], 24);
      await v.wait(600);
      await v.note(dd('0.00660'), T('Por absorbancia y por minuto', 'Per absorbance and per minute', 'Por absorbância e por minuto'), { side: 'right' });
      await v.wait(3600);
    },
    // 8 · Drawn: what to write.
    async (v, s) => {
      const w = N.models.find((m) => m.model === 'second_order').weight, d1 = N.models.find((m) => m.model === 'first_order').delta_aic;
      const k = N.second.k_app;
      const kTxt = `${fix(k.value, 4)} ± ${fix(k.stderr, 4)} A⁻¹·min⁻¹`;
      await v.draw('report', {
        kicker: v.L(T('El modelo, elegido y justificado', 'The model, chosen and justified', 'O modelo, escolhido e justificado')), title: v.L(s.text),
        paras: [v.L(T(
          `La degradación de azul de metileno se siguió por el máximo de absorbancia (≈ 664 nm) a 0, 30, 60, 90 y 120 min. Los modelos de orden cero, pseudo-primer y pseudo-segundo orden se ajustaron por mínimos cuadrados no lineales y se compararon por AIC: el de segundo orden fue el preferido (peso de Akaike [[${fix(w, 3)}]]; ΔAIC = [[${fix(d1, 1)}]] frente al de primer orden), con k = [[${kTxt}]]. Con cinco tiempos, el orden aparente debe confirmarse con un muestreo más denso.`,
          `The degradation of methylene blue was followed by the absorbance maximum (≈ 664 nm) at 0, 30, 60, 90 and 120 min. Zero-order, pseudo-first-order and pseudo-second-order models were fitted by nonlinear least squares and compared by AIC: second order was preferred (Akaike weight [[${fix(w, 3)}]]; ΔAIC = [[${fix(d1, 1)}]] against first order), with k = [[${kTxt}]]. With five times, the apparent order should be confirmed by denser sampling.`,
          `A degradação do azul de metileno foi acompanhada pelo máximo de absorbância (≈ 664 nm) a 0, 30, 60, 90 e 120 min. Os modelos de ordem zero, pseudo-primeira e pseudo-segunda ordem foram ajustados por mínimos quadrados não lineares e comparados por AIC: o de segunda ordem foi o preferido (peso de Akaike [[${fix(w, 3)}]]; ΔAIC = [[${fix(d1, 1)}]] frente ao de primeira ordem), com k = [[${kTxt}]]. Com cinco tempos, a ordem aparente deve ser confirmada com uma amostragem mais densa.`))],
        note: v.L(T('Burnham y Anderson, Model Selection and Multimodel Inference (2002): los pesos de Akaike.', 'Burnham and Anderson, Model Selection and Multimodel Inference (2002): Akaike weights.', 'Burnham e Anderson, Model Selection and Multimodel Inference (2002): os pesos de Akaike.')),
      });
    },
    // 9 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
