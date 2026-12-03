import { t, setLanguage, getLanguage, translateDOM, availableLanguages } from './i18n.js';
import { deduplicateColumns } from './services/columns.js';
import { applyPipelineDetailed } from './services/pipeline.js';
import { exportarCSV, exportarPlot } from './services/export.js';
import { openDisambiguationModal } from './ui/disambiguationModal.js';
import { openColumnsModal } from './ui/columnsModal.js';
import { prepararRolePanel, recompactSeriesConfig, refreshRolePanelFromState, defaultLabelNumber } from './ui/rolePanel.js';
import { getOperation, createSpectrum } from './science/index.js';

const isNum = (v) => v !== null && v !== '' && Number.isFinite(v);
import { initSciencePanel, changesYScale } from './ui/sciencePanel.js';
import { initResultsPanel, unitSymbol } from './ui/resultsPanel.js';
import { initSeriesTimesPanel, seriesOptions } from './ui/seriesTimesPanel.js';
import { initBatchPanel } from './ui/batchPanel.js';
import { guessColumnTimes, guessColumnNames } from './services/seriesTimes.js';
import { initAxesPanel } from './ui/axesPanel.js';
import { initFramePanel } from './ui/framePanel.js';
import { initConfigPanel } from './ui/configPanel.js';
import { initRangePanel } from './ui/rangePanel.js';
import { initAppearancePanel } from './ui/appearancePanel.js';
import { state, resetView, resetAxis, clearPin } from './plot/state.js';
import { initAboutPanel } from './ui/aboutPanel.js';
import { initThemeSelector } from './ui/theme.js';
import { initModes, currentMode } from './ui/modes.js';

const LANG_KEY = 'vispectra.lang';
let archivos = [];
let onProcesar = null;
let onGraficar = null;
let columnasGlobales = null;
let currentOriginalIndices = null;
let currentNames = null; // { tableColumn: name } from the file header

function bindCollapsiblePanel(checkboxId, panelId) {
  const checkbox = document.getElementById(checkboxId);
  const panel = document.getElementById(panelId);
  if (!checkbox || !panel) return;
  checkbox.addEventListener('change', (e) => {
    panel.style.display = e.target.checked ? 'block' : 'none';
    if (e.target.checked) {
      requestAnimationFrame(() => panel.scrollIntoView({ behavior: 'smooth', block: 'end' }));
    }
  });
}

