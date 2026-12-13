import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES, withPreload, moduleList } from '../../tools/preload.mjs';

test('each page asks for all its modules at once (run node tools/preload.mjs if this fails)', () => {
  for (const [page, entry] of Object.entries(PAGES)) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    assert.equal(withPreload(html, entry), html, `${page}: the modulepreload list is out of date`);
  }
  // The app's list reaches the modules main.js loads late (ui.js, i18n.js) and the locales.
  const app = moduleList(PAGES['index.html']);
  for (const m of ['src/ui.js', 'src/i18n.js', 'locales/es.js', 'src/chem/inchi.js']) assert.ok(app.includes(m), m);
  assert.ok(!app.some((m) => m.startsWith('assets/')), 'libraries loaded on demand stay out');
});
