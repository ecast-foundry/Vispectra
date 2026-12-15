// ============================================================
// TAKE — c05-calibracion: does the line go through zero?
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c05-calibracion). Simulated
// methylene blue standards (0.25–5 mg/L, Beer–Lambert with a small
// blank) and two samples (1.5 and 3.6 mg/L). Forced through the origin
// against a free intercept; every number from the app's own science
// module (lib/science.mjs), written as the results panel writes it.
// ============================================================
import { table, createSeries, runSeriesPipeline, fix, shown } from '../lib/science.mjs';

const CAL = 'examples/uv-vis/synthetic/uvvis_calibration_MB_standards.csv';
const CONC = [0.25, 0.5, 1, 2, 3, 4, 5];
const TRUE = { sample_A: 1.5, sample_B: 3.6 };
const T = (es, en, pt) => ({ es, en, pt });
const tile = (op) => `.sci-op[data-op="${op}"]`;
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };
const dd = (has) => ({ sel: '#sciResults dd', has });
const ORIGIN = '#sciStepEditor [data-param="through_origin"] input';

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(`.sci-stage[data-stage="${k}"]`); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}

async function numbers(root) {
  const r = await table(root, CAL);
  const names = ['std_0.25', 'std_0.5', 'std_1', 'std_2', 'std_3', 'std_4', 'std_5', 'sample_A', 'sample_B'];
  const s = createSeries({
    x: Array.from(r.columns[0]), Y: names.map((_, i) => Array.from(r.columns[i + 1])),
    rows: names.map((n, i) => ({ label: n, ...(i < CONC.length ? { conc: CONC[i] } : {}) })),
    xUnit: 'nm', yQuantity: 'absorbance', concUnit: 'mg/L',
  });
  const run = (through) => {
    const out = runSeriesPipeline(s, ['calibration.linear', 'calibration.figures_of_merit', 'calibration.inverse'].map((type) => ({ type, through_origin: through })));
    const [line, fom, inv] = out.results.map((q) => q.result.values);
    const b = line.intercept?.value ?? 0, m = line.slope.value;
    return { line, fom, inv, back: line.standards.map((q) => [q.c, 100 * ((q.signal - b) / m / q.c - 1)]) };
  };
  const top = Math.max(...r.columns[7]);
  return {
    forced: run(true), free: run(false),
    curves: names.map((_, i) => Array.from(r.columns[0], (x, j) => [x, r.columns[i + 1][j] / top])),
  };
}

let N = null;

