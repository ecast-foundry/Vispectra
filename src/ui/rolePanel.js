import { isFaded } from '../services/recipe.js';
import { t, availableLanguages, localeTable } from '../i18n.js';
import { state, defaultStyleFor, drawnStyle } from '../plot/state.js';
import { columnProfile, isUninformative, guessXColumn } from '../services/columns.js';
import { MARKER_SHAPES, MARKER_GLYPHS, markerPath, LINE_SHAPES } from '../plot/markers.js';
import { freePalette, newSample } from '../services/samples.js';
import { escapeHtml } from '../util/text.js';
import { SVG_NS } from '../util/dom.js';
import { colorScale } from '../plot/colormap.js';

// Colour by a value (graph.colorBy): the scale over the series drawn, as
// the plot computes it (plot/renderer.js), so the list shows their colour.
function listScale() {
  const on = Array.from(document.querySelectorAll('.checkbox-y:checked')).map((cb) => parseInt(cb.value));
  const ids = on.length ? on : Object.keys(state.seriesConfig || {}).map(Number);
  return colorScale(state.graphConfig.colorBy, ids.map((i) => state.seriesConfig[i]).filter(Boolean));
}
function shownColor(i, scale = listScale()) {
  const conf = state.seriesConfig[i];
  if (!conf) return '#888888';
  const c = scale && !isFaded(conf) ? scale.color(conf[scale.by]) : null;
  return c || conf.color || '#888888';
}

/** The palette without the colours the samples of the project have taken. */
const palette = () => freePalette(state.project, state.defaultColors);

const DEFAULT_WIDTH = 1;
const MIN_WIDTH = 0.1;
const MAX_WIDTH = 10;
const STEP_WIDTH = 0.05;

let normalChecked = [];
let onlyChecked = [];
let onlyModeActive = false;


function isColumnEmpty(col) {
  if (!col || !Array.isArray(col)) return false;
  for (let i = 0; i < col.length; i++) {
    if (col[i] !== null && col[i] !== undefined) return false;
  }
  return true;
}

// X by name and shape (services/columns.js): "Wavelength" over a row
// number, even when the row numbers have holes.
function guessX(rawColumns, numColumns, discardSet, names) {
  try {
    if (!Array.isArray(rawColumns) || rawColumns.length === 0) return 0;
    return guessXColumn(rawColumns.slice(0, numColumns), names || {}, discardSet);
  } catch (err) {
    console.warn('[rolePanel] guessX failed:', err);
    return 0;
  }
}

function dashArrayFor(style) {
  if (style === 'points') return '0 100';
  if (style === 'sticks') return '1 3';
  if (style === 'dashed') return '6 4';
  if (style === 'dotted') return '2 4';
  if (style === 'dashdot') return '6 4 2 4';
  return 'none';
}

function clampWidth(w) {
  if (!Number.isFinite(w)) return DEFAULT_WIDTH;
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, w));
}

function updateSwatch(colIdx) {
  const conf = state.seriesConfig[colIdx];
  if (!conf) return;
  const svg = document.querySelector(`.y-swatch-svg[data-col="${colIdx}"]`);
  if (!svg) return;
  const line = svg.querySelector('line');
  if (!line) return;
  line.setAttribute('stroke', shownColor(colIdx));
  line.setAttribute('stroke-width', String(conf.width || state.masterWidth || DEFAULT_WIDTH));
  // As drawn: with graph.styleCycle 'with', the pattern of its place among the checked series.
  const rank = [...document.querySelectorAll('.checkbox-y:checked')].map((c) => parseInt(c.value)).indexOf(colIdx);
  line.setAttribute('stroke-dasharray', dashArrayFor(isFaded(conf) || listScale() ? conf.style : drawnStyle(conf.style, rank)));
  // A shape chosen for this series shows on its swatch.
  let mark = svg.querySelector('path');
  const shape = conf.marker && conf.marker !== 'auto' && conf.marker !== 'none' ? conf.marker : null;
  if (!shape) { mark?.remove(); return; }
  if (!mark) { mark = document.createElementNS(SVG_NS, 'path'); svg.appendChild(mark); }
  mark.setAttribute('d', markerPath(shape, 25, 8, 4));
  mark.setAttribute('fill', LINE_SHAPES.has(shape) ? 'none' : (state.graphConfig.markerFill === 'open' ? '#ffffff' : (conf.color || '#888888')));
  mark.setAttribute('stroke', conf.color || '#888888');
  mark.setAttribute('stroke-width', '1.2');
}

export function recompactSeriesConfig(columns, activeYIndices) {
  if (state.seriesConfigLocked) return;
  if (!Array.isArray(columns) || !Array.isArray(activeYIndices)) return;

  let k = 0;
  for (const colIdx of activeYIndices) {
    const col = columns[colIdx];
    if (!col || isColumnEmpty(col)) continue;

    if (!state.seriesConfig[colIdx]) {
      state.seriesConfig[colIdx] = {
        width: state.seriesWidthLocked ? state.masterWidth : DEFAULT_WIDTH,
        label: `Col ${colIdx}`,
      };
    }
    state.seriesConfig[colIdx].color = palette()[k % palette().length];
    // Points without a line are a kind of plot, not a dash pattern: kept.
    if (state.seriesConfig[colIdx].style !== 'points' && state.seriesConfig[colIdx].style !== 'sticks') {
      state.seriesConfig[colIdx].style = defaultStyleFor(k);
    }
    if (state.seriesWidthLocked) {
      state.seriesConfig[colIdx].width = state.masterWidth;
    }
    k++;
  }
}

