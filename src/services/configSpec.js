// ============================================================
// SERVICES — CONFIG SPEC: what each setting of a figure accepts
// ============================================================
// The values a saved config or a recipe may give to the figure and the
// data, declared once. services/config.js reads a YAML with them
// (configToStatePatch), and services/recipeSchema.js builds the schema
// and the validator from them: a setting added here is read, checked
// and documented at once, and the three cannot disagree.
// The treatment (pipeline) is not here: each operation declares its own
// parameters (science/pipeline/builtins.js).
// Pure data.
// ============================================================

import { X_UNITS, Y_QUANTITIES } from '../science/index.js';
import { TEMPLATE_IDS, DEFAULT_SIZES, SIZE_LIMITS } from '../plot/sizes.js';
import { LEGEND_ALIGNS } from '../plot/legendLayout.js';
import { COLOR_BY, COLOR_MAPS, COLOR_BARS } from '../plot/colormap.js';
import { TOP_UNITS } from '../plot/topAxis.js';
import { STYLE_CYCLES } from '../plot/state.js';

export const FRAME_MODES = ['stretch', 'extend', 'crop'];
export const AXIS_SCALES = ['linear', 'log10'];
export const AXIS_MODES = ['auto', 'count', 'step', 'nice'];
export const AXIS_FORMATS = ['auto', 'fixed', 'scientific', 'none'];
export const AXIS_LIMITS = ['loose', 'data'];
export const AXIS_FACTORS = ['auto', 'off'];
export const AXIS_FACTOR_AT = ['axis', 'title'];
export const AXIS_FACTOR_FORMS = ['times', 'slash'];
export const FONT_FAMILIES = ['cm', 'serif', 'sans'];
export const TICK_DIRECTIONS = ['in', 'out', 'inout'];
export const GRIDS = ['none', 'major', 'both'];
export const FRAME_SIDES = ['box', 'left_bottom', 'left', 'bottom', 'none'];
export const GRID_DASHES = ['solid', 'dashed', 'dotted'];
export const TITLE_ALIGNS = ['center', 'left', 'right'];
const HEX_COLOR = '^#[0-9a-fA-F]{6}$';
export const LEGEND_FRAMES = ['none', 'thin', 'default'];
export const LEGEND_POSITIONS = ['auto', 'top-right', 'top-left', 'bottom-right', 'bottom-left', 'right', 'bottom', 'direct'];
export const LEGEND_LAYOUTS = ['vertical', 'horizontal'];
export const TEMPLATES = [...TEMPLATE_IDS, 'custom'];
export const MARKERS = ['none', 'auto'];
export const MARKER_FILLS = ['filled', 'open'];
export const MARKER_COUNT = { min: 1, max: 200 };
export const LINE_STYLES = ['solid', 'dashed', 'dotted', 'dashdot'];
// A curve's look: a line, its samples alone, or a stick from zero to each.
export const SERIES_STYLES = [...LINE_STYLES, 'points', 'sticks'];
export const SERIES_JOINS = ['all', 'runs'];
export const TIME_UNITS = ['s', 'min', 'h'];
export const CONC_UNITS = ['mol/L', 'mmol/L', 'µmol/L', 'mg/L'];
export { X_UNITS, Y_QUANTITIES };

const num = (desc, more = {}) => ({ type: 'number', desc, ...more });
const int = (desc, more = {}) => ({ type: 'integer', desc, ...more });
const bool = (desc) => ({ type: 'boolean', desc });
const str = (desc, more = {}) => ({ type: 'string', desc, ...more });
const oneOf = (values, desc) => ({ type: 'string', enum: values, desc });
const nullable = (node) => ({ ...node, nullable: true });

