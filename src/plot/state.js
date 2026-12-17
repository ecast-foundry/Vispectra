import { DEFAULT_SIZES } from './sizes.js';
function defaultAxis() {
  // limits: 'loose' (widened to labelled round numbers) | 'data';
  // maxTicks 0 and labelGap null: chosen from the axis (plot/ticks.js).
  // factor: a power of ten written once (×10⁴) so the numbers stay short:
  // 'auto' | 'off'; factorPower null: chosen from the numbers; factorAt:
  // 'axis' (at the end of the axis) | 'title' (in its title).
  return { scale: 'linear', mode: 'auto', count: 5, step: 0.5, format: 'auto', minor: 0, label: '', showMinorLabels: false, logNumbers: 'auto', dates: 'auto', invert: false, limits: 'loose', maxTicks: 0, labelGap: null, factor: 'auto', factorPower: null, factorAt: 'axis', factorForm: 'times', decimals: null, labelPad: null };
}

export const state = {
  // Samples of the work and their styles (services/samples.js); kept
  // across files and sessions, saved as a project YAML.
  project: { name: '', legend: 'sample', samples: [] },
  viewLimits: { minX: null, maxX: null, minY: null, maxY: null },
  // The view a reset returns to (double click, ↺ X/Y): null = all the data.
  homeView: null,
  viewHistory: [{ limits: { minX: null, maxX: null, minY: null, maxY: null }, axis: 'xy' }],
  historyIndex: 0,

  currentTool: 'zoom',
  isPinned: false,
  pinnedX: null,
  pinnedBounds: null,
  isDragging: false,
  dragStart: { x: 0, y: 0 },
  panStartLimits: null,

  // fit: the frame follows the plot pane (exported at exportWidth ×
  // exportHeight). Off by default: a fixed 800 × 500 frame (16:10) keeps
  // the plot's proportions in any window.
  frame: { width: 800, height: 500, mode: 'stretch', fit: false, exportWidth: 800, exportHeight: 500 },
  exportMode: false,
  // Annotations of the figure (plot/annotations.js) and their editor:
  // tool to place (null: select and move), the selected one, what the
  // last drawing put where (hit boxes, the data↔pixel mapping).
  annotations: [],
  annotationEditing: false,
  annotationTool: null,
  annotationSelected: null,
  annotationHits: [],
  annotationView: null,
  annotationUndo: [],
  annotationSpace: 'data',      // where new annotations are anchored: 'data' | 'frame'
  annotationPending: null,      // fields for the next one placed (the picture chosen for an image)
  // Legend entries of the last drawing (renderer.js), for the mosaic.
  lastLegendEntries: [],
  exportName: null,   // file name of exported figures, from a recipe (services/recipe.js)
  exportReportKind: null, // with the figure, its report: 'html', 'md' or 'json' (a recipe's export.report)
  zoomControlsHidden: false,

  columnConfig: {
    x: null,
    discard: [],
    selectedY: null,
  },

  axisConfig: {
    x: defaultAxis(),
    y: defaultAxis(),
  },

  graphConfig: {
    title: '',
    legend: { show: true, position: 'auto', layout: 'vertical' },
    // Several Y over one X (plot/stack.js).
    stack: { enabled: false, gap: 0, assign: {}, segments: [] },
    // ── Style (Tier 1 + 2) ──
    fontFamily: 'cm',          // 'cm' | 'serif' | 'sans'
    frame: true,               // full box around plot
    frameSides: '',            // '' (from frame) | 'box' | 'left_bottom' | 'left' | 'bottom' | 'none'
    axisColor: '',             // '' = black; '#rrggbb' for lines, ticks and numbers
    plotBackground: '',        // '' = none; '#rrggbb' behind the data
    gridColor: '',             // '' = light grey
    gridDash: 'solid',         // 'solid' | 'dashed' | 'dotted'
    titleAlign: 'center',      // 'center' | 'left' | 'right'
    tickDirection: 'in',       // 'in' | 'out' | 'inout'
    mirrorTicks: true,         // ticks on top + right (no labels)
    grid: 'none',              // 'none' | 'major' | 'both'
    legendFrame: 'thin',       // 'none' | 'thin' | 'default'
    useSuperExponent: true,    // ×10ⁿ with real superscript (else 1.5e-3)
    // ── Publication (S4, plot/sizes.js) ──
    template: 'screen',        // 'screen' | 'single_column' | 'double_column' | 'presentation' | 'custom'
    sizes: { ...DEFAULT_SIZES },  // pt: tick, label, title, legend, minor, axis, tickLength
    pointLabels: true,         // label marked points (peaks…) with their position (plot/layout.js)
    markers: 'none',           // shapes along the curves: 'none' | 'auto' (plot/markers.js)
    markerFill: 'filled',      // 'filled' | 'open'
    markerCount: 10,           // markers per curve in view
  },

  seriesConfig: {},
    seriesConfigLocked: false,
  seriesWidthLocked: true,
    masterWidth: 1,

  // ── Scientific processing (src/science/, ADR-0110) ──
  // pipeline: steps as in YAML { type, ...params, enabled? }
  // preview:  index of the step whose input + curves are shown, or null
  // selected: index of the step open in the inspector, or null
  science: { xUnit: 'unknown', yQuantity: 'unknown', timeUnit: 'min', concUnit: 'mg/L', pipeline: [], preview: null, selected: null },
  // Styles for curves drawn by the pipeline (baselines), keyed like seriesConfig.
  overlayConfig: {},

  // Okabe–Ito without its yellow (1.3:1 on white), black first: every pair
  // stays apart under simulated protan-, deutan- and tritanopia
  // (CIEDE2000 ≥ 10.9; the old palette had 0.3). docs/figure-practice.md.
  defaultColors: ['#000000', '#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9'],
  defaultStyles: ['solid', 'dashed', 'dotted', 'dashdot']
};

