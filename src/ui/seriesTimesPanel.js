// ============================================================
// UI — DATA OF EACH SPECTRUM: TIME AND CONCENTRATION (phase S3)
// ============================================================
// Series steps read metadata per spectrum (= per active y column):
//   time           kinetics            state.seriesConfig[i].time
//   concentration  calibration         state.seriesConfig[i].conc
//                  (standards; spectra without one are unknowns)
// Both are saved with the series in the YAML; the units live in
// state.science.timeUnit and state.science.concUnit.
//
// The panel shows only the columns the pipeline needs (time for
// kinetics, C for calibration). Times read from the file header are
// offered as a suggestion (ADR-0107): one click fills them; nothing is
// applied silently.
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
  unitRow: 'seriesTimeUnitRow',
  concUnit: 'seriesConcUnit',
  concUnitRow: 'seriesConcUnitRow',
  suggest: 'seriesTimesSuggest',
};

export const CONC_UNITS = ['mol/L', 'mmol/L', 'µmol/L', 'mg/L'];

const active = (pipeline) => (pipeline || []).filter((s) => s && s.enabled !== false).map((s) => String(s.type));

/** Ops that read the time of each spectrum. */
export const needsTimes = (pipeline) => active(pipeline).some((id) => id.startsWith('kinetics.') && id !== 'kinetics.langmuir_hinshelwood');

/** Ops that read the concentration of each spectrum (calibration standards). */
export const needsConc = (pipeline) => active(pipeline).some((id) => id.startsWith('calibration.'));

const isNum = (v) => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));

/** Metadata of the series for the pipeline adapter. */
export function seriesOptions(yIndices, labelOf) {
  const times = {}, conc = {}, temps = {}, labels = {};
  for (const i of yIndices) {
    const c = state.seriesConfig?.[i] || {};
    if (isNum(c.time)) times[i] = Number(c.time);
    if (isNum(c.conc)) conc[i] = Number(c.conc);
    if (isNum(c.temp)) temps[i] = Number(c.temp); // read from file names by a batch
    labels[i] = labelOf(i);
  }
  return { times, conc, temps, labels, timeUnit: state.science?.timeUnit || 'min', concUnit: state.science?.concUnit || 'mg/L', tempUnit: state.science?.tempUnit || 'K' };
}

/**
 * @param {{ ids?, getColumns: () => {index:number,label:string}[], onChange: () => void }} opts
 * @returns {{ render(), setSuggestion(guess|null) }}
 */
