// ============================================================
// UI — FIGURE TABS: one section of the figure settings at a time
// ============================================================
// In Figure mode the left pane shows a tab strip (#figTabs) and only the
// sections of the chosen tab: each section says its tab in
// data-fig-tab="size|text|axes|series|legend|notes|more". Export stays
// at the bottom, outside the tabs. The tab chosen is remembered.
// ARIA tabs pattern: arrows, Home and End move and select.
// ============================================================
import { t } from '../i18n.js';

export const FIG_TABS = [
  ['size', 'fig_tab_size', 'size'],
  ['text', 'fig_tab_text', 'text'],
  ['axes', 'fig_tab_axes', 'axes'],
  ['series', 'fig_tab_series', 'series'],
  ['legend', 'fig_tab_legend', 'legend'],
  ['notes', 'fig_tab_notes', 'annotate'],
  ['more', 'fig_tab_more', 'more'],
];
const KEY = 'vispectra.figTab';
const IDS = FIG_TABS.map(([id]) => id);

/** A known tab id, else the first. */
export function normalizeFigTab(id) {
  return IDS.includes(id) ? id : IDS[0];
}

let current = (() => {
  try { return normalizeFigTab(globalThis.localStorage?.getItem(KEY)); } catch { return IDS[0]; }
})();

export const currentFigTab = () => current;

/** Shows the sections of tab `id`; focus: move the focus to its tab. */
export function showFigureTab(id, { focus = false } = {}) {
  current = normalizeFigTab(id);
  try { localStorage.setItem(KEY, current); } catch { /* private mode */ }
  const strip = document.getElementById('figTabs');
  for (const tab of strip?.querySelectorAll('[role="tab"]') || []) {
    const on = tab.dataset.tab === current;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  }
  for (const sec of document.querySelectorAll('.sidebar [data-fig-tab]')) {
    sec.classList.toggle('fig-off', sec.dataset.figTab !== current);
  }
}

/** Builds the strip (again after a language change). */
export function renderFigureTabs() {
  const strip = document.getElementById('figTabs');
  if (!strip) return;
  // Sections become the tab panels of their tab.
  const panels = {};
  document.querySelectorAll('.sidebar [data-fig-tab]').forEach((sec, i) => {
    // Sections are panels; a lone control in a tab (Auto-plot) is not.
    if (!sec.matches('.role-selector')) return;
    if (!sec.id) sec.id = `figpanel-${sec.dataset.figTab}-${i}`;
    sec.setAttribute('role', 'tabpanel');
    sec.setAttribute('aria-labelledby', `figtab-${sec.dataset.figTab}`);
    (panels[sec.dataset.figTab] ||= []).push(sec.id);
  });
  strip.innerHTML = FIG_TABS.map(([id, key, icon]) => `
    <button type="button" role="tab" class="fig-tab" id="figtab-${id}" data-tab="${id}" data-help="fig_help_${id}"
      aria-controls="${(panels[id] || []).join(' ')}">
      <svg class="icon" aria-hidden="true" focusable="false"><use href="#i-${icon}"/></svg><span>${t(key)}</span>
    </button>`).join('');
  showFigureTab(current);
}

export function initFigureTabs() {
  const strip = document.getElementById('figTabs');
  if (!strip) return;
  renderFigureTabs();
  strip.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab) showFigureTab(tab.dataset.tab);
  });
  strip.addEventListener('keydown', (e) => {
    const i = IDS.indexOf(current);
    const next = {
      ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: IDS.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    showFigureTab(IDS[(next + IDS.length) % IDS.length], { focus: true });
  });
}
