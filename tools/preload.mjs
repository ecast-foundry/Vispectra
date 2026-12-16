// ============================================================
// TOOLS — PRELOAD: every module of a page, asked for at once
// ============================================================
// Without a build step the browser finds the modules level by level
// (main.js → ui.js → its imports → theirs…): one network round trip per
// level, about 3 s of a half-built page on an ordinary connection. A
// <link rel="modulepreload"> per module lets it ask for all of them as
// soon as the HTML arrives.
//
//   node tools/preload.mjs           writes the lists into index.html and docs.html,
//                                    and the files the service worker keeps (sw.js)
//   node tools/preload.mjs --check   exits 1 if one is out of date
//
// The list goes between <!-- modulepreload:start --> and
// <!-- modulepreload:end -->. Static imports and import('…') of a fixed
// module count; libraries loaded on demand (assets/vendor) do not.
// tests/tools/preload.test.js keeps the lists in step with the code.
// ============================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryCaseFiles } from '../src/services/tryCases.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PAGES = { 'index.html': 'src/main.js', 'docs.html': 'src/docs/app.js' };
const START = '<!-- modulepreload:start -->';
const END = '<!-- modulepreload:end -->';

const SPEC = /(?:^|[\s;])(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|(?:^|[\s;])import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/gm;

/** The modules a page loads, from its entry (paths from the root, in order found). */
export function moduleList(entry, root = ROOT) {
  const seen = new Set([entry]);
  const queue = [entry];
  while (queue.length) {
    const file = queue.shift();
    // Line comments first: one may hold "docs/*.md", not the start of a block.
    const code = readFileSync(path.join(root, file), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of code.matchAll(SPEC)) {
      const spec = m[1] || m[2] || m[3];
      if (!spec.startsWith('.')) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
      if (!/\.m?js$/.test(target) || target.startsWith('assets/') || seen.has(target)) continue;
      seen.add(target);
      queue.push(target);
    }
  }
  return [...seen];
}

/** The block for a page's HTML. */
export function preloadBlock(entry, root = ROOT, indent = '    ') {
  const lines = moduleList(entry, root).map((f) => `${indent}<link rel="modulepreload" href="${f}">`);
  return `${START}\n${lines.join('\n')}\n${indent}${END}`;
}

/** The page's HTML with its block brought up to date. */
export function withPreload(html, entry, root = ROOT) {
  const i = html.indexOf(START), j = html.indexOf(END);
  if (i < 0 || j < i) throw new Error('no modulepreload markers');
  const indent = /([ \t]*)$/.exec(html.slice(0, i))[1];
  return html.slice(0, i) + preloadBlock(entry, root, indent) + html.slice(j + END.length);
}

// ── The app kept by the service worker (sw.js) for offline use ──
const SW_START = '// precache:start';
const SW_END = '// precache:end';
/** Local files a page names in its HTML (styles, scripts, icons, images). */
function pageRefs(page, root) {
  const html = readFileSync(path.join(root, page), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const refs = [...html.matchAll(/\b(?:href|src)="([^"#:?]+)"/g)].map((m) => m[1]);
  return refs.filter((r) => /\.[a-z0-9]+$/i.test(r) && !r.endsWith('.html'));
}
/** The interface fonts a stylesheet names (the PDF fonts are kept when first used). */
function cssFonts(css, root) {
  const text = readFileSync(path.join(root, css), 'utf8');
  return [...text.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((m) => path.posix.normalize(path.posix.join(path.posix.dirname(css), m[1])));
}

/** What the service worker keeps on install: the pages, everything they load at once, the manifest and its icons. */
export function shellFiles(root = ROOT) {
  const files = new Set(['./', ...Object.keys(PAGES), 'manifest.webmanifest']);
  for (const [page, entry] of Object.entries(PAGES)) {
    for (const r of pageRefs(page, root)) files.add(r);
    for (const m of moduleList(entry, root)) files.add(m);
  }
  for (const f of [...files]) if (f.endsWith('.css')) for (const font of cssFonts(f, root)) files.add(font);
  const manifest = JSON.parse(readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) files.add(icon.src);
  files.add('assets/vendor/qrcode.js');
  // The cases of the empty screen open without a connection too.
  for (const f of tryCaseFiles()) files.add(f);
  return [...files];
}

/** sw.js with its list and version (a digest of the kept files: a new one on every change) up to date. */
export function withShell(sw, root = ROOT) {
  const i = sw.indexOf(SW_START), j = sw.indexOf(SW_END);
  if (i < 0 || j < i) throw new Error('no precache markers');
  const files = shellFiles(root);
  const hash = createHash('sha256');
  for (const f of files) if (f !== './') hash.update(f).update(readFileSync(path.join(root, f)));
  const list = files.map((f) => `  '${f}',`).join('\n');
  const block = `${SW_START}\nconst VERSION = '${hash.digest('hex').slice(0, 12)}';\nconst SHELL = [\n${list}\n];\n`;
  return sw.slice(0, i) + block + sw.slice(j);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const [page, entry] of Object.entries(PAGES)) {
    const file = path.join(ROOT, page);
    const html = readFileSync(file, 'utf8');
    const next = withPreload(html, entry);
    if (next === html) { console.log(`${page}: up to date (${moduleList(entry).length} modules)`); continue; }
    if (check) { console.log(`${page}: out of date`); stale++; continue; }
    writeFileSync(file, next);
    console.log(`${page}: ${moduleList(entry).length} modules`);
  }
  // After the pages: the digest covers their new lists.
  const swFile = path.join(ROOT, 'sw.js');
  const sw = readFileSync(swFile, 'utf8');
  const nextSw = withShell(sw);
  if (nextSw === sw) console.log(`sw.js: up to date (${shellFiles().length} files)`);
  else if (check) { console.log('sw.js: out of date'); stale++; }
  else { writeFileSync(swFile, nextSw); console.log(`sw.js: ${shellFiles().length} files`); }
  process.exit(stale ? 1 : 0);
}
