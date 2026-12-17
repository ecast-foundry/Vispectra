// ============================================================
// UI — PAGE EDITOR: the poster as blocks on a page (Area 7)
// ============================================================
// The side panel of a designed page (services/page.js), and the canvas:
//   - the page: format and orientation (or a size of its own), margins,
//     safe area, bleed and crop marks, the grid, background, accent, font;
//   - the blocks: add one (text, picture, panel, mosaic, key number, QR,
//     shape), pick it in the list or on the page, change it;
//   - on the page: drag a block to move it, its corner to resize it; on
//     the grid it snaps to cells, free it moves in mm; the arrow keys nudge
//     it, Delete removes it;
//   - the checks before printing, each with "show me" and, where it can,
//     "fix it";
//   - undo and redo of every change to the page (its own history:
//     Ctrl+Z / Ctrl+Shift+Z in the Infographic mode, and the panel's buttons).
// Everything lives in mosaic.page (saved in the infographic's YAML);
// pictures in mosaic.pictures, by file name (the folder carries them).
// ============================================================
import { t, hasTranslation } from '../i18n.js';
import { h } from '../util/dom.js';
import {
  PAGE_FORMATS, PAGE_FORMAT_IDS, PAGE_FONTS, TEXT_STYLES, MM_TO_PX, resolvePage, pageAreas, snapToGrid, posterToPage, formatEstimate, orcidValid,
} from '../services/page.js';
import { linkFor } from '../services/link.js';
import { PUBLIC_URL } from '../services/qr.js';
import { createHistory } from './history.js';
import { pageTemplate, PAGE_TEMPLATE_IDS, firstResultOf } from '../services/pageTemplates.js';
import { parseBibtex, REFERENCE_STYLES } from '../services/bibtex.js';

const KINDS = ['poster', 'sheet', 'slide', 'journal', 'abstract'];
const ADDABLE = ['text', 'authors', 'picture', 'logos', 'panel', 'mosaic', 'key', 'table', 'equation', 'structure', 'references', 'qr', 'shape'];

// Colour sets for a page: accent, text, background (WCAG contrast checked per block).
const PALETTES = {
  navy: ['#1f4e79', '#1a1a1a', '#ffffff'], teal: ['#0f766e', '#1a1a1a', '#ffffff'], forest: ['#2f6b3a', '#1c1c1c', '#fbfaf5'],
  crimson: ['#a4262c', '#1a1a1a', '#ffffff'], violet: ['#5b3f99', '#1c1c1c', '#ffffff'], amber: ['#b45309', '#1c1917', '#fffbf2'],
  charcoal: ['#c2410c', '#e8e8e8', '#1f2328'], night: ['#7cc4ff', '#f0f3f6', '#14202b'],
};
const SAVED_PALETTES = 'vispectra.pagePalettes';

