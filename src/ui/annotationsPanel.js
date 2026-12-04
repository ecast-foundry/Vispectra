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
import { t } from '../i18n.js';
import { newAnnotation, reanchor, toPx, fromPx, formatValue } from '../plot/annotations.js';
import { snapshotAnnotations, undoAnnotations } from '../plot/annotationEditor.js';

const TOOLS = [
  ['text', 'T'], ['arrow', '↗'], ['line', '╱'], ['brace', '⏞'], ['bracket', '⎴'],
  ['rect', '▭'], ['ellipse', '◯'], ['vline', 'x='], ['hline', 'y='], ['image', '🖼'],
];
const ICON = { text: 'T', arrow: '↗', bracket: '⏞', rect: '▭', ellipse: '◯', vline: 'x=', hline: 'y=', image: '🖼' };
const MAX_IMAGE = 3 * 1024 * 1024;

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

/** A short name for an annotation in the list. */
function summary(a) {
  const text = String(a.text || '').split('\n')[0].trim();
  if (a.type === 'text' || (text && !/^\{[xy]\}$/.test(text))) return text.slice(0, 28) || t('ann_type_text');
  if (a.type === 'vline') return `x = ${formatValue(a.space === 'data' ? a.p1[0] : NaN) || '…'}`;
  if (a.type === 'hline') return `y = ${formatValue(a.space === 'data' ? a.p1[1] : NaN) || '…'}`;
  if (a.type === 'arrow' && a.head === 'none') return t('ann_type_line');
  if (a.type === 'bracket') return t(a.shape === 'bracket' ? 'ann_type_bracket' : 'ann_type_brace');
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

  function remove(id) {
    snapshotAnnotations();
    state.annotations = state.annotations.filter((a) => a.id !== id);
    if (state.annotationSelected === id) state.annotationSelected = null;
    update();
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
      const el = h('textarea', { rows: a.type === 'text' ? 3 : 1, placeholder: t(a.type === 'vline' ? 'ann_text_vline' : a.type === 'hline' ? 'ann_text_hline' : 'ann_text_placeholder') });
      el.value = a.text;
      el.addEventListener('input', () => { a.text = el.value; changed(); });
      wrap.append(h('div', { class: 'ann-form__text' }, el, h('div', { class: 'sci-note' }, t('ann_text_help'))));
    }
    if ('size' in a) num('size', 'ann_size', { min: 5, max: 72, step: 1 });
    if (a.type === 'text') {
      sel('align', 'ann_align', ['start', 'middle', 'end']);
      check('bold', 'ann_bold');
      check('italic', 'ann_italic');
    }
    if (a.type !== 'image') color('color', 'style_color');
    if (!['text', 'image'].includes(a.type)) {
      num('width', 'ann_width', { min: 0.3, max: 8, step: 0.1 });
      sel('dash', 'ann_dash', ['solid', 'dashed', 'dotted']);
    }
    if (a.type === 'arrow') { sel('head', 'ann_head', ['none', 'end', 'start', 'both']); num('headSize', 'ann_head_size', { min: 3, max: 30, step: 1 }); }
    if (a.type === 'bracket') { sel('shape', 'ann_shape', ['brace', 'bracket']); num('depth', 'ann_depth', { min: 2, max: 60, step: 1 }); check('flip', 'ann_flip'); }
    if (a.type === 'rect' || a.type === 'ellipse') { color('fill', 'ann_fill'); num('fillOpacity', 'ann_fill_opacity', { min: 0, max: 1, step: 0.05 }); }
    if (a.type === 'image') num('opacity', 'ann_opacity', { min: 0.05, max: 1, step: 0.05 });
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

  function render() {
    box.innerHTML = '';
    box.className = 'panel-body samples-panel ann-panel';
    const editing = state.annotationEditing;
    box.append(h('button', {
      type: 'button', class: editing ? 'btn-primary ann-edit is-on' : 'btn-secondary ann-edit', 'aria-pressed': String(editing),
      disabled: !hasFigure(), onclick: () => setEditing(!editing),
    }, editing ? t('ann_edit_done') : t('ann_edit')));

    const tools = h('div', { class: 'ann-tools', role: 'toolbar', 'aria-label': t('panel_annotations') });
    for (const [tool, icon] of TOOLS) {
      const on = activeTool === tool && !!state.annotationTool;
      tools.append(h('button', {
        type: 'button', class: `sci-btn-icon ann-tool${on ? ' is-on' : ''}`, title: t(`ann_tool_${tool}`), 'aria-label': t(`ann_tool_${tool}`),
        'aria-pressed': String(on), disabled: !hasFigure(), onclick: () => chooseTool(tool),
      }, icon));
    }
    box.append(tools);

    const space = h('select', {}, h('option', { value: 'data' }, t('ann_space_data')), h('option', { value: 'frame' }, t('ann_space_frame')));
    space.value = state.annotationSpace;
    space.addEventListener('change', () => { state.annotationSpace = space.value; });
    box.append(h('label', { class: 'samples-panel__row' }, h('span', {}, t('ann_space_new')), space));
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
        h('span', { class: 'ann-item__icon', style: `color:${a.color}` }, ICON[a.type] || '•'),
        h('span', { class: 'ann-item__name' }, summary(a)),
        h('button', { type: 'button', class: 'sci-btn-icon', title: t('ann_delete'), 'aria-label': t('ann_delete'), onclick: () => remove(a.id) }, '✕')));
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
    /** Out of Figure mode, or a new file: the pointer zooms again. */
    stopEditing() { if (state.annotationEditing || state.annotationTool) { state.annotationEditing = false; state.annotationTool = null; activeTool = null; } render(); },
  };
}
