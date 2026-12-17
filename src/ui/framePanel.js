import { state, adjustViewForFrameChange } from '../plot/state.js';
import { t } from '../i18n.js';
import { TEMPLATES, GENERAL_TEMPLATE_IDS, JOURNAL_TEMPLATE_IDS, templatePatch, SIZE_UNITS, pxToUnit, unitToPx } from '../plot/sizes.js';
import { segmented, setSeg, onSeg, switchRow, field, group } from './controls.js';
import { clamp } from '../util/text.js';


/**
 * Applies a publication template to the state (frame, sizes, curve
 * widths). Returns false for an unknown id.
 */
export function applyTemplate(id) {
  const patch = templatePatch(id);
  if (!patch) return false;
  if (patch.frame.fit) {
    Object.assign(state.frame, patch.frame);
  } else {
    adjustViewForFrameChange(state.frame.width, state.frame.height, patch.frame.width, patch.frame.height, state.frame.mode);
    Object.assign(state.frame, patch.frame);
  }
  state.graphConfig.sizes = patch.sizes;
  state.graphConfig.template = id;
  state.masterWidth = patch.masterWidth;
  state.seriesWidthLocked = true;
  for (const conf of Object.values(state.seriesConfig || {})) if (conf) conf.width = patch.masterWidth;
  return true;
}

/** "8.5 × 6.5 cm · text 7–8 pt · curves 1 pt" for a template. */
function templateNote(id) {
  const tpl = TEMPLATES[id];
  if (!tpl) return t('template_note_custom');
  const fmt = (v) => String(Number(v.toFixed(2)));
  const sizes = t('template_note_sizes', { tick: fmt(tpl.sizes.tick), label: fmt(tpl.sizes.label), line: fmt(tpl.line) });
  const dims = id === 'screen' ? '800 × 500 px' : `${fmt(tpl.width)} × ${fmt(tpl.height)} cm`;
  return `${dims} · ${sizes}`;
}

// Proportions: height = width / ratio.
const RATIOS = [
  ['16:10', 16 / 10, 'frame_preset_16_10'], ['16:9', 16 / 9, 'frame_preset_16_9'],
  ['21:9', 21 / 9, 'frame_preset_21_9'], ['A4L', Math.SQRT2, 'frame_preset_a4l'],
  ['4:3', 4 / 3, 'frame_preset_4_3'], ['1:1', 1, 'frame_preset_1_1'],
  ['A4P', 1 / Math.SQRT2, 'frame_preset_a4p'], ['9:16', 9 / 16, 'frame_preset_9_16'],
];
const MIN_PX = 200;
const MAX_PX = 3000;

/**
 * A new size of the figure (px), as typed in this panel: a custom size,
 * the view kept; the frame stops following the window so the figure is
 * seen as it will be exported. Used by the stacked figure (ui/stackPanel.js).
 */
export function resizeFrame(w, h) {
  const c = (v) => Math.max(MIN_PX, Math.min(MAX_PX, Math.round(v)));
  w = c(w); h = c(h);
  state.graphConfig.template = 'custom';
  state.frame.fit = false;
  adjustViewForFrameChange(state.frame.width, state.frame.height, w, h, state.frame.mode);
  state.frame.width = w;
  state.frame.height = h;
  state.frame.exportWidth = w;
  state.frame.exportHeight = h;
  document.getElementById('framePanel')?.dispatchEvent(new Event('vispectra:frame'));
}
const UNIT_KEY = 'vispectra.sizeUnit';
const loadUnit = () => {
  try { const u = localStorage.getItem(UNIT_KEY); return SIZE_UNITS.includes(u) ? u : 'cm'; } catch { return 'cm'; }
};

/**
 * Size of the figure: what it is for (a template), width × height in cm,
 * inches or px, its proportion, whether the view follows the window, and
 * what the data do when the size changes.
 * onTemplate (optional): called after a template is applied, so the
 * page can refresh the other panels (text sizes, curve widths).
 */
