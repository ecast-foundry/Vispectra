import { readDiagText } from './services/readDiag.js';
import { t, hasTranslation, setLanguage, getLanguage, translateDOM, availableLanguages, localeTable } from './i18n.js';
import { icon, installIconSprite } from './ui/icons.js';
import { deduplicateColumns } from './services/columns.js';
import { applyPipelineDetailed } from './services/pipeline.js';
import { exportarCSV, exportarPlot, exportableCopy, exportNotice, chosenDpi } from './services/export.js';
import { RASTER_FORMATS, TRANSPARENT_FORMATS } from './services/raster.js';
import { openDisambiguationModal } from './ui/disambiguationModal.js';
import { openColumnsModal } from './ui/columnsModal.js';
import { prepararRolePanel, recompactSeriesConfig, refreshRolePanelFromState, defaultLabelNumber } from './ui/rolePanel.js';
import { getOperation, createSpectrum, looksLikeQuantityName } from './science/index.js';

const isNum = (v) => v !== null && v !== '' && Number.isFinite(v);
import { initSciencePanel, changesYScale, menuGroups } from './ui/sciencePanel.js';
import { symbolOf, stageOf, numberTable } from './ui/elements.js';
import { initCommandPalette } from './ui/commandPalette.js';
import { initResultsPanel, unitSymbol } from './ui/resultsPanel.js';
import { initSeriesTimesPanel, seriesOptions } from './ui/seriesTimesPanel.js';
import { initBatchPanel } from './ui/batchPanel.js';
import { runBatch } from './services/batch.js';
import { guessColumnTimes, guessColumnNames } from './services/seriesTimes.js';
import { detectLayouts, applyLayout, layoutQuestion, layoutChoice, layoutNames } from './services/layout.js';
import { initAxesPanel } from './ui/axesPanel.js';
import { updateStackHint, updateLogHint } from './ui/stackPanel.js';
import { renderWait, describeFiles, orderedFiles, matchExpected } from './ui/waitPanel.js';
import { renderRoutes } from './ui/routePanel.js';
import { routeFiles, configForFile, contentOf } from './services/route.js';
import { findWorkProject, projectRecipes } from './services/project.js';
import { toCompact, fromCompact } from './services/compact.js';
import { makeBundle } from './services/bundle.js';
import { parseLink, parseAppLink, sortDeposit } from './services/link.js';
import { packRecipe, packReadme, packName, packDoi, packWork, packManifest, recipeFileName, RECIPE_FILE } from './services/pack.js';
import { sha256Hex } from './services/expected.js';
import { PUBLIC_URL } from './services/qr.js';
import { askLink, openShare, initLinkPanel } from './ui/linkPanel.js';
import { makeZip } from './services/zip.js';
import { archiveKind, unpack } from './services/archive.js';
import { isExpectedName, pathOf, cleanPath } from './services/expected.js';
import { MAX_BYTES } from './services/archive.js';
import { zenodoId, zenodoApi, zenodoFilesOf, planDownloads, fetchFile, hostOf } from './services/remote.js';
import { expectedFiles } from './services/recipe.js';
import { initFramePanel } from './ui/framePanel.js';
import { scheduleFigureChecks, initFigureVision } from './ui/figureChecks.js';
import { initConfigPanel } from './ui/configPanel.js';
import { initRangePanel } from './ui/rangePanel.js';
import { initAppearancePanel } from './ui/appearancePanel.js';
import { initSamplesPanel } from './ui/samplesPanel.js';
import { initDoePanel } from './ui/doePanel.js';
import { initInfographicPanel, logoFromFile, pictureFromFile } from './ui/infographicPanel.js';
import { TEMPLATE_EXAMPLE, templateConfig } from './services/infographicTemplates.js';
import { initTryCases } from './ui/tryCasesPanel.js';
import { initAnnotationsPanel, isPictureFile } from './ui/annotationsPanel.js';
import { downloadBlob } from './util/dom.js';
import { buildSummary, buildReport, reportJSON } from './ui/summary.js';
import { reportHtml } from './ui/reportHtml.js';
import { auditForAssistant } from './services/audit.js';
import { applySamples, isProjectConfig, projectFromConfig, completeProject, projectToConfig, emptyProject, newSample } from './services/samples.js';
import { isInfographic, parseInfographic, assignFiles, panelRecipe } from './services/infographic.js';
import { panelLetter } from './services/mosaic.js';

// The project (samples and their styles) lives across files and sessions.
const PROJECT_KEY = 'vispectra.project';
function loadSavedProject() {
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (raw) state.project = completeProject(projectFromConfig(JSON.parse(raw)), state.defaultColors);
  } catch { /* private mode or a broken entry: start empty */ }
}
function saveProject() {
  try {
    localStorage.setItem(PROJECT_KEY, JSON.stringify(projectToConfig(state.project)));
  } catch { /* private mode */ }
}
import { state, resetView, resetAxis, clearPin, resetForNewFile } from './plot/state.js';
import { initAboutPanel, reportUrl } from './ui/aboutPanel.js';
import { initThemeSelector } from './ui/theme.js';
import { initModes, currentMode } from './ui/modes.js';
import { initTopbarFit } from './ui/topbarFit.js';
import { onDesktopDrop, onDesktopOpened, launchedFiles, launchedLink, isDesktop, fetchViaApp } from './desktop.js';
import { initFigureTabs, renderFigureTabs, showFigureTab } from './ui/figureTabs.js';
import { setDirectEditHooks } from './plot/directEdit.js';
import { initPhonePanel } from './ui/phonePanel.js';
import { initHelpCard, helpDocShown } from './ui/helpCard.js';
import { initAuditPanel } from './ui/auditPanel.js';
import { readingOf } from './services/audit.js';
import { flattenResults, resultTables, pagePictureNames } from './services/page.js';
import { observeTexFields } from './ui/texToolbar.js';
import { loadChem } from './chem/structures.js';
import { createHistory, historySnapshot } from './ui/history.js';
import { applyConfigPatch } from './plot/state.js';
import { plotTable, errorColumns } from './plot/plotTable.js';
import { stateToConfig, configToStatePatch } from './services/config.js';
import { parseYAML, stringifyYAML } from './services/yaml.js';
import { validateRecipe } from './services/recipeSchema.js';
import {
  isRecipe, recipeFromConfig, resolveColumns, yFromAnswer, relabel, resolveFocus, resolveHighlight,
  highlightFromAnswer, highlightStyles, checkExpect, exportPlan, stateToRecipe,
} from './services/recipe.js';
import { askQuestions } from './ui/askModal.js';

const LANG_KEY = 'vispectra.lang';
let archivos = [];
// A file that arrives starts clean (resetForNewFile); "Process" again on
// the same file keeps what was done. A saved configuration dropped with
// the files is applied after the reset.
let freshFile = false;
// Undo / redo (ui/history.js): snapshots of the config, one per burst of changes.
const history = createHistory();
let restoringHistory = false;
let snapshotTimer = null;
let onSnapshot = () => {};
let restoreSnapshot = () => {};
function scheduleSnapshot() {
  clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(() => {
    onSnapshot();
    // The live YAML (ui/configPanel.js) follows.
    window.dispatchEvent(new Event('vispectra:changed'));
  }, 450);
}
let pendingConfigPatch = null;
let onProcesar = null;
let onGraficar = null;
let columnasGlobales = null;
let currentOriginalIndices = null;
let currentNames = null; // { tableColumn: name } from the file header
let currentFileName = '';
// How the open file was read (services/audit.js readingOf), for the Record.
let currentReading = null;
// The open file's size and SHA-256 (for the report), computed after it opens.
let currentFileInfo = null;
// The recipe that is applied to every file opened (services/recipe.js):
// { recipe, source, notes: [{ key, params, severity }] }.
let activeRecipe = null;
// A recipe that lists its data, waiting for them (ui/waitPanel.js):
// { recipe, files: File[] } while some are missing.
let waiting = null;
// Many files and several recipes (ui/routePanel.js): { recipes, files,
// routes, choices, current } while its panel is open.
let routing = null;
// While "Export all" runs: where each exported figure goes (a .zip).
let exportSink = null;
// The deposit (or file) a link opened: its link and QR can be shared.
let openedFrom = null;
// True while a link (#doi=…, vispectra://) is being opened: what arrives
// with it does not export by itself without asking (ROADMAP, security).
let fromLink = false;

/**
 * A section header that opens and closes its body: a button with
 * aria-expanded (the body is `hidden` when closed). Opening scrolls the
 * body into view.
 */
function bindCollapsiblePanel(buttonId, panelId) {
  const button = document.getElementById(buttonId);
  const panel = document.getElementById(panelId);
  if (!button || !panel) return;
  const show = (open) => {
    button.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    panel.style.removeProperty('display');
  };
  show(button.getAttribute('aria-expanded') === 'true');
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    show(open);
    if (open) requestAnimationFrame(() => panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  });
}

