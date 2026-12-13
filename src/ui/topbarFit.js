// ============================================================
// UI — TOP BAR FIT: never two things on top of each other
// ============================================================
// The bar holds the modes, the file actions, the guide, the badges, the
// theme, the language and Cite. How long they are depends on the
// language ("Infográfico", "Abrir arquivo"…), so screen-width breakpoints
// cannot be right for all of them. Measured instead:
//   1. everything with its name, in one row, when it fits;
//   2. else Batch, Recipe and Guide keep only their icon
//      (.topbar--compact; their names stay for screen readers and in
//      the tooltip);
//   3. else the file actions go to a second row (.topbar--wrap).
// Measured again when the bar or any of its buttons changes size (a
// language, a recipe chip appearing, the fonts arriving).
// ============================================================

/** Whether the file bar's buttons spill out of the room they have. */
const spills = (bar) => bar.scrollWidth > bar.clientWidth + 1;

export function fitTopbar(header, bar) {
  header.classList.remove('topbar--compact', 'topbar--wrap');
  if (!spills(bar)) return 'full';
  header.classList.add('topbar--compact');
  if (!spills(bar)) return 'compact';
  header.classList.add('topbar--wrap');
  return 'wrap';
}

export function initTopbarFit(doc = document) {
  const header = doc.querySelector('header.topbar');
  const bar = header?.querySelector('.file-bar');
  if (!header || !bar || typeof ResizeObserver === 'undefined') return () => {};
  let queued = false;
  const fit = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fitTopbar(header, bar); });
  };
  const ro = new ResizeObserver(fit);
  const watch = () => { ro.disconnect(); ro.observe(header); for (const el of header.querySelectorAll('.file-bar > *, .mode-tabs, .citation-header')) ro.observe(el); fit(); };
  new MutationObserver(watch).observe(bar, { childList: true });
  doc.fonts?.ready?.then(fit);
  watch();
  return fit;
}
