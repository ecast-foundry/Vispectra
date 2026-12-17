// ============================================================
// UI — DISAMBIGUATION MODAL
// ============================================================
// Commas that can be decimals or separators: for each kind of line, the
// user picks how to read it. Each option shows the example line as it
// would be read ("1 | 1022", "1.1022") and how many columns it gives.
// Resolves { pattern: commas } for main.js's compile(file, { resolutions }),
// or null when cancelled. A <dialog> like the other questions.
// ============================================================

import { t } from '../i18n.js';

/**
 * The example line read with these commas ('dec', 'sep' or 'thou', in
 * order): separators become " | ", decimals a point, thousands nothing
 * ("1,200" → "1200"). null if they do not match.
 */
export function readWith(example, commas) {
  const text = String(example ?? '');
  const n = (text.match(/,/g) || []).length;
  if (!Array.isArray(commas) || n !== commas.length || n === 0) return null;
  let k = 0;
  return text.replace(/,/g, () => { const c = commas[k++]; return c === 'dec' ? '.' : c === 'thou' ? '' : ' | '; });
}

export function openDisambiguationModal(ambiguities) {
  return new Promise((resolve) => {
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined) e.textContent = text;
      return e;
    };
    const dialog = el('dialog', 'ask-modal ask-modal--wide');
    dialog.setAttribute('aria-labelledby', 'disambTitle');
    const form = el('form', 'ask-modal__form');
    form.method = 'dialog';
    const title = el('h2', 'ask-modal__title', t('disamb_modal_title'));
    title.id = 'disambTitle';
    form.append(title, el('p', 'ask-modal__intro', t('disamb_modal_intro')));

    const selects = {};
    ambiguities.blocks.forEach((block, b) => {
      const box = el('fieldset', 'ask-modal__q');
      box.append(el('legend', '', t('disamb_modal_block', { n: b + 1, rows: block.instances })));
      const example = block.example ? (block.example.length > 120 ? `${block.example.slice(0, 120)}…` : block.example) : '';
      if (example) {
        const ex = el('div', 'ask-modal__example');
        ex.append(el('span', 'ask-modal__example-label', t('disamb_modal_line')), el('code', '', example));
        ex.title = block.example;
        box.append(ex);
      }
      const select = el('select', 'ask-modal__select');
      select.setAttribute('aria-label', t('disamb_modal_choose'));
      selects[block.pattern] = select;
      for (const res of block.resolutions) {
        const cols = res.columns === -1 ? '?' : res.columns;
        const reading = readWith(block.example && block.example.length <= 120 ? block.example : example, res.commas);
        const parts = res.commas.map((c) => (c === 'dec' ? 'D' : c === 'thou' ? 'T' : 'S')).slice(0, 10).join('') + (res.commas.length > 10 ? '…' : '');
        const label = reading !== null
          ? t(cols === 1 ? 'disamb_modal_reads_one' : 'disamb_modal_reads', { reading: reading.length > 70 ? `${reading.slice(0, 70)}…` : reading, cols })
          : t('disamb_modal_resolution', { parts, cols });
        const opt = el('option', '', res.isDefault ? `${label} — ${t('disamb_modal_recommended')}` : label);
        opt.value = res.id;
        if (res.isDefault) opt.selected = true;
        select.append(opt);
      }
      box.append(select);
      form.append(box);
    });

    const actions = el('div', 'ask-modal__actions');
    const cancel = el('button', 'btn-secondary', t('disamb_modal_cancel'));
    cancel.type = 'submit';
    cancel.value = 'cancel';
    const apply = el('button', 'btn-primary', t('disamb_modal_apply'));
    apply.type = 'submit';
    apply.value = 'apply';
    actions.append(cancel, apply);
    form.append(actions);
    dialog.append(form);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      const ok = dialog.returnValue === 'apply';
      dialog.remove();
      if (!ok) { resolve(null); return; }
      const resolutions = {};
      for (const [pattern, select] of Object.entries(selects)) {
        const block = ambiguities.blocks.find((x) => x.pattern === pattern);
        const res = block.resolutions.find((r) => r.id === select.value);
        if (res) resolutions[pattern] = res.commas;
      }
      resolve(resolutions);
    }, { once: true });
    dialog.showModal();
    apply.focus();
  });
}
