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

test('the installed app takes shared and opened files: manifest, service worker and the file picker agree', async () => {
  const fs = await import('node:fs');
  const root = new URL('../../', import.meta.url);
  const m = JSON.parse(fs.readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  const sw = fs.readFileSync(new URL('sw.js', root), 'utf8');
  const html = fs.readFileSync(new URL('index.html', root), 'utf8');
  assert.equal(m.share_target.method, 'POST');
  assert.equal(m.share_target.enctype, 'multipart/form-data');
  assert.match(m.share_target.action, /\?share-target$/);
  assert.match(sw, /searchParams\.has\('share-target'\)/);
  assert.equal(m.share_target.params.files[0].name, 'files');
  assert.match(sw, /form\.getAll\('files'\)/);
  // Every extension the file picker takes is shared and opened too.
  const picker = html.match(/id="entradaArchivos"[^>]*accept="([^"]+)"/)[1].split(',').filter((x) => x.startsWith('.'));
  const handled = new Set(Object.values(m.file_handlers[0].accept).flat());
  const shared = new Set(m.share_target.params.files[0].accept);
  for (const ext of picker) {
    assert.ok(handled.has(ext), `file_handlers: ${ext}`);
    assert.ok(shared.has(ext), `share_target: ${ext}`);
  }
});
