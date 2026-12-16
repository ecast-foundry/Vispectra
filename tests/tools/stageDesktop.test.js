import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stage } from '../../tools/stage-desktop.mjs';
import { shellFiles } from '../../tools/preload.mjs';

test('the desktop app carries everything the pages load, and not the website-only files', () => {
  const out = mkdtempSync(path.join(os.tmpdir(), 'vispectra-dist-'));
  try {
    stage(out);
    const webOnly = new Set(['./', 'sw.js', 'manifest.webmanifest']);
    for (const f of shellFiles()) if (!webOnly.has(f) && !f.includes('maskable')) assert.ok(existsSync(path.join(out, f)), f);
    // Loaded on demand: structures, InChI, the PDF fonts, the templates, the guide.
    for (const f of ['assets/vendor/inchi-js.min.mjs', 'assets/vendor/smiles-drawer.min.mjs', 'assets/fonts/pdf', 'examples/infographic', 'docs/guide/start.md', 'docs/guide/start.es.md'])
      assert.ok(existsSync(path.join(out, f)), f);
    // The website's content policy stays out: the window has its own.
    for (const p of ['index.html', 'docs.html']) assert.doesNotMatch(readFileSync(path.join(out, p), 'utf8'), /Content-Security-Policy/);
    for (const f of ['sw.js', 'tests', 'tools', 'src-tauri', 'examples/uv-vis/public', 'examples/batch', 'examples/uv-vis/synthetic/uvvis_calibration_MB_standards.csv', '.github', 'assets/readme']) assert.ok(!existsSync(path.join(out, f)), `${f} stays out`);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('the window config loads dist/ and builds it first; the window takes drops', () => {
  const conf = JSON.parse(readFileSync(new URL('../../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
  assert.equal(conf.build.frontendDist, '../dist');
  assert.match(conf.build.beforeBuildCommand, /stage-desktop/);
  // The window takes dropped files (a webview would open them as a page) and
  // hands them to the page (src/desktop.js, onDesktopDrop).
  assert.notEqual(conf.app.windows[0].dragDropEnabled, false);
  assert.equal(conf.app.withGlobalTauri, true);
  // No other site, at any time.
  assert.ok(!/https?:\/\/(?!ipc\.localhost)/.test(JSON.stringify(conf.app.security.csp)));
});
