// ============================================================
// PLOT — DIRECT EDIT: change the figure where it is (Figure mode)
// ============================================================
// The renderer tags what can be edited (data-edit, data-series):
//   axis titles, title  click → type over it (Enter keeps, Esc leaves)
//   legend              drag → it snaps to the nearest place; click →
//                       the Legend tab
//   a curve             click → its colour, line and width, there
// The panels stay the full (and keyboard) path; this is the short one.
// Changes go to the state, then hooks.onChange() refreshes the page.
// ============================================================
import { state } from './state.js';
import { t } from '../i18n.js';

let hooks = { onChange: () => {}, openTab: () => {} };
/** ui.js says how to refresh the page and open a Figure tab. */
export function setDirectEditHooks(h) { hooks = { ...hooks, ...h }; }

const isFigure = () => document.body.classList.contains('mode-figure');
const LEGEND_PLACES = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'right', 'bottom'];

/** Where a legend dropped at (fx, fy) goes; fractions of the plotting area. */
export function legendPlaceAt(fx, fy) {
  if (fx > 1.02) return 'right';
  if (fy > 1.02) return 'bottom';
  return `${fy < 0.5 ? 'top' : 'bottom'}-${fx < 0.5 ? 'left' : 'right'}`;
}

let openEditor = null;
function closeEditor() { if (openEditor) { openEditor.remove(); openEditor = null; } }

/** After each drawing: wire the tagged elements of `svg`. */
export function attachDirectEdit({ svg, margin, plotWidth, plotHeight }) {
  // A curve's editor stays open while its changes redraw the plot.
  if (openEditor && !openEditor.classList.contains('direct-pop')) closeEditor();
  if (!isFigure() && openEditor) closeEditor();
  if (!svg || !isFigure() || state.annotationEditing || state.exportMode) return;
  const wrapper = svg.parentElement;
  const toScreen = (r) => {
    const w = wrapper.getBoundingClientRect();
    return { left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height };
  };
  const svgScale = () => svg.getBoundingClientRect().width / (svg.viewBox.baseVal?.width || svg.getBoundingClientRect().width);

  // ── Titles: type over them ──
  for (const el of svg.querySelectorAll('[data-edit="x-label"], [data-edit="y-label"], [data-edit="title"]')) {
    el.classList.add('is-editable');
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const kind = el.dataset.edit;
      const current = kind === 'title' ? state.graphConfig.title || ''
        : state.axisConfig[kind[0]].label || el.textContent;
      const box = toScreen(el.getBoundingClientRect());
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'direct-input';
      input.value = current;
      input.placeholder = t(kind === 'title' ? 'appearance_title_placeholder' : `axis_label_ph_${kind[0]}`);
      input.setAttribute('aria-label', t(kind === 'title' ? 'appearance_title' : 'axis_label'));
      const w = Math.max(220, kind === 'y-label' ? box.height : box.width) + 40;
      const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
      Object.assign(input.style, { left: `${Math.max(4, cx - w / 2)}px`, top: `${cy - 18}px`, width: `${w}px` });
      closeEditor();
      wrapper.append(input);
      openEditor = input;
      input.focus();
      input.select();
      let done = false;
      const commit = (keep) => {
        if (done) return;
        done = true;
        const v = input.value.trim();
        closeEditor();
        if (!keep || v === current.trim()) return;
        if (kind === 'title') state.graphConfig.title = v;
        else state.axisConfig[kind[0]].label = v;
        hooks.onChange();
      };
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); commit(true); }
        if (ev.key === 'Escape') { ev.preventDefault(); commit(false); }
      });
      input.addEventListener('blur', () => commit(true));
    });
  }

  // ── Legend: above the zoom layer, dragged to a place ──
  const legend = svg.querySelector('[data-edit="legend"]');
  if (legend) {
    svg.append(legend);
    legend.classList.add('is-draggable');
    legend.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const k = svgScale();
      const start = { x: e.clientX, y: e.clientY };
      const r0 = legend.getBBox();
      let moved = false;
      try { legend.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      const move = (ev) => {
        const dx = (ev.clientX - start.x) / k, dy = (ev.clientY - start.y) / k;
        if (Math.hypot(dx, dy) > 3) moved = true;
        legend.setAttribute('transform', `translate(${dx} ${dy})`);
      };
      const up = (ev) => {
        legend.removeEventListener('pointermove', move);
        legend.removeEventListener('pointerup', up);
        if (!moved) { legend.removeAttribute('transform'); hooks.openTab('legend'); return; }
        const dx = (ev.clientX - start.x) / k, dy = (ev.clientY - start.y) / k;
        const cx = r0.x + r0.width / 2 + dx, cy = r0.y + r0.height / 2 + dy;
        const place = legendPlaceAt((cx - margin.left) / plotWidth, (cy - margin.top) / plotHeight);
        state.graphConfig.legend.position = LEGEND_PLACES.includes(place) ? place : 'auto';
        state.graphConfig.legend.show = true;
        hooks.onChange();
      };
      legend.addEventListener('pointermove', move);
      legend.addEventListener('pointerup', up);
    });
  }

  // ── Curves: a wide invisible line over each, above the zoom layer ──
  const hits = document.createElementNS(svg.namespaceURI, 'g');
  hits.setAttribute('class', 'direct-hits');
  for (const path of svg.querySelectorAll('path[data-series]')) {
    const hit = path.cloneNode(false);
    hit.removeAttribute('stroke-dasharray');
    hit.setAttribute('stroke', 'transparent');
    hit.setAttribute('stroke-width', '10');
    hit.setAttribute('class', 'direct-hit');
    const clip = path.closest('[clip-path]')?.getAttribute('clip-path');
    if (clip) hit.setAttribute('clip-path', clip);
    hit.addEventListener('mouseenter', () => path.classList.add('is-hovered'));
    hit.addEventListener('mouseleave', () => path.classList.remove('is-hovered'));
    hit.addEventListener('click', (e) => {
      e.stopPropagation();
      openSeriesEditor(Number(path.dataset.series), e);
    });
    hits.append(hit);
  }
  svg.append(hits);
}

