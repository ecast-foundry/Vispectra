// ============================================================
// UI — MOSAIC PANEL: figures added one by one, exported as one
// ============================================================
// "＋ Add this figure" keeps the figure on screen as a panel (as it is
// exported; services/mosaic.js). Panels can be reordered, made as wide
// as the mosaic, replaced by the figure on screen, or removed. The
// mosaic is previewed in an overlay and exported as one SVG/PNG/PDF.
// Panels are kept in the browser (IndexedDB: figures can be large).
//
// DOM: #mosaicPanel (body), toggled by #toggleMosaicPanel; the overlay
// is created here.
// ============================================================

import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { getFontStack } from '../plot/renderer.js';
import { sizesPx } from '../plot/sizes.js';
import { exportarPlot, safeFileName, exportNotice, chosenDpi } from '../services/export.js';
import { defaultMosaic, composeMosaic, svgParts, panelLetter, LETTER_STYLES, MOSAIC_LEGENDS } from '../services/mosaic.js';

// ── Storage: one record in IndexedDB ──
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
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(JSON.parse(JSON.stringify(mosaic)), KEY);
  } catch { /* private mode: the mosaic lives until the page closes */ }
}

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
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

/**
 * @param {{ capture: () => Promise<object|null>, hasFigure: () => boolean, setStatus: Function }} hooks
 */
