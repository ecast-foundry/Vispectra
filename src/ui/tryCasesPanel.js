// ============================================================
// UI — TRY CASES: the cases offered on the empty screen
// ============================================================
// Under the drop zone, before any file is open (body:not(.has-data)).
// A click opens the case (ui.js: the data file with its recipe). Built
// again when the language changes. Cases: services/tryCases.js.
// ============================================================
import { t } from '../i18n.js';
import { TRY_CASES } from '../services/tryCases.js';

let openCase = null;

/** Builds the list into #tryCasesList; open(c) runs on a click. */
export function initTryCases(open) {
  // The line about AI assistants: its section of the guide, in the page's language.
  document.getElementById('tryAiGuide')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('vispectra:guide', { detail: t('try_ai_page') }));
  });
  if (open) openCase = open;
  const list = document.getElementById('tryCasesList');
  if (!list) return;
  list.replaceChildren(...TRY_CASES.map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'try-case';
    b.dataset.case = c.id;
    const title = document.createElement('span');
    title.className = 'try-case__title';
    title.textContent = t(`try_${c.id}_title`);
    const what = document.createElement('span');
    what.className = 'try-case__what';
    what.textContent = t(`try_${c.id}_what`);
    const src = document.createElement('span');
    src.className = 'try-case__src';
    src.textContent = `${t(c.real ? 'try_real' : 'try_simulated')} · ${t(`try_${c.id}_src`)}`;
    b.append(title, what, src);
    b.addEventListener('click', async () => {
      if (!openCase || list.dataset.busy) return;
      list.dataset.busy = '1';
      b.setAttribute('aria-busy', 'true');
      try { await openCase(c); } finally { delete list.dataset.busy; b.removeAttribute('aria-busy'); }
    });
    return b;
  }));
}
