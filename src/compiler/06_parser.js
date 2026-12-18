// ============================================================
// PHASE 06 — MASTER PARSER (v5.1)
// ============================================================
// Function: parseLine(line, plan)
//
// Pattern characters:
//   '_' → number slot
//   'v' → explicit empty slot (gap between separators)
//   '|' → hard column separator (;, space, tab)
//   ',' → literal comma (can be 'sep' or 'dec')
// ============================================================

import { tokenize } from './tokenizer.js';

export function parseLine(line, plan) {
  const { index, content } = line;
  const { pattern, commaRoles, numColumns } = plan;
  const diagnostics = [];

  const fail = (code, params = {}) => {
    diagnostics.push({
      severity: 'error',
      code,
      params: { index, ...params },
    });
    return { index, ok: false, values: [], diagnostics };
  };

  const tokens = tokenize(content);
  const values = [];

  // Text and commas before the first number ("p0A1,4.0,…", ",1,2") are
  // dropped, as the lexer drops them from the structure (02_lexer).
  let tokenIdx = 0;
  while (tokenIdx < tokens.length && tokens[tokenIdx].type === 'separator') tokenIdx++;
  // Unless the plan starts with empty cells (R119, main.js): then they count.
  if (!plan.keepLeading) while (tokenIdx < tokens.length && tokens[tokenIdx].type === 'comma') tokenIdx++;
  let commaIdx = 0;
  let patternIdx = 0;

  // pending: null | { kind: 'value', value, raw } | { kind: 'empty' }
  let pending = null;

  const skipGaps = () => {
    // Omitimos los "separator" y "gap" temporales para buscar el siguiente token real
    while (tokenIdx < tokens.length && tokens[tokenIdx].type === 'separator') {
      tokenIdx++;
    }
  };

  const finalize = () => {
    if (pending && pending.kind === 'value') values.push(pending.value);
    else values.push(null);
    pending = null;
  };

  while (patternIdx < pattern.length) {
    const ch = pattern[patternIdx];

    if (ch === '_') {
      skipGaps();
      if (tokenIdx < tokens.length && tokens[tokenIdx].type === 'number') {
        pending = {
          kind: 'value',
          value: tokens[tokenIdx].value,
          raw: tokens[tokenIdx].raw,
        };
        tokenIdx++;
      } else {
        pending = { kind: 'empty' };
      }
      patternIdx++;
    }
    else if (ch === 'v') {
      skipGaps();
      if (tokenIdx < tokens.length && tokens[tokenIdx].type === 'number') {
        return fail('UNEXPECTED_NUMBER_IN_V_SLOT', { patternIdx });
      }
      // The empty cell itself (R116), when the tokenizer wrote one.
      if (tokenIdx < tokens.length && tokens[tokenIdx].type === 'gap') tokenIdx++;
      pending = { kind: 'empty' };
      patternIdx++;
    }
    else if (ch === '|') {
      // Separador duro (;, espacio, tab)
      skipGaps();
      if (tokenIdx < tokens.length && tokens[tokenIdx].type === 'separator') {
        tokenIdx++; // Consumir el separador
      }
      finalize();
      patternIdx++;
    }
    else if (ch === ',') {
      // Coma original (puede ser decimal o separadora)
      if (commaIdx >= commaRoles.length) {
        return fail('COMMA_ROLE_OVERFLOW', { patternIdx });
      }
      const role = commaRoles[commaIdx++];

      skipGaps();

      // Buscamos el token de coma explícito
      if (tokenIdx >= tokens.length || tokens[tokenIdx].type !== 'comma') {
        return fail('EXPECTED_COMMA', { patternIdx });
      }
      tokenIdx++; // Consumir la coma

      if (role === 'sep') {
        finalize();
        patternIdx++;
      }
      else if (role === 'dec') {
        if (!pending || pending.kind !== 'value') {
          return fail('DEC_WITHOUT_LEFT_VALUE', { patternIdx });
        }

        skipGaps();
        if (tokenIdx >= tokens.length || tokens[tokenIdx].type !== 'number') {
          return fail('EXPECTED_NUMBER_AFTER_DEC', { patternIdx });
        }

        const rightRaw = tokens[tokenIdx].raw;
        const leftRaw = pending.raw;

        // R16 (reformulado): la fusión es válida si y solo si la
        // concatenación parsea como número finito. Number() es estricto
        // (rechaza '-1.-5', '1e5.2', '1.2.5', '1.+2'), así que cualquier
        // violación sintáctica aparece como NaN. NO usar parseFloat:
        // truncaría silenciosamente '-1.-5' a -1.
        //
        // No se introduce adivinación: 04b ya cerró el plan fijando el
        // rol 'dec'. El parser solo pregunta si ese rol produce un
        // número válido.
        const fusedText = `${leftRaw}.${rightRaw}`;
        const fused = Number(fusedText);
        if (!Number.isFinite(fused)) {
          return fail('FUSION_UNSAFE', { left: leftRaw, right: rightRaw });
        }

        pending = {
          kind: 'value',
          value: fused,
          raw: fusedText,
        };
        tokenIdx++;

        // El siguiente carácter en el patrón debe ser '_' (la mitad derecha del decimal)
        if (
          patternIdx + 1 >= pattern.length ||
          pattern[patternIdx + 1] !== '_'
        ) {
          return fail('DEC_MISSING_RIGHT_PLACEHOLDER', { patternIdx });
        }
        patternIdx += 2; // Saltamos la coma y el guion bajo
      }
      else if (role === 'thou') {
        // R114: a thousands separator. The right part is a group of exactly
        // three digits (its decimals may follow at the end: "1,234.5").
        if (!pending || pending.kind !== 'value') return fail('THOU_WITHOUT_LEFT_VALUE', { patternIdx });
        skipGaps();
        if (tokenIdx >= tokens.length || tokens[tokenIdx].type !== 'number') return fail('EXPECTED_NUMBER_AFTER_THOU', { patternIdx });
        const rightRaw = tokens[tokenIdx].raw;
        if (!/^\d{3}(\.\d*)?([eE][+-]?\d+)?$/.test(rightRaw) || /[.eE]/.test(pending.raw)) {
          return fail('THOUSANDS_GROUP_INVALID', { left: pending.raw, right: rightRaw });
        }
        const fusedText = `${pending.raw}${rightRaw}`;
        const fused = Number(fusedText);
        if (!Number.isFinite(fused)) return fail('FUSION_UNSAFE', { left: pending.raw, right: rightRaw });
        pending = { kind: 'value', value: fused, raw: fusedText };
        tokenIdx++;
        if (patternIdx + 1 >= pattern.length || pattern[patternIdx + 1] !== '_') return fail('DEC_MISSING_RIGHT_PLACEHOLDER', { patternIdx });
        patternIdx += 2;
      }
      else {
        return fail('UNKNOWN_COMMA_ROLE', { patternIdx, role });
      }
    }
    else {
      return fail('UNKNOWN_PATTERN_CHAR', { patternIdx, ch });
    }
  }

  if (pending !== null) finalize();

  // Los separadores al final de la línea se ignoran
  skipGaps();
  if (tokenIdx < tokens.length) {
    return fail('EXTRA_TOKENS', {
      remaining: tokens.length - tokenIdx,
      tokenType: tokens[tokenIdx].type,
    });
  }

  // A row with its last cells missing (plan.short, main.js): fewer values
  // are fine; the caller fills the rest with nulls.
  if (values.length !== numColumns && !(plan.short && values.length < numColumns)) {
    return fail('COLUMN_COUNT_MISMATCH', {
      expected: numColumns,
      got: values.length,
    });
  }

  return { index, ok: true, values, diagnostics };
}
