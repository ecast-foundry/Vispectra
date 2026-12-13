// ============================================================
// UI — FORM CONTROLS for the figure panels (HTML strings)
// ============================================================
// The figure panels are built with innerHTML; these helpers give them
// one look and one behaviour:
//   segmented: 2–4 choices side by side (real radios, arrow keys work)
//   switchRow: an on/off setting (a checkbox with role="switch")
//   field:     a label over its control, with an optional hint
//   group:     a titled block of fields
// Labels come from t() (our own strings), so they are not escaped.
// ============================================================

/**
 * options: [[value, label], …]. stack: one choice per line (long labels).
 * Read it with segValue(root, name), set it with setSeg(root, name, v).
 */
export function segmented({ name, label, options, stack = false, id = '' }) {
  const opts = options.map(([v, text]) =>
    `<label class="seg__opt"><input type="radio" name="${name}" value="${v}"><span>${text}</span></label>`).join('');
  return `<fieldset class="seg${stack ? ' seg--stack' : ''}"${id ? ` id="${id}"` : ''}>
    ${label ? `<legend class="seg__label">${label}</legend>` : ''}<div class="seg__opts">${opts}</div></fieldset>`;
}

export function segValue(root, name) {
  return root.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
}

export function setSeg(root, name, value) {
  for (const r of root.querySelectorAll(`input[name="${name}"]`)) r.checked = r.value === String(value);
}

/** Calls fn(value) when the choice changes. */
export function onSeg(root, name, fn) {
  for (const r of root.querySelectorAll(`input[name="${name}"]`)) {
    r.addEventListener('change', () => { if (r.checked) fn(r.value); });
  }
}

export function switchRow({ id, label, hint = '' }) {
  return `<label class="switch-row" for="${id}"><span class="switch-row__text">${label}${hint ? `<small>${hint}</small>` : ''}</span>
    <input type="checkbox" role="switch" class="switch" id="${id}"></label>`;
}

export function field({ label, control, forId = '', hint = '', hintId = '' }) {
  return `<div class="field">
    <label class="field__label"${forId ? ` for="${forId}"` : ''}>${label}</label>${control}
    ${hint || hintId ? `<div class="field__hint"${hintId ? ` id="${hintId}"` : ''}>${hint}</div>` : ''}</div>`;
}

export function group(title, inner, { id = '' } = {}) {
  return `<div class="fig-group"${id ? ` id="${id}"` : ''}>${title ? `<h3 class="fig-group__title">${title}</h3>` : ''}${inner}</div>`;
}
