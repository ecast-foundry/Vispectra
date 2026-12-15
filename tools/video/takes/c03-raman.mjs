// ============================================================
// TAKE — c03-raman: how much area does a band have?
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c03-raman). A real Raman
// spectrum of Ni(OH)₂ (Abd El-salam, 2026): cropped to 150–1200 cm⁻¹,
// median, then five baselines with their defaults. The area of the
// 470 cm⁻¹ band (400–520 cm⁻¹) under each, and which bands each finds;
// all from the app's own science module (lib/science.mjs).
// ============================================================
import { spectrumOf, pipe, result, fix } from '../lib/science.mjs';

const FILE = 'examples/raman/public/NiOH2_raw_with_rayleigh.txt';
const CROP = [150, 1200], BAND = [400, 520];
const T = (es, en, pt) => ({ es, en, pt });
const tile = (op) => `.sci-op[data-op="${op}"]`;
const tab = async (v, which) => { await v.click(`.inspector__tab[data-tab="${which}"]`); await v.wait(700); };
const dd = (has) => ({ sel: '#sciResults dd', has });
const row = (i) => `.sci-row[data-step="${i}"]`;
const BASELINES = [
  { op: 'baseline.arpls', name: 'arPLS', params: 'λ = 10⁵' },
  { op: 'baseline.polynomial', name: T('Polinomio', 'Polynomial', 'Polinômio'), params: T('IModPoly, orden 2', 'IModPoly, order 2', 'IModPoly, ordem 2') },
  { op: 'baseline.airpls', name: 'airPLS', params: 'λ = 10⁶' },
  { op: 'baseline.asls', name: 'AsLS', params: 'λ = 10⁶, p = 0.01' },
  { op: 'baseline.rubberband', name: T('Liga', 'Rubberband', 'Elástico'), params: T('envolvente convexa', 'convex hull', 'envoltória convexa') },
];

async function add(v, k, op) {
  if (!(await v.evaluate(`!!document.querySelector('${tile(op)}')`))) { await v.click(`.sci-stage[data-stage="${k}"]`); await v.wait(500); }
  await v.click(tile(op));
  await v.wait(1000);
}
async function range(v, [a, b]) {
  await v.type('#sciStepEditor [data-param="range"] input:first-of-type', a);
  await v.type('#sciStepEditor [data-param="range"] input:last-of-type', b);
  await v.wait(900);
}

async function numbers(root) {
  const s = await spectrumOf(root, FILE, 1, { xUnit: 'cm-1', yQuantity: 'intensity' });
  const pre = [{ type: 'interpolate.uniform', range: CROP }, { type: 'smooth.median' }];
  const clean = pipe(s, pre).spectrum;
  const each = BASELINES.map((b) => {
    const out = pipe(s, [...pre, { type: b.op }, { type: 'integrate.area', range: BAND }, { type: 'peaks.find' }]);
    const base = out.overlays.find((o) => o.op === b.op).spectrum;
    return { ...b, area: result(out, 'integrate.area').area, peaks: result(out, 'peaks.find').peaks.map((p) => (typeof p.x === 'number' ? p.x : p.x.value)), base: Array.from(base.x, (x, i) => [x, base.y[i]]) };
  });
  // Every band any baseline finds (within 4 cm⁻¹), and how many of the five find it.
  const bands = [];
  for (const e of each) for (const x of e.peaks) {
    const b = bands.find((q) => Math.abs(q.x - x) < 4);
    if (b) b.n++; else bands.push({ x, n: 1 });
  }
  return { raw: Array.from(s.x, (x, i) => [x, s.y[i]]), clean: Array.from(clean.x, (x, i) => [x, clean.y[i]]), each, bands: bands.sort((a, b) => a.x - b.x) };
}

let N = null;

