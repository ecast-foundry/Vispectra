import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { measureFigure, figureChecks } from '../plot/checks.js';
import { figureLimits, CM_TO_PX } from '../plot/sizes.js';
import { visionFilter } from '../util/vision.js';

// ============================================================
// UI — THE FIGURE CHECKED BEFORE EXPORT (Export section)
// ============================================================
// Under the export buttons: the text and line sizes the figure has at
// its printed size, and what falls outside the journal's range
// (plot/checks.js). "See as": the figure as seen with a colour-vision
// deficiency or printed in grey — on screen only, never exported.
// ============================================================

let pending = 0;

/** Sizes measured on the drawn figure, said under the export buttons. */
export function refreshFigureChecks() {
  const out = document.getElementById('figChecks');
  const svg = document.getElementById('spectrumSvg');
  if (!out || !svg) return;
  const limits = figureLimits(state.graphConfig.template);
  const drawn = measureFigure(svg);
  // Many points are drawn on a canvas on screen (SVG when exported): their widths too.
  for (const i of state.lastYIndices || []) {
    const w = Number(state.seriesConfig?.[i]?.width);
    if (w > 0) drawn.lines.push({ pt: w * 0.75 });
  }
  const r = figureChecks(drawn, limits);
  if (!r.text) { out.textContent = ''; return; }
  const w = state.frame.fit ? state.frame.exportWidth || 800 : state.frame.width;
  const h = state.frame.fit ? state.frame.exportHeight || 500 : state.frame.height;
  const cm = (v) => String(Number((v / CM_TO_PX).toFixed(1)));
  const at = t('check_at', { w: cm(w), h: cm(h) });
  const range = r.text[0] === r.text[1] ? String(r.text[0]) : `${r.text[0]}–${r.text[1]}`;
  const sizes = t('check_sizes', { text: range, line: r.line ?? '—' });
  const said = r.problems.map((p) => t(p.key, p.params));
  out.textContent = said.length ? `${at}: ${said.join(' ')}` : `${at}: ${sizes} ✓ ${limits.journal ? t('check_journal_ok', { journal: limits.journal }) : ''}`.trim();
  out.classList.toggle('is-warn', said.length > 0);
}

/** After a redraw (once per frame, whatever the number of redraws). */
export function scheduleFigureChecks() {
  if (pending) return;
  pending = requestAnimationFrame(() => { pending = 0; refreshFigureChecks(); });
}

/** "See as": the preview's colour vision (not saved, not exported). */
export function initFigureVision() {
  const sel = document.getElementById('figVision');
  const wrap = document.getElementById('plotWrapper');
  if (!sel || !wrap || sel._vision) return;
  sel._vision = true;
  sel.addEventListener('change', () => { wrap.style.filter = visionFilter(sel.value); });
}
