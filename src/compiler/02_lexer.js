// ============================================================
// PHASE 02 — LEXER (v5.4)
// ============================================================
// Alphabet:
//   'n' — number with decimal point
//   'z' — number without decimal point
//   ',' — literal comma
//   '|' — hard column separator (;, space, tab, etc.)
//   'v' — an empty cell between two tabs or semicolons (R116)
// ============================================================

import { tokenize } from './tokenizer.js';

export function lex(line) {
  const tokens = tokenize(line);
  const structure = [];
  const spaced = []; // per symbol: a comma followed by blanks (R111)

  for (const tok of tokens) {
    if (tok.type === 'number') {
      structure.push(tok.hasDot ? 'n' : 'z');
      spaced.push(false);
    } else if (tok.type === 'comma') {
      structure.push(',');
      spaced.push(Boolean(tok.spaced));
    } else if (tok.type === 'separator') {
      structure.push('|');
      spaced.push(false);
    } else if (tok.type === 'gap') {
      structure.push('v');
      spaced.push(false);
    }
  }

  // 1. Ignorar separadores al inicio (texto antes del primer número)
  while (structure.length > 0 && structure[0] === '|') { structure.shift(); spaced.shift(); }
  while (structure.length > 0 && structure[0] === ',') { structure.shift(); spaced.shift(); }

  // 2. Ignorar separadores duros al final (relleno decorativo ';;;;;;;;')
  while (structure.length > 0 && structure[structure.length - 1] === '|') {
    structure.pop();
    spaced.pop();
  }

  // 3. Comas trailing: se PRESERVAN.
  //    - Si el archivo tiene policy='preserve', la coma representa una
  //      columna vacía al final y debe contarse.
  //    - Si la policy es 'trim', 01b ya las eliminó ANTES del lexer.
  //    - Si es 'none', no hay comas trailing para preservar.
  //    En los tres casos, el lexer las deja tal cual.

  // A line with no number is no row of data, whatever its separators
  // ("Wavelength (nm), Abs, Ref" is a header, not "|,|,").
  if (!tokens.some((t) => t.type === 'number')) return { structure: '', spacedCommas: [], diagnostics: [] };

  const spacedCommas = structure.flatMap((ch, k) => (ch === ',' ? [spaced[k]] : []));
  return { structure: structure.join(''), spacedCommas, diagnostics: [] };
}
