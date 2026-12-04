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
      // Blanks between two commas (", ,") stay: they are an empty slot.
      const start = i;
      let j = i + 1;
      while (line[j] === ' ' || line[j] === '\t') j++;
      const spaced = j > i + 1 && line[j] !== ',';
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

  return tokens;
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