/**
 * Options of a series' sample select: automatic (by name), none, every
 * sample of the project, and a new sample made from this series.
 */
function fillSampleSelect(sel, i) {
  const conf = state.seriesConfig[i] || {};
  const auto = conf.linkedSample && conf.sample !== conf.linkedSample ? ` (${conf.linkedSample})` : '';
  sel.innerHTML = [
    `<option value="">${escapeHtml(t('sample_auto') + auto)}</option>`,
    `<option value="none">${escapeHtml(t('sample_none'))}</option>`,
    ...(state.project?.samples || []).map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name ? `${s.id} · ${s.name}` : s.id)}</option>`),
    `<option value="__new">${escapeHtml(t('sample_new_from_series'))}</option>`,
  ].join('');
  sel.value = conf.sample && (conf.sample === 'none' || state.project?.samples?.some((s) => s.id === conf.sample)) ? conf.sample : '';
}

/** The sample a series is drawn as: a tag on its row, its colour set by the sample. */
function showSampleLink(i) {
  const conf = state.seriesConfig[i] || {};
  const row = document.querySelector(`#checkboxesY .y-row[data-col="${i}"]`);
  if (!row) return;
  let tag = row.querySelector('.y-sample-tag');
  if (conf.linkedSample) {
    if (!tag) {
      tag = document.createElement('span');
      tag.className = 'y-sample-tag';
      row.querySelector('.y-name')?.after(tag);
    }
    tag.textContent = conf.linkedSample;
    tag.style.borderColor = conf.color || '';
    tag.title = t('sample_linked_help', { id: conf.linkedSample });
  } else tag?.remove();
  const color = row.parentElement?.querySelector(`.y-color-input[data-col="${i}"]`);
  if (color) {
    color.disabled = !!conf.linkedSample;
    color.title = conf.linkedSample ? t('sample_color_help', { id: conf.linkedSample }) : '';
  }
}

export function refreshRolePanelFromState() {
  document.querySelectorAll('.y-sample-select').forEach((sel) => fillSampleSelect(sel, parseInt(sel.dataset.col)));
  document.querySelectorAll('#checkboxesY .y-row').forEach((row) => showSampleLink(parseInt(row.dataset.col)));
  const scale = listScale();
  document.querySelectorAll('.y-color-input').forEach((input) => {
    const idx = parseInt(input.dataset.col);
    // Coloured by a value: its colour comes from the scale, not chosen here.
    const scaled = !!(scale && state.seriesConfig[idx] && !isFaded(state.seriesConfig[idx]) && scale.color(state.seriesConfig[idx][scale.by]));
    input.disabled = scaled;
    input.title = scaled ? t('colorby_series_help', { by: t(`colorby_${scale.by}`) }) : '';
    if (scaled) input.value = shownColor(idx, scale);
    else if (state.seriesConfig[idx]?.color) input.value = state.seriesConfig[idx].color;
  });
  document.querySelectorAll('.y-swatch-svg').forEach((svg) => updateSwatch(parseInt(svg.dataset.col)));
  document.querySelectorAll('.y-style-select').forEach((sel) => {
    const idx = parseInt(sel.dataset.col);
    if (state.seriesConfig[idx]?.style) sel.value = state.seriesConfig[idx].style;
  });
  document.querySelectorAll('.y-marker-select').forEach((sel) => {
    const idx = parseInt(sel.dataset.col);
    sel.value = state.seriesConfig[idx]?.marker || 'auto';
  });
  document.querySelectorAll('.y-error-select').forEach((sel) => {
    const idx = parseInt(sel.dataset.col);
    const e = state.seriesConfig[idx]?.errorColumn;
    sel.value = Number.isInteger(e) ? String(e) : '';
  });
  document.querySelectorAll('.y-error-style').forEach((sel) => {
    const conf = state.seriesConfig[parseInt(sel.dataset.col)];
    sel.value = conf?.errorStyle === 'band' ? 'band' : 'bars';
    sel.disabled = !Number.isInteger(conf?.errorColumn);
  });
  document.querySelectorAll('.y-width-slider').forEach((slider) => {
    const idx = parseInt(slider.dataset.col);
    const w = state.seriesConfig[idx]?.width ?? state.masterWidth ?? DEFAULT_WIDTH;
    slider.value = String(w);
    slider.disabled = state.seriesWidthLocked;
    slider.style.opacity = state.seriesWidthLocked ? '0.4' : '1';
    const valueEl = document.querySelector(`.y-width-value[data-col="${idx}"]`);
    if (valueEl) {
      valueEl.value = w.toFixed(2);
      valueEl.disabled = state.seriesWidthLocked;
    }
  });
  document.querySelectorAll('.y-swatch-svg').forEach((svg) => {
    updateSwatch(parseInt(svg.dataset.col));
  });
  // Master width control
  const masterSlider = document.getElementById('masterWidthSlider');
  const masterValue = document.getElementById('masterWidthValue');
  const lockToggle = document.getElementById('lockWidthsToggle');
  if (masterSlider) {
    masterSlider.value = String(state.masterWidth);
    masterSlider.disabled = !state.seriesWidthLocked;
    masterSlider.style.opacity = state.seriesWidthLocked ? '1' : '0.4';
  }
  if (masterValue) {
    masterValue.value = state.masterWidth.toFixed(2);
    masterValue.disabled = !state.seriesWidthLocked;
  }
  if (lockToggle) lockToggle.checked = state.seriesWidthLocked;
  // Checkboxes (only if selectedY is concrete array)
  if (Array.isArray(state.columnConfig?.selectedY)) {
    const set = new Set(state.columnConfig.selectedY);
    document.querySelectorAll('.checkbox-y').forEach((cb) => {
      const idx = parseInt(cb.value);
      if (!cb.disabled) cb.checked = set.has(idx);
    });
    normalChecked = Array.from(document.querySelectorAll('.checkbox-y'))
      .filter((cb) => cb.checked)
      .map((cb) => parseInt(cb.value));
  }
}

