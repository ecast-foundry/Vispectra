// ============================================================
// UI — ANNOTATIONS PANEL: tools, list and properties
// ============================================================
// "✏️ Edit on the figure" turns the editor on (plot/annotationEditor.js):
// the pointer places, selects and moves annotations instead of zooming.
// A tool places one annotation; the list selects; the form below edits
// the selected one (text, size, colour, line, arrow heads, fill, its
// anchoring and exact coordinates). Keys while editing: Delete removes,
// Esc drops the tool or the selection, arrows nudge (Shift: 10 px),
// Ctrl+Z undoes.
//
// DOM: #annotationsPanel (body), toggled by #toggleAnnotationsPanel.
// ============================================================

import { state } from '../plot/state.js';
import { resolveStack, segmentsFor } from '../plot/stack.js';
import { t } from '../i18n.js';
import { icon } from './icons.js';
import { newAnnotation, reanchor, toPx, fromPx, formatValue, PLACES } from '../plot/annotations.js';
import { snapshotAnnotations, undoAnnotations, clientToSvg } from '../plot/annotationEditor.js';
import { currentMode } from './modes.js';
import { svgToDataUrl, svgInText, svgAspect } from '../services/svgInline.js';
import { h } from '../util/dom.js';
import { CATALOG, CATALOG_GROUPS, searchCatalog, catalogName } from '../chem/catalog.js';
import { checkSmiles, cleanSmiles, loadChem } from '../chem/structures.js';
import { getLanguage } from '../i18n.js';
import { isDesktop, editExternal, editStop, pictureExt } from '../desktop.js';

// Tools and their icons (src/ui/icons.js: ann-*), drawn the same everywhere.
const TOOLS = ['text', 'arrow', 'curve', 'line', 'brace', 'bracket', 'rect', 'ellipse', 'vline', 'hline', 'image', 'molecules'];
const ICON = { text: 'ann-text', arrow: 'ann-arrow', curve: 'ann-curve', bracket: 'ann-bracket', rect: 'ann-rect', ellipse: 'ann-ellipse', vline: 'ann-vline', hline: 'ann-hline', image: 'ann-image', molecules: 'ann-molecules' };
const MAX_IMAGE = 3 * 1024 * 1024;

// ── Pictures from other programs: a file, the clipboard, a drop ──
const PICTURE_TYPE = /^image\/(png|jpeg|gif|webp|svg\+xml)$/i;
const PICTURE_EXT = /\.(png|jpe?g|gif|webp|svg)$/i;
/** A picture a note can hold (by its type, or its name when the type is missing). */
export const isPictureFile = (f) => !!f && (PICTURE_TYPE.test(f.type || '') || PICTURE_EXT.test(f.name || ''));
const isSvgFile = (f) => /svg/i.test(f.type || '') || /\.svg$/i.test(f.name || '');

const readAs = (file, how) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result));
  r.onerror = () => rej(r.error);
  r[how](file);
});
const naturalAspect = (href) => new Promise((res) => {
  const img = new Image();
  img.onload = () => res(img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0);
  img.onerror = () => res(-1);
  img.src = href;
});

const PICTURE_TYPES = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