const axis = {
  type: 'object', desc: 'An axis: scale, ticks, number format, title.',
  props: {
    scale: oneOf(AXIS_SCALES, 'Linear or logarithmic.'),
    mode: oneOf(AXIS_MODES, 'How the major ticks are placed: automatic, a count, a step, or nice numbers.'),
    count: num('Number of major ticks (mode: count).', { min: 1 }),
    step: num('Distance between major ticks (mode: step).', { exclusiveMin: 0 }),
    format: oneOf(AXIS_FORMATS, 'How tick numbers are written.'),
    minor: int('Minor ticks between two major ones.', { min: 0 }),
    label: str('The axis title (TeX-like markup: _{sub}, ^{sup}, \\alpha).'),
    showMinorLabels: bool('Numbers on the minor ticks too.'),
    dates: oneOf(['auto', 'elapsed', 'number'], 'An X of dates or times (read from the file): auto, calendar ticks (10:15, 17 Dec, Dec 2026) with the date said once; elapsed, the time since the first point in s, min, h or d; number, the seconds as numbers.'),
    logNumbers: oneOf(['auto', 'decades'], 'Log scale: auto adds 2 and 5 (or 3) between decades on a short axis when they fit, and then writes the decades as plain numbers (10, 100); decades: only 10ⁿ.'),
    invert: bool('Runs right to left (or top to bottom), as wavenumbers are often drawn.'),
    breaks: { type: 'array', desc: 'X only: ranges left out of the plot, [[from, to], …]; the pieces that stay share the width, with a break mark (//) between them. Linear X.', items: { type: 'array', desc: 'A range [from, to].', items: num('') } },
    limits: oneOf(AXIS_LIMITS, 'loose: the axis is widened (at most a tenth of its range on each side) to labelled round numbers; data: it keeps the data\'s limits and labels its ends. Either way the corner says its value.'),
    maxTicks: int('At most this many numbers (0: as many as fit without touching).', { min: 0, max: 20 }),
    labelGap: nullable(num('Minimum space between two numbers (px; null: one em on X, half on Y).', { min: 0, max: 100 })),
    factor: oneOf(AXIS_FACTORS, 'auto: numbers of 10 000 or more, or under 0.01, are written once divided by a power of ten shown as ×10ⁿ (25 000 → 2.5, ×10⁴); off: written whole. Only with format auto.'),
    factorPower: nullable(int('The power of that factor (null: chosen from the numbers).', { min: -30, max: 30 })),
    factorForm: oneOf(AXIS_FACTOR_FORMS, 'How the factor is written in a title: times, "Current (×10⁻³ A)"; slash (ISO 80000), "Current / 10⁻³ A".'),
    decimals: nullable(int('Decimals of the numbers, by hand (null: the fewest that write every number exactly). The numbers are chosen so they do not touch with them.', { min: 0, max: 6 })),
    labelPad: nullable(num('Distance of the numbers from the axis (px; null: 8 under X, 10 beside Y).', { min: 0, max: 40 })),
    factorAt: oneOf(AXIS_FACTOR_AT, 'Where the factor goes: axis (at the end of the axis) or title (in the axis title, "(×10⁴)"). It goes in the title when the end of the axis has no room.'),
  },
};

