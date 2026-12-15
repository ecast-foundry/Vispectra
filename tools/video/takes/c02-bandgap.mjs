// ============================================================
// TAKE — c02-bandgap: the band gap depends on how you measure it
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c02-bandgap). A real DRS of
// TiO₂ (Kuzhir et al., 2025): Tauc "direct" 3.24 eV, indirect 2.88 eV,
// indirect against the sub-gap baseline (Makuła et al., 2018) 2.96 eV;
// six fit windows move it 0.08 eV. The drawn scenes' numbers come from
// the app's own science module (lib/science.mjs), computed before the
// first frame.
// ============================================================
import { spectrumOf, pipe, result, fix } from '../lib/science.mjs';

const DRS = 'examples/reflectance/public/drs_TiO2_300C_no_header_eu.csv';
const HC = 1239.84198; // eV·nm
const stage = (k) => `.sci-stage[data-stage="${k}"]`;
const tile = (op) => `.sci-op[data-op="${op}"]`;
const row = '#pipelineContainer .sci-row:last-of-type';
const T = (es, en, pt) => ({ es, en, pt });
const TRANSITION = '#sciStepEditor [data-param="transition"] select';
const dd = (has) => ({ sel: '#sciResults dd', has });

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(stage(k)); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };

/** The numbers of the drawn scenes, from the app's science module. */
async function numbers(root) {
  const s = await spectrumOf(root, DRS, 1, { xUnit: 'nm', yQuantity: 'reflectance_pct' });
  const km = pipe(s, [{ type: 'convert.reflectance_pct_to_fraction' }, { type: 'optical.kubelka_munk' }]).spectrum;
  const base = [{ type: 'convert.reflectance_pct_to_fraction' }, { type: 'optical.kubelka_munk' }];
  const plain = result(pipe(s, [...base, { type: 'optical.tauc', transition: 'indirect' }]), 'optical.tauc');
  const bc = result(pipe(s, [...base, { type: 'optical.tauc_baseline_corrected', transition: 'indirect' }]), 'optical.tauc_baseline_corrected');
  const direct = result(pipe(s, [...base, { type: 'optical.tauc', transition: 'direct' }]), 'optical.tauc');
  const urb = result(pipe(s, [...base, { type: 'optical.urbach' }]), 'optical.urbach');
  const windows = [[3.05, 3.2], [3.1, 3.25], [3.12, 3.28], [3.15, 3.35], [3.2, 3.4], [3.25, 3.5]].map((fr) => {
    const r = result(pipe(s, [...base, { type: 'optical.tauc_baseline_corrected', transition: 'indirect', fit_range: fr }]), 'optical.tauc_baseline_corrected');
    return { fr, eg: r.band_gap.value, se: r.band_gap.stderr, r2: r.r2 };
  });
  // The Tauc plot (indirect): E, (F·E)^½.
  const tauc = Array.from(km.x, (nm, i) => [HC / nm, Math.sqrt(Math.max(0, km.y[i] * (HC / nm)))]).sort((a, b) => a[0] - b[0]);
  const top = Math.max(...km.y);
  return { km: Array.from(km.x, (x, i) => [x, km.y[i] / top]), plain, bc, direct, urb, windows, tauc };
}

let N = null;