export default {
  tile: { sym: 'Cl', color: '#9C7FD0' },
  async setup(v) {
    N = await numbers(v.root);
    await v.open(CAL);
    await v.choose('#sciXUnit', 'nm');
    await v.choose('#sciYQuantity', 'absorbance');
    await v.wait(300);
    await v.click('#btnSelectAll');
    await v.wait(600);
  },
  steps: [
    null,
    // 1 · The question, over the standards.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve: N.curves[6], curves: N.curves.slice(0, 6).reverse(), xticks: [400, 500, 600, 700, 800],
      });
    },
    // 2 · The concentrations, typed next to each standard.
    async (v) => {
      await v.draw(null);
      await v.focus('#plotWrapper');
      await v.wait(900);
      await add(v, 'series', 'calibration.linear');
      await v.focus('#seriesTimesPanel');
      const tag = () => v.evaluate(`(() => { document.querySelectorAll('#seriesTimesList input').forEach((i, n) => { i.dataset.vid = 'c' + n; }); return 1; })()`);
      for (const [k, c] of CONC.entries()) {
        await tag();
        await v.click(`#seriesTimesList [data-vid="c${k}"]`);
        await v.typeText(`#seriesTimesList [data-vid="c${k}"]`, String(c), { cps: 16 });
        await v.evaluate(`(() => { const i = document.querySelector('#seriesTimesList [data-vid="c${k}"]'); i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
      }
      await tag();
      await v.note('#seriesTimesList [data-vid="c7"]', T('Las muestras, en blanco', 'The samples, left blank', 'As amostras, em branco'), { side: 'right' });
      await v.wait(2200);
      await v.note(null);
    },
    // 3 · Forced through the origin: R² 0.9996, and a warning.
    async (v) => {
      await v.focus('#sciStepEditor');
      await v.click(ORIGIN);
      await v.wait(1200);
      await v.evaluate(`document.querySelector('#sciStepEditor .sci-diag').scrollIntoView({ block: 'center' }), 1`);
      await v.wait(300);
      await v.focusAll(['#sciStepEditor [data-param="through_origin"]', '#sciStepEditor .sci-diag'], 20);
      await v.note('#sciStepEditor .sci-diag', T('La app avisa: la ordenada es significativa', 'The app warns: the intercept is significant', 'O app avisa: o intercepto é significativo'), { side: 'below' });
      await v.wait(2400);
      await v.note(null);
      await tab(v, 'results');
      const r2 = shown(N.forced.line.r2);
      await v.focusAll(['#sciResults .sci-result__head', dd(r2)], 24);
      await v.note(dd(r2), T('R² = 0.9996: «perfecto»', 'R² = 0.9996: "perfect"', 'R² = 0,9996: "perfeito"'), { side: 'right' });
      await v.wait(3000);
      await v.note(null);
    },
    // 4 · Drawn: each standard read back through its line.
    async (v, s) => {
      const f = N.forced.back, g = N.free.back;
      await v.draw('plot', {
        kicker: v.L(T('Error de cada estándar al leerlo con la recta', 'Error of each standard read back through the line', 'Erro de cada padrão lido com a reta')), title: v.L(s.text),
        xr: [0, 5.3], yr: [-4, 24], xticks: [0, 1, 2, 3, 4, 5], yticks: [0, 5, 10, 15, 20],
        xlabel: v.L(T('Concentración (mg/L)', 'Concentration (mg/L)', 'Concentração (mg/L)')), ylabel: v.L(T('Error (%)', 'Error (%)', 'Erro (%)')),
        series: [
          { pts: [[0, 0], [5.3, 0]], kind: 'line', tone: 'muted', width: 3, dash: true, at: 0.5 },
          { pts: f, kind: 'line', tone: 'red', width: 4, at: 1.4, label: v.L(T('por el origen', 'through the origin', 'pela origem')), lx: 0.62, ly: f[1][1] + 3.2 },
          { pts: f, kind: 'dots', tone: 'red', r: 12, at: 1.2 },
          { pts: g, kind: 'line', tone: 'gold', width: 4, at: 4.0, label: v.L(T('con ordenada', 'with an intercept', 'com intercepto')), lx: 3.6, ly: 3.2 },
          { pts: g, kind: 'dots', tone: 'gold', r: 12, at: 3.8 },
        ],
        foot: v.L(T(`Por el origen, el estándar de 0.25 mg/L sale ${fix(f[0][1], 0)} % alto, y el error crece justo donde importan las muestras diluidas. Con ordenada, todos quedan bajo el 1 %.`,
          `Through the origin the 0.25 mg/L standard reads ${fix(f[0][1], 0)} % high, and the error grows just where dilute samples sit. With an intercept, all stay under 1 %.`,
          `Pela origem, o padrão de 0,25 mg/L sai ${fix(f[0][1], 0)} % alto, e o erro cresce justo onde ficam as amostras diluídas. Com intercepto, todos ficam abaixo de 1 %.`)),
        footAt: 5.8,
      });
    },
    // 5 · The intercept back; LOD, LOQ, Mandel.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await v.focus('#sciStepEditor');
      await v.click(ORIGIN);
      await v.wait(900);
      await tab(v, 'results');
      const b = N.free.line.intercept;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(N.free.line.intercept_p))], 24);
      await v.note(dd(shown(b.value, b.stderr)), T('El blanco, medido', 'The blank, measured', 'O branco, medido'), { side: 'right' });
      await v.wait(2200);
      await v.note(null);
      await tab(v, 'step');
      await add(v, 'series', 'calibration.figures_of_merit');
      await tab(v, 'results');
      const fom = N.free.fom;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(fom.mandel_p))], 24);
      await v.note({ sel: '#sciResults dt', has: 'LOQ' }, T('LOQ, con la recta correcta', 'LOQ, with the right line', 'LOQ, com a reta certa'), { side: 'left' });
      await v.wait(1600);
      await v.note({ sel: '#sciResults dt', has: 'p (Mandel)' }, T('Mandel: sin curvatura', 'Mandel: no curvature', 'Mandel: sem curvatura'), { side: 'left' });
      await v.wait(2200);
      await v.note(null);
    },
    // 6 · The samples, with their ±.
    async (v) => {
      await tab(v, 'step');
      await add(v, 'series', 'calibration.inverse');
      await tab(v, 'results');
      await v.focus('#sciResults .sci-result table');
      await v.wait(800);
      const a = N.free.inv.unknowns[0].c;
      await v.note({ sel: '#sciResults .sci-result table td', has: shown(a.value, a.stderr) }, T('Verdadero: 1.5', 'True: 1.5', 'Verdadeiro: 1,5'), { side: 'below' });
      await v.wait(3200);
      await v.note(null);
    },
    // 7 · Drawn: what forcing zero costs.
    async (v, s) => {
      const fa = N.forced.inv.unknowns[0].c, ga = N.free.inv.unknowns[0].c;
      await v.draw('bars', {
        kicker: v.L(T('Muestra A (verdadero: 1.500 mg/L)', 'Sample A (true: 1.500 mg/L)', 'Amostra A (verdadeiro: 1,500 mg/L)')),
        title: v.L(s.text), sub: v.L(T('El mismo archivo, dos rectas', 'The same file, two lines', 'O mesmo arquivo, duas retas')),
        range: [1.40, 1.60], ticks: [1.4, 1.45, 1.5, 1.55, 1.6], digits: 3, tickDigits: 2,
        bars: [
          { label: v.L(T('Por el origen', 'Through the origin', 'Pela origem')), tag: `LOQ ${fix(N.forced.fom.loq.value, 2)} mg/L`, value: fa.value, err: fa.stderr, errDigits: 3, tone: 'bad' },
          { label: v.L(T('Con ordenada', 'With an intercept', 'Com intercepto')), tag: `LOQ ${fix(N.free.fom.loq.value, 2)} mg/L`, value: ga.value, err: ga.stderr, errDigits: 3, tone: 'good' },
        ],
        foot: v.L(T(`Forzar el cero sesga la muestra, multiplica su ± por ${Math.round(fa.stderr / ga.stderr)} y el LOQ por ${Math.round(N.forced.fom.loq.value / N.free.fom.loq.value)}: el residuo que no se modela se vuelve ruido.`,
          `Forcing zero biases the sample, multiplies its ± by ${Math.round(fa.stderr / ga.stderr)} and the LOQ by ${Math.round(N.forced.fom.loq.value / N.free.fom.loq.value)}: the residual left unmodelled becomes noise.`,
          `Forçar o zero enviesa a amostra, multiplica seu ± por ${Math.round(fa.stderr / ga.stderr)} e o LOQ por ${Math.round(N.forced.fom.loq.value / N.free.fom.loq.value)}: o resíduo não modelado vira ruído.`)),
      });
    },
    // 8 · Drawn: what to write.
    async (v, s) => {
      const L = N.free.line, F = N.free.fom, [A, B] = N.free.inv.unknowns.map((u) => u.c);
      const n = (x, se) => shown(x, se);
      const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
      const sci = (x) => { const [m, e] = x.toExponential(1).split('e'); return `${m}·10${String(Number(e)).split('').map((c) => SUP[c]).join('')}`; };
      await v.draw('report', {
        kicker: v.L(T('La calibración, completa', 'The calibration, in full', 'A calibração, completa')), title: v.L(s.text),
        paras: [v.L(T(
          `La absorbancia máxima de siete estándares (0.25–5 mg/L) se ajustó por mínimos cuadrados: pendiente [[${n(L.slope.value, L.slope.stderr)} L/mg]], ordenada [[${n(L.intercept.value, L.intercept.stderr)}]] (p = ${sci(L.intercept_p)}; no se forzó el origen), R² = ${n(L.r2)}; sin curvatura según el test de Mandel (p = ${fix(F.mandel_p, 2)}). LOD = ${fix(F.lod.value, 3)} mg/L y LOQ = ${fix(F.loq.value, 3)} mg/L (3.3 y 10 s_y/x/m). Las muestras dieron [[${n(A.value, A.stderr)}]] y [[${n(B.value, B.stderr)} mg/L]] (predicción inversa).`,
          `The maximum absorbance of seven standards (0.25–5 mg/L) was fitted by least squares: slope [[${n(L.slope.value, L.slope.stderr)} L/mg]], intercept [[${n(L.intercept.value, L.intercept.stderr)}]] (p = ${sci(L.intercept_p)}; the origin was not forced), R² = ${n(L.r2)}; no curvature by Mandel's test (p = ${fix(F.mandel_p, 2)}). LOD = ${fix(F.lod.value, 3)} mg/L and LOQ = ${fix(F.loq.value, 3)} mg/L (3.3 and 10 s_y/x/m). The samples gave [[${n(A.value, A.stderr)}]] and [[${n(B.value, B.stderr)} mg/L]] (inverse prediction).`,
          `A absorbância máxima de sete padrões (0,25–5 mg/L) foi ajustada por mínimos quadrados: inclinação [[${n(L.slope.value, L.slope.stderr)} L/mg]], intercepto [[${n(L.intercept.value, L.intercept.stderr)}]] (p = ${sci(L.intercept_p)}; a origem não foi forçada), R² = ${n(L.r2)}; sem curvatura pelo teste de Mandel (p = ${fix(F.mandel_p, 2)}). LOD = ${fix(F.lod.value, 3)} mg/L e LOQ = ${fix(F.loq.value, 3)} mg/L (3,3 e 10 s_y/x/m). As amostras deram [[${n(A.value, A.stderr)}]] e [[${n(B.value, B.stderr)} mg/L]] (predição inversa).`))],
        note: v.L(T('IUPAC / Currie (1995): LOD y LOQ. Mandel (1964): test de linealidad.', 'IUPAC / Currie (1995): LOD and LOQ. Mandel (1964): linearity test.', 'IUPAC / Currie (1995): LOD e LOQ. Mandel (1964): teste de linearidade.')),
      });
    },
    // 9 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
