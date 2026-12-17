// ============================================================
// UTIL — COLOUR: luminance and contrast (WCAG), text that stays readable
// ============================================================
// One place for what the poster check (services/page.js), the direct
// labels (plot/renderer.js) and the palette tests need.
// ============================================================

/** [r, g, b] 0–255 of #rrggbb (null if it is not one). */
export function hexRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null;
}

/** Relative luminance (WCAG) of #rrggbb or [r, g, b]. */
export function luminance(c) {
  const rgb = Array.isArray(c) ? c : hexRgb(c) || [0, 0, 0];
  const l = rgb.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
}

/** Contrast ratio (WCAG) of two colours. */
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** A colour dark enough for text on white (contrast ≥ min): darkened if not, else as given. */
export function textShade(hex, min = 3) {
  let rgb = hexRgb(hex);
  if (!rgb) return hex || '#000000';
  if (contrast(rgb, [255, 255, 255]) >= min) return hex;
  for (let k = 0; k < 12 && contrast(rgb, [255, 255, 255]) < min; k++) rgb = rgb.map((v) => Math.round(v * 0.85));
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