export default {
  tile: { sym: 'Ra', color: '#5B9BD5' },
  async setup(v) {
    N = await numbers(v.root);
    await v.open(FILE);
    await v.choose('#sciXUnit', 'cm-1');
    await v.choose('#sciYQuantity', 'intensity');
    await v.wait(600);
  },
  steps: [
    null,
    // 1 · The question, over the raw spectrum (the Rayleigh line clipped).
    async (v, s) => {
      const inside = N.raw.filter((p) => p[0] > 150).map((p) => p[1]);
      const lo = Math.min(...inside), hi = Math.max(...inside);
      const curve = N.raw.map(([x, y]) => [x, Math.min(1.04, (y - lo) / (hi - lo))]);
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel), source: v.L(s.source),
        curve, xticks: [0, 1000, 2000, 3000],
      });
    },
    // 2 · Crop, median, arPLS (its baseline drawn).
    async (v) => {
      await v.draw(null);
      await v.focus('#plotWrapper');
      await v.wait(1200);
      await add(v, 'prepare', 'interpolate.uniform');
      await range(v, CROP);
      await v.focus('#plotWrapper');
      await v.note('#plotWrapper', T('Sin la línea Rayleigh', 'No Rayleigh line', 'Sem a linha Rayleigh'), { side: 'below' });
      await v.wait(1800);
      await v.note(null);
      await add(v, 'clean', 'smooth.median');
      await add(v, 'clean', 'baseline.arpls');
      await v.focus('#plotWrapper');
      await v.note('#plotWrapper', T('La línea base de arPLS, punteada', 'The arPLS baseline, dashed', 'A linha de base do arPLS, tracejada'), { side: 'below' });
      await v.wait(3000);
      await v.note(null);
    },
    // 3 · The area of the band: 209 ± 2.
    async (v) => {
      await add(v, 'measure', 'integrate.area');
      await range(v, BAND);
      await tab(v, 'results');
      const a = N.each[0].area;
      await v.focusAll(['#sciResults .sci-result__head', dd(fix(a.value, 1))], 24);
      await v.wait(600);
      await v.note(dd(fix(a.value, 1)), T('± 1 %: sólo el ruido', '± 1 %: the noise only', '± 1 %: só o ruído'), { side: 'right' });
      await v.wait(3200);
    },
    // 4 · Another baseline: arPLS off, rubberband on.
    async (v) => {
      await v.note(null);
      await tab(v, 'step');
      await v.focus(`${row(2)} .sci-step__enabled`);
      await v.click(`${row(2)} .sci-step__enabled`);
      await v.wait(700);
      await add(v, 'clean', 'baseline.rubberband');
      await v.focus('#plotWrapper');
      await v.wait(1400);
      await tab(v, 'results');
      const a = N.each.at(-1).area;
      await v.focusAll(['#sciResults .sci-result__head', dd(fix(a.value, 1))], 24);
      await v.wait(600);
      await v.note(dd(fix(a.value, 1)), T('El mismo espectro: +42 %', 'The same spectrum: +42 %', 'O mesmo espectro: +42 %'), { side: 'right' });
      await v.wait(3000);
    },
    // 5 · Drawn: the five baselines under the spectrum.
    async (v, s) => {
      await v.note(null);
      // Zoomed on the background: the tall band at 1060 cm⁻¹ goes off the top.
      const lo = Math.min(...N.each.flatMap((e) => e.base.map((p) => p[1]))) - 3.6, hi = lo + 16;
      const tone = (i) => (i === 0 ? 'gold' : i === N.each.length - 1 ? 'red' : 'muted');
      const at = (c, x) => c.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
      const comeGo = N.bands.filter((b) => b.n < N.each.length);
      await v.draw('plot', {
        kicker: v.L(T('El mismo espectro, cinco fondos', 'The same spectrum, five backgrounds', 'O mesmo espectro, cinco fundos')), title: v.L(s.text),
        xr: CROP, yr: [lo, hi], xticks: [200, 400, 600, 800, 1000, 1200], yticks: [],
        xlabel: v.L(T('Desplazamiento Raman (cm⁻¹)', 'Raman shift (cm⁻¹)', 'Deslocamento Raman (cm⁻¹)')), ylabel: v.L(T('Intensidad', 'Intensity', 'Intensidade')),
        spans: [{ a: BAND[0], b: BAND[1], tone: 'gold', label: v.L(T('área', 'area', 'área')), at: 0.4 }],
        series: [
          { pts: N.clean, kind: 'line', tone: 'chalk', width: 3, at: 0.3 },
          ...N.each.map((e, i) => ({ pts: e.base, kind: 'line', tone: tone(i), width: i === 0 || i === N.each.length - 1 ? 4 : 2.5, dash: tone(i) === 'muted', at: 1.8 + 0.7 * i,
            ...(tone(i) !== 'muted' ? { label: v.L(e.name), lx: i === 0 ? 300 : 820, ly: at(e.base, i === 0 ? 300 : 820) + (i === 0 ? 2.6 : -1.5) } : {}) })),
        ],
        marks: comeGo.map((b, k) => ({ x: b.x, label: `${b.n}/${N.each.length}`, tone: 'red', h: 12, dx: b.x > 1150 ? -24 : 0, at: 5.6 + 0.3 * k })),
        foot: v.L(T(`Bajo la banda, los fondos se separan unas cuentas: eso cambia el área. Y las bandas marcadas sólo aparecen con algunas líneas base.`,
          `Under the band the backgrounds part by a few counts: that changes the area. And the marked bands only appear with some baselines.`,
          `Sob a banda, os fundos se separam algumas contagens: isso muda a área. E as bandas marcadas só aparecem com algumas linhas de base.`)),
        footAt: 6.6,
      });
    },
    // 6 · Drawn: the area under each baseline.
    async (v, s) => {
      const sorted = [...N.each].sort((a, b) => a.area.value - b.area.value);
      const lo = sorted[0].area.value, hi = sorted.at(-1).area.value;
      const se = sorted[0].area.stderr;
      await v.draw('bars', {
        kicker: v.L(T('Área de 400 a 520 cm⁻¹, cinco líneas base', 'Area from 400 to 520 cm⁻¹, five baselines', 'Área de 400 a 520 cm⁻¹, cinco linhas de base')),
        title: v.L(s.text), sub: v.L(T('Cada una con sus valores por omisión; cada barra con su ± del ajuste', 'Each with its defaults; each bar with its fit ±', 'Cada uma com seus valores padrão; cada barra com seu ± do ajuste')),
        range: [100, 310], ticks: [100, 150, 200, 250, 300], digits: 0, tickDigits: 0,
        bars: sorted.map((e) => ({ label: v.L(e.name), tag: v.L(e.params), value: e.area.value, err: e.area.stderr, errDigits: 0, tone: 'plain' })),
        spread: { a: 0, b: sorted.length - 1, label: `${fix(hi - lo, 0)} ≈ ${Math.round((hi - lo) / se)} × ±` },
        foot: v.L(T(`El ± (≈ ${fix(se, 0)}) mide el ruido. La elección del fondo mueve el área ${fix(hi - lo, 0)}: esa es la incertidumbre que manda.`,
          `The ± (≈ ${fix(se, 0)}) measures the noise. The choice of background moves the area by ${fix(hi - lo, 0)}: that is the uncertainty that rules.`,
          `O ± (≈ ${fix(se, 0)}) mede o ruído. A escolha do fundo move a área em ${fix(hi - lo, 0)}: essa é a incerteza que manda.`)),
      });
    },
    // 7 · Back to arPLS: one baseline, stated, for every sample.
    async (v) => {
      await v.draw(null);
      await tab(v, 'step');
      await v.click(`${row(3)} .sci-step__remove`);
      await v.wait(700);
      await v.click(`${row(2)} .sci-step__enabled`);
      await v.wait(700);
      await v.click(row(2));
      await v.wait(900);
      await v.focusAll(['#plotWrapper', '#sciStepEditor'], 20);
      await v.note({ sel: '#sciStepEditor [data-param="lambda"]', has: '' }, T('Decláralo: arPLS, λ = 10⁵', 'State it: arPLS, λ = 10⁵', 'Declare: arPLS, λ = 10⁵'), { side: 'below' });
      await v.wait(3600);
      await v.note(null);
    },
    // 8 · Drawn: what to write.
    async (v, s) => {
      const a = N.each[0].area, areas = N.each.map((e) => e.area.value);
      const lo = Math.min(...areas), hi = Math.max(...areas);
      await v.draw('report', {
        kicker: v.L(T('El área, con su incertidumbre real', 'The area, with its real uncertainty', 'A área, com sua incerteza real')), title: v.L(s.text),
        paras: [v.L(T(
          `Los espectros se recortaron a 150–1200 cm⁻¹, se suavizaron con un filtro de mediana y se les restó una línea base arPLS (λ = 10⁵), la misma para todas las muestras. El área de la banda a 469 cm⁻¹ (400–520 cm⁻¹) fue [[${fix(a.value, 0)} ± ${fix(a.stderr, 0)}]]; con otras cuatro líneas base habituales varió entre [[${fix(lo, 0)} y ${fix(hi, 0)}]], una incertidumbre por línea base (≈ ${Math.round((50 * (hi - lo)) / a.value)} %) mucho mayor que la del ruido.`,
          `Spectra were cropped to 150–1200 cm⁻¹, smoothed with a median filter and corrected with an arPLS baseline (λ = 10⁵), the same for every sample. The area of the 469 cm⁻¹ band (400–520 cm⁻¹) was [[${fix(a.value, 0)} ± ${fix(a.stderr, 0)}]]; with four other common baselines it ranged from [[${fix(lo, 0)} to ${fix(hi, 0)}]], a baseline uncertainty (≈ ${Math.round((50 * (hi - lo)) / a.value)} %) much larger than the noise.`,
          `Os espectros foram recortados a 150–1200 cm⁻¹, suavizados com um filtro de mediana e corrigidos com uma linha de base arPLS (λ = 10⁵), a mesma para todas as amostras. A área da banda a 469 cm⁻¹ (400–520 cm⁻¹) foi [[${fix(a.value, 0)} ± ${fix(a.stderr, 0)}]]; com outras quatro linhas de base usuais variou entre [[${fix(lo, 0)} e ${fix(hi, 0)}]], uma incerteza por linha de base (≈ ${Math.round((50 * (hi - lo)) / a.value)} %) muito maior que a do ruído.`))],
        note: v.L(T('Baek et al., Analyst 140, 250 (2015): arPLS.', 'Baek et al., Analyst 140, 250 (2015): arPLS.', 'Baek et al., Analyst 140, 250 (2015): arPLS.')),
      });
    },
    // 9 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
