// ============================================================
// PLOT — SIZES AND PUBLICATION TEMPLATES (phase S4, figure.template)
// ============================================================
// Text sizes, line widths and tick length of a figure, in points
// (1 pt = 1/72 in), the unit journals ask for. The plot is drawn in
// CSS px (1 px = 1/96 in, so 1 pt = 4/3 px), which is also what SVG
// and PDF readers assume: a 321 px wide figure is 8.5 cm on paper.
//
// DEFAULT_SIZES are the sizes the app always used (12 px ticks, 14 px
// axis titles…), so the screen view does not change.
//
// Margins grow and shrink with the text, so that small figures keep
// their space for the data and large ones don't clip their labels.
//
// A template sets the frame (size in cm, fixed), the sizes and the
// line width of the curves at once. Nothing else (fonts, ticks
// direction, legend position) is touched.
// ============================================================

export const PT_TO_PX = 4 / 3;
export const CM_TO_PX = 96 / 2.54;

/** Sizes in pt. */
export const DEFAULT_SIZES = Object.freeze({
  tick: 9,          // tick labels
  label: 10.5,      // axis titles
  title: 12,        // plot title
  legend: 9,        // legend entries
  minor: 6.75,      // minor tick labels
  axis: 0.75,       // axis and tick line width
  tickLength: 3.75, // tick length
});

const LIMITS = { tick: [4, 48], label: [4, 48], title: [4, 64], legend: [4, 48], minor: [3, 36], axis: [0.1, 6], tickLength: [0, 20] };
/** [min, max] of each size (pt), for the recipe schema. */
export const SIZE_LIMITS = LIMITS;

/** Sizes with defaults and limits applied (pt). */
export function resolveSizes(sizes = {}) {
  const out = {};
  for (const [k, d] of Object.entries(DEFAULT_SIZES)) {
    const v = Number(sizes?.[k]);
    const [lo, hi] = LIMITS[k];
    out[k] = Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  }
  return out;
}

/** The same sizes in px, as the renderer draws them. */
export function sizesPx(sizes) {
  const s = resolveSizes(sizes);
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v * PT_TO_PX]));
}

/**
 * Margins (px) around the plotting area for these sizes. At the default
 * sizes they are the historical { top: 40, right: 40, bottom: 60, left: 70 }.
 */
export function marginsFor(sizes, { hasTitle = false } = {}) {
  const p = sizesPx(sizes);
  const k = p.tick / 12;
  const top = hasTitle ? Math.max(40 * k, p.title * 2.5) : 40 * k;
  return {
    top,
    right: 40 * k,
    bottom: (p.tick * 20) / 12 + (p.label * 40) / 14,
    left: (p.label * 20) / 14 + 10 * k + p.tick * (40 / 12),
  };
}

// ── Templates ──
// width/height in cm (null: the frame follows the window), sizes in pt,
// line: width of the curves in pt.
export const TEMPLATES = Object.freeze({
  screen: {
    // 800 × 500 px (16:10): a fixed frame, so the plot keeps its
    // proportions whatever the window (a frame that follows the window
    // stretches tall on a narrow pane and squeezes the curves).
    width: 21.17, height: 13.23,
    sizes: DEFAULT_SIZES,
    line: 0.75, // 1 px
  },
  single_column: {
    // 8.5 cm: one column of most journals (ACS 8.25, RSC 8.3, Elsevier 9.0).
    width: 8.5, height: 6.5,
    sizes: { tick: 7, label: 8, title: 9, legend: 7, minor: 5.5, axis: 0.5, tickLength: 2.5 },
    line: 1,
  },
  double_column: {
    // 17.8 cm: full page width (ACS 17.8, RSC 17.1, Elsevier 19.0).
    width: 17.8, height: 10,
    sizes: { tick: 8, label: 9, title: 10, legend: 8, minor: 6, axis: 0.75, tickLength: 3 },
    line: 1,
  },
  presentation: {
    // 16:9 slide, readable from the back of the room.
    width: 25.4, height: 14.29,
    sizes: { tick: 16, label: 18, title: 22, legend: 16, minor: 12, axis: 1.5, tickLength: 6 },
    line: 2.5,
  },
  // A journal's own sizes (docs/figure-practice.md): its column widths,
  // its text range at final size and its thinnest line.
  nature_single: {
    // Nature: 89 / 183 mm wide, ≤ 170 mm tall; text 5–7 pt; strokes 0.25–1 pt.
    journal: 'Nature', width: 8.9, height: 6.7,
    sizes: { tick: 6, label: 7, title: 7, legend: 6, minor: 5, axis: 0.5, tickLength: 2.5 },
    line: 0.75, text: [5, 7],
  },
  nature_double: {
    journal: 'Nature', width: 18.3, height: 10,
    sizes: { tick: 6, label: 7, title: 7, legend: 6, minor: 5, axis: 0.5, tickLength: 2.5 },
    line: 0.75, text: [5, 7],
  },
  elsevier_single: {
    // Elsevier: 90 / 140 / 190 mm wide; lines 0.25 pt (0.1 pt at the least).
    journal: 'Elsevier', width: 9.0, height: 6.8,
    sizes: { tick: 7, label: 8, title: 9, legend: 7, minor: 5.5, axis: 0.5, tickLength: 2.5 },
    line: 1,
  },
  elsevier_mid: {
    journal: 'Elsevier', width: 14.0, height: 9,
    sizes: { tick: 7, label: 8, title: 9, legend: 7, minor: 5.5, axis: 0.5, tickLength: 2.5 },
    line: 1,
  },
  elsevier_double: {
    journal: 'Elsevier', width: 19.0, height: 11,
    sizes: { tick: 8, label: 9, title: 10, legend: 8, minor: 6, axis: 0.75, tickLength: 3 },
    line: 1,
  },
  acs_single: {
    // ACS (Appendix 2 of the author guidelines): one column up to 3.33 in,
    // two columns 4.167–7 in, at most 9.167 in deep with the caption;
    // lettering ≥ 4.5 pt, lines ≥ 0.5 pt.
    journal: 'ACS', width: 8.46, height: 6.35,
    sizes: { tick: 6, label: 7, title: 8, legend: 6, minor: 4.5, axis: 0.5, tickLength: 2.5 },
    line: 1, text: [4.5, null], minLine: 0.5,
  },
  acs_double: {
    journal: 'ACS', width: 17.78, height: 10,
    sizes: { tick: 7, label: 8, title: 9, legend: 7, minor: 5, axis: 0.6, tickLength: 3 },
    line: 1, text: [4.5, null], minLine: 0.5,
  },
});

