// ============================================================
// PHASE 04b — DISAMBIGUATION (v5.4)
// ============================================================

import { lex } from './02_lexer.js';
import { tokenize } from './tokenizer.js';

const MAX_COMMAS = 20;

export function detectAmbiguities(blocks, lines) {
  const diagnostics = [];
  const enriched = [];

  for (const block of blocks) {
    const lexed = block.instances.map(i => lex(lines[i].content));
    const structures = lexed.map(l => l.structure);
    const commaCount = countCommas(block.pattern);
    const hasHardSeparator = block.pattern.includes('|');
    // R111: a comma followed by blanks in any row separates columns.
    const forcedSep = Array.from({ length: commaCount }, (_, k) => lexed.some(l => l.spacedCommas?.[k]));
    const roleFor = (k, other) => (forcedSep[k] ? 'sep' : other);

    if (commaCount === 0 || block.pattern.includes('v')) {
      enriched.push({ ...block, resolutions: [], isAmbiguous: false });
      continue;
    }

    // Hard separator present: commas are not column separators (R107, R114).
    if (hasHardSeparator) {
      const fitsAll = (roles) => {
        let columns = -1;
        for (const struct of structures) {
          const result = countColumns(struct, roles);
          if (!result.ok) return -1;
          if (columns === -1) columns = result.columns;
          else if (columns !== result.columns) return -1;
        }
        return structures.length ? columns : -1;
      };
      const allDec = Array.from({ length: commaCount }, (_, k) => roleFor(k, 'dec'));
      const decCols = fitsAll(allDec);
      // R114: every comma between a whole number of 1–3 digits and a group
      // of exactly three ("1,200", "12,345,678"): it may be a thousands
      // separator. When the decimal comma also fits, asked, never assumed:
      // with a decimal point in the same block ("400.5\t1,200") thousands
      // is proposed, otherwise the decimal comma of R107. When only
      // thousands fits ("1,234,567"), it is read so, and said.
      const example = thousandsFit(block, lines, forcedSep);
      const allThou = Array.from({ length: commaCount }, (_, k) => roleFor(k, 'thou'));
      const thouCols = example ? fitsAll(allThou) : -1;
      if (thouCols !== -1 && decCols !== -1) {
        const hasDot = structures.some((s) => s.includes('n'));
        const dec = { id: allDec.join(','), commas: allDec, columns: decCols, isDefault: !hasDot };
        const thou = { id: allThou.join(','), commas: allThou, columns: thouCols, isDefault: hasDot };
        diagnostics.push({ severity: 'warn', code: 'THOUSANDS_OR_DECIMAL', params: { pattern: block.pattern, example, proposed: hasDot ? 'thousands' : 'decimal' } });
        enriched.push({ ...block, resolutions: hasDot ? [thou, dec] : [dec, thou], isAmbiguous: true });
        continue;
      }
      if (thouCols !== -1) {
        diagnostics.push({ severity: 'info', code: 'THOUSANDS_READ', params: { pattern: block.pattern, example } });
        enriched.push({ ...block, resolutions: [{ id: allThou.join(','), commas: allThou, columns: thouCols, isDefault: true }], isAmbiguous: false });
        continue;
      }
      // R107: hard separator present → all commas are decimal by definition.
      // Must run BEFORE hasN, otherwise a dot-decimal in any structure
      // (e.g. "8.9E-4") would force allSep and split european numbers.
      // Structural validity is required: if allDec does not fit, the block
      // is garbage (commas are mandated to be decimal but do not compose).
      if (decCols === -1) {
        enriched.push({ ...block, resolutions: [], isAmbiguous: false });
        continue;
      }
      enriched.push({
        ...block,
        resolutions: [{ id: allDec.join(','), commas: allDec, columns: decCols, isDefault: true }],
        isAmbiguous: false,
      });
      continue;
    }

    // R98: dot-decimal present (and no hard separator) → commas can only be separators.
    const hasN = structures.some(s => s.includes('n'));
    if (hasN) {
      const allSep = Array(commaCount).fill('sep');
      let columns = -1;
      if (structures.length > 0) {
        const result = countColumns(structures[0], allSep);
        if (result.ok) columns = result.columns;
      }
      enriched.push({
        ...block,
        resolutions: [{ id: allSep.join(','), commas: allSep, columns, isDefault: true }],
        isAmbiguous: false,
      });
      continue;
    }

    if (commaCount > MAX_COMMAS) {
      const allSep = Array(commaCount).fill('sep');
      let columns = -1;
      if (structures.length > 0) {
        const result = countColumns(structures[0], allSep);
        if (result.ok) columns = result.columns;
      }
      diagnostics.push({
        severity: 'warn',
        code: 'TOO_MANY_COMMAS',
        params: { pattern: block.pattern.substring(0, 60) + '...', commas: commaCount, max: MAX_COMMAS, fallback: 'all-sep' },
      });
      enriched.push({
        ...block,
        resolutions: [{ id: allSep.join(','), commas: allSep, columns, isDefault: true }],
        isAmbiguous: false,
      });
      continue;
    }

    const resolutions = enumerateResolutions(structures, commaCount, hasHardSeparator, headerColumns(block, lines), forcedSep, startsWithXGrid(block, lines));

    let isGarbage = false;
    if (resolutions.length > 0) {
      const defaultRes = resolutions[0];
      let failCount = 0;
      for (const struct of structures) {
        if (!countColumns(struct, defaultRes.commas).ok) failCount++;
      }
      if (failCount > structures.length / 2) isGarbage = true;
    }

    if (isGarbage) {
      enriched.push({ ...block, resolutions: [], isAmbiguous: false });
      continue;
    }

    if (resolutions.length === 0) {
      diagnostics.push({ severity: 'error', code: 'NO_VALID_RESOLUTION', params: { pattern: block.pattern } });
      enriched.push({ ...block, resolutions: [], isAmbiguous: true });
      continue;
    }

    const hasConsecutiveCommas = block.pattern.includes(',,');
    let isAmbiguous;
    if (resolutions.length === 1) {
      isAmbiguous = hasConsecutiveCommas || !resolutions[0].isDefault;
    } else {
      isAmbiguous = true;
    }

    enriched.push({ ...block, resolutions, isAmbiguous });
  }

  return {
    blocks: enriched,
    hasAmbiguity: enriched.some(b => b.isAmbiguous),
    diagnostics,
  };
}

