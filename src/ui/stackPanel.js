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
import { resolveStack, segmentsFor, MAX_SEGMENTS } from '../plot/stack.js';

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
    const where = new Map(segs.flatMap((s) => s.series.map((i) => [i, s.number])));
    box.innerHTML = group(t('stack_title'), `
      ${switchRow({ id: 'stk-on', label: t('stack_on'), hint: t('stack_hint') })}
      <div class="fig-sub" id="stk-body"${st.enabled ? '' : ' hidden'}>
        ${idx.length < 2 ? `<p class="field__hint">${t('stack_need_two')}</p>` : ''}
        ${field({ label: t('stack_gap'), forId: 'stk-gap', control: '<div class="num-unit"><input type="number" id="stk-gap" min="0" max="200" step="1"><span>px</span></div>' })}
        <div class="stk-table" role="group" aria-label="${t('stack_which')}">
          <div class="stk-head"><span>${t('stack_which')}</span><span>${t('stack_segment')}</span></div>
          ${idx.map((i) => `<label class="stk-row"><span class="stk-name">${escapeHtml(nameOf(i))}</span>
            <select data-curve="${i}" aria-label="${t('stack_segment')}: ${escapeHtml(nameOf(i))}">${options(where.get(i) || 1)}</select></label>`).join('')}
        </div>
        ${segs.map((s) => `<div class="stk-seg"><span class="stk-seg__n">${s.number}</span>
          <input type="text" data-seg-label="${s.number}" value="${escapeHtml(st.segments[s.number - 1]?.label || '')}" placeholder="${escapeHtml(s.series.length === 1 ? nameOf(s.series[0]) : t('stack_label_ph'))}" aria-label="${t('stack_label')} ${s.number}">
          <input type="number" data-seg-height="${s.number}" min="0.2" max="10" step="0.1" value="${st.segments[s.number - 1]?.height || 1}" aria-label="${t('stack_height')} ${s.number}" title="${t('stack_height')}">
        </div>`).join('')}
      </div>`);
    box.querySelector('#stk-on').checked = st.enabled;
    box.querySelector('#stk-gap').value = String(st.gap);

    const change = (fn, rebuild = false) => { fn(stack()); onUpdate(); if (rebuild) build(); };
    box.querySelector('#stk-on').addEventListener('change', (e) => change((s) => { s.enabled = e.target.checked; }, true));
    box.querySelector('#stk-gap').addEventListener('change', (e) => change((s) => { s.gap = Math.min(200, Math.max(0, Number(e.target.value) || 0)); }));
    for (const sel of box.querySelectorAll('select[data-curve]')) {
      sel.addEventListener('change', () => change((s) => {
        // Every curve is written down once one is moved: the others keep their place.
        for (const other of box.querySelectorAll('select[data-curve]')) s.assign[other.dataset.curve] = Number(other.value);
      }, true));
    }
    const segAt = (s, n) => {
      while (s.segments.length < n) s.segments.push({ label: '', height: 1 });
      return s.segments[n - 1];
    };
    for (const inp of box.querySelectorAll('[data-seg-label]')) {
      inp.addEventListener('input', () => { segAt(stack(), Number(inp.dataset.segLabel)).label = inp.value; onUpdate(); });
    }
    for (const inp of box.querySelectorAll('[data-seg-height]')) {
      inp.addEventListener('change', () => change((s) => { segAt(s, Number(inp.dataset.segHeight)).height = Math.min(10, Math.max(0.2, Number(inp.value) || 1)); }));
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
