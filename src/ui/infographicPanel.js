// ============================================================
// UI — INFOGRAPHIC MODE: figures as panels, a poster, one export
// ============================================================
// Its own tab (mode "infographic"): on the left the panels, the layout,
// the poster and the export; in the centre the infographic as it will
// be exported (services/mosaic.js composeMosaic), redrawn on every
// change. In Figure mode a small block adds the figure on screen as a
// panel, or updates the panel being edited.
//
// A panel keeps the figure as it is exported (an SVG snapshot) and also
// its data file and its recipe (services/infographic.js panelRecipe):
// so it can be edited again (✎ opens it in Figure mode), all panels can
// be redrawn (after changing a sample's colour), and the infographic is
// saved as a YAML, or as a folder (.zip) with the YAML, the data and the
// logo, which opens again in Vispectra exactly as it was.
// Kept in the browser (IndexedDB), files included.
//
// DOM: #infoPanel (left, infographic mode), #infoStage (centre),
// #mosaicPanel (block in Figure mode).
// ============================================================

import { visionFilter, VISIONS } from '../util/vision.js';
import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { icon } from './icons.js';
import { getFontStack } from '../plot/renderer.js';
import { sizesPx } from '../plot/sizes.js';
import { exportarPlot, safeFileName, exportNotice, exportTilesPDF } from '../services/export.js';
import { defaultMosaic, composeMosaic, panelLetter, LETTER_STYLES, MOSAIC_LEGENDS } from '../services/mosaic.js';
import { infographicToConfig, scaleRecipeText } from '../services/infographic.js';
import { INFOGRAPHIC_TEMPLATES, applyTemplateLayout, sketchSvg } from '../services/infographicTemplates.js';
import { stringifyYAML } from '../services/yaml.js';
import { makeZip } from '../services/zip.js';
import { DPI_CHOICES, EXPORT_FORMATS, RASTER_FORMATS } from '../services/raster.js';
import {
  DEFAULT_PATTERN, groupFiles, panelTechniques, batchPlan, posterFor, pageFor, joinCurves, columnsToCSV,
  recipeForSample, recipeForComparison, batchToConfig,
} from '../services/sheets.js';
import { sampleForText } from '../services/samples.js';
import { h, downloadBlob, SVG_NS } from '../util/dom.js';
import { loadQrLib, qrMatrix, qrPath, PUBLIC_URL } from '../services/qr.js';
import { linkFor, cleanDoi } from '../services/link.js';
import { renderPage, resolvePage, pagePictureNames, tilePlan, pageFontStack } from '../services/page.js';
import { pageFontReady } from './pageFonts.js';
import { structureOf, drawPrims, loadChem } from '../chem/structures.js';
import { resultLabel } from './resultsPanel.js';
import { initPageEditor } from './pageEditor.js';
import { zenodoId } from '../services/remote.js';
import { packDoi, packManifest, packReadme } from '../services/pack.js';
import { sha256Hex } from '../services/expected.js';

// ── Storage: one record in IndexedDB (the key of the former mosaic) ──
const DB = 'vispectra', STORE = 'kv', KEY = 'mosaic';
function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function load() {
  try {
    const db = await idb();
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}
async function save(mosaic) {
  try {
    const db = await idb();
    // Plain copies; the data files (File/Blob) are stored as they are.
    const plain = { ...mosaic, panels: mosaic.panels.map((p) => ({ ...p })), poster: mosaic.poster ? { ...mosaic.poster } : null };
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(plain, KEY);
  } catch { /* private mode: the infographic lives until the page closes */ }
}

/** Text widths as the page draws them. */
/**
 * A molecule as SVG markup inside a w × h box (px), drawn by the notes' own
 * code (chem/structures.js). While the drawing library loads: a mark, and
 * the page is drawn again when it is ready; a SMILES it cannot read: null.
 */
function moleculeMarkup(smiles, w, hh, ink, fontStack) {
  const shape = structureOf(smiles, { ink });
  if (shape === null) {
    loadChem().then(() => window.dispatchEvent(new CustomEvent('vispectra:page-redraw'))).catch(() => {});
    return `<text x="${w / 2}" y="${hh / 2}" text-anchor="middle" font-size="12px" fill="#2f6fde">…</text>`;
  }
  if (shape.error) return null;
  const s = Math.min(w / shape.box.w, hh / shape.box.h, 3);
  const g = document.createElementNS(SVG_NS, 'g');
  drawPrims(g, shape, { s, x: (w - shape.box.w * s) / 2, y: (hh - shape.box.h * s) / 2, width: 1.2 * Math.max(1, s / 1.5), fontStack });
  return new XMLSerializer().serializeToString(g);
}

function makeMeasure(fontStack) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('style', 'position:absolute; left:-9999px; top:0; visibility:hidden');
  const text = document.createElementNS(SVG_NS, 'text');
  text.setAttribute('font-family', fontStack);
  svg.appendChild(text);
  document.body.appendChild(svg);
  const cache = new Map();
  const measure = (s, size) => {
    const key = `${size}|${s}`;
    if (!cache.has(key)) {
      text.setAttribute('font-size', `${size}px`);
      text.textContent = s;
      cache.set(key, text.getBBox().width);
    }
    return cache.get(key);
  };
  measure.done = () => svg.remove();
  return measure;
}

// ── Pictures: the logo ──
export const readDataURL = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(file);
});
const imageAspect = (href) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1);
  img.onerror = () => resolve(1);
  img.src = href;
});
const svgToPng = (href, w, aspect) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = Math.round(w / (aspect || 1));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    resolve(c.toDataURL('image/png'));
  };
  img.onerror = () => reject(new Error('logo'));
  img.src = href;
});
/**
 * A logo for the poster from a picture file: { name, src (as read), href
 * (an SVG becomes a 2400 px PNG: the PDF takes no SVG pictures), aspect }.
 */
/** A picture for a page block: { name, href, width, height } (pixels, for the dpi check). */
export async function pictureFromFile(file) {
  const src = await readDataURL(file);
  const dims = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve([img.naturalWidth || 0, img.naturalHeight || 0]);
    img.onerror = () => resolve([0, 0]);
    img.src = src;
  });
  const svg = /^data:image\/svg/i.test(src);
  // An SVG drawing has no pixels of its own: it prints sharp at any size.
  const href = svg ? await svgToPng(src, 2400, dims[0] && dims[1] ? dims[0] / dims[1] : 1).catch(() => src) : src;
  return { name: file.name, src, href, width: svg ? 0 : dims[0], height: svg ? 0 : dims[1], aspect: dims[0] && dims[1] ? dims[0] / dims[1] : 0 };
}

export async function logoFromFile(file) {
  const src = await readDataURL(file);
  const aspect = await imageAspect(src);
  const href = /^data:image\/svg/i.test(src) ? await svgToPng(src, 2400, aspect).catch(() => src) : src;
  return { name: file.name, src, href, aspect };
}
const dataUrlBytes = (url) => {
  const [head, body = ''] = String(url).split(',');
  if (/;base64/i.test(head)) return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return new TextEncoder().encode(decodeURIComponent(body));
};
const asciiName = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || 'infografia';

const emptyPoster = () => ({ title: '', subtitle: '', authors: '', notes: [], footer: '', logo: null, accent: '#1f4e79', background: '#ffffff', padding: 40 });

