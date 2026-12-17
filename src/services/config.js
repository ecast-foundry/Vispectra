import { parseYAML, stringifyYAML } from './yaml.js';
import { resolveSizes, templatePatch } from '../plot/sizes.js';

const gcTemplate = (patch) => patch.graphConfig?.template;
import { legendDiff } from '../plot/legendLayout.js';
import { resolveStack } from '../plot/stack.js';
import { resolveColorBy } from '../plot/colormap.js';
import { resolveTopAxis } from '../plot/topAxis.js';
import { resolveBreaks } from '../plot/breaks.js';
import { STYLE_CYCLES } from '../plot/state.js';
import {
  X_UNITS, Y_QUANTITIES, FRAME_SIDES, GRID_DASHES, TITLE_ALIGNS, FRAME_MODES, AXIS_SCALES, AXIS_MODES, AXIS_FORMATS, AXIS_LIMITS, AXIS_FACTORS, AXIS_FACTOR_AT, AXIS_FACTOR_FORMS, FONT_FAMILIES, TICK_DIRECTIONS,
  GRIDS, LEGEND_FRAMES, LEGEND_POSITIONS, LEGEND_LAYOUTS, TEMPLATES, MARKERS, MARKER_FILLS, MARKER_COUNT,
  TIME_UNITS, CONC_UNITS,
} from './configSpec.js';
import { sanitizeAnnotations } from '../plot/annotations.js';

/**
 * Reads a state object and returns a YAML-serializable config.
 * Pure: never mutates `state`.
 */
export function stateToConfig(state) {
  return {
    version: 2,
    frame: {
      width:  state.frame.width,
      height: state.frame.height,
      mode:   state.frame.mode,
      fit:    state.frame.fit === true,
      export_width:  state.frame.exportWidth ?? 800,
      export_height: state.frame.exportHeight ?? 500,
    },
    axis: {
      x: { ...state.axisConfig.x },
      y: { ...state.axisConfig.y },
    },
    graph: {
      fontFamily:        state.graphConfig.fontFamily,
      frame:             state.graphConfig.frame,
      ...(state.graphConfig.frameSides ? { frameSides: state.graphConfig.frameSides } : {}),
      ...(state.graphConfig.axisColor ? { axisColor: state.graphConfig.axisColor } : {}),
      ...(state.graphConfig.plotBackground ? { plotBackground: state.graphConfig.plotBackground } : {}),
      ...(state.graphConfig.gridColor ? { gridColor: state.graphConfig.gridColor } : {}),
      ...(state.graphConfig.gridDash && state.graphConfig.gridDash !== 'solid' ? { gridDash: state.graphConfig.gridDash } : {}),
      ...(state.graphConfig.titleAlign && state.graphConfig.titleAlign !== 'center' ? { titleAlign: state.graphConfig.titleAlign } : {}),
      tickDirection:     state.graphConfig.tickDirection,
      mirrorTicks:       state.graphConfig.mirrorTicks,
      grid:              state.graphConfig.grid,
      legendFrame:       state.graphConfig.legendFrame,
      useSuperExponent:  state.graphConfig.useSuperExponent,
      // The title and the legend: part of the figure, so of its YAML.
      title:             state.graphConfig.title || '',
      // show, position, layout always; the finer settings when not the default.
      legend: legendDiff({ ...state.graphConfig.legend, show: state.graphConfig.legend?.show === true }),
      // Several Y over one X: written only when it is on.
      ...(resolveStack(state.graphConfig.stack).enabled ? { stack: resolveStack(state.graphConfig.stack) } : {}),
      // S4: publication template and sizes in pt (explicit, so the YAML
      // reproduces the figure even if a template changes later).
      template:          state.graphConfig.template ?? 'screen',
      sizes:             resolveSizes(state.graphConfig.sizes),
      pointLabels:       state.graphConfig.pointLabels !== false,
      markers:           state.graphConfig.markers ?? 'none',
      markerFill:        state.graphConfig.markerFill ?? 'filled',
      markerCount:       state.graphConfig.markerCount ?? 10,
      ...(state.graphConfig.styleCycle === 'with' ? { styleCycle: 'with' } : {}),
      // Colour by a value: written only when it is on.
      ...(resolveColorBy(state.graphConfig.colorBy) ? { colorBy: resolveColorBy(state.graphConfig.colorBy) } : {}),
      ...(resolveTopAxis(state.graphConfig.topAxis) ? { topAxis: (({ unit, label }) => (label ? { unit, label } : { unit }))(resolveTopAxis(state.graphConfig.topAxis)) } : {}),
      seriesWidthLocked: state.seriesWidthLocked === true,
      masterWidth:       state.masterWidth,
    },
    columns: {
      x:          state.columnConfig.x ?? null,
      discard:    [...(state.columnConfig.discard || [])],
      selected_y: state.columnConfig.selectedY ?? null,
    },
    series: Object.fromEntries(
      // What the samples write at each draw (services/samples.js) is not saved.
      Object.entries(state.seriesConfig || {}).map(([k, v]) => {
        const { sampleLabel, linkedSample, sampleMarker, ...own } = v || {};
        return [k, own];
      })
    ),
    series_locked: state.seriesConfigLocked === true,
    // home: the view a reset returns to, when the user fixed one.
    view: { ...state.viewLimits, ...(state.homeView ? { home: { ...state.homeView } } : {}) },
    // Text, arrows, shapes… over the figure (plot/annotations.js).
    ...(state.annotations?.length ? { annotations: state.annotations.map((a) => ({ ...a })) } : {}),
    // A designed experiment (science/doe): its design: section, as a recipe writes it.
    ...(state.doe?.active && state.doe.spec && Object.keys(state.doe.spec).length ? { design: structuredClone(state.doe.spec) } : {}),
    // Scientific processing (ADR-0110): units of the input data and the
    // pipeline with resolved parameters. `enabled` is written only when false.
    data: {
      x_unit:     state.science?.xUnit ?? 'unknown',
      y_quantity: state.science?.yQuantity ?? 'unknown',
      time_unit:  state.science?.timeUnit ?? 'min',
      conc_unit:  state.science?.concUnit ?? 'mg/L',
    },
    pipeline: (state.science?.pipeline || []).map(({ enabled, ...step }) =>
      (enabled === false ? { ...step, enabled: false } : { ...step })),
  };
}