export const TEMPLATE_IDS = Object.keys(TEMPLATES);
/** The general templates (cards in the figure panel) and a journal's own (a list). */
export const GENERAL_TEMPLATE_IDS = TEMPLATE_IDS.filter((id) => !TEMPLATES[id].journal);
export const JOURNAL_TEMPLATE_IDS = TEMPLATE_IDS.filter((id) => TEMPLATES[id].journal);

/**
 * What the figure is checked against before export: text at final size
 * within [min, max] pt (max null: no upper limit) and lines at least
 * `minLine` pt (never under `floorLine`). A journal template brings its
 * own; otherwise 5 pt (the smallest any journal here allows) and 0.25 pt.
 */
export function figureLimits(templateId) {
  const tpl = TEMPLATES[templateId];
  const [min, max] = tpl?.text || [5, null];
  return { journal: tpl?.journal || null, text: [min, max], minLine: tpl?.minLine ?? 0.25, floorLine: 0.1 };
}

/**
 * What applying a template changes, as a patch of the plot state:
 * { frame: { fit, width, height, exportWidth, exportHeight }, sizes, masterWidth }.
 * Frame sizes are px (rounded). Unknown id → null.
 */
export function templatePatch(id) {
  const tpl = TEMPLATES[id];
  if (!tpl) return null;
  const frame = tpl.width
    ? (() => {
      const w = Math.round(tpl.width * CM_TO_PX), h = Math.round(tpl.height * CM_TO_PX);
      return { fit: false, width: w, height: h, exportWidth: w, exportHeight: h };
    })()
    : { fit: true, exportWidth: 800, exportHeight: 500 };
  return { frame, sizes: { ...resolveSizes(tpl.sizes) }, masterWidth: Number((tpl.line * PT_TO_PX).toFixed(2)) };
}

// ── Units of the frame size, as the figure panel shows it ──
// The frame is measured in CSS px (96 per inch), so a size in cm or
// inches converts exactly.
export const SIZE_UNITS = ['cm', 'in', 'px'];
const PX_PER = { cm: CM_TO_PX, in: 96, px: 1 };

/** A frame length in px, shown in `unit` (rounded for display). */
export function pxToUnit(px, unit) {
  const v = px / (PX_PER[unit] || 1);
  // 1 px is 0.026 cm: tenths of a cm and hundredths of an inch are what can be told apart.
  return unit === 'px' ? Math.round(v) : Number(v.toFixed(unit === 'cm' ? 1 : 2));
}

/** A length typed in `unit`, in px (rounded to whole px). NaN if not a number. */
export function unitToPx(value, unit) {
  const v = Number(value);
  return Number.isFinite(v) ? Math.round(v * (PX_PER[unit] || 1)) : NaN;
}

/**
 * Text sizes scaled so that tick labels measure `base` pt, keeping the
 * proportions between them (titles, legend, minor labels); line widths
 * and tick length stay. Limits apply.
 */
export function scaleTextSizes(sizes, base) {
  const s = resolveSizes(sizes);
  const b = Number(base);
  if (!Number.isFinite(b) || b <= 0) return s;
  const k = b / s.tick;
  return resolveSizes({ ...s, tick: b, label: s.label * k, title: s.title * k, legend: s.legend * k, minor: s.minor * k });
}