export function initUI(procesarFn, graficarFn) {
  onProcesar = procesarFn;
  onGraficar = graficarFn;

  const zona = document.getElementById('zonaDrop');
  const input = document.getElementById('entradaArchivos');
  const botonProcesar = document.getElementById('botonProcesar');
  const botonExportCsvRaw = document.getElementById('botonExportCsvRaw');
  const botonGraficar = document.getElementById('botonGraficar');
  const botonExportar = document.getElementById('botonExportar');
  const botonExportCsvProcessed = document.getElementById('botonExportCsvProcessed');
  const selectFormat = document.getElementById('selectFormat');
  const exportTransparent = document.getElementById('exportTransparent');
  const exportTransparentLabel = document.getElementById('exportTransparentLabel');
  const salida = document.getElementById('salida');
  const rolePanel = document.getElementById('rolePanel');
  const toggleAutoPlot = document.getElementById('toggleAutoPlot');
  const langSelector = document.getElementById('langSelector');

  if (!zona || !input || !botonProcesar) return;

  // ── File status: one line in the top bar, details in its tooltip ──
  // Kept as i18n keys so a language change re-renders it.
  let status = { key: 'status_waiting', params: {}, detail: null, kind: '' };
  const renderStatus = () => {
    salida.textContent = t(status.key, status.params);
    salida.title = status.detail ? t(status.detail.key, status.detail.params) + (status.detail.extra || '') : '';
    salida.dataset.kind = status.kind;
  };
  const setStatus = (key, params = {}, { detail = null, kind = '' } = {}) => {
    status = { key, params, detail, kind };
    renderStatus();
  };
  renderStatus();

  const getActiveYIndices = () => {
    return Array.from(document.querySelectorAll('.checkbox-y:checked'))
      .map(cb => parseInt(cb.value))
      .filter(i => {
        const col = columnasGlobales?.[i];
        if (!col) return false;
        for (let k = 0; k < col.length; k++) {
          if (col[k] !== null && col[k] !== undefined) return true;
        }
        return false;
      });
  };

  const onSelectionChange = () => {
    if (toggleAutoPlot && toggleAutoPlot.checked) actualizarGrafico();
  };

  // Scientific processing panel (units, pipeline steps, diagnostics).
  const science = initSciencePanel({
    onChange: onSelectionChange,
    onSelect: (i) => onStepSelected(i),
    // A normalization, baseline, derivative or conversion changes the y
    // scale: a zoomed y range would hide the curve, so y goes back to
    // automatic (x stays).
    onAdd: (step) => { if (changesYScale(step.type)) resetAxis('y'); },
    // Input of step i (the steps before it, enabled ones) for the first
    // active series: what a suggestion is computed on.
    getStepInput: (i) => {
      if (!columnasGlobales) return null;
      const sx = document.getElementById('selectX');
      const xi = sx ? parseInt(sx.value) : 0;
      const y = getActiveYIndices().find((k) => k !== xi);
      if (y === undefined) return null;
      const r = applyPipelineDetailed(columnasGlobales, xi, [y], state.science.pipeline.slice(0, i), scienceOptions());
      const pts = r.columns[xi].map((v, k) => [Number(v), r.columns[y][k]])
        .filter(([a, b]) => isNum(a) && b !== null && b !== undefined && isNum(Number(b)));
      if (pts.length < 5) return null;
      return createSpectrum({ x: pts.map((p) => p[0]), y: pts.map((p) => Number(p[1])), xUnit: r.units.xUnit, yQuantity: r.units.yQuantity });
    },
  });
  const resultsPanel = initResultsPanel();
  const seriesLabel = (i) => state.seriesConfig[i]?.label || `${t('col_prefix')} ${i}`;
  const scienceOptions = () => ({
    xUnit: state.science.xUnit, yQuantity: state.science.yQuantity,
    series: seriesOptions(getActiveYIndices(), seriesLabel),
  });
  // Series results (kinetics, SVD…) belong to all spectra, not one column.
  const resultLabel = (i) => (i === null || i === undefined ? t('sci.ui.whole_series') : seriesLabel(i));
  const timesPanel = initSeriesTimesPanel({
    getColumns: () => {
      const sx = document.getElementById('selectX');
      const xi = sx ? parseInt(sx.value) : -1;
      return columnasGlobales ? getActiveYIndices().filter((i) => i !== xi).map((index) => ({ index, label: seriesLabel(index) })) : [];
    },
    onChange: () => { if (toggleAutoPlot && toggleAutoPlot.checked) actualizarGrafico(); },
  });

  // ── Batch: the current treatment on many files ──
  const batch = initBatchPanel({
    compile: (file, options) => onProcesar(file, options),
    getContext: () => {
      const sx = document.getElementById('selectX');
      return {
        pipeline: state.science.pipeline,
        units: { xUnit: state.science.xUnit, yQuantity: state.science.yQuantity },
        columns: columnasGlobales ? { x: sx ? parseInt(sx.value) : 0, y: getActiveYIndices() } : {},
        concUnit: state.science.concUnit,
      };
    },
    // A series built from many files opens in the workbench like a file:
    // one column per file, named after it, with its time / C.
    onOpenSeries: (series, { name }) => {
      const cols = series.rawColumns;
      columnasGlobales = cols;
      currentOriginalIndices = cols.map((_, i) => i);
      currentNames = { ...series.labels };
      if (state.science.xUnit && state.science.xUnit !== 'unknown') currentNames[0] = t(`sci.unit.${state.science.xUnit}`);
      timesPanel.setSuggestion(null);
      resetView();
      state.columnConfig = { ...(state.columnConfig || {}), x: 0, discard: [], selectedY: null };
      prepararRolePanel(cols.length, currentOriginalIndices, true, onSelectionChange, cols, onSeriesToggle, currentNames);
      for (const [i, v] of Object.entries(series.times || {})) { if (state.seriesConfig[i]) state.seriesConfig[i].time = v; }
      for (const [i, v] of Object.entries(series.conc || {})) { if (state.seriesConfig[i]) state.seriesConfig[i].conc = v; }
      state.science.timeUnit = series.timeUnit || state.science.timeUnit;
      setStatus('status_loaded', { name, cols: cols.length, rows: cols[0].length }, { kind: 'ok' });
      if (rolePanel) rolePanel.style.display = 'flex';
      document.body.classList.add('has-data');
      fitPlot();
      actualizarGrafico();
    },
  });

  // ── Inspector (right pane): tabs "Step" | "Results" ──
  const inspector = document.getElementById('inspector');
  const showTab = (name) => {
    if (!inspector) return;
    inspector.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    inspector.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== name; });
  };
  inspector?.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  showTab('step');
  // A transform has nothing to show under "Results": open its parameters.
  function onStepSelected(i) {
    const step = i === null ? null : state.science.pipeline[i];
    if (step && getOperation(step.type)?.kind !== 'analyze') showTab('step');
  }

  // ── Plot fills the center pane, keeping the frame's proportions ──
  const stage = document.getElementById('plotStage');
  const plotWrapper = document.getElementById('plotWrapper');
  const fitsWindow = window.matchMedia('(min-width: 1100px)');
  // Returns true when the plot must be redrawn (new size).
  function fitPlot() {
    if (!stage || !plotWrapper) return false;
    const [w0, h0] = (plotWrapper.style.aspectRatio || '8 / 5').split('/').map(Number);
    const total = { w: w0 > 0 ? w0 : 800, h: h0 > 0 ? h0 : 500 };
    // The range panel sits under the plot inside the stage.
    const range = document.getElementById('rangePanel');
    const freeW = stage.clientWidth;
    const freeH = stage.clientHeight - (range && stage.contains(range) ? range.offsetHeight + 8 : 0);
    if (freeW < 50) return false;

    if (state.frame.fit) {
      // The frame takes the pane's size (minus what the legend adds), so
      // the figure fills it at 1:1 and fonts keep their real size.
      const extraW = Math.max(0, total.w - state.frame.width);
      const extraH = Math.max(0, total.h - state.frame.height);
      const clamp = (v) => Math.max(200, Math.min(3000, Math.round(v)));
      const width = clamp(freeW - extraW);
      const height = fitsWindow.matches ? clamp(freeH - extraH) : clamp(width / 1.6);
      plotWrapper.style.width = `${Math.min(freeW, width + extraW)}px`;
      if (width === state.frame.width && height === state.frame.height) return false;
      state.frame.width = width;
      state.frame.height = height;
      document.getElementById('framePanel')?.dispatchEvent(new Event('vispectra:frame'));
      return true;
    }
    const ratio = total.w / total.h;
    const width = Math.floor(fitsWindow.matches ? Math.min(freeW, freeH * ratio) : freeW);
    const before = plotWrapper.getBoundingClientRect().width;
    plotWrapper.style.width = `${Math.max(200, width)}px`;
    return Math.abs(before - Math.max(200, width)) > 1;
  }
  if (stage && 'ResizeObserver' in window) {
    let pending = null;
    new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => { if (fitPlot() && columnasGlobales) actualizarGrafico(); });
    }).observe(stage);
  }

  const onSeriesToggle = () => {
    const active = getActiveYIndices();
    state.columnConfig.selectedY = active;

    if (!state.seriesConfigLocked && columnasGlobales) {
      recompactSeriesConfig(columnasGlobales, active);
    }

    // Always sync widths when width is locked (independent of style lock)
    if (state.seriesWidthLocked) {
      for (const i of active) {
        if (state.seriesConfig[i]) {
          state.seriesConfig[i].width = state.masterWidth;
        }
      }
    }

    refreshRolePanelFromState();
    onSelectionChange();
  };

  // ── Init panels ──
  if (document.getElementById('toggleAxesPanel')) initAxesPanel(() => actualizarGrafico());
  // A publication template changes the frame, the sizes (appearance
  // panel) and the curve widths (series panel): refresh them all.
  const frameOptions = {
    onTemplate: () => {
      initFramePanel(() => actualizarGrafico(), frameOptions);
      if (document.getElementById('toggleAppearancePanel')) initAppearancePanel(() => actualizarGrafico());
      refreshRolePanelFromState();
      fitPlot();
      actualizarGrafico();
    },
  };
  if (document.getElementById('toggleFramePanel')) initFramePanel(() => actualizarGrafico(), frameOptions);
  if (document.getElementById('toggleConfigPanel')) {
    initConfigPanel(() => {
      refreshRolePanelFromState();
      science.render();
      actualizarGrafico();
    });
  }
  if (document.getElementById('rangePanel')) initRangePanel(() => actualizarGrafico());
  if (document.getElementById('toggleAppearancePanel')) {
    initAppearancePanel(() => actualizarGrafico());
  }
  // Init about panel (citation badges + modal)
  initAboutPanel();
  bindCollapsiblePanel('toggleAxesPanel', 'axesPanel');
  bindCollapsiblePanel('toggleFramePanel', 'framePanel');
  bindCollapsiblePanel('toggleConfigPanel', 'configPanel');
  bindCollapsiblePanel('toggleAppearancePanel', 'appearancePanel');
  bindCollapsiblePanel('toggleXYPanel', 'xyPanel');

  // ── Export options: enable/disable "Transparent" per format ──
  const updateTransparentState = () => {
    if (!selectFormat || !exportTransparent) return;
    const fmt = selectFormat.value;
    const supportsTransparency = (fmt === 'svg' || fmt === 'png');
    exportTransparent.disabled = !supportsTransparency;
    if (exportTransparentLabel) {
      exportTransparentLabel.classList.toggle('disabled', !supportsTransparency);
    }
  };
  if (selectFormat && exportTransparent) {
    selectFormat.addEventListener('change', updateTransparentState);
    updateTransparentState();
  }

  // ── Language ──
  if (langSelector) {
    langSelector.addEventListener('change', (e) => {
      setLanguage(e.target.value);
      try { localStorage.setItem(LANG_KEY, e.target.value); } catch { /* private mode */ }
      translateDOM();
      renderStatus();
      batch.render();
      initAxesPanel(() => actualizarGrafico());
      initFramePanel(() => actualizarGrafico(), frameOptions);
      initConfigPanel(() => { refreshRolePanelFromState(); science.render(); actualizarGrafico(); });
      initRangePanel(() => actualizarGrafico());
      initAppearancePanel(() => actualizarGrafico());

      science.render();
      if (columnasGlobales) {
        // Rebuilding the panel for the new language must not lose the
        // user's X/Y selection or series styles.
        const savedColumnConfig = state.columnConfig;
        const savedSeriesConfig = { ...state.seriesConfig };
        const selectX = document.getElementById('selectX');
        state.columnConfig = {
          ...(savedColumnConfig || {}),
          x: selectX ? parseInt(selectX.value) : savedColumnConfig?.x,
          selectedY: Array.from(document.querySelectorAll('.checkbox-y:checked')).map((cb) => parseInt(cb.value)),
        };
        prepararRolePanel(columnasGlobales.length, currentOriginalIndices, false, onSelectionChange, columnasGlobales, onSeriesToggle, currentNames);
        // Automatic names ("Column 3") follow the language; real ones stay.
        for (const conf of Object.values(savedSeriesConfig)) {
          const d = conf && defaultLabelNumber(conf.label);
          if (d) conf.label = `${t('col_prefix')} ${d.number}`;
        }
        state.seriesConfig = savedSeriesConfig;
        refreshRolePanelFromState();
        state.columnConfig = savedColumnConfig;
        actualizarGrafico();
      }
    });
  }

  // ── Work modes: Analysis | Figure ──
  initModes({ onChange: () => actualizarGrafico() });

  // ── Pinned point: "÷ Normalize here / 0 Zero here" next to it ──
  initPinActions(science, () => actualizarGrafico());

  // ── Theme: the last one chosen, else the system's ──
  initThemeSelector(document.getElementById('themeSelector'));

  // ── Language: the last one chosen, else the browser's ──
  if (langSelector) {
    let lang = null;
    try { lang = localStorage.getItem(LANG_KEY); } catch { /* private mode */ }
    lang = lang || (navigator.language || '').slice(0, 2).toLowerCase();
    // Compare with the language in use, not with the <select>: browsers
    // restore a form's selection on reload, so the selector could say ES
    // while the page is in English (and picking ES again does nothing).
    if (!availableLanguages().includes(lang)) lang = getLanguage();
    langSelector.value = lang;
    if (lang !== getLanguage()) langSelector.dispatchEvent(new Event('change'));
  }

  // ── Open: button, empty-state click, or drop anywhere on the page ──
  const openPicker = () => input.click();
  document.getElementById('btnOpen')?.addEventListener('click', openPicker);
  zona.addEventListener('click', openPicker);
  const takeFiles = (files) => {
    archivos = Array.from(files || []);
    if (!archivos.length) return setStatus('status_waiting');
    setStatus('status_files_ready', { n: archivos.length });
    procesar();
  };
  input.addEventListener('change', (e) => {
    takeFiles(e.target.files);
    input.value = '';
  });
  let dragDepth = 0;
  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    document.body.classList.add('is-dragging');
  });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) document.body.classList.remove('is-dragging');
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('is-dragging');
    takeFiles(e.dataTransfer.files);
  });

  // ── Process (automatic when a file arrives; the button re-runs it) ──
  botonProcesar.addEventListener('click', () => procesar());
  async function procesar() {
    if (archivos.length === 0) return setStatus('status_waiting');
    const name = archivos[0].name;
    setStatus('status_processing');

    try {
      let result = await onProcesar(archivos[0], {});

      if (result && result.status === 'needs_disambiguation') {
        const resolutions = await openDisambiguationModal(result.ambiguities);
        if (!resolutions) return setStatus('status_failed', { name }, { kind: 'error' });
        setStatus('status_processing');
        result = await onProcesar(archivos[0], { resolutions });
      }

      if (!result || result.status === 'failed') {
        const codes = (result?.diagnostics || []).filter((d) => d.severity === 'error').slice(0, 5).map((d) => d.code);
        return setStatus('status_failed', { name }, {
          kind: 'error',
          detail: codes.length ? { key: 'status_failed', params: { name }, extra: `\n${codes.join('\n')}` } : null,
        });
      }

      if (result.status === 'ok' || result.status === 'partial') {
        const { unique, originalIndices } = deduplicateColumns(result.columns);
        let autoSelect = false;
        let finalColumns = unique;
        let finalIndices = originalIndices;

        if (unique.length < result.columns.length) {
          const shouldCollapse = await openColumnsModal(
            result.columns.length - unique.length,
            unique.length,
            result.columns.length
          );
          if (shouldCollapse) {
            autoSelect = true;
          } else {
            finalColumns = result.columns;
            finalIndices = result.columns.map((_, i) => i);
          }
        }

        columnasGlobales = finalColumns;
        currentOriginalIndices = finalIndices;
        // Times written in the header (t_0, t_5s, 2 min…): a suggestion.
        // Sample names in the header become the series names.
        timesPanel.setSuggestion(guessColumnTimes(result.preamble || [], finalIndices));
        currentNames = guessColumnNames(result.preamble || [], finalIndices);
        resetView();

        setStatus('status_loaded', { name, cols: finalColumns.length, rows: result.totalRows }, {
          kind: result.status === 'ok' ? 'ok' : 'warn',
          detail: {
            key: 'status_loaded_detail',
            params: { status: result.status, cols: finalColumns.length, from: result.columns.length, rows: result.totalRows, failed: result.failedRows },
          },
        });

        prepararRolePanel(finalColumns.length, finalIndices, autoSelect, onSelectionChange, finalColumns, onSeriesToggle, currentNames);

        if (rolePanel) rolePanel.style.display = 'flex';
        document.body.classList.add('has-data');
        fitPlot();
        if (toggleAutoPlot && toggleAutoPlot.checked) actualizarGrafico();
      }
    } catch (err) {
      console.error(err);
      setStatus('status_error', { message: err.message }, { kind: 'error' });
    }
  }

  if (toggleAutoPlot) {
    toggleAutoPlot.addEventListener('change', (e) => {
      if (botonGraficar) botonGraficar.style.display = e.target.checked ? 'none' : 'block';
      if (e.target.checked) actualizarGrafico();
    });
  }

  // Manual "Update Plot" button (visible only when auto-plot is off)
  if (botonGraficar) {
    botonGraficar.addEventListener('click', () => actualizarGrafico());
  }

  if (botonExportar) {
    botonExportar.addEventListener('click', async () => {
      const prevStatus = status;
      botonExportar.disabled = true;
      setStatus('export_preparing');

      // A frame that follows the window exports at its export size, not at
      // whatever size the window happens to have; it follows again after.
      const fitted = state.frame.fit ? { width: state.frame.width, height: state.frame.height } : null;
      try {
        if (fitted) {
          state.frame.fit = false;
          state.frame.width = state.frame.exportWidth || 800;
          state.frame.height = state.frame.exportHeight || 500;
        }
        state.exportMode = true;
        actualizarGrafico();
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

        setStatus('export_exporting');
        const svg = document.getElementById('spectrumSvg');
        const transparent = !!(exportTransparent && exportTransparent.checked);
        await exportarPlot(svg, selectFormat.value, { transparent });
        status = prevStatus;
        renderStatus();
      } catch (err) {
        console.error('Export failed:', err);
        setStatus('status_error', { message: `${t('export_failed')}: ${err.message}` }, { kind: 'error' });
      } finally {
        botonExportar.disabled = false;
        state.exportMode = false;
        if (fitted) {
          state.frame.fit = true;
          state.frame.width = fitted.width;
          state.frame.height = fitted.height;
          fitPlot();
        }
        actualizarGrafico();
      }
    });
  }

  if (botonExportCsvRaw) {
    botonExportCsvRaw.addEventListener('click', () => {
      const selectX = document.getElementById('selectX');
      if (!selectX) return;
      const xIndex = parseInt(selectX.value);
      exportarCSV(columnasGlobales, xIndex, getActiveYIndices(), state.science.pipeline, false, scienceOptions());
    });
  }

  if (botonExportCsvProcessed) {
    botonExportCsvProcessed.addEventListener('click', () => {
      const selectX = document.getElementById('selectX');
      if (!selectX) return;
      const xIndex = parseInt(selectX.value);
      exportarCSV(columnasGlobales, xIndex, getActiveYIndices(), state.science.pipeline, true, scienceOptions());
    });
  }

  function actualizarGrafico() {
    if (!columnasGlobales) return;
    const selectX = document.getElementById('selectX');
    if (!selectX) return;
    const xIndex = parseInt(selectX.value);
    const yIndices = getActiveYIndices();

    science.setXValues(columnasGlobales[xIndex]);

    // The whole pipeline always runs (diagnostics, analysis results).
    // Preview (👁) of step k plots that step's *input* with the curves
    // it produced (baseline, fit components, peak marks…).
    const steps = state.science.pipeline;
    const k = state.science.preview;
    // The Figure mode always shows the final result.
    const previewing = currentMode() === 'analysis' && Number.isInteger(k) && steps[k] && steps[k].enabled !== false;
    const full = applyPipelineDetailed(columnasGlobales, xIndex, yIndices, steps, scienceOptions());
    const shown = previewing
      ? applyPipelineDetailed(columnasGlobales, xIndex, yIndices, steps.slice(0, k), scienceOptions())
      : full;
    const columns = shown.columns;
    // Axis titles the user has not written come from the data units,
    // in the current language ("Wavelength (nm)", "Absorbance").
    const u = shown.units || {};
    state.axisDefaults = {
      x: u.xUnit && u.xUnit !== 'unknown' ? t(`sci.unit.${u.xUnit}`) : null,
      y: u.yQuantity && u.yQuantity !== 'unknown' ? t(`sci.qty.${u.yQuantity}`) : null,
    };
    const overlays = previewing ? full.overlays.filter((o) => o.step === k) : [];

    science.setDiagnostics(full.diagnostics);
    science.setResults(full.results);
    science.setOutputUnits(previewing ? null : full.units);
    resultsPanel.setResults(full.results, { columnLabel: resultLabel, step: science.selected() });
    timesPanel.render();
    const count = document.getElementById('resultsCount');
    if (count) count.textContent = full.results.length ? String(new Set(full.results.map((r) => r.step)).size) : '';

    // Overlays become extra plotted columns, styled from their parent series.
    const plotColumns = [...columns];
    const plotY = [...yIndices];
    state.overlayConfig = {};
    for (const o of overlays) {
      const index = plotColumns.length;
      plotColumns.push(o.values);
      plotY.push(index);
      const parent = state.seriesConfig[o.column] || {};
      state.overlayConfig[index] = {
        color: parent.color || '#888888',
        style: o.marker ? 'markers' : (OVERLAY_STYLE[o.name] || 'dashed'),
        width: parent.width || 1,
        label: t(`sci.overlay.${o.name}`, { series: seriesLabel(o.column), index: o.index ?? '' }),
      };
      // Marked points (peaks, shoulders, onsets) carry their position as a
      // label, and share one legend entry per step and kind.
      if (o.marker) {
        state.overlayConfig[index].pointLabels = true;
        state.overlayConfig[index].labelUnit = u.xUnit && u.xUnit !== 'unknown' ? unitSymbol(u.xUnit) : '';
        const same = overlays.filter((q) => q.marker && q.step === o.step && q.name === o.name).length;
        if (same > 1) {
          state.overlayConfig[index].legendGroup = `${o.step}:${o.name}:markers`;
          state.overlayConfig[index].legendGroupLabel = t('sci.overlay.markers_group', { name: t(`sci.overlay_kind.${o.name}`), n: same });
        }
      }
      // The bands of one fit share a single legend entry.
      if (o.name === 'fit_component') {
        state.overlayConfig[index].legendGroup = `${o.step}:${o.column}:${o.name}`;
        state.overlayConfig[index].legendGroupLabel = t('sci.overlay.fit_components', {
          series: seriesLabel(o.column), n: overlays.filter((q) => q.name === o.name && q.column === o.column).length,
        });
      }
    }
    onGraficar(plotColumns, xIndex, plotY);
    // The frame's proportions may have changed (legend, frame preset):
    // refit, and redraw once at the new size so the canvas stays sharp.
    // Twice at most: the legend's width depends on the plot's height.
    for (let pass = 0; pass < 2 && fitPlot(); pass++) onGraficar(plotColumns, xIndex, plotY);
  }
}

