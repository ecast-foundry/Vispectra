// ============================================================
// UI — ASK MODAL: the questions a recipe cannot answer alone
// ============================================================
// askQuestions(questions, { title, intro }) shows every question at
// once, each with its options and the proposed answer already chosen,
// so Enter accepts the proposal. Resolves to { [question.id]: value }
// or null when the user cancels.
//
// A question (services/recipe.js): { id, key, params, options:
// [{ value, label } | { value, key, params }], default }.
// ============================================================

import { t } from '../i18n.js';

const text = (o) => (o.key ? t(o.key, o.params || {}) : String(o.label ?? o.value));

export function askQuestions(questions, { title = '', intro = '' } = {}) {
  return new Promise((resolve) => {
    if (!questions?.length) { resolve({}); return; }
    const dialog = document.createElement('dialog');
    dialog.className = 'ask-modal';
    const form = document.createElement('form');
    form.method = 'dialog';
    form.className = 'ask-modal__form';

    const h = document.createElement('h2');
    h.className = 'ask-modal__title';
    h.textContent = title || t('recipe.ask_title');
    form.appendChild(h);
    if (intro) {
      const p = document.createElement('p');
      p.className = 'ask-modal__intro';
      p.textContent = intro;
      form.appendChild(p);
    }

    questions.forEach((q, qi) => {
      const fs = document.createElement('fieldset');
      fs.className = 'ask-modal__q';
      const legend = document.createElement('legend');
      legend.textContent = t(q.key, q.params || {});
      fs.appendChild(legend);
      q.options.forEach((o, oi) => {
        const label = document.createElement('label');
        label.className = 'ask-modal__opt';
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = `q${qi}`;
        input.value = String(oi);
        if (String(o.value) === String(q.default)) input.checked = true;
        label.append(input, document.createTextNode(` ${text(o)}`));
        fs.appendChild(label);
      });
      if (!fs.querySelector('input:checked')) fs.querySelector('input')?.setAttribute('checked', '');
      form.appendChild(fs);
    });

    const bar = document.createElement('div');
    bar.className = 'ask-modal__actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = t('recipe.ask_cancel');
    const ok = document.createElement('button');
    ok.type = 'submit';
    ok.className = 'btn-primary';
    ok.textContent = t('recipe.ask_ok');
    bar.append(cancel, ok);
    form.appendChild(bar);
    dialog.appendChild(form);
    document.body.appendChild(dialog);

    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    cancel.addEventListener('click', () => finish(null));
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); finish(null); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const answers = {};
      questions.forEach((q, qi) => {
        const picked = form.querySelector(`input[name="q${qi}"]:checked`);
        const o = q.options[picked ? Number(picked.value) : 0];
        answers[q.id] = o ? o.value : q.default;
      });
      finish(answers);
    });
    dialog.showModal();
    ok.focus();
  });
}
