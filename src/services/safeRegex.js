// ============================================================
// SERVICES — REGULAR EXPRESSIONS FROM RECIPES, KEPT SAFE
// ============================================================
// A recipe (perhaps from someone else's link) may carry patterns: columns,
// labels, highlight, a panel's file, a sample. The browser's engine
// backtracks, and some patterns take exponential time on a short name
// ("catastrophic backtracking": (a+)+$, (\w*)*x, (a|a)*), freezing the
// tab. Before a pattern is compiled it is checked; the forms that can blow
// up are refused, and the caller falls back to matching the text as it is
// (and the recipe's check says why):
//   - longer than 200 characters;
//   - a repeated group that holds a repetition ((a+)+, (\d*\s?)*);
//   - a repeated group with alternatives that can match the same text
//     ((a|ab)*: refused whenever its alternatives are not plain distinct
//     words) — kept simple: any repeated group with | inside;
//   - back-references (\1…\9, \k<name>).
// What is tested is short (column and file names, under 1000 characters).
// Pure.
// ============================================================

export const MAX_PATTERN = 200;
const MAX_SUBJECT = 1000;

/**
 * Why a pattern is unsafe, or '' if it is safe.
 * @returns {'' | 'too_long' | 'nested' | 'alternation' | 'backref'}
 */
export function unsafeReason(pattern) {
  const p = String(pattern ?? '');
  if (p.length > MAX_PATTERN) return 'too_long';
  if (/\\[1-9]|\\k</.test(p)) return 'backref';
  // Walk the pattern: for each group, whether it holds a repetition or an
  // alternative, and whether it is repeated itself.
  const stack = [];
  let inClass = false;
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '\\') { i++; continue; }
    if (inClass) { if (c === ']') inClass = false; continue; }
    if (c === '[') { inClass = true; continue; }
    if (c === '(') { stack.push({ rep: false, alt: false }); continue; }
    const top = stack[stack.length - 1];
    if (c === '|') { if (top) top.alt = true; continue; }
    if (c === ')') {
      const g = stack.pop() || { rep: false, alt: false };
      const next = p[i + 1];
      const repeated = next === '*' || next === '+' || (next === '{' && /^\{\d*,\d*\}|^\{\d{2,}\}/.test(p.slice(i + 1)));
      if (repeated && g.rep) return 'nested';
      if (repeated && g.alt) return 'alternation';
      // The group is a repetition for its parent if it is repeated or holds one.
      const parent = stack[stack.length - 1];
      if (parent) parent.rep ||= g.rep || repeated;
      continue;
    }
    if ((c === '*' || c === '+' || c === '{') && top) top.rep = true;
  }
  return '';
}

/**
 * A RegExp from a recipe's pattern, or null when it is invalid or unsafe.
 * The tester it gives cuts the subject to 1000 characters.
 */
export function safeRegExp(pattern, flags = 'i') {
  if (unsafeReason(pattern)) return null;
  try { return new RegExp(String(pattern), flags); } catch { return null; }
}

/** A test function: the pattern if it is safe, else the text as it is (any case). */
export function safeTest(pattern, flags = 'i') {
  const re = safeRegExp(pattern, flags);
  if (re) return (s) => re.test(String(s ?? '').slice(0, MAX_SUBJECT));
  const low = String(pattern ?? '').toLowerCase();
  return (s) => String(s ?? '').toLowerCase().includes(low);
}