/** The figure and the data: the sections a saved config writes (services/config.js). */
export const CONFIG_SECTIONS = {
  version: int('Version of the config format.', { min: 1 }),
  frame: {
    type: 'object', desc: 'The size of the figure.',
    props: {
      width: num('Width on screen (px).', { exclusiveMin: 0 }),
      height: num('Height on screen (px).', { exclusiveMin: 0 }),
      mode: oneOf(FRAME_MODES, 'How the plot fills a fixed frame.'),
      fit: bool('The frame follows the window (true) or keeps width and height (false).'),
      export_width: num('Width of exported figures (px at 96 dpi).', { exclusiveMin: 0 }),
      export_height: num('Height of exported figures (px at 96 dpi).', { exclusiveMin: 0 }),
    },
  },
  axis: { type: 'object', desc: 'The two axes.', props: { x: axis, y: axis } },
  graph: {
    type: 'object', desc: 'The look of the figure.',
    props: {
      fontFamily: oneOf(FONT_FAMILIES, 'Computer Modern (as LaTeX), a serif or a sans-serif font.'),
      frame: bool('A box around the plot.'),
      frameSides: oneOf(FRAME_SIDES, 'Which sides of the plot are drawn: box (four), left_bottom (the two axes), left, bottom or none (ticks only). Over frame when given.'),
      axisColor: str('Colour of the axis lines, ticks and numbers (#rrggbb; empty: black).', { pattern: HEX_COLOR }),
      plotBackground: str('Colour behind the data, inside the axes (#rrggbb; empty: none).', { pattern: HEX_COLOR }),
      gridDash: oneOf(GRID_DASHES, 'The grid lines: solid, dashed or dotted.'),
      titleAlign: oneOf(TITLE_ALIGNS, 'The title over the plot: centred, or flush with its left or right side.'),
      gridColor: str('Colour of the grid lines (#rrggbb; the minor ones halfway to white; empty: light grey).', { pattern: HEX_COLOR }),
      tickDirection: oneOf(TICK_DIRECTIONS, 'Ticks inside, outside or across the axis.'),
      mirrorTicks: bool('Ticks on the top and right sides too.'),
      grid: oneOf(GRIDS, 'Grid lines: none, at major ticks, or at both.'),
      legendFrame: oneOf(LEGEND_FRAMES, 'The box around the legend.'),
      useSuperExponent: bool('Powers of ten as 10³ rather than 1e3.'),
      title: str('The title over the plot.', { maxLength: 500 }),
      legend: {
        type: 'object', desc: 'The legend.',
        props: {
          show: bool('Show the legend.'),
          position: oneOf(LEGEND_POSITIONS, 'Where the legend goes: a corner of the plot, auto (where it covers the least data), outside (right, bottom), or direct (the name of each series at the end of its curve).'),
          layout: oneOf(LEGEND_LAYOUTS, 'Entries one under another, or side by side.'),
          columns: int('Columns (0: as many as fit). Outside at the bottom: entries per row.', { min: 0, max: 12 }),
          reverse: bool('The last curve first.'),
          title: str('A title over the entries (TeX-like markup).', { maxLength: 200 }),
          align: oneOf(LEGEND_ALIGNS, 'Outside: at the top, the middle or the bottom of the side; at the left, the centre or the right below.'),
          gap: nullable(num('Distance from the plot (px; null: 10 inside, 30 outside).', { min: 0, max: 200 })),
          separator: bool('Outside: the dashed line between the plot and the legend.'),
          boxOutside: bool('Outside: a box around the legend, as inside.'),
          background: str('Colour behind the entries (#rrggbb).', { pattern: '^#[0-9a-fA-F]{6}$' }),
          opacity: nullable(num('Opacity of the background, 0–1 (null: 0.8 without a frame, else 0.92).', { min: 0, max: 1 })),
          padding: num('Inner margin (px), left and right; half of it above and below.', { min: 0, max: 60 }),
          spacing: num('Row height, × the usual.', { min: 0.5, max: 3 }),
          symbolLength: num('Length of the line sample (px).', { min: 0, max: 80 }),
          textColor: str('Colour of the names (#rrggbb).', { pattern: '^#[0-9a-fA-F]{6}$' }),
          columnWidth: num('Width of each column (px; 0: the longest name).', { min: 0, max: 600 }),
        },
      },
      stack: {
        type: 'object', desc: 'Several Y over one X: segments one over another sharing the X axis, each with its own Y axis and curves.',
        props: {
          enabled: bool('Draw the figure in segments.'),
          gap: num('Space between segments (px; 0: their frames touch).', { min: 0, max: 200 }),
          assign: { type: 'map', desc: 'Which segment (1, 2…) each curve goes in, by column index; a curve not listed takes its own segment.', values: int('', { min: 1, max: 12 }) },
          segments: { type: 'array', desc: 'Each segment, top to bottom.', items: { type: 'object', desc: 'A segment.', props: {
            label: str('Its Y title (empty: the curve\'s name when it has one curve, else the Y title).', { maxLength: 200 }),
            height: num('Its share of the height (1: equal).', { exclusiveMin: 0, max: 10 }),
            scale: oneOf(['', 'linear', 'log10'], 'Its own Y scale (empty: the Y axis\'s).'),
            min: nullable(num('Its Y axis from (null: from its curves).')),
            max: nullable(num('Its Y axis to (null: from its curves).')),
            format: oneOf(['', ...AXIS_FORMATS], 'Its numbers\' format (empty: the Y axis\'s).'),
            factor: oneOf(['', ...AXIS_FACTORS], 'Its factor ×10ⁿ (empty: the Y axis\'s).'),
          } } },
          titles: oneOf(['auto', 'side', 'inside'], 'Where each Y title goes: auto (beside its axis; inside the plot, at its top, when the segment is too short for it), side or inside.'),
          legends: oneOf(['auto', 'all', 'one'], 'auto: a legend only in segments with two or more curves (one curve is named by its segment\'s title); all: in every segment; one: one legend for the whole figure, in the top segment.'),
          alternate: bool('The Y axes left and right in turn (the first on the left): more room for each title.'),
        },
      },
      template: oneOf(TEMPLATES, 'A publication template (sizes for a journal column, a slide…).'),
      sizes: {
        type: 'object', desc: 'Sizes in points; out-of-range values are brought within the limits.',
        props: Object.fromEntries(Object.keys(DEFAULT_SIZES).map((k) => [k,
          num(`Size of ${k} (pt), ${SIZE_LIMITS[k][0]}–${SIZE_LIMITS[k][1]}.`, { min: SIZE_LIMITS[k][0], max: SIZE_LIMITS[k][1], default: DEFAULT_SIZES[k] })])),
      },
      pointLabels: bool('Labels next to marked points (peaks…).'),
      markers: oneOf(MARKERS, 'Markers on the curves.'),
      markerFill: oneOf(MARKER_FILLS, 'Filled or open markers.'),
      markerCount: int('Markers per curve.', MARKER_COUNT),
      styleCycle: oneOf(STYLE_CYCLES, 'Line patterns: after (solid until the colours run out, then dashed…) or with (each curve its own pattern along with its colour, so they differ printed in grey).'),
      colorBy: {
        type: 'object', desc: 'Colour each curve by its own value (time, concentration, temperature) on a sequential scale, with one bar in the legend.',
        props: {
          by: oneOf(COLOR_BY, 'Which value: time, conc, temp, or none (the palette).'),
          map: oneOf(COLOR_MAPS, 'The scale: viridis (default), cividis, grey.'),
          reverse: bool('The largest value darkest instead of the smallest.'),
          bar: oneOf(COLOR_BARS, 'Where the scale shows: legend (one entry with its range) or side (a bar with ticks beside the plot).'),
        },
      },
      topAxis: {
        type: 'object', desc: 'A second X scale on the top axis: the same X in another unit (nm below, eV above). Needs data.x_unit nm, eV or cm-1.',
        props: {
          unit: oneOf(TOP_UNITS, 'The unit of the top scale: eV, nm, cm-1, or none.'),
          label: str('Its title (default: from the unit).'),
        },
      },
      seriesWidthLocked: bool('Every curve takes the master line width.'),
      masterWidth: num('Line width of every curve (pt) when locked.', { exclusiveMin: 0 }),
    },
  },
  columns: {
    type: 'object', desc: 'The columns by index, as a saved config writes them.',
    props: {
      x: nullable(int('The X column (index from 0).', { min: 0 })),
      discard: { type: 'array', items: int('A column left out.', { min: 0 }), desc: 'Columns left out.' },
      selected_y: { anyOf: [{ type: 'null' }, oneOf(['all', 'first'], ''), { type: 'array', items: int('', { min: 0 }) }], desc: 'The Y columns shown.' },
    },
  },
  series: {
    type: 'map', desc: 'The style of each curve, by column index.',
    values: {
      type: 'object', open: true, desc: 'A curve.',
      props: {
        label: str('Its name in the legend.'),
        color: str('Its colour (#rrggbb or a CSS name).'),
        width: num('Line width (pt).', { exclusiveMin: 0 }),
        style: oneOf(SERIES_STYLES, 'Line style; points: the samples alone, no line (measurements); sticks: a vertical line from zero to each sample (reference patterns of XRD, mass spectra).'),
        marker: str('Marker shape.'),
        markerSize: num('Size of its markers (px across at the usual text size; 0: none, the error bars alone). Without it, the size follows the line width.', { min: 0, max: 40 }),
        join: oneOf(SERIES_JOINS, 'all: one line through every sample; runs: the line breaks where X turns back, so repeated measurements (1…5, 1…5) are not joined end to start.'),
        opacity: num('Opacity of its line, 0–1.', { min: 0, max: 1 }),
        faded: bool('Put in the background by a highlight: grey and thin, behind the curves that matter.'),
        errorColumn: nullable(int('The column with its error bars.', { min: 0 })),
        errorStyle: oneOf(['bars', 'band'], 'Its error drawn as bars at each sample, or as a shaded band y ± error around the curve.'),
        time: num('Its time, for kinetics.'),
        conc: num('Its concentration, for calibrations.'),
        temp: num('Its temperature, for series by temperature.'),
      },
    },
  },
  series_locked: bool('Keep the curves\' styles when another file is opened.'),
  view: {
    type: 'object', desc: 'The zoom: the limits shown (null: all the data).',
    props: {
      minX: nullable(num('')), maxX: nullable(num('')), minY: nullable(num('')), maxY: nullable(num('')),
      home: nullable({ type: 'object', desc: 'The view a reset returns to.', props: { minX: nullable(num('')), maxX: nullable(num('')), minY: nullable(num('')), maxY: nullable(num('')) } }),
    },
  },
  annotations: { type: 'array', items: { type: 'object', open: true, desc: 'A text, arrow or shape over the figure.', props: {} }, desc: 'Text, arrows and shapes over the figure.' },
  data: {
    type: 'object', desc: 'What the data are: units of X and the quantity in Y.',
    props: {
      x_unit: oneOf(X_UNITS, 'Unit of X.'),
      y_quantity: oneOf(Y_QUANTITIES, 'What Y is.'),
      time_unit: oneOf(TIME_UNITS, 'Unit of the series\' times.'),
      conc_unit: oneOf(CONC_UNITS, 'Unit of the series\' concentrations.'),
      commas: oneOf(['decimal', 'thousands', 'separator'], 'How to read commas the file leaves open (1,200: a decimal comma, a thousands separator, or two columns). Only where the reader would ask; elsewhere the file decides.'),
    },
  },
};
