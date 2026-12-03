// ============================================================
// UI — DISAMBIGUATION MODAL (v5.2)
// ============================================================
// Opens a modal asking the user to pick a resolution per ambiguous
// block. Returns a resolutions map compatible with
// main.js's compile(file, { resolutions }).
//
// All strings come from i18n via t(); placeholders are interpolated
// at runtime: {pattern}, {rows}, {example}, {parts}, {cols}.
// ============================================================

import { t } from '../i18n.js';

export function openDisambiguationModal(ambiguities) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'disambiguation-overlay';
    overlay.style.cssText =
      'position:fixed;inset:0;background:var(--c-backdrop);' +
      'display:flex;align-items:center;justify-content:center;' +
      'z-index:1000;font-family:sans-serif;';

    const panel = document.createElement('div');
    panel.style.cssText =
      'background:var(--c-surface);color:var(--c-text);padding:1.5rem;border-radius:8px;' +
      'max-width:800px;width:90%;max-height:85vh;overflow-y:auto;' +
      'box-shadow:0 10px 40px rgba(0,0,0,0.3);';

    const title = document.createElement('h2');
    title.textContent = t('disamb_modal_title');
    title.style.cssText = 'margin:0 0 0.75rem 0;font-size:1.1rem;';
    panel.appendChild(title);

    const intro = document.createElement('p');
    intro.textContent = t('disamb_modal_intro');
    intro.style.cssText = 'margin:0 0 1rem 0;font-size:0.9rem;color:var(--c-text);';
    panel.appendChild(intro);

    const selects = {};

    for (const block of ambiguities.blocks) {
      const section = document.createElement('div');
      section.style.cssText =
        'border:1px solid var(--c-border);border-radius:6px;padding:0.75rem;' +
        'margin-bottom:0.75rem; background:var(--c-surface-alt);';

      // Header: Pattern and row count
      const header = document.createElement('div');
      header.style.cssText =
        'font-weight:600;margin-bottom:0.4rem;font-size:0.9rem; color:var(--c-text);';

      const shortPattern = block.pattern.length > 30
        ? block.pattern.substring(0, 30) + '...'
        : block.pattern;

      header.textContent = t('disamb_modal_pattern')
        .replace('{pattern}', shortPattern)
        .replace('{rows}', String(block.instances));
      section.appendChild(header);

      // Example preview (scrollable)
      if (block.example) {
        const exContainer = document.createElement('div');
        exContainer.style.cssText =
          'font-size:0.75rem;color:var(--c-text-2);margin-bottom:0.6rem;' +
          'font-family:monospace;background:var(--c-surface);border:1px solid var(--c-border);' +
          'padding:4px 6px;border-radius:4px;overflow-x:auto;white-space:nowrap;';

        const shortExample = block.example.length > 150
          ? block.example.substring(0, 150) + '...'
          : block.example;

        exContainer.textContent = t('disamb_modal_example')
          .replace('{example}', shortExample);
        exContainer.title = block.example;
        section.appendChild(exContainer);
      }

      // Selector
      const select = document.createElement('select');
      select.style.cssText =
        'width:100%;padding:0.4rem;font-size:0.9rem;border:1px solid var(--c-border-strong);border-radius:4px;';
      selects[block.pattern] = select;

      for (const res of block.resolutions) {
        const opt = document.createElement('option');
        opt.value = res.id;

        const parts = res.commas
          .map((c) => (c === 'dec' ? 'D' : 'S'))
          .slice(0, 10)
          .join('') + (res.commas.length > 10 ? '...' : '');

        const colCount = res.columns === -1 ? '?' : res.columns;

        const template = res.isDefault
          ? t('disamb_modal_resolution_rec')
          : t('disamb_modal_resolution');

        opt.textContent = template
          .replace('{parts}', parts)
          .replace('{cols}', String(colCount));

        if (res.isDefault) opt.selected = true;
        select.appendChild(opt);
      }

      section.appendChild(select);
      panel.appendChild(section);
    }

    const footer = document.createElement('div');
    footer.style.cssText =
      'display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1.5rem;';

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = t('disamb_modal_cancel');
    cancelBtn.style.cssText =
      'padding:0.5rem 1rem;border:1px solid var(--c-border-strong);background:var(--c-surface-alt);color:var(--c-text);' +
      'border-radius:4px;cursor:pointer;font-size:0.9rem;';
    cancelBtn.onclick = () => {
      document.body.removeChild(overlay);
      resolve(null);
    };

    const applyBtn = document.createElement('button');
    applyBtn.textContent = t('disamb_modal_apply');
    applyBtn.style.cssText =
      'padding:0.5rem 1rem;border:none;background:var(--c-save);color:#fff;' +
      'border-radius:4px;cursor:pointer;font-weight:600;font-size:0.9rem;';
    applyBtn.onclick = () => {
      const resolutions = {};
      for (const [pattern, select] of Object.entries(selects)) {
        const block = ambiguities.blocks.find((b) => b.pattern === pattern);
        const res = block.resolutions.find((r) => r.id === select.value);
        if (res) resolutions[pattern] = res.commas;
      }
      document.body.removeChild(overlay);
      resolve(resolutions);
    };

    footer.appendChild(cancelBtn);
    footer.appendChild(applyBtn);
    panel.appendChild(footer);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
  });
}
