// ============================================================
// SERVICES — WHAT THE READING SAID, AS A SENTENCE
// ============================================================
// The compiler and the format readers say what they found as codes
// ({severity, code, params}: MIXED_NOTATION, SPA_TRUNCATED…); this
// turns one into words in the language in use: read.diag.<CODE>, or
// read_error.<CODE> for a file that is not read at all. Rows and
// columns are counted from 1 here (from 0 in the params). The code is
// returned as it is when there is no text for it.
// tests/locales/readDiag.test.js checks every code the readers emit.
// ============================================================
import { t as translate, hasTranslation } from '../i18n.js';

/** Why the row parser (compiler/06_parser.js) gave up on a line: one sentence for all. */
export const PARSER_CODES = ['COLUMN_COUNT_MISMATCH', 'COMMA_ROLE_OVERFLOW', 'DEC_MISSING_RIGHT_PLACEHOLDER', 'DEC_WITHOUT_LEFT_VALUE', 'EXPECTED_COMMA', 'EXPECTED_NUMBER_AFTER_DEC', 'EXTRA_TOKENS', 'FUSION_UNSAFE', 'UNEXPECTED_NUMBER_IN_V_SLOT', 'UNKNOWN_COMMA_ROLE', 'UNKNOWN_PATTERN_CHAR', 'THOU_WITHOUT_LEFT_VALUE', 'EXPECTED_NUMBER_AFTER_THOU', 'THOUSANDS_GROUP_INVALID'];

export function readDiagText(d, { t = translate, has = hasTranslation, name = '' } = {}) {
  if (!d?.code) return '';
  const p = { ...(d.params || {}) };
  if (Number.isInteger(p.index)) p.row = p.index + 1;
  if (Number.isInteger(p.column)) p.col = p.column + 1;
  if (p.policy && has(`read.policy.${p.policy}`)) p.policy = t(`read.policy.${p.policy}`);
  if (p.proposed && has(`read.thousands_proposed.${p.proposed}`)) p.proposed = t(`read.thousands_proposed.${p.proposed}`);
  if (p.reason) {
    const r = PARSER_CODES.includes(p.reason) ? 'PARSE_FAILED' : p.reason;
    if (has(`read.reason.${r}`)) p.reason = t(`read.reason.${r}`);
  }
  const code = PARSER_CODES.includes(d.code) ? 'PARSE_FAILED' : d.code;
  if (p.others === '') p.others = '—';
  if (p.written === '') p.written = '—';
  if (has(`read.diag.${code}`)) return t(`read.diag.${code}`, p);
  if (has(`read_error.${d.code}`)) return t(`read_error.${d.code}`, { ...p, name }).replace(/^:\s*/, '');
  if (has(`sci.diag.${d.code}`)) return t(`sci.diag.${d.code}`, p);
  return d.code;
}
