// ============================================================
// UI — TIMES OF THE SPECTRA (phase S3b)
// ============================================================
// Kinetics needs the time of every spectrum. This panel lists the
// active y columns with one number each, plus the time unit. Times
// read from the file header are offered as a suggestion (ADR-0107):
// one click fills them; nothing is applied silently.
//
// Times live in state.seriesConfig[i].time (saved with the series in
// the YAML) and the unit in state.science.timeUnit.
//
// Element ids (defaults below) can be changed with ids: {...}.
// Texts: locales/science.*.js, keys sci.times.*.
// ============================================================

import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { TIME_UNITS, convertTime } from '../services/seriesTimes.js';

export const SERIES_TIMES_IDS = {
  panel: 'seriesTimesPanel',
  list: 'seriesTimesList',
  unit: 'seriesTimeUnit',
  suggest: 'seriesTimesSuggest',
};

/** Ops that read the time of each spectrum. */
export const needsTimes = (pipeline) => (pipeline || []).some((s) => s && s.enabled !== false && String(s.type).startsWith('kinetics.') && s.type !== 'kinetics.langmuir_hinshelwood');

/** Times of the series for the pipeline adapter: { times: {col: t}, labels, timeUnit }. */
export function seriesOptions(yIndices, labelOf) {
  const times = {}, labels = {};
  for (const i of yIndices) {
    const v = state.seriesConfig?.[i]?.time;
    if (v !== undefined && v !== null && v !== '') times[i] = Number(v);
    labels[i] = labelOf(i);
  }
  return { times, labels, timeUnit: state.science?.timeUnit || 'min' };
}

/**
 * @param {{ ids?, getColumns: () => {index:number,label:string}[], onChange: () => void }} opts
 * @returns {{ render(), setSuggestion(guess|null) }}
 */
export function initSeriesTimesPanel({ ids = {}, getColumns, onChange = () => {} }) {
  const id = { ...SERIES_TIMES_IDS, ...ids };
  const $ = (k) => document.getElementById(id[k]);
  let suggestion = null; // { unit, times: {col: t} } from the header

  const setTime = (i, v) => {
    if (!state.seriesConfig[i]) state.seriesConfig[i] = {};
    if (v === null) delete state.seriesConfig[i].time;
    else state.seriesConfig[i].time = v;
  };

  function renderSuggest() {
    const box = $('suggest');
    if (!box) return;
    box.innerHTML = '';
    const cols = getColumns();
    const found = suggestion ? cols.filter((c) => suggestion.times[c.index] !== undefined) : [];
    const differs = found.some((c) => {
      const cur = state.seriesConfig?.[c.index]?.time;
      return cur === undefined || Math.abs(convertTime(suggestion.times[c.index], suggestion.unit, state.science.timeUnit || 'min') - cur) > 1e-9;
    });
    box.hidden = !(found.length >= 2 && differs);
    if (box.hidden) return;
    const msg = document.createElement('span');
    msg.textContent = t('sci.times.from_header', { n: found.length, unit: t(`sci.unit.${suggestion.unit}`) });
    const use = document.createElement('button');
    use.type = 'button';
    use.className = 'sci-copy';
    use.textContent = t('sci.times.use');
    use.addEventListener('click', () => {
      state.science.timeUnit = suggestion.unit;
      for (const c of found) setTime(c.index, suggestion.times[c.index]);
      render();
      onChange();
    });
    box.append(msg, use);
  }

  function render() {
    const panel = $('panel');
    if (!panel) return;
    const cols = getColumns();
    panel.hidden = !(needsTimes(state.science?.pipeline) || (suggestion && cols.length >= 2));
    const unit = $('unit');
    if (unit) {
      unit.innerHTML = '';
      for (const u of TIME_UNITS) {
        const o = document.createElement('option');
        o.value = u;
        o.textContent = t(`sci.unit.${u}`);
        unit.append(o);
      }
      unit.value = state.science.timeUnit || 'min';
      unit.onchange = () => {
        // Changing the unit converts the times already typed.
        const from = state.science.timeUnit || 'min';
        for (const c of cols) {
          const v = state.seriesConfig?.[c.index]?.time;
          if (Number.isFinite(v)) setTime(c.index, convertTime(v, from, unit.value));
        }
        state.science.timeUnit = unit.value;
        render();
        onChange();
      };
    }
    const list = $('list');
    if (list) {
      list.innerHTML = '';
      for (const c of cols) {
        const row = document.createElement('label');
        row.className = 'series-time';
        const name = document.createElement('span');
        name.className = 'series-time__name';
        name.textContent = c.label;
        name.title = c.label;
        const input = document.createElement('input');
        input.type = 'number';
        input.step = 'any';
        input.className = 'series-time__input';
        input.dataset.column = String(c.index);
        const v = state.seriesConfig?.[c.index]?.time;
        input.value = Number.isFinite(v) ? String(Number(v.toPrecision(10))) : '';
        input.placeholder = '—';
        input.addEventListener('change', () => {
          const n = input.value.trim() === '' ? null : Number(input.value);
          setTime(c.index, Number.isFinite(n) ? n : null);
          renderSuggest();
          onChange();
        });
        row.append(name, input);
        list.append(row);
      }
      if (!cols.length) {
        const e = document.createElement('div');
        e.className = 'sci-empty';
        e.textContent = t('sci.times.no_columns');
        list.append(e);
      }
    }
    renderSuggest();
  }

  return {
    render,
    /** Times read from the file header (guessColumnTimes), or null. */
    setSuggestion(guess) { suggestion = guess; render(); },
  };
}
