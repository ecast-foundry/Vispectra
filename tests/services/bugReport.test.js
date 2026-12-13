import test from 'node:test';
import assert from 'node:assert/strict';
import { bugReportUrl } from '../../src/services/bugReport.js';

test('a problem report opens the GitHub form already filled in', () => {
  const url = new URL(bugReportUrl({ version: 'v9', userAgent: 'Firefox/140', lang: 'es', mode: 'figure', message: 'Invalid argument' }));
  assert.equal(url.origin + url.pathname, 'https://github.com/ecast-foundry/Vispectra/issues/new');
  const q = url.searchParams;
  assert.equal(q.get('template'), 'bug_report.yml');
  assert.equal(q.get('title'), '[bug] Invalid argument');
  assert.equal(q.get('version'), 'v9');
  assert.equal(q.get('environment'), 'Firefox/140\nlanguage: es\nmode: figure');
  assert.match(q.get('what'), /Invalid argument/);
  // Without an error: an empty report, nothing invented.
  assert.equal(new URL(bugReportUrl({ version: 'v9' })).searchParams.get('what'), null);
});