/**
 * A new file starts clean: what belongs to the data (columns, axes, the
 * title, data units, the treatment, series styles, the view) goes back
 * to the defaults. The look of the figure (template, fonts, legend,
 * markers, frame) is kept. Series styles are kept when they are locked.
 */
export function resetForNewFile() {
  state.columnConfig = { x: null, discard: [], selectedY: null };
  state.axisConfig = { x: defaultAxis(), y: defaultAxis() };
  state.graphConfig.title = '';
  if (!state.seriesConfigLocked) state.seriesConfig = {};
  state.overlayConfig = {};
  // Annotations belong to the data they point at.
  state.annotations = [];
  state.annotationSelected = null;
  state.annotationTool = null;
  state.annotationUndo = [];
  state.science = {
    ...state.science,
    xUnit: 'unknown', yQuantity: 'unknown', timeUnit: 'min', concUnit: 'mg/L',
    pipeline: [], preview: null, selected: null,
  };
  clearPinState();
  // A new file starts from all its data.
  state.homeView = null;
  resetView();
}

function clearPinState() {
  state.isPinned = false;
  state.pinnedX = null;
  state.pinnedBounds = null;
}

/** Limits of the home view: the one the user fixed, else all the data (nulls). */
export function homeLimits() {
  return state.homeView ? { ...state.homeView } : { minX: null, maxX: null, minY: null, maxY: null };
}

/** Fixes `limits` (complete) as the home view; null forgets it. */
export function setHomeView(limits) {
  const ok = limits && ['minX', 'maxX', 'minY', 'maxY'].every((k) => Number.isFinite(limits[k]))
    && limits.minX < limits.maxX && limits.minY < limits.maxY;
  state.homeView = ok ? { minX: limits.minX, maxX: limits.maxX, minY: limits.minY, maxY: limits.maxY } : null;
  return state.homeView !== null;
}

/** Back to the home view, with a fresh history. */
export function resetView() {
  state.viewLimits = homeLimits();
  state.viewHistory = [{ limits: homeLimits(), axis: 'xy' }];
  state.historyIndex = 0;
  state.zoomControlsHidden = false;
}

export function clearPin() {
  state.isPinned = false;
  state.pinnedX = null;
  state.pinnedBounds = null;
  const spans = document.querySelectorAll('.y-val-display');
  spans.forEach(span => span.textContent = '');
}

export function pushHistory(newLimits, axis = 'xy') {
  state.viewHistory = state.viewHistory.slice(0, state.historyIndex + 1);
  state.viewHistory.push({ limits: { ...newLimits }, axis });
  state.historyIndex = state.viewHistory.length - 1;
}

export function undo() {
  if (state.historyIndex > 0) {
    state.historyIndex--;
    state.viewLimits = { ...state.viewHistory[state.historyIndex].limits };
    return true;
  }
  return false;
}

export function redo() {
  if (state.historyIndex < state.viewHistory.length - 1) {
    state.historyIndex++;
    state.viewLimits = { ...state.viewHistory[state.historyIndex].limits };
    return true;
  }
  return false;
}

export function undoAxis(axis) {
  const keys = axis === 'x' ? ['minX', 'maxX'] : ['minY', 'maxY'];
  for (let i = state.historyIndex - 1; i >= 0; i--) {
    const step = state.viewHistory[i];
    if (step.axis === axis || step.axis === 'xy') {
      const newLimits = { ...state.viewLimits };
      keys.forEach(k => { newLimits[k] = step.limits[k]; });
      state.viewLimits = newLimits;
      state.viewHistory = state.viewHistory.slice(0, state.historyIndex + 1);
      state.viewHistory.push({ limits: { ...newLimits }, axis });
      state.historyIndex = state.viewHistory.length - 1;
      return true;
    }
  }
  return false;
}

