// ============================================================
// PLOT — THE FIGURE WITHOUT A BROWSER
// ============================================================
// The same drawing as the app (plot/index.js drawFigure → renderer.js),
// on the small SVG DOM of vdom.js, with text measured from the bundled
// fonts. For the command line and anything else that runs in Node.
//
// figureSVG() starts from the app's defaults each time (nothing carries
// over from one figure to the next), applies the recipe's patch (frame,
// axes, graph, series, notes), styles the series as the app does, adds
// what the steps drew (plotTable.js), the recipe's focus and highlight,
// and draws it as exported: SVG paths for every curve, no screen layers.
// ============================================================

import { SCREEN_ONLY } from './checks.js';
import { installDocument, serialize } from './vdom.js';
import { state, applyConfigPatch } from './state.js';
import { drawFigure } from './index.js';
import { drawDoeFigure } from './doe.js';
import { plotTable, errorColumns } from './plotTable.js';
import { recompactSeriesConfig } from '../ui/rolePanel.js';
import { resolveFocus, resolveHighlight, highlightStyles } from '../services/recipe.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
// The app's state before any figure: every figure starts from it.
const INITIAL = structuredClone(state);

function resetState() {
  for (const k of Object.keys(state)) if (!(k in INITIAL)) delete state[k];
  for (const [k, v] of Object.entries(INITIAL)) state[k] = structuredClone(v);
}

/**
 * @param {object} o
 *   columns, xIndex, yIndices   the treated table (applyPipelineDetailed().columns)
 *   patch        recipe.patch (services/recipe.js): frame, axes, graph, series, notes
 *   labels       { column: name } of the series (legend)
 *   units        { xUnit, yQuantity } after the steps: the axis titles nobody wrote
 *   overlays, results, steps   what the steps drew and found (to draw it, to name it)
 *   focus, highlight           the recipe's own (resolved on the treated data here)
 *   t, unitSymbol              texts and unit symbols
 *   transparent  no white background
 * @returns {{ svg: string, width: number, height: number, notes: object[] } | null}
 */
