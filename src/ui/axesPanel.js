import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { segmented, setSeg, onSeg, switchRow, field, group } from './controls.js';

// The axis being edited (kept across re-renders).
let currentAxis = 'x';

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
      ${field({ label: t('axis_format'), forId: `ax-${axis}-format`, control: sel('cfg-format', [['auto', 'axis_format_auto'], ['fixed', 'axis_format_fixed'], ['scientific', 'axis_format_scientific'], ['none', 'axis_format_none']]).replace('<select', `<select id="ax-${axis}-format"`) })}
      ${switchRow({ id: `ax-${axis}-invert`, label: t('axis_invert') })}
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

  const syncUI = (axis) => {
    const conf = state.axisConfig[axis];
    const group = container.querySelector(`[data-axis="${axis}"]`);
    const isLog = conf.scale === 'log10';

    group.querySelector('.cfg-label').value = conf.label || '';
    setSeg(group, `ax-${axis}-scale`, conf.scale);
    group.querySelector('.cfg-mode').value = conf.mode;
    group.querySelector('.cfg-minor').value = conf.minor;
    group.querySelector(`#ax-${axis}-minor-labels`).checked = conf.showMinorLabels;
    group.querySelector('.cfg-format').value = conf.format;
    group.querySelector('.cfg-count').value = conf.count;
    group.querySelector('.cfg-step').value = conf.step;
    group.querySelector(`#ax-${axis}-invert`).checked = conf.invert === true;

    group.querySelector('.cfg-linear-options').hidden = isLog;
    group.querySelector('.cfg-minor-labels').hidden = !(conf.minor > 0);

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
    onSeg(group, `ax-${axis}-scale`, (v) => handleChange('scale', v));
    group.querySelector('.cfg-mode').onchange = (e) => handleChange('mode', e.target.value);
    group.querySelector('.cfg-minor').onchange = (e) => handleChange('minor', parseInt(e.target.value) || 0);
    group.querySelector(`#ax-${axis}-minor-labels`).onchange = (e) => handleChange('showMinorLabels', e.target.checked);
    group.querySelector('.cfg-format').onchange = (e) => handleChange('format', e.target.value);
    group.querySelector('.cfg-count').onchange = (e) => handleChange('count', parseInt(e.target.value) || 5);
    group.querySelector('.cfg-step').onchange = (e) => handleChange('step', parseFloat(e.target.value) || 1);
    group.querySelector(`#ax-${axis}-invert`).onchange = (e) => handleChange('invert', e.target.checked);
  });

  syncUI('x');
  syncUI('y');
}