/**
 * The automatic name of a column ("Column 3", "Columna 3", "Col 3") in
 * any language, as { number } — or null for a name the user (or the
 * file header) gave. Used to translate automatic names on a language
 * change without touching real ones.
 */
export function defaultLabelNumber(label) {
  const prefixes = new Set(['Col', ...availableLanguages().map((l) => localeTable(l)?.col_prefix).filter(Boolean)]);
  const m = String(label ?? '').match(/^(.+?)\s+(\d+)$/);
  return m && prefixes.has(m[1]) ? { number: Number(m[2]) } : null;
}

/**
 * names (optional): { tableColumn: name } read from the file header;
 * used as the initial series names of a new file.
 */
export function prepararRolePanel(numColumnas, originalIndices, autoSelect, onSelectionChange, rawColumns = null, onSeriesToggle = null, names = null) {
  const selectX = document.getElementById('selectX');
  const checkboxesY = document.getElementById('checkboxesY');
  if (!selectX || !checkboxesY) return;

  const isNewFile = (originalIndices !== null);
  const seriesChangeCb = onSeriesToggle || onSelectionChange;

  if (isNewFile) {
    normalChecked = [];
    onlyChecked = [];
    onlyModeActive = false;
    state.seriesConfig = {};
  }

  const discardSet = new Set(
    (state.columnConfig?.discard || []).filter((i) => Number.isInteger(i))
  );

  const visibleIndices = [];
  for (let i = 0; i < numColumnas; i++) {
    if (!discardSet.has(i)) visibleIndices.push(i);
  }
  // Empty, constant or near-constant columns ("Visible": 0…0, -1) carry
  // nothing to plot: never offered as X, never selected as Y, and listed
  // only with "Show empty/constant". Row numbers are not selected as Y.
  const profiles = Array.from({ length: numColumnas }, (_, i) => (rawColumns ? columnProfile(rawColumns[i]) : { kind: 'data' }));
  // A few values named as Y by index, or asked to be drawn as sticks or
  // points (a reference pattern's lines, a handful of measurements), are
  // data, not a stray flag.
  const namedY = Array.isArray(state.columnConfig?.selectedY) ? new Set(state.columnConfig.selectedY) : new Set();
  const asked = (i) => profiles[i].kind === 'sparse' && profiles[i].count >= 3
    && (namedY.has(i) || ['sticks', 'points'].includes(state.seriesConfig?.[i]?.style));
  const useless = (i) => isUninformative(profiles[i]) && !asked(i);

  const cfgX = parseInt(state.columnConfig?.x);
  let xIndex;
  if (Number.isInteger(cfgX) && !discardSet.has(cfgX) && cfgX >= 0 && cfgX < numColumnas) {
    xIndex = cfgX;
  } else {
    xIndex = guessX(rawColumns, numColumnas, discardSet, names);
  }
  // Columns worth proposing as Y: informative, not the X, not row numbers.
  const yCandidates = visibleIndices.filter((i) => i !== xIndex && !useless(i) && profiles[i].kind !== 'index');
  const firstCandidate = yCandidates[0] ?? visibleIndices.find((v) => v !== xIndex && !useless(v));

  const cfgSelY = state.columnConfig?.selectedY;
  let selectedYFn;
  if (cfgSelY === 'all' || (!Array.isArray(cfgSelY) && cfgSelY !== 'first' && autoSelect)) {
    const set = new Set(yCandidates);
    selectedYFn = (i) => set.has(i);
  } else if (Array.isArray(cfgSelY)) {
    const set = new Set(cfgSelY);
    selectedYFn = (i) => i !== xIndex && !useless(i) && set.has(i);
  } else {
    selectedYFn = (i) => i === firstCandidate;
  }

  selectX.innerHTML = '';
  checkboxesY.innerHTML = '';

  for (const i of visibleIndices) {
    if (useless(i) && i !== xIndex) continue;
    const opt = document.createElement('option');
    opt.value = i;
    const label = originalIndices ? originalIndices[i] : i;
    opt.textContent = names?.[i] ? `${names[i]} (${t('col_prefix')} ${label})` : `${t('col_prefix')} ${label}`;
    if (i === xIndex) opt.selected = true;
    selectX.appendChild(opt);
  }

  // ── Controls container: rebuild fresh each call ──
  let controlsContainer = document.getElementById('yControlsContainer');
  if (controlsContainer) controlsContainer.remove();
  controlsContainer = document.createElement('div');
  controlsContainer.id = 'yControlsContainer';
  controlsContainer.style.cssText = 'margin: 10px 0; padding: 6px 0; border-top: 1px solid var(--c-border); border-bottom: 1px solid var(--c-border); display: flex; flex-direction: column; gap: 6px;';

  // Row 1: Only Mode, Lock styles, Show empty, All, None
  const row1 = document.createElement('div');
  row1.style.cssText = 'display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 0.8rem;';

  row1.innerHTML = `
    <label data-help="help_only_mode" style="display:flex; align-items:center; gap:4px; cursor:pointer;">
      <input type="checkbox" id="onlyModeToggle" name="only-mode"> <span style="font-weight:bold; color:var(--c-text-2);">${t('only_mode')}</span>
    </label>
    <label data-help="help_lock_styles" style="display:flex; align-items:center; gap:4px; cursor:pointer;">
      <input type="checkbox" id="lockStylesToggle" name="lock-styles"> <span style="font-weight:bold; color:var(--c-text-2);">${t('lock_styles')}</span>
    </label>
    <label data-help="help_show_empty" style="display:flex; align-items:center; gap:4px; cursor:pointer;">
      <input type="checkbox" id="chkShowEmpty" name="show-empty"> <span style="color:var(--c-text-2);">${t('show_empty')}</span>
    </label>
    <button id="btnSelectAll" name="select-all" style="background:none; border:none; color:var(--c-link); cursor:pointer; font-size:0.75rem; text-decoration:underline; padding:0;">${t('select_all')}</button>
    <button id="btnSelectNone" name="select-none" style="background:none; border:none; color:var(--c-link); cursor:pointer; font-size:0.75rem; text-decoration:underline; padding:0;">${t('select_none')}</button>
  `;
  controlsContainer.appendChild(row1);

  // Row 2: Master width + lock
  const row2 = document.createElement('div');
  row2.style.cssText = 'display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; font-size: 0.8rem;';
  row2.innerHTML = `
    <span style="color:var(--c-text-2); font-weight:bold;">${t('master_width')}:</span>
    <input type="range" id="masterWidthSlider" min="${MIN_WIDTH}" max="5" step="${STEP_WIDTH}" value="${state.masterWidth}" style="flex: 1; min-width: 60px;">
    <input type="number" id="masterWidthValue" class="width-input" min="${MIN_WIDTH}" max="${MAX_WIDTH}" step="${STEP_WIDTH}" value="${state.masterWidth.toFixed(2)}">
    <label data-help="help_lock_widths" style="display:flex; align-items:center; gap:4px; cursor:pointer; color:var(--c-text-2);">
      <input type="checkbox" id="lockWidthsToggle" ${state.seriesWidthLocked ? 'checked' : ''}> ${t('lock_widths')}
    </label>
  `;
  controlsContainer.appendChild(row2);

  checkboxesY.parentNode.insertBefore(controlsContainer, checkboxesY);

  const onlyModeToggle = document.getElementById('onlyModeToggle');
  const lockStylesToggle = document.getElementById('lockStylesToggle');
  const btnSelectAll = document.getElementById('btnSelectAll');
  const btnSelectNone = document.getElementById('btnSelectNone');
  const chkShowEmpty = document.getElementById('chkShowEmpty');
  const masterWidthSlider = document.getElementById('masterWidthSlider');
  const masterWidthValue = document.getElementById('masterWidthValue');
  const lockWidthsToggle = document.getElementById('lockWidthsToggle');

  // ── Initial series config ──
  if (isNewFile && !state.seriesConfigLocked) {
    let k = 0;
    for (const i of visibleIndices) {
      if (i === xIndex) continue;
      if (useless(i)) continue;

      const isActive = selectedYFn(i);

      if (!state.seriesConfig[i]) state.seriesConfig[i] = {};
      const conf = state.seriesConfig[i];

      if (!conf.width) conf.width = state.seriesWidthLocked ? state.masterWidth : DEFAULT_WIDTH;
      if (state.seriesWidthLocked) conf.width = state.masterWidth;
      if (!conf.label) conf.label = names?.[i] || `${t('col_prefix')} ${originalIndices ? originalIndices[i] : i}`;

      if (isActive) {
        if (!conf.color) conf.color = palette()[k % palette().length];
        if (!conf.style) conf.style = defaultStyleFor(k);
        k++;
      }
    }
  }

  // ── Build series rows ──
  for (const i of visibleIndices) {
    const isEmpty = useless(i);
    const row = document.createElement('div');
    row.className = 'y-row';
    row.dataset.col = i;
    row.style.cssText = 'margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px dashed var(--c-border);';
    if (isEmpty) {
      row.classList.add('empty-row');
      row.style.opacity = '0.55';
    }
    // The X column is not a Y choice; the row reappears if X changes.
    if (i === xIndex) row.classList.add('x-row');

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display: flex; align-items: center; gap: 6px; font-size: 0.9rem;';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = i;
    cb.className = 'checkbox-y';
    cb.name = `y-series-${i}`;
    cb.id = `col-checkbox-${i}`;
    cb.setAttribute('aria-label', `Y-series ${i}`);
    if (isEmpty) cb.disabled = true;

    if (isNewFile) {
      cb.checked = !isEmpty && selectedYFn(i);
    } else {
      const active = onlyModeActive ? onlyChecked : normalChecked;
      cb.checked = active.includes(i);
    }

    cb.addEventListener('change', () => {
      const current = Array.from(document.querySelectorAll('.checkbox-y'))
        .filter((b) => b.checked)
        .map((b) => parseInt(b.value));
      if (onlyModeActive) onlyChecked = current;
      else normalChecked = current;
      seriesChangeCb();
    });

    topRow.appendChild(cb);

    const defaultName = `${t('col_prefix')} ${originalIndices ? originalIndices[i] : i}`;
    const nameSpan = document.createElement('span');
    nameSpan.contentEditable = 'true';
    nameSpan.style.cssText = 'cursor: text; outline: none; border-bottom: 1px dashed transparent; padding: 0 2px; min-width: 40px; flex: 0 1 auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--c-text);';
    nameSpan.className = 'y-name';
    nameSpan.textContent = state.seriesConfig[i]?.label || names?.[i] || defaultName;

    nameSpan.addEventListener('focus', () => { nameSpan.style.borderBottomColor = 'var(--c-text-3)'; });
    nameSpan.addEventListener('blur', () => {
      nameSpan.style.borderBottomColor = 'transparent';
      const newLabel = nameSpan.textContent.trim() || defaultName;
      nameSpan.textContent = newLabel;
      if (!state.seriesConfig[i]) state.seriesConfig[i] = { label: newLabel };
      else state.seriesConfig[i].label = newLabel;
      onSelectionChange();
    });
    nameSpan.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); nameSpan.blur(); }
    });

    topRow.appendChild(nameSpan);

    if (isEmpty) {
      const badge = document.createElement('span');
      badge.textContent = t(profiles[i].kind === 'empty' ? 'empty_badge' : `col_badge_${profiles[i].kind}`);
      badge.style.cssText = 'font-size: 0.7rem; color: var(--c-text-3); font-style: italic;';
      topRow.appendChild(badge);
    }

    // Swatch (only for non-X, non-empty)
    if (i !== xIndex && !isEmpty && state.seriesConfig[i]) {
      const conf = state.seriesConfig[i];
      const swatch = document.createElementNS(SVG_NS, 'svg');
      swatch.setAttribute('class', 'y-swatch-svg');
      swatch.setAttribute('data-col', i);
      swatch.setAttribute('width', '40');
      swatch.setAttribute('height', '16');
      swatch.setAttribute('viewBox', '0 0 50 16');
      swatch.setAttribute('style', 'cursor: pointer; flex-shrink: 0;');
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', '4'); line.setAttribute('y1', '8');
      line.setAttribute('x2', '46'); line.setAttribute('y2', '8');
      line.setAttribute('stroke', conf.color || '#888888');
      line.setAttribute('stroke-width', String(conf.width || state.masterWidth || DEFAULT_WIDTH));
      line.setAttribute('stroke-dasharray', dashArrayFor(conf.style));
      line.setAttribute('stroke-linecap', 'round');
      swatch.appendChild(line);
      swatch.addEventListener('click', () => {
        const panel = document.querySelector(`.y-style-panel[data-col="${i}"]`);
        if (panel) panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
      });
      topRow.appendChild(swatch);
    }

    const valSpan = document.createElement('span');
    valSpan.className = 'y-val-display';
    valSpan.dataset.col = i;
    valSpan.style.cssText = 'margin-left:auto; color: var(--c-link); font-family: monospace; font-weight: bold; font-size: 0.8rem; text-align: right; min-width: 50px;';
    topRow.appendChild(valSpan);

    row.appendChild(topRow);

    // Panel (color, style, width)
    if (i !== xIndex && !isEmpty && state.seriesConfig[i]) {
      const panel = document.createElement('div');
      panel.className = 'y-style-panel';
      panel.dataset.col = i;
      panel.style.cssText = 'display: none; flex-direction: column; gap: 4px; margin-top: 6px; padding-left: 20px; font-size: 0.8rem; color: var(--c-text-2);';

      const currentWidth = state.seriesConfig[i].width || state.masterWidth || DEFAULT_WIDTH;

      panel.innerHTML = `
        <label style="display:flex; align-items:center; gap:6px;">
          <span style="min-width:45px;">${t('style_color')}</span>
          <input type="color" class="y-color-input" data-col="${i}" value="${state.seriesConfig[i].color || '#888888'}" style="width:28px; height:22px; padding:0; border:1px solid var(--c-border-strong); border-radius:3px; cursor:pointer;">
        </label>
        <label style="display:flex; align-items:center; gap:6px;" title="${t('sample_select_help')}">
          <span style="min-width:45px;">${t('series_sample')}</span>
          <select class="y-sample-select" data-col="${i}" style="flex:1; min-width:0; padding:2px; font-size:0.8rem;"></select>
        </label>
        <label style="display:flex; align-items:center; gap:6px;">
          <span style="min-width:45px;">${t('series_style')}</span>
          <select class="y-style-select" data-col="${i}" style="flex:1; padding:2px; font-size:0.8rem;">
            <option value="solid">${'──'}</option>
            <option value="dashed">- -</option>
            <option value="dotted">··</option>
            <option value="dashdot">-·</option>
            <option value="points">${t('style_points')}</option>
            <option value="sticks">${t('style_sticks')}</option>
          </select>
        </label>
        <label style="display:flex; align-items:center; gap:6px;">
          <span style="min-width:45px;">${t('series_marker')}</span>
          <select class="y-marker-select" data-col="${i}" style="flex:1; padding:2px; font-size:0.8rem;">
            <option value="auto">${t('marker_auto')}</option>
            <option value="none">${t('marker_none')}</option>
            ${MARKER_SHAPES.map((m) => `<option value="${m}">${MARKER_GLYPHS[m]}</option>`).join('')}
          </select>
        </label>
        <label style="display:flex; align-items:center; gap:6px;" title="${t('series_errors_help')}">
          <span style="min-width:45px;">${t('series_errors')}</span>
          <select class="y-error-select" data-col="${i}" style="flex:1; min-width:0; padding:2px; font-size:0.8rem;">
            <option value="">${t('series_errors_none')}</option>
            ${Array.from({ length: numColumnas }, (_, c) => c)
              .filter((c) => c !== i && c !== xIndex && !(rawColumns && isColumnEmpty(rawColumns[c])))
              .map((c) => `<option value="${c}">± ${escapeHtml(names?.[c] || `${t('col_prefix')} ${c}`)}</option>`).join('')}
          </select>
          <select class="y-error-style" data-col="${i}" aria-label="${t('series_error_style')}" title="${t('series_error_style')}" style="flex:none; padding:2px; font-size:0.8rem;">
            <option value="bars">${t('series_error_bars')}</option>
            <option value="band">${t('series_error_band')}</option>
          </select>
        </label>
        <label style="display:flex; align-items:center; gap:6px;">
          <span style="min-width:45px;">${t('style_width')}</span>
          <input type="range" class="y-width-slider" data-col="${i}" min="${MIN_WIDTH}" max="5" step="${STEP_WIDTH}" value="${currentWidth}" style="flex:1;" ${state.seriesWidthLocked ? 'disabled' : ''}>
          <input type="number" class="y-width-value width-input" data-col="${i}" min="${MIN_WIDTH}" max="${MAX_WIDTH}" step="${STEP_WIDTH}" value="${currentWidth.toFixed(2)}" ${state.seriesWidthLocked ? 'disabled' : ''}>
        </label>
        <details class="y-more"><summary>${t('series_more')}</summary>
          <label style="display:flex; align-items:center; gap:6px;" title="${t('series_marker_size_help')}">
            <span style="min-width:45px;">${t('series_marker_size')}</span>
            <input type="number" class="y-marker-size width-input" data-col="${i}" min="0" max="40" step="0.5" placeholder="${t('legend_auto')}">
          </label>
          <label style="display:flex; align-items:center; gap:6px;" title="${t('series_join_help')}">
            <span style="min-width:45px;">${t('series_join')}</span>
            <select class="y-join-select" data-col="${i}" style="flex:1; min-width:0; padding:2px; font-size:0.8rem;">
              <option value="all">${t('series_join_all')}</option>
              <option value="runs">${t('series_join_runs')}</option>
            </select>
          </label>
          <label style="display:flex; align-items:center; gap:6px;">
            <span style="min-width:45px;">${t('series_opacity')}</span>
            <input type="number" class="y-opacity width-input" data-col="${i}" min="0" max="100" step="5" placeholder="100">
            <span>%</span>
          </label>
        </details>
      `;
      const conf0 = state.seriesConfig[i];
      const sizeIn = panel.querySelector('.y-marker-size');
      sizeIn.value = Number.isFinite(conf0.markerSize) ? String(conf0.markerSize) : '';
      sizeIn.addEventListener('change', (e) => {
        const v = e.target.value.trim();
        if (v === '' || !Number.isFinite(Number(v))) delete state.seriesConfig[i].markerSize;
        else state.seriesConfig[i].markerSize = Math.max(0, Math.min(40, Number(v)));
        onSelectionChange();
      });
      const joinSel = panel.querySelector('.y-join-select');
      joinSel.value = conf0.join === 'runs' ? 'runs' : 'all';
      joinSel.addEventListener('change', (e) => {
        if (e.target.value === 'runs') state.seriesConfig[i].join = 'runs';
        else delete state.seriesConfig[i].join;
        onSelectionChange();
      });
      const opIn = panel.querySelector('.y-opacity');
      opIn.value = Number.isFinite(conf0.opacity) ? String(Math.round(conf0.opacity * 100)) : '';
      opIn.addEventListener('change', (e) => {
        const v = e.target.value.trim();
        if (v === '' || !Number.isFinite(Number(v)) || Number(v) >= 100) delete state.seriesConfig[i].opacity;
        else state.seriesConfig[i].opacity = Math.max(0, Number(v)) / 100;
        onSelectionChange();
      });

      const styleSelect = panel.querySelector('.y-style-select');
      styleSelect.value = state.seriesConfig[i].style || 'solid';

      const markerSelect = panel.querySelector('.y-marker-select');
      markerSelect.value = state.seriesConfig[i].marker || 'auto';
      markerSelect.addEventListener('change', (e) => {
        if (e.target.value === 'auto') delete state.seriesConfig[i].marker;
        else state.seriesConfig[i].marker = e.target.value;
        updateSwatch(i);
        onSelectionChange();
      });

      const sampleSelect = panel.querySelector('.y-sample-select');
      fillSampleSelect(sampleSelect, i);
      sampleSelect.addEventListener('change', (e) => {
        const v = e.target.value;
        const conf = state.seriesConfig[i];
        if (v === '__new') {
          const s = newSample(state.project, {
            name: conf.label || `${t('col_prefix')} ${i}`, color: conf.color,
            marker: conf.marker && conf.marker !== 'auto' && conf.marker !== 'none' ? conf.marker : null,
            palette: state.defaultColors,
          });
          state.project.samples.push(s);
          conf.sample = s.id;
          window.dispatchEvent(new CustomEvent('vispectra:project'));
        } else if (v === '') delete conf.sample;
        else conf.sample = v;
        onSelectionChange();
        refreshRolePanelFromState();
      });

      const errorSelect = panel.querySelector('.y-error-select');
      errorSelect.value = Number.isInteger(state.seriesConfig[i].errorColumn) ? String(state.seriesConfig[i].errorColumn) : '';
      errorSelect.addEventListener('change', (e) => {
        if (e.target.value === '') delete state.seriesConfig[i].errorColumn;
        else state.seriesConfig[i].errorColumn = Number(e.target.value);
        refreshRolePanelFromState();
        onSelectionChange();
      });
      panel.querySelector('.y-error-style').addEventListener('change', (e) => {
        if (e.target.value === 'band') state.seriesConfig[i].errorStyle = 'band';
        else delete state.seriesConfig[i].errorStyle;
        onSelectionChange();
      });

      const colorInput = panel.querySelector('.y-color-input');
      colorInput.addEventListener('input', (e) => {
        state.seriesConfig[i].color = e.target.value;
        updateSwatch(i);
        onSelectionChange();
      });

      styleSelect.addEventListener('change', (e) => {
        state.seriesConfig[i].style = e.target.value;
        updateSwatch(i);
        onSelectionChange();
      });

      const widthSlider = panel.querySelector('.y-width-slider');
      const widthInput = panel.querySelector('.y-width-value');

      widthSlider.addEventListener('input', (e) => {
        const w = parseFloat(e.target.value);
        state.seriesConfig[i].width = w;
        if (widthInput) widthInput.value = w.toFixed(2);
        updateSwatch(i);
        onSelectionChange();
      });

      // Inline edit: type a number, blur/Enter to apply
      widthInput.addEventListener('change', (e) => {
        let w = parseFloat(e.target.value);
        w = clampWidth(w);
        e.target.value = w.toFixed(2);
        state.seriesConfig[i].width = w;
        if (widthSlider) widthSlider.value = String(w);
        updateSwatch(i);
        onSelectionChange();
      });
      widthInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
      });

      row.appendChild(panel);
    }

    checkboxesY.appendChild(row);
    if (i !== xIndex && !isEmpty && state.seriesConfig[i]) updateSwatch(i);
  }

  // ── Show-empty toggle ──
  chkShowEmpty.onchange = (e) => {
    document.querySelectorAll('.empty-row').forEach((r) => {
      r.style.display = e.target.checked && !r.classList.contains('x-row') ? '' : 'none';
    });
  };
  if (!chkShowEmpty.checked) {
    document.querySelectorAll('.empty-row').forEach((r) => { r.style.display = 'none'; });
  }
  const hideXRow = () => {
    const x = parseInt(selectX.value);
    document.querySelectorAll('#checkboxesY .y-row').forEach((r) => {
      const isX = parseInt(r.dataset.col) === x;
      r.classList.toggle('x-row', isX);
      r.style.display = isX || (r.classList.contains('empty-row') && !chkShowEmpty.checked) ? 'none' : '';
      const cb = r.querySelector('.checkbox-y');
      if (isX && cb?.checked) cb.checked = false;
    });
    const current = Array.from(document.querySelectorAll('.checkbox-y:checked')).map((b) => parseInt(b.value));
    if (onlyModeActive) onlyChecked = current;
    else normalChecked = current;
  };
  hideXRow();

  // ── Lock styles (color/style preservation) ──
  lockStylesToggle.checked = state.seriesConfigLocked;
  lockStylesToggle.onchange = (e) => {
    state.seriesConfigLocked = e.target.checked;
    if (!state.seriesConfigLocked) {
      const activeY = Array.from(document.querySelectorAll('.checkbox-y:checked')).map((cb) => parseInt(cb.value));
      recompactSeriesConfig(rawColumns, activeY);
      refreshRolePanelFromState();
    }
    onSelectionChange();
  };

  // ── Master width slider + inline input ──
  const applyMasterWidth = (w) => {
    w = clampWidth(w);
    state.masterWidth = w;
    if (masterWidthValue) masterWidthValue.value = w.toFixed(2);
    if (masterWidthSlider) masterWidthSlider.value = String(w);
    if (state.seriesWidthLocked) {
      const activeY = Array.from(document.querySelectorAll('.checkbox-y:checked')).map((cb) => parseInt(cb.value));
      for (const i of activeY) {
        if (state.seriesConfig[i]) {
          state.seriesConfig[i].width = w;
          updateSwatch(i);
          const slider = document.querySelector(`.y-width-slider[data-col="${i}"]`);
          if (slider) slider.value = String(w);
          const vEl = document.querySelector(`.y-width-value[data-col="${i}"]`);
          if (vEl) vEl.value = w.toFixed(2);
        }
      }
    }
  };

  masterWidthSlider.addEventListener('input', (e) => {
    applyMasterWidth(parseFloat(e.target.value));
  });
  masterWidthSlider.addEventListener('change', () => {
    onSelectionChange();
  });

  masterWidthValue.addEventListener('change', (e) => {
    const w = parseFloat(e.target.value);
    applyMasterWidth(w);
    onSelectionChange();
  });
  masterWidthValue.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
  });

  // ── Lock widths toggle ──
  lockWidthsToggle.onchange = (e) => {
    state.seriesWidthLocked = e.target.checked;
    if (state.seriesWidthLocked) {
      const activeY = Array.from(document.querySelectorAll('.checkbox-y:checked')).map((cb) => parseInt(cb.value));
      for (const i of activeY) {
        if (state.seriesConfig[i]) {
          state.seriesConfig[i].width = state.masterWidth;
          updateSwatch(i);
        }
      }
    }
    document.querySelectorAll('.y-width-slider').forEach((slider) => {
      slider.disabled = state.seriesWidthLocked;
      slider.style.opacity = state.seriesWidthLocked ? '0.4' : '1';
      const i = parseInt(slider.dataset.col);
      if (state.seriesConfig[i]) slider.value = String(state.seriesConfig[i].width || state.masterWidth || DEFAULT_WIDTH);
    });
    document.querySelectorAll('.y-width-value').forEach((vEl) => {
      const i = parseInt(vEl.dataset.col);
      vEl.disabled = state.seriesWidthLocked;
      if (state.seriesConfig[i]) vEl.value = (state.seriesConfig[i].width || state.masterWidth || DEFAULT_WIDTH).toFixed(2);
    });
    masterWidthSlider.disabled = !state.seriesWidthLocked;
    masterWidthSlider.style.opacity = state.seriesWidthLocked ? '1' : '0.4';
    masterWidthValue.disabled = !state.seriesWidthLocked;
    onSelectionChange();
  };

  // Initial state for master controls
  masterWidthSlider.disabled = !state.seriesWidthLocked;
  masterWidthSlider.style.opacity = state.seriesWidthLocked ? '1' : '0.4';
  masterWidthValue.disabled = !state.seriesWidthLocked;

  // ── Only Mode ──
  onlyModeToggle.checked = onlyModeActive;
  onlyModeToggle.onchange = (e) => {
    const boxes = Array.from(document.querySelectorAll('.checkbox-y'));
    if (e.target.checked) {
      normalChecked = boxes.filter((cb) => cb.checked).map((cb) => parseInt(cb.value));
      onlyModeActive = true;
      boxes.forEach((cb) => { cb.checked = onlyChecked.includes(parseInt(cb.value)); });
    } else {
      onlyChecked = boxes.filter((cb) => cb.checked).map((cb) => parseInt(cb.value));
      onlyModeActive = false;
      boxes.forEach((cb) => { cb.checked = normalChecked.includes(parseInt(cb.value)); });
    }
    seriesChangeCb();
  };

  // ── Bulk buttons ──
  btnSelectAll.onclick = () => {
    const boxes = Array.from(document.querySelectorAll('#checkboxesY .y-row:not(.x-row) .checkbox-y:not(:disabled)'));
    boxes.forEach((cb) => { cb.checked = true; });
    if (onlyModeActive) onlyChecked = boxes.map((cb) => parseInt(cb.value));
    else normalChecked = boxes.map((cb) => parseInt(cb.value));
    seriesChangeCb();
  };
  btnSelectNone.onclick = () => {
    const boxes = Array.from(document.querySelectorAll('.checkbox-y'));
    boxes.forEach((cb) => { cb.checked = false; });
    if (onlyModeActive) onlyChecked = [];
    else normalChecked = [];
    seriesChangeCb();
  };

  if (isNewFile) {
    const boxes = Array.from(document.querySelectorAll('.checkbox-y'));
    normalChecked = boxes.filter((cb) => cb.checked).map((cb) => parseInt(cb.value));
    onlyChecked = [];
  }

  selectX.onchange = () => { hideXRow(); onSelectionChange(); };
}