/** Line style of curves drawn by pipeline steps (markers are separate). */
const OVERLAY_STYLE = {
  baseline: 'dashed',
  fit_total: 'dotted',
  fit_component: 'dashed',
  fit_baseline: 'dashdot',
  tangent: 'dashed',
  edge_baseline: 'dashdot',
  sticks_spectrum: 'dashdot',
};

/**
 * A small bar on the plot at the pinned point (click on the plot) with
 * the two operations that use an x: normalize there and zero there. The
 * pinned x also fills the x field of the "Normalize Y" strip.
 */
function initPinActions(science, redraw) {
  const svg = document.getElementById('spectrumSvg');
  const wrapper = document.getElementById('plotWrapper');
  if (!svg || !wrapper) return;
  const bar = document.createElement('div');
  bar.className = 'pin-actions';
  bar.hidden = true;
  wrapper.append(bar);
  // Clicks on the bar must not reach the plot (pin / zoom).
  bar.addEventListener('mousedown', (e) => e.stopPropagation());

  let pinnedX = null;
  const fmt = (x) => String(Number(x.toPrecision(6)));
  const button = (text, title, onClick, className = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    if (className) b.className = className;
    b.addEventListener('click', onClick);
    return b;
  };
  const unpin = () => {
    clearPin();
    bar.hidden = true;
    redraw();
  };

  svg.addEventListener('plotpin', (e) => {
    const d = e.detail;
    if (!d) { bar.hidden = true; pinnedX = null; return; }
    pinnedX = d.x;
    science.setQuickX(d.x);
    const label = document.createElement('span');
    label.className = 'pin-actions__x';
    label.textContent = `x = ${fmt(d.x)}`;
    bar.replaceChildren(
      label,
      button(t('sci.quick.here_norm'), `${t('sci.op.normalize.at')}. ${t('sci.op.normalize.at.help')}`, () => science.addStep('normalize.at', pinnedX)),
      button(t('sci.quick.here_zero'), `${t('sci.op.baseline.offset')}. ${t('sci.op.baseline.offset.help')}`, () => science.addStep('baseline.offset', pinnedX)),
      button('×', t('sci.quick.unpin'), unpin, 'pin-actions__close'),
    );
    bar.hidden = false;
    // Centered on the crosshair, kept inside the figure.
    const w = wrapper.clientWidth, h = wrapper.clientHeight;
    const bw = bar.offsetWidth;
    const left = Math.max(4, Math.min(w - bw - 4, d.left * w - bw / 2));
    bar.style.left = `${left}px`;
    bar.style.top = `${Math.min(h - bar.offsetHeight - 4, d.top * h)}px`;
  });
}
