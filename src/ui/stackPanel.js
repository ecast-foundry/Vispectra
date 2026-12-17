// ============================================================
// UI — STACKED SEGMENTS (Figure → Axes): several Y over one X
// ============================================================
// On/off, the space between segments, which segment each curve goes in,
// and each segment's Y title and height (plot/stack.js). The list of
// curves is the one on screen (state.lastYIndices, written at each
// draw); it is rebuilt when that list changes.
// ============================================================
import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../util/text.js';
import { switchRow, field, group } from './controls.js';
import { resolveStack, segmentsFor, stackHeight, suggestStack, MAX_SEGMENTS } from '../plot/stack.js';
import { marginsFor, pxToUnit } from '../plot/sizes.js';
import { suggestLog } from '../plot/ticks.js';
import { resizeFrame } from './framePanel.js';

let onDrawn = null;

export function initStackPanel(onUpdate) {
  const section = document.querySelector('.sidebar [data-fig-tab="axes"]');
  if (!section) return;
  let box = document.getElementById('figStack');
  if (!box) {
    box = document.createElement('div');
    box.id = 'figStack';
    section.appendChild(box);
  }
  const stack = () => {
    state.graphConfig.stack = resolveStack(state.graphConfig.stack);
    return state.graphConfig.stack;
  };
  const curves = () => (state.lastYIndices || []).slice();
  const nameOf = (i) => state.seriesConfig?.[i]?.label || `${t('stack_curve')} ${i}`;
  let shown = '';

  const build = () => {
    const st = resolveStack(state.graphConfig.stack);
    const idx = curves();
    shown = `${st.enabled}|${idx.join(',')}`;
    const segs = segmentsFor(st, idx);
    const n = Math.min(MAX_SEGMENTS, Math.max(idx.length, 1));
    const options = (sel) => Array.from({ length: n }, (_, k) => `<option value="${k + 1}"${k + 1 === sel ? ' selected' : ''}>${k + 1}</option>`).join('');
    // Stacked figures are drawn tall: when the figure is not, a button
    // keeps its width (a journal column) and sets the height the segments ask.
    const shownW = state.frame.fit ? state.frame.exportWidth || 800 : state.frame.width;
    const shownH = state.frame.fit ? state.frame.exportHeight || 500 : state.frame.height;
    const wantH = st.enabled && segs.length > 1
      ? stackHeight(segs, { width: shownW, margin: marginsFor(state.graphConfig.sizes, { hasTitle: !!state.graphConfig.title }), gap: st.gap })
      : 0;
    const tall = wantH && shownH < wantH * 0.9 ? { w: shownW, h: wantH } : null;
    const where = new Map(segs.flatMap((s) => s.series.map((i) => [i, s.number])));
    box.innerHTML = group(t('stack_title'), `
      ${switchRow({ id: 'stk-on', label: t('stack_on'), hint: t('stack_hint') })}
      <div class="fig-sub" id="stk-body"${st.enabled ? '' : ' hidden'}>
        ${idx.length < 2 ? `<p class="field__hint">${t('stack_need_two')}</p>` : ''}
        ${tall ? `<div class="stk-tall"><p class="field__hint">${t('stack_tall_note')}</p>
          <button type="button" class="btn-secondary" id="stk-tall">${t('stack_tall_btn', { w: pxToUnit(tall.w, 'cm'), h: pxToUnit(tall.h, 'cm') })}</button></div>` : ''}
        ${field({ label: t('stack_gap'), forId: 'stk-gap', control: '<div class="num-unit"><input type="number" id="stk-gap" min="0" max="200" step="1"><span>px</span></div>' })}
        ${field({ label: t('stack_titles'), forId: 'stk-titles', control: `<select id="stk-titles">${['auto', 'side', 'inside'].map((v) => `<option value="${v}">${t(`stack_titles_${v}`)}</option>`).join('')}</select>` })}
        ${switchRow({ id: 'stk-alt', label: t('stack_alternate'), hint: t('stack_alternate_hint') })}
        ${field({ label: t('stack_legends'), forId: 'stk-legends', control: `<select id="stk-legends">${['auto', 'all', 'one'].map((v) => `<option value="${v}">${t(`stack_legends_${v}`)}</option>`).join('')}</select>` })}
        <p class="field__hint">${t('stack_legends_hint')}</p>
        <div class="stk-table" role="group" aria-label="${t('stack_which')}">
          <div class="stk-head"><span>${t('stack_which')}</span><span>${t('stack_segment')}</span></div>
          ${idx.map((i) => `<label class="stk-row"><span class="stk-name">${escapeHtml(nameOf(i))}</span>
            <select data-curve="${i}" aria-label="${t('stack_segment')}: ${escapeHtml(nameOf(i))}">${options(where.get(i) || 1)}</select></label>`).join('')}
        </div>
        ${segs.map((s) => `<div class="stk-seg"><span class="stk-seg__n">${s.number}</span>
          <input type="text" data-seg-label="${s.number}" value="${escapeHtml(st.segments[s.number - 1]?.label || '')}" placeholder="${escapeHtml(s.series.length === 1 ? nameOf(s.series[0]) : t('stack_label_ph'))}" aria-label="${t('stack_label')} ${s.number}">
          <input type="number" data-seg-height="${s.number}" min="0.2" max="10" step="0.1" value="${st.segments[s.number - 1]?.height || 1}" aria-label="${t('stack_height')} ${s.number}" title="${t('stack_height')}">
          <label class="stk-seg__log" title="${t('stack_log')}"><input type="checkbox" data-seg-log="${s.number}"${(s.scale || state.axisConfig.y?.scale) === 'log10' ? ' checked' : ''}> log</label>
          <span class="stk-seg__range">
            <input type="number" step="any" data-seg-min="${s.number}" value="${s.min ?? ''}" placeholder="${t('stack_auto')}" aria-label="${t('stack_min')} ${s.number}" title="${t('stack_min')}">
            <span aria-hidden="true">–</span>
            <input type="number" step="any" data-seg-max="${s.number}" value="${s.max ?? ''}" placeholder="${t('stack_auto')}" aria-label="${t('stack_max')} ${s.number}" title="${t('stack_max')}">
            <select data-seg-format="${s.number}" aria-label="${t('stack_format')} ${s.number}" title="${t('stack_format')}">
              ${['', 'auto', 'fixed', 'scientific', 'none'].map((v) => `<option value="${v}"${(s.format || '') === v ? ' selected' : ''}>${v ? t(`axis_format_${v}`) : t('stack_as_y')}</option>`).join('')}
            </select>
          </span>
        </div>`).join('')}
      </div>`);
    box.querySelector('#stk-on').checked = st.enabled;
    box.querySelector('#stk-gap').value = String(st.gap);
    box.querySelector('#stk-titles').value = st.titles;
    box.querySelector('#stk-alt').checked = st.alternate;
    box.querySelector('#stk-legends').value = st.legends;

    box.querySelector('#stk-tall')?.addEventListener('click', () => {
      resizeFrame(tall.w, tall.h);
      onUpdate();
      build();
    });
    const change = (fn, rebuild = false) => { fn(stack()); onUpdate(); if (rebuild) build(); };
    box.querySelector('#stk-on').addEventListener('change', (e) => change((s) => { s.enabled = e.target.checked; }, true));
    box.querySelector('#stk-titles').addEventListener('change', (e) => change((s) => { s.titles = e.target.value; }));
    box.querySelector('#stk-alt').addEventListener('change', (e) => change((s) => { s.alternate = e.target.checked; }));
    box.querySelector('#stk-legends').addEventListener('change', (e) => change((s) => { s.legends = e.target.value; }));
    box.querySelector('#stk-gap').addEventListener('change', (e) => change((s) => { s.gap = Math.min(200, Math.max(0, Number(e.target.value) || 0)); }, true));
    for (const sel of box.querySelectorAll('select[data-curve]')) {
      sel.addEventListener('change', () => change((s) => {
        // Every curve is written down once one is moved: the others keep their place.
        for (const other of box.querySelectorAll('select[data-curve]')) s.assign[other.dataset.curve] = Number(other.value);
      }, true));
    }
    const segAt = (s, n) => {
      while (s.segments.length < n) s.segments.push({ label: '', height: 1, scale: '', min: null, max: null, format: '', factor: '' });
      return s.segments[n - 1];
    };
    for (const inp of box.querySelectorAll('[data-seg-label]')) {
      inp.addEventListener('input', () => { segAt(stack(), Number(inp.dataset.segLabel)).label = inp.value; onUpdate(); });
    }
    for (const inp of box.querySelectorAll('[data-seg-log]')) {
      inp.addEventListener('change', () => change((s) => { segAt(s, Number(inp.dataset.segLog)).scale = inp.checked ? 'log10' : 'linear'; }));
    }
    // Its Y range (empty: from its curves) and its numbers' format.
    for (const key of ['min', 'max']) {
      for (const inp of box.querySelectorAll(`[data-seg-${key}]`)) {
        inp.addEventListener('change', () => change((s) => {
          const v = inp.value.trim() === '' ? null : Number(inp.value.replace(',', '.'));
          segAt(s, Number(inp.dataset[key === 'min' ? 'segMin' : 'segMax']))[key] = Number.isFinite(v) ? v : null;
        }));
      }
    }
    for (const sel of box.querySelectorAll('[data-seg-format]')) {
      sel.addEventListener('change', () => change((s) => { segAt(s, Number(sel.dataset.segFormat)).format = sel.value; }));
    }
    for (const inp of box.querySelectorAll('[data-seg-height]')) {
      inp.addEventListener('change', () => change((s) => { segAt(s, Number(inp.dataset.segHeight)).height = Math.min(10, Math.max(0.2, Number(inp.value) || 1)); }, true));
    }
  };
  build();

  // The curves on screen change (another file, another selection): the list follows.
  if (onDrawn) document.removeEventListener('vispectra:axes', onDrawn);
  onDrawn = () => {
    const st = resolveStack(state.graphConfig.stack);
    const now = `${st.enabled}|${curves().join(',')}`;
    if (now !== shown && !box.contains(document.activeElement)) build();
  };
  document.addEventListener('vispectra:axes', onDrawn);
}

