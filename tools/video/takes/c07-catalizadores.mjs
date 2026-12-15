// ============================================================
// TAKE — c07-catalizadores: which catalyst degrades faster?
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c07-catalizadores). The
// simulated folder examples/batch/ (three TiO₂ × four techniques and a
// recipe) given whole to the app; then the P25 kinetics alone, fitted
// with and without the 30 min of darkness. Numbers from the app's own
// science module (lib/science.mjs).
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { spectrumOf, pipe, result, fix, shown } from '../lib/science.mjs';

const DIR = 'examples/batch';
const SAMPLES = [['N-TiO2', 'N-TiO₂'], ['P25', 'P25'], ['TiO2-SG', 'TiO₂ sol-gel']];
const T = (es, en, pt) => ({ es, en, pt });
const tile = (op) => `.sci-op[data-op="${op}"]`;
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };
const dd = (has) => ({ sel: '#sciResults dd', has });
const LIGHT = [0, 120], ALL = [-30, 120];

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(`.sci-stage[data-stage="${k}"]`); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}

async function numbers(root) {
  const out = {};
  for (const [id] of SAMPLES) {
    const s = await spectrumOf(root, `${DIR}/${id}_cinetica.csv`, 1, { xUnit: 'unknown', yQuantity: 'unknown' });
    const fit = (range) => {
      const r = result(pipe(s, [{ type: 'fit.trend', model: 'exponential', range }]), 'fit.trend');
      const p = Object.fromEntries(r.parameters.map((q) => [q.parameter, q]));
      return { a: p.a.value, k: -p.b.value, se: p.b.value_se, r2: r.r2 };
    };
    out[id] = { pts: Array.from(s.x, (x, i) => [x, s.y[i]]), light: fit(LIGHT), all: fit(ALL) };
  }
  return out;
}

let N = null;

