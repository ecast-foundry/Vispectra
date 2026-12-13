// ============================================================
// UI — COLUMNS MODAL
// ============================================================
// Asks whether to collapse identical columns (a wide file that repeats
// its X for every Y). Resolves true (collapse) or false (keep all).
// A <dialog> in the style of the other questions (.ask-modal): focus
// stays inside, Esc keeps all.
// ============================================================

import { t } from '../i18n.js';

export function openColumnsModal(duplicatesCount, uniqueCount, totalCount) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'ask-modal';
    dialog.setAttribute('aria-labelledby', 'colsModalTitle');
    const form = document.createElement('form');
    form.method = 'dialog';
    form.className = 'ask-modal__form';
    const title = document.createElement('h2');
    title.id = 'colsModalTitle';
    title.className = 'ask-modal__title';
    title.textContent = t('cols_modal_title');
    const intro = document.createElement('p');
    intro.className = 'ask-modal__intro ask-modal__intro--body';
    // The text is ours (locales), with <b> and <br>.
    intro.innerHTML = t('cols_modal_intro')
      .replace('{total}', String(totalCount))
      .replace('{dups}', String(duplicatesCount))
      .replace('{unique}', String(uniqueCount));
    const actions = document.createElement('div');
    actions.className = 'ask-modal__actions';
    const keep = document.createElement('button');
    keep.type = 'submit';
    keep.value = 'keep';
    keep.className = 'btn-secondary';
    keep.textContent = t('cols_modal_keep');
    const collapse = document.createElement('button');
    collapse.type = 'submit';
    collapse.value = 'collapse';
    collapse.className = 'btn-primary';
    collapse.textContent = t('cols_modal_collapse');
    actions.append(keep, collapse);
    form.append(title, intro, actions);
    dialog.append(form);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      const v = dialog.returnValue === 'collapse';
      dialog.remove();
      resolve(v);
    }, { once: true });
    dialog.showModal();
    collapse.focus();
  });
}