/**
 * R114: in every row of the block, every comma not fixed as a separator
 * stands between a whole number (1–3 digits, not starting with 0; or
 * three digits right after another such comma) and exactly three digits
 * (with a decimal part only at the end of the number: "1,234.5").
 * Returns one such number as written ("1,200"), or null.
 */
function thousandsFit(block, lines, forcedSep) {
  if (!block.instances.length) return null;
  let example = null;
  for (const i of block.instances) {
    const toks = tokenize(lines[i].content);
    let t = 0;
    while (t < toks.length && toks[t].type === 'separator') t++;
    while (t < toks.length && toks[t].type === 'comma') t++;
    let k = 0, any = false;
    for (; t < toks.length; t++) {
      if (toks[t].type !== 'comma') continue;
      if (forcedSep[k++]) continue;
      const left = toks[t - 1], right = toks[t + 1];
      if (!left || !right || left.type !== 'number' || right.type !== 'number') return null;
      const chained = toks[t - 2]?.type === 'comma';
      if (!(chained ? /^\d{3}$/ : /^[+-]?[1-9]\d{0,2}$/).test(left.raw)) return null;
      const more = toks[t + 2]?.type === 'comma';
      if (!(more ? /^\d{3}$/ : /^\d{3}(\.\d*)?([eE][+-]?\d+)?$/).test(right.raw)) return null;
      example = example || `${left.raw},${right.raw}`;
      any = true;
    }
    if (!any) return null;
  }
  return example;
}

function countCommas(pattern) {
  let n = 0;
  for (const ch of pattern) if (ch === ',') n++;
  return n;
}

function isParity(commas) {
  for (let i = 0; i < commas.length; i++) {
    const expected = i % 2 === 0 ? 'dec' : 'sep';
    if (commas[i] !== expected) return false;
  }
  return true;
}

/**
 * R110. How many columns the header above a block names: the nearest
 * non-empty line before the block's first row, split on commas, when
 * every cell is a name (not a number). null when there is no such line.
 * "Channel,Counts" above "1,1022" says the comma separates two columns.
 */
export function headerColumns(block, lines) {
  const first = Math.min(...(block.instances || []));
  if (!Number.isFinite(first)) return null;
  for (let i = first - 1; i >= 0 && i >= first - 3; i--) {
    const text = String(lines[i]?.content ?? '').trim();
    if (!text) continue;
    const cells = text.split(',').map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
    if (cells.length < 2) return null;
    const isName = (c) => c !== '' && !/^[-+]?[\d.,]+([eE][-+]?\d+)?$/.test(c) && /[A-Za-zÀ-ÿ]/.test(c);
    return cells.every(isName) ? cells.length : null;
  }
  return null;
}

/**
 * R113. Read with every comma as a separator, do the block's rows start
 * with an x grid: whole numbers on a constant step (100, 101, 102… or
 * channels 1, 2, 3…, with the step measured against the line number, so
 * a sample with gaps still counts), with another column that varies?
 * A file of one value per line does not go up by the same whole step on
 * every line, so "100,8922" with no header is an x and a y.
 */