/**
 * @param {{
 *   capture: () => Promise<object|null>,   the figure on screen as a panel
 *   hasFigure: () => boolean,
 *   setStatus: Function,
 *   openPanel: (panel) => Promise<boolean>,  reopen a panel's file with its recipe (Figure mode)
 *   rebuild: (panel) => Promise<object|null>, the panel drawn again from its file and recipe
 *   projectConfig: () => object|null,       the samples (projectToConfig)
 *   goTo: (mode) => void,
 *   buildPanel: (file, recipe, source) => Promise<object|null>, a panel from a file (batches)
 *   readCurve: (file, recipe, source) => Promise<{x, y, xName}|null>, the first curve of a file as read
 *   ensureSamples: (ids) => number,  samples of a batch added to the project (how many were new)
 * }} hooks
 */
export function initInfographicPanel(hooks = {}) {
  const { share = () => {}, capture, tryTemplate = async () => {}, hasFigure = () => true, setStatus = () => {}, openPanel = async () => false, rebuild = async () => null, projectConfig = () => null, goTo = () => {}, packDialog = (make) => make(''), buildPanel = async () => null, readCurve = async () => null, ensureSamples = () => 0 } = hooks;
  const side = document.getElementById('infoPanel');
  const stage = document.getElementById('infoStage');
  const block = document.getElementById('mosaicPanel');
  const defaultBatch = () => ({ pattern: DEFAULT_PATTERN, sheets: true, comparison: true });
  let mosaic = { ...defaultMosaic(), name: '', print: { format: 'pdf', dpi: 300, widthCm: null }, poster: null, posterOn: false, batch: defaultBatch() };
  let batchFiles = [];  // the files of the next batch (not kept)
  let editing = null;   // index of the panel open in Figure mode
  let busy = false;
  let timer = null;
  // The molecule library came in: the page's structures can be drawn.
  window.addEventListener('vispectra:page-redraw', () => { if (mosaic.posterOn && mosaic.page) render(); });
  const pageEditor = initPageEditor({
    scalePanelText: (which, factor) => scalePanelText(which, factor),
    panelsFont: (font) => panelsInFont(font),
    get: () => mosaic,
    changed: () => changed(),
    typed: () => typed(),
    redraw: () => renderStage(),
    sizeNow: () => { const r = compose(true, { ...mosaic, page: null }); return { width: r.width, height: r.height }; },
    pictureFromFile,
    needQr: () => needQr(),
    letter: (k) => letter(k),
  });
  load().then((m) => { if (m?.panels) { mosaic = { ...mosaic, ...m, print: { ...mosaic.print, ...(m.print || {}) }, batch: { ...defaultBatch(), ...(m.batch || {}) } }; needQr(); render(); } });

  const letter = (k) => panelLetter(k, mosaic.letters === 'none' ? '(a)' : mosaic.letters);
  const changed = ({ side: redrawSide = true } = {}) => {
    save(mosaic);
    if (redrawSide) render(); else { renderBlock(); renderStage(); }
  };
  // Typing: the preview follows after a pause.
  const typed = () => { clearTimeout(timer); timer = setTimeout(() => changed({ side: false }), 250); };

  /** The sample of the infographic on screen (for {sample} in its poster). */
  function ownSample() {
    const id = mosaic.panels.find((p) => p.samples?.length)?.samples[0];
    if (id) return sampleOf(id).name;
    const g = groupFiles(mosaic.panels.map((p) => p.fileName || ''), mosaic.batch?.pattern || DEFAULT_PATTERN);
    return g.samples.length === 1 ? sampleOf(g.samples[0]).name : null;
  }

  // The QR of the data's deposit, for the poster's foot (once its encoder is in).
  let qrLib = null;
  const qrFor = (dep) => {
    if (!dep || !qrLib) return null;
    const url = linkFor(PUBLIC_URL, dep);
    return { ...qrPath(qrMatrix(qrLib, url), 4), caption: dep.doi ? `doi:${dep.doi}` : t('info_qr_caption') };
  };
  const needQr = () => {
    const pageQr = mosaic.page?.blocks?.some((b) => b.type === 'qr');
    if (qrLib || (!mosaic.deposit && !pageQr)) return;
    loadQrLib().then((lib) => { qrLib = lib; render(); }).catch(() => {});
  };

  // The page of blocks (services/page.js): drawn over the panels, the mosaic and the pictures.
  let lastPage = null;
  function composePage(m, { editing = false } = {}) {
    const fontStack = getFontStack(state.graphConfig.fontFamily);
    const measure = makeMeasure(fontStack);
    // The page's text measured in the page's own font (the panels keep theirs).
    const pageFont = resolvePage(m.page).theme.font;
    const pageMeasure = makeMeasure(pageFontStack(pageFont));
    try {
      const plain = composeMosaic(m, { measure, fontStack, legendSize: legendPx(m) });
      // On screen, {sample} is the sample of these panels (as in the simple poster).
      const own = m === mosaic ? ownSample() : null;
      // A page whose height is free (a journal figure): as tall as the mosaic needs.
      const P = resolvePage(own ? pageFor(m.page, own) : m.page);
      const contentHeight = P.height ? null : P.margin[0] + P.margin[2] + (P.width - P.margin[1] - P.margin[3]) * (plain.height / Math.max(1, plain.width));
      const r = renderPage(P, {
        contentHeight,
        panels: m.panels.map((p) => p.svg),
        panelResults: m.panels.map((p) => p.results || []),
        panelTables: m.panels.map((p) => p.tables || []),
        // Panels whose data file is newer than their drawing.
        stalePanels: m.panels.map((p, k) => (p.capturedAt && p.file?.lastModified > p.capturedAt ? k : -1)).filter((k) => k >= 0),
        label: (key) => resultLabel(key),
        moreRows: (n) => t('page_table_more', { n }),
        mosaic: plain.svg,
        images: m.pictures || {},
        qr: qrLib ? (url) => qrPath(qrMatrix(qrLib, url), 4) : null,
        measure: pageMeasure,
        structure: (smiles, w, hh, ink) => moleculeMarkup(smiles, w, hh, ink, pageFontStack(pageFont)),
        baseline: editing && pageEditor.baseline(),
        editing,
      });
      if (m === mosaic) lastPage = r;
      return r;
    } finally { measure.done(); pageMeasure.done(); }
  }

  function compose(withPoster = mosaic.posterOn, m = mosaic, opts = {}) {
    if (withPoster && m.page) return composePage(m, opts);
    const fontStack = getFontStack(state.graphConfig.fontFamily);
    const measure = makeMeasure(fontStack);
    let poster = withPoster && m.poster ? m.poster : null;
    if (poster && m === mosaic) { const own = ownSample(); if (own) poster = posterFor(poster, own); }
    if (poster) poster = { ...poster, qr: poster.qr ? qrFor(m.deposit || mosaic.deposit) : null };
    try {
      return composeMosaic(m, {
        measure, fontStack, legendSize: legendPx(m),
        poster,
      });
    } finally { measure.done(); }
  }

  async function add(replaceAt = null) {
    if (busy) return;
    busy = true;
    try {
      const panel = await capture();
      if (!panel) return;
      if (replaceAt !== null && mosaic.panels[replaceAt]) mosaic.panels[replaceAt] = { ...panel, span: mosaic.panels[replaceAt].span || 1 };
      else mosaic.panels.push({ ...panel, span: 1 });
      if (replaceAt !== null) editing = null;
      changed();
      setStatus(replaceAt !== null ? 'info_updated' : 'mosaic_added', { n: mosaic.panels.length, letter: letter(replaceAt ?? 0) }, { kind: 'ok' });
    } finally { busy = false; }
  }

  async function edit(k) {
    const p = mosaic.panels[k];
    if (!p?.file || !p.recipe) { setStatus('info_no_file', { letter: letter(k) }, { kind: 'warn' }); return; }
    editing = k;
    render();
    const ok = await openPanel(p);
    if (!ok) { editing = null; render(); return; }
    renderBlock();
    setStatus('info_editing', { letter: letter(k) }, { kind: 'ok' });
  }

  /** The shared legend's size (px): as its panels' legends (the largest), else the figure on screen's. */
  const legendPx = (m) => {
    const own = m.panels.map((p) => p.recipe?.graph?.sizes).filter(Boolean).map((sz) => sizesPx(sz).legend);
    return own.length ? Math.max(...own) : sizesPx(state.graphConfig.sizes).legend;
  };

  /**
   * The panels' text, larger by `factor`, so it reads at the size the page
   * prints them: each panel drawn again from its file with its recipe's
   * sizes (pt) multiplied, within their limits. which: 'all' or indices.
   */
  async function scalePanelText(which, factor) {
    if (busy || !(factor > 1)) return 0;
    busy = true;
    let n = 0, skipped = 0, total = 1;
    try {
      const ks = which === 'all' ? mosaic.panels.map((_, k) => k) : (which || []).filter((k) => mosaic.panels[k]);
      const still = () => (composePage(mosaic).problems || []).filter((q) => q.code === 'PAGE_PANEL_TEXT_SMALL' && q.fix && JSON.stringify(q.fix.panels) === JSON.stringify(which));
      // Larger text makes the panels' layout grow, and the page then shrinks
      // them a little: a second round, when the first falls short.
      for (let round = 0; round < 2 && factor > 1.01; round++) {
        n = 0; skipped = 0;
        for (const k of ks) {
          const p = mosaic.panels[k];
          if (!p.file || !p.recipe) { skipped++; continue; }
          setStatus('info_rebuilding', { n: k + 1, total: mosaic.panels.length });
          const fresh = await rebuild({ ...p, recipe: scaleRecipeText(p.recipe, factor) });
          if (fresh) { mosaic.panels[k] = { ...fresh, span: p.span || 1 }; n++; }
        }
        // The mosaic's letters, (a) (b)…, with them.
        if (which === 'all' && n) mosaic.letterSize = Math.min(120, Math.round((mosaic.letterSize || 16) * factor));
        total *= factor;
        if (!n) break;
        factor = still()[0]?.fix?.panelText || 1;
      }
      editing = null;
      changed();
      goTo('infographic');
      setStatus(skipped ? 'info_text_scaled_some' : 'info_text_scaled', { n, skipped, factor: Math.round(total * 100) / 100 }, { kind: skipped ? 'warn' : 'ok' });
    } finally { busy = false; }
    return n;
  }

  /** The panels drawn again in the page's font family (Computer Modern, a serif or a sans-serif). */
  async function panelsInFont(pageFont) {
    if (busy) return;
    const family = pageFont === 'cm' ? 'cm' : pageFont === 'serif' || pageFont === 'times' ? 'serif' : 'sans';
    busy = true;
    let n = 0;
    try {
      for (let k = 0; k < mosaic.panels.length; k++) {
        const p = mosaic.panels[k];
        if (!p.file || !p.recipe) continue;
        setStatus('info_rebuilding', { n: k + 1, total: mosaic.panels.length });
        const fresh = await rebuild({ ...p, recipe: { ...p.recipe, graph: { ...(p.recipe.graph || {}), fontFamily: family } } });
        if (fresh) { mosaic.panels[k] = { ...fresh, span: p.span || 1 }; n++; }
      }
      editing = null;
      changed();
      goTo('infographic');
      setStatus('info_panels_font_done', { n, font: t(`page_font_${pageFont}`) }, { kind: 'ok' });
    } finally { busy = false; }
  }

  async function rebuildAll() {
    if (busy) return;
    busy = true;
    try {
      let n = 0;
      for (let k = 0; k < mosaic.panels.length; k++) {
        const p = mosaic.panels[k];
        if (!p.file || !p.recipe) continue;
        setStatus('info_rebuilding', { n: k + 1, total: mosaic.panels.length });
        const fresh = await rebuild(p);
        if (fresh) { mosaic.panels[k] = { ...fresh, span: p.span || 1 }; n++; }
      }
      editing = null;
      changed();
      goTo('infographic');
      setStatus('info_rebuilt', { n }, { kind: 'ok' });
    } finally { busy = false; }
  }

  async function exportNow(opts = {}, m = mosaic) {
    if (!m.panels.length) return;
    if (m.page && (opts.poster ?? mosaic.posterOn)) await pageFontReady(resolvePage(m.page).theme.font);
    const fmt = opts.format || mosaic.print.format;
    const { svg } = compose(opts.poster ?? mosaic.posterOn, m);
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const el = document.importNode(doc.documentElement, true);
    el.setAttribute('style', 'position:absolute; left:-99999px; top:0');
    document.body.appendChild(el);
    try {
      const transparent = opts.transparent ?? false;
      const base = opts.name || `${(mosaic.name || state.project?.name || 'vispectra').trim()}${(opts.poster ?? mosaic.posterOn) ? `_${t('info_poster_suffix')}` : ''}`;
      const name = safeFileName(base.replace(/\s+/g, '_'));
      const result = await exportarPlot(el, fmt, { transparent, name, dpi: opts.dpi ?? mosaic.print.dpi, widthCm: opts.widthCm ?? mosaic.print.widthCm, sink: opts.sink });
      const notice = opts.sink ? null : exportNotice(result);
      if (notice) setStatus(notice.key, notice.params, { kind: notice.kind });
    } catch (err) {
      console.error('Infographic export failed:', err);
      setStatus('status_error', { message: `${t('export_failed')}: ${err.message}` }, { kind: 'error' });
    } finally { el.remove(); }
  }

  /** Each panel as its own file, in the chosen format, in one .zip (a, b, … and its data file's name). */
  async function exportPanels() {
    const fmt = mosaic.print.format;
    const folder = asciiName(`${mosaic.name || 'infografia'}_${t('info_panels_suffix')}`);
    const entries = [];
    try {
      for (let k = 0; k < mosaic.panels.length; k++) {
        const p = mosaic.panels[k];
        const doc = new DOMParser().parseFromString(p.svg, 'image/svg+xml');
        const el = document.importNode(doc.documentElement, true);
        el.setAttribute('style', 'position:absolute; left:-99999px; top:0');
        document.body.appendChild(el);
        const name = safeFileName(`${letter(k).replace(/[()]/g, '')}_${(p.fileName || p.name || `panel_${k + 1}`).replace(/\.[^.]+$/, '')}`.replace(/\s+/g, '_'));
        try {
          await exportarPlot(el, fmt, { name, dpi: mosaic.print.dpi, widthCm: mosaic.print.widthCm, sink: (bytes, fileName) => entries.push({ name: `${folder}/${fileName}`, bytes }) });
        } finally { el.remove(); }
      }
      downloadBlob(makeZip(entries), `${folder}.zip`, 'application/zip');
      setStatus('info_panels_done', { n: entries.length, format: fmt.toUpperCase(), name: `${folder}.zip` }, { kind: 'ok' });
    } catch (err) {
      console.error('Panels export failed:', err);
      setStatus('status_error', { message: `${t('export_failed')}: ${err.message}` }, { kind: 'error' });
    }
  }

  /** A small PNG of what is exported (1200 px wide), for a conference site or a repository. */
  function exportThumbnail() {
    const px = 1200;
    return exportNow({ format: 'png', dpi: 96, widthCm: (px / 96) * 2.54, name: safeFileName(`${(mosaic.name || 'vispectra').trim()}_${t('info_thumb_suffix')}`.replace(/\s+/g, '_')) });
  }

  /** A designed page on A4 or Letter sheets, to tape together (one PDF). */
  async function exportTiles(sheetKind) {
    if (!mosaic.page) return;
    await pageFontReady(resolvePage(mosaic.page).theme.font);
    const r = composePage(mosaic);
    const plan = tilePlan(r.width / (96 / 25.4) - 2 * r.offset, r.height / (96 / 25.4) - 2 * r.offset, { sheet: sheetKind });
    const doc = new DOMParser().parseFromString(r.svg, 'image/svg+xml');
    const el = document.importNode(doc.documentElement, true);
    el.setAttribute('style', 'position:absolute; left:-99999px; top:0');
    document.body.appendChild(el);
    try {
      setStatus('info_tiles_making', { n: plan.tiles.length });
      const name = safeFileName(`${(mosaic.name || 'vispectra').trim()}_${t('info_tiles_suffix')}_${sheetKind}`.replace(/\s+/g, '_'));
      const res = await exportTilesPDF(el, plan, { name, offset: r.offset, say: { sheet: (label, n, total) => t('info_tiles_label', { label, n, total, cols: plan.cols, rows: plan.rows }) } });
      setStatus('info_tiles_done', { n: res.sheets, cols: plan.cols, rows: plan.rows, sheet: sheetKind === 'letter' ? 'Letter' : 'A4' }, { kind: 'ok' });
    } catch (err) {
      console.error('Tiles export failed:', err);
      setStatus('status_error', { message: `${t('export_failed')}: ${err.message}` }, { kind: 'error' });
    } finally { el.remove(); }
  }

  function yamlText() {
    const { config, skipped } = infographicToConfig(mosaic, { project: projectConfig() });
    if (skipped.length) setStatus('info_yaml_skipped', { letters: skipped.map(letter).join(', ') }, { kind: 'warn' });
    return `# ${t('info_yaml_header')}\n${stringifyYAML(config)}\n`;
  }
  function saveYaml() {
    downloadBlob(yamlText(), `${asciiName(mosaic.name || 'infografia')}.yaml`, 'application/x-yaml;charset=utf-8');
  }
  async function saveFolder() {
    const folder = asciiName(mosaic.name || 'infografia');
    const files = [{ name: `${folder}/${folder}.yaml`, bytes: yamlText() }, ...(await folderFiles(folder))];
    downloadBlob(makeZip(files), `${folder}.zip`, 'application/zip');
    setStatus('info_folder_saved', { name: `${folder}.zip`, n: files.length - 1 }, { kind: 'ok' });
  }

  /**
   * The infographic as a deposit (services/pack.js): its YAML (with
   * `source: {doi}` when given), its data and pictures, the poster as
   * SVG, MANIFEST.sha256 and a README. Opened again, or from its DOI, it
   * makes the same infographic.
   */
  async function packShare(doiText) {
    try {
      const doi = packDoi(doiText);
      if (String(doiText || '').trim() && !doi) setStatus('pack_doi_ignored', { doi: String(doiText).trim() }, { kind: 'warn' });
      const folder = asciiName(mosaic.name || 'infografia');
      const { config, skipped } = infographicToConfig(mosaic, { project: projectConfig() });
      if (skipped.length) setStatus('info_yaml_skipped', { letters: skipped.map(letter).join(', ') }, { kind: 'warn' });
      if (doi) config.source = { doi };
      const enc = new TextEncoder();
      const main = `${folder}.yaml`;
      const items = [{ name: main, bytes: enc.encode(`# ${t('info_yaml_header')}\n${stringifyYAML(config)}\n`) }];
      const data = (await folderFiles(folder)).map((f) => ({ name: f.name.slice(folder.length + 1), bytes: f.bytes }));
      items.push(...data);
      const figures = [];
      await exportNow({ format: 'svg', poster: mosaic.posterOn, name: `${folder}_${t('info_poster_suffix')}`, sink: (bytes, fileName) => { figures.push(fileName); items.push({ name: fileName, bytes: typeof bytes === 'string' ? enc.encode(bytes) : bytes }); } });
      const sums = [];
      for (const it of items) sums.push({ name: it.name, sha256: await sha256Hex(it.bytes) });
      const name = mosaic.name || folder;
      const entries = [
        ...items.map((it) => ({ name: `${folder}/${it.name}`, bytes: it.bytes })),
        { name: `${folder}/MANIFEST.sha256`, bytes: packManifest(sums) },
        { name: `${folder}/README.txt`, bytes: packReadme({ name, files: data.map((d) => ({ name: d.name })), doi, base: PUBLIC_URL, kind: 'poster', main, figures, manifest: true }, t) },
      ];
      downloadBlob(makeZip(entries), `${folder}.zip`, 'application/zip');
      setStatus('pack_poster_done', { zip: `${folder}.zip`, n: data.length }, { kind: 'ok' });
    } catch (err) {
      console.error('Package failed:', err);
      setStatus('status_error', { message: err.message }, { kind: 'error' });
    }
  }

  /** The panels' data files, the logo and the page's pictures, under the folder, as they were read. */
  async function folderFiles(folder) {
    const files = [];
    const seen = new Set();
    for (const p of mosaic.panels) {
      if (!p.file || !p.fileName || seen.has(p.fileName)) continue;
      seen.add(p.fileName);
      files.push({ name: `${folder}/${p.fileName}`, bytes: new Uint8Array(await p.file.arrayBuffer()) });
    }
    const logo = mosaic.poster?.logo;
    if (logo?.name && logo.src && !seen.has(logo.name)) { files.push({ name: `${folder}/${logo.name}`, bytes: dataUrlBytes(logo.src) }); seen.add(logo.name); }
    // The page's pictures and logos, as they were read, by the names its YAML uses.
    for (const n of mosaic.page ? pagePictureNames(mosaic.page) : []) {
      const pic = mosaic.pictures?.[n];
      if (!seen.has(n) && (pic?.src || pic?.href)) { files.push({ name: `${folder}/${n}`, bytes: dataUrlBytes(pic.src || pic.href) }); seen.add(n); }
    }
    return files;
  }


  // ── Batch: this infographic for every sample (services/sheets.js) ──
  /** A sample of the files as the project knows it: { id, name }. */
  function sampleOf(s) {
    const list = state.project?.samples || [];
    const low = String(s).toLowerCase();
    const hit = list.find((x) => String(x.id).toLowerCase() === low)
      || list.find((x) => String(x.name || '').toLowerCase() === low)
      || list.find((x) => x.id === sampleForText(state.project, s));
    return { id: hit?.id || s, name: hit?.name || s };
  }

  /**
   * Makes the sheets of a batch into one .zip:
   *   template   [{ recipe, span, technique }] (the panels, or a YAML's)
   *   techniques the technique of each template panel
   *   files      the data files of every sample
   *   layout     the mosaic options; poster: with {sample} in its texts
   *   outputs    [{ name, format, poster, dpi, widthCm, transparent }]
   * Returns { sheets, comparison, missing, firstSheet } or null.
   */
  /** The files by sample and technique; samples in the project's order. */
  function grouped(names, pattern) {
    const group = groupFiles(names, pattern);
    const order = (state.project?.samples || []).map((x) => x.id);
    const rank = (s) => { const i = order.indexOf(sampleOf(s).id); return i < 0 ? order.length : i; };
    group.samples.sort((a, b) => rank(a) - rank(b));
    return group;
  }

  async function runSheets({ template, techniques, files, pattern, sheets = true, comparison = true, layout = mosaic, poster = mosaic.poster, outputs, name }) {
    const group = grouped(files.map((f) => f.name), pattern);
    if (group.error) { setStatus('info_batch_err_pattern', {}, { kind: 'error' }); return null; }
    if (!group.samples.length) { setStatus('info_batch_err_nothing', {}, { kind: 'error' }); return null; }
    if (techniques.some((tech) => !tech)) { setStatus('info_batch_err_technique', {}, { kind: 'error' }); return null; }
    // Every sample in the project: the same colour and marker on every
    // sheet and in the comparison.
    ensureSamples(group.samples.filter((s) => !(state.project?.samples || []).some((x) => x.id === sampleOf(s).id)));
    const plan = batchPlan(group, techniques);
    const base = asciiName(name || mosaic.name || 'vispectra');
    const folder = `${base}_${t('info_batch_suffix')}`;
    const entries = [];
    const sink = (bytes, fileName) => entries.push({ name: `${folder}/${fileName}`, bytes });
    const at = (k) => panelLetter(k, layout.letters === 'none' ? '(a)' : layout.letters);
    // A designed page is every sheet's master: the same page, {sample} filled in.
    const sheetOf = (panels, title) => ({ ...defaultMosaic(), ...layout, panels, poster: posterFor(poster, title), page: pageFor(layout.page ?? mosaic.page ?? null, title), pictures: layout.pictures || mosaic.pictures || {} });
    const missing = [];
    let firstSheet = null;
    let made = 0;
    const exportSheet = async (m, suffix) => {
      for (const o of outputs) {
        await exportNow({ ...o, name: `${asciiName(o.name || base)}_${suffix}`, sink }, m);
      }
    };
    if (sheets) {
      for (let i = 0; i < plan.sheets.length; i++) {
        const { sample, files: idx } = plan.sheets[i];
        const smp = sampleOf(sample);
        const panels = [];
        for (let k = 0; k < template.length; k++) {
          if (idx[k] === null) { missing.push(`${sample}: ${techniques[k]}`); continue; }
          setStatus('info_batch_progress', { sample: smp.name, n: i + 1, total: plan.sheets.length, letter: at(k) });
          const panel = await buildPanel(files[idx[k]], recipeForSample(template[k].recipe), `${name || ''} · ${sample}`);
          if (!panel) { missing.push(`${sample}: ${files[idx[k]].name}`); continue; }
          panels.push({ ...panel, span: template[k].span || 1, technique: techniques[k] });
        }
        if (!panels.length) continue;
        const m = sheetOf(panels, smp.name);
        await exportSheet(m, asciiName(sample));
        firstSheet ||= m;
        made++;
      }
    }
    let compared = false;
    if (comparison) {
      const panels = [];
      for (let k = 0; k < template.length; k++) {
        const samples = plan.comparison[k];
        if (!samples.length) continue;
        setStatus('info_batch_progress_comp', { letter: at(k) });
        const curves = [];
        let xName = 'x';
        for (const s of samples) {
          const c = await readCurve(files[group.grid[s][techniques[k]]], recipeForSample(template[k].recipe), `${name || ''} · ${s}`);
          if (!c) { missing.push(`${s}: ${techniques[k]}`); continue; }
          xName = c.xName || xName;
          curves.push({ label: sampleOf(s).id, x: c.x, y: c.y });
        }
        if (!curves.length) continue;
        const { columns } = joinCurves(curves);
        const csv = columnsToCSV([xName, ...curves.map((c) => c.label)], columns);
        const fileName = `${t('info_batch_comparison')}_${asciiName(techniques[k])}.csv`;
        entries.push({ name: `${folder}/${t('info_batch_data')}/${fileName}`, bytes: csv });
        const file = new File([csv], fileName, { type: 'text/csv' });
        const panel = await buildPanel(file, recipeForComparison(template[k].recipe, curves.length), `${name || ''} · ${t('info_batch_comparison')}`);
        if (panel) panels.push({ ...panel, span: template[k].span || 1, technique: techniques[k] });
      }
      if (panels.length) {
        await exportSheet(sheetOf(panels, group.samples.map((s) => sampleOf(s).name).join(', ')), t('info_batch_comparison'));
        compared = true;
      }
    }
    if (!entries.length) { setStatus('info_batch_err_nothing', {}, { kind: 'error' }); return null; }
    downloadBlob(makeZip(entries), `${folder}.zip`, 'application/zip');
    const note = missing.length ? ` ${t('info_batch_missing', { list: missing.join('; ') })}` : '';
    setStatus('info_batch_done', { sheets: made, comparison: compared ? t('info_batch_with_comparison') : '', name: `${folder}.zip`, note }, { kind: missing.length ? 'warn' : 'ok' });
    return { sheets: made, comparison: compared, missing, firstSheet };
  }

  /** The technique of each panel for the files chosen. */
  const currentTechniques = () => {
    const group = grouped(batchFiles.map((f) => f.name), mosaic.batch.pattern);
    return { group, techniques: panelTechniques(mosaic.panels, mosaic.batch.pattern, group.techniques) };
  };

  async function runBatchHere() {
    if (busy) return;
    busy = true;
    try {
      const { techniques } = currentTechniques();
      const pr = mosaic.print;
      await runSheets({
        template: mosaic.panels, techniques, files: batchFiles, pattern: mosaic.batch.pattern,
        sheets: mosaic.batch.sheets, comparison: mosaic.batch.comparison,
        outputs: [{ format: pr.format, poster: mosaic.posterOn && !!mosaic.poster, dpi: pr.dpi, widthCm: pr.widthCm }],
        name: mosaic.name || state.project?.name || 'vispectra',
      });
      goTo('infographic');
    } catch (err) {
      console.error('Batch failed:', err);
      setStatus('status_error', { message: err.message }, { kind: 'error' });
    } finally { busy = false; renderSide(); }
  }

  function saveBatchYaml() {
    const { techniques } = currentTechniques();
    const { config, missing } = batchToConfig(mosaic, { project: projectConfig(), pattern: mosaic.batch.pattern, techniques, sheets: mosaic.batch.sheets, comparison: mosaic.batch.comparison });
    if (missing.length) { setStatus('info_batch_err_technique', {}, { kind: 'error' }); return; }
    downloadBlob(`# ${t('info_batch_yaml_header')}\n${stringifyYAML(config)}\n`, `${asciiName(mosaic.name || 'infografia')}_${t('info_batch_suffix')}.yaml`, 'application/x-yaml;charset=utf-8');
  }

  // ── Controls ──
  const select = (options, value, onChange, label = (v) => v) => {
    const el = h('select', {}, ...options.map((o) => h('option', { value: String(o) }, label(o))));
    el.value = String(value);
    el.addEventListener('change', () => onChange(el.value));
    return el;
  };
  const row = (label, control) => h('label', { class: 'samples-panel__row' }, h('span', {}, t(label)), control);
  const heading = (key) => h('div', { class: 'info-heading' }, t(key));
  const text = (value, onInput, attrs = {}) => {
    const el = h('input', { type: 'text', value: value || '', ...attrs });
    el.addEventListener('input', () => { onInput(el.value); typed(); });
    return el;
  };

  function panelsSection() {
    const out = [heading('info_panels')];
    if (!mosaic.panels.length) out.push(h('div', { class: 'sci-empty' }, t('info_empty_side')));
    const list = h('ol', { class: 'mosaic-list' });
    mosaic.panels.forEach((p, k) => {
      const move = (d) => { const j = k + d; [mosaic.panels[k], mosaic.panels[j]] = [mosaic.panels[j], mosaic.panels[k]]; if (editing === k) editing = j; else if (editing === j) editing = k; changed(); };
      const thumb = h('img', { class: 'mosaic-thumb', alt: '', src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.svgBare || p.svg)}` });
      list.append(h('li', { class: `mosaic-item${editing === k ? ' is-editing' : ''}` },
        h('span', { class: 'mosaic-item__letter' }, letter(k)),
        thumb,
        h('span', { class: 'mosaic-item__name', title: p.fileName || p.name }, p.fileName || p.name || '—'),
        h('span', { class: 'mosaic-item__tools' },
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_up'), 'aria-label': t('mosaic_up'), disabled: k === 0, onclick: () => move(-1) }, icon('up')),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_down'), 'aria-label': t('mosaic_down'), disabled: k === mosaic.panels.length - 1, onclick: () => move(1) }, icon('down')),
          h('button', { type: 'button', class: `sci-btn-icon${(p.span || 1) > 1 ? ' is-on' : ''}`, title: t('info_wide'), 'aria-label': t('info_wide'), 'aria-pressed': String((p.span || 1) > 1), onclick: () => { p.span = (p.span || 1) > 1 ? 1 : 99; changed(); } }, icon('wide')),
          h('button', { type: 'button', class: 'sci-btn-icon', title: p.file ? t('info_edit') : t('info_no_file', { letter: letter(k) }), 'aria-label': t('info_edit'), disabled: !p.file, onclick: () => edit(k) }, icon('edit')),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => { mosaic.panels.splice(k, 1); if (editing === k) editing = null; changed(); } }, icon('close')))));
    });
    if (mosaic.panels.length) out.push(list);
    out.push(h('div', { class: 'samples-panel__actions' },
      h('button', { type: 'button', class: 'btn-secondary', disabled: !hasFigure(), title: hasFigure() ? '' : t('mosaic_no_figure'), onclick: () => add() }, t('info_add_current')),
      h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.some((p) => p.file && p.recipe), title: t('info_rebuild_help'), onclick: rebuildAll }, t('info_rebuild')),
      h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.length, onclick: () => {
        if (!confirm(t('mosaic_clear_confirm'))) return;
        mosaic.panels = []; editing = null; changed();
      } }, t('mosaic_clear'))));
    return out;
  }

  function layoutSection() {
    const set = (key, parse = (v) => v) => (v) => { mosaic[key] = parse(v); changed(); };
    return [
      heading('info_layout'),
      row('mosaic_columns', select([1, 2, 3, 4], mosaic.columns, set('columns', Number))),
      row('mosaic_letters', select(LETTER_STYLES, mosaic.letters, set('letters'), (v) => (v === 'none' ? t('mosaic_letters_none') : `${panelLetter(0, v)} ${panelLetter(1, v)}…`))),
      row('mosaic_letter_position', select(['outside', 'inside'], mosaic.letterPosition, set('letterPosition'), (v) => t(`mosaic_letter_${v}`))),
      row('mosaic_legend', select(MOSAIC_LEGENDS, mosaic.legend, set('legend'), (v) => t(`mosaic_legend_${v}`))),
      row('mosaic_gap', select([...new Set([0, 8, 16, 24, 32, 48, mosaic.gap])].sort((x, y) => x - y), mosaic.gap, set('gap', Number), (v) => `${v} px`)),
    ];
  }

  function posterSection() {
    const on = h('input', { type: 'checkbox' });
    on.checked = !!mosaic.posterOn;
    on.addEventListener('change', () => {
      mosaic.posterOn = on.checked;
      if (on.checked && !mosaic.poster) mosaic.poster = emptyPoster();
      changed();
    });
    const out = [heading('info_poster'), h('label', { class: 'samples-panel__row' }, h('span', {}, t('info_poster_on')), on)];
    if (!mosaic.posterOn) return out;
    // Designed as blocks on a page: its own editor (ui/pageEditor.js).
    if (mosaic.page) return [...out, ...pageEditor.side()];
    out.push(h('div', { class: 'samples-panel__actions' },
      h('button', { type: 'button', class: 'btn-secondary', title: t('page_convert_help'), onclick: () => pageEditor.convert() }, t('page_convert'))));
    const ps = mosaic.poster;
    const notes = h('textarea', { rows: '5', class: 'info-notes', placeholder: t('info_notes_placeholder') });
    notes.value = (ps.notes || []).join('\n');
    notes.addEventListener('input', () => { ps.notes = notes.value.split('\n').map((s) => s.trim()).filter(Boolean); typed(); });
    const accent = h('input', { type: 'color', value: ps.accent || '#1f4e79' });
    accent.addEventListener('input', () => { ps.accent = accent.value; typed(); });
    const logoInput = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/svg+xml,image/webp', hidden: true });
    logoInput.addEventListener('change', async () => {
      const f = logoInput.files?.[0];
      if (!f) return;
      ps.logo = await logoFromFile(f);
      changed();
    });
    out.push(
      row('info_title', text(ps.title, (v) => { ps.title = v; })),
      row('info_subtitle', text(ps.subtitle, (v) => { ps.subtitle = v; })),
      row('info_authors', text(ps.authors, (v) => { ps.authors = v; })),
      h('div', { class: 'info-field' }, h('span', {}, t('info_notes')), notes),
      row('info_footer', text(ps.footer, (v) => { ps.footer = v; })),
      row('info_accent', accent),
      row('info_deposit', text(mosaic.deposit?.doi || '', (v) => {
        const d = cleanDoi(v);
        mosaic.deposit = zenodoId(d) ? { doi: d } : null;
        needQr();
      }, { placeholder: '10.5281/zenodo.…', spellcheck: 'false' })),
      (() => {
        const q = h('input', { type: 'checkbox' });
        q.checked = !!ps.qr;
        q.disabled = !mosaic.deposit;
        q.addEventListener('change', () => { ps.qr = q.checked; needQr(); changed(); });
        return h('label', { class: 'samples-panel__row', title: t('info_qr_help') }, h('span', {}, t('info_qr')), q);
      })(),
      h('div', { class: 'samples-panel__row' }, h('span', {}, t('info_logo')),
        h('span', { class: 'info-logo' },
          ps.logo ? h('img', { src: ps.logo.href, alt: '', class: 'info-logo__img', title: ps.logo.name }) : null,
          h('button', { type: 'button', class: 'btn-secondary', onclick: () => logoInput.click() }, ps.logo ? t('info_logo_change') : t('info_logo_choose')),
          ps.logo ? h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => { ps.logo = null; changed(); } }, icon('close')) : null,
          logoInput)),
      h('div', { class: 'sci-note' }, t('info_text_help')));
    return out;
  }

  function exportSection() {
    const pr = mosaic.print;
    const raster = RASTER_FORMATS.includes(pr.format);
    const width = h('input', { type: 'number', min: '1', max: '500', step: '0.5', value: pr.widthCm ?? '', placeholder: t('info_width_auto'), disabled: !raster, class: 'info-num' });
    width.addEventListener('change', () => { const v = Number(width.value); pr.widthCm = v > 0 ? v : null; save(mosaic); });
    const has = mosaic.panels.length > 0;
    return [
      heading('info_export'),
      row('info_name', text(mosaic.name, (v) => { mosaic.name = v; }, { placeholder: state.project?.name || t('info_name_placeholder') })),
      row('info_format', select(['pdf', ...EXPORT_FORMATS.filter((f) => f !== 'pdf')], pr.format, (v) => { pr.format = v; changed(); }, (v) => v.toUpperCase())),
      row('export_dpi', (() => { const s = select([...new Set([...DPI_CHOICES, pr.dpi])].sort((a, b) => a - b), pr.dpi, (v) => { pr.dpi = Number(v); save(mosaic); }); s.disabled = !raster; return s; })()),
      row('info_width_cm', width),
      h('div', { class: 'sci-note' }, t(raster ? 'info_raster_help' : 'info_vector_help')),
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-primary', disabled: !has, onclick: () => exportNow() }, `${t('info_export_btn')} (${pr.format.toUpperCase()})`)),
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-secondary', disabled: !has, title: t('info_thumb_help'), onclick: () => exportThumbnail() }, t('info_thumb_btn')),
        h('button', { type: 'button', class: 'btn-secondary', disabled: !has, title: t('info_panels_help'), onclick: () => exportPanels() }, t('info_panels_btn', { format: pr.format.toUpperCase() }))),
      // A designed page also on home-printer sheets.
      mosaic.posterOn && mosaic.page ? (() => {
        const kind = h('select', { 'aria-label': t('info_tiles_sheet') }, h('option', { value: 'a4' }, 'A4'), h('option', { value: 'letter' }, 'Letter'));
        return h('div', { class: 'samples-panel__actions', title: t('info_tiles_help') }, kind,
          h('button', { type: 'button', class: 'btn-secondary', disabled: !has, onclick: () => exportTiles(kind.value) }, t('info_tiles_btn')));
      })() : null,
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-secondary', disabled: !has, title: t('info_yaml_help'), onclick: saveYaml }, t('info_save_yaml')),
        h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.some((p) => p.file), title: t('info_folder_help'), onclick: () => saveFolder() }, t('info_save_folder')),
        h('button', { type: 'button', class: 'btn-secondary', id: 'infoPack', disabled: !mosaic.panels.some((p) => p.file), title: t('pack_poster_help'), onclick: () => packDialog((d) => packShare(d), mosaic.deposit?.doi || '') }, t('pack_button'))),
      mosaic.deposit ? h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-secondary', title: t('share_help'), onclick: () => share(mosaic.deposit) }, icon('link'), ` ${t('share_title')}`)) : null,
    ].filter(Boolean);
  }


  function batchSection() {
    const out = [heading('info_batch')];
    out.push(h('div', { class: 'sci-note' }, t('info_batch_help')));
    if (!mosaic.panels.length) return out;
    const b = mosaic.batch;
    const input = h('input', { type: 'file', multiple: true, hidden: true });
    input.addEventListener('change', () => { batchFiles = Array.from(input.files || []).filter((f) => !/\.ya?ml$/i.test(f.name)); input.value = ''; renderSide(); });
    const pattern = h('input', { type: 'text', value: b.pattern, spellcheck: 'false', class: 'info-pattern' });
    pattern.addEventListener('change', () => { b.pattern = pattern.value.trim() || DEFAULT_PATTERN; save(mosaic); renderSide(); });
    out.push(
      h('div', { class: 'samples-panel__row' }, h('span', {}, t('info_batch_files')),
        h('span', { class: 'info-logo' },
          h('button', { type: 'button', class: 'btn-secondary', onclick: () => input.click() }, t('info_batch_choose')),
          h('span', { class: 'sci-note' }, t('info_batch_count', { n: batchFiles.length })), input)),
      row('info_batch_pattern', pattern));
    const { group, techniques } = currentTechniques();
    if (batchFiles.length && group.error) out.push(h('div', { class: 'sci-note is-warn' }, t('info_batch_err_pattern')));
    // The technique of each panel.
    const options = [...new Set([...group.techniques, ...techniques.filter(Boolean)])];
    const techs = h('div', { class: 'info-batch-techs' });
    mosaic.panels.forEach((p, k) => {
      const sel = h('select', {}, h('option', { value: '' }, '—'), ...options.map((o) => h('option', { value: o }, o)));
      sel.value = techniques[k] || '';
      sel.addEventListener('change', () => { p.technique = sel.value || null; save(mosaic); renderSide(); });
      techs.append(h('label', { class: 'samples-panel__row' }, h('span', {}, `${letter(k)} ${t('info_batch_technique')}`), sel));
    });
    out.push(techs);
    // What will be made: samples × the panels' techniques.
    if (group.samples.length) {
      const used = [...new Set(techniques.filter(Boolean))];
      const table = h('table', { class: 'info-batch-grid' },
        h('thead', {}, h('tr', {}, h('th', {}, t('info_batch_sample')), ...used.map((tech) => h('th', {}, tech)))),
        h('tbody', {}, ...group.samples.map((s) => h('tr', {}, h('td', { title: s }, sampleOf(s).name),
          ...used.map((tech) => h('td', { class: group.grid[s][tech] !== undefined ? 'is-ok' : 'is-missing' }, group.grid[s][tech] !== undefined ? icon('check', { label: t('info_batch_has') }) : '—'))))));
      out.push(table);
    }
    if (group.unmatched.length) out.push(h('div', { class: 'sci-note' }, t('info_batch_unmatched', { list: group.unmatched.join(', ') })));
    if (group.duplicates.length) out.push(h('div', { class: 'sci-note' }, t('info_batch_duplicates', { list: group.duplicates.join(', ') })));
    const check = (key, label) => {
      const el = h('input', { type: 'checkbox' });
      el.checked = !!b[key];
      el.addEventListener('change', () => { b[key] = el.checked; save(mosaic); renderSide(); });
      return h('label', { class: 'samples-panel__row' }, h('span', {}, t(label)), el);
    };
    out.push(check('sheets', 'info_batch_sheets'), check('comparison', 'info_batch_comparison_on'));
    const ready = group.samples.length > 0 && techniques.every(Boolean) && (b.sheets || b.comparison);
    out.push(
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-primary', disabled: !ready || busy, onclick: runBatchHere }, t('info_batch_run', { n: group.samples.length, format: mosaic.print.format.toUpperCase() }))),
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-secondary', disabled: !techniques.every(Boolean), title: t('info_batch_yaml_help'), onclick: saveBatchYaml }, t('info_batch_yaml'))));
    return out;
  }

  // ── Templates: ready layouts, seen filled with the example ──
  const posterTexts = () => ({
    title: t('tpl_p_title'), subtitle: t('tpl_p_subtitle'), authors: t('tpl_p_authors'),
    notes: t('tpl_p_notes').split('\n'), footer: t('tpl_p_footer'),
  });
  function useTemplate(tpl) {
    if (!mosaic.panels.length) { setStatus('tpl_use_none', {}, { kind: 'warn' }); return; }
    mosaic = applyTemplateLayout(mosaic, tpl, posterTexts());
    changed();
    setStatus('tpl_applied', { name: t(`tpl_${tpl.id}_name`) }, { kind: 'ok' });
  }
  async function openTemplate(tpl) {
    if (mosaic.panels.length && !window.confirm(t('tpl_replace_confirm'))) return;
    await tryTemplate(tpl, { poster: posterTexts(), name: t(`tpl_${tpl.id}_name`) });
  }
  // Two shelves: figures for a paper, posters (from 4 to 30 panels).
  function templateCards(large = false) {
    const shelves = h('div', { class: 'tpl-groups' });
    for (const group of ['figure', 'poster']) {
      const list = INFOGRAPHIC_TEMPLATES.filter((tpl) => (tpl.poster ? 'poster' : 'figure') === group);
      shelves.append(h('h3', { class: 'tpl-groups__title' }, t(`tpl_group_${group}`)), templateShelf(list, large));
    }
    return shelves;
  }
  function templateShelf(list, large) {
    const grid = h('ul', { class: `tpl-gallery${large ? ' tpl-gallery--large' : ''}`, role: 'list' });
    for (const tpl of list) {
      const pic = h('div', { class: 'tpl-gallery__pic', 'aria-hidden': 'true' });
      pic.innerHTML = sketchSvg(tpl);
      grid.append(h('li', { class: 'tpl-gallery__item' },
        pic,
        h('div', { class: 'tpl-gallery__name' }, t(`tpl_${tpl.id}_name`), h('span', { class: 'tpl-gallery__count' }, t('tpl_panels', { n: tpl.panels.length }))),
        h('div', { class: 'tpl-gallery__desc' }, t(`tpl_${tpl.id}_desc`)),
        h('div', { class: 'tpl-gallery__actions' },
          h('button', { type: 'button', class: 'btn-primary', onclick: () => openTemplate(tpl) }, t('tpl_try')),
          h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.length, title: mosaic.panels.length ? '' : t('tpl_use_none'), onclick: () => useTemplate(tpl) }, t('tpl_use')))));
    }
    return grid;
  }
  function templatesSection() {
    const box = h('details', { class: 'info-templates' }, h('summary', { class: 'info-heading' }, icon('template'), h('span', {}, t('tpl_title'))), h('p', { class: 'sci-note' }, t('tpl_intro')), templateCards());
    box.open = templatesOpen;
    box.addEventListener('toggle', () => { templatesOpen = box.open; });
    return [box];
  }
  let templatesOpen = false;

  function renderSide() {
    if (!side) return;
    side.innerHTML = '';
    side.className = 'panel-body samples-panel mosaic-panel info-panel';
    // With nothing yet, the gallery is in the centre; after, folded here.
    side.append(...(mosaic.panels.length ? templatesSection() : []), ...panelsSection(), ...layoutSection(), ...posterSection(), ...exportSection(), ...batchSection());
  }

  // ── Figure mode: add the figure, or update the panel being edited ──
  function renderBlock() {
    if (!block) return;
    block.innerHTML = '';
    block.className = 'panel-body samples-panel mosaic-panel';
    if (editing !== null && mosaic.panels[editing]) {
      block.append(
        h('div', { class: 'sci-note info-editing' }, t('info_editing', { letter: letter(editing) })),
        h('div', { class: 'samples-panel__actions' },
          h('button', { type: 'button', class: 'btn-primary', disabled: !hasFigure(), onclick: async () => { await add(editing); goTo('infographic'); } }, t('info_update', { letter: letter(editing) })),
          h('button', { type: 'button', class: 'btn-secondary', onclick: () => { editing = null; render(); } }, t('info_stop_editing'))));
    }
    block.append(
      h('div', { class: 'sci-note' }, t('info_block_intro')),
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: editing === null ? 'btn-primary' : 'btn-secondary', disabled: !hasFigure(), title: hasFigure() ? '' : t('mosaic_no_figure'), onclick: () => add() }, t('info_add')),
        h('button', { type: 'button', class: 'btn-secondary', onclick: () => goTo('infographic') }, t('info_go', { n: mosaic.panels.length }))));
  }

  // ── Centre: the infographic as it will be exported ──
  function renderStage() {
    if (!stage) return;
    stage.innerHTML = '';
    if (!mosaic.panels.length) {
      // Nothing yet: what it can look like, ready to open.
      stage.append(h('div', { class: 'info-stage__empty' },
        h('div', { class: 'info-stage__title' }, t('info_empty_title')),
        h('div', {}, t('info_empty_help')),
        h('h3', { class: 'info-stage__tpl-title' }, t('tpl_title')),
        h('p', { class: 'sci-note' }, t('tpl_intro')),
        templateCards(true)));
      return;
    }
    const paged = mosaic.posterOn && mosaic.page;
    // Its font not loaded yet: drawn now, and again (measured right) once it is.
    const ready = paged ? pageFontReady(resolvePage(mosaic.page).theme.font) : true;
    if (ready !== true) ready.then(() => render());
    const { svg, width, height } = paged ? compose(true, mosaic, { editing: true }) : compose();
    const sheet = h('div', { class: `info-sheet${paged ? ' info-sheet--page' : ''}` });
    sheet.innerHTML = svg;
    const el = sheet.firstElementChild;
    el.removeAttribute('width');
    el.removeAttribute('height');
    el.setAttribute('style', `max-width:${width}px; aspect-ratio:${width} / ${height}`);
    if (paged) {
      const pg = lastPage.page;
      const hmm = pg.height ?? (lastPage.height / (96 / 25.4));
      // Seen from afar: the page as large on screen as it looks at that
      // distance to someone 60 cm from the screen; and as colour-blind eyes see it.
      if (pageView.distance > 0) {
        el.style.maxWidth = 'none';
        el.style.width = `${(lastPage.width * 0.6) / pageView.distance}px`;
        sheet.classList.add('info-sheet--far');
      }
      if (pageView.vision) el.style.filter = visionFilter(pageView.vision);
      const small = lastPage.smallestPt;
      const bar = h('div', { class: 'info-stage__bar page-bar' },
        h('span', {}, t('page_size', { w: Math.round(pg.width), h: Math.round(hmm), n: pg.blocks.length })),
        small ? h('span', { class: `page-bar__small${small < lastPage.minPt * 0.75 ? ' is-low' : ''}`, title: t('page_smallest_help', { min: lastPage.minPt }) }, t('page_smallest', { pt: small })) : null,
        viewSelect('page_view', [0, 1, 2, 3], pageView.distance, (v) => { pageView.distance = Number(v); renderStage(); }, (v) => (Number(v) ? t('page_view_at', { m: v }) : t('page_view_fit')), t('page_view_help')),
        viewSelect('page_vision', VISIONS, pageView.vision, (v) => { pageView.vision = v; renderStage(); }, (v) => t(`page_vision_${v || 'normal'}`), t('page_vision_help')));
      stage.append(bar, sheet);
      pageEditor.attach(el, lastPage);
      return;
    }
    stage.append(h('div', { class: 'info-stage__bar' }, t('mosaic_size', { w: width, h: height, n: mosaic.panels.length })), sheet);
  }

  // How the page is looked at (not saved): at a distance, with other colour vision.
  const pageView = { distance: 0, vision: '' };
  const viewSelect = (key, values, value, set, label, help) => {
    const el = h('select', { 'aria-label': t(key), title: help }, ...values.map((v) => h('option', { value: String(v) }, label(v))));
    el.value = String(value);
    el.addEventListener('change', () => set(el.value));
    return h('label', { class: 'page-bar__view' }, h('span', {}, t(key)), el);
  };

  // A designed page: its drawing first, so the side shows its checks.
  function render() {
    if (mosaic.posterOn && mosaic.page) { renderStage(); renderSide(); renderBlock(); return; }
    renderSide(); renderBlock(); renderStage();
  }

  render();
  return {
    render,
    renderStage,
    /** A whole infographic at once (from a YAML): options, panels, poster. */
    setMosaic(next) {
      mosaic = { ...defaultMosaic(), name: '', poster: null, posterOn: false, ...next, print: { ...mosaic.print, ...(next.print || {}) }, batch: { ...defaultBatch(), ...(mosaic.batch || {}), ...(next.batch || {}) } };
      editing = null;
      needQr();
      changed();
    },
    /** A batch from a YAML: the sheets of every sample, in one .zip. */
    runSheets: async (opts) => {
      busy = true;
      try { return await runSheets(opts); } finally { busy = false; }
    },
    /** Undo or redo on a designed page (true when it did something). */
    pageHistory: (dir) => (mosaic.posterOn && mosaic.page ? pageEditor.travel(dir) : false),
    /** A designed page is on screen (Ctrl+Z goes to its history). */
    pageActive: () => !!(mosaic.posterOn && mosaic.page),
    /** Exports with these settings; poster: with the poster around it or not. */
    exportAs: ({ format, name, transparent, poster = false, dpi, widthCm }) => exportNow({ format, name, transparent, poster: poster && !!mosaic.poster, dpi, widthCm }),
  };
}
