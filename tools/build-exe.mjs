#!/usr/bin/env node
// ============================================================
// THE COMMAND LINE AND THE MCP SERVER AS SINGLE EXECUTABLES
// ============================================================
//   node tools/build-exe.mjs [--bun path/to/bun] [--target linux-x64,windows-x64]
//
// Bun (https://bun.sh) compiles bin/vispectra.mjs and bin/vispectra-mcp.mjs,
// with the runtime, the code and the files they read (the fonts used to
// measure text, the operations reference, the recipe keys, llms.txt), into
// one file per system: no Node, no install, no network. Bun is needed only
// here, to build: `bun` on the PATH, or --bun with its path.
// Written to dist/ (not in the repository):
//   dist/vispectra-<version>-linux-x64        dist/vispectra-mcp-<version>-linux-x64
//   dist/vispectra-<version>-windows-x64.exe  dist/vispectra-mcp-<version>-windows-x64.exe
// The files go in with `import … with { type: 'file' }`; inside the
// executable globalThis.__VISPECTRA_FILES maps their names to paths that
// fs can read (src/cli/common.js `embedded`).
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const BUN = opt('--bun', 'bun');
const TARGETS = opt('--target', 'linux-x64,windows-x64').split(',').map((s) => s.trim()).filter(Boolean);
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

// What the programs read from disk, by the name they ask for.
function files() {
  const out = {};
  const fonts = path.join(ROOT, 'assets/fonts/pdf');
  for (const dir of fs.readdirSync(fonts)) {
    const d = path.join(fonts, dir);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d)) if (f.endsWith('.ttf')) out[`fonts/${dir}/${f}`] = path.join(d, f);
  }
  out['docs/operations.md'] = path.join(ROOT, 'docs/operations.md');
  out['docs/recipe-keys.md'] = path.join(ROOT, 'docs/recipe-keys.md');
  out['llms.txt'] = path.join(ROOT, 'llms.txt');
  return out;
}

// An entry that names the files, then starts the program.
function entry(bin) {
  const dir = path.join(ROOT, 'dist/.build');
  fs.mkdirSync(dir, { recursive: true });
  const rel = (p) => './' + path.relative(dir, p).split(path.sep).join('/');
  const list = Object.entries(files());
  const lines = list.map(([, p], i) => `import f${i} from ${JSON.stringify(rel(p))} with { type: 'file' };`);
  lines.push(`globalThis.__VISPECTRA_FILES = { ${list.map(([n], i) => `${JSON.stringify(n)}: f${i}`).join(', ')} };`);
  lines.push(`await import(${JSON.stringify(rel(path.join(ROOT, 'bin', bin)))});`);
  const file = path.join(dir, bin.replace(/\.mjs$/, '.entry.mjs'));
  fs.writeFileSync(file, lines.join('\n') + '\n');
  return file;
}

const built = [];
for (const bin of ['vispectra.mjs', 'vispectra-mcp.mjs']) {
  const src = entry(bin);
  for (const target of TARGETS) {
    const name = `${bin.replace(/\.mjs$/, '')}-${VERSION}-${target}${target.startsWith('windows') ? '.exe' : ''}`;
    const out = path.join(ROOT, 'dist', name);
    execFileSync(BUN, ['build', '--compile', `--target=bun-${target}`, '--minify-syntax', src, '--outfile', out], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
    built.push([name, fs.statSync(out).size]);
  }
}
fs.rmSync(path.join(ROOT, 'dist/.build'), { recursive: true, force: true });
for (const [n, size] of built) console.log(`dist/${n}  ${(size / 1048576).toFixed(1)} MB`);