export function initSeriesTimesPanel({ ids = {}, getColumns, onChange = () => {} }) {
  const id = { ...SERIES_TIMES_IDS, ...ids };
  const $ = (k) => document.getElementById(id[k]);
  let suggestion = null; // { unit, times: {col: t} } from the header

  const setMeta = (i, key, v) => {
    if (!state.seriesConfig[i]) state.seriesConfig[i] = {};
    if (v === null) delete state.seriesConfig[i][key];
    else state.seriesConfig[i][key] = v;
  };

  function renderSuggest(showTime) {
    const box = $('suggest');
    if (!box) return;
    box.innerHTML = '';
    const cols = getColumns();
    const found = suggestion ? cols.filter((c) => suggestion.times[c.index] !== undefined) : [];
    const differs = found.some((c) => {
      const cur = state.seriesConfig?.[c.index]?.time;
      return !isNum(cur) || Math.abs(convertTime(suggestion.times[c.index], suggestion.unit, state.science.timeUnit || 'min') - cur) > 1e-9;
    });
    box.hidden = !(showTime && found.length >= 2 && differs);
    if (box.hidden) return;
    const msg = document.createElement('span');
    msg.textContent = t('sci.times.from_header', { n: found.length, unit: t(`sci.unit.${suggestion.unit}`) });
    const use = document.createElement('button');
    use.type = 'button';
    use.className = 'sci-copy';
    use.textContent = t('sci.times.use');
    use.addEventListener('click', () => {
      state.science.timeUnit = suggestion.unit;
      for (const c of found) setMeta(c.index, 'time', suggestion.times[c.index]);
      render();
      onChange();
    });
    box.append(msg, use);
  }

  function unitSelect(key, units, fallback, onUnit) {
    const sel = $(key);
    if (!sel) return;
    sel.innerHTML = '';
    for (const u of units) {
      const o = document.createElement('option');
      o.value = u;
      o.textContent = t(`sci.unit.${u}`);
      sel.append(o);
    }
    sel.value = state.science[key === 'unit' ? 'timeUnit' : 'concUnit'] || fallback;
    sel.onchange = () => onUnit(sel.value);
  }

  const numberInput = (c, key, unitLabel) => {
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.className = 'series-time__input';
    input.dataset.column = String(c.index);
    input.dataset.field = key;
    input.title = unitLabel;
    const v = state.seriesConfig?.[c.index]?.[key];
    input.value = isNum(v) ? String(Number(Number(v).toPrecision(10))) : '';
    input.placeholder = '—';
    input.addEventListener('change', () => {
      const n = input.value.trim() === '' ? null : Number(input.value);
      setMeta(c.index, key, Number.isFinite(n) ? n : null);
      renderSuggest(true);
      onChange();
    });
    return input;
  };

  function render() {
    const panel = $('panel');
    if (!panel) return;
    const cols = getColumns();
    const pipeline = state.science?.pipeline;
    const showTime = needsTimes(pipeline) || (!!suggestion && !needsConc(pipeline));
    const showConc = needsConc(pipeline);
    panel.hidden = !((showTime || showConc) && (cols.length >= 2 || needsTimes(pipeline) || showConc));
    if ($('unitRow')) $('unitRow').hidden = !showTime;
    if ($('concUnitRow')) $('concUnitRow').hidden = !showConc;

    unitSelect('unit', TIME_UNITS, 'min', (u) => {
      // Changing the time unit converts the times already typed.
      const from = state.science.timeUnit || 'min';
      for (const c of cols) {
        const v = state.seriesConfig?.[c.index]?.time;
        if (isNum(v)) setMeta(c.index, 'time', convertTime(Number(v), from, u));
      }
      state.science.timeUnit = u;
      render();
      onChange();
    });
    // The concentration unit only labels the numbers (no conversion).
    unitSelect('concUnit', CONC_UNITS, 'mg/L', (u) => { state.science.concUnit = u; render(); onChange(); });

    const list = $('list');
    if (!list) { renderSuggest(showTime); return; }
    list.innerHTML = '';
    list.style.setProperty('--series-cols', String((showTime ? 1 : 0) + (showConc ? 1 : 0)));
    const tUnit = t(`sci.unit.${state.science.timeUnit || 'min'}`);
    const cUnit = t(`sci.unit.${state.science.concUnit || 'mg/L'}`);
    if (cols.length) {
      const head = document.createElement('div');
      head.className = 'series-time series-time--head';
      const h = (text) => { const s = document.createElement('span'); s.textContent = text; return s; };
      head.append(h(''));
      if (showTime) head.append(h(`t (${tUnit})`));
      if (showConc) head.append(h(`C (${cUnit})`));
      list.append(head);
    }
    for (const c of cols) {
      const row = document.createElement('div');
      row.className = 'series-time';
      const name = document.createElement('span');
      name.className = 'series-time__name';
      name.textContent = c.label;
      name.title = c.label;
      row.append(name);
      if (showTime) row.append(numberInput(c, 'time', tUnit));
      if (showConc) row.append(numberInput(c, 'conc', cUnit));
      list.append(row);
    }
    if (!cols.length) {
      const e = document.createElement('div');
      e.className = 'sci-empty';
      e.textContent = t('sci.times.no_columns');
      list.append(e);
    }
    const note = panel.querySelector('[data-series-note]');
    if (note) note.textContent = showConc ? t('sci.times.note_conc') : t('sci.times.note');
    renderSuggest(showTime);
  }

  return {
    render,
    /** Times read from the file header (guessColumnTimes), or null. */
    setSuggestion(guess) { suggestion = guess; render(); },
    /**
     * Takes the times read from the header, as the "Use" button does
     * (a recipe with `times: header` asks for this). Returns how many
     * series got a time.
     */
    acceptSuggestion() {
      if (!suggestion) return 0;
      const found = getColumns().filter((c) => suggestion.times[c.index] !== undefined);
      if (!found.length) return 0;
      state.science.timeUnit = suggestion.unit;
      for (const c of found) setMeta(c.index, 'time', suggestion.times[c.index]);
      render();
      return found.length;
    },
  };
}
