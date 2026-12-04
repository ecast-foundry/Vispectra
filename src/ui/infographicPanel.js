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

import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { getFontStack } from '../plot/renderer.js';
import { sizesPx } from '../plot/sizes.js';
import { exportarPlot, safeFileName, exportNotice } from '../services/export.js';
import { defaultMosaic, composeMosaic, panelLetter, LETTER_STYLES, MOSAIC_LEGENDS } from '../services/mosaic.js';
import { infographicToConfig } from '../services/infographic.js';
import { stringifyYAML } from '../services/yaml.js';
import { makeZip } from '../services/zip.js';
import { DPI_CHOICES } from '../services/raster.js';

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

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined) el.append(c);
  return el;
}

/** Text widths as the page draws them. */
function makeMeasure(fontStack) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('style', 'position:absolute; left:-9999px; top:0; visibility:hidden');
  const text = document.createElementNS(NS, 'text');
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

function download(bytes, type, fileName) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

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
 * }} hooks
 */
export function initInfographicPanel(hooks = {}) {
  const { capture, hasFigure = () => true, setStatus = () => {}, openPanel = async () => false, rebuild = async () => null, projectConfig = () => null, goTo = () => {} } = hooks;
  const side = document.getElementById('infoPanel');
  const stage = document.getElementById('infoStage');
  const block = document.getElementById('mosaicPanel');
  let mosaic = { ...defaultMosaic(), name: '', print: { format: 'pdf', dpi: 300, widthCm: null }, poster: null, posterOn: false };
  let editing = null;   // index of the panel open in Figure mode
  let busy = false;
  let timer = null;
  load().then((m) => { if (m?.panels) { mosaic = { ...mosaic, ...m, print: { ...mosaic.print, ...(m.print || {}) } }; render(); } });

  const letter = (k) => panelLetter(k, mosaic.letters === 'none' ? '(a)' : mosaic.letters);
  const changed = ({ side: redrawSide = true } = {}) => {
    save(mosaic);
    if (redrawSide) render(); else { renderBlock(); renderStage(); }
  };
  // Typing: the preview follows after a pause.
  const typed = () => { clearTimeout(timer); timer = setTimeout(() => changed({ side: false }), 250); };

  function compose(withPoster = mosaic.posterOn) {
    const fontStack = getFontStack(state.graphConfig.fontFamily);
    const measure = makeMeasure(fontStack);
    try {
      return composeMosaic(mosaic, {
        measure, fontStack, legendSize: sizesPx(state.graphConfig.sizes).legend,
        poster: withPoster && mosaic.poster ? mosaic.poster : null,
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

  async function exportNow(opts = {}) {
    if (!mosaic.panels.length) return;
    const fmt = opts.format || mosaic.print.format;
    const { svg } = compose(opts.poster ?? mosaic.posterOn);
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const el = document.importNode(doc.documentElement, true);
    el.setAttribute('style', 'position:absolute; left:-99999px; top:0');
    document.body.appendChild(el);
    try {
      const transparent = opts.transparent ?? false;
      const base = opts.name || `${(mosaic.name || state.project?.name || 'vispectra').trim()}${(opts.poster ?? mosaic.posterOn) ? `_${t('info_poster_suffix')}` : ''}`;
      const name = safeFileName(base.replace(/\s+/g, '_'));
      const result = await exportarPlot(el, fmt, { transparent, name, dpi: opts.dpi ?? mosaic.print.dpi, widthCm: opts.widthCm ?? mosaic.print.widthCm });
      const notice = exportNotice(result);
      if (notice) setStatus(notice.key, notice.params, { kind: notice.kind });
    } catch (err) {
      console.error('Infographic export failed:', err);
      setStatus('status_error', { message: `${t('export_failed')}: ${err.message}` }, { kind: 'error' });
    } finally { el.remove(); }
  }

  function yamlText() {
    const { config, skipped } = infographicToConfig(mosaic, { project: projectConfig() });
    if (skipped.length) setStatus('info_yaml_skipped', { letters: skipped.map(letter).join(', ') }, { kind: 'warn' });
    return `# ${t('info_yaml_header')}\n${stringifyYAML(config)}\n`;
  }
  function saveYaml() {
    download(yamlText(), 'application/x-yaml;charset=utf-8', `${asciiName(mosaic.name || 'infografia')}.yaml`);
  }
  async function saveFolder() {
    const folder = asciiName(mosaic.name || 'infografia');
    const files = [{ name: `${folder}/${folder}.yaml`, bytes: yamlText() }];
    const seen = new Set();
    for (const p of mosaic.panels) {
      if (!p.file || !p.fileName || seen.has(p.fileName)) continue;
      seen.add(p.fileName);
      files.push({ name: `${folder}/${p.fileName}`, bytes: new Uint8Array(await p.file.arrayBuffer()) });
    }
    const logo = mosaic.poster?.logo;
    if (logo?.name && logo.src && !seen.has(logo.name)) files.push({ name: `${folder}/${logo.name}`, bytes: dataUrlBytes(logo.src) });
    download(makeZip(files), 'application/zip', `${folder}.zip`);
    setStatus('info_folder_saved', { name: `${folder}.zip`, n: files.length - 1 }, { kind: 'ok' });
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
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_up'), 'aria-label': t('mosaic_up'), disabled: k === 0, onclick: () => move(-1) }, '↑'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_down'), 'aria-label': t('mosaic_down'), disabled: k === mosaic.panels.length - 1, onclick: () => move(1) }, '↓'),
          h('button', { type: 'button', class: `sci-btn-icon${(p.span || 1) > 1 ? ' is-on' : ''}`, title: t('info_wide'), 'aria-label': t('info_wide'), 'aria-pressed': String((p.span || 1) > 1), onclick: () => { p.span = (p.span || 1) > 1 ? 1 : 99; changed(); } }, '⇔'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: p.file ? t('info_edit') : t('info_no_file', { letter: letter(k) }), 'aria-label': t('info_edit'), disabled: !p.file, onclick: () => edit(k) }, '✎'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => { mosaic.panels.splice(k, 1); if (editing === k) editing = null; changed(); } }, '✕'))));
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
      h('div', { class: 'samples-panel__row' }, h('span', {}, t('info_logo')),
        h('span', { class: 'info-logo' },
          ps.logo ? h('img', { src: ps.logo.href, alt: '', class: 'info-logo__img', title: ps.logo.name }) : null,
          h('button', { type: 'button', class: 'btn-secondary', onclick: () => logoInput.click() }, ps.logo ? t('info_logo_change') : t('info_logo_choose')),
          ps.logo ? h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => { ps.logo = null; changed(); } }, '✕') : null,
          logoInput)),
      h('div', { class: 'sci-note' }, t('info_text_help')));
    return out;
  }

  function exportSection() {
    const pr = mosaic.print;
    const raster = pr.format === 'png' || pr.format === 'jpeg';
    const width = h('input', { type: 'number', min: '1', max: '500', step: '0.5', value: pr.widthCm ?? '', placeholder: t('info_width_auto'), disabled: !raster, class: 'info-num' });
    width.addEventListener('change', () => { const v = Number(width.value); pr.widthCm = v > 0 ? v : null; save(mosaic); });
    const has = mosaic.panels.length > 0;
    return [
      heading('info_export'),
      row('info_name', text(mosaic.name, (v) => { mosaic.name = v; }, { placeholder: state.project?.name || t('info_name_placeholder') })),
      row('info_format', select(['pdf', 'svg', 'png', 'jpeg'], pr.format, (v) => { pr.format = v; changed(); }, (v) => v.toUpperCase())),
      row('export_dpi', (() => { const s = select([...new Set([...DPI_CHOICES, pr.dpi])].sort((a, b) => a - b), pr.dpi, (v) => { pr.dpi = Number(v); save(mosaic); }); s.disabled = !raster; return s; })()),
      row('info_width_cm', width),
      h('div', { class: 'sci-note' }, t(raster ? 'info_raster_help' : 'info_vector_help')),
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-primary', disabled: !has, onclick: () => exportNow() }, `${t('info_export_btn')} (${pr.format.toUpperCase()})`)),
      h('div', { class: 'samples-panel__actions' },
        h('button', { type: 'button', class: 'btn-secondary', disabled: !has, title: t('info_yaml_help'), onclick: saveYaml }, t('info_save_yaml')),
        h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.some((p) => p.file), title: t('info_folder_help'), onclick: () => saveFolder() }, t('info_save_folder'))),
    ];
  }

  function renderSide() {
    if (!side) return;
    side.innerHTML = '';
    side.className = 'panel-body samples-panel mosaic-panel info-panel';
    side.append(...panelsSection(), ...layoutSection(), ...posterSection(), ...exportSection());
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
      stage.append(h('div', { class: 'info-stage__empty' }, h('div', { class: 'info-stage__title' }, t('info_empty_title')), h('div', {}, t('info_empty_help'))));
      return;
    }
    const { svg, width, height } = compose();
    const sheet = h('div', { class: 'info-sheet' });
    sheet.innerHTML = svg;
    const el = sheet.firstElementChild;
    el.removeAttribute('width');
    el.removeAttribute('height');
    el.setAttribute('style', `max-width:${width}px; aspect-ratio:${width} / ${height}`);
    stage.append(h('div', { class: 'info-stage__bar' }, t('mosaic_size', { w: width, h: height, n: mosaic.panels.length })), sheet);
  }

  function render() { renderSide(); renderBlock(); renderStage(); }

  render();
  return {
    render,
    renderStage,
    /** A whole infographic at once (from a YAML): options, panels, poster. */
    setMosaic(next) {
      mosaic = { ...defaultMosaic(), name: '', poster: null, posterOn: false, ...next, print: { ...mosaic.print, ...(next.print || {}) } };
      editing = null;
      changed();
    },
    /** Exports with these settings; poster: with the poster around it or not. */
    exportAs: ({ format, name, transparent, poster = false, dpi, widthCm }) => exportNow({ format, name, transparent, poster: poster && !!mosaic.poster, dpi, widthCm }),
  };
}
