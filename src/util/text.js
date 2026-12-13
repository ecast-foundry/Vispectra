// ============================================================
// UTIL — TEXT: escaping and numbers read from tables and inputs
// ============================================================
// Pure functions, no DOM: usable from services, ui and plot (and tests).
// ============================================================

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Safe inside HTML/SVG text and inside quoted attributes. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** A table cell as a number: null, undefined and '' are missing (NaN), never 0. */
export function toNumber(v) {
  return v === null || v === undefined || v === '' ? NaN : Number(v);
}

/** v within [lo, hi]; `fallback` when v is not a finite number. */
export function clamp(v, lo, hi, fallback = lo) {
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
}
