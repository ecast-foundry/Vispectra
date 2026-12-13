// ============================================================
// UI — TEXT TOOLBAR: a little LaTeX, made easy
// ============================================================
// Over a text field (an annotation, a title): B, I, x², x₂ and $ write
// the marks of plot/richText.js. With text selected they wrap it; without,
// the first press opens "\textbf{" and the next one closes it with "}"
// (the button stays pressed while the caret is inside). "Symbols" opens
// a table of Greek letters, operators, arrows and chemistry signs that
// inserts the character itself (its LaTeX name in the tooltip).
// ============================================================
import { t } from '../i18n.js';
import { SYMBOLS } from '../plot/richText.js';

export const MARKS = [
  { id: 'bold', open: '\\textbf{', close: '}', label: 'B', key: 'b' },
  { id: 'italic', open: '\\textit{', close: '}', label: 'I', key: 'i' },
  { id: 'sup', open: '^{', close: '}', label: 'x²' },
  { id: 'sub', open: '_{', close: '}', label: 'x₂' },
  { id: 'math', open: '$', close: '$', label: '$' },
];

const SYMBOL_GROUPS = [
  ['greek', ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'pi', 'rho', 'sigma', 'tau', 'phi', 'chi', 'psi', 'omega']],
  ['greek_upper', ['Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Phi', 'Psi', 'Omega']],
  ['math', ['pm', 'times', 'cdot', 'div', 'minus', 'approx', 'sim', 'propto', 'neq', 'leq', 'geq', 'll', 'gg', 'equiv', 'infty', 'partial', 'nabla', 'sum', 'int', 'sqrt', 'prime']],
  ['units', ['degree', 'AA', 'mu', 'hbar', 'ell', 'permil']],
  ['arrows', ['rightarrow', 'leftarrow', 'leftrightarrow', 'rightleftharpoons', 'Rightarrow', 'uparrow', 'downarrow']],
  // Chemistry: charges and states that are not LaTeX names.
  ['chem', [['⁺', '^{+}'], ['⁻', '^{-}'], ['²⁺', '^{2+}'], ['³⁺', '^{3+}'], ['•', '\\bullet'], ['‡', '‡'], ['⇌', '\\rightleftharpoons'], ['hν', 'h\\nu'], ['Δ', '\\Delta']]],
];

/**
 * Which marks the caret is inside (innermost last), reading the text
 * before it: "\textbf{a ^{b" → ['bold', 'sup'].
 */