/** Bytes as a data: URL of the given type. */
function bytesToDataUrl(bytes, type) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(bin)}`;
}

/** A short name for an annotation in the list. */
function summary(a) {
  const text = String(a.text || '').split('\n')[0].trim();
  if (a.type === 'text' || (text && !/^\{[xy]\}$/.test(text))) return text.slice(0, 28) || t('ann_type_text');
  if (a.type === 'vline') return `x = ${formatValue(a.space === 'data' ? a.p1[0] : NaN) || '…'}`;
  if (a.type === 'hline') return `y = ${formatValue(a.space === 'data' ? a.p1[1] : NaN) || '…'}`;
  if (a.type === 'arrow' && a.head === 'none') return t('ann_type_line');
  if (a.type === 'bracket') return t(a.shape === 'bracket' ? 'ann_type_bracket' : 'ann_type_brace');
  if (a.type === 'molecules') {
    const names = (a.items || []).map((it) => it.name || it.smiles).filter(Boolean);
    return names.length ? names.join(', ').slice(0, 40) : t('ann_type_molecules');
  }
  return t(`ann_type_${a.type}`);
}

/**
 * @param {{ redraw: () => void, hasFigure: () => boolean }} hooks
 */
export function initAnnotationsPanel({ redraw, hasFigure = () => true } = {}) {
  const box = document.getElementById('annotationsPanel');
  if (!box) return { render() {}, stopEditing() {} };
  let pendingSnap = null;
  const selected = () => state.annotations.find((a) => a.id === state.annotationSelected) || null;
  const update = () => { redraw(); render(); };

  function setEditing(on) {
    state.annotationEditing = !!on;
    if (!on) { state.annotationTool = null; state.annotationSelected = null; state.annotationPending = null; }
    update();
  }

  // The tool shown as chosen (brace and bracket are one type, 'bracket').
  let activeTool = null;
  function chooseTool(tool) {
    if (tool === 'image') { pickImage(); return; }
    if (tool === 'molecules') { addMolecules(); return; }
    const again = activeTool === tool && !!state.annotationTool;
    state.annotationEditing = true;
    activeTool = again ? null : tool;
    state.annotationTool = again ? null : tool === 'brace' ? 'bracket' : tool;
    state.annotationPending = again ? null : tool === 'brace' ? { shape: 'brace' } : tool === 'bracket' ? { shape: 'bracket' } : null;
    update();
  }

  function pickImage() {
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml' });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > MAX_IMAGE) { alert(t('ann_image_too_big', { mb: 3 })); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const href = String(reader.result);
        const img = new Image();
        img.onload = () => {
          state.annotationEditing = true;
          state.annotationTool = 'image';
          activeTool = 'image';
          state.annotationPending = { href, aspect: img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0 };
          update();
        };
        img.onerror = () => alert(t('ann_image_bad'));
        img.src = href;
      };
      reader.readAsDataURL(file);
    });
    input.click();
  }

  // Structures: a box at once, placed where the curves leave room; the
  // molecules are chosen in the form (no aiming at the plot needed).
  function addMolecules() {
    snapshotAnnotations();
    loadChem().catch(() => {});
    const a = newAnnotation('molecules', [0.56, 0.06], [0.96, 0.42], 'frame', { place: 'auto' });
    state.annotations.push(a);
    state.annotationEditing = true;
    state.annotationTool = null;
    activeTool = null;
    state.annotationSelected = a.id;
    openCatalog = true;
    update();
  }
  let openCatalog = false;
  // A structure drawn once the library is in: the marks of the SMILES too.
  window.addEventListener('vispectra:chem-ready', () => { if (box.isConnected && selected()?.type === 'molecules') render(); });

  /**
   * A picture as a note, at once: anchored to the frame, a third of the plot
   * wide (its own proportions), centred where it was dropped or in the plot.
   */
  function placePicture(href, aspect, at = null, shift = 0) {
    const view = state.annotationView;
    if (!view) return null;
    const { left, top, width, height } = view.plot;
    let w = width * 0.32, h = aspect > 0 ? w / aspect : w * 0.6;
    if (h > height * 0.6) { h = height * 0.6; if (aspect > 0) w = h * aspect; }
    let cx = left + width / 2, cy = top + height / 2;
    const svgEl = document.getElementById('spectrumSvg');
    if (at && svgEl) [cx, cy] = clientToSvg(svgEl, at.clientX, at.clientY, () => [cx, cy]);
    cx = Math.min(left + width - w / 2, Math.max(left + w / 2, cx + shift));
    cy = Math.min(top + height - h / 2, Math.max(top + h / 2, cy + shift));
    const a = newAnnotation('image', fromPx([cx - w / 2, cy - h / 2], 'frame', view), fromPx([cx + w / 2, cy + h / 2], 'frame', view), 'frame', { href, aspect: aspect > 0 ? aspect : 0 });
    state.annotations.push(a);
    return a;
  }

  /** Pictures already in the figure (to step a new pasted one aside). */
  const pastedCount = () => state.annotations.filter((x) => x.type === 'image').length % 6;

  /** SVG markup (pasted from a drawing program) as a picture note. */
  async function addSvgText(text, at = null, shift = 0) {
    const svg = svgInText(text);
    if (!svg) return null;
    if (svg.length > MAX_IMAGE) { alert(t('ann_image_too_big', { mb: 3 })); return null; }
    const href = svgToDataUrl(svg);
    if ((await naturalAspect(href)) < 0) { alert(t('ann_image_bad')); return null; }
    return placePicture(href, svgAspect(svg), at, shift);
  }

  /** Picture files (dropped, pasted) as notes; the last one chosen. */
  async function addPictures(files, at = null) {
    const list = [...files].filter(isPictureFile).slice(0, 8);
    if (!list.length || !state.annotationView) return 0;
    snapshotAnnotations();
    // Pasted one after another (no point given): each a step down and right.
    let last = null, k = at ? 0 : pastedCount();
    for (const file of list) {
      if (file.size > MAX_IMAGE) { alert(t('ann_image_too_big', { mb: 3 })); continue; }
      try {
        if (isSvgFile(file)) {
          last = (await addSvgText(await readAs(file, 'readAsText'), at, 16 * k)) || last;
        } else {
          const href = await readAs(file, 'readAsDataURL');
          const aspect = await naturalAspect(href);
          if (aspect < 0) { alert(t('ann_image_bad')); continue; }
          last = placePicture(href, aspect, at, 16 * k) || last;
        }
        k++;
      } catch { alert(t('ann_image_bad')); }
    }
    if (!last) { state.annotationUndo.pop(); return 0; }
    state.annotationEditing = true;
    state.annotationTool = null;
    activeTool = null;
    state.annotationSelected = last.id;
    update();
    return k;
  }

  // Ctrl+V in Figure mode (not while typing): a picture, or SVG markup.
  document.addEventListener('paste', async (e) => {
    if (currentMode() !== 'figure' || !hasFigure() || !state.annotationView) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const cd = e.clipboardData;
    if (!cd) return;
    const files = [...(cd.files || [])].filter(isPictureFile);
    const markup = files.length ? null : svgInText(cd.getData('image/svg+xml')) || svgInText(cd.getData('text/plain')) || svgInText(cd.getData('text/html'));
    if (!files.length && !markup) return;
    e.preventDefault();
    if (files.length) { await addPictures(files); return; }
    snapshotAnnotations();
    const a = await addSvgText(markup, null, 16 * pastedCount());
    if (!a) { state.annotationUndo.pop(); return; }
    state.annotationEditing = true;
    state.annotationSelected = a.id;
    update();
  });

  function remove(id) {
    if (isDesktop()) editStop(id);
    snapshotAnnotations();
    state.annotations = state.annotations.filter((a) => a.id !== id);
    if (state.annotationSelected === id) state.annotationSelected = null;
    update();
  }

  /**
   * Desktop app: "Edit in another program". The picture opens in the
   * program the system uses for it; each save there replaces it here
   * (one undo step each).
   */
  function editElsewhere(a) {
    const id = a.id;
    const note = h('p', { class: 'ann-form__note', role: 'status' });
    const button = h('button', { type: 'button', class: 'btn-secondary', title: t('ann_edit_elsewhere_help') }, t('ann_edit_elsewhere'));
    const saved = async (bytes, ext) => {
      const cur = state.annotations.find((x) => x.id === id);
      if (!cur) { editStop(id); return; }
      if (bytes.length > MAX_IMAGE) { note.textContent = t('ann_image_too_big', { mb: 3 }); return; }
      let href, aspect;
      if (ext === 'svg') {
        const svg = svgInText(new TextDecoder().decode(bytes));
        if (!svg) { note.textContent = t('ann_image_bad'); return; }
        href = svgToDataUrl(svg);
        aspect = svgAspect(svg);
      } else {
        href = bytesToDataUrl(bytes, PICTURE_TYPES[ext]);
        aspect = await naturalAspect(href);
        if (aspect < 0) { note.textContent = t('ann_image_bad'); return; }
      }
      if (href === cur.href) return;
      snapshotAnnotations();
      cur.href = href;
      if (aspect > 0) cur.aspect = aspect;
      update();
      const live = box.querySelector('.ann-form__note');
      if (live) live.textContent = t('ann_edit_elsewhere_updated', { time: new Date().toLocaleTimeString(getLanguage(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) });
    };
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await editExternal(id, a.href, saved);
        note.textContent = t('ann_edit_elsewhere_open');
      } catch (err) {
        note.textContent = t('ann_edit_elsewhere_failed', { error: String(err?.message || err) });
      } finally {
        button.disabled = false;
      }
    });
    return h('div', { class: 'ann-form__elsewhere' }, button, note);
  }

  // ── Properties of the selected annotation ──
  function form(a) {
    const wrap = h('div', { class: 'ann-form' });
    wrap.addEventListener('focusin', () => { pendingSnap = JSON.stringify(state.annotations); });
    const changed = () => {
      if (pendingSnap !== null) { state.annotationUndo.push(pendingSnap); pendingSnap = null; }
      redraw();
      // The list shows the text.
      const row = box.querySelector(`.ann-item[data-id="${a.id}"] .ann-item__name`);
      if (row) row.textContent = summary(a);
    };
    const field = (key, label, control) => {
      wrap.append(h('label', { class: 'samples-panel__row' }, h('span', {}, t(label)), control));
      return control;
    };
    const num = (key, label, { min, max, step }) => {
      const el = h('input', { type: 'number', value: String(a[key]), min, max, step });
      el.addEventListener('input', () => { const v = Number(el.value); if (Number.isFinite(v)) { a[key] = Math.min(max, Math.max(min, v)); changed(); } });
      return field(key, label, el);
    };
    const sel = (key, label, values, lab = (v) => t(`ann_${key}_${v}`)) => {
      const el = h('select', {}, ...values.map((v) => h('option', { value: v }, lab(v))));
      el.value = a[key];
      el.addEventListener('change', () => { a[key] = el.value; changed(); });
      return field(key, label, el);
    };
    const check = (key, label) => {
      const el = h('input', { type: 'checkbox' });
      el.checked = !!a[key];
      el.addEventListener('change', () => { a[key] = el.checked; changed(); });
      return field(key, label, el);
    };
    const color = (key, label) => {
      const el = h('input', { type: 'color', value: a[key] });
      el.addEventListener('input', () => { a[key] = el.value; changed(); });
      return field(key, label, el);
    };

    if ('text' in a) {
      const el = h('textarea', { 'data-tex': '', rows: a.type === 'text' ? 3 : 1, placeholder: t(a.type === 'vline' ? 'ann_text_vline' : a.type === 'hline' ? 'ann_text_hline' : 'ann_text_placeholder') });
      el.value = a.text;
      el.addEventListener('input', () => { a.text = el.value; changed(); });
      wrap.append(h('div', { class: 'ann-form__text' }, el, h('div', { class: 'sci-note' }, t('ann_text_help'))));
    }
    if ('size' in a) num('size', 'ann_size', { min: 5, max: 72, step: 1 });
    if (a.type === 'text') {
      sel('align', 'ann_align', ['start', 'middle', 'end']);
      check('bold', 'ann_bold');
      check('italic', 'ann_italic');
      num('rotate', 'ann_rotate', { min: -180, max: 180, step: 5 });
      check('halo', 'ann_halo');
      check('boxed', 'ann_boxed');
      color('background', 'ann_background');
      check('border', 'ann_border');
    }
    if (a.type === 'rect') num('radius', 'ann_radius', { min: 0, max: 200, step: 1 });
    if (a.type === 'molecules') wrap.append(moleculesEditor(a, changed));
    if (a.type !== 'image') color('color', a.type === 'molecules' ? 'mol_ink' : 'style_color');
    if (a.type === 'molecules') {
      num('width', 'mol_bond_width', { min: 0.3, max: 4, step: 0.1 });
    } else if (!['text', 'image'].includes(a.type)) {
      num('width', 'ann_width', { min: 0.3, max: 8, step: 0.1 });
      sel('dash', 'ann_dash', ['solid', 'dashed', 'dotted']);
    }
    if (a.type === 'arrow' || a.type === 'curve') { sel('head', 'ann_head', ['none', 'end', 'start', 'both']); num('headSize', 'ann_head_size', { min: 3, max: 30, step: 1 }); }
    if (a.type === 'curve') {
      sel('barb', 'ann_barb', ['full', 'half']);
      const bend = h('input', { type: 'range', min: '-1', max: '1', step: '0.01', value: String(a.bend) });
      bend.addEventListener('input', () => { a.bend = Number(bend.value); changed(); });
      field('bend', 'ann_bend', bend);
    }
    if (a.type === 'bracket') { sel('shape', 'ann_shape', ['brace', 'bracket']); num('depth', 'ann_depth', { min: 2, max: 60, step: 1 }); check('flip', 'ann_flip'); }
    if (a.type === 'rect' || a.type === 'ellipse') { color('fill', 'ann_fill'); num('fillOpacity', 'ann_fill_opacity', { min: 0, max: 1, step: 0.05 }); }
    if (a.type === 'image') num('opacity', 'ann_opacity', { min: 0.05, max: 1, step: 0.05 });
    if (a.type === 'image' && isDesktop() && pictureExt(a.href)) wrap.append(editElsewhere(a));
    if (a.type === 'vline' || a.type === 'hline') {
      // The label: along the line, side, distance, turned.
      const v = a.type === 'vline';
      const along = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(a.labelAt ?? (v ? 0 : 1)) });
      along.addEventListener('input', () => { a.labelAt = Number(along.value); changed(); });
      field('labelAt', v ? 'ann_label_at_v' : 'ann_label_at_h', along);
      const side = h('select', {}, h('option', { value: 'after' }, t(v ? 'ann_side_right' : 'ann_side_above')), h('option', { value: 'before' }, t(v ? 'ann_side_left' : 'ann_side_below')));
      side.value = a.labelSide || 'after';
      side.addEventListener('change', () => { a.labelSide = side.value; changed(); });
      field('labelSide', 'ann_label_side', side);
      num('labelOffset', 'ann_label_offset', { min: 0, max: 60, step: 1 });
      const rot = h('select', {}, ...[[0, 'ann_rotate_0'], [-90, 'ann_rotate_up'], [90, 'ann_rotate_down']].map(([val, key]) => h('option', { value: String(val) }, t(key))));
      rot.value = String(a.labelRotate || 0);
      rot.addEventListener('change', () => { a.labelRotate = Number(rot.value); changed(); });
      field('labelRotate', 'ann_label_rotate', rot);
    }
    if ('behind' in a) check('behind', 'ann_behind');

    // Anchoring: the same place, in the other space.
    const space = h('select', {}, h('option', { value: 'data' }, t('ann_space_data')), h('option', { value: 'frame' }, t('ann_space_frame')));
    space.value = a.space;
    space.addEventListener('change', () => {
      if (!state.annotationView) return;
      const moved = reanchor(a, space.value, state.annotationView);
      Object.assign(a, moved);
      changed();
      render();
    });
    field('space', 'ann_space', space);

    // A stacked figure: the segment it is drawn in (none: the top one).
    const stack = resolveStack(state.graphConfig.stack);
    const segs = stack.enabled ? segmentsFor(stack, state.lastYIndices || []) : [];
    if (segs.length > 1) {
      const seg = h('select', {}, ...segs.map((g) => h('option', { value: String(g.number) }, g.label || String(g.number))));
      seg.value = String(a.segment || segs[0].number);
      seg.addEventListener('change', () => { a.segment = Number(seg.value); changed(); });
      field('segment', 'ann_segment', seg);
    }

    // Exact coordinates (data units, or fractions of the frame).
    const coords = h('div', { class: 'ann-coords' });
    const pts = a.type === 'vline' ? [['p1', 0]] : a.type === 'hline' ? [['p1', 1]] : [['p1', 0], ['p1', 1], ...(a.p2 ? [['p2', 0], ['p2', 1]] : [])];
    for (const [p, i] of pts) {
      const el = h('input', { type: 'number', step: 'any', value: formatValue(a[p][i]) });
      el.addEventListener('change', () => { const v = Number(el.value); if (Number.isFinite(v)) { a[p] = [...a[p]]; a[p][i] = v; changed(); } });
      coords.append(h('label', {}, h('span', {}, `${i ? 'y' : 'x'}${a.p2 ? (p === 'p1' ? '₁' : '₂') : ''}`), el));
    }
    wrap.append(h('div', { class: 'ann-form__coords-title' }, t(a.space === 'data' ? 'ann_coords_data' : 'ann_coords_frame')), coords);

    wrap.append(h('div', { class: 'samples-panel__actions' },
      h('button', { type: 'button', class: 'btn-secondary', onclick: () => {
        snapshotAnnotations();
        const copy = { ...JSON.parse(JSON.stringify(a)), id: newAnnotation(a.type, a.p1).id };
        // A little down and to the right.
        if (state.annotationView) {
          const shift = (p) => fromPx(toPx(p, a.space, state.annotationView).map((v) => v + 12), a.space, state.annotationView);
          copy.p1 = shift(a.p1);
          if (a.p2) copy.p2 = shift(a.p2);
        }
        state.annotations.push(copy);
        state.annotationSelected = copy.id;
        update();
      } }, t('ann_duplicate')),
      h('button', { type: 'button', class: 'btn-secondary', onclick: () => {
        snapshotAnnotations();
        const k = state.annotations.indexOf(a);
        state.annotations.splice(k, 1);
        state.annotations.push(a);
        update();
      } }, t('ann_to_front')),
      h('button', { type: 'button', class: 'btn-secondary', onclick: () => remove(a.id) }, t('ann_delete'))));
    return wrap;
  }

  // ── Structures: the molecules, where the box goes, how they look ──
  function moleculesEditor(a, changed) {
    const lang = getLanguage();
    const sec = h('div', { class: 'mol-editor' });

    // The molecules, in order.
    const list = h('ol', { class: 'mol-list', 'aria-label': t('mol_list') });
    const rows = () => {
      list.innerHTML = '';
      a.items.forEach((it, k) => {
        const name = h('input', { type: 'text', value: it.name || '', placeholder: t('mol_name'), 'aria-label': t('mol_name') });
        name.addEventListener('input', () => { it.name = name.value; changed(); });
        const smiles = h('input', { type: 'text', class: 'mol-smiles', value: it.smiles, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', placeholder: t('mol_smiles_placeholder'), 'aria-label': `${t('mol_smiles_placeholder')} ${k + 1}` });
        const status = h('div', { class: 'mol-status', 'aria-live': 'polite' });
        const mark = () => {
          const st = cleanSmiles(smiles.value) ? checkSmiles(smiles.value) : 'empty';
          smiles.setAttribute('aria-invalid', String(st !== 'ok' && st !== 'loading' && st !== 'empty'));
          status.textContent = st === 'ok' || st === 'empty' ? '' : st === 'loading' ? t('mol_loading') : st === 'library' ? t('mol_no_library') : st === 'inchi' ? t('mol_bad_inchi') : t('mol_bad_smiles');
        };
        smiles.addEventListener('input', () => { it.smiles = cleanSmiles(smiles.value); mark(); changed(); });
        mark();
        const move = (d) => () => {
          const j = k + d;
          if (j < 0 || j >= a.items.length) return;
          snapshotAnnotations();
          [a.items[k], a.items[j]] = [a.items[j], a.items[k]];
          rows(); changed();
        };
        list.append(h('li', { class: 'mol-row' },
          h('span', { class: 'mol-row__n', 'aria-hidden': 'true' }, String(k + 1)),
          h('div', { class: 'mol-row__fields' }, name, smiles, status),
          h('div', { class: 'mol-row__actions' },
            h('button', { type: 'button', class: 'sci-btn-icon', title: t('mol_up'), 'aria-label': t('mol_up'), disabled: k === 0, onclick: move(-1) }, icon('up')),
            h('button', { type: 'button', class: 'sci-btn-icon', title: t('mol_down'), 'aria-label': t('mol_down'), disabled: k === a.items.length - 1, onclick: move(1) }, icon('down')),
            h('button', { type: 'button', class: 'sci-btn-icon', title: t('mol_remove'), 'aria-label': t('mol_remove'), onclick: () => { snapshotAnnotations(); a.items.splice(k, 1); rows(); changed(); } }, icon('close')))));
      });
      if (!a.items.length) list.append(h('li', { class: 'mol-empty' }, t('mol_empty')));
    };
    rows();
    sec.append(h('div', { class: 'ann-form__coords-title' }, t('mol_list')), list);

    // Adding: from the catalogue (search by name), or a SMILES of one's own.
    const add = (smiles, name) => {
      if (a.items.length >= 24) return;
      snapshotAnnotations();
      a.items.push({ smiles, name });
      rows(); changed();
      return list.querySelectorAll('.mol-smiles')[a.items.length - 1];
    };
    const search = h('input', { type: 'search', placeholder: t('mol_search'), 'aria-label': t('mol_search'), autocomplete: 'off' });
    const results = h('div', { class: 'mol-catalog' });
    const show = () => {
      results.innerHTML = '';
      const found = searchCatalog(search.value);
      const groups = search.value.trim() ? [[null, found]] : CATALOG_GROUPS.map((g) => [g, found.filter((m) => m.group === g)]);
      for (const [g, items] of groups) {
        if (!items.length) continue;
        if (g) results.append(h('div', { class: 'mol-catalog__group' }, t(`mol_group_${g}`)));
        const grid = h('div', { class: 'mol-catalog__grid' });
        for (const m of items) {
          grid.append(h('button', { type: 'button', class: 'mol-catalog__item', title: m.smiles, onclick: () => add(m.smiles, catalogName(m, lang)) }, catalogName(m, lang)));
        }
        results.append(grid);
      }
      if (!found.length) results.append(h('div', { class: 'sci-note' }, t('mol_none_found')));
    };
    search.addEventListener('input', show);
    show();
    const own = h('button', { type: 'button', class: 'btn-secondary', onclick: () => add('', '')?.focus() }, t('mol_add_own'));
    const catalog = h('details', { class: 'mol-add', ...(openCatalog || !a.items.length ? { open: '' } : {}) },
      h('summary', {}, t('mol_add')), search, results, h('div', { class: 'mol-add__own' }, own, h('span', { class: 'sci-note' }, t('mol_smiles_help'))));
    openCatalog = false;
    sec.append(catalog);

    // Where: a spot of the plot (3 × 3), automatic, or free (dragged).
    const placeField = h('fieldset', { class: 'mol-place' }, h('legend', {}, t('mol_place')));
    const map = h('div', { class: 'mol-place__map', role: 'radiogroup', 'aria-label': t('mol_place') });
    const choose = (v) => { snapshotAnnotations(); a.place = v; changed(); syncPlace(); };
    const spots = PLACES.map((p) => {
      const b = h('button', { type: 'button', role: 'radio', class: `mol-place__spot mol-place__spot--${p}`, title: t(`mol_place_${p.replace('-', '_')}`), 'aria-label': t(`mol_place_${p.replace('-', '_')}`), onclick: () => choose(p) });
      map.append(b);
      return [p, b];
    });
    const auto = h('button', { type: 'button', role: 'radio', class: 'mol-place__opt', onclick: () => choose('auto') }, t('mol_place_auto'));
    const free = h('button', { type: 'button', role: 'radio', class: 'mol-place__opt', onclick: () => choose('free') }, t('mol_place_free'));
    const syncPlace = () => {
      for (const [p, b] of spots) b.setAttribute('aria-checked', String(a.place === p));
      auto.setAttribute('aria-checked', String(a.place === 'auto'));
      free.setAttribute('aria-checked', String(a.place === 'free'));
    };
    syncPlace();
    placeField.append(h('div', { class: 'mol-place__row' }, map, h('div', { class: 'mol-place__opts' }, auto, free, h('span', { class: 'sci-note' }, t('mol_place_help')))));
    sec.append(placeField);

    // How: columns, names, colours, space between.
    const opt = (label, control) => sec.append(h('label', { class: 'samples-panel__row' }, h('span', {}, t(label)), control));
    const cols = h('select', {}, h('option', { value: '0' }, t('mol_columns_auto')), ...[1, 2, 3, 4, 5, 6].map((n) => h('option', { value: String(n) }, String(n))));
    cols.value = String(a.columns || 0);
    cols.addEventListener('change', () => { a.columns = Number(cols.value); changed(); });
    opt('mol_columns', cols);
    const names = h('input', { type: 'checkbox' });
    names.checked = !!a.names;
    names.addEventListener('change', () => { a.names = names.checked; changed(); });
    opt('mol_names', names);
    const nameSize = h('input', { type: 'number', min: '5', max: '48', step: '1', value: String(a.nameSize) });
    nameSize.addEventListener('input', () => { const v = Number(nameSize.value); if (Number.isFinite(v)) { a.nameSize = Math.min(48, Math.max(5, v)); changed(); } });
    opt('mol_name_size', nameSize);
    const colors = h('select', {}, h('option', { value: 'mono' }, t('mol_colors_mono')), h('option', { value: 'element' }, t('mol_colors_element')));
    colors.value = a.colors;
    colors.addEventListener('change', () => { a.colors = colors.value; changed(); });
    opt('mol_colors', colors);
    const gap = h('input', { type: 'number', min: '0', max: '200', step: '1', value: String(a.gap) });
    gap.addEventListener('input', () => { const v = Number(gap.value); if (Number.isFinite(v)) { a.gap = Math.min(200, Math.max(0, v)); changed(); } });
    opt('mol_gap', gap);
    return sec;
  }

  function render() {
    box.innerHTML = '';
    box.className = 'panel-body samples-panel ann-panel';
    const editing = state.annotationEditing;
    box.append(h('button', {
      type: 'button', class: editing ? 'btn-primary ann-edit is-on' : 'btn-secondary ann-edit', 'aria-pressed': String(editing),
      disabled: !hasFigure(), onclick: () => setEditing(!editing),
    }, editing ? t('ann_edit_done') : t('ann_edit')));

    const tools = h('div', { class: 'ann-tools', role: 'toolbar', 'aria-label': t('panel_annotations') });
    for (const tool of TOOLS) {
      const on = activeTool === tool && !!state.annotationTool;
      tools.append(h('button', {
        type: 'button', class: `sci-btn-icon ann-tool${on ? ' is-on' : ''}`, title: t(`ann_tool_${tool}`), 'aria-label': t(`ann_tool_${tool}`),
        'aria-pressed': String(on), disabled: !hasFigure(), onclick: () => chooseTool(tool),
      }, icon(`ann-${tool}`)));
    }
    box.append(tools);

    const space = h('select', {}, h('option', { value: 'data' }, t('ann_space_data')), h('option', { value: 'frame' }, t('ann_space_frame')));
    space.value = state.annotationSpace;
    space.addEventListener('change', () => { state.annotationSpace = space.value; });
    box.append(h('label', { class: 'samples-panel__row' }, h('span', {}, t('ann_space_new')), space));
    box.append(h('div', { class: 'sci-note' }, t('ann_paste_hint')));
    box.append(h('div', { class: 'sci-note' }, t(state.annotationTool ? (['text', 'vline', 'hline'].includes(state.annotationTool) ? 'ann_hint_click' : 'ann_hint_drag') : editing ? 'ann_hint_select' : 'ann_hint_off')));

    if (state.annotations.length) {
      const list = h('ol', { class: 'ann-list' });
      for (const a of state.annotations) {
        list.append(h('li', {
          class: `ann-item${a.id === state.annotationSelected ? ' is-selected' : ''}`, 'data-id': a.id,
          onclick: (e) => {
            if (e.target.closest('button')) return;
            state.annotationEditing = true;
            state.annotationSelected = a.id;
            update();
          },
        },
        h('span', { class: 'ann-item__icon', style: `color:${a.color}` }, icon(a.type === 'arrow' && a.head === 'none' ? 'ann-line' : ICON[a.type] || 'ann-rect')),
        h('span', { class: 'ann-item__name' }, summary(a)),
        h('button', { type: 'button', class: 'sci-btn-icon', title: t('ann_delete'), 'aria-label': t('ann_delete'), onclick: () => remove(a.id) }, icon('close'))));
      }
      box.append(list);
    } else {
      box.append(h('div', { class: 'sci-empty' }, t('ann_empty')));
    }
    const a = selected();
    if (a) box.append(form(a));
  }

  // The editor changed something (placed, moved, selected).
  window.addEventListener('vispectra:annotations', () => {
    if (!state.annotationTool) activeTool = null;
    // Not while a field of the form is being typed in.
    if (box.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
    render();
  });

  document.addEventListener('keydown', (e) => {
    if (!state.annotationEditing) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const a = selected();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (undoAnnotations()) { e.preventDefault(); update(); }
      return;
    }
    if (e.key === 'Escape') {
      if (state.annotationTool) { state.annotationTool = null; activeTool = null; state.annotationPending = null; }
      else if (a) state.annotationSelected = null;
      else { setEditing(false); return; }
      update();
      return;
    }
    if (!a) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(a.id); return; }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step && state.annotationView) {
      e.preventDefault();
      const k = e.shiftKey ? 10 : 1;
      if (!e.repeat) snapshotAnnotations();
      const nudge = (p) => fromPx(toPx(p, a.space, state.annotationView).map((v, i) => v + step[i] * k), a.space, state.annotationView);
      a.p1 = nudge(a.p1);
      if (a.p2) a.p2 = nudge(a.p2);
      update();
    }
  });

  render();
  return {
    render,
    addPictures,
    /** Out of Figure mode, or a new file: the pointer zooms again. */
    stopEditing() { if (state.annotationEditing || state.annotationTool) { state.annotationEditing = false; state.annotationTool = null; activeTool = null; } render(); },
  };
}
