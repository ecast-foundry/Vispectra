// ============================================================
// SERVICES — BUG REPORT: a link to the form on GitHub
// ============================================================
// "Report a problem" opens GitHub's issue form (.github/ISSUE_TEMPLATE/
// bug_report.yml) with what helps to find the cause already written:
// the version, the browser, the language and mode, and the error shown.
// Nothing is sent by the app: the person reads the form, adds what they
// want and submits it themselves (or closes it).
// ============================================================
import { CITATION } from '../citation.js';

/** The form's address, filled in. */
export function bugReportUrl({ version = CITATION.version, userAgent = '', lang = '', mode = '', message = '' } = {}) {
  const environment = [userAgent, lang && `language: ${lang}`, mode && `mode: ${mode}`].filter(Boolean).join('\n');
  const params = new URLSearchParams({ template: 'bug_report.yml', title: message ? `[bug] ${String(message).slice(0, 80)}` : '[bug] ', version: version || '', environment });
  if (message) params.set('what', `The app showed: ${String(message).slice(0, 500)}\n\n`);
  return `https://github.com/${CITATION.github}/issues/new?${params}`;
}