export function initPageEditor({ get, changed: redrawAll, typed: redrawSoon, redraw, sizeNow, pictureFromFile, needQr, letter, scalePanelText = async () => 0, panelsFont = async () => 0 }) {
  let styleClip = null;    // a block's look, copied to paste on others
  let selected = null;     // id of the selected block (the first picked)
  let baseline = false;    // the baseline grid shown on the canvas
  const others = new Set(); // more blocks picked with Shift (several at once)
  // ── History: the page as JSON after every change ──
  const hist = createHistory({ limit: 200 });
  let histFor = null;
  const snap = () => JSON.stringify(get().page);
  const ensureHist = () => { if (get().page && histFor !== get().page) { histFor = get().page; hist.reset(snap()); } };
  let typing = null;
  // A change: drawn, and kept in the history.
  const changed = () => { ensureHist(); hist.record(snap()); redrawAll(); };
  // Typing: drawn after a pause, kept as one step.
  const typed = () => { redrawSoon(); clearTimeout(typing); typing = setTimeout(() => { ensureHist(); hist.record(snap()); }, 700); };
  function travel(dir) {
    ensureHist();
    clearTimeout(typing);
    hist.record(snap());
    const s = dir === 'redo' ? hist.redo() : hist.undo();
    if (!s) return false;
    get().page = JSON.parse(s);
    histFor = get().page;
    if (selected && !(get().page.blocks || []).some((b) => b.id === selected)) selected = null;
    for (const id of [...others]) if (!(get().page.blocks || []).some((b) => b.id === id)) others.delete(id);
    redrawAll();
    return true;
  }
  let problems = [];       // the checks of the last drawing
  let lastResult = null;

  const page = () => get().page;
  const blocks = () => page()?.blocks || [];
  const blockById = (id) => blocks().find((b, i) => (b.id || `b${i + 1}`) === id);
  const idOf = (b, i) => b.id || `b${i + 1}`;
  const ensureIds = () => blocks().forEach((b, i) => { if (!b.id) b.id = `b${i + 1}`; });
  const newId = () => { let n = blocks().length + 1; while (blocks().some((b) => b.id === `b${n}`)) n++; return `b${n}`; };

  // ── Small controls ──
  const row = (label, control, title = null) => h('label', { class: 'samples-panel__row', ...(title ? { title } : {}) }, h('span', {}, label), control);
  const heading = (key) => h('h3', { class: 'samples-panel__title' }, t(key));
  const num = (value, set, { min = 0, max = 10000, step = 1, placeholder = '' } = {}) => {
    const el = h('input', { type: 'number', class: 'info-num', min: String(min), max: String(max), step: String(step), value: value ?? '', placeholder });
    el.addEventListener('change', () => { const v = el.value.trim() === '' ? null : Number(el.value); if (v === null || Number.isFinite(v)) { set(v === null ? null : Math.min(max, Math.max(min, v))); changed(); } });
    return el;
  };
  const sel = (values, value, set, label = (v) => v) => {
    const el = h('select', {}, ...values.map((v) => h('option', { value: String(v) }, label(v))));
    el.value = String(value);
    el.addEventListener('change', () => { set(el.value); changed(); });
    return el;
  };
  const color = (value, set) => {
    const el = h('input', { type: 'color', value: value || '#ffffff' });
    el.addEventListener('input', () => { set(el.value); typed(); });
    return el;
  };
  const check = (value, set) => {
    const el = h('input', { type: 'checkbox' });
    el.checked = !!value;
    el.addEventListener('change', () => { set(el.checked); changed(); });
    return el;
  };
  const textIn = (value, set, { area = false, rows = 4, placeholder = '' } = {}) => {
    const el = area ? h('textarea', { rows: String(rows), class: 'info-notes', placeholder, 'data-tex': '' }) : h('input', { type: 'text', value: value ?? '', placeholder });
    if (area) el.value = value ?? '';
    el.addEventListener('input', () => { set(el.value); typed(); });
    return el;
  };
  const resultLabelOf = (k) => (hasTranslation(`sci.result.${k}`) ? t(`sci.result.${k}`) : k);
  const opName = (op) => (hasTranslation(`sci.op.${op}`) ? t(`sci.op.${op}`) : op);
  const fmtName = (id) => (hasTranslation(`page_format_${id}`) ? t(`page_format_${id}`) : id);

  // ── Today's poster → a page ──
  function convert() {
    const m = get();
    const { width, height } = sizeNow();
    const ps = m.poster || {};
    const qr = ps.qr && m.deposit ? { url: linkFor(PUBLIC_URL, m.deposit), caption: m.deposit.doi ? `doi:${m.deposit.doi}` : t('info_qr_caption') } : null;
    m.page = posterToPage({ ...ps, logo: ps.logo ? { name: ps.logo.name } : null, qr }, { width, height });
    if (ps.logo) m.pictures = { ...(m.pictures || {}), [ps.logo.name]: { src: ps.logo.src, href: ps.logo.href, width: 0, height: 0, aspect: ps.logo.aspect || 0 } };
    ensureIds();
    selected = null;
    histFor = null;
    ensureHist();
    needQr();
    redrawAll();
  }
  function applyTemplate(id) {
    const m = get();
    const titleBlock = blocks().find((b) => b.type === 'text' && b.style === 'title');
    const logoBlock = blocks().find((b) => b.type === 'picture' && /logo/i.test(`${b.alt || ''} ${b.src || ''}`));
    const next = pageTemplate(id, {
      say: (k) => t(k),
      panels: m.panels.length,
      firstResult: firstResultOf(m.panels),
      keep: { title: titleBlock?.text || m.poster?.title || '', authors: m.poster?.authors || '', logo: logoBlock?.src || m.poster?.logo?.name || '' },
    });
    const url = m.deposit ? linkFor(PUBLIC_URL, m.deposit) : '';
    next.blocks.forEach((b, i) => {
      b.id = `b${i + 1}`;
      if (b.type === 'qr' && !b.url) b.url = url;
      // A bound key number says what it is: the result's name, and its series when there are several.
      if (b.type === 'key' && b.from && !b.label) b.label = `${hasTranslation(`sci.result.${b.from.key}`) ? t(`sci.result.${b.from.key}`) : b.from.key}${b.from.series ? ` (${b.from.series})` : ''}`;
    });
    if (!url) next.blocks = next.blocks.filter((b) => b.type !== 'qr');
    m.page = { ...next };
    selected = null;
    needQr();
    changed();
  }

  function backToPoster() {
    if (!window.confirm(t('page_back_confirm'))) return;
    get().page = null;
    selected = null;
    histFor = null;
    redrawAll();
  }

  // ── Blocks ──
  async function addBlock(type) {
    const p = page();
    const g = resolvePage(p).grid;
    // The first rows free below the others (the top, when the page is full).
    const tall = Math.max(1, Math.round(g.rows / 6));
    const used = blocks().filter((q) => q.at).reduce((m, q) => Math.max(m, (q.at.row || 1) + (q.at.rows || 1) - 1), 0);
    const b = { id: newId(), type, at: { col: 1, row: used + tall <= g.rows ? used + 1 : 1, cols: g.columns, rows: tall } };
    if (type === 'text') Object.assign(b, { style: 'body', text: t('page_new_text'), fit: 'shrink' });
    if (type === 'key') Object.assign(b, { label: t('page_new_key_label'), value: '3.21 ± 0.02', unit: 'eV' });
    if (type === 'panel') b.panel = 1;
    if (type === 'qr') Object.assign(b, { url: get().deposit ? linkFor(PUBLIC_URL, get().deposit) : '', caption: '', at: { ...b.at, col: g.columns, cols: 1, rows: Math.min(2, b.at.rows) } });
    if (type === 'shape') Object.assign(b, { shape: 'divider', width: 1 });
    if (type === 'equation') Object.assign(b, { tex: '(\\alpha h\\nu)^{1/n} = A(h\\nu - E_{g})' });
    if (type === 'structure') Object.assign(b, { smiles: 'c1ccccc1', caption: '' });
    if (type === 'references') Object.assign(b, { bibtex: '', style: 'acs', heading: t('page_refs_heading') });
    if (type === 'authors') Object.assign(b, { authors: [{ name: t('page_new_author'), affiliations: [1], corresponding: true }], affiliations: [t('page_new_affiliation')], contact: '' });
    if (type === 'table') {
      // The first result table of the panels, or one to type.
      const first = get().panels.flatMap((p, k) => (p.tables || []).map((tb) => ({ panel: k + 1, op: tb.op, key: tb.key, ...(tb.series ? { series: tb.series } : {}) })))[0];
      Object.assign(b, first ? { from: first, max_rows: 10 } : { text: t('page_new_table') });
    }
    if (type === 'logos') {
      Object.assign(b, { logos: [] });
      if (!(await addLogos(b))) return;
      b.at.rows = Math.max(1, Math.round(g.rows / 12));
    }
    if (type === 'picture') {
      const f = await pickFile();
      if (!f) return;
      const pic = await pictureFromFile(f);
      keepPicture(pic);
      Object.assign(b, { src: pic.name, alt: '', fit: 'contain' });
    }
    p.blocks = [...blocks(), b];
    selected = b.id;
    if (type === 'qr') needQr();
    changed();
  }
  const pickFile = () => pickFiles(false).then((fs) => fs[0] || null);
  const pickFiles = (multiple = true) => new Promise((resolve) => {
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/svg+xml,image/webp', ...(multiple ? { multiple: true } : {}) });
    input.addEventListener('change', () => resolve([...(input.files || [])]));
    input.click();
  });
  /** A picture kept by its file name: as read (for the folder), as drawn, its pixels and aspect. */
  const keepPicture = (pic) => { get().pictures = { ...(get().pictures || {}), [pic.name]: { src: pic.src, href: pic.href, width: pic.width, height: pic.height, aspect: pic.aspect || 0 } }; };
  async function addLogos(b) {
    const fs = await pickFiles(true);
    for (const f of fs) { const pic = await pictureFromFile(f); keepPicture(pic); (b.logos ||= []).push({ src: pic.name, alt: '' }); }
    return fs.length;
  }
  /** A copy beside it (below, if there is room), selected. */
  function duplicate(id) {
    const list = blocks();
    const i = list.findIndex((b, k) => idOf(b, k) === id);
    if (i < 0) return;
    const c = JSON.parse(JSON.stringify(list[i]));
    c.id = newId();
    delete c.locked;
    const P = resolvePage(page());
    if (c.box) c.box = [c.box[0] + 5, c.box[1] + 5, c.box[2], c.box[3]];
    else if (c.at) {
      if (c.at.row + c.at.rows * 2 - 1 <= P.grid.rows) c.at.row += c.at.rows;
      else if (c.at.col + c.at.cols * 2 - 1 <= P.grid.columns) c.at.col += c.at.cols;
    }
    list.splice(i + 1, 0, c);
    selected = c.id;
    changed();
  }

  /** In the content area: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'. */
  function align(b, where) {
    if (b.locked) return;
    const P = resolvePage(page());
    if (b.at) {
      const g = P.grid;
      if (where === 'left') b.at.col = 1;
      if (where === 'right') b.at.col = g.columns - b.at.cols + 1;
      if (where === 'center') b.at.col = Math.round((g.columns - b.at.cols) / 2) + 1;
      if (where === 'top') b.at.row = 1;
      if (where === 'bottom') b.at.row = g.rows - b.at.rows + 1;
      if (where === 'middle') b.at.row = Math.round((g.rows - b.at.rows) / 2) + 1;
    } else if (b.box) {
      const c = pageAreas(P, lastResult ? lastResult.height / MM_TO_PX - 2 * lastResult.offset : null).content;
      const [x, y, w, hh] = b.box;
      const nx = { left: c.x, center: c.x + (c.w - w) / 2, right: c.x + c.w - w }[where] ?? x;
      const ny = { top: c.y, middle: c.y + (c.h - hh) / 2, bottom: c.y + c.h - hh }[where] ?? y;
      b.box = [Math.round(nx * 2) / 2, Math.round(ny * 2) / 2, w, hh];
    }
    changed();
  }

  function removeBlock(id, { quiet = false } = {}) {
    if (blockById(id)?.locked) return;
    page().blocks = blocks().filter((b, i) => idOf(b, i) !== id);
    others.delete(id);
    if (selected === id) { selected = others.size ? [...others][0] : null; if (selected) others.delete(selected); }
    if (!quiet) changed();
  }
  function moveInList(id, d) {
    const list = blocks();
    const i = list.findIndex((b, k) => idOf(b, k) === id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    changed();
  }
  /** Picks a block; with `add` (Shift), adds it to the picked ones or takes it out. */
  function select(id, add = false) {
    if (add && selected && id !== selected) { if (others.has(id)) others.delete(id); else others.add(id); }
    else if (add && id === selected && others.size) { selected = [...others][0]; others.delete(selected); }
    else {
      selected = id;
      others.clear();
      // A grouped block brings its group along.
      const grp = blockById(id)?.group;
      if (grp) for (const q of blocks()) if (q.group === grp && q.id !== id) others.add(q.id);
    }
    redrawAll();
  }

  // The look of a block (not its content or place), to copy onto others.
  const STYLE_KEYS = ['style', 'size', 'color', 'align', 'valign', 'background', 'border', 'border_width', 'radius', 'padding', 'fit', 'weight'];
  function copyStyle(b) { styleClip = Object.fromEntries(STYLE_KEYS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]])); styleClip.__type = b.type; redrawAll(); }
  function pasteStyle() {
    if (!styleClip) return;
    for (const id of picked()) {
      const q = blockById(id);
      if (!q || q.locked) continue;
      for (const k of STYLE_KEYS) { if (k === 'style' && q.type !== styleClip.__type) continue; if (styleClip[k] === undefined) delete q[k]; else q[k] = styleClip[k]; }
    }
    changed();
  }
  function groupPicked(on) {
    const ids = picked();
    const grp = on ? `g${Date.now().toString(36)}` : null;
    const members = on ? ids : blocks().filter((q) => q.group && q.group === blockById(selected)?.group).map((q) => q.id);
    for (const id of members) { const q = blockById(id); if (!q) continue; if (grp) q.group = grp; else delete q.group; }
    changed();
  }
  /** The picked blocks: the first, then the others (ids that still exist). */
  const picked = () => [selected, ...others].filter((id) => id && blockById(id));
  const indexOf = (id) => blocks().findIndex((b, j) => idOf(b, j) === id);

  /** A block placed at this box (mm): free blocks take it, grid blocks snap to its cells. */
  function placeMm(b, box, { size = true } = {}) {
    if (b.box) { b.box = [box.x, box.y, size ? box.w : b.box[2], size ? box.h : b.box[3]].map((v) => Math.round(v * 2) / 2); return; }
    const P = resolvePage(page());
    const areas = pageAreas(P, lastResult ? lastResult.height / MM_TO_PX - 2 * lastResult.offset : null);
    const { columns, rows, gutter } = P.grid;
    const c = areas.content;
    const cw = (c.w - (columns - 1) * gutter) / columns, rh = (c.h - (rows - 1) * gutter) / rows;
    const cols = size ? Math.max(1, Math.min(columns, Math.round((box.w + gutter) / (cw + gutter)))) : b.at.cols;
    const rws = size ? Math.max(1, Math.min(rows, Math.round((box.h + gutter) / (rh + gutter)))) : b.at.rows;
    const sn = snapToGrid(box.x, box.y, P, areas);
    b.at = { ...b.at, cols, rows: rws, col: Math.max(1, Math.min(sn.col, columns - cols + 1)), row: Math.max(1, Math.min(sn.row, rows - rws + 1)) };
  }

  /** Several at once: align to their common box, distribute evenly, or take the first one's width or height. */
  function arrange(how) {
    const ids = picked().filter((id) => !blockById(id).locked);
    const items = ids.map((id) => ({ b: blockById(id), box: lastResult?.boxes?.[indexOf(id)] })).filter((q) => q.box);
    if (items.length < 2) return;
    const L = Math.min(...items.map((q) => q.box.x)), T = Math.min(...items.map((q) => q.box.y));
    const Rr = Math.max(...items.map((q) => q.box.x + q.box.w)), B = Math.max(...items.map((q) => q.box.y + q.box.h));
    const first = lastResult.boxes[indexOf(selected)];
    for (const q of items) {
      const x = q.box;
      const to = {
        left: { ...x, x: L }, center: { ...x, x: (L + Rr) / 2 - x.w / 2 }, right: { ...x, x: Rr - x.w },
        top: { ...x, y: T }, middle: { ...x, y: (T + B) / 2 - x.h / 2 }, bottom: { ...x, y: B - x.h },
        width: { ...x, w: first.w }, height: { ...x, h: first.h },
      }[how];
      if (to) placeMm(q.b, to, { size: how === 'width' || how === 'height' });
    }
    if (how === 'hspace' || how === 'vspace') {
      const h0 = how === 'hspace';
      const sorted = [...items].sort((a, b) => (h0 ? a.box.x - b.box.x : a.box.y - b.box.y));
      const span = h0 ? Rr - L : B - T;
      const used = sorted.reduce((sum, q) => sum + (h0 ? q.box.w : q.box.h), 0);
      const gap = (span - used) / (sorted.length - 1);
      const size = (q) => (h0 ? q.box.w : q.box.h);
      if (gap >= 0) {
        // The same space between neighbours.
        let at = h0 ? L : T;
        for (const q of sorted) {
          placeMm(q.b, h0 ? { ...q.box, x: at } : { ...q.box, y: at }, { size: false });
          at += size(q) + gap;
        }
      } else {
        // They overlap: their centres evenly spaced instead.
        const c0 = (h0 ? sorted[0].box.x : sorted[0].box.y) + size(sorted[0]) / 2;
        const last = sorted[sorted.length - 1];
        const c1 = (h0 ? last.box.x : last.box.y) + size(last) / 2;
        sorted.forEach((q, k) => {
          const c = c0 + ((c1 - c0) * k) / (sorted.length - 1);
          placeMm(q.b, h0 ? { ...q.box, x: c - size(q) / 2 } : { ...q.box, y: c - size(q) / 2 }, { size: false });
        });
      }
    }
    changed();
  }

  /** "Fix it": what a check suggests, applied to its block. */
  function fix(pr) {
    const b = blocks()[pr.block];
    if (!b || !pr.fix) return;
    // The panels' text: they are drawn again from their files (their recipe keeps the new sizes).
    if (pr.fix.panelText) { scalePanelText(pr.fix.panels, pr.fix.panelText); return; }
    if (pr.fix.fit) b.fit = pr.fix.fit;
    if (pr.fix.size) b.size = pr.fix.size;
    if (pr.fix.inside) {
      const P = resolvePage(page());
      const c = pageAreas(P, lastResult ? lastResult.height / MM_TO_PX - 2 * lastResult.offset : null).content;
      if (b.box) {
        const [x, y, w, hh] = b.box;
        const W = Math.min(w, c.w), H = Math.min(hh, c.h);
        b.box = [Math.min(Math.max(x, c.x), c.x + c.w - W), Math.min(Math.max(y, c.y), c.y + c.h - H), W, H];
      } else if (b.at) {
        b.at.col = Math.min(b.at.col, P.grid.columns); b.at.row = Math.min(b.at.row, P.grid.rows);
      }
    }
    changed();
  }

  // ── Side panel ──
  function pageSection() {
    const p = page();
    const r = resolvePage(p);
    const fmt = h('select', {}, ...KINDS.map((k) => h('optgroup', { label: t(`page_kind_${k}`) },
      ...Object.entries(PAGE_FORMATS).filter(([, f]) => f.kind === k).map(([id]) => h('option', { value: id }, fmtName(id))))),
    h('option', { value: 'custom' }, t('page_format_custom')));
    fmt.value = PAGE_FORMAT_IDS.includes(p.format) ? p.format : 'custom';
    fmt.addEventListener('change', () => {
      if (fmt.value === 'custom') Object.assign(p, { format: 'custom', width: Math.round(r.width), height: Math.round(r.height ?? r.width), unit: 'mm' });
      else { p.format = fmt.value; delete p.width; delete p.height; delete p.unit; delete p.orientation; }
      changed();
    });
    // A ready page to start from: replaces the blocks (undo brings them back).
    const tpl = h('select', {}, h('option', { value: '' }, t('page_template_pick')), ...PAGE_TEMPLATE_IDS.map((id) => h('option', { value: id }, t(`page_template_${id}`))));
    tpl.addEventListener('change', () => { if (tpl.value) applyTemplate(tpl.value); });
    const out = [heading('page_title'), row(t('page_template'), tpl, t('page_template_help')), row(t('page_format'), fmt)];
    const f = PAGE_FORMATS[p.format];
    if (f && f.size[1] !== null) {
      out.push(row(t('page_orientation'), sel(['portrait', 'landscape'], r.width > (r.height ?? 0) ? 'landscape' : 'portrait', (v) => { p.orientation = v; }, (v) => t(`page_orientation_${v}`))));
    }
    if (p.format === 'custom' || (f && f.size[1] === null)) {
      out.push(h('div', { class: 'field-pair' },
        ...(p.format === 'custom' ? [row(t('page_width_mm'), num(Math.round(r.width), (v) => { p.width = v; p.unit = 'mm'; }, { min: 10, max: 5000 }))] : []),
        row(t('page_height_mm'), num(r.height ? Math.round(r.height) : null, (v) => { p.height = v; p.unit = 'mm'; }, { min: 10, max: 5000, placeholder: t('page_height_free') }))));
    }
    out.push(h('div', { class: 'field-pair' },
      row(t('page_margin_mm'), num(r.margin[0], (v) => { p.margin = v; }, { max: 300 })),
      row(t('page_safe_mm'), num(r.safe, (v) => { p.safe = v; }, { max: 100 }), t('page_safe_help'))));
    out.push(h('div', { class: 'field-pair' },
      row(t('page_columns'), num(r.grid.columns, (v) => { p.grid = { ...(p.grid || {}), columns: v }; }, { min: 1, max: 24 })),
      row(t('page_rows'), num(r.grid.rows, (v) => { p.grid = { ...(p.grid || {}), rows: v }; }, { min: 1, max: 48 })),
      row(t('page_gutter_mm'), num(r.grid.gutter, (v) => { p.grid = { ...(p.grid || {}), gutter: v }; }, { max: 200, step: 0.5 }))));
    out.push(h('div', { class: 'field-pair' },
      row(t('page_background'), color(r.background.color || r.background.from, (v) => { if (isObjLike(p.background) && p.background.picture) p.background = { ...p.background, color: v }; else if (isObjLike(p.background) && p.background.from) p.background = { ...p.background, from: v }; else p.background = v; })),
      row(t('info_accent'), color(r.theme.accent, (v) => { p.theme = { ...(p.theme || {}), accent: v }; })),
      row(t('page_text_color'), color(r.theme.text, (v) => { p.theme = { ...(p.theme || {}), text: v }; }))));
    out.push(row(t('page_font'), sel(PAGE_FONTS, r.theme.font, (v) => { p.theme = { ...(p.theme || {}), font: v }; }, (v) => t(`page_font_${v}`))));
    out.push(h('div', { class: 'samples-panel__actions' }, h('button', { type: 'button', class: 'btn-link', title: t('page_panels_font_help'), onclick: () => panelsFont(r.theme.font) }, t('page_panels_font'))));
    out.push(...backgroundRows(p, r), ...paletteRows(p, r), stylesDetails(p, r),
      row(t('page_baseline'), (() => { const c = h('input', { type: 'checkbox' }); c.checked = baseline; c.addEventListener('change', () => { baseline = c.checked; redrawAll(); }); return c; })(), t('page_baseline_help')));
    out.push(h('div', { class: 'field-pair' },
      row(t('page_bleed_mm'), num(r.bleed, (v) => { p.bleed = v; }, { max: 20, step: 0.5 }), t('page_bleed_help')),
      row(t('page_crop_marks'), check(r.cropMarks, (v) => { p.crop_marks = v; }))));
    out.push(h('div', { class: 'samples-panel__actions' }, h('button', { type: 'button', class: 'btn-secondary', onclick: backToPoster }, t('page_back'))));
    return out;
  }

  /** `a` mixed into `b`: share 0 is b, 1 is a (#rrggbb). */
  const tint = (a, b, share) => {
    const c = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
    return `#${[0, 1, 2].map((i) => Math.round(c(a, i) * share + c(b, i) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
  };
  const isObjLike = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  /** The background: a colour, a gradient (from → to, at an angle) or a picture. */
  function backgroundRows(p, r) {
    const kind = r.background.picture ? 'picture' : r.background.from ? 'gradient' : 'color';
    const out = [row(t('page_bg_kind'), sel(['color', 'gradient', 'picture'], kind, async (v) => {
      if (v === 'color') p.background = r.background.color || r.background.from || '#ffffff';
      // To a light tint of the accent: text stays readable over it.
      if (v === 'gradient') p.background = { from: r.background.color || r.background.from || '#ffffff', to: tint(r.theme.accent, r.background.color || '#ffffff', 0.18), angle: 90 };
      if (v === 'picture') {
        const f = await pickFile();
        if (!f) { changed(); return; }
        const pic = await pictureFromFile(f);
        keepPicture(pic);
        p.background = { picture: pic.name, fit: 'cover', opacity: 0.25, color: r.background.color || '#ffffff' };
      }
    }, (v) => t(`page_bg_${v}`)))];
    if (kind === 'gradient') {
      out.push(h('div', { class: 'field-pair' },
        row(t('page_bg_to'), color(r.background.to, (v) => { p.background = { ...p.background, to: v }; })),
        row(t('page_bg_angle'), num(r.background.angle, (v) => { p.background = { ...p.background, angle: v ?? 90 }; }, { min: 0, max: 360, step: 15 }))));
    }
    if (kind === 'picture') {
      out.push(h('div', { class: 'field-pair' },
        row(t('page_fit_picture'), sel(['cover', 'contain'], r.background.fit, (v) => { p.background = { ...p.background, fit: v }; }, (v) => t(`page_fit_${v}`))),
        row(t('page_bg_opacity'), num(Math.round(r.background.opacity * 100), (v) => { p.background = { ...p.background, opacity: (v ?? 100) / 100 }; }, { min: 0, max: 100, step: 5 }))));
    }
    return out;
  }

  /** Colour sets: the built-in ones, and the ones saved here (an institution's). */
  function paletteRows(p, r) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(SAVED_PALETTES) || '{}') || {}; } catch { saved = {}; }
    const all = { ...PALETTES, ...saved };
    const pick = h('select', { 'aria-label': t('page_palette') }, h('option', { value: '' }, t('page_palette_pick')),
      ...Object.keys(all).map((k) => h('option', { value: k }, PALETTES[k] ? t(`page_palette_${k}`) : `★ ${k}`)));
    pick.addEventListener('change', () => {
      const c = all[pick.value];
      if (!c) return;
      p.theme = { ...(p.theme || {}), accent: c[0], text: c[1] };
      p.background = c[2];
      changed();
    });
    const save = h('button', { type: 'button', class: 'btn-link', onclick: () => {
      const name = (window.prompt(t('page_palette_name')) || '').trim();
      if (!name) return;
      try { localStorage.setItem(SAVED_PALETTES, JSON.stringify({ ...saved, [name]: [r.theme.accent, r.theme.text, r.background.color || r.background.from || '#ffffff'] })); } catch { /* full or blocked */ }
      changed();
    } }, t('page_palette_save'));
    return [row(t('page_palette'), pick), h('div', { class: 'samples-panel__actions' }, save)];
  }

  /** The named text styles: change one, and every block in that style follows. */
  function stylesDetails(p, r) {
    const rows = TEXT_STYLES.map((name) => {
      const st = r.theme.styles[name];
      const set = (k, v) => { const own = { ...(p.theme?.styles?.[name] || {}) }; if (v === null || v === undefined) delete own[k]; else own[k] = v; p.theme = { ...(p.theme || {}), styles: { ...(p.theme?.styles || {}), [name]: own } }; };
      const bold = h('input', { type: 'checkbox', title: t('page_style_bold'), 'aria-label': `${t(`page_style_${name}`)} · ${t('page_style_bold')}` });
      bold.checked = st.weight === 'bold';
      bold.addEventListener('change', () => { set('weight', bold.checked ? 'bold' : 'normal'); changed(); });
      const it = h('input', { type: 'checkbox', title: t('page_style_italic'), 'aria-label': `${t(`page_style_${name}`)} · ${t('page_style_italic')}` });
      it.checked = !!st.italic;
      it.addEventListener('change', () => { set('italic', it.checked); changed(); });
      const size = num(st.size, (v) => set('size', v), { min: 3, max: 400, step: 0.5 });
      size.setAttribute('aria-label', `${t(`page_style_${name}`)} · pt`);
      const col = color(st.color || (['title', 'heading', 'key'].includes(name) ? r.theme.accent : r.theme.text), (v) => set('color', v));
      col.setAttribute('aria-label', `${t(`page_style_${name}`)} · ${t('style_color')}`);
      return h('div', { class: 'page-styles__row' }, h('span', {}, t(`page_style_${name}`)), size, h('label', { title: t('page_style_bold') }, bold, 'B'), h('label', { title: t('page_style_italic') }, it, h('i', {}, 'I')), col);
    });
    return h('details', { class: 'fig-more' }, h('summary', {}, t('page_styles')),
      h('div', { class: 'page-styles' }, h('div', { class: 'page-styles__row page-styles__head' }, h('span', {}, ''), h('span', {}, 'pt'), h('span', {}, ''), h('span', {}, ''), h('span', {}, '')), ...rows),
      h('p', { class: 'sci-note' }, t('page_styles_help')));
  }

  function blockLabel(b, i) {
    const what = b.type === 'text' ? String(b.text || '').split('\n')[0].slice(0, 24)
      : b.type === 'picture' ? b.src || '' : b.type === 'panel' ? letter(Math.max(1, Number(b.panel) || 1) - 1)
        : b.type === 'key' ? `${b.value ?? ''} ${b.unit ?? ''}` : b.type === 'qr' ? b.url || ''
          : b.type === 'equation' ? String(b.tex || '').slice(0, 24)
          : b.type === 'structure' ? String(b.smiles || '').slice(0, 24)
          : b.type === 'references' ? t('page_refs_n', { n: parseBibtex(b.bibtex || '').entries.length })
          : b.type === 'logos' ? (b.logos || []).map((l) => l.src).join(', ').slice(0, 24)
          : b.type === 'authors' ? (b.authors || []).map((a) => a.name).filter(Boolean).join(', ').slice(0, 24)
          : b.type === 'table' ? (b.from ? `${letter((b.from.panel || 1) - 1)} ${resultLabelOf(b.from.key)}` : String(b.text || '').split('\n')[0].slice(0, 24)) : '';
    return `${i + 1}. ${t(`page_block_${b.type}`)}${what ? ` · ${what}` : ''}`;
  }

  function blocksSection() {
    ensureIds();
    const out = [heading('page_blocks'),
      h('div', { class: 'page-add' }, ...ADDABLE.map((type) => h('button', { type: 'button', class: 'btn-secondary', onclick: () => addBlock(type) }, `+ ${t(`page_block_${type}`)}`)))];
    const list = h('ol', { class: 'page-blocks' });
    blocks().forEach((b, i) => {
      const id = idOf(b, i);
      const n = problems.filter((q) => q.block === i && q.severity !== 'info').length;
      list.append(h('li', { class: `page-blocks__item${id === selected ? ' is-selected' : ''}${others.has(id) ? ' is-also' : ''}` },
        h('button', { type: 'button', class: 'page-blocks__name', onclick: (e) => select(id, e.shiftKey) }, b.locked ? '🔒 ' : '', blockLabel(b, i), n ? h('span', { class: 'page-blocks__warn', title: t('page_checks') }, ` ⚠${n}`) : null),
        h('button', { type: 'button', class: 'sci-btn-icon', title: t('page_up'), 'aria-label': t('page_up'), onclick: () => moveInList(id, -1) }, '↑'),
        h('button', { type: 'button', class: 'sci-btn-icon', title: t('page_down'), 'aria-label': t('page_down'), onclick: () => moveInList(id, 1) }, '↓'),
        h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => removeBlock(id) }, '×')));
    });
    out.push(list, h('p', { class: 'sci-note' }, t('page_canvas_help')));
    const b = selected ? blockById(selected) : null;
    if (b && others.size) out.push(...severalForm());
    if (b) out.push(...blockForm(b));
    return out;
  }

  function severalForm() {
    const n = picked().length;
    const icon = (key, glyph, how, enabled = true) => h('button', { type: 'button', class: 'sci-btn-icon', title: t(key), 'aria-label': t(key), disabled: !enabled, onclick: () => arrange(how) }, glyph);
    return [h('h4', { class: 'page-form__title' }, t('page_several', { n })),
      h('div', { class: 'page-tools', role: 'toolbar', 'aria-label': t('page_several', { n }) },
        icon('page_align_left', '⇤', 'left'), icon('page_align_center', '↔', 'center'), icon('page_align_right', '⇥', 'right'),
        icon('page_align_top', '⤒', 'top'), icon('page_align_middle', '↕', 'middle'), icon('page_align_bottom', '⤓', 'bottom'),
        h('span', { class: 'page-tools__sep' }),
        icon('page_distribute_h', '⋯', 'hspace', n >= 3), icon('page_distribute_v', '⋮', 'vspace', n >= 3),
        h('span', { class: 'page-tools__sep' }),
        icon('page_same_width', 'W', 'width'), icon('page_same_height', 'H', 'height'),
        h('span', { class: 'page-tools__sep' }),
        h('button', { type: 'button', class: 'sci-btn-icon', title: t('page_group'), 'aria-label': t('page_group'), onclick: () => groupPicked(true) }, '⊞'),
        h('button', { type: 'button', class: 'sci-btn-icon', title: t('page_paste_style'), 'aria-label': t('page_paste_style'), disabled: !styleClip, onclick: () => pasteStyle() }, '⎘')),
      h('p', { class: 'sci-note' }, t('page_several_help'))];
  }

  function blockForm(b) {
    const out = [h('h4', { class: 'page-form__title' }, t('page_block_props', { what: t(`page_block_${b.type}`) }))];
    const P = resolvePage(page());
    const icon = (label, glyph, on, extra = {}) => h('button', { type: 'button', class: 'sci-btn-icon', title: label, 'aria-label': label, onclick: on, ...extra }, glyph);
    out.push(h('div', { class: 'page-tools', role: 'toolbar', 'aria-label': t('page_tools') },
      icon(t('page_duplicate'), '⧉', () => duplicate(b.id)),
      icon(b.locked ? t('page_unlock') : t('page_lock'), b.locked ? '🔒' : '🔓', () => { b.locked = !b.locked; if (!b.locked) delete b.locked; changed(); }, { 'aria-pressed': String(!!b.locked) }),
      h('span', { class: 'page-tools__sep' }),
      ...[['left', '⇤'], ['center', '↔'], ['right', '⇥'], ['top', '⤒'], ['middle', '↕'], ['bottom', '⤓']].map(([w, g]) => icon(t(`page_align_${w}`), g, () => align(b, w), { disabled: !!b.locked })),
      h('span', { class: 'page-tools__sep' }),
      icon(t('page_copy_style'), '🖌', () => copyStyle(b)),
      icon(t('page_paste_style'), '⎘', () => pasteStyle(), { disabled: !styleClip }),
      b.group ? icon(t('page_ungroup'), '⊟', () => groupPicked(false)) : null));
    // Where: on the grid, or free in mm.
    const free = !!b.box;
    out.push(row(t('page_place'), sel(['grid', 'free'], free ? 'free' : 'grid', (v) => {
      const box = lastResult?.boxes?.[blocks().indexOf(b)];
      if (v === 'free' && box) { b.box = [box.x, box.y, box.w, box.h].map((q) => Math.round(q * 2) / 2); delete b.at; }
      if (v === 'grid') { const c = box ? snapToGrid(box.x, box.y, P) : { col: 1, row: 1 }; b.at = { ...c, cols: 1, rows: 1 }; delete b.box; }
    }, (v) => t(`page_place_${v}`))));
    if (free) {
      const [x, y, w, hh] = b.box;
      const set = (k) => (v) => { b.box[k] = v ?? 0; };
      out.push(h('div', { class: 'field-pair' },
        row('x (mm)', num(x, set(0), { min: -50, max: 5000, step: 0.5 })), row('y (mm)', num(y, set(1), { min: -50, max: 5000, step: 0.5 })),
        row(t('page_w_mm'), num(w, set(2), { min: 1, max: 5000, step: 0.5 })), row(t('page_h_mm'), num(hh, set(3), { min: 1, max: 5000, step: 0.5 }))));
    } else {
      const a = b.at || (b.at = { col: 1, row: 1, cols: 1, rows: 1 });
      const set = (k) => (v) => { a[k] = Math.max(1, Math.round(v ?? 1)); };
      out.push(h('div', { class: 'field-pair' },
        row(t('page_col'), num(a.col, set('col'), { min: 1, max: P.grid.columns })), row(t('page_row'), num(a.row, set('row'), { min: 1, max: P.grid.rows })),
        row(t('page_cols'), num(a.cols, set('cols'), { min: 1, max: P.grid.columns })), row(t('page_rows_span'), num(a.rows, set('rows'), { min: 1, max: P.grid.rows }))));
    }

    if (b.type === 'text') {
      out.push(h('div', { class: 'info-field' }, h('span', {}, t('page_text')), textIn(b.text, (v) => { b.text = v; }, { area: true, rows: 5 })),
        h('div', { class: 'sci-note' }, t('page_text_help')),
        row(t('page_style'), sel(TEXT_STYLES, b.style || 'body', (v) => { b.style = v; }, (v) => t(`page_style_${v}`))),
        h('div', { class: 'field-pair' },
          row(t('page_size_pt'), num(b.size ?? null, (v) => { if (v === null) delete b.size; else b.size = v; }, { min: 3, max: 400, step: 0.5, placeholder: String(P.theme.styles[b.style || 'body'].size) })),
          row(t('page_align'), sel(['left', 'center', 'right'], b.align || 'left', (v) => { b.align = v; }, (v) => t(`title_align_${v === 'center' ? 'center' : v}`)))),
        row(t('page_valign'), sel(['top', 'middle', 'bottom'], b.valign || 'top', (v) => { b.valign = v; }, (v) => t(`page_valign_${v}`))),
        row(t('page_fit'), check(b.fit === 'shrink', (v) => { b.fit = v ? 'shrink' : 'warn'; }), t('page_fit_help')),
        // What does not fit flows on into another text block (columns of a section).
        row(t('page_next'), sel(['', ...blocks().filter((q) => q.type === 'text' && q !== b).map((q) => q.id)], b.next || '', (v) => { if (v) b.next = v; else delete b.next; }, (v) => (v ? blockLabel(blockById(v), blocks().indexOf(blockById(v))) : t('page_next_none'))), t('page_next_help')),
        row(t('style_color'), color(b.color || P.theme.text, (v) => { b.color = v; })));
    }
    if (b.type === 'picture') {
      out.push(h('div', { class: 'samples-panel__actions' }, h('button', {
        type: 'button', class: 'btn-secondary', onclick: async () => {
          const f = await pickFile();
          if (!f) return;
          const pic = await pictureFromFile(f);
          keepPicture(pic);
          b.src = pic.name;
          changed();
        },
      }, t('page_picture_change'))),
      row(t('page_fit_picture'), sel(['contain', 'cover'], b.fit || 'contain', (v) => { b.fit = v; }, (v) => t(`page_fit_${v}`))),
      row(t('page_caption'), textIn(b.caption, (v) => { b.caption = v; })),
      row(t('page_alt'), textIn(b.alt, (v) => { b.alt = v; }, { placeholder: t('page_alt_placeholder') })),
      row(t('page_credit'), textIn(b.credit, (v) => { if (v) b.credit = v; else delete b.credit; }, { placeholder: t('page_credit_placeholder') })),
      h('details', { class: 'fig-more' }, h('summary', {}, t('page_crop')),
        h('div', { class: 'field-pair' }, ...['left', 'top', 'right', 'bottom'].map((side, k) => row(t(`page_crop_${side}`), num(Math.round((Array.isArray(b.crop) ? b.crop[k] : 0) * 100), (v) => {
          const c = Array.isArray(b.crop) ? [...b.crop] : [0, 0, 0, 0];
          c[k] = Math.max(0, Math.min(95, v ?? 0)) / 100;
          if (c.every((q) => !q)) delete b.crop; else b.crop = c;
        }, { min: 0, max: 95, step: 1 })))),
        h('p', { class: 'sci-note' }, t('page_crop_help'))),
      h('details', { class: 'fig-more' }, h('summary', {}, t('page_scale_bar')),
        h('div', { class: 'fig-more__stack' },
          h('div', { class: 'field-pair' },
            row(t('page_scale_length'), num(b.scale_bar?.length ?? null, (v) => { b.scale_bar = { ...(b.scale_bar || {}), length: v }; if (v === null) delete b.scale_bar; }, { min: 0, max: 1e6, step: 'any' })),
            row(t('page_scale_unit'), textIn(b.scale_bar?.unit ?? 'µm', (v) => { b.scale_bar = { ...(b.scale_bar || {}), unit: v }; }))),
          row(t('page_scale_pixel'), num(b.scale_bar?.pixel ?? null, (v) => { b.scale_bar = { ...(b.scale_bar || {}), pixel: v }; }, { min: 0, max: 1e6, step: 'any' }), t('page_scale_pixel_help')),
          row(t('page_scale_color'), sel(['white', 'black'], b.scale_bar?.color === 'black' ? 'black' : 'white', (v) => { b.scale_bar = { ...(b.scale_bar || {}), color: v }; }, (v) => t(`page_scale_${v}`))))));
    }
    if (b.type === 'panel') {
      const n = Math.max(1, get().panels.length);
      out.push(row(t('page_panel'), sel(Array.from({ length: n }, (_, k) => k + 1), b.panel || 1, (v) => { b.panel = Number(v); }, (v) => letter(v - 1))));
    }
    if (b.type === 'key') {
      // From a panel's results (redrawn with them), or typed.
      const opts = [];
      get().panels.forEach((p, k) => (p.results || []).forEach((r) => opts.push({ panel: k + 1, op: r.op, key: r.key, series: r.series, r })));
      const keyOf = (o) => JSON.stringify([o.panel, o.op, o.key, o.series || '']);
      const fromSel = h('select', {},
        h('option', { value: '' }, t('page_key_typed')),
        ...opts.map((o) => h('option', { value: keyOf(o) }, `${letter(o.panel - 1)} ${hasTranslation(`sci.op.${o.op}`) ? t(`sci.op.${o.op}`) : o.op} · ${hasTranslation(`sci.result.${o.key}`) ? t(`sci.result.${o.key}`) : o.key}${o.series ? ` · ${o.series}` : ''} = ${formatEstimate(o.r.value, o.r.stderr)}${o.r.unit ? ` ${o.r.unit}` : ''}`)));
      fromSel.value = b.from ? JSON.stringify([b.from.panel || 1, b.from.op || '', b.from.key, b.from.series || '']) : '';
      fromSel.addEventListener('change', () => {
        if (!fromSel.value) delete b.from;
        else {
          const [panel, op, key, series] = JSON.parse(fromSel.value);
          b.from = { panel, op, key, ...(series ? { series } : {}) };
          if (!b.label) b.label = hasTranslation(`sci.result.${key}`) ? t(`sci.result.${key}`) : key;
        }
        changed();
      });
      out.push(row(t('page_key_from'), fromSel));
      out.push(row(t('page_key_label'), textIn(b.label, (v) => { b.label = v; })),
        h('div', { class: 'field-pair' }, b.from ? null : row(t('page_key_value'), textIn(b.value, (v) => { b.value = v; })), row(t('page_key_unit'), textIn(b.unit, (v) => { b.unit = v; }, { placeholder: b.from ? t('page_key_unit_auto') : '' }))),
        h('div', { class: 'sci-note' }, t(b.from ? 'page_key_bound_help' : (opts.length ? 'page_key_help' : 'page_key_none'))));
    }
    if (b.type === 'equation') {
      out.push(h('div', { class: 'info-field' }, h('span', {}, t('page_equation')), textIn(b.tex, (v) => { b.tex = v; }, { area: true, rows: 2 })),
        h('div', { class: 'sci-note' }, t('page_equation_help')),
        row(t('page_size_pt'), num(b.size ?? null, (v) => { if (v === null) delete b.size; else b.size = v; }, { min: 3, max: 400, step: 0.5, placeholder: t('info_width_auto') })));
    }
    if (b.type === 'structure') {
      out.push(row('SMILES / InChI', textIn(b.smiles, (v) => { b.smiles = v.trim(); })),
        row(t('page_caption'), textIn(b.caption, (v) => { b.caption = v; })),
        row(t('style_color'), color(b.color || P.theme.text, (v) => { b.color = v; })),
        h('div', { class: 'sci-note' }, t('page_structure_help')));
    }
    if (b.type === 'references') {
      const bib = textIn(b.bibtex, (v) => { b.bibtex = v; }, { area: true, rows: 8, placeholder: '@article{key,\n  author = {…},\n  title = {…}, …\n}' });
      bib.classList.add('page-bib');
      bib.spellcheck = false;
      const load = h('input', { type: 'file', accept: '.bib,.txt,text/plain', hidden: true });
      load.addEventListener('change', async () => {
        const f = load.files?.[0];
        if (!f) return;
        const text = await f.text();
        b.bibtex = b.bibtex ? `${b.bibtex.trim()}\n\n${text}` : text;
        changed();
      });
      const { entries } = parseBibtex(b.bibtex || '');
      out.push(h('div', { class: 'info-field' }, h('span', {}, t('page_refs_bibtex', { n: entries.length })), bib),
        h('div', { class: 'samples-panel__actions' }, h('button', { type: 'button', class: 'btn-secondary', onclick: () => load.click() }, t('page_refs_load')), load),
        h('div', { class: 'sci-note' }, t('page_refs_help')),
        row(t('page_refs_style'), sel(REFERENCE_STYLES, REFERENCE_STYLES.includes(b.style) ? b.style : 'acs', (v) => { b.style = v; }, (v) => t(`page_refs_style_${v}`))),
        row(t('page_refs_heading_label'), textIn(b.heading, (v) => { b.heading = v; })),
        row(t('page_refs_all'), check(b.only_cited === false, (v) => { if (v) b.only_cited = false; else delete b.only_cited; })),
        entries.length ? h('div', { class: 'sci-note page-refs-keys' }, `${t('page_refs_keys')} `, ...entries.flatMap((e, k) => [k ? ', ' : '', h('code', {}, `\\cite{${e.key}}`)])) : null);
    }
    if (b.type === 'logos') {
      const list = Array.isArray(b.logos) ? b.logos : (b.logos = []);
      const rows = h('div', { class: 'page-logos' });
      list.forEach((l, k) => {
        const alt = textIn(l.alt, (v) => { l.alt = v; }, { placeholder: t('page_alt_placeholder') });
        alt.setAttribute('aria-label', `${t('page_alt')} · ${l.src}`);
        const pic = get().pictures?.[l.src];
        rows.append(h('div', { class: 'page-logos__row' },
          pic ? h('img', { src: pic.href, alt: '', class: 'page-logos__img' }) : h('span', { class: 'page-logos__img' }, '?'),
          h('span', { class: 'page-logos__name', title: l.src }, l.src), alt,
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('page_up'), 'aria-label': t('page_up'), disabled: k === 0, onclick: () => { [list[k - 1], list[k]] = [list[k], list[k - 1]]; changed(); } }, '←'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('page_down'), 'aria-label': t('page_down'), disabled: k === list.length - 1, onclick: () => { [list[k + 1], list[k]] = [list[k], list[k + 1]]; changed(); } }, '→'),
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => { list.splice(k, 1); changed(); } }, '×')));
      });
      out.push(h('div', { class: 'info-field' }, h('span', {}, t('page_logos_list')), rows),
        h('div', { class: 'samples-panel__actions' }, h('button', { type: 'button', class: 'btn-secondary', onclick: async () => { if (await addLogos(b)) changed(); } }, `+ ${t('page_logos_add')}`)),
        h('div', { class: 'sci-note' }, t('page_logos_help')));
    }
    if (b.type === 'authors') {
      const list = Array.isArray(b.authors) ? b.authors : (b.authors = []);
      const affs = Array.isArray(b.affiliations) ? b.affiliations : (b.affiliations = String(b.affiliations || '').split('\n').filter(Boolean));
      const rows = h('div', { class: 'page-authors' });
      list.forEach((a, k) => {
        const orcid = textIn(a.orcid, (v) => { a.orcid = v.trim(); }, { placeholder: '0000-0000-0000-0000' });
        orcid.classList.add('page-authors__orcid');
        orcid.addEventListener('change', () => orcid.setAttribute('aria-invalid', String(!!a.orcid && !orcidValid(a.orcid))));
        orcid.setAttribute('aria-invalid', String(!!a.orcid && !orcidValid(a.orcid)));
        orcid.setAttribute('aria-label', `ORCID · ${a.name || k + 1}`);
        const name = textIn(a.name, (v) => { a.name = v; }, { placeholder: t('page_author_name') });
        name.setAttribute('aria-label', t('page_author_name'));
        const aff = textIn(Array.isArray(a.affiliations) ? a.affiliations.join(',') : (a.affiliations ?? ''), (v) => { a.affiliations = v.split(/[,\s]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0); }, { placeholder: '1,2' });
        aff.classList.add('page-authors__aff');
        aff.setAttribute('aria-label', t('page_author_affs'));
        aff.title = t('page_author_affs');
        const star = h('input', { type: 'checkbox', title: t('page_author_contact'), 'aria-label': t('page_author_contact') });
        star.checked = !!a.corresponding;
        star.addEventListener('change', () => { a.corresponding = star.checked; changed(); });
        rows.append(h('div', { class: 'page-authors__row' }, name, aff, h('label', { class: 'page-authors__star', title: t('page_author_contact') }, star, '*'), orcid,
          h('button', { type: 'button', class: 'sci-btn-icon', title: t('mosaic_remove'), 'aria-label': t('mosaic_remove'), onclick: () => { list.splice(k, 1); changed(); } }, '×')));
      });
      out.push(h('div', { class: 'info-field' }, h('span', {}, t('page_authors_list')), rows),
        h('div', { class: 'samples-panel__actions' }, h('button', { type: 'button', class: 'btn-secondary', onclick: () => { list.push({ name: '', affiliations: affs.length ? [1] : [] }); changed(); } }, `+ ${t('page_author_add')}`)),
        h('div', { class: 'info-field' }, h('span', {}, t('page_affiliations')), textIn(affs.join('\n'), (v) => { b.affiliations = v.split('\n').map((q) => q.trim()).filter(Boolean); }, { area: true, rows: 3 })),
        h('div', { class: 'sci-note' }, t('page_affiliations_help')),
        row(t('page_contact'), textIn(b.contact, (v) => { b.contact = v; }, { placeholder: t('page_contact_placeholder') })),
        row(t('page_show_orcid'), check(b.show_orcid !== false, (v) => { if (v) delete b.show_orcid; else b.show_orcid = false; })),
        row(t('page_align'), sel(['left', 'center', 'right'], b.align || 'left', (v) => { b.align = v; }, (v) => t(`title_align_${v}`))),
        row(t('page_size_pt'), num(b.size ?? null, (v) => { if (v === null) delete b.size; else b.size = v; }, { min: 3, max: 200, step: 0.5, placeholder: String(P.theme.styles.body.size) })));
    }
    if (b.type === 'table') {
      const opts = [];
      get().panels.forEach((p, k) => (p.tables || []).forEach((tb) => opts.push({ panel: k + 1, tb })));
      const keyOf = (o) => JSON.stringify([o.panel, o.tb.op, o.tb.key, o.tb.series || '']);
      const src = h('select', {}, h('option', { value: '' }, t('page_table_typed')),
        ...opts.map((o) => h('option', { value: keyOf(o) }, `${letter(o.panel - 1)} ${opName(o.tb.op)} · ${resultLabelOf(o.tb.key)}${o.tb.series ? ` · ${o.tb.series}` : ''} (${t('page_table_rows_n', { n: o.tb.rows.length })})`)));
      src.value = b.from ? JSON.stringify([b.from.panel || 1, b.from.op || '', b.from.key, b.from.series || '']) : '';
      src.addEventListener('change', () => {
        if (!src.value) { delete b.from; delete b.columns; if (!b.text) b.text = t('page_new_table'); }
        else { const [panel, op, key, series] = JSON.parse(src.value); b.from = { panel, op, key, ...(series ? { series } : {}) }; delete b.columns; }
        changed();
      });
      out.push(row(t('page_table_source'), src));
      const bound = b.from ? opts.find((o) => keyOf(o) === src.value) : null;
      if (bound) {
        // Which columns, in the table's order; the first four when none is chosen.
        const chosen = Array.isArray(b.columns) && b.columns.length ? b.columns : bound.tb.columns.slice(0, 4);
        out.push(h('div', { class: 'info-field' }, h('span', {}, t('page_table_columns')),
          h('div', { class: 'page-cols' }, ...bound.tb.columns.map((c) => {
            const box = h('input', { type: 'checkbox' });
            box.checked = chosen.includes(c);
            box.addEventListener('change', () => {
              const next = bound.tb.columns.filter((q) => (q === c ? box.checked : chosen.includes(q)));
              b.columns = next.length ? next : [c];
              changed();
            });
            return h('label', { class: 'page-cols__item' }, box, ` ${resultLabelOf(c)}`);
          }))),
          row(t('page_table_max_rows'), num(b.max_rows ?? 12, (v) => { b.max_rows = v ?? 12; }, { min: 1, max: 200 })),
          h('div', { class: 'sci-note' }, t('page_table_bound_help')));
      } else if (b.from) {
        out.push(h('div', { class: 'sci-note' }, t('page_table_gone')));
      } else {
        out.push(h('div', { class: 'info-field' }, h('span', {}, t('page_table_text')), textIn(b.text, (v) => { b.text = v; }, { area: true, rows: 6 })),
          h('div', { class: 'sci-note' }, t('page_table_text_help')));
      }
      out.push(row(t('page_size_pt'), num(b.size ?? null, (v) => { if (v === null) delete b.size; else b.size = v; }, { min: 3, max: 200, step: 0.5, placeholder: String(P.theme.styles.body.size) })));
    }
    if (b.type === 'qr') {
      out.push(row(t('page_qr_url'), textIn(b.url, (v) => { b.url = v; }, { placeholder: 'https://…' })), row(t('page_caption'), textIn(b.caption, (v) => { b.caption = v; })));
    }
    if (b.type === 'shape') {
      out.push(row(t('page_shape'), sel(['box', 'line', 'divider', 'arrow'], b.shape || 'box', (v) => { b.shape = v; }, (v) => t(`page_shape_${v}`))),
        b.shape === 'arrow' ? row(t('page_arrow_dir'), sel(['right', 'left', 'down', 'up'], b.dir || 'right', (v) => { b.dir = v; }, (v) => t(`page_arrow_${v}`))) : null,
        row(t('style_color'), color(b.color || P.theme.accent, (v) => { b.color = v; })),
        row(t('page_line_mm'), num(b.width ?? 1, (v) => { b.width = v; }, { min: 0.1, max: 50, step: 0.1 })));
    }
    // The box around any block.
    out.push(h('details', { class: 'fig-more' }, h('summary', {}, t('page_box')),
      h('div', { class: 'fig-more__stack' },
        row(t('page_box_fill'), check(!!b.background, (v) => { if (v) b.background = '#f2f5f8'; else delete b.background; })),
        b.background ? row(t('page_box_color'), color(b.background, (v) => { b.background = v; })) : null,
        row(t('page_box_border'), check(!!b.border, (v) => { if (v) b.border = P.theme.accent; else delete b.border; })),
        h('div', { class: 'field-pair' },
          row(t('page_padding_mm'), num(b.padding ?? 0, (v) => { b.padding = v; }, { max: 200, step: 0.5 })),
          row(t('page_radius_mm'), num(b.radius ?? 0, (v) => { b.radius = v; }, { max: 200, step: 0.5 }))),
        row(t('page_behind'), check(!!b.behind, (v) => { b.behind = v; })))),
      // A call-out: a line from this block to a point of another (a peak in a panel, say).
      h('details', { class: 'fig-more', open: !!b.pointer }, h('summary', {}, t('page_pointer')),
        h('div', { class: 'fig-more__stack' },
          row(t('page_pointer_to'), sel(['', ...blocks().filter((q) => q !== b).map((q) => q.id)], b.pointer?.block || '', (v) => { if (v) b.pointer = { x: 0.5, y: 0.5, ...(b.pointer || {}), block: v }; else delete b.pointer; }, (v) => (v ? blockLabel(blockById(v), blocks().indexOf(blockById(v))) : t('page_next_none')))),
          b.pointer ? h('div', { class: 'field-pair' },
            row(t('page_pointer_x'), num(Math.round(b.pointer.x * 100), (v) => { b.pointer.x = Math.max(0, Math.min(100, v ?? 50)) / 100; }, { min: 0, max: 100 })),
            row(t('page_pointer_y'), num(Math.round(b.pointer.y * 100), (v) => { b.pointer.y = Math.max(0, Math.min(100, v ?? 50)) / 100; }, { min: 0, max: 100 }))) : null,
          h('p', { class: 'sci-note' }, t('page_pointer_help')))));
    return out;
  }

  function checksSection() {
    const shown = problems.filter((q) => q.severity !== 'info' || q.code === 'PAGE_NO_ALT');
    const out = [heading('page_checks')];
    if (!shown.length) { out.push(h('p', { class: 'sci-note page-checks__ok' }, t('page_checks_ok'))); return out; }
    const ul = h('ul', { class: 'page-checks' });
    for (const q of shown.slice(0, 30)) {
      const b = blocks()[q.block];
      const params = { ...q.params, ...(q.params.other ? { other: blockLabel(blockById(q.params.other) || {}, blocks().findIndex((x, i) => idOf(x, i) === q.params.other)) } : {}) };
      ul.append(h('li', { class: `page-checks__${q.severity}` },
        h('span', {}, `${b ? blockLabel(b, q.block) : ''}: ${t(`page.problem.${q.code}`, params)}`),
        h('span', { class: 'page-checks__actions' },
          h('button', { type: 'button', class: 'btn-link', onclick: () => select(q.id) }, t('page_show')),
          q.fix ? h('button', { type: 'button', class: 'btn-link', onclick: () => fix(q) }, t('page_fix')) : null)));
    }
    out.push(ul);
    return out;
  }

  // ── On the page: pick, drag, resize, nudge ──
  function attach(svgEl, result) {
    lastResult = result;
    problems = result.problems || [];
    // While typing the side panel stays (focus); its checks follow the page.
    document.querySelector('.page-checks-wrap')?.replaceChildren(...checksSection());
    const k = MM_TO_PX, off = result.offset;
    const toMm = (evt) => {
      const pt = svgEl.createSVGPoint();
      pt.x = evt.clientX; pt.y = evt.clientY;
      const q = pt.matrixTransform(svgEl.getScreenCTM().inverse());
      return { x: q.x / k - off, y: q.y / k - off };
    };
    const P = result.page;
    const areas = pageAreas(P, result.height / k - 2 * off);
    const sheet = svgEl.parentElement;
    sheet.tabIndex = 0;
    sheet.setAttribute('aria-label', t('page_canvas_label'));
    // The selected block: a solid outline and a corner to resize.
    let handle = null;
    const sel = selected ? svgEl.querySelector(`[data-block="${CSS.escape(selected)}"] .page-block__outline`) : null;
    if (sel) {
      sel.classList.add('is-selected');
      const x = Number(sel.getAttribute('x')) + Number(sel.getAttribute('width'));
      const y = Number(sel.getAttribute('y')) + Number(sel.getAttribute('height'));
      const s = Math.max(10, result.width / 120);
      handle = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      Object.entries({ x: x - s / 2, y: y - s / 2, width: s, height: s, class: 'page-handle' }).forEach(([a, v]) => handle.setAttribute(a, v));
      svgEl.append(handle);
    }
    for (const id of others) svgEl.querySelector(`[data-block="${CSS.escape(id)}"] .page-block__outline`)?.classList.add('is-also');
    let drag = null;
    svgEl.addEventListener('pointerdown', (e) => {
      const g = e.target.closest?.('[data-block]');
      const onHandle = e.target === handle;
      if (!g && !onHandle) return;
      const id = onHandle ? selected : g.dataset.block;
      if (e.shiftKey && !onHandle) { select(id, true); return; }
      if (id !== selected && !others.has(id)) { select(id); return; }
      if (blockById(id)?.locked) return;
      const i = blocks().findIndex((b, j) => idOf(b, j) === id);
      const box = result.boxes[i];
      if (!box) return;
      e.preventDefault();
      svgEl.setPointerCapture(e.pointerId);
      const ghost = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      ghost.setAttribute('class', 'page-ghost');
      svgEl.append(ghost);
      drag = { id, i, mode: onHandle ? 'resize' : 'move', start: toMm(e), box: { ...box }, ghost, now: { ...box } };
      const paint = () => { const b = drag.now; Object.entries({ x: (b.x + off) * k, y: (b.y + off) * k, width: b.w * k, height: b.h * k }).forEach(([a, v]) => ghost.setAttribute(a, v)); };
      drag.paint = paint;
      paint();
    });
    svgEl.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = toMm(e);
      const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      drag.now = drag.mode === 'move' ? { ...drag.box, x: drag.box.x + dx, y: drag.box.y + dy } : { ...drag.box, w: Math.max(5, drag.box.w + dx), h: Math.max(5, drag.box.h + dy) };
      drag.paint();
    });
    const finish = () => {
      if (!drag) return;
      const { i, mode, now, box: from } = drag;
      const b = blocks()[i];
      drag.ghost.remove();
      drag = null;
      if (!b) return;
      // Several picked: they all move by as much.
      if (mode === 'move' && others.size) {
        const dx = now.x - from.x, dy = now.y - from.y;
        for (const id of picked()) {
          const q = blockById(id), bx = result.boxes[indexOf(id)];
          if (q && bx && !q.locked) placeMm(q, { ...bx, x: bx.x + dx, y: bx.y + dy }, { size: false });
        }
        changed();
        return;
      }
      if (b.box) {
        b.box = [now.x, now.y, now.w, now.h].map((v) => Math.round(v * 2) / 2);
      } else {
        const { columns, rows, gutter } = P.grid;
        const c = areas.content;
        const cw = (c.w - (columns - 1) * gutter) / columns, rh = (c.h - (rows - 1) * gutter) / rows;
        if (mode === 'move') {
          const s = snapToGrid(now.x, now.y, P, areas);
          b.at = { ...b.at, col: Math.min(s.col, columns - b.at.cols + 1), row: Math.min(s.row, rows - b.at.rows + 1) };
        } else {
          b.at = { ...b.at, cols: Math.max(1, Math.min(columns - b.at.col + 1, Math.round((now.w + gutter) / (cw + gutter)))), rows: Math.max(1, Math.min(rows - b.at.row + 1, Math.round((now.h + gutter) / (rh + gutter)))) };
        }
      }
      changed();
    };
    svgEl.addEventListener('pointerup', finish);
    svgEl.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; } });
    sheet.addEventListener('keydown', (e) => {
      const b = selected ? blockById(selected) : null;
      if (!b) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(selected); return; }
      if (e.key === 'Escape' && others.size) { e.preventDefault(); others.clear(); redrawAll(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); for (const id of picked()) removeBlock(id, { quiet: true }); changed(); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      for (const id of picked()) {
        const q = blockById(id);
        if (!q || q.locked) continue;
        if (q.box) { const step = e.shiftKey ? 5 : 1; q.box = [q.box[0] + d[0] * step, q.box[1] + d[1] * step, q.box[2], q.box[3]]; }
        else {
          const g = P.grid;
          if (e.shiftKey) { q.at.cols = Math.max(1, Math.min(g.columns - q.at.col + 1, q.at.cols + d[0])); q.at.rows = Math.max(1, Math.min(g.rows - q.at.row + 1, q.at.rows + d[1])); }
          else { q.at.col = Math.max(1, Math.min(g.columns - q.at.cols + 1, q.at.col + d[0])); q.at.row = Math.max(1, Math.min(g.rows - q.at.rows + 1, q.at.row + d[1])); }
        }
      }
      changed();
      requestAnimationFrame(() => document.querySelector('.info-sheet--page')?.focus());
    });
  }

  return {
    convert,
    attach,
    side: () => {
      ensureHist();
      const undoBar = h('div', { class: 'samples-panel__actions page-undo' },
        h('button', { type: 'button', class: 'btn-secondary', disabled: !hist.canUndo(), title: 'Ctrl+Z', onclick: () => travel('undo') }, t('page_undo')),
        h('button', { type: 'button', class: 'btn-secondary', disabled: !hist.canRedo(), title: 'Ctrl+Shift+Z', onclick: () => travel('redo') }, t('page_redo')));
      return [...pageSection(), undoBar, ...blocksSection(), h('div', { class: 'page-checks-wrap', 'aria-live': 'polite' }, ...checksSection())];
    },
    /** Undo ('undo') or redo ('redo') a change of the page; false when there is none. */
    travel,
    selected: () => selected,
    /** The baseline grid is shown on the canvas. */
    baseline: () => baseline,
  };
}
