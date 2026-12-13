import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES, withPreload, moduleList, withShell, shellFiles } from '../../tools/preload.mjs';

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

test('the service worker keeps the whole app for offline use (run node tools/preload.mjs if this fails)', () => {
  const sw = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
  assert.equal(withShell(sw), sw, 'sw.js: the list or its version is out of date');
  const files = shellFiles();
  for (const f of ['./', 'index.html', 'manifest.webmanifest', 'css/styles.css', 'src/main.js', 'src/ui.js', 'locales/pt.js', 'assets/fonts/archivo-latin.woff2', 'assets/vendor/jspdf.umd.min.js']) assert.ok(files.includes(f), f);
  assert.ok(!files.some((f) => /^https?:/.test(f)), 'only this site');
});

test('the manifest makes it installable on Android: name, standalone, 192 and 512 icons, a maskable one', () => {
  const m = JSON.parse(readFileSync(new URL('../../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.ok(m.name && m.short_name && m.start_url && m.id);
  assert.equal(m.display, 'standalone');
  const sizes = new Set(m.icons.map((i) => i.sizes));
  assert.ok(sizes.has('192x192') && sizes.has('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(readFileSync(new URL(`../../${i.src}`, import.meta.url)).length > 0, i.src);
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
});
