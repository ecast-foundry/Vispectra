// ============================================================
// COMPILER — SHARED TOKENIZER
// ============================================================

export function tokenize(line) {
  const tokens = [];
  let i = 0;

  while (i < line.length) {
    if (isNumberStart(line, i)) {
      const start = i;
      const { end, hasDot } = consumeNumber(line, i);
      const raw = line.slice(start, end);
      const value = parseFloat(raw);
      tokens.push({
        type: 'number',
        raw,
        value: Number.isNaN(value) ? null : value,
        hasDot,
        start,
        end,
      });
      i = end;
      continue;
    }

    if (line[i] === ',') {
      // A comma followed by blanks ("1.5, 2.0") is one separator, not a
      // comma plus a hard separator (R12). The blanks are absorbed and the
      // comma is marked: a decimal comma is followed by digits (R4), so a
      // spaced comma can only separate columns (04b, R111).
      // Blanks between two commas (", ,") are one empty cell (R116): the
      // comma separates, and a gap stands for the cell.
      const start = i;
      let j = i + 1;
      while (line[j] === ' ' || line[j] === '\t') j++;
      if (j > i + 1 && line[j] === ',') {
        tokens.push({ type: 'comma', start, end: j, spaced: true });
        tokens.push({ type: 'gap', raw: '', start: j, end: j, written: false });
        i = j;
        continue;
      }
      const spaced = j > i + 1;
      i = spaced ? j : i + 1;
      tokens.push({ type: 'comma', start, end: i, spaced });
      continue;
    }

    // Separador duro: espacios, punto y coma, tabs, etc. Digits inside a
    // word ("Diesel_DE80_1", "p0A1", "H2O") belong to the word (R112).
    const start = i;
    let inWord = false;
    while (i < line.length && line[i] !== ',' && !(isNumberStart(line, i) && !inWord)) {
      const ch = line[i];
      inWord = isWordChar(ch) || (inWord && ch === '.' && isDigit(line[i + 1]));
      i++;
    }
    if (i === start) { i++; continue; }
    tokens.push({
      type: 'separator',
      raw: line.slice(start, i),
      start,
      end: i,
    });
  }

  return splitEmptyCells(tokens);
}

// R116: a written missing value. Only between delimiters, as a whole cell.
const MISSING = /^(-{1,3}|—|NaN|nan|NAN|NA|N\/A|n\/a|null|NULL|\?)$/;

/**
 * R116: between two numbers, a separator made of two or more tabs or
 * semicolons with nothing (or a written missing value: "--", "NaN",
 * "n/a") between them holds empty cells: "1\t\t3" is 1, empty, 3. It
 * becomes separator, gap, separator… so the lexer can write 'v' and the
 * parser keeps the columns in place. Blanks alone never make a cell
 * (aligned columns), nor does a word ("Vis" is a text cell).
 */
function splitEmptyCells(tokens) {
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k];
    const last = k === tokens.length - 1;
    if (tok.type !== 'separator' || tokens[k - 1]?.type !== 'number' || (!last && tokens[k + 1]?.type !== 'number')) { out.push(tok); continue; }
    const delims = tok.raw.match(/[\t;]/g) || [];
    const cells = tok.raw.split(/[\t;]/).map((c) => c.trim());
    if (last) {
      // At the end of the line: only written missing values make cells
      // ("1;NaN;NaN"); bare trailing delimiters are padding (";;;;").
      const tail = cells.slice(1);
      if (cells[0] !== '' || !tail.length || !tail.every((c) => c === '' || MISSING.test(c)) || !tail.some((c) => c !== '')) { out.push(tok); continue; }
      while (tail.length && tail[tail.length - 1] === '') tail.pop();
      let at = tok.start;
      tail.forEach((c, n) => {
        out.push({ type: 'separator', raw: delims[n], start: at, end: at + 1 });
        out.push({ type: 'gap', raw: c, start: at + 1, end: at + 1, written: c !== '' });
        at += 1 + c.length;
      });
      continue;
    }
    if (delims.length < 2) { out.push(tok); continue; }
    const inner = cells.slice(1, -1);
    if (cells[0] !== '' || cells[cells.length - 1] !== '' || !inner.every((c) => c === '' || MISSING.test(c))) { out.push(tok); continue; }
    let at = tok.start;
    inner.forEach((c, n) => {
      out.push({ type: 'separator', raw: delims[n], start: at, end: at + 1 });
      out.push({ type: 'gap', raw: c, start: at + 1, end: at + 1, written: c !== '' });
      at += 1 + c.length;
    });
    out.push({ type: 'separator', raw: delims[delims.length - 1], start: at, end: tok.end });
  }
  return out;
}

function isNumberStart(line, i) {
  const ch = line[i];
  if (ch === undefined) return false;
  if (isLetter(line[i - 1])) return false;
  if (ch >= '0' && ch <= '9') return true;
  if (ch === '.' && isDigit(line[i + 1])) return true;
  if (ch === '+' || ch === '-') {
    if (isDigit(line[i + 1])) return true;
    if (line[i + 1] === '.' && isDigit(line[i + 2])) return true;
  }
  return false;
}

function isLetter(ch) {
  return ch !== undefined && (ch === '_' || /\p{L}/u.test(ch));
}

function isWordChar(ch) {
  return isLetter(ch) || isDigit(ch);
}

function isDigit(ch) {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

function consumeNumber(line, i) {
  const start = i;
  let hasDot = false;
  let hasDigits = false;
  let hasExponent = false;

  if (line[i] === '+' || line[i] === '-') i++;

  while (i < line.length) {
    const ch = line[i];

    if (isDigit(ch)) {
      hasDigits = true;
      i++;
    } else if (ch === '.' && !hasDot && !hasExponent) {
      hasDot = true;
      i++;
    } else if ((ch === 'e' || ch === 'E') && hasDigits && !hasExponent) {
      const next = line[i + 1];
      const nextNext = line[i + 2];
      const validExponent =
        isDigit(next) || ((next === '+' || next === '-') && isDigit(nextNext));
      if (!validExponent) break;
      hasExponent = true;
      i++;
      if (line[i] === '+' || line[i] === '-') i++;
    } else {
      break;
    }
  }

  return { start, end: i, hasDot };
}