// ── The offer, over the plot ──
// Curves on one X that look like several quantities (different units in
// their names, or scales far apart) are offered a stacked figure in one
// click: stacked, and tall if the figure is not. Closed, it stays closed
// for that file and those curves.
const dismissed = new Set();

/**
 * @param {object} a
 *   cols, names  the Y columns shown and their names
 *   key          the file and curves (what a dismissal holds for)
 *   onApply      redraw after stacking (panels and figure)
 */
export function updateStackHint({ cols, names, key, onApply }) {
  const box = document.getElementById('stackHint');
  if (!box) return;
  const st = resolveStack(state.graphConfig.stack);
  const s = !st.enabled && !dismissed.has(key) ? suggestStack(cols, names) : null;
  if (!s) { box.hidden = true; box.replaceChildren(); delete box.dataset.key; return; }
  if (box.dataset.key === key && !box.hidden) return;
  box.dataset.key = key;
  const text = s.reason === 'units'
    ? t('stack_offer_units', { units: s.units.join(', ') })
    : s.ratio < 100
      ? t('stack_offer_scales', { ratio: s.ratio })
      : t('stack_offer_orders', { n: Math.floor(Math.log10(s.ratio)) });
  box.innerHTML = `<p class="stack-hint__text">${escapeHtml(text)}</p>
    <button type="button" class="btn-primary stack-hint__go">${escapeHtml(t('stack_offer_go'))}</button>
    <button type="button" class="stack-hint__close" aria-label="${escapeHtml(t('stack_offer_close'))}" title="${escapeHtml(t('stack_offer_close'))}">×</button>`;
  box.hidden = false;
  box.querySelector('.stack-hint__go').addEventListener('click', () => {
    const stack = resolveStack(state.graphConfig.stack);
    stack.enabled = true;
    state.graphConfig.stack = stack;
    // Tall, keeping the width, when the figure is not.
    const w = state.frame.fit ? state.frame.exportWidth || 800 : state.frame.width;
    const h = state.frame.fit ? state.frame.exportHeight || 500 : state.frame.height;
    const segs = segmentsFor(stack, cols.map((_, i) => i));
    const want = stackHeight(segs, { width: w, margin: marginsFor(state.graphConfig.sizes, { hasTitle: !!state.graphConfig.title }), gap: stack.gap });
    if (h < want * 0.9) resizeFrame(w, want);
    box.hidden = true;
    onApply();
  });
  box.querySelector('.stack-hint__close').addEventListener('click', () => {
    dismissed.add(key);
    box.hidden = true;
  });
}

