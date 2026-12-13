// ============================================================
// UI — SAMPLES PANEL: the samples of the work and their styles
// ============================================================
// The project (state.project, services/samples.js) as cards: id, name,
// colour, marker, line, and the words that recognise the sample in a
// series or file name. Saved in the browser and as a project YAML,
// which can also be dropped with the files.
//
// DOM: #samplesPanel (body), toggled by #toggleSamplesPanel.
// ============================================================

import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { icon } from './icons.js';
import { MARKER_SHAPES, MARKER_GLYPHS } from '../plot/markers.js';
import { newSample, projectToConfig, projectFromConfig, completeProject, LINE_STYLES } from '../services/samples.js';
import { stringifyYAML, parseYAML } from '../services/yaml.js';

const LINE_GLYPHS = { solid: '──', dashed: '- -', dotted: '··', dashdot: '-·' };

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

function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/yaml;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * @param {{ onChange: () => void, linkedCount: (id: string) => number }} hooks
 *   onChange: the project changed (save it, redraw); linkedCount: series
 *   of the figure on screen drawn as that sample.
 */
export function initSamplesPanel({ onChange, linkedCount = () => 0 } = {}) {
  const box = document.getElementById('samplesPanel');
  if (!box) return { render() {} };
  const changed = () => { onChange?.(); };

  function render() {
    const p = state.project;
    box.innerHTML = '';
    box.className = 'panel-body samples-panel';
    box.append(h('div', { class: 'sci-note' }, t('samples_intro')));

    const name = h('input', { type: 'text', value: p.name || '', placeholder: t('samples_project_placeholder') });
    name.addEventListener('change', () => { p.name = name.value.trim(); changed(); });
    box.append(h('label', { class: 'samples-panel__row' }, h('span', {}, t('samples_project')), name));

    const legend = h('select', {},
      h('option', { value: 'sample' }, t('samples_legend_sample')),
      h('option', { value: 'series' }, t('samples_legend_series')));
    legend.value = p.legend === 'series' ? 'series' : 'sample';
    legend.addEventListener('change', () => { p.legend = legend.value; changed(); });
    box.append(h('label', { class: 'samples-panel__row' }, h('span', {}, t('samples_legend')), legend));

    p.samples.forEach((s, k) => box.append(card(s, k)));
    if (!p.samples.length) box.append(h('div', { class: 'sci-empty' }, t('samples_empty')));

    const file = h('input', { type: 'file', accept: '.yaml,.yml', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f) return;
      loadProjectText(await f.text());
    });
    box.append(h('div', { class: 'samples-panel__actions' },
      h('button', { type: 'button', class: 'btn-secondary', onclick: () => {
        p.samples.push(newSample(p, { name: t('samples_new_name', { n: p.samples.length + 1 }), palette: state.defaultColors }));
        changed(); render();
      } }, t('samples_add')),
      h('button', { type: 'button', class: 'btn-secondary', onclick: () => {
        const base = (p.name || 'vispectra').trim().replace(/[^\w.-]+/g, '_');
        download(stringifyYAML(projectToConfig(p)), `${base}.project.yaml`);
      } }, t('samples_save')),
      h('button', { type: 'button', class: 'btn-secondary', onclick: () => file.click() }, t('samples_open')),
      file));
  }

  function card(s, k) {
    const p = state.project;
    const color = h('input', { type: 'color', value: s.color || '#888888', title: t('style_color') });
    color.addEventListener('input', () => { s.color = color.value; el.style.setProperty('--sample-color', s.color); changed(); });
    const id = h('input', { type: 'text', value: s.id, class: 'sample-card__id', title: t('samples_id_help') });
    id.addEventListener('change', () => {
      const v = id.value.trim().replace(/\s+/g, '-');
      if (!v || p.samples.some((o) => o !== s && o.id === v)) { id.value = s.id; return; }
      // Series linked by hand follow the new id.
      for (const conf of Object.values(state.seriesConfig || {})) if (conf?.sample === s.id) conf.sample = v;
      s.id = v;
      changed();
    });
    const del = h('button', { type: 'button', class: 'sci-btn-icon', title: t('samples_delete'), 'aria-label': t('samples_delete'), onclick: () => {
      for (const conf of Object.values(state.seriesConfig || {})) if (conf?.sample === s.id) delete conf.sample;
      p.samples.splice(k, 1);
      changed(); render();
    } }, icon('close'));
    const nameIn = h('input', { type: 'text', value: s.name || '', placeholder: t('samples_name') });
    nameIn.addEventListener('change', () => { s.name = nameIn.value.trim(); changed(); });

    const marker = h('select', {}, ...MARKER_SHAPES.map((m) => h('option', { value: m }, MARKER_GLYPHS[m])));
    marker.value = s.marker || MARKER_SHAPES[k % MARKER_SHAPES.length];
    marker.addEventListener('change', () => { s.marker = marker.value; changed(); });
    const line = h('select', {}, ...LINE_STYLES.map((l) => h('option', { value: l }, LINE_GLYPHS[l])));
    line.value = s.line || 'solid';
    line.addEventListener('change', () => { s.line = line.value; changed(); });
    const match = h('input', { type: 'text', class: 'sample-card__match', value: (s.match || []).join(', '), placeholder: t('samples_match_placeholder'), title: t('samples_match_help') });
    match.addEventListener('change', () => {
      s.match = match.value.split(',').map((w) => w.trim()).filter(Boolean);
      changed();
    });

    const n = linkedCount(s.id);
    const el = h('div', { class: 'sample-card' },
      color, id, del,
      h('span', {}), nameIn, h('span', {}),
      h('div', { class: 'sample-card__more' },
        h('span', {}, t('series_marker')), marker,
        h('span', {}, t('series_style')), line,
        h('span', {}, t('samples_match')), match),
      h('div', { class: 'sample-card__count' }, n ? t('samples_linked_n', { n }) : t('samples_linked_none')));
    el.style.setProperty('--sample-color', s.color || '');
    return el;
  }

  /** A project YAML replaces the current project. Returns the number of samples. */
  function loadProjectText(text) {
    const next = completeProject(projectFromConfig(parseYAML(text) || {}), state.defaultColors);
    state.project = next;
    changed();
    render();
    return next.samples.length;
  }

  render();
  return { render, loadProjectText };
}
