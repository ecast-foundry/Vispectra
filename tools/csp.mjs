#!/usr/bin/env node
// ============================================================
// tools/csp.mjs — the web pages' Content-Security-Policy
// ============================================================
// GitHub Pages cannot send headers, so the policy is a <meta> in each
// page (index.html, docs.html), between the csp:start / csp:end marks.
// It allows only the app's own files, plus downloads (connect-src) from
// the repositories Vispectra opens links from; the pages' inline scripts
// by their SHA-256 (this tool writes them; tests/tools/csp.test.js
// checks they are current). The desktop app has its own policy
// (src-tauri/tauri.conf.json).
//   node tools/csp.mjs
// ============================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WEB_HOSTS } from '../src/services/remote.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PAGES = ['index.html', 'docs.html'];

/** Sites a recipe's data are downloaded from on the web (services/remote.js WEB_HOSTS). */
export const DOWNLOAD_HOSTS = WEB_HOSTS.map((h) => `https://${h}`);

/** The SHA-256 (base64) of each inline <script> of a page. */
export function inlineHashes(html) {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => `'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
}

export function policy(html) {
  return [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' ${inlineHashes(html).join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' blob: data: ${DOWNLOAD_HOSTS.join(' ')}`,
    "frame-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');
}

const MARK = /<!-- csp:start -->[\s\S]*?<!-- csp:end -->/;
export const metaFor = (html) => `<!-- csp:start --><meta http-equiv="Content-Security-Policy" content="${policy(html)}"><!-- csp:end -->`;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  for (const page of PAGES) {
    const file = path.join(ROOT, page);
    let html = readFileSync(file, 'utf8');
    if (MARK.test(html)) html = html.replace(MARK, () => metaFor(html));
    else html = html.replace('<meta charset="UTF-8">', (m) => `${m}\n    ${metaFor(html)}`);
    writeFileSync(file, html);
    console.log(`${page}: ${inlineHashes(html).length} inline scripts`);
  }
}
