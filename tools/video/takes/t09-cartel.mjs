// ============================================================
// TAKE — t09-cartel: from the mosaic to a 30-panel poster
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t09-cartel). Three files
// become panels (a), (b), (c); then the 30-panel poster template, opened
// with its example, gets a title, authors, notes and a logo.
// ============================================================

const FILES = [
  'examples/raman/synthetic/raman_minerals_fluorescence.csv',
  'examples/reflectance/public/drs_TiO2_300C_no_header_eu.csv',
  'examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv',
];
const T = (es, en, pt) => ({ es, en, pt });
const POSTER = {
  title: T('Fotocatálisis con TiO₂ bajo luz visible', 'Photocatalysis with TiO₂ under visible light', 'Fotocatálise com TiO₂ sob luz visível'),
  authors: T('E. Castillo · Laboratorio de Materiales', 'E. Castillo · Materials Laboratory', 'E. Castillo · Laboratório de Materiais'),
  note: T('k = 1.59 × 10⁻³ s⁻¹ (primer orden)', 'k = 1.59 × 10⁻³ s⁻¹ (first order)', 'k = 1,59 × 10⁻³ s⁻¹ (primeira ordem)'),
};
/** Tags the poster's text fields (title, subtitle, authors: the three before the notes). */
const tagFields = `(() => { const notes = document.querySelector('#infoPanel .info-notes'); if (!notes) return 0;
  const before = [...document.querySelectorAll('#infoPanel input[type="text"]')].filter((i) => i.compareDocumentPosition(notes) & Node.DOCUMENT_POSITION_FOLLOWING);
  const [title, , authors] = before.slice(-3); title.dataset.vid = 'title'; authors.dataset.vid = 'authors'; return 1; })()`;

export default {
  tile: { sym: 'Ct', color: '#9C7FD0' },
  async setup(v) {
    await v.open(FILES[0]);
    await v.click('[data-mode-tab="figure"]');
    await v.wait(600);
  },
  steps: [
    null,
    // 1 · Each figure into the infographic.
    async (v) => {
      await v.evaluate(`(() => { const b = document.getElementById('toggleMosaicPanel'); if (b && b.getAttribute('aria-expanded') === 'false') b.click(); return 1; })()`);
      await v.wait(300);
      await v.focusAll(['#mosaicSection', '#plotWrapper']);
      for (const [k, file] of FILES.entries()) {
        if (k) { await v.open(file); await v.wait(300); }
        await v.click('#mosaicPanel .btn-primary');
        await v.wait(900);
      }
    },
    // 2 · Panels (a), (b), (c)… with one legend.
    async (v) => {
      await v.click('[data-mode-tab="infographic"]');
      await v.wait(1200);
      await v.focus('#infoStage');
      await v.wait(1500);
      // One legend for all, on top.
      await v.evaluate(`(() => { const s = [...document.querySelectorAll('#infoPanel select')].find((x) => [...x.options].some((o) => o.value === 'panels') && [...x.options].some((o) => o.value === 'top'));
        if (s) s.dataset.vid = 'legend'; return 1; })()`);
      await v.focusAll(['#infoPanel [data-vid="legend"]', '#infoStage']);
      await v.choose('#infoPanel [data-vid="legend"]', 'top');
      await v.wait(2000);
    },
    // 3 · Templates: from a 2 × 2 article figure to a 6 × 5 poster.
    async (v) => {
      await v.evaluate(`(() => { const d = document.querySelector('.info-templates'); if (d) d.open = true; return 1; })()`);
      await v.wait(500);
      await v.focus('.info-templates');
      await v.wait(1600);
      await v.focus('.info-templates .tpl-gallery:last-of-type');
      await v.wait(1400);
      await v.click('.info-templates .tpl-gallery:last-of-type .tpl-gallery__item:last-child .btn-primary');
      // The example's files load (a few seconds): until the sheet has its 30 panels.
      await v.focus('#infoStage');
      for (let k = 0; k < 40 && !(await v.evaluate(`/^30\\b/.test(document.querySelector('.info-stage__bar')?.textContent || '')`)); k++) await v.wait(300);
      await v.focus('#infoStage');
      await v.wait(1800);
    },
    // 4 · Title, authors, notes and logo.
    async (v) => {
      await v.evaluate(tagFields);
      await v.focusAll(['#infoPanel [data-vid="title"]', '#infoPanel .info-notes']);
      await v.click('#infoPanel [data-vid="title"]');
      await v.typeText('#infoPanel [data-vid="title"]', v.L(POSTER.title), { clear: true, cps: 22 });
      await v.evaluate(tagFields);
      await v.click('#infoPanel [data-vid="authors"]');
      await v.typeText('#infoPanel [data-vid="authors"]', v.L(POSTER.authors), { clear: true, cps: 22 });
      await v.click('#infoPanel .info-notes');
      await v.typeText('#infoPanel .info-notes', `\n${v.L(POSTER.note)}`, { cps: 22 });
      await v.setFile('#infoPanel input[type="file"]', 'assets/brand/vispectra-mark-512.png');
      await v.wait(900);
      await v.focus('#infoStage');
      await v.wait(2200);
    },
    // 5 · One vector PDF, ready to print.
    async (v) => {
      await v.focus(null);
      await v.wait(1200);
      await v.evaluate(`(() => { const b = [...document.querySelectorAll('#infoPanel .btn-primary')].find((x) => /\\((PDF|SVG|PNG|JPEG)\\)$/.test(x.textContent.trim()));
        if (b) b.dataset.vid = 'export'; return 1; })()`);
      await v.click('#infoPanel [data-vid="export"]');
      await v.wait(2500);
    },
  ],
};
