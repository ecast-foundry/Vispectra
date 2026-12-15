// ============================================================
// TAKE — c01-figura: from the instrument file to the journal figure
// ============================================================
// Scenes of tools/video/scripts/cases.mjs (c01-figura). A real Cary 60
// export (examples/uv-vis/instrument), opened as is; Figure mode as it
// comes; then units, five curves and the single-column template. The
// page scene shows both figures as captured from the app, at the
// column's real width.
// ============================================================
import { table } from '../lib/science.mjs';
import { TEMPLATES } from '../../../src/plot/sizes.js';

const FILE = 'examples/uv-vis/instrument/cary60_pvdf_hfp_40pctgo_2025-05-13.csv';
const KEEP = ['t_0', 't_60s', 't_5min', 't_30min', 't_3h'];
const T = (es, en, pt) => ({ es, en, pt });
const svg = '#spectrumSvg';
const keep = (names) => `(() => { const keep = ${JSON.stringify(names)}; for (const r of document.querySelectorAll('#checkboxesY .y-row')) {
  const cb = r.querySelector('.checkbox-y'); if (!cb) continue; const want = keep.includes(r.innerText.trim()); if (cb.checked !== want) cb.click(); } return 1; })()`;

let A = null, B = null, CURVES = null;

export default {
  tile: { sym: 'Fg', color: '#3FA796' },
  async setup(v) {
    // The curves of the file (x/y pairs), for the opening.
    const r = await table(v.root, FILE);
    const cols = r.columns;
    CURVES = [];
    for (let i = 2; i + 1 < cols.length; i += 2) {
      const pts = Array.from(cols[i], (x, j) => [x, cols[i + 1][j]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)).sort((a, b) => a[0] - b[0]);
      if (pts.length > 50) CURVES.push(pts);
    }
    const top = Math.max(...CURVES.flatMap((c) => c.map((p) => p[1])));
    CURVES = CURVES.map((c) => c.map(([x, y]) => [x, Math.max(0, y / top)]));
  },
  steps: [
    null,
    // 1 · The question, over the file's spectra.
    async (v, s) => {
      await v.draw('hook', {
        kicker: v.L(s.kicker), q: v.L(s.text), sub: v.L(s.sub), xlabel: v.L(s.xlabel),
        curve: CURVES[0], curves: CURVES.slice(1).reverse(), xticks: [200, 250, 300, 350, 400],
      });
    },
    // 2 · The file as it comes; the duplicated X columns.
    async (v) => {
      await v.draw(null);
      await v.peek(FILE, { head: 6, tag: v.L(T('tal como lo escribe el equipo', 'as the instrument writes it', 'como o equipamento o escreve')), width: 900,
        chips: [{ line: 3, text: T('los nombres', 'the names', 'os nomes') }] });
      await v.wait(3200);
      await v.drop(FILE);
      await v.focus('dialog[open]');
      await v.wait(2800);
      await v.accept();
      await v.focus('#plotWrapper');
      await v.wait(1200);
    },
    // 3 · Figure mode as it comes.
    async (v) => {
      await v.click('[data-mode-tab="figure"]');
      await v.wait(1000);
      await v.focus('#plotWrapper');
      await v.wait(600);
      A = await v.capture('fig-screen', svg);
      await v.note(`${svg} [data-edit="x-label"]`, T('El nombre de una columna', 'A column\'s name', 'O nome de uma coluna'), { side: 'above' });
      await v.wait(2000);
      await v.note(`${svg} [data-edit="y-label"]`, T('Sin título', 'No title', 'Sem título'), { side: 'right' });
      await v.wait(1800);
      await v.note(`${svg} [data-edit="legend"]`, T('18 curvas; 100 %T es la referencia', '18 curves; 100 %T is the reference', '18 curvas; 100 %T é a referência'), { side: 'below' });
      await v.wait(2600);
      await v.note(null);
    },
    // 4 · Units, five curves, the single-column template.
    async (v) => {
      await v.click('[data-mode-tab="analysis"]');
      await v.wait(800);
      await v.focus('#sciXUnit');
      await v.choose('#sciXUnit', 'nm');
      await v.wait(500);
      await v.choose('#sciYQuantity', 'absorbance');
      await v.wait(800);
      await v.focus('#checkboxesY');
      await v.evaluate(keep(KEEP));
      await v.wait(1200);
      await v.click('[data-mode-tab="figure"]');
      await v.wait(900);
      await v.focusAll(['#framePanel', '#plotWrapper']);
      await v.click('#framePanel input[value="single_column"]');
      await v.wait(1400);
      await v.note('#framePanel input[value="single_column"]', T('8.5 × 6.5 cm, texto 7–8 pt', '8.5 × 6.5 cm, 7–8 pt text', '8,5 × 6,5 cm, texto 7–8 pt'), { side: 'right' });
      await v.wait(2200);
      await v.note(null);
      B = await v.capture('fig-column', svg);
    },
    // 5 · Drawn: both at real size on a page.
    async (v, s) => {
      const scr = TEMPLATES.screen, col = TEMPLATES.single_column;
      const k = 8.5 / scr.width; // the screen figure, shrunk to the column
      const pt = (x) => x.toFixed(1).replace('.', v.lang === 'pt' ? ',' : '.');
      await v.draw('page', {
        kicker: v.L(T('Una página, a escala', 'A page, to scale', 'Uma página, em escala')), title: v.L(s.text),
        a: { src: A.src, aspect: A.w / A.h, cm: scr.width, label: v.L(T('Hecha para la pantalla, reducida', 'Made for the screen, shrunk', 'Feita para a tela, reduzida')),
          notes: [
            { text: v.L(T(`texto ${pt(scr.sizes.tick * k)} pt`, `text ${pt(scr.sizes.tick * k)} pt`, `texto ${pt(scr.sizes.tick * k)} pt`)), tone: 'red', y: 0.9, at: 3.8 },
            { text: v.L(T(`curvas ${pt(scr.line * k)} pt`, `curves ${pt(scr.line * k)} pt`, `curvas ${pt(scr.line * k)} pt`)), tone: 'red', y: 0.5, at: 4.3 },
          ] },
        b: { src: B.src, aspect: B.w / B.h, label: v.L(T('Hecha a 8.5 cm', 'Made at 8.5 cm', 'Feita a 8,5 cm')),
          notes: [
            { text: v.L(T(`texto ${col.sizes.tick}–${col.sizes.label} pt`, `text ${col.sizes.tick}–${col.sizes.label} pt`, `texto ${col.sizes.tick}–${col.sizes.label} pt`)), tone: 'gold', y: 0.9, at: 6.8 },
            { text: v.L(T(`curvas ${col.line} pt`, `curves ${col.line} pt`, `curvas ${col.line} pt`)), tone: 'gold', y: 0.5, at: 7.3 },
          ] },
        foot: v.L(T('Reducir una figura reduce su texto y sus líneas. Hecha al tamaño final, se lee igual en el papel que en la pantalla.',
          'Shrinking a figure shrinks its text and lines. Made at the final size, it reads the same on paper as on screen.',
          'Reduzir uma figura reduz seu texto e suas linhas. Feita no tamanho final, se lê igual no papel e na tela.')),
      });
    },
    // 6 · Export: vector, or 600 ppi.
    async (v) => {
      await v.draw(null);
      await v.focus('#exportGroup');
      await v.choose('#selectFormat', 'pdf');
      await v.wait(900);
      await v.note('#selectFormat', T('Vectorial: líneas, no píxeles', 'Vector: lines, not pixels', 'Vetorial: linhas, não pixels'), { side: 'above' });
      await v.wait(2000);
      await v.note(null);
      await v.choose('#selectFormat', 'png');
      await v.wait(500);
      await v.choose('#exportDpi', '600');
      await v.wait(900);
      await v.click('#botonExportar');
      await v.wait(1800);
    },
    // 7 · Recap.
    async (v, s) => {
      await v.draw('recap', { kicker: v.L(s.text), items: s.items.map(v.L), tryLabel: v.L(s.tryLabel), file: s.file });
    },
  ],
};