export default {
  tile: { sym: 'Eg', color: '#E06C55' },
  async setup(v) {
    N = await numbers(v.root);
  },
  steps: [
    null,
    // 1 · The question, over the Kubelka–Munk curve.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve: N.km, xticks: [200, 300, 400, 500, 600, 700, 800],
      });
    },
    // 2 · The raw file, then Kubelka–Munk.
    async (v) => {
      await v.draw(null);
      await v.peek(DRS, { head: 7, tag: T('sin encabezado', 'no header', 'sem cabeçalho'),
        chips: [{ line: 1, text: T('punto y coma, coma decimal', 'semicolon, decimal comma', 'ponto e vírgula, vírgula decimal') }] });
      await v.wait(2600);
      await v.drop(DRS);
      await v.hidePeek();
      await v.focusAll(['#sciXUnit', '#sciYQuantity'], 40);
      await v.choose('#sciXUnit', 'nm');
      await v.wait(500);
      await v.choose('#sciYQuantity', 'reflectance_pct');
      await v.wait(900);
      await v.focus('#plotWrapper');
      await add(v, 'prepare', 'convert.reflectance_pct_to_fraction');
      await add(v, 'measure', 'optical.kubelka_munk');
      await v.click(row);
      await v.focus('#plotWrapper');
      await v.wait(1600);
    },
    // 3 · Tauc, direct: the textbook number.
    async (v) => {
      await add(v, 'measure', 'optical.tauc');
      await v.wait(600);
      await tab(v, 'results');
      await v.focus('#sciResults .sci-result');
      await v.wait(700);
      await v.note(dd(fix(N.direct.band_gap.value, 4)), T('«Directa»: el número del libro… con el modelo equivocado', '"Direct": the textbook number… with the wrong model', '"Direta": o número do livro… com o modelo errado'), { side: 'below' });
      await v.wait(3400);
    },
    // 4 · The right transition: 0.36 eV lower.
    async (v) => {
      await tab(v, 'step');
      await v.focus('#sciStepEditor');
      await v.choose(TRANSITION, 'indirect');
      await v.wait(1400);
      await tab(v, 'results');
      await v.focus('#sciResults .sci-result');
      await v.wait(600);
      await v.note(dd(fix(N.plain.band_gap.value, 4)), T('Indirecta (n = 2): el anatasa', 'Indirect (n = 2): anatase', 'Indireta (n = 2): o anatásio'), { side: 'below' });
      await v.wait(3600);
    },
    // 5 · Drawn: why the intercept moves.
    async (v, s) => {
      const { tauc, plain, bc } = N;
      const Eg0 = plain.band_gap.value, m = plain.slope.value, Eg = bc.band_gap.value, mb = bc.baseline_slope.value;
      const b0 = m * (Eg - Eg0) - mb * Eg; // the baseline through the corrected intercept
      const yMax = Math.max(...tauc.filter(([e]) => e <= 3.45).map((p) => p[1]));
      const step = yMax > 1.5 ? 0.5 : 0.25;
      await v.draw('plot', {
        kicker: v.L(T('La gráfica de Tauc, indirecta', 'The Tauc plot, indirect', 'O gráfico de Tauc, indireto')), title: v.L(s.text),
        xr: [1.7, 3.5], yr: [0, yMax * 1.05], xticks: [1.8, 2.2, 2.6, 3.0, 3.4], yticks: Array.from({ length: Math.floor(yMax / step) + 1 }, (_, k) => +(k * step).toFixed(2)),
        xlabel: v.L(T('Energía del fotón (eV)', 'Photon energy (eV)', 'Energia do fóton (eV)')), ylabel: '(F(R)·hν)^½',
        series: [
          { pts: tauc, kind: 'line', tone: 'chalk', width: 4, at: 0.6 },
          { pts: [[Eg0, 0], [plain.fit_range[1] + 0.12, m * (plain.fit_range[1] + 0.12 - Eg0)]], kind: 'line', tone: 'red', width: 5, at: 2.6 },
          { pts: [[1.7, mb * 1.7 + b0], [Eg + 0.08, mb * (Eg + 0.08) + b0]], kind: 'line', tone: 'muted', width: 5, dash: true, at: 6.0,
            label: v.L(T('la cola bajo el gap', 'the sub-gap tail', 'a cauda abaixo do gap')), lx: 2.15, ly: mb * 2.15 + b0 + yMax * 0.08 },
        ],
        spans: [{ a: plain.fit_range[0], b: plain.fit_range[1], tone: 'gold', at: 2.2, label: v.L(T('región lineal', 'linear region', 'região linear')) }],
        marks: [
          { x: Eg0, label: `${fix(Eg0, 2)} eV`, tone: 'red', at: 3.6, h: 120, dx: -70 },
          { x: Eg, label: `${fix(Eg, 2)} eV`, tone: 'gold', at: 7.2, h: 210, dx: 40 },
        ],
        foot: v.L(T('Cortar con el eje ignora la absorción bajo el gap (defectos, desorden). Cortar con su línea base la descuenta (Makuła et al., 2018).',
          'Meeting the axis ignores the absorption below the gap (defects, disorder). Meeting its baseline discounts it (Makuła et al., 2018).',
          'Cortar com o eixo ignora a absorção abaixo do gap (defeitos, desordem). Cortar com a sua linha de base a desconta (Makuła et al., 2018).')),
        footAt: 8.4,
      });
    },
    // 6 · The app does it: Tauc against the sub-gap baseline.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await add(v, 'measure', 'optical.tauc_baseline_corrected');
      await v.focus('#sciStepEditor');
      await v.choose(TRANSITION, 'indirect');
      await v.wait(1400);
      await tab(v, 'results');
      await v.focusAll(['#sciResults .sci-result__head', dd(fix(N.bc.band_gap_uncorrected.value, 5))], 24);
      await v.wait(600);
      await v.note(dd(fix(N.bc.band_gap.value, 4)), T('El borde contra la cola', 'The edge against the tail', 'A borda contra a cauda'), { side: 'right' });
      await v.wait(1400);
      await v.note(dd(fix(N.bc.band_gap_uncorrected.value, 5)), T('Y el valor sin corregir, para comparar', 'And the uncorrected value, to compare', 'E o valor sem correção, para comparar'), { side: 'right' });
      await v.wait(3000);
    },
    // 7 · Drawn: six fit windows.
    async (v, s) => {
      const w = N.windows;
      const lo = Math.min(...w.map((q) => q.eg)), hi = Math.max(...w.map((q) => q.eg));
      const meanSe = w.reduce((a, q) => a + q.se, 0) / w.length;
      const iLo = w.findIndex((q) => q.eg === lo), iHi = w.findIndex((q) => q.eg === hi);
      const minR2 = Math.min(...w.map((q) => q.r2));
      await v.draw('bars', {
        kicker: v.L(T('Seis regiones de ajuste, el mismo espectro', 'Six fit windows, the same spectrum', 'Seis regiões de ajuste, o mesmo espectro')),
        title: v.L(s.text), unit: 'eV', range: [2.84, 2.98], ticks: [2.84, 2.88, 2.92, 2.96], digits: 3, tickDigits: 2,
        bars: w.map((q) => ({ label: `${fix(q.fr[0], 2)}–${fix(q.fr[1], 2)} eV`, value: q.eg, err: q.se, tone: q.eg === N.bc.band_gap.value ? 'good' : 'plain' })),
        spread: { a: iLo, b: iHi, label: v.L(T(`${fix(hi - lo, 2)} eV ≈ ${Math.round((hi - lo) / meanSe)} × el ±`, `${fix(hi - lo, 2)} eV ≈ ${Math.round((hi - lo) / meanSe)} × the ±`, `${fix(hi - lo, 2)} eV ≈ ${Math.round((hi - lo) / meanSe)} × o ±`)) },
        foot: v.L(T(`El ± del ajuste (~${fix(meanSe, 3)} eV) no incluye tu elección de región. Y R² ≥ ${fix(minR2, 3)} en todas: el R² no elige por ti.`,
          `The fit ± (~${fix(meanSe, 3)} eV) leaves out your choice of window. And R² ≥ ${fix(minR2, 3)} in all of them: R² does not choose for you.`,
          `O ± do ajuste (~${fix(meanSe, 3)} eV) não inclui a sua escolha de região. E R² ≥ ${fix(minR2, 3)} em todas: o R² não escolhe por você.`)),
      });
    },
    // 8 · The tail, measured: Urbach.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await add(v, 'measure', 'optical.urbach');
      await v.wait(800);
      await tab(v, 'results');
      await v.focus('#sciResults .sci-result');
      await v.wait(600);
      await v.note(dd(fix(N.urb.urbach_energy_meV.value, 1)), T('Una cola ancha', 'A broad tail', 'Uma cauda larga'), { side: 'below' });
      await v.wait(3200);
    },
    // 9 · Drawn: what to write.
    async (v, s) => {
      const w = N.windows, lo = Math.min(...w.map((q) => q.eg)), hi = Math.max(...w.map((q) => q.eg));
      const eg = fix(N.bc.band_gap.value, 2), u = fix((hi - lo) / 2, 2);
      const fr = `${fix(N.bc.fit_range[0], 2)}–${fix(N.bc.fit_range[1], 2)} eV`, eu = fix(N.urb.urbach_energy_meV.value, 0);
      await v.draw('report', {
        kicker: v.L(T('El método, con sus decisiones', 'The method, with its choices', 'O método, com as suas decisões')), title: v.L(s.text),
        paras: [v.L(T(
          `El band gap óptico se estimó por el método de Tauc sobre la función de Kubelka–Munk, para una transición indirecta permitida (n = 2), cortando la recta del borde (${fr}) con la línea base de la absorción bajo el gap (Makuła et al., 2018): Eg = [[${eg} ± ${u} eV]], donde la incertidumbre cubre el cambio con la región de ajuste. La energía de Urbach es de [[${eu} meV]].`,
          `The optical band gap was estimated by the Tauc method on the Kubelka–Munk function, for an allowed indirect transition (n = 2), meeting the edge line (${fr}) with the baseline of the sub-gap absorption (Makuła et al., 2018): Eg = [[${eg} ± ${u} eV]], where the uncertainty covers the change with the fit window. The Urbach energy is [[${eu} meV]].`,
          `O band gap óptico foi estimado pelo método de Tauc sobre a função de Kubelka–Munk, para uma transição indireta permitida (n = 2), cruzando a reta da borda (${fr}) com a linha de base da absorção abaixo do gap (Makuła et al., 2018): Eg = [[${eg} ± ${u} eV]], onde a incerteza cobre a variação com a região de ajuste. A energia de Urbach é de [[${eu} meV]].`))],
        note: v.L(T('Makuła, Pacia y Macyk, J. Phys. Chem. Lett. 9 (2018) 6814.', 'Makuła, Pacia and Macyk, J. Phys. Chem. Lett. 9 (2018) 6814.', 'Makuła, Pacia e Macyk, J. Phys. Chem. Lett. 9 (2018) 6814.')),
      });
    },
    // 10 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
