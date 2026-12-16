// ============================================================
// TOOLS — STAGE THE DESKTOP APP: the files the window loads, in dist/
// ============================================================
// The desktop app (src-tauri/) embeds the same files as the website, but
// only those the app uses: not the tests, the tools, the example data
// (but the few files the app opens itself) or the service worker (the
// desktop app has its files on disk already).
//
//   node tools/stage-desktop.mjs     (Tauri runs it before each build)
//
// dist/ is rebuilt from scratch every time and is not kept in git.
// tests/tools/stageDesktop.test.js checks that what the pages load is here.
// ============================================================
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryCaseFiles } from '../src/services/tryCases.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** What the desktop app carries, as paths from the repository's root. */
export const DESKTOP_FILES = [
  'index.html', 'docs.html', 'favicon.svg', 'favicon.png',
  'css', 'src', 'locales', 'assets', 'docs',
  // The poster and figure templates the app opens.
  'examples/infographic',
  // The cases offered on the empty screen (src/services/tryCases.js).
  ...tryCaseFiles(),
  // The guide links to these.
  'README.md', 'README.es.md', 'README.pt.md', 'ROADMAP.md', 'CHANGELOG.md', 'LICENSE', 'CITATION.cff',
  // The page names it for AI assistants (rel=describedby).
  'llms.txt',
];

/** Inside those, what the app never loads (the README's pictures). */
const LEFT_OUT = ['assets/readme'];

/** Copies DESKTOP_FILES into `out` (emptied first); hidden files stay out. */
export function stage(out = path.join(ROOT, 'dist'), root = ROOT) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const item of DESKTOP_FILES) {
    const from = path.join(root, item);
    if (!existsSync(from)) throw new Error(`missing: ${item}`);
    cpSync(from, path.join(out, item), {
      recursive: true,
      filter: (src) => !path.basename(src).startsWith('.') && !LEFT_OUT.includes(path.relative(root, src).split(path.sep).join('/')),
    });
  }
  // The website's own policy (tools/csp.mjs) goes: the window has its
  // own (tauri.conf.json), and the page's would block the app's channel.
  for (const page of ['index.html', 'docs.html']) {
    const file = path.join(out, page);
    writeFileSync(file, readFileSync(file, 'utf8').replace(/\s*<!-- csp:start -->[\s\S]*?<!-- csp:end -->/, ''));
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = stage();
  console.log(`staged the desktop app in ${path.relative(ROOT, out) || out}`);
}