// A click elsewhere closes the curve's editor.
if (typeof document !== 'undefined') {
  // Fixed to the window: when the page scrolls it would float away from its curve.
  window.addEventListener('scroll', () => { if (openEditor?.classList.contains('direct-pop')) closeEditor(); }, { passive: true, capture: true });
  document.addEventListener('pointerdown', (e) => {
    if (openEditor?.classList.contains('direct-pop') && !openEditor.contains(e.target) && !e.target.closest?.('.direct-hit')) closeEditor();
  });
}

/**
 * Where a box of size (w, h) goes beside a point (x, y) in a window of
 * (W, H): right and below, else flipped left / above, always inside.
 */
export function placeNear(x, y, w, h, W, H, gap = 12, margin = 8) {
  let left = x + gap;
  if (left + w > W - margin) left = x - gap - w;
  let top = y + gap;
  if (top + h > H - margin) top = y - gap - h;
  return {
    left: Math.max(margin, Math.min(left, W - w - margin)),
    top: Math.max(margin, Math.min(top, H - h - margin)),
  };
}

function placeBeside(box, x, y) {
  const r = box.getBoundingClientRect();
  const { left, top } = placeNear(x, y, r.width, r.height, window.innerWidth, window.innerHeight);
  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
}

// ── The little editor of one curve ──
function openSeriesEditor(idx, e) {
  closeEditor();
  const conf = (state.seriesConfig[idx] ||= {});
  const locked = state.seriesWidthLocked === true;
  const pop = document.createElement('div');
  pop.className = 'direct-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', t('direct_series_title', { name: conf.label || '' }));
  const width = locked ? state.masterWidth : (conf.width ?? state.masterWidth);
  pop.innerHTML = `
    <div class="direct-pop__head"><strong></strong><button type="button" class="direct-pop__close" aria-label="${t('close')}"><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></button></div>
    <label class="direct-pop__row"><span>${t('style_color')}</span><input type="color" data-k="color"></label>
    <label class="direct-pop__row"><span>${t('direct_line')}</span><select data-k="style">
      <option value="solid">${t('direct_line_solid')}</option><option value="dashed">${t('direct_line_dashed')}</option>
      <option value="dotted">${t('direct_line_dotted')}</option><option value="dashdot">${t('direct_line_dashdot')}</option>
    </select></label>
    <label class="direct-pop__row"><span>${t(locked ? 'direct_width_all' : 'direct_width')}</span><input type="number" data-k="width" min="0.1" max="10" step="0.25"></label>
    <button type="button" class="direct-pop__more">${t('direct_more')}</button>`;
  pop.querySelector('strong').textContent = conf.label || `#${idx}`;
  const color = pop.querySelector('[data-k="color"]');
  const style = pop.querySelector('[data-k="style"]');
  const widthIn = pop.querySelector('[data-k="width"]');
  color.value = /^#[0-9a-f]{6}$/i.test(conf.color || '') ? conf.color : '#000000';
  style.value = ['solid', 'dashed', 'dotted', 'dashdot'].includes(conf.style) ? conf.style : 'solid';
  widthIn.value = String(Number(width || 1).toFixed(2));

  // In the page, not in the plot (which clips): fixed to the window,
  // beside the click, flipped and clamped so it is never cut.
  document.body.append(pop);
  openEditor = pop;
  placeBeside(pop, e.clientX, e.clientY);

  const apply = () => { hooks.onChange(); };
  color.addEventListener('input', () => { conf.color = color.value; apply(); });
  style.addEventListener('change', () => { conf.style = style.value; apply(); });
  widthIn.addEventListener('change', () => {
    const v = Math.max(0.1, Math.min(10, Number(widthIn.value) || 1));
    if (locked) {
      state.masterWidth = v;
      for (const c of Object.values(state.seriesConfig)) if (c) c.width = v;
    } else conf.width = v;
    apply();
  });
  pop.querySelector('.direct-pop__close').addEventListener('click', closeEditor);
  pop.querySelector('.direct-pop__more').addEventListener('click', () => { closeEditor(); hooks.openTab('series'); });
  pop.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeEditor(); });
  color.focus();
}
