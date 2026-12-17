import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { segmented, setSeg, onSeg, switchRow, field, group } from './controls.js';
import { initStackPanel } from './stackPanel.js';
import { TOP_UNITS, resolveTopAxis, topAxisPlan } from '../plot/topAxis.js';
import { resolveBreaks } from '../plot/breaks.js';

/** "480–640; 900–1000" → [[480, 640], [900, 1000]] (dash, en dash or "to"; decimal comma read). */
export function readBreaks(text) {
  const pairs = String(text || '').split(/[;\n]+/).map((part) => {
    const n = part.replace(/(\d),(\d)/g, '$1.$2').match(/(?<![\d.])-?\d+(?:\.\d+)?(?:e-?\d+)?/gi) || [];
    return n.length === 2 ? n.map(Number) : null;
  }).filter(Boolean);
  return resolveBreaks(pairs);
}
/** The breaks written back as text. */
export const writeBreaks = (breaks) => (Array.isArray(breaks) ? breaks.map(([a, b]) => `${a}–${b}`).join('; ') : '');

// The axis being edited (kept across re-renders).
let currentAxis = 'x';
// The listener of each draw, replaced when the panel is built again.
let onDrawn = null;

export function initAxesPanel(onUpdate) {
  const container = document.getElementById('axesPanel');
  if (!container) return;

  // One axis at a time (X | Y); both stay in the page, one is hidden.
  const sel = (cls, opts) => `<select class="${cls}">${opts.map(([v, key]) => `<option value="${v}">${t(key)}</option>`).join('')}</select>`;
  const renderAxisHTML = (axis) => `
    <div class="axis-config-group fig-fields" data-axis="${axis}">
      ${field({ label: t('axis_label'), forId: `ax-${axis}-label`, control: `<input type="text" class="cfg-label" data-tex id="ax-${axis}-label" placeholder="${t(`axis_label_ph_${axis}`)}">` })}
      ${segmented({ name: `ax-${axis}-scale`, label: t('axis_scale'), options: [['linear', t('axis_scale_linear')], ['log10', t('axis_scale_log')]] })}
      <div class="cfg-linear-options fig-sub" data-help="help_axis_mode">
        ${field({ label: t('axis_mode'), forId: `ax-${axis}-mode`, control: sel('cfg-mode', [['auto', 'axis_mode_auto'], ['count', 'axis_mode_count'], ['nice', 'axis_mode_nice'], ['step', 'axis_mode_step']]).replace('<select', `<select id="ax-${axis}-mode"`) })}
        <div class="cfg-row-count">${field({ label: t('axis_count'), forId: `ax-${axis}-count`, control: `<input type="number" class="cfg-count" id="ax-${axis}-count" min="2" max="20">` })}</div>
        <div class="cfg-row-step">${field({ label: t('axis_step'), forId: `ax-${axis}-step`, control: `<input type="number" class="cfg-step" id="ax-${axis}-step" step="any">` })}</div>
      </div>
      <div data-help="help_minors">${field({ label: t('axis_minors'), forId: `ax-${axis}-minor`, control: `<input type="number" class="cfg-minor" id="ax-${axis}-minor" min="0" max="10">` })}</div>
      <div class="cfg-minor-labels">${switchRow({ id: `ax-${axis}-minor-labels`, label: t('axis_show_minor_labels') })}</div>
      <div class="cfg-log-only">${switchRow({ id: `ax-${axis}-log-between`, label: t('axis_log_between'), hint: t('axis_log_between_hint') })}</div>
      ${field({ label: t('axis_format'), forId: `ax-${axis}-format`, control: sel('cfg-format', [['auto', 'axis_format_auto'], ['fixed', 'axis_format_fixed'], ['scientific', 'axis_format_scientific'], ['none', 'axis_format_none']]).replace('<select', `<select id="ax-${axis}-format"`) })}
      ${switchRow({ id: `ax-${axis}-invert`, label: t('axis_invert') })}
      ${axis === 'x' ? `<div class="cfg-dates-only">${field({ label: t('axis_dates'), forId: 'ax-x-dates', control: `<select id="ax-x-dates">${['auto', 'elapsed', 'number'].map((v) => `<option value="${v}">${t(`axis_dates_${v}`)}</option>`).join('')}</select>` })}<p class="field__hint">${t('axis_dates_hint')}</p></div>` : ''}
      ${axis === 'x' ? `<div>${field({ label: t('axis_top'), forId: 'ax-x-top', control: `<select id="ax-x-top">${TOP_UNITS.map((u) => `<option value="${u}">${t(u === 'none' ? 'axis_top_none' : `sci.unit.${u}`)}</option>`).join('')}</select>` })}
        <div class="fig-sub" id="ax-x-top-more">${field({ label: t('axis_top_label'), forId: 'ax-x-top-label', control: `<input type="text" data-tex id="ax-x-top-label" placeholder="${t('legend_auto')}">` })}
        <p class="field__hint">${t('axis_top_help')}</p>
        <p class="axis-warn" id="ax-x-top-warn" role="status" hidden></p></div></div>
      ${field({ label: t('axis_breaks'), forId: 'ax-x-breaks', control: `<input type="text" id="ax-x-breaks" inputmode="decimal" placeholder="480–640; 900–1000">` })}
      <p class="field__hint">${t('axis_breaks_help')}</p>` : ''}
      <p class="axis-warn" id="ax-${axis}-warn" role="status" hidden></p>
      <details class="fig-more"><summary>${t('legend_more_options')}</summary>
        <div class="fig-more__stack">
          <div class="cfg-auto-only">
            ${segmented({ name: `ax-${axis}-limits`, label: t('axis_limits'), stack: true, options: [['loose', t('axis_limits_loose')], ['data', t('axis_limits_data')]] })}
          </div>
          <div class="field-pair">
            <div class="cfg-auto-only">${field({ label: t('axis_max_ticks'), forId: `ax-${axis}-max`, control: `<input type="number" id="ax-${axis}-max" min="2" max="20" step="1" placeholder="${t('legend_auto')}">` })}</div>
            ${field({ label: t('axis_label_gap'), forId: `ax-${axis}-gap`, control: `<div class="num-unit"><input type="number" id="ax-${axis}-gap" min="0" max="100" step="1" placeholder="${t('legend_auto')}"><span>px</span></div>` })}
          </div>
          <div class="field-pair">
            <div class="cfg-linear-only">${field({ label: t('axis_decimals'), forId: `ax-${axis}-dec`, control: `<input type="number" id="ax-${axis}-dec" min="0" max="6" step="1" placeholder="${t('legend_auto')}">` })}</div>
            ${field({ label: t('axis_label_pad'), forId: `ax-${axis}-pad`, control: `<div class="num-unit"><input type="number" id="ax-${axis}-pad" min="0" max="40" step="1" placeholder="${t('legend_auto')}"><span>px</span></div>` })}
          </div>
          <div class="cfg-factor">
            ${segmented({ name: `ax-${axis}-factor`, label: t('axis_factor'), stack: true, options: [['auto', t('axis_factor_auto')], ['off', t('axis_factor_off')]] })}
            <div class="field-pair cfg-factor-on">
              ${field({ label: t('axis_factor_power'), forId: `ax-${axis}-power`, control: `<div class="num-unit"><span>×10^</span><input type="number" id="ax-${axis}-power" min="-30" max="30" step="1" placeholder="${t('legend_auto')}"></div>` })}
              ${field({ label: t('axis_factor_at'), forId: `ax-${axis}-factor-at`, control: `<select id="ax-${axis}-factor-at"><option value="axis">${t('axis_factor_at_axis')}</option><option value="title">${t('axis_factor_at_title')}</option></select>` })}
            </div>
            <div class="cfg-factor-on">
              ${field({ label: t('axis_factor_form'), forId: `ax-${axis}-factor-form`, control: `<select id="ax-${axis}-factor-form"><option value="times">${t('axis_factor_form_times')}</option><option value="slash">${t('axis_factor_form_slash')}</option></select>` })}
            </div>
          </div>
        </div>
      </details>
    </div>
  `;

  container.innerHTML = group(t('axes_each'), `
    ${segmented({ name: 'ax-which', label: t('axes_edit'), options: [['x', t('axes_pick_x')], ['y', t('axes_pick_y')]] })}
    ${renderAxisHTML('x')}
    ${renderAxisHTML('y')}
  `);
  const showAxis = (axis) => {
    currentAxis = axis;
    setSeg(container, 'ax-which', axis);
    container.querySelectorAll('.axis-config-group').forEach((g) => { g.hidden = g.dataset.axis !== axis; });
  };
  onSeg(container, 'ax-which', showAxis);
  showAxis(currentAxis);

  // Ticks whose numbers were thinned so they do not touch
  // (state.axisThinned, written by plot/renderer.js at each draw).
  const syncWarn = (axis) => {
    const warn = container.querySelector(`#ax-${axis}-warn`);
    const every = state.axisThinned?.[axis] || 1;
    if (!warn) return;
    warn.hidden = every <= 1;
    if (every > 1) warn.textContent = t('axis_thinned_note', { n: every });
  };
  if (onDrawn) document.removeEventListener('vispectra:axes', onDrawn);
  // A top scale asked for that cannot be drawn: the X unit is missing or does not convert.
  const syncTopWarn = () => {
    const warn = container.querySelector('#ax-x-top-warn');
    if (!warn) return;
    const asked = resolveTopAxis(state.graphConfig.topAxis);
    const unit = state.axisDefaults?.xUnit;
    const off = !!asked && !topAxisPlan(asked, unit);
    warn.hidden = !off;
    if (off) warn.textContent = t(unit && unit !== 'unknown' && unit !== asked.unit ? 'axis_top_no_convert' : unit === asked.unit ? 'axis_top_same' : 'axis_top_no_unit', { unit: t(`sci.unit.${unit || 'unknown'}`) });
  };
  onDrawn = () => { syncWarn('x'); syncWarn('y'); syncTopWarn(); };
  document.addEventListener('vispectra:axes', onDrawn);

  const syncUI = (axis) => {
    const conf = state.axisConfig[axis];
    const group = container.querySelector(`[data-axis="${axis}"]`);
    const isLog = conf.scale === 'log10';

    group.querySelector('.cfg-label').value = conf.label || '';
    if (axis === 'x') {
      const top = resolveTopAxis(state.graphConfig.topAxis);
      group.querySelector('#ax-x-top').value = top?.unit || 'none';
      group.querySelector('#ax-x-top-more').hidden = !top;
      const lab = group.querySelector('#ax-x-top-label');
      if (document.activeElement !== lab) lab.value = top?.label || '';
      const br = group.querySelector('#ax-x-breaks');
      if (document.activeElement !== br) br.value = writeBreaks(conf.breaks);
    }
    setSeg(group, `ax-${axis}-scale`, conf.scale);
    group.querySelector('.cfg-mode').value = conf.mode;
    group.querySelector('.cfg-minor').value = conf.minor;
    group.querySelector(`#ax-${axis}-minor-labels`).checked = conf.showMinorLabels;
    group.querySelector('.cfg-format').value = conf.format;
    group.querySelector('.cfg-count').value = conf.count;
    group.querySelector('.cfg-step').value = conf.step;
    group.querySelector(`#ax-${axis}-invert`).checked = conf.invert === true;
    setSeg(group, `ax-${axis}-limits`, conf.limits === 'data' ? 'data' : 'loose');
    const keep = (el, v) => { if (document.activeElement !== el) el.value = v; };
    keep(group.querySelector(`#ax-${axis}-max`), conf.maxTicks > 0 ? String(conf.maxTicks) : '');
    keep(group.querySelector(`#ax-${axis}-gap`), Number.isFinite(conf.labelGap) ? String(conf.labelGap) : '');
    setSeg(group, `ax-${axis}-factor`, conf.factor === 'off' ? 'off' : 'auto');
    keep(group.querySelector(`#ax-${axis}-power`), Number.isInteger(conf.factorPower) ? String(conf.factorPower) : '');
    group.querySelector(`#ax-${axis}-factor-at`).value = conf.factorAt === 'title' ? 'title' : 'axis';
    group.querySelector(`#ax-${axis}-factor-form`).value = conf.factorForm === 'slash' ? 'slash' : 'times';
    keep(group.querySelector(`#ax-${axis}-dec`), Number.isInteger(conf.decimals) ? String(conf.decimals) : '');
    keep(group.querySelector(`#ax-${axis}-pad`), Number.isFinite(conf.labelPad) ? String(conf.labelPad) : '');
    group.querySelectorAll('.cfg-linear-only').forEach((el) => { el.hidden = isLog; });
    // The factor is for numbers written automatically, on a linear axis.
    group.querySelector('.cfg-factor').hidden = isLog || (conf.format || 'auto') !== 'auto';
    group.querySelectorAll('.cfg-factor-on').forEach((el) => { el.hidden = conf.factor === 'off'; });
    group.querySelectorAll('.cfg-auto-only').forEach((el) => { el.hidden = isLog || (conf.mode || 'auto') !== 'auto'; });
    syncWarn(axis);

    group.querySelector('.cfg-linear-options').hidden = isLog;
    group.querySelector('.cfg-minor-labels').hidden = !(conf.minor > 0);
    group.querySelector('.cfg-log-only').hidden = !isLog;
    group.querySelector(`#ax-${axis}-log-between`).checked = conf.logNumbers !== 'decades';
    // Dates: only when the X column is one (compiler/dates.js).
    const datesBox = group.querySelector('.cfg-dates-only');
    if (datesBox) {
      datesBox.hidden = !state.xDates;
      group.querySelector('#ax-x-dates').value = conf.dates || 'auto';
    }

    if (!isLog) {
      group.querySelector('.cfg-row-count').hidden = conf.mode !== 'count';
      group.querySelector('.cfg-row-step').hidden = !(conf.mode === 'step' || conf.mode === 'nice');
    }
  };

  ['x', 'y'].forEach(axis => {
    const group = container.querySelector(`[data-axis="${axis}"]`);

    const handleChange = (key, val) => {
      state.axisConfig[axis][key] = val;
      syncUI(axis);
      onUpdate();
    };

    group.querySelector('.cfg-label').oninput = (e) => handleChange('label', e.target.value);
    if (axis === 'x') {
      const setTop = (patch) => {
        const unit = patch.unit ?? resolveTopAxis(state.graphConfig.topAxis)?.unit ?? 'none';
        state.graphConfig.topAxis = unit === 'none' ? null : { ...(resolveTopAxis(state.graphConfig.topAxis) || {}), ...patch, unit };
        syncUI('x');
        onUpdate();
      };
      group.querySelector('#ax-x-top').onchange = (e) => setTop({ unit: e.target.value });
      group.querySelector('#ax-x-top-label').oninput = (e) => setTop({ label: e.target.value });
      group.querySelector('#ax-x-breaks').onchange = (e) => {
        const b = readBreaks(e.target.value);
        if (b.length) state.axisConfig.x.breaks = b; else delete state.axisConfig.x.breaks;
        syncUI('x');
        onUpdate();
      };
    }
    onSeg(group, `ax-${axis}-scale`, (v) => handleChange('scale', v));
    group.querySelector('.cfg-mode').onchange = (e) => handleChange('mode', e.target.value);
    group.querySelector('.cfg-minor').onchange = (e) => handleChange('minor', parseInt(e.target.value) || 0);
    group.querySelector(`#ax-${axis}-minor-labels`).onchange = (e) => handleChange('showMinorLabels', e.target.checked);
    group.querySelector(`#ax-${axis}-log-between`).onchange = (e) => handleChange('logNumbers', e.target.checked ? 'auto' : 'decades');
    const datesSel = group.querySelector('#ax-x-dates');
    if (datesSel) datesSel.onchange = (e) => handleChange('dates', e.target.value);
    group.querySelector('.cfg-format').onchange = (e) => handleChange('format', e.target.value);
    group.querySelector('.cfg-count').onchange = (e) => handleChange('count', parseInt(e.target.value) || 5);
    group.querySelector('.cfg-step').onchange = (e) => handleChange('step', parseFloat(e.target.value) || 1);
    group.querySelector(`#ax-${axis}-invert`).onchange = (e) => handleChange('invert', e.target.checked);
    onSeg(group, `ax-${axis}-limits`, (v) => handleChange('limits', v));
    group.querySelector(`#ax-${axis}-max`).onchange = (e) => {
      const v = parseInt(e.target.value, 10);
      handleChange('maxTicks', Number.isFinite(v) ? Math.min(20, Math.max(2, v)) : 0);
    };
    group.querySelector(`#ax-${axis}-gap`).onchange = (e) => {
      const v = parseFloat(e.target.value);
      handleChange('labelGap', Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : null);
    };
    onSeg(group, `ax-${axis}-factor`, (v) => handleChange('factor', v));
    group.querySelector(`#ax-${axis}-power`).onchange = (e) => {
      const v = parseInt(e.target.value, 10);
      handleChange('factorPower', Number.isFinite(v) ? Math.min(30, Math.max(-30, v)) : null);
    };
    group.querySelector(`#ax-${axis}-factor-at`).onchange = (e) => handleChange('factorAt', e.target.value);
    group.querySelector(`#ax-${axis}-factor-form`).onchange = (e) => handleChange('factorForm', e.target.value);
    group.querySelector(`#ax-${axis}-dec`).onchange = (e) => {
      const v = parseInt(e.target.value, 10);
      handleChange('decimals', Number.isFinite(v) ? Math.min(6, Math.max(0, v)) : null);
    };
    group.querySelector(`#ax-${axis}-pad`).onchange = (e) => {
      const v = parseFloat(e.target.value);
      handleChange('labelPad', Number.isFinite(v) ? Math.min(40, Math.max(0, v)) : null);
    };
  });

  syncUI('x');
  syncUI('y');
  initStackPanel(onUpdate);
}
