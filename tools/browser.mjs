// ============================================================
// A BROWSER TO DRIVE: the interface tests (tests/browser/), the videos
// ============================================================
// A static server of the repository on 127.0.0.1 (hidden files left
// out, nothing cached) and a headless Chromium driven through the
// DevTools protocol. Both close with close().
// ============================================================
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.md': 'text/markdown',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.csv': 'text/csv', '.txt': 'text/plain', '.yaml': 'text/yaml', '.yml': 'text/yaml',
  '.webmanifest': 'application/manifest+json',
};

/** Serves `root`; `mounts` maps a URL prefix (e.g. '/_out/') to another folder. */
export async function serve(root, mounts = {}) {
  const server = createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let base = root, sub = rel;
    for (const [prefix, dir] of Object.entries(mounts)) {
      if (rel.startsWith(prefix)) { base = dir; sub = rel.slice(prefix.length - 1); break; }
    }
    const file = path.join(base, sub.endsWith('/') ? `${sub}index.html` : sub);
    if (!file.startsWith(base) || sub.split('/').some((p) => p.startsWith('.'))) { res.writeHead(404); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

const CANDIDATES = [process.env.VISPECTRA_CHROME, '/usr/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);

/** A headless Chromium and its first page: { send, evaluate, on, errors, close }. */
export async function launch({ flags = [], env = {} } = {}) {
  const chromePath = CANDIDATES.find((p) => fs.existsSync(p));
  if (!chromePath) throw new Error('Chromium or Chrome not found: set VISPECTRA_CHROME.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-browser-'));
  const chrome = spawn(chromePath, ['--headless=new', '--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none',
    ...flags, `--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore', env: { ...process.env, ...env } });
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    await sleep(100);
    try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* not yet */ }
  }
  if (!port) throw new Error('Chromium did not start.');
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const sock = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => { sock.onopen = r; });
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  const errors = [];
  sock.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    for (const fn of listeners.get(m.method) || []) fn(m.params);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); sock.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const on = (method, fn) => { if (!listeners.has(method)) listeners.set(method, []); listeners.get(method).push(fn); };
  await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable');
  return {
    send, evaluate, on, errors,
    close() {
      sock.close();
      chrome.kill('SIGKILL');
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left for the system */ }
    },
  };
}
