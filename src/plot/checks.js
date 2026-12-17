// ============================================================
// PLOT — CHECKS BEFORE EXPORT (docs/figure-practice.md §1)
// ============================================================
// The figure as drawn is measured, not its settings: every text and
// every stroke in the SVG, notes and legend included. The SVG is
// exported at its own size (1 px = 1/96 in), so a size in px is the
// size on paper: pt = px × 0.75.
//
// What is checked, against the template's journal or the general limits
// (plot/sizes.js figureLimits):
//   text below the minimum (5 pt; a journal's own), above a journal's
//   maximum (Nature 7 pt); strokes thinner than 0.25 pt.
// ============================================================

const PX_TO_PT = 0.75;
const round = (v, d = 2) => Number(v.toFixed(d));

/** What belongs to the screen, never exported (services/export.js SCREEN_ONLY). */
const SCREEN = '[data-ui], .annotation-layer, .annotation-selection, .annotation-handle, .direct-hits';
const STROKED = 'line, path, polyline, polygon, rect, circle, ellipse';

/**
 * Sizes in the drawn SVG, in pt: { texts: [{ pt, text }], lines: [{ pt }] }.
 * A text counts where it has characters of its own (a subscript in a
 * smaller size counts at its size).
 */
export function measureFigure(svg, view = globalThis.window) {
  const texts = [], lines = [];
  if (!svg || !view?.getComputedStyle) return { texts, lines };
  const shown = (el) => !el.closest(SCREEN) && !el.closest('defs, clipPath, mask, symbol');
  for (const el of svg.querySelectorAll('text, tspan')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim();
    if (!own || !shown(el)) continue;
    const cs = view.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const px = parseFloat(cs.fontSize);
    if (px > 0) texts.push({ pt: px * PX_TO_PT, text: own });
  }
  for (const el of svg.querySelectorAll(STROKED)) {
    if (!shown(el)) continue;
    const cs = view.getComputedStyle(el);
    if (!cs.stroke || cs.stroke === 'none' || cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (Number(cs.strokeOpacity) === 0 || Number(cs.opacity) === 0) continue;
    const px = parseFloat(cs.strokeWidth);
    if (px > 0) lines.push({ pt: px * PX_TO_PT });
  }
  return { texts, lines };
}

/**
 * What to say about the measured sizes, as status-like messages:
 * { text: [min, max] | null, line: min | null, problems: [{ key, params }] }.
 * limits: figureLimits(template) — { journal, text: [min, max|null], minLine }.
 */
export function figureChecks({ texts = [], lines = [] }, limits) {
  const [tmin, tmax] = limits.text;
  const sizes = texts.map((x) => x.pt);
  const lo = sizes.length ? Math.min(...sizes) : null, hi = sizes.length ? Math.max(...sizes) : null;
  const thin = lines.length ? Math.min(...lines.map((x) => x.pt)) : null;
  const problems = [];
  const eps = 0.005; // 5 pt typed is 6.667 px, measured back as 5.000…
  const small = texts.filter((x) => x.pt < tmin - eps);
  if (small.length) {
    small.sort((a, b) => a.pt - b.pt);
    problems.push({ key: 'check_text_small', params: { size: round(small[0].pt, 1), min: tmin, n: small.length, sample: small[0].text.slice(0, 24) } });
  }
  if (tmax != null) {
    const big = texts.filter((x) => x.pt > tmax + eps);
    if (big.length) {
      big.sort((a, b) => b.pt - a.pt);
      problems.push({ key: 'check_text_large', params: { size: round(big[0].pt, 1), max: tmax, journal: limits.journal || '', n: big.length, sample: big[0].text.slice(0, 24) } });
    }
  }
  const fine = lines.filter((x) => x.pt < limits.minLine - eps);
  if (fine.length) problems.push({ key: 'check_line_thin', params: { size: round(thin, 2), min: limits.minLine, n: fine.length } });
  return { text: lo == null ? null : [round(lo, 1), round(hi, 1)], line: thin == null ? null : round(thin, 2), problems };
}