export function startsWithXGrid(block, lines) {
  const rows = (block.instances || []).map((i) => ({
    n: lines[i]?.index ?? i,
    cells: String(lines[i]?.content ?? '').trim().split(',').map((c) => c.trim()),
  }));
  if (rows.length < 5) return false;
  const width = rows[0].cells.length;
  if (width < 2 || rows.some((r) => r.cells.length !== width || r.cells.some((c) => !/^[-+]?\d+$/.test(c)))) return false;
  const x = rows.map((r) => Number(r.cells[0]));
  const step = (x[1] - x[0]) / (rows[1].n - rows[0].n);
  if (!Number.isFinite(step) || step === 0) return false;
  for (let k = 1; k < rows.length; k++) {
    if (Math.abs(x[k] - x[k - 1] - step * (rows[k].n - rows[k - 1].n)) > 1e-9) return false;
  }
  for (let c = 1; c < width; c++) {
    if (rows.some((r) => r.cells[c] !== rows[0].cells[c])) return true;
  }
  return false;
}

function enumerateResolutions(structures, commaCount, hasHardSeparator, namedColumns = null, forcedSep = [], xGrid = false) {
  if (hasHardSeparator) {
    const allDec = Array.from({ length: commaCount }, (_, k) => (forcedSep[k] ? 'sep' : 'dec'));
    let columns = -1;
    if (structures.length > 0) {
      const result = countColumns(structures[0], allDec);
      if (result.ok) columns = result.columns;
    }
    return [{ id: allDec.join(','), commas: allDec, columns, isDefault: true }];
  }

  const total = 1 << commaCount;
  const resolutions = [];

  for (let bits = 0; bits < total; bits++) {
    const commas = [];
    for (let k = 0; k < commaCount; k++) {
      commas.push((bits >> k) & 1 ? 'dec' : 'sep');
    }
    if (commas.some((c, k) => c === 'dec' && forcedSep[k])) continue;

    let valid = true;
    let columns = -1;

    for (const struct of structures) {
      const result = countColumns(struct, commas);
      if (!result.ok) { valid = false; break; }
      if (columns === -1) columns = result.columns;
      else if (columns !== result.columns) { valid = false; break; }
    }

    if (valid) {
      resolutions.push({ id: commas.join(','), commas, columns, isDefault: false });
    }
  }

  if (resolutions.length === 1) {
    resolutions[0].isDefault = true;
  } else if (resolutions.length > 1) {
    // R110: a header that names k columns proposes the reading with k
    // columns; else R113: when parity (R97) would leave one column and
    // the rows start with an x grid, every comma separates; else parity.
    // Either way the user is still asked.
    const named = namedColumns ? resolutions.filter(r => r.columns === namedColumns) : [];
    const parity = resolutions.find(r => isParity(r.commas));
    const allSep = resolutions.find(r => r.commas.every(c => c === 'sep'));
    if (named.length === 1) named[0].isDefault = true;
    else if (xGrid && allSep && (!parity || parity.columns === 1)) allSep.isDefault = true;
    else if (parity) parity.isDefault = true;
    else resolutions[0].isDefault = true;
  }

  resolutions.sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    if (a.columns !== b.columns) return b.columns - a.columns;
    return a.id.localeCompare(b.id);
  });

  return resolutions;
}

function countColumns(structure, resolution) {
  let columns = 0;
  let pending = false;
  let pendingHasDot = false;
  let commaIdx = 0;
  let i = 0;

  while (i < structure.length) {
    const ch = structure[i];

    if (ch === 'n' || ch === 'z') {
      if (pending) return { ok: false };
      pending = true;
      pendingHasDot = (ch === 'n');
      i++;
    } else if (ch === 'v') {
      // An empty cell is a slot, counted where it ends (as 04c does).
      if (pending) return { ok: false };
      pending = true;
      pendingHasDot = true;
      i++;
    } else if (ch === '|') {
      if (pending) { columns++; pending = false; }
      i++;
    } else if (ch === ',') {
      if (commaIdx >= resolution.length) return { ok: false };
      const dec = resolution[commaIdx++];
      if (dec === 'sep') {
        columns++;
        pending = false;
        pendingHasDot = false;
        i++;
      } else if (dec === 'thou') {
        // A thousands group: the right part may carry the decimals.
        if (!pending || pendingHasDot) return { ok: false };
        if (i + 1 >= structure.length) return { ok: false };
        if (structure[i + 1] !== 'z' && structure[i + 1] !== 'n') return { ok: false };
        pendingHasDot = structure[i + 1] === 'n';
        i += 2;
      } else {
        if (!pending || pendingHasDot) return { ok: false };
        if (i + 1 >= structure.length) return { ok: false };
        if (structure[i + 1] !== 'z') return { ok: false };
        pendingHasDot = true;
        i += 2;
      }
    } else {
      return { ok: false };
    }
  }

  if (pending) {
    columns++;
  } else if (structure.length > 0) {
    const lastCh = structure[structure.length - 1];
    if (lastCh === '|') {
      columns++;
    } else if (lastCh === ',' && commaIdx > 0 && resolution[commaIdx - 1] === 'sep') {
      columns++;
    }
  }

  return { ok: true, columns };
}