export function resetAxis(axis) {
  const newLimits = { ...state.viewLimits };
  const home = homeLimits();
  if (axis === 'x') { newLimits.minX = home.minX; newLimits.maxX = home.maxX; }
  else if (axis === 'y') { newLimits.minY = home.minY; newLimits.maxY = home.maxY; }
  state.viewLimits = newLimits;
  pushHistory(newLimits, axis);
  return true;
}

export function adjustViewForFrameChange(oldWidth, oldHeight, newWidth, newHeight, mode) {
  if (mode === 'stretch') return;
  if (oldWidth === newWidth && oldHeight === newHeight) return;
  const limits = state.viewLimits;
  if (limits.minX === null || limits.maxX === null || limits.minY === null || limits.maxY === null) return;
  const xRatio = newWidth / oldWidth;
  const yRatio = newHeight / oldHeight;
  const adjustRange = (min, max, ratio) => {
    const range = max - min;
    const center = (min + max) / 2;
    let newRange = range;
    if (mode === 'extend' && ratio > 1) newRange = range * ratio;
    else if (mode === 'crop' && ratio < 1) newRange = range * ratio;
    return { min: center - newRange / 2, max: center + newRange / 2 };
  };
  const xAdj = adjustRange(limits.minX, limits.maxX, xRatio);
  const yAdj = adjustRange(limits.minY, limits.maxY, yRatio);
  state.viewLimits = { minX: xAdj.min, maxX: xAdj.max, minY: yAdj.min, maxY: yAdj.max };
}
/**
 * Applies a partial config patch (from configToStatePatch / importYAMLToPatch).
 * The patch is already sanitized, so this only merges and handles the
 * view-history reset that a new view range implies.
 */
export function applyConfigPatch(patch) {
  if (!patch || typeof patch !== 'object') return;

  if (patch.frame)        state.frame        = { ...state.frame,        ...patch.frame };
  if (patch.graphConfig)  state.graphConfig  = { ...state.graphConfig,  ...patch.graphConfig };
  if (patch.columnConfig) state.columnConfig = { ...state.columnConfig, ...patch.columnConfig };

  if (patch.axisConfig) {
    if (patch.axisConfig.x) state.axisConfig.x = { ...state.axisConfig.x, ...patch.axisConfig.x };
    if (patch.axisConfig.y) state.axisConfig.y = { ...state.axisConfig.y, ...patch.axisConfig.y };
  }

  if (patch.seriesConfig)               state.seriesConfig       = { ...patch.seriesConfig };
  if (patch.science) {
    state.science = { ...state.science, ...patch.science, preview: null, selected: null };
  }
  if ('seriesConfigLocked' in patch)    state.seriesConfigLocked = patch.seriesConfigLocked;
  if (patch.annotations)                { state.annotations = patch.annotations.map((a) => ({ ...a })); state.annotationSelected = null; }
  if ('seriesWidthLocked' in patch)     state.seriesWidthLocked  = patch.seriesWidthLocked;
  if (Number.isFinite(patch.masterWidth)) state.masterWidth      = patch.masterWidth;

  if ('homeView' in patch) setHomeView(patch.homeView);
  if (patch.viewLimits) {
    state.viewLimits   = { ...patch.viewLimits };
    state.viewHistory  = [{ limits: { ...state.viewLimits }, axis: 'xy' }];
    state.historyIndex = 0;
  }
}

// ── Line patterns: after the palette, or with each colour ──
/** The SVG dash array of each line style ('none': solid). */
export const DASH_ARRAYS = Object.freeze({ solid: 'none', dashed: '6 4', dotted: '2 4', dashdot: '6 4 2 4' });
export const dashArrayOf = (style) => DASH_ARRAYS[style] || 'none';
export const STYLE_CYCLES = ['after', 'with'];
const LINE_STYLES = new Set(['solid', 'dashed', 'dotted', 'dashdot']);
/**
 * The k-th curve's default dash pattern. 'after' (the default): solid for
 * as many curves as there are colours, then dashed…; 'with': a pattern of
 * its own for each curve along with its colour, so curves still differ
 * printed in grey (graph.styleCycle).
 */
export function defaultStyleFor(k) {
  const L = state.defaultStyles.length;
  return state.graphConfig?.styleCycle === 'with' ? state.defaultStyles[k % L] : state.defaultStyles[Math.floor(k / state.defaultColors.length) % L];
}
/** The dash a curve is drawn with: its own, or with 'with' the k-th pattern (points and sticks are kept). */
export function drawnStyle(style, k) {
  return state.graphConfig?.styleCycle === 'with' && Number.isInteger(k) && k >= 0 && (!style || LINE_STYLES.has(style)) ? defaultStyleFor(k) : style;
}