/**
 * An X spread over decades (frequencies, concentrations) on a linear
 * axis: an offer of a log scale, in one click. Closed, it stays closed
 * for that file.
 * @param {object} a  xs (the X column), key (the file), onApply (redraw)
 */
export function updateLogHint({ xs, key, onApply }) {
  const box = document.getElementById('logHint');
  if (!box) return;
  const s = state.axisConfig.x?.scale !== 'log10' && !dismissed.has(`log|${key}`) ? suggestLog(xs) : null;
  if (!s) { box.hidden = true; box.replaceChildren(); delete box.dataset.key; return; }
  if (box.dataset.key === key && !box.hidden) return;
  box.dataset.key = key;
  box.innerHTML = `<p class="stack-hint__text">${escapeHtml(t('log_offer_x', { n: s.decades }))}</p>
    <button type="button" class="btn-primary stack-hint__go">${escapeHtml(t('log_offer_go'))}</button>
    <button type="button" class="stack-hint__close" aria-label="${escapeHtml(t('stack_offer_close'))}" title="${escapeHtml(t('stack_offer_close'))}">×</button>`;
  box.hidden = false;
  box.querySelector('.stack-hint__go').addEventListener('click', () => {
    state.axisConfig.x.scale = 'log10';
    box.hidden = true;
    onApply();
  });
  box.querySelector('.stack-hint__close').addEventListener('click', () => {
    dismissed.add(`log|${key}`);
    box.hidden = true;
  });
}
