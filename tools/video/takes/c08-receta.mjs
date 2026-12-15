// ============================================================
// TAKE — c08-receta: a recipe keeps rules, not numbers
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c08-receta). Three real DRS
// spectra (Kuzhir et al., 2025): TiO₂ treated as in c02, with a Tauc
// window typed by hand and saved in a recipe; the recipe applied to
// C₃N₄ (1.15 eV, R² 0.998); the window cleared so the app's rule picks
// one per sample; the composite. Numbers from lib/science.mjs.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { spectrumOf, pipe, result, fix, shown } from '../lib/science.mjs';

const D = 'examples/reflectance/public/';
const FILES = { tio2: `${D}drs_TiO2_300C_no_header_eu.csv`, c3n4: `${D}drs_C3N4_bulk_eu.csv`, comp: `${D}drs_TiO2_C3N4_300C_eu.csv` };
const HAND = [3.25, 3.5];
const HC = 1239.84198; // eV·nm
const T = (es, en, pt) => ({ es, en, pt });
const tile = (op) => `.sci-op[data-op="${op}"]`;
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };
const dd = (has) => ({ sel: '#sciResults dd', has });
const FIT = '#sciStepEditor [data-param="fit_range"] input';

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(`.sci-stage[data-stage="${k}"]`); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}
/** The newest recipe the take saved (in its downloads), relative to the repository. */
function saved(v) {
  const dir = v.downloads;
  return fs.readdirSync(dir).filter((n) => n.endsWith('.yaml')).map((n) => path.join(dir, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}
async function saveRecipe(v) {
  await v.click('[data-mode-tab="figure"]');
  await v.wait(700);
  await v.click('#figTabs [data-tab="more"]');
  await v.evaluate(`(() => { const b = document.getElementById('toggleConfigPanel'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); return 1; })()`);
  await v.wait(600);
  await v.focus('#btnSaveRecipe');
  await v.click('#btnSaveRecipe');
  await v.wait(1800);
}

async function numbers(root) {
  const base = [{ type: 'convert.reflectance_pct_to_fraction' }, { type: 'optical.kubelka_munk' }];
  const out = {};
  for (const [k, f] of Object.entries(FILES)) {
    const s = await spectrumOf(root, f, 1, { xUnit: 'nm', yQuantity: 'reflectance_pct' });
    const km = pipe(s, base).spectrum;
    const tb = (fr) => result(pipe(s, [...base, { type: 'optical.tauc_baseline_corrected', transition: 'indirect', ...(fr ? { fit_range: fr } : {}) }]), 'optical.tauc_baseline_corrected');
    const top = Math.max(...km.y);
    out[k] = {
      km: Array.from(km.x, (x, i) => [x, km.y[i] / top]),
      tauc: Array.from(km.x, (nm, i) => [HC / nm, Math.sqrt(Math.max(0, km.y[i] * (HC / nm)))]).sort((a, b) => a[0] - b[0]),
      hand: tb(HAND), rule: tb(null),
    };
  }
  return out;
}

let N = null;

export default {
  tile: { sym: 'Rc', color: '#E3B93A' },
  async setup(v) {
    N = await numbers(v.root);
    fs.rmSync(v.downloads, { recursive: true, force: true });
    // TiO₂ as tutorial 02 left it.
    await v.open(FILES.tio2);
    await v.choose('#sciXUnit', 'nm');
    await v.choose('#sciYQuantity', 'reflectance_pct');
    await v.wait(400);
    await add(v, 'prepare', 'convert.reflectance_pct_to_fraction');
    await add(v, 'measure', 'optical.kubelka_munk');
    await add(v, 'measure', 'optical.tauc_baseline_corrected');
    await v.choose('#sciStepEditor [data-param="transition"] select', 'indirect');
    await v.wait(800);
  },
  steps: [
    null,
    // 1 · The question, over the three samples.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve: N.tio2.km, curves: [N.c3n4.km, N.comp.km], xticks: [300, 400, 500, 600, 700, 800],
      });
    },
    // 2 · TiO₂: a window by hand; the recipe saved.
    async (v) => {
      await v.draw(null);
      await v.focus('#sciStepEditor');
      await v.type(`${FIT}:first-of-type`, HAND[0]);
      await v.type(`${FIT}:last-of-type`, HAND[1]);
      await v.wait(1000);
      await tab(v, 'results');
      const h = N.tio2.hand;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(h.r2))], 24);
      await v.note(dd(shown(h.r2)), T('Recta: R² = 0.997', 'Straight: R² = 0.997', 'Reta: R² = 0,997'), { side: 'right' });
      await v.wait(2200);
      await v.note(null);
      await saveRecipe(v);
      const file = saved(v), lines = fs.readFileSync(file, 'utf8').split('\n');
      const f0 = lines.findIndex((l) => /fit_range/.test(l)) + 1;
      await v.peek(path.relative(v.root, file), { lines: [[1, 4], [8, Math.min(lines.length, f0 + 2)]], mark: [f0, f0 + 1, f0 + 2], tag: v.L(T('la receta', 'the recipe', 'a receita')), width: 820 });
      await v.wait(3000);
      await v.hidePeek();
    },
    // 3 · The same recipe on C₃N₄.
    async (v) => {
      await v.setFileFromPath('#entradaArchivos', saved(v));
      await v.wait(1200);
      await v.click('[data-mode-tab="analysis"]');
      await v.wait(600);
      await v.open(FILES.c3n4);
      await v.wait(1200);
      await tab(v, 'results');
      const h = N.c3n4.hand;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(h.r2))], 24);
      await v.note(dd(shown(h.band_gap.value, h.band_gap.stderr)), T('¿1.15 eV?', '1.15 eV?', '1,15 eV?'), { side: 'right' });
      await v.wait(1600);
      await v.note(dd(shown(h.r2)), T('y R² = 0.998', 'and R² = 0.998', 'e R² = 0,998'), { side: 'right' });
      await v.wait(2400);
      await v.note(null);
    },
    // 4 · Drawn: the copied window against the rule's.
    async (v, s) => {
      const C = N.c3n4, h = C.hand, r = C.rule;
      const yMax = Math.max(...C.tauc.filter(([e]) => e <= 3.55).map((p) => p[1]));
      const line = (q, x1) => [[q.band_gap.value, 0], [x1, q.slope.value * (x1 - q.band_gap.value)]];
      await v.draw('plot', {
        kicker: v.L(T('C₃N₄: la gráfica de Tauc, indirecta', 'C₃N₄: the Tauc plot, indirect', 'C₃N₄: o gráfico de Tauc, indireto')), title: v.L(s.text),
        xr: [1.0, 3.6], yr: [0, yMax * 1.1], xticks: [1.0, 1.5, 2.0, 2.5, 3.0, 3.5], yticks: [],
        xlabel: v.L(T('Energía del fotón (eV)', 'Photon energy (eV)', 'Energia do fóton (eV)')), ylabel: '(F(R)·hν)^½',
        spans: [
          { a: HAND[0], b: HAND[1], tone: 'red', at: 1.2, label: v.L(T('la del TiO₂', 'TiO₂\'s', 'a do TiO₂')) },
          { a: r.fit_range[0], b: r.fit_range[1], tone: 'gold', at: 4.4, label: v.L(T('la regla', 'the rule', 'a regra')) },
        ],
        series: [
          { pts: C.tauc, kind: 'line', tone: 'chalk', width: 4, at: 0.5 },
          { pts: line(h, HAND[1]), kind: 'line', tone: 'red', width: 5, at: 2.0 },
          { pts: line(r, r.fit_range[1] + 0.06), kind: 'line', tone: 'gold', width: 5, at: 5.0 },
        ],
        marks: [
          { x: h.band_gap.value, label: `${fix(h.band_gap.value, 2)} eV`, tone: 'red', h: 60, at: 3.0 },
          { x: r.band_gap.value, label: `${fix(r.band_gap.value, 2)} eV`, tone: 'gold', h: 60, at: 5.8 },
        ],
        foot: v.L(T('El C₃N₄ absorbe desde más abajo: a 3.25–3.5 eV su curva ya es otra recta, la de después del borde. La regla busca el borde de cada muestra.',
          'C₃N₄ absorbs from lower down: at 3.25–3.5 eV its curve is already another straight line, the one after the edge. The rule looks for each sample\'s edge.',
          'O C₃N₄ absorve a partir de mais abaixo: a 3,25–3,5 eV sua curva já é outra reta, a de depois da borda. A regra busca a borda de cada amostra.')),
        footAt: 6.8,
      });
    },
    // 5 · The window cleared: the rule; the recipe saved again.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await v.click('#pipelineContainer .sci-row:last-of-type');
      await v.wait(700);
      await v.focus('#sciStepEditor');
      await v.evaluate(`(() => { for (const i of document.querySelectorAll('${FIT}')) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
      await v.wait(1200);
      await tab(v, 'results');
      const r = N.c3n4.rule;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(r.band_gap.value, r.band_gap.stderr))], 24);
      await v.note({ sel: '#sciResults dt', has: v.L(T('Rango de ajuste', 'Fit range', 'Faixa de ajuste')) }, T('La ventana que eligió la regla', 'The window the rule chose', 'A janela que a regra escolheu'), { side: 'left' });
      await v.wait(2600);
      await v.note(null);
      await saveRecipe(v);
    },
    // 6 · The composite, with the rule.
    async (v) => {
      await v.setFileFromPath('#entradaArchivos', saved(v));
      await v.wait(1200);
      await v.click('[data-mode-tab="analysis"]');
      await v.wait(600);
      await v.open(FILES.comp);
      await v.wait(1200);
      await tab(v, 'results');
      const r = N.comp.rule;
      await v.focusAll(['#sciResults .sci-result__head', dd(shown(r.r2))], 24);
      await v.note(dd(shown(r.band_gap.value, r.band_gap.stderr)), T('Su propia ventana', 'Its own window', 'Sua própria janela'), { side: 'right' });
      await v.wait(3000);
      await v.note(null);
    },
    // 7 · Drawn: three samples, one rule.
    async (v, s) => {
      const names = { tio2: 'TiO₂', c3n4: 'C₃N₄', comp: v.L(T('TiO₂/C₃N₄', 'TiO₂/C₃N₄', 'TiO₂/C₃N₄')) };
      await v.draw('bars', {
        kicker: v.L(T('Eg con la misma regla (eV)', 'Eg with the same rule (eV)', 'Eg com a mesma regra (eV)')), title: v.L(s.text),
        sub: v.L(T('Cada barra con su ±; debajo, la ventana que usó', 'Each bar with its ±; below, the window it used', 'Cada barra com seu ±; embaixo, a janela que usou')),
        range: [2.7, 3.0], ticks: [2.7, 2.8, 2.9, 3.0], digits: 3, tickDigits: 1,
        bars: ['tio2', 'c3n4', 'comp'].map((k) => ({ label: names[k], tag: `${fix(N[k].rule.fit_range[0], 2)}–${fix(N[k].rule.fit_range[1], 2)} eV`, value: N[k].rule.band_gap.value, err: N[k].rule.band_gap.stderr, errDigits: 3, tone: 'good' })),
        foot: v.L(T('TiO₂ y C₃N₄ difieren 0.04 eV: menos que lo que mueve elegir otra ventana (tutorial 02). Sólo una misma regla los hace comparables.',
          'TiO₂ and C₃N₄ differ by 0.04 eV: less than what choosing another window moves (tutorial 02). Only one rule makes them comparable.',
          'TiO₂ e C₃N₄ diferem 0,04 eV: menos do que move escolher outra janela (tutorial 02). Só uma mesma regra os torna comparáveis.')),
      });
    },
    // 8 · Drawn: the Methods paragraph.
    async (v, s) => {
      const e = (k) => `${fix(N[k].rule.band_gap.value, 3)} ± ${fix(N[k].rule.band_gap.stderr, 3)}`;
      await v.draw('report', {
        kicker: v.L(T('Métodos, y la receta en la Información Suplementaria', 'Methods, and the recipe in the Supporting Information', 'Métodos, e a receita na Informação Suplementar')), title: v.L(s.text),
        paras: [v.L(T(
          `La reflectancia difusa se convirtió con Kubelka–Munk y Eg se obtuvo de la gráfica de Tauc indirecta con línea base sub-gap (Makuła et al., 2018). La región lineal se eligió en cada muestra con la misma regla: la recta más empinada con R² ≥ 0.99, extendida mientras los puntos nuevos queden a menos de 3σ de los residuos. Eg: TiO₂ [[${e('tio2')}]], C₃N₄ [[${e('c3n4')}]] y TiO₂/C₃N₄ [[${e('comp')} eV]]. Las ventanas y la receta completa (receta.yaml) están en la Información Suplementaria.`,
          `Diffuse reflectance was converted with Kubelka–Munk and Eg was obtained from the indirect Tauc plot with a sub-gap baseline (Makuła et al., 2018). The linear region was chosen in each sample with the same rule: the steepest straight stretch with R² ≥ 0.99, extended while new points stay within 3σ of the residuals. Eg: TiO₂ [[${e('tio2')}]], C₃N₄ [[${e('c3n4')}]] and TiO₂/C₃N₄ [[${e('comp')} eV]]. The windows and the full recipe (recipe.yaml) are in the Supporting Information.`,
          `A reflectância difusa foi convertida com Kubelka–Munk e Eg foi obtida do gráfico de Tauc indireto com linha de base sub-gap (Makuła et al., 2018). A região linear foi escolhida em cada amostra com a mesma regra: a reta mais íngreme com R² ≥ 0,99, estendida enquanto os pontos novos ficam a menos de 3σ dos resíduos. Eg: TiO₂ [[${e('tio2')}]], C₃N₄ [[${e('c3n4')}]] e TiO₂/C₃N₄ [[${e('comp')} eV]]. As janelas e a receita completa (receita.yaml) estão na Informação Suplementar.`))],
        note: v.L(T('Una receta es texto: quien la abra con tus archivos obtiene tus números.', 'A recipe is text: whoever opens it with your files gets your numbers.', 'Uma receita é texto: quem a abre com seus arquivos obtém seus números.')),
      });
    },
    // 9 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