export function initFramePanel(onUpdate, { onTemplate = null } = {}) {
  const container = document.getElementById('framePanel');
  if (!container) return;
  let unit = loadUnit();

  const cards = [...GENERAL_TEMPLATE_IDS, 'custom'].map((id) => `
    <label class="tpl-card"><input type="radio" name="frameTemplate" value="${id}">
      <span class="tpl-card__body"><span class="tpl-card__name">${t(`template_${id}`)}</span>
      <span class="tpl-card__note">${templateNote(id)}</span></span></label>`).join('');

  container.innerHTML = `
    ${group(t('size_for'), `<div class="tpl-cards" role="radiogroup" aria-label="${t('size_for')}">${cards}</div>
      ${field({ label: t('template_journal'), forId: 'frameJournal', control: `<select id="frameJournal"><option value="">${t('template_journal_pick')}</option>${JOURNAL_TEMPLATE_IDS.map((id) => `<option value="${id}">${t(`template_${id}`)} · ${templateNote(id)}</option>`).join('')}</select>` })}`)}
    ${group(t('size_group'), `
      ${segmented({ name: 'frameUnit', label: t('size_unit'), options: SIZE_UNITS.map((u) => [u, u]) })}
      <div class="size-wh">
        ${field({ label: t('size_width'), forId: 'frameW', control: '<input type="number" id="frameW" step="any" inputmode="decimal">' })}
        <span class="size-wh__x" aria-hidden="true">×</span>
        ${field({ label: t('size_height'), forId: 'frameH', control: '<input type="number" id="frameH" step="any" inputmode="decimal">' })}
      </div>
      <div class="field__hint" id="frameEquiv" aria-live="polite"></div>
      ${field({ label: t('size_ratio'), forId: 'frameRatio', control: `<select id="frameRatio"><option value="">${t('size_ratio_keep')}</option>${RATIOS.map(([k, , key]) => `<option value="${k}">${t(key)}</option>`).join('')}</select>` })}
      <div data-help="help_fit">${switchRow({ id: 'frameFit', label: t('size_fit'), hint: '' })}</div>
      <div class="field__hint" id="frameFitNote"></div>
    `)}
    ${group(t('frame_mode_group'), segmented({
      name: 'frameMode', label: t('frame_mode_title'), stack: true,
      options: [['stretch', t('frame_mode_stretch')], ['extend', t('frame_mode_extend')], ['crop', t('frame_mode_crop')]],
    }))}
  `;

  const $ = (id) => document.getElementById(id);
  const wIn = $('frameW'), hIn = $('frameH'), equiv = $('frameEquiv'), fitSw = $('frameFit'), fitNote = $('frameFitNote');
  const ratioSel = $('frameRatio');
  const journalSel = $('frameJournal');

  // The size shown: the frame, or the export size when the view follows the window.
  const shownSize = () => (state.frame.fit
    ? [state.frame.exportWidth || 800, state.frame.exportHeight || 500]
    : [state.frame.width, state.frame.height]);
  const dpi = () => Number(document.getElementById('exportDpi')?.value) || 300;

  const show = () => {
    const id = state.graphConfig.template || 'screen';
    setSeg(container, 'frameTemplate', id);
    journalSel.value = JOURNAL_TEMPLATE_IDS.includes(id) ? id : '';
    setSeg(container, 'frameUnit', unit);
    setSeg(container, 'frameMode', state.frame.mode || 'stretch');
    const [w, h] = shownSize();
    if (document.activeElement !== wIn) wIn.value = pxToUnit(w, unit);
    if (document.activeElement !== hIn) hIn.value = pxToUnit(h, unit);
    const step = { cm: 0.1, in: 0.05, px: 10 }[unit];
    for (const el of [wIn, hIn]) {
      el.step = String(step);
      el.min = String(pxToUnit(MIN_PX, unit));
      el.max = String(pxToUnit(MAX_PX, unit));
    }
    const other = SIZE_UNITS.filter((u) => u !== unit).map((u) => `${pxToUnit(w, u)} × ${pxToUnit(h, u)} ${u}`);
    const k = dpi() / 96;
    equiv.textContent = `= ${other.join(' = ')} · ${t('size_png', { dpi: dpi(), w: Math.round(w * k), h: Math.round(h * k) })}`;
    fitSw.checked = state.frame.fit === true;
    fitNote.textContent = state.frame.fit
      ? t('size_fit_on', { w: state.frame.width, h: state.frame.height })
      : t('size_fit_off');
    const r = RATIOS.find(([, v]) => Math.abs(w / h - v) < 0.01);
    ratioSel.value = r ? r[0] : '';
  };

  const leaveTemplate = () => { state.graphConfig.template = 'custom'; };

  // A new size (px): the export size when following the window, else the frame.
  const setSize = (w, h) => {
    const c = (v, d) => clamp(Math.round(v), MIN_PX, MAX_PX, d);
    const [ow, oh] = shownSize();
    w = c(w, ow); h = c(h, oh);
    leaveTemplate();
    if (state.frame.fit) {
      state.frame.exportWidth = w;
      state.frame.exportHeight = h;
    } else {
      adjustViewForFrameChange(state.frame.width, state.frame.height, w, h, state.frame.mode);
      state.frame.width = w;
      state.frame.height = h;
      state.frame.exportWidth = w;
      state.frame.exportHeight = h;
    }
    show();
    onUpdate();
  };

  onSeg(container, 'frameTemplate', (id) => {
    if (id === 'custom') { leaveTemplate(); show(); return; }
    if (!applyTemplate(id)) return;
    if (onTemplate) onTemplate();
    else { show(); onUpdate(); }
  });
  journalSel.addEventListener('change', () => {
    if (!journalSel.value || !applyTemplate(journalSel.value)) { show(); return; }
    if (onTemplate) onTemplate();
    else { show(); onUpdate(); }
  });
  onSeg(container, 'frameUnit', (u) => {
    unit = u;
    try { localStorage.setItem(UNIT_KEY, u); } catch { /* private mode */ }
    show();
  });
  onSeg(container, 'frameMode', (m) => { state.frame.mode = m; });
  wIn.addEventListener('change', () => setSize(unitToPx(wIn.value, unit), shownSize()[1]));
  hIn.addEventListener('change', () => setSize(shownSize()[0], unitToPx(hIn.value, unit)));
  ratioSel.addEventListener('change', () => {
    const r = RATIOS.find(([k]) => k === ratioSel.value);
    if (!r) return;
    const [w] = shownSize();
    setSize(w, w / r[1]);
  });
  fitSw.addEventListener('change', () => {
    leaveTemplate();
    if (fitSw.checked) {
      state.frame.exportWidth = state.frame.width;
      state.frame.exportHeight = state.frame.height;
      state.frame.fit = true;
    } else {
      // The frame takes the export size again.
      const w = state.frame.exportWidth || 800, h = state.frame.exportHeight || 500;
      state.frame.fit = false;
      state.frame.width = w;
      state.frame.height = h;
    }
    show();
    onUpdate();
  });

  show();
  // The window size (fit) and the dpi change outside: keep the numbers current.
  // (panel re-built on language change: replace, don't stack, the listeners)
  if (container._onFrame) container.removeEventListener('vispectra:frame', container._onFrame);
  container._onFrame = show;
  container.addEventListener('vispectra:frame', show);
  const dpiSel = document.getElementById('exportDpi');
  if (dpiSel) {
    if (dpiSel._onFrameDpi) dpiSel.removeEventListener('change', dpiSel._onFrameDpi);
    dpiSel._onFrameDpi = show;
    dpiSel.addEventListener('change', show);
  }
}