/**
 * Reads a config object and returns a *patch* — a partial state update.
 * Pure: never touches `state`. Validation happens here so the patch is
 * already sanitized when it reaches `applyConfigPatch`.
 */
export function configToStatePatch(config) {
  const patch = {};

  if (config.frame) {
    patch.frame = {};
    if (Number.isFinite(config.frame.width))  patch.frame.width  = config.frame.width;
    if (Number.isFinite(config.frame.height)) patch.frame.height = config.frame.height;
    if (FRAME_MODES.includes(config.frame.mode)) patch.frame.mode = config.frame.mode;
    // A fixed size in an older file (no `fit`) stays fixed; a recipe
    // that only sets the export size leaves `fit` alone.
    if ('fit' in config.frame) patch.frame.fit = config.frame.fit === true;
    else if (Number.isFinite(config.frame.width) || Number.isFinite(config.frame.height)) patch.frame.fit = false;
    // Size of exported figures while the frame follows the window.
    if (Number.isFinite(config.frame.export_width))  patch.frame.exportWidth  = config.frame.export_width;
    if (Number.isFinite(config.frame.export_height)) patch.frame.exportHeight = config.frame.export_height;
  }

  if (config.axis) {
    patch.axisConfig = {};
    for (const ax of ['x', 'y']) {
      const src = config.axis[ax];
      if (!src) continue;
      const dst = {};
      if (AXIS_SCALES.includes(src.scale))                       dst.scale = src.scale;
      if (AXIS_MODES.includes(src.mode))                         dst.mode  = src.mode;
      if (Number.isFinite(src.count))                            dst.count = src.count;
      if (Number.isFinite(src.step))                             dst.step  = src.step;
      if (AXIS_FORMATS.includes(src.format))                     dst.format = src.format;
      if (Number.isFinite(src.minor))                            dst.minor = src.minor;
      if (typeof src.label === 'string')                         dst.label = src.label;
      if (typeof src.showMinorLabels === 'boolean')              dst.showMinorLabels = src.showMinorLabels;
      if (['auto', 'decades'].includes(src.logNumbers))          dst.logNumbers = src.logNumbers;
      if (['auto', 'elapsed', 'number'].includes(src.dates))     dst.dates = src.dates;
      if (typeof src.invert === 'boolean')                       dst.invert = src.invert;
      if (ax === 'x' && Array.isArray(src.breaks))               dst.breaks = resolveBreaks(src.breaks);
      if (AXIS_LIMITS.includes(src.limits))                      dst.limits = src.limits;
      if (Number.isInteger(src.maxTicks) && src.maxTicks >= 0 && src.maxTicks <= 20) dst.maxTicks = src.maxTicks;
      if (src.labelGap === null || (Number.isFinite(src.labelGap) && src.labelGap >= 0)) dst.labelGap = src.labelGap ?? null;
      if (AXIS_FACTORS.includes(src.factor))                     dst.factor = src.factor;
      if (src.factorPower === null || (Number.isInteger(src.factorPower) && Math.abs(src.factorPower) <= 30)) dst.factorPower = src.factorPower ?? null;
      if (AXIS_FACTOR_AT.includes(src.factorAt))                 dst.factorAt = src.factorAt;
      if (AXIS_FACTOR_FORMS.includes(src.factorForm))            dst.factorForm = src.factorForm;
      if (src.decimals === null || (Number.isInteger(src.decimals) && src.decimals >= 0 && src.decimals <= 6)) dst.decimals = src.decimals ?? null;
      if (src.labelPad === null || (Number.isFinite(src.labelPad) && src.labelPad >= 0 && src.labelPad <= 40)) dst.labelPad = src.labelPad ?? null;
      patch.axisConfig[ax] = dst;
    }
  }

  if (config.graph) {
    const g = config.graph;
    patch.graphConfig = {};
    const gc = patch.graphConfig;
    if (FONT_FAMILIES.includes(g.fontFamily))                    gc.fontFamily       = g.fontFamily;
    if (typeof g.frame === 'boolean')                            gc.frame            = g.frame;
    if (FRAME_SIDES.includes(g.frameSides) || g.frameSides === '') gc.frameSides     = g.frameSides;
    if (GRID_DASHES.includes(g.gridDash))                       gc.gridDash         = g.gridDash;
    if (TITLE_ALIGNS.includes(g.titleAlign))                     gc.titleAlign       = g.titleAlign;
    for (const k of ['axisColor', 'plotBackground', 'gridColor']) {
      if (g[k] === '' || (typeof g[k] === 'string' && /^#[0-9a-fA-F]{6}$/.test(g[k]))) gc[k] = g[k];
    }
    if (TICK_DIRECTIONS.includes(g.tickDirection))               gc.tickDirection    = g.tickDirection;
    if (typeof g.mirrorTicks === 'boolean')                      gc.mirrorTicks      = g.mirrorTicks;
    if (GRIDS.includes(g.grid))                                  gc.grid             = g.grid;
    if (LEGEND_FRAMES.includes(g.legendFrame))                   gc.legendFrame      = g.legendFrame;
    if (typeof g.useSuperExponent === 'boolean')                 gc.useSuperExponent = g.useSuperExponent;
    if (typeof g.title === 'string')                             gc.title            = g.title.slice(0, 500);
    if (g.legend && typeof g.legend === 'object') {
      gc.legend = legendDiff({
        ...g.legend,
        show:     g.legend.show === true,
        position: LEGEND_POSITIONS.includes(g.legend.position) ? g.legend.position : 'auto',
        layout:   LEGEND_LAYOUTS.includes(g.legend.layout) ? g.legend.layout : 'vertical',
      });
    }
    if (g.stack && typeof g.stack === 'object')                  gc.stack            = resolveStack(g.stack);
    if (TEMPLATES.includes(g.template))                          gc.template         = g.template;
    if (g.sizes && typeof g.sizes === 'object')                  gc.sizes            = resolveSizes(g.sizes);
    if (typeof g.pointLabels === 'boolean')                      gc.pointLabels      = g.pointLabels;
    if (MARKERS.includes(g.markers))                             gc.markers          = g.markers;
    if (MARKER_FILLS.includes(g.markerFill))                     gc.markerFill       = g.markerFill;
    if (Number.isInteger(g.markerCount) && g.markerCount >= MARKER_COUNT.min && g.markerCount <= MARKER_COUNT.max) gc.markerCount = g.markerCount;
    if (STYLE_CYCLES.includes(g.styleCycle))                     gc.styleCycle       = g.styleCycle;
    if (g.colorBy !== undefined)                                 gc.colorBy          = resolveColorBy(g.colorBy) || { by: 'none' };
    if (g.topAxis !== undefined)                                 gc.topAxis          = resolveTopAxis(g.topAxis);

    // These two live on state root, not on graphConfig
    if (typeof g.seriesWidthLocked === 'boolean') patch.seriesWidthLocked = g.seriesWidthLocked;
    if (Number.isFinite(g.masterWidth))           patch.masterWidth      = g.masterWidth;
  }

  // A template named without its sizes (a recipe written by hand): what
  // the template sets — frame, text and line sizes, curve width — unless
  // the recipe says otherwise. A recipe saved by the app writes them all.
  {
    const tp = gcTemplate(patch) && templatePatch(gcTemplate(patch));
    if (tp) {
      if (!config.frame) patch.frame = { ...tp.frame };
      if (!(config.graph?.sizes && typeof config.graph.sizes === 'object')) patch.graphConfig.sizes = tp.sizes;
      if (!Number.isFinite(config.graph?.masterWidth)) { patch.masterWidth = tp.masterWidth; patch.seriesWidthLocked = true; }
    }
  }

  if (config.series) {
    patch.seriesConfig = {};
    for (const [k, v] of Object.entries(config.series)) {
      patch.seriesConfig[k] = { ...v };
    }
  }

  if (Array.isArray(config.annotations)) patch.annotations = sanitizeAnnotations(config.annotations);
  if ('series_locked' in config) {
    patch.seriesConfigLocked = !!config.series_locked;
  }

  // Columns by index (a saved config). Columns chosen by criteria (a
  // name pattern, a unit, a rule) are resolved against the file by
  // services/recipe.js, not here.
  if (config.columns) {
    const c = config.columns;
    const cc = {};
    if ('x' in c && (c.x === null || Number.isInteger(c.x))) cc.x = c.x;
    if ('discard' in c) cc.discard = Array.isArray(c.discard) ? c.discard.filter(Number.isInteger) : [];
    if ('selected_y' in c && (c.selected_y === null || c.selected_y === 'all' || c.selected_y === 'first'
      || (Array.isArray(c.selected_y) && c.selected_y.every(Number.isInteger)))) cc.selectedY = c.selected_y;
    if (Object.keys(cc).length) patch.columnConfig = cc;
  }

  if (config.data || Array.isArray(config.pipeline)) {
    const sc = {};
    if (X_UNITS.includes(config.data?.x_unit))          sc.xUnit = config.data.x_unit;
    if (Y_QUANTITIES.includes(config.data?.y_quantity)) sc.yQuantity = config.data.y_quantity;
    if (TIME_UNITS.includes(config.data?.time_unit)) sc.timeUnit = config.data.time_unit;
    if (CONC_UNITS.includes(config.data?.conc_unit)) sc.concUnit = config.data.conc_unit;
    if (Array.isArray(config.pipeline)) {
      // Unknown ids are kept: the science module reports them as diagnostics.
      sc.pipeline = config.pipeline
        .filter((s) => s && typeof s === 'object' && typeof s.type === 'string')
        .map((s) => ({ ...s }));
    }
    patch.science = sc;
  }

  if (config.view) {
    const h = config.view.home;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    patch.homeView = h && typeof h === 'object'
      ? { minX: num(h.minX), maxX: num(h.maxX), minY: num(h.minY), maxY: num(h.maxY) }
      : null;
    patch.viewLimits = {
      minX: config.view.minX ?? null,
      maxX: config.view.maxX ?? null,
      minY: config.view.minY ?? null,
      maxY: config.view.maxY ?? null,
    };
  }

  return patch;
}

/** Pure: `state` in, YAML string out. */
export function exportStateToYAML(state) {
  return stringifyYAML(stateToConfig(state));
}

/** Pure: YAML string in, patch out. */
export function importYAMLToPatch(yamlText) {
  return configToStatePatch(parseYAML(yamlText));
}
