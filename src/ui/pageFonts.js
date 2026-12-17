// ============================================================
// UI — PAGE FONTS: the page's font on screen, the same file as the PDF's
// ============================================================
// A designed page (services/page.js) is drawn in Inter, Source Serif 4,
// Arimo (Arial's metrics), Tinos (Times') or CMU Serif. The screen loads
// the very files the PDF embeds (assets/fonts/pdf/), only when a page
// uses them: what is measured and broken into lines on screen is what
// prints. The service worker keeps them after the first use (offline).
// ============================================================
import { PDF_FONTS, pdfFontUrl } from '../services/pdfFonts.js';

// Page font → its CSS family on screen and its files.
const FACES = {
  sans: { family: 'Inter', key: 'inter' },
  serif: { family: 'Source Serif 4', key: 'sourceserif' },
  arial: { family: 'Arimo', key: 'sans' },
  times: { family: 'Tinos', key: 'serif' },
  cm: { family: 'CMU Serif', key: 'cm' },
};
const STYLES = { normal: ['400', 'normal'], bold: ['700', 'normal'], italic: ['400', 'italic'], bolditalic: ['700', 'italic'] };
const loading = new Map();

/** True when the page font is ready on screen; else starts loading it and returns a promise. */
export function pageFontReady(font) {
  const face = FACES[font] || FACES.sans;
  if (typeof document === 'undefined' || !document.fonts || typeof FontFace === 'undefined') return true;
  if (loading.get(face.family) === true) return true;
  if (!loading.has(face.family)) {
    const files = PDF_FONTS[face.key].files;
    const all = Object.entries(STYLES).map(([style, [weight, fstyle]]) => {
      const f = new FontFace(face.family, `url("${pdfFontUrl(files[style])}")`, { weight, style: fstyle, display: 'swap' });
      document.fonts.add(f);
      return f.load();
    });
    loading.set(face.family, Promise.all(all).then(() => { loading.set(face.family, true); }, () => { loading.set(face.family, true); }));
  }
  return loading.get(face.family);
}