export function openMarks(text, caret) {
  const before = String(text).slice(0, caret);
  const stack = [];
  let inMath = false;
  for (let i = 0; i < before.length; i++) {
    const c = before[i];
    if (c === '\\' && /[{}$\\_^]/.test(before[i + 1] || '')) { i++; continue; }
    if (c === '$') { inMath = !inMath; continue; }
    const m = /^\\(textbf|textit)\{/.exec(before.slice(i));
    if (m) { stack.push(m[1] === 'textbf' ? 'bold' : 'italic'); i += m[0].length - 1; continue; }
    if ((c === '^' || c === '_') && before[i + 1] === '{') { stack.push(c === '^' ? 'sup' : 'sub'); i++; continue; }
    if (c === '{') { stack.push('group'); continue; }
    if (c === '}') stack.pop();
  }
  if (inMath) stack.push('math');
  return stack;
}

/**
 * What pressing a mark does to the field: wrap the selection, close the
 * mark the caret is in, or open it. Returns { text, start, end }.
 */
export function toggleMark(text, start, end, mark) {
  const s = String(text);
  if (end > start) {
    const inner = s.slice(start, end);
    const out = s.slice(0, start) + mark.open + inner + mark.close + s.slice(end);
    const a = start + mark.open.length;
    return { text: out, start: a, end: a + inner.length };
  }
  const open = openMarks(s, start);
  const inside = open[open.length - 1] === mark.id || (mark.id === 'math' && open.includes('math'));
  const piece = inside ? mark.close : mark.open;
  const out = s.slice(0, start) + piece + s.slice(start);
  return { text: out, start: start + piece.length, end: start + piece.length };
}

/** Inserts text at the caret (replacing the selection). */
function insert(field, piece) {
  const { selectionStart: a = field.value.length, selectionEnd: b = a } = field;
  field.value = field.value.slice(0, a) + piece + field.value.slice(b);
  field.setSelectionRange(a + piece.length, a + piece.length);
}

/**
 * A toolbar for `field` (input or textarea); onChange(value) after every
 * edit it makes. Returns the toolbar element, to put before the field.
 */
export function texToolbar(field, onChange = () => {}) {
  const bar = document.createElement('div');
  bar.className = 'tex-bar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', t('tex_toolbar'));
  const after = () => { field.dispatchEvent(new Event('input', { bubbles: true })); onChange(field.value); sync(); field.focus(); };
  const buttons = MARKS.map((mark) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tex-bar__btn tex-bar__btn--${mark.id}`;
    b.textContent = mark.label;
    b.title = t(`tex_${mark.id}`) + (mark.key ? ` (Ctrl+${mark.key.toUpperCase()})` : '');
    b.setAttribute('aria-label', t(`tex_${mark.id}`));
    b.setAttribute('aria-pressed', 'false');
    // Keep the caret and selection of the field.
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => press(mark));
    bar.append(b);
    return [mark, b];
  });
  const press = (mark) => {
    const r = toggleMark(field.value, field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length, mark);
    field.value = r.text;
    field.setSelectionRange(r.start, r.end);
    after();
  };
  function sync() {
    const open = openMarks(field.value, field.selectionStart ?? 0);
    for (const [mark, b] of buttons) {
      const on = open[open.length - 1] === mark.id || (mark.id === 'math' && open.includes('math'));
      b.setAttribute('aria-pressed', String(on));
    }
  }
  for (const ev of ['keyup', 'click', 'select', 'input', 'focus']) field.addEventListener(ev, sync);
  field.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const mark = MARKS.find((m) => m.key && m.key === e.key.toLowerCase());
    if (mark) { e.preventDefault(); press(mark); }
  });

  // The table of symbols.
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'tex-bar__btn tex-bar__more';
  more.textContent = 'Ω…';
  more.title = t('tex_symbols');
  more.setAttribute('aria-label', t('tex_symbols'));
  more.setAttribute('aria-expanded', 'false');
  more.addEventListener('mousedown', (e) => e.preventDefault());
  const table = document.createElement('div');
  table.className = 'tex-symbols';
  table.hidden = true;
  for (const [group, names] of SYMBOL_GROUPS) {
    const sec = document.createElement('div');
    sec.className = 'tex-symbols__group';
    const head = document.createElement('div');
    head.className = 'tex-symbols__title';
    head.textContent = t(`tex_group_${group}`);
    sec.append(head);
    const grid = document.createElement('div');
    grid.className = 'tex-symbols__grid';
    for (const n of names) {
      const [char, tex] = Array.isArray(n) ? n : [SYMBOLS[n], `\\${n}`];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tex-symbols__btn';
      b.textContent = char;
      b.title = tex;
      b.setAttribute('aria-label', `${char} (${tex})`);
      b.addEventListener('mousedown', (e) => e.preventDefault());
      // The character itself reads well in the field; charges go as marks.
      b.addEventListener('click', () => { insert(field, Array.isArray(n) && tex.startsWith('^') ? tex : char); after(); });
      grid.append(b);
    }
    sec.append(grid);
    table.append(sec);
  }
  more.addEventListener('click', () => {
    // Under the field, so the text stays next to its buttons.
    if (table.previousElementSibling !== field) field.after(table);
    table.hidden = !table.hidden;
    more.setAttribute('aria-expanded', String(!table.hidden));
  });
  const help = document.createElement('span');
  help.className = 'tex-bar__help';
  help.textContent = t('tex_help');
  bar.append(more, help);
  sync();
  return bar;
}

/**
 * Every field marked data-tex under `root` gets its toolbar, now and when
 * panels are drawn again later.
 */
export function observeTexFields(root = document.body) {
  const attach = (scope) => {
    scope.querySelectorAll?.('input[data-tex], textarea[data-tex]').forEach((f) => {
      if (f.dataset.texReady) return;
      f.dataset.texReady = '1';
      f.before(texToolbar(f));
    });
  };
  attach(root);
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) attach(n.parentNode || n);
  }).observe(root, { childList: true, subtree: true });
}