export default {
  tile: { sym: 'Lt', color: '#9C7FD0' },
  async setup(v) {
    N = await numbers(v.root);
  },
  steps: [
    null,
    // 1 · The question, over the three decays.
    async (v, s) => {
      const c = SAMPLES.map(([id]) => N[id].pts);
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve: c[0], curves: c.slice(1), xticks: [-30, 0, 30, 60, 90, 120],
      });
    },
    // 2 · The folder: twelve files and a recipe; a sheet per sample.
    async (v) => {
      await v.draw(null);
      const files = fs.readdirSync(path.join(v.root, DIR)).filter((f) => !/^README/.test(f)).map((f) => path.join(DIR, f));
      await v.peek(`${DIR}/lote_TiO2.yaml`, { lines: [[19, 30]], tag: v.L(T('la receta', 'the recipe', 'a receita')), width: 900 });
      await v.wait(3000);
      await v.hidePeek();
      await v.open(files);
      for (let i = 0; i < 120; i++) {
        if (await v.evaluate(`document.querySelector('[data-mode-tab="infographic"]')?.getAttribute('aria-selected') === 'true' || document.body.dataset.mode === 'infographic'`)) break;
        await v.wait(500);
      }
      await v.wait(1500);
      await v.focus(null);
      await v.wait(3000);
    },
    // 3 · The P25 kinetics, fitted whole.
    async (v) => {
      await v.click('[data-mode-tab="analysis"]');
      await v.wait(700);
      await v.open(`${DIR}/P25_cinetica.csv`);
      await v.wait(900);
      await add(v, 'measure', 'fit.trend');
      await v.choose('#sciStepEditor [data-param="model"] select', 'exponential');
      await v.wait(1200);
      await tab(v, 'results');
      const w = N.P25.all;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(w.r2))], 24);
      await v.note(dd(shown(w.r2)), T('R² = 0.92', 'R² = 0.92', 'R² = 0,92'), { side: 'right' });
      await v.wait(2600);
      await v.note(null);
    },
    // 4 · Drawn: the dark zone and both fits.
    async (v, s) => {
      const P = N.P25, grid = Array.from({ length: 76 }, (_, i) => -30 + (150 * i) / 75);
      const all = grid.map((t) => [t, P.all.a * Math.exp(-P.all.k * t)]);
      const light = grid.filter((t) => t >= 0).map((t) => [t, P.light.a * Math.exp(-P.light.k * t)]);
      await v.draw('plot', {
        kicker: v.L(T('P25: C/C₀ contra el tiempo', 'P25: C/C₀ against time', 'P25: C/C₀ contra o tempo')), title: v.L(s.text),
        xr: [-35, 125], yr: [0, 1.15], xticks: [-30, 0, 30, 60, 90, 120], yticks: [0, 0.5, 1],
        xlabel: v.L(T('Tiempo (min)', 'Time (min)', 'Tempo (min)')), ylabel: 'C/C₀',
        spans: [{ a: -30, b: 0, tone: 'muted', at: 0.6, label: v.L(T('oscuridad', 'darkness', 'escuro')) }],
        series: [
          { pts: P.pts, kind: 'dots', tone: 'chalk', r: 11, at: 1.0 },
          { pts: all, kind: 'line', tone: 'red', width: 4, at: 2.4, label: v.L(T(`curva entera: k = ${fix(P.all.k, 4)}`, `whole curve: k = ${fix(P.all.k, 4)}`, `curva inteira: k = ${fix(P.all.k, 4)}`)), lx: 62, ly: 0.5 },
          { pts: light, kind: 'line', tone: 'gold', width: 4, at: 4.8, label: v.L(T(`desde la luz: k = ${fix(P.light.k, 4)}`, `from light-on: k = ${fix(P.light.k, 4)}`, `desde a luz: k = ${fix(P.light.k, 4)}`)), lx: 62, ly: 0.37 },
        ],
        foot: v.L(T('En la oscuridad el colorante se adsorbe y la curva se aplana; una sola exponencial no puede seguir las dos cosas.',
          'In the dark the dye adsorbs and the curve flattens; a single exponential cannot follow both.',
          'No escuro o corante se adsorve e a curva se achata; uma só exponencial não consegue seguir as duas coisas.')),
        footAt: 6.4,
      });
    },
    // 5 · From light-on.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await v.focus('#sciStepEditor');
      await v.type('#sciStepEditor [data-param="range"] input:first-of-type', LIGHT[0]);
      await v.type('#sciStepEditor [data-param="range"] input:last-of-type', LIGHT[1]);
      await v.wait(1100);
      await tab(v, 'results');
      const g = N.P25.light;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(g.r2))], 24);
      await v.note(dd(shown(g.r2)), T('R² = 0.99998', 'R² = 0.99998', 'R² = 0,99998'), { side: 'right' });
      await v.wait(3000);
      await v.note(null);
    },
    // 6 · Drawn: k of each sample, both ways.
    async (v, s) => {
      const bars = SAMPLES.flatMap(([id, name]) => [
        { label: name, tag: v.L(T('desde la luz', 'from light-on', 'desde a luz')), value: N[id].light.k, err: N[id].light.se, errDigits: 4, tone: 'good' },
        { label: name, tag: v.L(T('con la oscuridad', 'with the darkness', 'com o escuro')), value: N[id].all.k, err: N[id].all.se, errDigits: 4, tone: 'bad' },
      ]);
      const drop = SAMPLES.map(([id]) => 1 - N[id].all.k / N[id].light.k);
      await v.draw('bars', {
        kicker: v.L(T('k de cada muestra (min⁻¹)', 'k of each sample (min⁻¹)', 'k de cada amostra (min⁻¹)')), title: v.L(s.text),
        sub: v.L(T('El mismo ajuste exponencial, dos rangos', 'The same exponential fit, two ranges', 'O mesmo ajuste exponencial, duas faixas')),
        range: [0, 0.04], ticks: [0, 0.01, 0.02, 0.03, 0.04], digits: 4, tickDigits: 2, bars,
        foot: v.L(T(`Con la oscuridad dentro, k baja entre ${Math.round(100 * Math.min(...drop))} y ${Math.round(100 * Math.max(...drop))} %: N-TiO₂ sigue primero, pero ningún valor se puede comparar con otro trabajo.`,
          `With the darkness inside, k drops by ${Math.round(100 * Math.min(...drop))} to ${Math.round(100 * Math.max(...drop))} %: N-TiO₂ stays first, but no value can be compared with other work.`,
          `Com o escuro dentro, k cai entre ${Math.round(100 * Math.min(...drop))} e ${Math.round(100 * Math.max(...drop))} %: N-TiO₂ segue primeiro, mas nenhum valor pode ser comparado com outro trabalho.`)),
      });
    },
    // 7 · Drawn: what to write.
    async (v, s) => {
      const k = (id) => `${fix(N[id].light.k, 4)} ± ${fix(N[id].light.se, 4)}`;
      await v.draw('report', {
        kicker: v.L(T('El método, con la oscuridad aparte', 'The method, with the darkness apart', 'O método, com o escuro à parte')), title: v.L(s.text),
        paras: [v.L(T(
          `Cada suspensión se agitó 30 min en oscuridad hasta el equilibrio de adsorción; el tiempo cero es el encendido de la luz. k se obtuvo ajustando C/C₀ = a·e^(−kt) entre 0 y 120 min, con la misma receta para las tres muestras: N-TiO₂ [[${k('N-TiO2')}]], P25 [[${k('P25')}]] y TiO₂ sol-gel [[${k('TiO2-SG')} min⁻¹]].`,
          `Each suspension was stirred for 30 min in the dark to reach adsorption equilibrium; time zero is light-on. k was obtained by fitting C/C₀ = a·e^(−kt) between 0 and 120 min, with the same recipe for all three samples: N-TiO₂ [[${k('N-TiO2')}]], P25 [[${k('P25')}]] and sol-gel TiO₂ [[${k('TiO2-SG')} min⁻¹]].`,
          `Cada suspensão foi agitada 30 min no escuro até o equilíbrio de adsorção; o tempo zero é o acendimento da luz. k foi obtida ajustando C/C₀ = a·e^(−kt) entre 0 e 120 min, com a mesma receita para as três amostras: N-TiO₂ [[${k('N-TiO2')}]], P25 [[${k('P25')}]] e TiO₂ sol-gel [[${k('TiO2-SG')} min⁻¹]].`))],
        note: v.L(T('Datos simulados (examples/tools/generate_batch.mjs): los números ilustran el método.', 'Simulated data (examples/tools/generate_batch.mjs): the numbers illustrate the method.', 'Dados simulados (examples/tools/generate_batch.mjs): os números ilustram o método.')),
      });
    },
    // 8 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