export function initUI(procesarFn, graficarFn) {
  installIconSprite();
  initHelpCard();
  // Structures (chem/structures.js) load on first use: draw again when in.
  window.addEventListener('vispectra:chem-ready', () => { if (columnasGlobales) actualizarGrafico(); });
  // B, I, x², x₂, $ and the symbols over the fields that take rich text.
  observeTexFields(document.body);
  onProcesar = procesarFn;
  onGraficar = graficarFn;

  const zona = document.getElementById('zonaDrop');
  const input = document.getElementById('entradaArchivos');
  const botonProcesar = document.getElementById('botonProcesar');
  const botonExportCsvRaw = document.getElementById('botonExportCsvRaw');
  const botonGraficar = document.getElementById('botonGraficar');
  const botonExportar = document.getElementById('botonExportar');
  const exportReport = document.getElementById('exportReport');
  // The box by hand: the HTML report (a recipe may ask for md or json).
  exportReport?.addEventListener('change', () => { state.exportReportKind = exportReport.checked ? (state.exportReportKind || 'html') : null; });
  const botonExportCsvProcessed = document.getElementById('botonExportCsvProcessed');
  const selectFormat = document.getElementById('selectFormat');
  const exportTransparent = document.getElementById('exportTransparent');
  const exportTransparentLabel = document.getElementById('exportTransparentLabel');
  const exportDpi = document.getElementById('exportDpi');
  const exportDpiLabel = document.getElementById('exportDpiLabel');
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
    // An error: a way to tell us, the message already in the form.
    if (status.kind === 'error') {
      const link = document.createElement('a');
      link.className = 'status-report';
      link.href = reportUrl(salida.textContent);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t('bug_report_this');
      salida.append(' ', link);
    }
  };
  let statusBeforeErrors = null;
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
  let lastLinkSig = '';
  loadSavedProject();
  const samplesPanel = initSamplesPanel({
    onChange: () => { saveProject(); if (columnasGlobales) actualizarGrafico(); },
    linkedCount: (id) => getActiveYIndices().filter((i) => state.seriesConfig[i]?.linkedSample === id).length,
  });
  const doePanel = initDoePanel({ onUpdate: () => { if (columnasGlobales) actualizarGrafico(); } });
  doePanel.render();
  const annotationsPanel = initAnnotationsPanel({
    redraw: () => { if (columnasGlobales) actualizarGrafico(); },
    hasFigure: () => !!columnasGlobales,
  });

  const goToMode = (mode) => document.querySelector(`[data-mode-tab="${mode}"]`)?.click();
  const mosaicPanel = initInfographicPanel({
    share: (target) => openShare(target),
    packDialog: (make, known) => openPackDialog(make, known),
    capture: () => captureFigure(),
    // A template opened with the example of the repository, as a dropped folder.
    tryTemplate: async (tpl, texts) => {
      setStatus('tpl_loading', { name: texts.name });
      const dir = new URL(TEMPLATE_EXAMPLE.dir, document.baseURI);
      const get = async (f) => {
        const r = await fetch(new URL(f, dir));
        if (!r.ok) throw new Error(f);
        return r;
      };
      let config, files;
      try {
        config = parseYAML(await (await get(TEMPLATE_EXAMPLE.yaml)).text());
        files = await Promise.all(TEMPLATE_EXAMPLE.files.map(async (f) => new File([await (await get(f)).blob()], f,
          { type: f.endsWith('.svg') ? 'image/svg+xml' : 'text/csv' })));
      } catch (err) {
        setStatus('tpl_failed', { file: err.message }, { kind: 'error' });
        return;
      }
      await runInfographic(templateConfig(config, tpl, texts), texts.name, files);
    },
    hasFigure: () => !!columnasGlobales,
    setStatus: (key, params, opts) => setStatus(key, params, opts),
    // ✎ a panel: its file opened with its recipe, in Figure mode.
    openPanel: async (panel) => {
      const ok = await openWithRecipe(panel.file, panel.recipe, panel.fileName);
      if (ok) goToMode('figure');
      return ok;
    },
    rebuild: (panel) => buildPanel(panel.file, panel.recipe, panel.fileName),
    projectConfig: () => (state.project?.samples?.length ? projectToConfig(state.project) : null),
    goTo: goToMode,
    buildPanel: (file, recipe, source) => buildPanel(file, recipe, source),
    ensureSamples: (ids) => {
      if (!ids.length) return 0;
      const project = state.project || emptyProject();
      for (const id of ids) project.samples = [...(project.samples || []), newSample(project, { id, palette: state.defaultColors })];
      state.project = project;
      saveProject();
      samplesPanel.render();
      return ids.length;
    },
    // The first curve shown, as read (before the treatment): for the
    // comparison sheets of a batch.
    readCurve: async (file, recipe, source) => {
      if (!(await openWithRecipe(file, recipe, source))) return null;
      const xi = Number(document.getElementById('selectX')?.value) || 0;
      const [yi] = getActiveYIndices();
      if (yi === undefined || !columnasGlobales[xi] || !columnasGlobales[yi]) return null;
      return { x: columnasGlobales[xi].slice(), y: columnasGlobales[yi].slice(), xName: currentNames?.[xi] || 'x' };
    },
  });

  // A sample made from a series (its style panel).
  window.addEventListener('vispectra:project', () => { saveProject(); samplesPanel.render(); });

  const science = initSciencePanel({
    onChange: onSelectionChange,
    // The technique's usual axis titles and direction, when accepted.
    onAxisDefaults: ({ xLabel, yLabel, invertX }) => {
      const ax = state.axisConfig;
      applyConfigPatch({ axisConfig: {
        x: { ...ax.x, ...(xLabel ? { label: xLabel } : {}), ...(invertX ? { invert: true } : {}) },
        y: { ...ax.y, ...(yLabel ? { label: yLabel } : {}) },
      } });
      refreshPanels();
      actualizarGrafico();
    },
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
  // The last full run of the pipeline, for the summary (ui/summary.js).
  let lastRun = null;
  // What the report says (ui/summary.js buildReport): one model for the
  // Markdown, the HTML and the JSON.
  const reportInputs = () => {
    if (!columnasGlobales || !lastRun) return null;
    const { full, xIndex, yIndices } = lastRun;
    const recipe = stateToRecipe(stateToConfig(state), { name: activeRecipe ? recipeName(activeRecipe) : '', xName: currentNames?.[xIndex] || '' });
    // Only what the analysis needs: the columns, times and names a recipe
    // chose, the units, and the steps (not the figure's style). A time or
    // concentration unit only where a step uses it.
    const from = activeRecipe?.config || {};
    const uses = (re) => (recipe.pipeline || []).some((s) => re.test(s.type));
    const data = recipe.data ? { ...recipe.data } : null;
    if (data && !uses(/^(kinetics|series)\./)) delete data.time_unit;
    if (data && !uses(/^calibration\./)) delete data.conc_unit;
    const redo = {
      vispectra: recipe.vispectra,
      recipe: recipe.recipe,
      ...(from.columns || recipe.columns ? { columns: from.columns || recipe.columns } : {}),
      ...(from.times ? { times: from.times } : {}),
      ...(from.labels ? { labels: from.labels } : {}),
      ...(data ? { data } : {}),
      ...(recipe.pipeline ? { pipeline: recipe.pipeline } : {}),
    };
    const info = currentFileInfo && currentFileInfo.name === currentFileName ? currentFileInfo : null;
    return {
      file: currentFileName,
      ...(info ? { size: info.size, ...(info.sha256 ? { sha256: info.sha256 } : {}) } : {}),
      ...(currentReading ? { reading: currentReading } : {}),
      shape: t('summary_shape', { cols: columnasGlobales.length, rows: columnasGlobales[0]?.length || 0 }),
      recipeName: activeRecipe ? recipeName(activeRecipe) : '',
      x: Number.isInteger(xIndex) ? (currentNames?.[xIndex] || `${t('col_prefix')} ${xIndex}`) : '',
      series: yIndices.map(seriesLabel),
      units: { xUnit: state.science.xUnit, yQuantity: state.science.yQuantity },
      outUnits: full.units,
      pipeline: state.science.pipeline,
      results: full.results,
      diagnostics: full.diagnostics,
      columnLabel: resultLabel,
      recipeYaml: stringifyYAML(redo),
      date: new Date().toISOString().slice(0, 10),
    };
  };
  const summaryText = () => { const o = reportInputs(); return o ? buildSummary(o) : null; };
  /** The report as a file: html (with the figure), json (with the record) or md; null without a run. */
  const reportFile = async (kind = 'md', base = null) => {
    const o = reportInputs();
    if (!o) return null;
    base = base || (currentFileName ? currentFileName.replace(/\.[^.]+$/, '') : 'vispectra');
    if (kind === 'html') {
      const figure = await withExportFigure(async (svg) => ({ svg: new XMLSerializer().serializeToString(exportableCopy(svg)), width: state.frame.width, height: state.frame.height }));
      return { text: reportHtml(buildReport({ ...o, figure })), name: `${base}_report.html`, mime: 'text/html;charset=utf-8' };
    }
    if (kind === 'json') {
      const record = lastRun?.full?.audit ? auditForAssistant({ ...lastRun.full.audit, ...auditContext() }) : null;
      return { text: reportJSON(buildReport({ ...o, ...(record ? { record } : {}) })), name: `${base}_report.json`, mime: 'application/json' };
    }
    return { text: buildSummary(o), name: `${base}_summary.md`, mime: 'text/markdown;charset=utf-8' };
  };
  const resultsPanel = initResultsPanel({
    summary: {
      text: summaryText,
      // .md: the summary; .html: the report with its figure, to read or print to PDF; .json: for programs, with the record.
      save: async (kind = 'md') => {
        const f = await reportFile(kind);
        if (f) downloadBlob(f.text, f.name, f.mime);
      },
    },
  });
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
  // A series built from many files opens in the workbench like a file:
  // one column per file, named after it, with its time / C / T.
  function openSeriesTable(series, { name }) {
      const cols = series.rawColumns;
      columnasGlobales = cols;
      currentOriginalIndices = cols.map((_, i) => i);
      currentNames = { ...series.labels };
      if (state.science.xUnit && state.science.xUnit !== 'unknown') currentNames[0] = t(`sci.unit.${state.science.xUnit}`);
      timesPanel.setSuggestion(null);
      science.setDeclaredUnits(null);
      resetView();
      state.columnConfig = { ...(state.columnConfig || {}), x: 0, discard: [], selectedY: null };
      prepararRolePanel(cols.length, currentOriginalIndices, true, onSelectionChange, cols, onSeriesToggle, currentNames);
      for (const [i, v] of Object.entries(series.times || {})) { if (state.seriesConfig[i]) state.seriesConfig[i].time = v; }
      for (const [i, v] of Object.entries(series.conc || {})) { if (state.seriesConfig[i]) state.seriesConfig[i].conc = v; }
      for (const [i, v] of Object.entries(series.temps || {})) { if (state.seriesConfig[i]) state.seriesConfig[i].temp = v; }
      if (series.tempUnit) state.science.tempUnit = series.tempUnit;
      state.science.timeUnit = series.timeUnit || state.science.timeUnit;
      setStatus('status_loaded', { name, cols: cols.length, rows: cols[0].length }, { kind: 'ok' });
      if (rolePanel) rolePanel.style.display = 'flex';
      document.body.classList.add('has-data');
      mosaicPanel?.render();
      annotationsPanel?.render();
      fitPlot();
      actualizarGrafico();
  }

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
    onOpenSeries: (series, info) => openSeriesTable(series, info),
  });

  // ── Inspector (right pane): tabs "Step" | "Results" | "Record" ──
  const inspector = document.getElementById('inspector');
  const auditPane = document.getElementById('sciAudit');
  // What was open: the file, its columns and units (the record's head).
  const auditContext = () => (columnasGlobales ? {
      file: {
        name: currentFileName || state.exportName || null,
        rows: columnasGlobales[0]?.length ?? 0,
        columns: columnasGlobales.length,
        x: currentNames?.[state.columnConfig?.x ?? 0] ?? state.columnConfig?.x ?? null,
        xUnit: state.science?.xUnit, yQuantity: state.science?.yQuantity,
        ...(currentReading ? { reading: currentReading } : {}),
      },
      // The recipe's decisions: the columns it took, what it noted (highlight, focus, export…).
      ...(activeRecipe ? { recipe: {
        name: recipeName(activeRecipe),
        columns: { x: currentNames?.[state.columnConfig?.x ?? 0] ?? state.columnConfig?.x ?? null, y: getActiveYIndices().map((i) => currentNames?.[i] ?? i) },
        ...(activeRecipe.notes?.length ? { decided: activeRecipe.notes.map((n) => t(n.key, n.params)) } : {}),
      } } : {}),
  } : {});
  const auditPanel = auditPane ? initAuditPanel(auditPane, { columnLabel: (i) => seriesLabel(i), context: auditContext }) : null;
  const showTab = (name) => {
    if (!inspector) return;
    inspector.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    inspector.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== name; });
    if (name === 'audit') auditPanel?.shown();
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
  // Wide screens: the page fits the window and the plot fills its pane.
  // A tablet lying down (css: same query) scrolls instead, like a phone.
  const TABLET_LANDSCAPE = '(orientation: landscape) and (min-width: 900px) and (max-width: 1099px), '
    + '(orientation: landscape) and (pointer: coarse) and (min-width: 1100px) and (max-width: 1400px)';
  const wideQuery = window.matchMedia('(min-width: 1100px)');
  const tabletQuery = window.matchMedia(TABLET_LANDSCAPE);
  const fitsWindow = { get matches() { return wideQuery.matches && !tabletQuery.matches; } };
  // Phone or tablet: the plot is never taller than the screen (lying down,
  // all of it stays in view); the work bar above it counts.
  // The height is the screen's with the browser's bars shown (svh): it
  // does not change when the address bar hides on scroll, so the plot
  // keeps its size while the page moves.
  const steadyProbe = document.createElement('div');
  steadyProbe.setAttribute('aria-hidden', 'true');
  steadyProbe.style.cssText = 'position:fixed;left:-10px;top:0;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(steadyProbe);
  // Upright and pinned at the top (css): under half the screen, so the
  // panels below have room.
  const uprightQuery = window.matchMedia('(max-width: 1099px) and (orientation: portrait)');
  const screenCapH = () => {
    const bar = document.querySelector('.work-bar');
    const h = steadyProbe.offsetHeight || window.innerHeight;
    if (uprightQuery.matches && document.body.classList.contains('has-data') && !document.body.classList.contains('plot-unpinned')) {
      return Math.max(160, Math.round(h * 0.45) - (bar?.offsetHeight || 0));
    }
    return Math.max(160, h - (bar?.offsetHeight || 0) - 28);
  };
  // Returns true when the plot must be redrawn (new size).
  function fitPlot() {
    if (!stage || !plotWrapper) return false;
    const [w0, h0] = (plotWrapper.style.aspectRatio || '8 / 5').split('/').map(Number);
    const total = { w: w0 > 0 ? w0 : 800, h: h0 > 0 ? h0 : 500 };
    // The range panel sits under the plot inside the stage.
    const range = document.getElementById('rangePanel');
    const hint = document.getElementById('fsHint');
    const cs = getComputedStyle(stage);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const freeW = stage.clientWidth - padX;
    const freeH = stage.clientHeight - padY
      - (range && stage.contains(range) && range.offsetHeight ? range.offsetHeight + 8 : 0)
      - (hint && hint.offsetHeight ? hint.offsetHeight + 8 : 0);
    if (freeW < 50) return false;

    if (state.frame.fit) {
      // The frame takes the pane's size (minus what the legend adds), so
      // the figure fills it at 1:1 and fonts keep their real size.
      const extraW = Math.max(0, total.w - state.frame.width);
      const extraH = Math.max(0, total.h - state.frame.height);
      const clamp = (v) => Math.max(200, Math.min(3000, Math.round(v)));
      const width = clamp(freeW - extraW);
      const height = fitsWindow.matches ? clamp(freeH - extraH) : clamp(Math.min(width / 1.6, screenCapH() - extraH));
      plotWrapper.style.width = `${Math.min(freeW, width + extraW)}px`;
      if (width === state.frame.width && height === state.frame.height) return false;
      state.frame.width = width;
      state.frame.height = height;
      document.getElementById('framePanel')?.dispatchEvent(new Event('vispectra:frame'));
      return true;
    }
    const ratio = total.w / total.h;
    const width = Math.floor(fitsWindow.matches ? Math.min(freeW, freeH * ratio) : Math.min(freeW, screenCapH() * ratio));
    const before = plotWrapper.getBoundingClientRect().width;
    plotWrapper.style.width = `${Math.max(200, width)}px`;
    return Math.abs(before - Math.max(200, width)) > 1;
  }
  // ── Full screen: only the plot, to explore it (pan, zoom) ──
  const btnFullscreen = document.getElementById('btnFullscreen');
  if (btnFullscreen && stage && stage.requestFullscreen) {
    btnFullscreen.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else stage.requestFullscreen().catch((err) => console.warn('Full screen refused:', err));
    });
    document.addEventListener('fullscreenchange', () => {
      const on = document.fullscreenElement === stage;
      document.body.classList.toggle('plot-fullscreen', on);
      btnFullscreen.setAttribute('data-i18n-title', on ? 'fullscreen_exit' : 'fullscreen_enter');
      btnFullscreen.title = t(on ? 'fullscreen_exit' : 'fullscreen_enter');
      btnFullscreen.setAttribute('data-i18n-aria-label', on ? 'fullscreen_exit' : 'fullscreen_enter');
      btnFullscreen.setAttribute('aria-label', t(on ? 'fullscreen_exit' : 'fullscreen_enter'));
      btnFullscreen.replaceChildren(icon(on ? 'exitFullscreen' : 'fullscreen'));
      requestAnimationFrame(() => { fitPlot(); if (columnasGlobales) actualizarGrafico(); });
    });
  } else if (btnFullscreen) {
    btnFullscreen.hidden = true;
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
  if (document.getElementById('axesPanel')) initAxesPanel(() => actualizarGrafico());
  // A publication template changes the frame, the sizes (appearance
  // panel) and the curve widths (series panel): refresh them all.
  const frameOptions = {
    onTemplate: () => {
      initFramePanel(() => actualizarGrafico(), frameOptions);
      initAppearancePanel(() => actualizarGrafico());
      refreshRolePanelFromState();
      fitPlot();
      actualizarGrafico();
    },
  };
  if (document.getElementById('framePanel')) initFramePanel(() => actualizarGrafico(), frameOptions);
  initFigureVision();
  // Filled further down, where recipes are applied.
  const configHooks = {};
  if (document.getElementById('toggleConfigPanel')) initConfigPanel(configHooks);
  if (document.getElementById('rangePanel')) initRangePanel(() => actualizarGrafico());
  initAppearancePanel(() => actualizarGrafico());
  initFigureTabs();
  // Init about panel (citation badges + modal)
  initAboutPanel();
  // The top bar measures itself (after the badges are in): never overlaps.
  const fitTopbarNow = initTopbarFit();
  bindCollapsiblePanel('toggleConfigPanel', 'configPanel');
  bindCollapsiblePanel('toggleSamplesPanel', 'samplesPanel');
  bindCollapsiblePanel('toggleDoePanel', 'doePanel');
  bindCollapsiblePanel('toggleMosaicPanel', 'mosaicPanel');
  bindCollapsiblePanel('toggleXYPanel', 'xyPanel');

  // ── Export options: enable/disable "Transparent" per format ──
  const updateTransparentState = () => {
    if (!selectFormat || !exportTransparent) return;
    const fmt = selectFormat.value;
    const supportsTransparency = TRANSPARENT_FORMATS.includes(fmt);
    exportTransparent.disabled = !supportsTransparency;
    if (exportTransparentLabel) {
      exportTransparentLabel.classList.toggle('disabled', !supportsTransparency);
    }
    // Resolution: only PNG, JPEG and TIFF have one.
    const raster = RASTER_FORMATS.includes(fmt);
    if (exportDpi) exportDpi.disabled = !raster;
    exportDpiLabel?.classList.toggle('disabled', !raster);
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
      renderRecipeChip();
      initTryCases();
      fitTopbarNow();
      batch.render();
      initAxesPanel(() => actualizarGrafico());
      initFramePanel(() => actualizarGrafico(), frameOptions);
      initConfigPanel(configHooks);
      initRangePanel(() => actualizarGrafico());
      initAppearancePanel(() => actualizarGrafico());
      renderFigureTabs();
      samplesPanel.render();
      mosaicPanel.render();
      annotationsPanel.render();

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
  // Out of Figure mode the pointer zooms again (annotations: Figure only).
  initModes({
    onChange: (mode) => {
      annotationsPanel.stopEditing();
      if (mode === 'infographic') mosaicPanel.render();
      else actualizarGrafico();
    },
  });

  // ── Undo / redo of the whole work (ui/history.js). Each drawing
  // schedules a snapshot; a burst of changes (a slider) is one step.
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const showUndo = () => {
    if (btnUndo) btnUndo.disabled = !history.canUndo();
    if (btnRedo) btnRedo.disabled = !history.canRedo();
  };
  restoreSnapshot = (snap) => {
    if (!snap) return;
    restoringHistory = true;
    const patch = configToStatePatch(JSON.parse(snap));
    delete patch.viewLimits;
    delete patch.homeView;
    applyConfigPatch(patch);
    refreshPanels();
    actualizarGrafico();
    showUndo();
  };
  onSnapshot = () => {
    const config = stateToConfig(state);
    if (restoringHistory) restoringHistory = false;
    else history.record(historySnapshot(config));
    showUndo();
  };
  btnUndo?.addEventListener('click', () => restoreSnapshot(history.undo()));
  btnRedo?.addEventListener('click', () => restoreSnapshot(history.redo()));
  showUndo();

  // ── Editing on the figure itself (plot/directEdit.js) ──
  setDirectEditHooks({
    onChange: () => { refreshPanels(); actualizarGrafico(); },
    openTab: (id) => showFigureTab(id, { focus: true }),
  });

  // ── Keyboard: the frequent actions without the mouse (? lists them) ──
  const typing = (el) => el && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName)
    || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range'].includes(el.type)));
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || document.querySelector('dialog[open]:not(#shortcutsDialog)')) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && !e.altKey && k === 'z' && !typing(e.target)) {
      e.preventDefault();
      // In the Infographic, a designed page has its own history.
      if (currentMode() === 'infographic' && mosaicPanel?.pageActive?.()) {
        mosaicPanel.pageHistory(e.shiftKey ? 'redo' : 'undo');
        return;
      }
      restoreSnapshot(e.shiftKey ? history.redo() : history.undo());
    } else if (mod && !e.altKey && k === 'y' && !typing(e.target)) {
      e.preventDefault();
      restoreSnapshot(history.redo());
    } else if (mod && !e.shiftKey && !e.altKey && k === 'o') {
      e.preventDefault();
      input.click();
    } else if (mod && !e.shiftKey && !e.altKey && k === 'e') {
      e.preventDefault();
      if (columnasGlobales && botonExportar) botonExportar.click();
    } else if (e.altKey && !mod && ['1', '2', '3'].includes(e.key)) {
      e.preventDefault();
      goToMode(['analysis', 'figure', 'infographic'][Number(e.key) - 1]);
    } else if (e.key === '?' && !mod && !typing(e.target)) {
      e.preventDefault();
      const dlg = document.getElementById('shortcutsDialog');
      if (dlg && !dlg.open) dlg.showModal();
    }
  });
  // ── The guide (docs.html) in a dialog over the app ──
  const docsDialog = document.getElementById('docsDialog');
  const docsFrame = document.getElementById('docsFrame');
  const openGuide = (page = 'start') => {
    if (!docsDialog || !docsFrame) return;
    document.getElementById('shortcutsDialog')?.close();
    const want = `docs.html#/${page}`;
    if (!docsFrame.src.endsWith(want)) docsFrame.src = want;
    if (!docsDialog.open) docsDialog.showModal();
    docsFrame.focus();
  };
  document.getElementById('btnGuide')?.addEventListener('click', () => openGuide());
  // ── Phone upright: the plot pinned at the top (css), or let go ──
  const btnPin = document.getElementById('btnPinPlot');
  const mainPlot = document.querySelector('.app-layout > .main-plot');
  const pinnedHeight = () => {
    const pinned = mainPlot && getComputedStyle(mainPlot).position === 'sticky';
    document.documentElement.style.setProperty('--pinned-h', pinned ? `${mainPlot.offsetHeight + 8}px` : '0px');
  };
  btnPin?.addEventListener('click', () => {
    const off = document.body.classList.toggle('plot-unpinned');
    btnPin.setAttribute('aria-pressed', String(!off));
    pinnedHeight();
    actualizarGrafico();
  });
  if (mainPlot && typeof ResizeObserver !== 'undefined') new ResizeObserver(pinnedHeight).observe(mainPlot);
  window.addEventListener('vispectra:guide', (e) => openGuide(e.detail || 'start'));
  window.addEventListener('message', (e) => {
    if (e.source === docsFrame?.contentWindow && e.data?.type === 'vispectra:close-docs') docsDialog.close();
  });
  document.addEventListener('keydown', (e) => {
    // F1 over a control whose help card shows: its page of the guide.
    if (e.key === 'F1') { e.preventDefault(); openGuide(e.shiftKey ? 'shortcuts' : (helpDocShown() || 'start')); }
  });
  initPhonePanel();
  document.getElementById('btnShortcuts')?.addEventListener('click', () => document.getElementById('shortcutsDialog')?.showModal());
  document.getElementById('shortcutsClose')?.addEventListener('click', () => document.getElementById('shortcutsDialog')?.close());

  // ── Ctrl+K: an operation by its number, symbol or name (ui/commandPalette.js) ──
  // Names, families and stages are searched in every language, and the id
  // carries the English words: «baseline» and «línea base» both find them.
  const opNumbers = numberTable(menuGroups());
  const inAllLanguages = (key) => availableLanguages().map((l) => localeTable(l)?.[key]).filter(Boolean).join(' ');
  const appAction = (key, nameKey, run, words = '') => ({ key, name: t(nameKey), keywords: `${words} ${inAllLanguages(nameKey)}`, run });
  initCommandPalette({
    t,
    button: document.getElementById('btnCommand'),
    getEntries: () => [
      ...[...opNumbers.entries()].map(([id, number]) => ({
        key: id, number, symbol: symbolOf(id), stage: stageOf(id) || '',
        name: t(`sci.op.${id}`), help: t(`sci.op.${id}.help`),
        family: `${inAllLanguages(`sci.group.${id.split('.')[0]}`)} ${inAllLanguages(`sci.stage.${stageOf(id)}`)}`,
        keywords: `${id} ${inAllLanguages(`sci.op.${id}`)}`,
        run: () => {
          if (!columnasGlobales) return setStatus('command_needs_data', {}, { kind: 'warn' });
          goToMode('analysis');
          science.addStep(id);
        },
      })),
      appAction('open', 'btn_open', () => input.click(), 'open file'),
      appAction('export', 'btn_export_graph', () => { if (columnasGlobales && botonExportar) botonExportar.click(); }, 'export'),
      appAction('analysis', 'mode_analysis', () => goToMode('analysis'), 'analysis'),
      appAction('figure', 'mode_figure', () => goToMode('figure'), 'figure'),
      appAction('infographic', 'mode_infographic', () => goToMode('infographic'), 'infographic poster'),
      appAction('guide', 'btn_guide', () => openGuide(), 'guide help'),
      appAction('shortcuts', 'shortcuts_title', () => document.getElementById('shortcutsDialog')?.showModal(), 'shortcuts keyboard'),
    ],
  });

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

  // ── Recipes: a YAML that says what to do with each file ──
  // services/recipe.js resolves the criteria; this applies them in
  // order: columns → treatment and style → names → highlight → focus →
  // export. Every choice is noted; what a criterion cannot settle is
  // asked (askModal), with the proposed answer preselected.
  const recipeName = (entry) => entry.recipe.meta.name || entry.source || t('recipe.unnamed');
  const fileCtx = () => ({ columns: columnasGlobales || [], names: currentNames || {} });
  const ask = (entry, questions) => askQuestions(questions, {
    title: t('recipe.ask_title', { name: recipeName(entry) }),
    intro: currentFileName ? t('recipe.ask_intro', { file: currentFileName }) : '',
  });

  // Columns of the file on screen; null when the user cancels.
  async function chooseColumns(recipe) {
    const entry = activeRecipe;
    const res = { notes: [], styleOnly: false };
    if (recipe.columns) {
      let r = resolveColumns(recipe.columns, fileCtx());
      if (r.questions.length) {
        const a = await ask(entry, r.questions);
        if (!a) return null;
        const answers = {};
        if ('x' in a) answers.x = Number(a.x);
        if ('y' in a) answers.y = yFromAnswer(a.y, fileCtx(), answers.x ?? r.x);
        r = resolveColumns(recipe.columns, fileCtx(), answers);
        res.notes.push({ key: 'recipe.note.answered', params: {} });
      }
      res.notes.push(...r.notes);
      res.x = r.x;
      res.y = r.y;
    }
    if (recipe.expect) {
      const xi = Number.isInteger(res.x) ? res.x : (Number.isInteger(state.columnConfig?.x) ? state.columnConfig.x : 0);
      const n = res.y ? res.y.length : Math.max(0, (columnasGlobales?.length || 1) - 1);
      const questions = checkExpect(recipe.expect, { x: columnasGlobales?.[xi] || [], nSeries: n });
      if (questions.length) {
        const a = await ask(entry, questions);
        if (!a || a.expect === 'cancel' || a.expect_series === 'cancel') return null;
        res.styleOnly = a.expect === 'style';
        if (res.styleOnly) res.notes.push({ key: 'recipe.note.style_only', params: {}, severity: 'warn' });
      }
    }
    // Nothing was cancelled: the columns are taken.
    if (recipe.columns) {
      state.columnConfig = {
        ...(state.columnConfig || {}), x: res.x, discard: [],
        selectedY: res.y ?? state.columnConfig?.selectedY ?? null,
      };
    }
    // Legend names from the header, rewritten by the recipe.
    if (recipe.labels && currentNames) {
      const idx = Object.keys(currentNames).map(Number).filter((i) => i !== res.x);
      const renamed = relabel(recipe.labels, currentNames, idx);
      const n = Object.keys(renamed).length;
      if (n) {
        currentNames = { ...currentNames, ...renamed };
        res.notes.push({ key: 'recipe.note.labels', params: { n } });
      }
    }
    return res;
  }

  // Everything after the panel is built: treatment, style, highlight,
  // focus, export. Returns false when the user cancelled a question.
  async function finishRecipe(entry, cols) {
    const { recipe } = entry;
    // A designed experiment: its section turns the design panel on.
    if (recipe.design) doePanel.setRecipe(recipe);
    const notes = [...(cols?.notes || [])];
    const patch = { ...recipe.patch };
    if (cols?.styleOnly) { delete patch.science; delete patch.viewLimits; delete patch.homeView; }
    delete patch.columnConfig;
    // Series styles of the recipe are added to the file's, not swapped.
    if (patch.seriesConfig) {
      const merged = { ...state.seriesConfig };
      for (const [k, v] of Object.entries(patch.seriesConfig)) merged[k] = { ...(merged[k] || {}), ...v };
      patch.seriesConfig = merged;
    }
    applyConfigPatch(patch);
    if (patch.science?.pipeline) notes.push({ key: 'recipe.note.treatment', params: { n: patch.science.pipeline.length } });
    if (recipe.times === 'header' && columnasGlobales) {
      const n = timesPanel.acceptSuggestion();
      notes.push(n ? { key: 'recipe.note.times', params: { n } } : { key: 'recipe.note.no_times', params: {}, severity: 'warn' });
    }
    refreshPanels();

    if (columnasGlobales) {
      const selectX = document.getElementById('selectX');
      const xi = selectX ? parseInt(selectX.value) : 0;
      const treated = () => {
        const ys = getActiveYIndices().filter((i) => i !== xi);
        const full = applyPipelineDetailed(columnasGlobales, xi, ys, state.science.pipeline, scienceOptions());
        return { x: full.columns[xi], series: ys.map((i) => ({ index: i, label: seriesLabel(i), values: full.columns[i] })) };
      };

      if (recipe.highlight && !cols?.styleOnly) {
        const data = treated();
        let h = resolveHighlight(recipe.highlight, data);
        if (h.questions.length) {
          const a = await ask(entry, h.questions);
          if (!a) return false;
          h = resolveHighlight(recipe.highlight, data, { highlight: highlightFromAnswer(a.highlight, data) });
        }
        notes.push(...h.notes);
        if (h.emphasize.length) {
          state.seriesWidthLocked = false;
          Object.assign(state.seriesConfig, highlightStyles(h, state.seriesConfig, state.masterWidth, {
            othersLabel: t('recipe.legend_others', { n: h.fade.length }),
            palette: state.defaultColors,
          }));
          if (h.hide.length) {
            const hidden = new Set(h.hide);
            state.columnConfig.selectedY = getActiveYIndices().filter((i) => !hidden.has(i));
          }
          refreshRolePanelFromState();
        }
      }

      if (recipe.focus && !cols?.styleOnly) {
        const data = treated();
        let f = resolveFocus(recipe.focus, data);
        if (f.questions.length) {
          const a = await ask(entry, f.questions);
          if (!a) return false;
          f = resolveFocus(recipe.focus, data, { focus: a.focus });
        }
        notes.push(...f.notes);
        if (f.limits) applyConfigPatch({ viewLimits: f.limits });
      } else if (patch.science?.pipeline && !patch.viewLimits) {
        resetView();
      }
    }

    const plan = exportPlan(recipe.export, { file: currentFileName, recipe: recipeName(entry) });
    if (plan) {
      if (plan.format && selectFormat) { selectFormat.value = plan.format; selectFormat.dispatchEvent(new Event('change')); }
      if (typeof plan.transparent === 'boolean' && exportTransparent) exportTransparent.checked = plan.transparent;
      if (plan.dpi && exportDpi) {
        if (![...exportDpi.options].some((o) => Number(o.value) === plan.dpi)) exportDpi.add(new Option(String(plan.dpi), String(plan.dpi)));
        exportDpi.value = String(plan.dpi);
      }
      if (plan.width) state.frame.exportWidth = plan.width;
      if (plan.height) state.frame.exportHeight = plan.height;
      state.exportName = plan.name || null;
      if (exportReport) exportReport.checked = !!plan.report;
      state.exportReportKind = plan.report || null;
      notes.push({ key: 'recipe.note.export', params: { format: (plan.format || selectFormat?.value || '').toUpperCase(), name: plan.name || '—' } });
    }

    entry.notes = notes;
    renderRecipeChip();
    fitPlot();
    actualizarGrafico();
    if (plan?.auto && columnasGlobales && (await mayExportAlone(entry.trust, recipeName(entry)))) {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportFigure();
    }
    return true;
  }

  /**
   * A recipe (or poster) that came by a link exports by itself only if the
   * person says so, once (trust: { fromLink, ok }, shared by its copies).
   */
  async function mayExportAlone(trust, name) {
    if (!trust?.fromLink) return true;
    if (trust.ok === null) {
      const dialog = document.getElementById('exportAskDialog');
      document.getElementById('exportAskText').textContent = t('link_export_ask', { name });
      dialog.returnValue = '';
      trust.ok = await new Promise((resolve) => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
        dialog.showModal();
      });
      if (!trust.ok) setStatus('link_export_skipped', { name }, { kind: 'warn' });
    }
    return trust.ok;
  }

  // Panels that show the state a recipe may have changed.
  function refreshPanels() {
    initAxesPanel(() => actualizarGrafico());
    initFramePanel(() => actualizarGrafico(), frameOptions);
    initAppearancePanel(() => actualizarGrafico());
    initRangePanel(() => actualizarGrafico());
    refreshRolePanelFromState();
    science.render();
  }

  async function applyRecipeToCurrent(entry) {
    if (!columnasGlobales) {
      await finishRecipe(entry, null);
      return;
    }
    const cols = await chooseColumns(entry.recipe);
    if (!cols) { renderRecipeChip(); return; }
    if (entry.recipe.columns || entry.recipe.labels) {
      prepararRolePanel(columnasGlobales.length, currentOriginalIndices, false, onSelectionChange, columnasGlobales, onSeriesToggle, currentNames);
    }
    await finishRecipe(entry, cols);
  }

  /** Reads a YAML; a recipe becomes the active one, a saved config is applied as before. */
  async function activateRecipeText(text, source, { applyToCurrent = true } = {}) {
    const config = parseYAML(text) || {};
    if (!isRecipe(config)) {
      applyConfigPatch(configToStatePatch(config));
      refreshPanels();
      actualizarGrafico();
      return { recipe: false };
    }
    const recipe = recipeFromConfig(config);
    // What the recipe says that Vispectra cannot follow: left out, and said.
    activeRecipe = { recipe, source, notes: [], problems: validateRecipe(config), config, trust: { fromLink, ok: null } };
    renderRecipeChip();
    if (applyToCurrent) await applyRecipeToCurrent(activeRecipe);
    else { const patch = { ...recipe.patch }; delete patch.columnConfig; applyConfigPatch(patch); refreshPanels(); }
    return { recipe: true, name: recipeName(activeRecipe), contents: recipe.contents };
  }

  // ── The chip in the top bar: the active recipe and what it did ──
  // Looked up on each call: the language may change before this runs.
  function renderRecipeChip() {
    const chip = document.getElementById('recipeChip');
    const chipName = document.getElementById('recipeChipName');
    const chipReport = document.getElementById('recipeReport');
    if (!chip) return;
    chip.hidden = !activeRecipe;
    // A recipe waiting for its data (from a link, or a YAML alone): the
    // drop zone says so, and what data it expects.
    const zone = document.getElementById('zonaDrop');
    if (zone) {
      const data = activeRecipe && !columnasGlobales && !waiting ? activeRecipe.config?.data || {} : null;
      const named = (k) => (k && t(k) !== k ? t(k) : '');
      const x = data && named(`sci.unit.${data.x_unit}`), y = data && named(`sci.qty.${data.y_quantity}`);
      zone.textContent = data
        ? `${activeRecipe.source === 'link' ? t('drop_zone_recipe_link') : t('drop_zone_recipe', { name: recipeName(activeRecipe) })}${x && y ? ` ${t('drop_zone_expects', { x, y })}` : ''}`
        : t('drop_zone');
    }
    const shareBtn = document.getElementById('recipeChipShare');
    if (shareBtn) shareBtn.hidden = !shareTarget();
    if (!activeRecipe) { if (chipReport) chipReport.hidden = true; return; }
    const { recipe, notes } = activeRecipe;
    // A span inside the button: buttons do not ellipsize their own text.
    const label = document.createElement('span');
    label.className = 'recipe-chip__label';
    label.replaceChildren(icon('recipe'), document.createTextNode(recipeName(activeRecipe)));
    chipName.replaceChildren(label);
    chipName.title = `${recipeName(activeRecipe)} — ${t('recipe.chip_help')}`;
    const problems = activeRecipe.problems || [];
    const warn = problems.length > 0 || (notes || []).some((n) => n.severity === 'warn');
    chip.dataset.kind = warn ? 'warn' : '';
    if (!chipReport) return;
    chipReport.innerHTML = '';
    const h = document.createElement('div');
    h.className = 'recipe-report__head';
    h.textContent = recipe.meta.description || t('recipe.report_title');
    chipReport.appendChild(h);
    const tags = document.createElement('div');
    tags.className = 'recipe-report__tags';
    for (const c of recipe.contents) {
      const s = document.createElement('span');
      s.textContent = t(`recipe.part.${c}`);
      tags.appendChild(s);
    }
    chipReport.appendChild(tags);
    const ul = document.createElement('ul');
    for (const p of problems) {
      const li = document.createElement('li');
      li.dataset.kind = 'warn';
      const params = { path: p.path || '—' };
      for (const [k, v] of Object.entries(p.params)) params[k] = Array.isArray(v) ? v.join(', ') : (v ?? '—');
      if (p.params.format) params.format = t(`recipe.problem.format.${p.params.format}`);
      if (p.code === 'RECIPE_UNSAFE_PATTERN') params.reason = t(`recipe.unsafe.${p.params.reason}`);
      // What an operation's parameter expects, as registry.js words it.
      const exp = String(p.params.expected ?? '');
      const EXPECTED = { 'odd integer': 'odd', integer: 'integer', number: 'number', boolean: 'boolean', 'list of numbers': 'numbers' };
      if (EXPECTED[exp]) params.expected = t(`recipe.problem.expected.${EXPECTED[exp]}`);
      else if (exp.startsWith('one of ')) params.expected = t('recipe.problem.expected.one_of', { values: exp.slice(7) });
      li.textContent = t(`recipe.problem.${p.code}`, params) + (p.params.suggestion ? ` ${t('recipe.problem.suggest', params)}` : '');
      ul.appendChild(li);
    }
    for (const n of notes || []) {
      const li = document.createElement('li');
      li.textContent = t(n.key, n.params);
      if (n.severity) li.dataset.kind = n.severity;
      ul.appendChild(li);
    }
    if (!(notes || []).length) {
      const li = document.createElement('li');
      li.textContent = t('recipe.note.waiting');
      ul.appendChild(li);
    }
    chipReport.appendChild(ul);
    const foot = document.createElement('div');
    foot.className = 'recipe-report__foot';
    const again = document.createElement('button');
    again.type = 'button';
    again.textContent = t('recipe.reapply');
    again.disabled = !columnasGlobales;
    again.addEventListener('click', () => { chipReport.hidden = true; applyRecipeToCurrent(activeRecipe); });
    const off = document.createElement('button');
    off.type = 'button';
    off.className = 'btn-secondary';
    off.textContent = t('recipe.deactivate');
    off.addEventListener('click', deactivateRecipe);
    foot.append(again, off);
    chipReport.appendChild(foot);
  }
  /** What the link and QR of the recipe on screen open: its deposit, or the link that opened it. */
  function shareTarget() {
    const src = activeRecipe?.recipe.source;
    if (src?.doi && zenodoId(src.doi)) return { doi: src.doi };
    if (openedFrom) return openedFrom;
    if (src?.url) return { url: src.url };
    // No deposit: the recipe itself, in the link (services/compact.js).
    if (activeRecipe?.config) {
      const c = toCompact(activeRecipe.config);
      if (c.text) return { recipe: c.text, left: c.left.filter((k) => !['files', 'source', 'expect'].includes(k)), name: recipeName(activeRecipe) };
    }
    return null;
  }

  function deactivateRecipe() {
    activeRecipe = null;
    openedFrom = null;
    waiting = null;
    renderWait(null);
    state.exportName = null;
    // The box stays as it is; what it gives is the HTML report again.
    state.exportReportKind = exportReport?.checked ? 'html' : null;
    renderRecipeChip();
  }
  {
    const chip = document.getElementById('recipeChip');
    const chipReport = document.getElementById('recipeReport');
    document.getElementById('recipeChipName')?.addEventListener('click', () => { if (chipReport) chipReport.hidden = !chipReport.hidden; });
    document.getElementById('recipeChipOff')?.addEventListener('click', deactivateRecipe);
    document.getElementById('recipeChipShare')?.addEventListener('click', () => openShare(shareTarget()));
    initLinkPanel();
    document.addEventListener('click', (e) => {
      if (chipReport && !chipReport.hidden && chip && !chip.contains(e.target)) chipReport.hidden = true;
    });
  }

  // The config panel hands its YAML here, and saves recipes from here.
  configHooks.apply = (text, source) => activateRecipeText(text, source);
  configHooks.saveRecipe = () => {
    const sx = document.getElementById('selectX');
    const xi = sx ? parseInt(sx.value) : null;
    const base = currentFileName ? currentFileName.replace(/\.[^.]+$/, '') : '';
    const name = activeRecipe ? recipeName(activeRecipe) : (base ? t('recipe.default_name', { file: base }) : t('recipe.unnamed'));
    return {
      name,
      yaml: stringifyYAML(stateToRecipe(stateToConfig(state), { name, xName: Number.isInteger(xi) ? currentNames?.[xi] || '' : '', openSeveral: activeRecipe?.recipe.openSeveral || state.openSeveral || null })),
    };
  };

  // Package for sharing (services/pack.js): asked in a dialog (a DOI
  // reserved on Zenodo, optional), then one .zip.
  /** The package's dialog (a DOI reserved on Zenodo, optional, and the plain warning); then make(doi). */
  function openPackDialog(make, known = '') {
    const dialog = document.getElementById('packDialog');
    const doi = document.getElementById('packDoi');
    if (known && !doi.value) doi.value = known;
    dialog.returnValue = '';
    dialog.addEventListener('close', () => { if (dialog.returnValue === 'make') make(doi.value); }, { once: true });
    dialog.showModal();
  }
  configHooks.pack = () => {
    // Many files with their recipes: the whole work.
    if (routing?.routes?.length) { openPackDialog((d) => makeWorkPackage(d), openedFrom?.doi || ''); return; }
    if (!columnasGlobales) { setStatus('pack_nothing', {}, { kind: 'warn' }); return; }
    openPackDialog((d) => makePackage(d), activeRecipe?.recipe.source?.doi || openedFrom?.doi || '');
  };

  /** The data of the figure on screen: those its recipe waited for, or the file open. */
  function packFiles() {
    if (waiting?.recipe === activeRecipe && waiting.files?.length) return waiting.files;
    const f = archivos.find((x) => x.name === currentFileName);
    return f ? [f] : [];
  }

  async function makePackage(doiText) {
    try {
      const files = packFiles();
      const doi = packDoi(doiText);
      if (doiText.trim() && !doi) setStatus('pack_doi_ignored', { doi: doiText.trim() }, { kind: 'warn' });
      const name = activeRecipe ? recipeName(activeRecipe) : (currentFileName ? currentFileName.replace(/\.[^.]+$/, '') : 'Vispectra');
      const folder = packName(name);
      const entries = [];
      const infos = [];
      for (const f of files) {
        const bytes = new Uint8Array(await f.arrayBuffer());
        // With its folder, if it came in one (drs/blanco.csv): the recipe names it so.
        const path = pathOf(f);
        infos.push({ name: path, size: bytes.length, sha256: await sha256Hex(bytes) });
        entries.push({ name: `${folder}/${path}`, bytes });
      }
      const recipe = packRecipe(stateToConfig(state), { name, files: infos, doi });
      entries.unshift({ name: `${folder}/${RECIPE_FILE}`, bytes: `# ${t('pack_yaml_header')}\n${stringifyYAML(recipe)}\n` });
      let figure = null;
      await withExportFigure(async (svg) => exportarPlot(svg, 'svg', { sink: (b) => { figure = b; } }));
      if (figure) entries.push({ name: `${folder}/figure.svg`, bytes: figure });
      entries.push({ name: `${folder}/README.txt`, bytes: packReadme({ name, files: infos, doi, base: PUBLIC_URL }, t) });
      downloadBlob(makeZip(entries), `${folder}.zip`, 'application/zip');
      setStatus(files.length ? (files.length === 1 ? 'pack_done_one' : 'pack_done') : 'pack_done_nodata', { zip: `${folder}.zip`, n: files.length }, { kind: files.length ? 'ok' : 'warn' });
    } catch (err) {
      console.error(err);
      setStatus('status_error', { message: err.message }, { kind: 'error' });
    }
  }

  // ── Open: button, empty-state click, or drop anywhere on the page ──
  const openPicker = () => input.click();
  document.getElementById('btnOpen')?.addEventListener('click', openPicker);
  document.getElementById('btnRecipe')?.addEventListener('click', () => {
    const pick = document.createElement('input');
    pick.type = 'file';
    pick.accept = '.yaml,.yml';
    pick.addEventListener('change', () => takeFiles(pick.files));
    pick.click();
  });
  zona.addEventListener('click', openPicker);
  // ── Infographic (ui/infographicPanel.js): panels from files and recipes ──
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  /**
   * Opens a file with a recipe (a panel's) as the figure on screen; the
   * recipe that was active is kept. true when the file was opened.
   */
  async function openWithRecipe(file, recipeConfig, source) {
    const saved = activeRecipe;
    try {
      // A panel's figure is exported with the infographic, not on its own.
      const { export: _ignored, ...recipe } = recipeConfig || {};
      activeRecipe = { recipe: recipeFromConfig(recipe), source, notes: [] };
      archivos = [file];
      freshFile = true;
      await procesar();
      return !!columnasGlobales && currentFileName === file.name;
    } finally {
      activeRecipe = saved;
      renderRecipeChip();
    }
  }

  /** A panel drawn from a file and its recipe (null if the file fails). */
  async function buildPanel(file, recipeConfig, source) {
    if (!(await openWithRecipe(file, recipeConfig, source))) return null;
    await frames();
    const panel = await captureFigure();
    // The recipe as written (the YAML's), not as read back from the screen.
    return panel ? { ...panel, recipe: recipeConfig } : null;
  }

  // text: the YAML, or the infographic already read (a template).
  // yamls: the folder's other YAMLs, for panels that name their recipe by file.
  async function runInfographic(text, source, files, yamls = []) {
    const recipeFiles = {};
    for (const y of yamls) {
      try {
        const c = parseYAML(await y.text());
        if (isRecipe(c) && !isInfographic(c) && !isProjectConfig(c)) recipeFiles[y.name] = c;
      } catch { /* not a recipe */ }
    }
    const info = parseInfographic((typeof text === 'string' ? parseYAML(text) : text) || {}, { recipeFiles });
    const name = info.meta.name || source;
    const noRecipe = info.problems.find((pr) => pr.key === 'infographic.problem_recipe_missing');
    if (noRecipe) { setStatus(noRecipe.key, noRecipe.params, { kind: 'error' }); return; }
    if (!info.panels.length) { setStatus('infographic.problem_no_panels', {}, { kind: 'error' }); return; }
    // Panels with structures: the drawer in first (the panels are drawn once).
    if (JSON.stringify(info.panels).includes('"molecules"')) await loadChem().catch(() => {});
    const bad = info.problems.find((pr) => pr.key === 'infographic.problem_batch_technique');
    if (bad) { setStatus(bad.key, bad.params, { kind: 'error' }); return; }
    const { files: idx, missing } = info.batch ? { files: [], missing: [] } : assignFiles(info.panels, files.map((f) => f.name));
    if (missing.length) {
      setStatus('infographic.missing', { name, files: missing.map((k) => info.panels[k].file).join(', ') }, { kind: 'error' });
      return;
    }
    if (info.project) {
      state.project = completeProject(projectFromConfig(info.project), state.defaultColors);
      saveProject();
      samplesPanel.render();
    }
    let logo = null;
    if (info.poster?.logo) {
      const { files: [li] } = assignFiles([{ file: info.poster.logo }], files.map((f) => f.name));
      if (li !== null) logo = await logoFromFile(files[li]);
    }
    if (info.batch) {
      // A batch exports its sheets: from a link, only if the person says so.
      if (!(await mayExportAlone({ fromLink, ok: null }, name))) return;
      const done = await mosaicPanel.runSheets({
        template: info.panels, techniques: info.panels.map((p) => p.technique),
        // Pictures, documents and the README are not data.
        files: files.filter((f) => !/\.(png|jpe?g|svg|webp|gif|pdf|md|zip)$/i.test(f.name)),
        pattern: info.batch.pattern, sheets: info.batch.sheets, comparison: info.batch.comparison,
        layout: info.mosaic, poster: info.poster ? { ...info.poster, logo } : null,
        outputs: info.outputs.length ? info.outputs : [{ name, format: 'pdf' }], name,
      });
      // The first sheet stays on screen, to look at and edit.
      if (done?.firstSheet) mosaicPanel.setMosaic({ ...done.firstSheet, name: info.meta.name, posterOn: !!info.poster });
      goToMode('infographic');
      return;
    }
    const panels = [];
    for (let k = 0; k < info.panels.length; k++) {
      const file = files[idx[k]];
      setStatus('infographic.panel', { name, n: k + 1, total: info.panels.length, file: file.name });
      // per_file: the keys of the panel's recipe that change for this file.
      const panel = await buildPanel(file, configForFile(info.panels[k].recipe, file.name, pathOf(file)), `${name} · ${panelLetter(k, info.mosaic.letters === 'none' ? '(a)' : info.mosaic.letters)}`);
      if (!panel) {
        setStatus('infographic.failed', { name, file: file.name }, { kind: 'error' });
        return;
      }
      panels.push({ ...panel, span: info.panels[k].span });
    }
    // A designed page: its pictures, from the folder, by name.
    const pictures = {};
    if (info.page) {
      const names = pagePictureNames(info.page);
      for (const n of names) {
        const f = files.find((x) => x.name === n) || files.find((x) => x.name.toLowerCase() === n.toLowerCase());
        if (f) pictures[n] = await pictureFromFile(f);
      }
    }
    mosaicPanel.setMosaic({ ...info.mosaic, name: info.meta.name, panels, poster: info.poster ? { ...info.poster, logo } : null, page: info.page || null, pictures, posterOn: !!(info.poster || info.page), deposit: info.source || openedFrom || null });
    const outputs = info.outputs.length && (await mayExportAlone({ fromLink, ok: null }, name)) ? info.outputs : [];
    for (const o of outputs) {
      setStatus('export_exporting');
      await mosaicPanel.exportAs({ ...o, widthCm: o.widthCm ?? 0 });
      await new Promise((r) => setTimeout(r, 300));
    }
    goToMode('infographic');
    // The keys of the panels' recipes that the poster's style overruled.
    const overruled = info.notes.length ? {
      key: 'infographic.style_won', params: { n: info.notes.length },
      extra: `\n${info.notes.map((x) => `${panelLetter(x.panel - 1, '(a)')} ${x.file}: ${x.path} ${JSON.stringify(x.recipe)} → ${JSON.stringify(x.poster)}`).join('\n')}`,
    } : null;
    const more = overruled ? (info.notes.length === 1 ? '_overruled_one' : '_overruled') : '';
    if (outputs.length) setStatus(`infographic.done${more}`, { name, n: panels.length, k: info.notes.length, outputs: info.outputs.map((o) => `${o.name}.${o.format}`).join(', ') }, { kind: 'ok', detail: overruled });
    else setStatus(`infographic.ready${more}`, { name, n: panels.length, k: info.notes.length }, { kind: 'ok', detail: overruled });
  }

  // A YAML among the files is a recipe: it is read first, so the data
  // files that come with it are opened with it.
  /**
   * Archives (.zip, .tar, .tar.gz, .gz) give their files. Inside one, when
   * a recipe lists its data (in the archive, in the drop, or active), only
   * those and the recipes are taken; the rest is left out and said.
   */
  async function openArchives(all) {
    const out = [];
    const unpacked = new Set();
    for (const f of all) {
      const kind = archiveKind(f.name);
      if (!kind) { out.push(f); continue; }
      if (kind === 'unread') { setStatus('archive.ARCHIVE_UNREAD', { name: f.name }, { kind: 'warn' }); continue; }
      try {
        setStatus('archive_opening', { name: f.name });
        const { files } = await unpack(f);
        for (const g of files) { unpacked.add(g); out.push(g); }
      } catch (err) {
        const code = err?.code || 'ARCHIVE_BROKEN';
        setStatus(`archive.${code}`, { name: f.name, ...(err?.params || {}) }, { kind: 'error' });
      }
    }
    if (!unpacked.size) return out;
    let expected = [];
    for (const y of out.filter((f) => /\.ya?ml$/i.test(f.name))) {
      try {
        const config = parseYAML(await y.text()) || {};
        if (isRecipe(config)) expected = expected.concat(expectedFiles(config.files));
      } catch { /* read again, and said, below */ }
    }
    if (!expected.length) expected = activeRecipe?.recipe.files || [];
    if (!expected.length) return out;
    const kept = out.filter((f) => !unpacked.has(f) || /\.ya?ml$/i.test(f.name) || isExpectedName(expected, f.name, pathOf(f)));
    const left = out.length - kept.length;
    if (left) setStatus('archive_left', { n: left });
    return kept;
  }

  /**
   * Where the wait stands: the files all here (or `force`: the ones here)
   * in the recipe's order, or null while it goes on waiting.
   */
  async function checkWaiting({ force = false } = {}) {
    if (!waiting) return null;
    const rec = waiting.recipe;
    const expected = rec.recipe.files || [];
    const m = matchExpected(expected, await describeFiles(waiting.files, expected));
    const name = recipeName(rec);
    if (m.complete || force) {
      const files = orderedFiles(m, waiting.files);
      renderWait(m, { name, done: true });
      waiting = null;
      return files.length ? files : null;
    }
    const total = m.entries.reduce((a, en) => a + en.need, 0);
    // What can be downloaded: asked once, by a button.
    const failedNames = new Set((waiting.failed || []).map((f) => f.name));
    const plan = planDownloads(m, { listing: waiting.listing || [], desktop: isDesktop() });
    const direct = [...plan.direct, ...plan.archives].filter((d) => !failedNames.has(d.name));
    const zen = zenodoId(rec.recipe.source?.doi);
    const ask = zen && !waiting.listing && m.entries.some((en) => en.need > en.have && !en.expect.url);
    const hosts = [...new Set([...direct.map((d) => hostOf(d.url)), ...(ask ? ['zenodo.org'] : [])].filter(Boolean))];
    const bytes = direct.every((d) => Number.isFinite(d.size)) ? direct.reduce((a, d) => a + d.size, 0) : 0;
    renderWait(m, {
      name, source: rec.recipe.source,
      busy: waiting.busy || '',
      download: hosts.length ? { hosts, bytes, onDownload: () => downloadMissing() } : null,
      manual: plan.manual.map((d) => d.name),
      failed: waiting.failed || [],
      onGo: async () => {
        const files = await checkWaiting({ force: true });
        if (files) { archivos = files; await runFiles(); }
      },
      onStop: () => { waiting = null; },
    });
    setStatus('wait_status', { name, have: total - m.missing, total });
    return null;
  }

  // In the desktop app downloads go through the app (its window connects to no site).
  const viaApp = isDesktop() ? fetchViaApp : null;
  /** A deposit's listing (JSON), from the page or through the app. */
  async function getJson(url) {
    if (viaApp) return JSON.parse(new TextDecoder().decode(await viaApp(url, 8 << 20)));
    let r;
    try { r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw Object.assign(new Error('REMOTE_REFUSED'), { code: 'REMOTE_REFUSED', params: { host: hostOf(url) } }); }
    if (!r.ok) throw Object.assign(new Error('REMOTE_STATUS'), { code: 'REMOTE_STATUS', params: { host: hostOf(url), status: r.status } });
    return r.json();
  }

  /**
   * Downloads what is missing and can be (services/remote.js): the files
   * the recipe links, and those of its Zenodo deposit (its record listed
   * first); archives of the deposit are opened for the files still
   * missing. Each one is checked like a dropped file.
   */
  async function downloadMissing() {
    const w = waiting;
    if (!w || w.busy) return;
    const rec = w.recipe;
    const expected = rec.recipe.files || [];
    const zen = zenodoId(rec.recipe.source?.doi);
    const say = async (text) => { w.busy = text; await checkWaiting(); };
    try {
      if (zen && !w.listing) {
        await say(t('wait_fetching', { host: 'zenodo.org' }));
        try {
          w.listing = zenodoFilesOf(await getJson(zenodoApi(zen)));
        } catch (err) {
          w.listing = [];
          setStatus(`remote.${err.code || 'REMOTE_REFUSED'}`, { host: 'zenodo.org', ...(err.params || {}) }, { kind: 'error' });
        }
      }
      const m = matchExpected(expected, await describeFiles(w.files, expected));
      const failed = new Set((w.failed || []).map((f) => f.name));
      const plan = planDownloads(m, { listing: w.listing || [], desktop: isDesktop() });
      const queue = [...plan.direct, ...plan.archives].filter((d) => !failed.has(d.name));
      let budget = MAX_BYTES;
      for (const [i, d] of queue.entries()) {
        if (waiting !== w) return;
        await say(t('wait_downloading', { i: i + 1, n: queue.length, name: d.name, host: hostOf(d.url) }));
        try {
          const f = await fetchFile(d.url, d.name, { limit: budget, viaApp });
          budget -= f.size;
          const got = archiveKind(f.name)
            ? (await unpack(f, { want: (p, n) => isExpectedName(expected, n, p) })).files
            : [f];
          for (const g of got) {
            w.files = w.files.filter((x) => pathOf(x) !== pathOf(g));
            w.files.push(g);
          }
        } catch (err) {
          w.failed = [...(w.failed || []), { name: d.name, host: hostOf(d.url), code: err.code || 'REMOTE_REFUSED' }];
        }
      }
    } finally {
      w.busy = '';
    }
    if (waiting !== w) return;
    const ready = await checkWaiting();
    if (ready) { archivos = ready; await runFiles(); }
  }

  /** The recipe for one file: its per_file keys merged in (services/route.js). */
  function recipeEntryForFile(entry, fileName, filePath = fileName) {
    if (!entry?.config?.per_file) return entry;
    return { ...entry, recipe: recipeFromConfig(configForFile(entry.config, fileName, filePath)), notes: [] };
  }

  /**
   * Which recipe for each file (services/route.js): by name, by pattern,
   * by content (each file read for its X range only when its name says
   * nothing), or a question; the user's choices last.
   */
  async function routeAll() {
    const r = routing;
    const xOf = r.x || (r.x = new Map());
    // A file its name does not place is read: its content weighs (route.js contentOf).
    const asked = () => r.files.map((f) => ({ name: f.name, path: pathOf(f), ...(xOf.get(f.name) || {}) }));
    let routes = routeFiles(r.recipes, asked());
    const unread = routes.filter((x) => !x.recipe && !xOf.has(x.name));
    for (const u of unread) {
      const file = r.files.find((f) => f.name === u.name);
      try { xOf.set(u.name, contentOf(await onProcesar(file, {}))); } catch { xOf.set(u.name, null); }
    }
    if (unread.length) routes = routeFiles(r.recipes, asked());
    for (const x of routes) {
      if (r.choices.has(x.name)) { x.recipe = r.choices.get(x.name); x.by = x.recipe ? 'choice' : 'none'; }
    }
    r.routes = routes;
  }

  function showRoutes(busy = '') {
    if (!routing) { renderRoutes(null); return; }
    renderRoutes({
      recipes: routing.recipes, routes: routing.routes, current: routing.current, busy,
      onOpen: (name) => openRouted(name),
      onChoose: async (name, id) => { routing.choices.set(name, id); await routeAll(); showRoutes(); },
      onExportAll: () => exportAllRouted(),
      onPack: () => openPackDialog((d) => makeWorkPackage(d), openedFrom?.doi || ''),
      onClose: () => { routing = null; },
    });
  }

  /** Opens a file with the recipe it was given (none: without a recipe). */
  async function openRouted(name) {
    const r = routing;
    if (!r) return;
    const file = r.files.find((f) => f.name === name);
    const route = r.routes.find((x) => x.name === name);
    if (!file) return;
    const rec = r.recipes.find((x) => x.id === route?.recipe);
    if (rec) await activateRecipeText(rec.text, rec.id, { applyToCurrent: false });
    else deactivateRecipe();
    archivos = [file];
    r.current = name;
    showRoutes();
    freshFile = true;
    await procesar();
  }

  /**
   * Every file with its recipe, in one .zip (services/bundle.js): in/ the
   * data, the recipes and the project as they came; out/ each file's
   * figure, summary (.md) and report (.report.json); MANIFEST.sha256.
   */
  /** Every routed file opened with its recipe and its figure exported (as asked, or `format`): { todo, out, reports }, or null when it was closed. */
  async function renderAllRouted({ format = null } = {}) {
    const r = routing;
    const todo = r.routes.filter((x) => x.recipe || x.by === 'none');
    const out = [];
    const reports = [];
    const used = new Set();
    exportSink = (bytes, fileName) => {
      // A figure without a name of its own takes its file's.
      let n = /^vispectra_plot_\d+/.test(fileName) ? fileName.replace(/^vispectra_plot_\d+/, (r.current || 'figure').replace(/\.[^.]+$/, '')) : fileName;
      for (let k = 2; used.has(n); k++) n = n.replace(/(\.[^.]+)$/, `_${k}$1`);
      used.add(n);
      out.push({ name: n, bytes });
    };
    try {
      for (const [i, x] of todo.entries()) {
        if (routing !== r) return null;
        showRoutes(t('routes_exporting', { i: i + 1, n: todo.length, name: x.name }));
        await openRouted(x.name);
        const rec = r.recipes.find((q) => q.id === x.recipe);
        // A recipe that exports did it when it was applied (not for a package: its own SVG).
        if (format) await withExportFigure(async (svg) => exportarPlot(svg, format, { sink: (bytes) => exportSink(bytes, `${x.name.replace(/\.[^.]+$/, '')}.${format}`) }));
        else if (!rec?.config?.export?.auto) await exportFigure();
        const o = reportInputs();
        if (o) {
          const base = x.name.replace(/\.[^.]+$/, '');
          reports.push({ path: `${base}.md`, bytes: buildSummary(o) }, { path: `${base}.report.json`, bytes: reportJSON(buildReport(o)) });
        }
      }
    } finally {
      exportSink = null;
    }
    return { todo, out, reports };
  }

  async function exportAllRouted() {
    const r = routing;
    if (!r) return;
    const got = await renderAllRouted();
    if (!got) return;
    const { todo, out, reports } = got;
    if (out.length || reports.length) {
      const inputs = [];
      for (const x of todo) {
        const f = r.files.find((q) => q.name === x.name);
        if (f) inputs.push({ path: pathOf(f), bytes: new Uint8Array(await f.arrayBuffer()) });
      }
      const seen = new Set();
      for (const rec of r.recipes) {
        const where = rec.of || (rec.id.endsWith('.yaml') || rec.id.endsWith('.yml') ? rec.id : `${rec.id.replace(/[^\w.-]+/g, '_')}.yaml`);
        if (seen.has(where)) continue;
        seen.add(where);
        inputs.push({ path: where, bytes: rec.text });
      }
      if (r.project) inputs.push({ path: r.project.path, bytes: r.project.text });
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const name = `vispectra_work_${stamp}`;
      const b = await makeBundle({ inputs, outputs: [...out.map((q) => ({ path: q.name, bytes: q.bytes })), ...reports], name });
      downloadBlob(b.bytes, `${name}.zip`, 'application/zip');
      setStatus('routes_exported', { n: out.length, zip: `${name}.zip` }, { kind: 'ok' });
    }
    showRoutes();
  }

  /**
   * The work as a deposit (services/pack.js packWork): the project (which
   * recipe for which file, each by size and SHA-256), the recipes, the
   * data, each file's figure (SVG) under figures/, MANIFEST.sha256 and a
   * README. Opened again (or from its DOI), it gives the same figures.
   */
  async function makeWorkPackage(doiText) {
    const r = routing;
    if (!r) return;
    try {
      const doi = packDoi(doiText);
      if (doiText.trim() && !doi) setStatus('pack_doi_ignored', { doi: doiText.trim() }, { kind: 'warn' });
      const got = await renderAllRouted({ format: 'svg' });
      if (!got) return;
      const name = r.project ? (parseYAML(r.project.text)?.project || t('pack_work_name')) : (r.recipes.length === 1 ? r.recipes[0].name : t('pack_work_name'));
      const folder = packName(name);
      const entries = [], sums = [];
      const add = async (path, bytes) => {
        const b = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
        entries.push({ name: `${folder}/${path}`, bytes: b });
        sums.push({ name: path, sha256: await sha256Hex(b) });
      };
      const used = new Set();
      const fileOf = new Map(r.recipes.map((rec) => [rec.id, recipeFileName(rec.of || rec.id, used)]));
      const groups = new Map();
      const infos = [];
      for (const x of got.todo) {
        const f = r.files.find((q) => q.name === x.name);
        if (!f) continue;
        const bytes = new Uint8Array(await f.arrayBuffer());
        const info = { name: pathOf(f), size: bytes.length, sha256: await sha256Hex(bytes) };
        infos.push(info);
        await add(info.name, bytes);
        const key = x.recipe || '';
        if (!groups.has(key)) groups.set(key, { recipe: x.recipe ? fileOf.get(x.recipe) : null, label: t('routes_plain'), files: [] });
        groups.get(key).files.push(info);
      }
      const recipeNames = [];
      for (const rec of r.recipes) {
        if (![...groups.keys()].includes(rec.id)) continue;
        // The recipe as given, without the files a project gave it (the project says those now).
        let text = rec.text;
        try { const c = parseYAML(text); if (c && typeof c === 'object' && 'files' in c && !rec.of) { delete c.files; text = stringifyYAML(c); } } catch { /* as given */ }
        recipeNames.push(fileOf.get(rec.id));
        await add(fileOf.get(rec.id), text);
      }
      const project = packWork({ name, groups: [...groups.values()] });
      await add(RECIPE_FILE, `# ${t('pack_work_header')}\n${stringifyYAML(project)}\n`);
      const figures = [];
      for (const o of got.out) { const p = `figures/${o.name}`; figures.push(p); await add(p, o.bytes); }
      entries.push({ name: `${folder}/MANIFEST.sha256`, bytes: packManifest(sums) });
      entries.push({ name: `${folder}/README.txt`, bytes: packReadme({ name, files: infos, doi, base: PUBLIC_URL, kind: 'work', recipes: recipeNames, figures, manifest: true }, t) });
      downloadBlob(makeZip(entries), `${folder}.zip`, 'application/zip');
      setStatus('pack_work_done', { zip: `${folder}.zip`, n: infos.length, k: recipeNames.length }, { kind: 'ok' });
    } catch (err) {
      console.error(err);
      setStatus('status_error', { message: err.message }, { kind: 'error' });
    }
    showRoutes();
  }

  // The files taken: one figure, or one per file when the recipe exports.
  async function runFiles() {
    setStatus('status_files_ready', { n: archivos.length });
    // A recipe that exports turns several files into several figures:
    // each one is opened, treated, focused and exported in turn.
    if (archivos.length > 1 && activeRecipe?.recipe.export?.auto) {
      const all = archivos;
      for (const f of all) {
        archivos = [f];
        freshFile = true;
        await procesar();
        await new Promise((r) => setTimeout(r, 400));
      }
      archivos = all;
      setStatus('recipe_batch_done', { n: all.length, name: recipeName(activeRecipe) }, { kind: 'ok' });
      return;
    }
    // Several files and no export: together (one figure, each file a
    // curve) or each (one figure per file, listed). The recipe says so
    // (open_several), or the choice made once; else asked, the proposal chosen.
    if (archivos.length > 1) {
      const how = activeRecipe?.recipe.openSeveral || state.openSeveral || await askSeveral(archivos);
      if (how) {
        state.openSeveral = how;
        if (activeRecipe) activeRecipe.recipe.openSeveral = how;
        if (how === 'together') return openTogether(archivos);
        return openEach(archivos);
      }
    }
    freshFile = true;
    return procesar();
  }

  /** The question for several files, with a proposal: together when they look alike (one kind of file, a dozen or fewer). */
  async function askSeveral(files) {
    const ext = new Set(files.map((f) => (f.name.match(/\.[^.]+$/)?.[0] || '').toLowerCase()));
    const proposal = ext.size === 1 && files.length <= 12 && !activeRecipe?.recipe.design ? 'together' : 'each';
    const answers = await askQuestions([{
      id: 'several', key: 'several.ask', params: { n: files.length },
      options: [{ value: 'together', key: 'several.together' }, { value: 'each', key: 'several.each' }],
      default: proposal,
    }], { title: t('several.title', { n: files.length }), intro: t('several.intro') });
    return answers ? answers.several : null;
  }

  /** Every file as curves of one figure (services/batch.js series mode: one X, the others interpolated onto it). */
  async function openTogether(files) {
    setStatus('status_processing');
    const res = await runBatch(files, {
      compile: (file, options) => onProcesar(file, options),
      pipeline: [], units: { xUnit: state.science.xUnit, yQuantity: state.science.yQuantity }, columns: {},
      concUnit: state.science.concUnit, pattern: '', mode: 'series',
    });
    if (!res.series) { setStatus('several.failed', { n: files.length }, { kind: 'error' }); return; }
    currentFileName = files[0].name;
    // The curves by their files' names, without the extension.
    res.series.labels = Object.fromEntries(Object.entries(res.series.labels).map(([i, v]) => [i, String(v).replace(/\.[^.]+$/, '')]));
    openSeriesTable(res.series, { name: t('several.together_name', { n: files.length }) });
    // The recipe's treatment, styles and view, on the curves together.
    if (activeRecipe) await finishRecipe(activeRecipe, null);
    const failed = res.files.filter((f) => f.status !== 'ok').map((f) => f.name);
    setStatus('several.opened_together', { n: files.length - failed.length, key: 'open_several: together', more: failed.length ? ` ${t('several.left_out', { list: failed.join(', ') })}` : '' }, { kind: failed.length ? 'warn' : 'ok' });
  }

  /** Each file its own figure: listed (the panel of projects), the first opened. */
  async function openEach(files) {
    const rec = activeRecipe ? { id: activeRecipe.source || 'recipe', name: recipeName(activeRecipe), text: activeRecipe.text || stringifyYAML(activeRecipe.config || {}), config: activeRecipe.config || {}, files: activeRecipe.recipe.files || [], expect: activeRecipe.recipe.expect || null } : null;
    routing = { recipes: rec ? [rec] : [], files, choices: new Map(files.map((f) => [f.name, rec ? rec.id : null])), current: '' };
    await routeAll();
    showRoutes();
    await openRouted(files[0].name);
    setStatus('several.opened_each', { n: files.length, key: 'open_several: each' }, { kind: 'ok' });
  }

  const takeFiles = async (files) => {
    let all = Array.from(files || []);
    // Nothing chosen (a picker closed without a file: Safari still says
    // "change"): what is open stays open.
    if (!all.length) return;
    all = await openArchives(all);
    if (!all.length) return;
    const yamls = all.filter((f) => /\.ya?ml$/i.test(f.name));
    let recipeArrived = false;
    // Several recipes with data files: each file goes to its recipe.
    {
      const recipesHere = [];
      let poster = false;
      for (const f of yamls) {
        try {
          const text = await f.text();
          const config = parseYAML(text) || {};
          if (isInfographic(config)) poster = true;
          else if (isRecipe(config) && !isProjectConfig(config)) recipesHere.push({ f, text, config });
        } catch { /* said when it is read below */ }
      }
      const data = all.filter((f) => !/\.ya?ml$/i.test(f.name));
      // A project that says which recipe goes with which files (services/project.js).
      const texts = [];
      for (const f of yamls) { try { texts.push({ id: pathOf(f), path: pathOf(f), text: await f.text(), f }); } catch { /* unreadable: said below */ } }
      const work = !poster && data.length ? findWorkProject(texts) : null;
      if (work) {
        const p = projectRecipes(work.config, texts.filter((x) => x !== work.yaml));
        if (work.config.samples) samplesPanel.loadProjectText(work.yaml.text);
        waiting = null;
        renderWait(null);
        const recipes = p.recipes.map((r) => ({ id: r.id, name: r.name, text: r.text, config: r.config, files: expectedFiles(r.files), expect: r.config.expect || null, of: r.of }));
        // The files the project names; the rest (its figures, a README) are left aside, and said.
        const taken = routeFiles(recipes.map((r) => ({ id: r.id, files: r.files })), data.map((f) => ({ name: f.name, path: pathOf(f) })));
        const mine = data.filter((f, k) => taken[k].recipe || taken[k].candidates.length);
        const aside = data.filter((f) => !mine.includes(f)).map((f) => pathOf(f));
        routing = {
          recipes, files: mine, choices: new Map(), current: '',
          project: { path: work.yaml.path, text: work.yaml.text },
        };
        const said = [...p.problems.map((q) => t(`sci.work.problem.${q.code}`, q.params)), ...(p.unused.length ? [t('sci.work.unused', { list: p.unused.join(', ') })] : []), ...(aside.length ? [t('sci.work.aside', { n: aside.length, list: aside.slice(0, 6).join(', ') + (aside.length > 6 ? '…' : '') })] : [])];
        setStatus('project_work_loaded', { name: p.name || work.yaml.id, n: p.recipes.length, more: said.length ? ` ${said.join(' ')}` : '' }, { kind: said.length ? 'warn' : 'ok' });
        await routeAll();
        showRoutes();
        const first = routing.routes.find((x) => x.recipe);
        if (first) await openRouted(first.name);
        return;
      }
      // An infographic's YAML leads: its panels name their recipes.
      if (recipesHere.length >= 2 && data.length && !poster) {
        waiting = null;
        renderWait(null);
        routing = {
          recipes: recipesHere.map(({ f, text, config }) => ({
            id: f.name, name: config.recipe?.name || f.name.replace(/\.ya?ml$/i, ''), text, config,
            files: expectedFiles(config.files), expect: config.expect || null,
          })),
          files: data, choices: new Map(), current: '',
        };
        setStatus('status_processing');
        await routeAll();
        showRoutes();
        const first = routing.routes.find((x) => x.recipe);
        if (first) await openRouted(first.name);
        return;
      }
      // More files while the routes are open: they join them.
      if (routing && !recipesHere.length && data.length) {
        for (const f of data) {
          routing.files = routing.files.filter((g) => g.name !== f.name);
          routing.files.push(f);
        }
        await routeAll();
        showRoutes();
        return;
      }
      if (recipesHere.length) { routing = null; renderRoutes(null); }
    }
    archivos = all.filter((f) => !/\.ya?ml$/i.test(f.name));
    pendingConfigPatch = null;
    // An infographic takes the whole folder.
    for (const f of yamls) {
      const text = await f.text();
      let config = null;
      try { config = parseYAML(text); } catch { config = null; }
      if (isInfographic(config)) {
        try { await runInfographic(text, f.name, archivos, yamls.filter((y) => y !== f)); }
        catch (err) { console.error(err); setStatus('status_error', { message: err.message }, { kind: 'error' }); }
        return;
      }
    }
    for (const f of yamls) {
      try {
        const text = await f.text();
        // A project (samples and their styles) replaces the current one.
        if (isProjectConfig(parseYAML(text) || {})) {
          const n = samplesPanel.loadProjectText(text);
          setStatus('project_loaded', { name: f.name, n }, { kind: 'ok' });
          continue;
        }
        const config = archivos.length ? (parseYAML(text) || {}) : null;
        if (config && !isRecipe(config)) { pendingConfigPatch = configToStatePatch(config); continue; }
        const r = await activateRecipeText(text, f.name, { applyToCurrent: !archivos.length });
        if (r?.recipe !== false) recipeArrived = true;
      } catch (err) {
        setStatus('recipe_invalid', { name: f.name, message: err.message }, { kind: 'error' });
        return;
      }
    }
    // A recipe that lists its data waits for them: from the drop that
    // brought it, and the drops that follow until they are all here.
    const expected = activeRecipe?.recipe.files || [];
    if (recipeArrived && !expected.length) { waiting = null; renderWait(null); }
    if (expected.length && (recipeArrived || waiting?.recipe === activeRecipe)) {
      if (recipeArrived || !waiting) waiting = { recipe: activeRecipe, files: [] };
      for (const f of archivos) {
        waiting.files = waiting.files.filter((g) => g.name !== f.name);
        waiting.files.push(f);
      }
      const ready = await checkWaiting();
      if (!ready) { archivos = []; return; }
      archivos = ready;
    }
    if (!archivos.length) { if (!yamls.length) setStatus('status_waiting'); return; }
    return runFiles();
  };
  input.addEventListener('change', (e) => {
    takeFiles(e.target.files);
    input.value = '';
  });
  // A case from the empty screen: its data file and recipe, as if dropped together.
  initTryCases(async (c) => {
    setStatus('try_loading', { name: t(`try_${c.id}_title`) });
    let files;
    try {
      files = await Promise.all([c.file, c.recipe].map(async (p) => {
        const r = await fetch(new URL(p, document.baseURI));
        if (!r.ok) throw new Error(p);
        return new File([await r.blob()], p.split('/').pop(), { type: p.endsWith('.yaml') ? 'application/yaml' : 'text/plain' });
      }));
    } catch (err) {
      setStatus('tpl_failed', { file: err.message }, { kind: 'error' });
      return;
    }
    await takeFiles(files);
    // The result first: that is what the case shows.
    if (columnasGlobales) document.querySelector('.inspector__tab[data-tab="results"]')?.click();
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
    const at = { clientX: e.clientX, clientY: e.clientY };
    filesFromDrop(e.dataTransfer).then((files) => receiveDropped(files, at));
  });
  // The desktop app takes drops itself and hands the files over (src/desktop.js).
  onDesktopDrop({
    over: (on) => { dragDepth = 0; document.body.classList.toggle('is-dragging', on); },
    drop: (files, at) => { if (files.length) receiveDropped(files, at); },
  });
  // Opened with files (double click, "Open with"): they open as if dropped.
  launchedFiles().then((files) => { if (files.length) takeFiles(files); });

  /**
   * A link (#doi=…, #zenodo=…, #url=…) opens an analysis: one question,
   * then its recipes and data downloaded (services/link.js, remote.js) and
   * taken as if dropped. A recipe that lists its data waits for them and
   * downloads them from the deposit; otherwise the deposit's files come
   * in whole (archives opened by takeFiles).
   */
  async function openFromLink(target) {
    fromLink = true;
    try { await openLinked(target); } finally { fromLink = false; }
  }

  async function openLinked(target) {
    // A recipe written in the link: nothing to download, nothing to ask.
    if (target.recipe !== undefined) {
      const { config, problems } = fromCompact(target.recipe);
      // Not an app error (a newer link, or not a recipe): a warning, with no report link.
      if (!config) { setStatus(`link.${problems[0]?.code || 'COMPACT_NOT_ONE'}`, problems[0]?.params || {}, { kind: 'warn' }); return; }
      config.recipe = { name: t('link_recipe_name') };
      const r = await activateRecipeText(stringifyYAML(config), 'link', { applyToCurrent: !!columnasGlobales });
      const steps = config.pipeline?.length || 0;
      const said = problems.map((p) => t(`link.${p.code}`, p.params)).join(' ');
      if (r?.recipe !== false) setStatus(columnasGlobales ? 'link_recipe_applied' : 'link_recipe_ready', { n: steps, more: said ? ` ${said}` : '' }, { kind: said ? 'warn' : 'ok' });
      return;
    }
    if (!(await askLink(target)) || target.error) return;
    const say = (key, params) => setStatus(key, params);
    try {
      if (target.url) {
        say('link_fetching', { host: hostOf(target.url) });
        const name = decodeURIComponent(new URL(target.url).pathname.split('/').pop() || 'file');
        const f = await fetchFile(target.url, name, { limit: MAX_BYTES, viaApp });
        openedFrom = { url: target.url };
        await takeFiles([f]);
        if (waiting && !waiting.busy) await downloadMissing();
        renderRecipeChip();
        return;
      }
      say('link_fetching', { host: 'zenodo.org' });
      const listing = zenodoFilesOf(await getJson(zenodoApi(zenodoId(target.doi))));
      const { recipes, data, archives } = sortDeposit(listing);
      if (!recipes.length && !data.length && !archives.length) { setStatus('link_empty', { doi: target.doi }, { kind: 'warn' }); return; }
      openedFrom = { doi: target.doi };
      let budget = MAX_BYTES;
      const get = async (list) => {
        const out = [];
        for (const [i, d] of list.entries()) {
          say('link_downloading', { i: i + 1, n: list.length, name: d.name });
          const f = await fetchFile(d.url, d.name, { limit: budget, viaApp });
          budget -= f.size;
          out.push(f);
        }
        return out;
      };
      const yamls = await get(recipes);
      // One recipe that lists its data: it waits for them and takes them
      // from the deposit (by name, pattern, or inside its archives).
      const configs = await Promise.all(yamls.map(async (f) => { try { return parseYAML(await f.text()) || {}; } catch { return {}; } }));
      const lists = configs.filter((c) => isRecipe(c) && !isInfographic(c) && !isProjectConfig(c));
      if (lists.length === 1 && expectedFiles(lists[0].files).length) {
        await takeFiles(yamls);
        if (waiting) { waiting.listing = listing; await downloadMissing(); }
      } else {
        // Otherwise the deposit whole: recipes, data and archives.
        await takeFiles([...yamls, ...(await get([...data, ...archives]))]);
      }
      renderRecipeChip();
    } catch (err) {
      setStatus(`remote.${err.code || 'REMOTE_REFUSED'}`, { host: target.doi ? 'zenodo.org' : hostOf(target.url), name: err.params?.name || '', status: err.params?.status || '' }, { kind: 'error' });
    }
  }
  {
    const fromHash = () => { const target = parseLink(window.location.hash); if (target) openFromLink(target); };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    // The desktop app opened with a vispectra:// link.
    launchedLink().then((l) => { const target = parseAppLink(l); if (target) openFromLink(target); });
    // Opened again while open: the same window takes the files or the link.
    onDesktopOpened((files, link) => {
      if (files.length) takeFiles(files);
      const target = link ? parseAppLink(link) : null;
      if (target) openFromLink(target);
    });
    // Files shared to the installed app (share_target: sw.js kept them in
    // this device's cache), or opened with it (file_handlers: launchQueue).
    if (new URLSearchParams(window.location.search).has('shared')) openShared();
    if ('launchQueue' in window) {
      window.launchQueue.setConsumer(async (params) => {
        if (!params?.files?.length) return;
        const files = [];
        for (const handle of params.files) { try { files.push(await handle.getFile()); } catch { /* not readable: left out */ } }
        if (files.length) await takeFiles(files);
      });
    }
  }

  /** The files shared to Vispectra, taken from the cache sw.js kept them in, then forgotten. */
  async function openShared() {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    if (!('caches' in window)) return;
    try {
      const cache = await caches.open('vispectra-shared');
      const listed = await cache.match(new URL('__shared/list.json', document.baseURI).href);
      if (!listed) return;
      const list = await listed.json();
      const files = [];
      for (const it of list) {
        const r = await cache.match(it.at);
        if (r) files.push(new File([await r.blob()], it.name, { type: it.type }));
      }
      for (const key of await cache.keys()) await cache.delete(key);
      if (files.length) {
        setStatus('shared_received', { n: files.length });
        await takeFiles(files);
      }
    } catch (err) {
      console.error(err);
    }
  }

  function receiveDropped(files, at) {
    // Only pictures, over a figure in Figure mode: notes (a scheme from
    // ChemDraw, a logo). With data or a YAML they go on as files (a
    // folder for an infographic carries its logo).
    if (files.length && files.every(isPictureFile) && columnasGlobales && currentMode() === 'figure') {
      annotationsPanel.addPictures(files, at);
      return;
    }
    takeFiles(files);
  }

  // The files of a drop, those inside dropped folders included.
  async function filesFromDrop(dt) {
    const entries = Array.from(dt.items || []).map((it) => it.webkitGetAsEntry?.()).filter(Boolean);
    if (!entries.length || !entries.some((e) => e.isDirectory)) return Array.from(dt.files || []);
    const out = [];
    // Each file keeps its path inside the drop (drs/blanco.csv): a recipe
    // may name files by folder. Only a name: never used on disk.
    const walk = async (entry) => {
      if (entry.isFile) {
        const f = await new Promise((res, rej) => entry.file(res, rej));
        try { Object.defineProperty(f, 'path', { value: cleanPath(entry.fullPath || f.name) }); } catch { /* frozen */ }
        out.push(f);
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        let batch;
        do {
          batch = await new Promise((res, rej) => reader.readEntries(res, rej));
          for (const e of batch) await walk(e);
        } while (batch.length);
      }
    };
    for (const e of entries) await walk(e);
    return out.sort((a, b) => pathOf(a).localeCompare(pathOf(b)));
  }

  // ── Process (automatic when a file arrives; the button re-runs it) ──
  botonProcesar.addEventListener('click', () => procesar());

  /**
   * The table of a file whose shape needs one more step, or null to keep
   * the table as read. The active recipe can answer (layout: apply|keep);
   * otherwise the user is asked, with the proposed reading selected.
   * Cancel keeps the table as read.
   */
  async function chooseLayout(result, file) {
    const [proposal] = detectLayouts(result);
    if (!proposal) return null;
    const q = layoutQuestion(proposal);
    let answer = activeRecipe?.recipe?.layout === 'keep' ? 'keep'
      : activeRecipe?.recipe?.layout === 'apply' ? q.default : undefined;
    if (answer === undefined) {
      const answers = await askQuestions([q], { title: t('layout.title', { file }), intro: t('layout.intro') });
      answer = answers ? answers.layout : 'keep';
    }
    const choice = layoutChoice(answer);
    if (choice === null) return null;
    const table = applyLayout(proposal, result, choice);
    return { ...table, names: layoutNames(table, result, guessColumnNames) };
  }

  async function procesar() {
    if (archivos.length === 0) return setStatus('status_waiting');
    const name = archivos[0].name;
    setStatus('status_processing');

    try {
      // The active recipe may say how to read commas the file leaves open.
      const commas = activeRecipe?.config?.data?.commas || null;
      let result = await onProcesar(archivos[0], commas ? { commas } : {});

      if (result && result.status === 'needs_disambiguation') {
        const resolutions = await openDisambiguationModal(result.ambiguities);
        if (!resolutions) return setStatus('status_failed', { name }, { kind: 'error' });
        setStatus('status_processing');
        result = await onProcesar(archivos[0], { resolutions });
      }

      if (!result || result.status === 'failed') {
        const errors = (result?.diagnostics || []).filter((d) => d.severity === 'error');
        const codes = errors.slice(0, 5).map((d) => d.code);
        // What the reader said, in words (the codes stay in the record).
        const said = [...new Set(errors.map((d) => readDiagText(d, { name })))].slice(0, 5);
        // Not a table at all (an old .xls, an image…): say what it was.
        const why = codes.find((c) => hasTranslation(`read_error.${c}`));
        // A file Vispectra does not read is no bug to report; a workbook
        // it could not unpack may be.
        if (why) return setStatus(`read_error.${why}`, { name }, { kind: why === 'READ_ZIP_BROKEN' ? 'error' : 'warn' });
        return setStatus('status_failed', { name }, {
          kind: 'error',
          detail: said.length ? { key: 'status_failed', params: { name }, extra: `\n${said.join('\n')}` } : null,
        });
      }

      if (result.status === 'ok' || result.status === 'partial') {
        if (freshFile) {
          resetForNewFile();
          if (pendingConfigPatch) applyConfigPatch(pendingConfigPatch);
          pendingConfigPatch = null;
          refreshPanels();
          // A new file: the undo history starts over.
          history.reset();
        }
        freshFile = false;
        // Spectra in rows, X declared in the header, x/y pairs on different
        // grids: proposed, then asked (services/layout.js).
        const layout = await chooseLayout(result, name);
        const { unique, originalIndices } = layout
          ? { unique: layout.columns, originalIndices: layout.columns.map((_, i) => i) }
          : deduplicateColumns(result.columns);
        let autoSelect = Boolean(layout);
        let finalColumns = unique;
        let finalIndices = originalIndices;

        // A recipe that names its columns has answered already: its
        // indices count the file's columns as they are, duplicates
        // included (collapsing them would move the recipe's columns).
        const recipeNamesColumns = Boolean(activeRecipe?.config?.columns);
        if (!layout && unique.length < result.columns.length && recipeNamesColumns) {
          finalColumns = result.columns;
          finalIndices = result.columns.map((_, i) => i);
        } else if (!layout && unique.length < result.columns.length) {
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
        // A first column of dates or times (compiler/dates.js): its place now.
        state.xDatesFile = result.datetime && !layout ? { ...result.datetime, column: finalIndices.indexOf(result.datetime.column ?? 0) } : null;
        // Times written in the header (t_0, t_5s, 2 min…): a suggestion.
        // Sample names in the header become the series names.
        if (layout) {
          currentNames = layout.names;
          // Times written in the new names (transposed rows called "30 min"…).
          const line = finalColumns.map((_, i) => currentNames[i] || '').join('\t');
          timesPanel.setSuggestion(guessColumnTimes([line], finalIndices));
        } else {
          timesPanel.setSuggestion(guessColumnTimes(result.preamble || [], finalIndices, result.firstRow));
          currentNames = guessColumnNames(result.preamble || [], finalIndices, result.firstRow);
        }
        currentFileName = name;
        // The file as a table of runs too (text columns kept): science/doe.
        await doePanel.setFile(archivos[0]);
        {
          const info = { name, size: archivos[0]?.size ?? null, sha256: null };
          currentFileInfo = info;
          Promise.resolve(archivos[0]?.arrayBuffer?.()).then((b) => (b ? sha256Hex(b) : null)).then((h) => { info.sha256 = h; }).catch(() => {});
        }
        currentReading = readingOf(result, {
          ...(layout ? { layout: layout.kind || 'changed', ...(layout.note ? { layout_note: t(layout.note.key, layout.note.params) } : {}) } : {}),
          ...(finalColumns.length < result.columns.length ? { duplicate_columns_merged: result.columns.length - finalColumns.length } : {}),
        });
        science.setDeclaredUnits(result.units);
        resetView();
        // The active recipe picks the columns before the panel is built.
        // per_file: the keys of the recipe that change for this file.
        const fileRecipe = activeRecipe ? recipeEntryForFile(activeRecipe, name, pathOf(archivos[0])) : null;
        const recipeColumns = fileRecipe ? await chooseColumns(fileRecipe.recipe) : null;

        setStatus('status_loaded', { name, cols: finalColumns.length, rows: result.totalRows }, {
          kind: result.status === 'ok' ? 'ok' : 'warn',
          detail: {
            key: 'status_loaded_detail',
            params: { status: result.status, cols: finalColumns.length, from: result.columns.length, rows: result.totalRows, failed: result.failedRows },
          },
        });

        // A workbook: which sheet was read, and the others with numbers.
        const sheetDiag = result.diagnostics.find((d) => d.code === 'XLSX_SHEET');
        if (sheetDiag?.params.others) {
          setStatus('xlsx_other_sheets', { name, sheet: sheetDiag.params.sheet, others: sheetDiag.params.others }, { kind: 'warn' });
        } else if (sheetDiag) {
          setStatus('status_loaded', { name: `${name} › ${sheetDiag.params.sheet}`, cols: finalColumns.length, rows: result.totalRows }, { kind: 'ok' });
        }

        if (layout?.note) setStatus('layout.loaded', { name, note: t(layout.note.key, layout.note.params) }, { kind: 'ok' });
        // A reader's warning (a file cut short, JCAMP checks that failed):
        // said last, so no note of the layout covers it.
        const warned = [...new Set((result.diagnostics || []).filter((d) => d.severity === 'warn').map((d) => readDiagText(d, { name })))];
        if (warned.length) setStatus('read.warned', { name, text: warned.slice(0, 3).join(' ') }, { kind: 'warn' });

        prepararRolePanel(finalColumns.length, finalIndices, autoSelect, onSelectionChange, finalColumns, onSeriesToggle, currentNames);

        if (rolePanel) rolePanel.style.display = 'flex';
        document.body.classList.add('has-data');
        mosaicPanel?.render();
        annotationsPanel?.render();
        fitPlot();
        if (fileRecipe && recipeColumns) {
          await finishRecipe(fileRecipe, recipeColumns);
          if (fileRecipe !== activeRecipe && activeRecipe) { activeRecipe.notes = fileRecipe.notes; renderRecipeChip(); }
        }
        else if (toggleAutoPlot && toggleAutoPlot.checked) actualizarGrafico();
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

  /**
   * Draws the figure as it is exported (its export size, SVG only), runs
   * fn on it and draws it back as on screen.
   */
  async function withExportFigure(fn) {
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
      return await fn(document.getElementById('spectrumSvg'));
    } finally {
      state.exportMode = false;
      if (fitted) {
        state.frame.fit = true;
        state.frame.width = fitted.width;
        state.frame.height = fitted.height;
        fitPlot();
      }
      actualizarGrafico();
    }
  }

  // Exports the figure; awaited by recipes that export each file.
  async function exportFigure() {
    if (!botonExportar || botonExportar.disabled) return;
    const prevStatus = status;
    botonExportar.disabled = true;
    setStatus('export_preparing');
    try {
      const result = await withExportFigure(async (svg) => {
        setStatus('export_exporting');
        const transparent = !!(exportTransparent && exportTransparent.checked);
        return exportarPlot(svg, selectFormat.value, { transparent, name: state.exportName, dpi: chosenDpi(), ...(exportSink ? { sink: exportSink } : {}) });
      });
      // With its report (the checkbox, or a recipe's export.report), named as the figure.
      const kind = exportReport?.checked ? (state.exportReportKind || 'html') : null;
      if (kind) {
        const f = await reportFile(kind, state.exportName || null);
        if (f && exportSink) exportSink(new TextEncoder().encode(f.text), f.name, f.mime);
        else if (f) downloadBlob(f.text, f.name, f.mime);
      }
      const notice = exportNotice(result);
      if (notice) setStatus(notice.key, notice.params, { kind: notice.kind });
      else { status = prevStatus; renderStatus(); }
    } catch (err) {
      console.error('Export failed:', err);
      setStatus('status_error', { message: `${t('export_failed')}: ${err.message}` }, { kind: 'error' });
    } finally {
      botonExportar.disabled = false;
    }
  }

  /**
   * The figure on screen as a mosaic panel: its SVG as exported, the same
   * without its legend (for a shared one) and the entries of its legend.
   */
  async function captureFigure() {
    if (!columnasGlobales) return null;
    // As exported: without the screen's own layers (a pinned point, handles).
    const serialize = (svg) => new XMLSerializer().serializeToString(exportableCopy(svg));
    return withExportFigure(async (svg) => {
      const panel = {
        name: currentFileName || '',
        // Its file and its recipe: the panel can be edited, redrawn and
        // saved as a YAML (services/infographic.js).
        file: archivos[0] && archivos[0].name === currentFileName ? archivos[0] : null,
        fileName: currentFileName || '',
        recipe: (() => {
          const r = panelRecipe(stateToConfig(state));
          // The columns as drawn: X and the series shown (not "auto").
          const xs = Number(document.getElementById('selectX')?.value);
          r.columns = { ...(r.columns || {}), x: Number.isInteger(xs) ? xs : (r.columns?.x ?? null), selected_y: getActiveYIndices() };
          return r;
        })(),
        svg: serialize(svg),
        // When it was drawn: a page warns if its data file changed after.
        capturedAt: Date.now(),
        entries: (state.lastLegendEntries || []).map((e) => ({ ...e })),
        // Its results (value ± error), for the page's key numbers bound to them.
        results: lastRun ? flattenResults(lastRun.full.results, (c) => (c === null || c === undefined ? '' : seriesLabel(c))) : [],
        tables: lastRun ? resultTables(lastRun.full.results, (c) => (c === null || c === undefined ? '' : seriesLabel(c))) : [],
        samples: [...new Set(getActiveYIndices().map((i) => state.seriesConfig[i]?.linkedSample).filter(Boolean))],
      };
      panel.svgBare = panel.svg;
      if (state.graphConfig.legend.show) {
        state.graphConfig.legend.show = false;
        try {
          actualizarGrafico();
          panel.svgBare = serialize(svg);
        } finally {
          state.graphConfig.legend.show = true;
        }
      }
      return panel;
    });
  }

  botonExportar?.addEventListener('click', () => exportFigure());

  if (botonExportCsvRaw) {
    botonExportCsvRaw.addEventListener('click', () => {
      const selectX = document.getElementById('selectX');
      if (!selectX) return;
      const xIndex = parseInt(selectX.value);
      exportarCSV(columnasGlobales, xIndex, getActiveYIndices(), state.science.pipeline, false, { ...scienceOptions(), dates: state.xDatesFile?.column === xIndex ? state.xDatesFile : null });
    });
  }

  if (botonExportCsvProcessed) {
    botonExportCsvProcessed.addEventListener('click', () => {
      const selectX = document.getElementById('selectX');
      if (!selectX) return;
      const xIndex = parseInt(selectX.value);
      exportarCSV(columnasGlobales, xIndex, getActiveYIndices(), state.science.pipeline, true, { ...scienceOptions(), dates: state.xDatesFile?.column === xIndex ? state.xDatesFile : null });
    });
  }

  function actualizarGrafico() {
    if (!columnasGlobales) return;
    scheduleSnapshot();
    const selectX = document.getElementById('selectX');
    if (!selectX) return;
    const xIndex = parseInt(selectX.value);
    const yIndices = getActiveYIndices();

    // Series of a sample of the project take its style (services/samples.js).
    applySamples(state.project, state.seriesConfig, yIndices, {
      nameOf: (i) => currentNames?.[i] || state.seriesConfig[i]?.label || '',
      fileName: currentFileName || '',
      palette: state.defaultColors,
      locked: state.seriesConfigLocked,
    });
    // (Colour by a value changes the colours the list shows too.)
    const linkSig = yIndices.map((i) => `${i}:${state.seriesConfig[i]?.linkedSample || ''}:${state.seriesConfig[i]?.color || ''}`).join('|') + JSON.stringify(state.graphConfig.colorBy || null);
    if (linkSig !== lastLinkSig) {
      lastLinkSig = linkSig;
      refreshRolePanelFromState();
      samplesPanel.render();
    }

    science.setXValues(columnasGlobales[xIndex]);
    science.setYValues(yIndices.map((i) => columnasGlobales[i]));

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
    // Without units, the names in the file's header ("Temperature (K)").
    // For y, a column name only when it names a quantity ("Absorbance",
    // "%T"): "t_0s" or "Sample A" name a series, and go in the legend.
    const yName = yIndices.length === 1 ? currentNames?.[yIndices[0]] : null;
    state.axisDefaults = {
      xUnit: u.xUnit || null,
      x: u.xUnit && u.xUnit !== 'unknown' ? t(`sci.unit.${u.xUnit}`) : (currentNames?.[xIndex] || null),
      y: u.yQuantity && u.yQuantity !== 'unknown' ? t(`sci.qty.${u.yQuantity}`) : (looksLikeQuantityName(yName) ? yName : null),
    };
    // What analysis steps drew (peak marks, fitted bands…) stays on the
    // figure, and so in the export, unless the step's 📌 is off. The
    // preview (👁) of step k adds that step's own curves on its input.
    const overlays = previewing
      ? [...(shown.figureOverlays || []), ...full.overlays.filter((o) => o.step === k)]
      : (full.figureOverlays || []);

    lastRun = { full, xIndex, yIndices };
    auditPanel?.setAudit(full.audit);
    science.setDiagnostics(full.diagnostics);
    science.setResults(full.results);
    science.setOutputUnits(previewing ? null : full.units);
    resultsPanel.setResults(full.results, { columnLabel: resultLabel, step: science.selected() });
    timesPanel.render();
    const count = document.getElementById('resultsCount');
    if (count) count.textContent = full.results.length ? String(new Set(full.results.map((r) => r.step)).size) : '';

    // Error bars (± another column) are drawn only on values no step
    // has changed: a normalized or smoothed curve is not what they measured.
    const errs = errorColumns(columns, yIndices, state.seriesConfig, full.changed || []);
    state.errorValues = errs.values;
    const errorsOff = errs.off.map(seriesLabel);
    if (errorsOff.length) {
      if (status.key !== 'errorbars_off') statusBeforeErrors = status;
      setStatus('errorbars_off', { series: errorsOff.join(', ') }, { kind: 'warn' });
    } else if (status.key === 'errorbars_off' && statusBeforeErrors) {
      status = statusBeforeErrors;
      renderStatus();
    }

    // Overlays become extra plotted columns, styled from their parent series (plot/plotTable.js).
    const table = plotTable({
      columns, xIndex, yIndices, overlays, results: full.results, steps,
      seriesConfig: state.seriesConfig, seriesLabel, t,
      labelUnit: u.xUnit && u.xUnit !== 'unknown' ? unitSymbol(u.xUnit) : '',
    });
    const plotColumns = table.columns;
    const plotY = table.yIndices;
    state.overlayConfig = table.overlayConfig;
    onGraficar(plotColumns, xIndex, plotY);
    // Several quantities on one X: offer to stack them.
    updateStackHint({
      cols: yIndices.map((i) => plotColumns[i] || []),
      names: yIndices.map((i) => state.seriesConfig[i]?.label || currentNames?.[i] || ''),
      key: `${currentFileName || ''}|${yIndices.join(',')}`,
      onApply: () => { refreshPanels(); actualizarGrafico(); },
    });
    updateLogHint({
      xs: plotColumns[xIndex] || [],
      key: currentFileName || '',
      onApply: () => { refreshPanels(); actualizarGrafico(); },
    });
    // The frame's proportions may have changed (legend, frame preset):
    // refit, and redraw once at the new size so the canvas stays sharp.
    // Twice at most: the legend's width depends on the plot's height.
    for (let pass = 0; pass < 2 && fitPlot(); pass++) onGraficar(plotColumns, xIndex, plotY);
    scheduleFigureChecks();
  }
}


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
    // A step's field choosing positions on the plot takes the click.
    if (science.takePick?.(d.x)) { unpin(); return; }
    pinnedX = d.x;
    science.setQuickX(d.x);
    // The x is read on the tag of the line; here only what to do there.
    const close = button('', t('sci.quick.unpin'), unpin, 'pin-actions__close');
    close.setAttribute('aria-label', t('sci.quick.unpin'));
    close.append(icon('close'));
    bar.replaceChildren(
      button(t('sci.quick.here_norm'), `${t('sci.op.normalize.at')}. ${t('sci.op.normalize.at.help')}`, () => science.addStep('normalize.at', pinnedX)),
      button(t('sci.quick.here_zero'), `${t('sci.op.baseline.offset')}. ${t('sci.op.baseline.offset.help')}`, () => science.addStep('baseline.offset', pinnedX)),
      close,
    );
    bar.hidden = false;
    // Under the x tag (20 px high), centered on the line, inside the figure.
    const w = wrapper.clientWidth, h = wrapper.clientHeight;
    const bw = bar.offsetWidth;
    const left = Math.max(4, Math.min(w - bw - 4, d.left * w - bw / 2));
    bar.style.left = `${left}px`;
    bar.style.top = `${Math.min(h - bar.offsetHeight - 4, d.top * h + 30)}px`;
  });
}