export function figureSVG({ columns, xIndex, yIndices, dates = null, patch = {}, labels = {}, units = {}, values = null, overlays = [], results = [], steps = [], changed = [], focus = null, highlight = null, t = (k) => k, unitSymbol = (u) => u, transparent = false }) {
  const doc = installDocument();
  resetState();
  const notes = [];
  const { columnConfig, ...rest } = patch || {};
  applyConfigPatch(rest);
  // A frame that follows the window is drawn at its export size (as the app exports it).
  if (state.frame.fit) {
    state.frame.width = state.frame.exportWidth || 800;
    state.frame.height = state.frame.exportHeight || 500;
    state.frame.fit = false;
  }
  state.exportMode = true;
  // An X of dates or times (compiler/dates.js).
  state.xDatesFile = dates ? { ...dates, column: xIndex } : null;

  // Series: their names, the recipe's styles, then the app's palette.
  let ys = [...yIndices];
  const own = state.seriesConfig || {};
  state.seriesConfig = {};
  for (const i of ys) state.seriesConfig[i] = { label: labels[i] ?? `Col ${i}`, ...(own[i] || {}) };
  // Times, concentrations, temperatures found by the run (graph.colorBy).
  if (values) {
    for (const i of ys) for (const k of ['time', 'conc', 'temp']) if (Number.isFinite(values[k]?.[i])) state.seriesConfig[i][k] = values[k][i];
    state.science = { ...state.science, timeUnit: values.timeUnit || state.science.timeUnit, concUnit: values.concUnit || state.science.concUnit, tempUnit: values.tempUnit || 'K' };
  }
  recompactSeriesConfig(columns, ys);
  const seriesLabel = (i) => state.seriesConfig[i]?.label || `Col ${i}`;

  // Axis titles nobody wrote: from the units, in the chosen language.
  state.axisDefaults = {
    xUnit: units.xUnit || null,
    x: units.xUnit && units.xUnit !== 'unknown' ? t(`sci.unit.${units.xUnit}`) : null,
    y: units.yQuantity && units.yQuantity !== 'unknown' ? t(`sci.qty.${units.yQuantity}`) : null,
  };

  const data = { x: columns[xIndex], series: ys.map((i) => ({ index: i, label: seriesLabel(i), values: columns[i] })) };
  if (highlight) {
    const h = resolveHighlight(highlight, data);
    notes.push(...h.notes);
    if (h.emphasize.length) {
      state.seriesWidthLocked = false;
      Object.assign(state.seriesConfig, highlightStyles(h, state.seriesConfig, state.masterWidth, {
        othersLabel: t('recipe.legend_others', { n: h.fade.length }), palette: state.defaultColors,
      }));
      if (h.hide.length) { const hidden = new Set(h.hide); ys = ys.filter((i) => !hidden.has(i)); }
    }
  }
  if (focus) {
    const f = resolveFocus(focus, data);
    notes.push(...f.notes);
    if (f.limits) applyConfigPatch({ viewLimits: f.limits });
  }

  const table = plotTable({
    columns, xIndex, yIndices: ys, overlays, results, steps,
    seriesConfig: state.seriesConfig, seriesLabel, t,
    labelUnit: units.xUnit && units.xUnit !== 'unknown' ? unitSymbol(units.xUnit) : '',
  });
  state.overlayConfig = table.overlayConfig;
  // Error bars or bands from another column, as the app draws them.
  const errs = errorColumns(columns, ys, state.seriesConfig, changed);
  state.errorValues = errs.values;
  if (errs.off.length) notes.push({ key: 'errorbars_off', params: { series: errs.off.map(seriesLabel).join(', ') }, severity: 'warn' });

  const holder = doc.createElement('div');
  const svg = doc.createElementNS(SVG_NS, 'svg');
  holder.appendChild(svg);
  doc.body?.appendChild(holder);
  let ctx;
  try {
    ctx = drawFigure(svg, table.columns, xIndex, table.yIndices, { interactive: false });
  } finally {
    holder.remove();
  }
  if (!ctx) return null;
  svg.querySelectorAll(SCREEN_ONLY).forEach((el) => el.remove());
  const vb = svg.viewBox?.baseVal;
  const width = vb?.width || state.frame.width;
  const height = vb?.height || state.frame.height;
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  if (!transparent) {
    const bg = doc.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('width', String(width));
    bg.setAttribute('height', String(height));
    bg.setAttribute('fill', '#ffffff');
    svg.insertBefore(bg, svg.firstChild);
  }
  const text = typeof svg.outerHTML === 'string' && svg.attrs ? serialize(svg, { root: true }) : new XMLSerializer().serializeToString(svg);
  state.exportMode = false;
  return { svg: text, width, height, notes };
}

/**
 * A designed experiment's figure without a browser (plot/doe.js): the
 * recipe's frame, sizes and type, then design.figure.
 * @param {{ analysis, patch?, figure?, transparent? }} o
 * @returns {{ svg, width, height, kind } | null}
 */
export function doeFigureSVG({ analysis, patch = {}, figure = {}, transparent = false }) {
  const doc = installDocument();
  resetState();
  const { columnConfig, ...rest } = patch || {};
  applyConfigPatch(rest);
  if (state.frame.fit) {
    state.frame.width = state.frame.exportWidth || 800;
    state.frame.height = state.frame.exportHeight || 500;
    state.frame.fit = false;
  }
  state.exportMode = true;
  const holder = doc.createElement('div');
  const svg = doc.createElementNS(SVG_NS, 'svg');
  holder.appendChild(svg);
  doc.body?.appendChild(holder);
  let ctx;
  try { ctx = drawDoeFigure(svg, analysis, figure); } finally { holder.remove(); state.exportMode = false; }
  if (!ctx) return null;
  const width = ctx.totalWidth, height = ctx.totalHeight;
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  if (!transparent) {
    const bg = doc.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('width', String(width));
    bg.setAttribute('height', String(height));
    bg.setAttribute('fill', '#ffffff');
    svg.insertBefore(bg, svg.firstChild);
  }
  const text = typeof svg.outerHTML === 'string' && svg.attrs ? serialize(svg, { root: true }) : new XMLSerializer().serializeToString(svg);
  return { svg: text, width, height, kind: ctx.kind };
}