export function initMosaicPanel({ capture, hasFigure = () => true, setStatus = () => {} } = {}) {
  const box = document.getElementById('mosaicPanel');
  if (!box) return { render() {} };
  let mosaic = defaultMosaic();
  let overlay = null;
  let format = 'svg';
  let busy = false;
  load().then((m) => { if (m?.panels) { mosaic = { ...defaultMosaic(), ...m }; render(); } });

  const changed = () => { save(mosaic); render(); refreshOverlay(); };

  function compose() {
    const fontStack = getFontStack(state.graphConfig.fontFamily);
    const measure = makeMeasure(fontStack);
    try {
      return composeMosaic(mosaic, {
        measure, fontStack, legendSize: sizesPx(state.graphConfig.sizes).legend,
        poster: mosaic.posterOn && mosaic.poster ? mosaic.poster : null,
      });
    } finally { measure.done(); }
  }

  async function add(replaceAt = null) {
    if (busy) return;
    busy = true;
    try {
      const panel = await capture();
      if (!panel) return;
      if (replaceAt !== null) mosaic.panels[replaceAt] = { ...panel, span: mosaic.panels[replaceAt].span || 1 };
      else mosaic.panels.push({ ...panel, span: 1 });
      changed();
      setStatus('mosaic_added', { n: mosaic.panels.length }, { kind: 'ok' });
    } finally { busy = false; }
  }

  async function exportMosaic(opts = {}) {
    if (!mosaic.panels.length) return;
    const fmt = opts.format || format;
    const { svg } = compose();
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const el = document.importNode(doc.documentElement, true);
    el.setAttribute('style', 'position:absolute; left:-99999px; top:0');
    document.body.appendChild(el);
    try {
      const transparent = opts.transparent ?? !!document.getElementById('exportTransparent')?.checked;
      const name = safeFileName(opts.name || `${(state.project?.name || 'vispectra').trim()} ${t('mosaic_file_suffix')}`.replace(/\s+/g, '_'));
      const result = await exportarPlot(el, fmt, { transparent, name, dpi: opts.dpi ?? chosenDpi(), widthCm: opts.widthCm });
      const notice = exportNotice(result);
      if (notice) setStatus(notice.key, notice.params, { kind: notice.kind });
    } catch (err) {
      console.error('Mosaic export failed:', err);
      setStatus('status_error', { message: `${t('export_failed')}: ${err.message}` }, { kind: 'error' });
    } finally { el.remove(); }
  }

  const select = (options, value, onChange, label = (v) => v) => {
    const el = h('select', {}, ...options.map((o) => h('option', { value: String(o) }, label(o))));
    el.value = String(value);
    el.addEventListener('change', () => onChange(el.value));
    return el;
  };
  const row = (label, control) => h('label', { class: 'samples-panel__row' }, h('span', {}, t(label)), control);

  function render() {
    box.innerHTML = '';
    box.className = 'panel-body samples-panel mosaic-panel';
    box.append(h('div', { class: 'sci-note' }, t('mosaic_intro')));
    box.append(h('div', { class: 'samples-panel__actions' },
      h('button', { type: 'button', class: 'btn-primary', disabled: !hasFigure(), title: hasFigure() ? '' : t('mosaic_no_figure'), onclick: () => add() }, t('mosaic_add'))));

    // The frame width a figure needs to fill a row of its own.
    const narrow = mosaic.panels.filter((p) => (p.span || 1) <= 1).map((p) => svgParts(p.svgBare || p.svg)?.width || 0);
    const unit = Math.max(0, ...narrow);
    const fullWidth = Math.round(mosaic.columns * unit + (mosaic.columns - 1) * mosaic.gap);
    const list = h('ol', { class: 'mosaic-list' });
    mosaic.panels.forEach((p, k) => {
      const move = (d) => { const j = k + d; [mosaic.panels[k], mosaic.panels[j]] = [mosaic.panels[j], mosaic.panels[k]]; changed(); };
      const thumb = h('img', { class: 'mosaic-thumb', alt: '', src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.svgBare || p.svg)}` });
      list.append(h('li', { class: 'mosaic-item' },
        h('span', { class: 'mosaic-item__letter' }, panelLetter(k, mosaic.letters === 'none' ? '(a)' : mosaic.letters)),
        thumb,
        h('span', { class: 'mosaic-item__name', title: p.name }, p.name || '—'),
        h('span', { class: 'mosaic-item__tools' },
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_up'), 'aria-label': t('mosaic_up'), disabled: k === 0, onclick: () => move(-1) }, '↑'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_down'), 'aria-label': t('mosaic_down'), disabled: k === mosaic.panels.length - 1, onclick: () => move(1) }, '↓'),
          h('button', { type: 'button', class: `sci-btn-icon${(p.span || 1) > 1 ? ' is-on' : ''}`, title: unit ? t('mosaic_wide_help', { w: fullWidth }) : t('mosaic_wide'), 'aria-label': t('mosaic_wide'), 'aria-pressed': String((p.span || 1) > 1), onclick: () => { p.span = (p.span || 1) > 1 ? 1 : 99; changed(); } }, '⇔'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_replace'), 'aria-label': t('mosaic_replace'), disabled: !hasFigure(), onclick: () => add(k) }, '↻'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => { mosaic.panels.splice(k, 1); changed(); } }, '✕'))));
    });
    if (mosaic.panels.length) box.append(list);
    else box.append(h('div', { class: 'sci-empty' }, t('mosaic_empty')));

    const set = (key, parse = (v) => v) => (v) => { mosaic[key] = parse(v); changed(); };
    box.append(
      row('mosaic_columns', select([1, 2, 3, 4], mosaic.columns, set('columns', Number))),
      row('mosaic_letters', select(LETTER_STYLES, mosaic.letters, set('letters'), (v) => (v === 'none' ? t('mosaic_letters_none') : `${panelLetter(0, v)} ${panelLetter(1, v)}…`))),
      row('mosaic_letter_position', select(['outside', 'inside'], mosaic.letterPosition, set('letterPosition'), (v) => t(`mosaic_letter_${v}`))),
      row('mosaic_legend', select(MOSAIC_LEGENDS, mosaic.legend, set('legend'), (v) => t(`mosaic_legend_${v}`))),
      row('mosaic_gap', select([...new Set([0, 8, 16, 24, 32, 48, mosaic.gap])].sort((x, y) => x - y), mosaic.gap, set('gap', Number), (v) => `${v} px`)),
    );
    // A poster comes from an infographic YAML (services/infographic.js).
    if (mosaic.poster) {
      const on = h('input', { type: 'checkbox' });
      on.checked = !!mosaic.posterOn;
      on.addEventListener('change', () => { mosaic.posterOn = on.checked; changed(); });
      box.append(h('label', { class: 'samples-panel__row', title: mosaic.poster.title || '' }, h('span', {}, t('mosaic_poster')), on));
    }
    const fmt = select(['svg', 'png', 'pdf'], format, (v) => { format = v; }, (v) => v.toUpperCase());
    box.append(h('div', { class: 'samples-panel__actions' },
      h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.length, onclick: openOverlay }, t('mosaic_preview')),
      fmt,
      h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.length, onclick: () => exportMosaic() }, t('mosaic_export')),
      h('button', { type: 'button', class: 'btn-secondary', disabled: !mosaic.panels.length, onclick: () => {
        if (!confirm(t('mosaic_clear_confirm'))) return;
        mosaic.panels = []; changed();
      } }, t('mosaic_clear'))));
  }

  // ── Preview ──
  function openOverlay() {
    if (!overlay) {
      overlay = h('div', { class: 'mosaic-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('mosaic_preview') });
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay?.isConnected) closeOverlay(); });
    }
    document.body.appendChild(overlay);
    refreshOverlay();
  }
  function closeOverlay() { overlay?.remove(); }
  function refreshOverlay() {
    if (!overlay?.isConnected) return;
    if (!mosaic.panels.length) { closeOverlay(); return; }
    const { svg, width, height } = compose();
    overlay.innerHTML = '';
    const sheet = h('div', { class: 'mosaic-sheet' });
    sheet.innerHTML = svg;
    // The whole mosaic in the window, never larger than its own size.
    const fit = Math.min(1, (window.innerWidth - 60) / width, (window.innerHeight - 110) / height);
    const el = sheet.firstElementChild;
    el.setAttribute('width', String(Math.round(width * fit)));
    el.setAttribute('height', String(Math.round(height * fit)));
    overlay.append(
      h('div', { class: 'mosaic-overlay__bar' },
        h('span', {}, t('mosaic_size', { w: width, h: height, n: mosaic.panels.length })),
        h('button', { type: 'button', class: 'btn-secondary', onclick: () => exportMosaic() }, `${t('mosaic_export')} (${format.toUpperCase()})`),
        h('button', { type: 'button', class: 'btn-secondary', onclick: closeOverlay }, t('mosaic_close'))),
      sheet);
  }

  render();
  return {
    render,
    openOverlay,
    /** A whole mosaic at once (an infographic): its options, panels and poster. */
    setMosaic(next) { mosaic = { ...defaultMosaic(), ...next }; changed(); },
    /** Exports with these settings; poster: with the poster around it or not. */
    async exportAs({ format: f, name, transparent, poster = false, dpi, widthCm }) {
      const was = mosaic.posterOn;
      mosaic.posterOn = poster && !!mosaic.poster;
      try { await exportMosaic({ format: f, name, transparent, dpi, widthCm }); } finally { mosaic.posterOn = was; }
    },
  };
}
