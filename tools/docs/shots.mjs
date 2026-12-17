#!/usr/bin/env node
// ============================================================
// TOOLS — PICTURES OF THE GUIDE (docs/img/<lang>/*.webp)
// ============================================================
// Takes the screenshots the guide shows, from the app itself, so they
// can be made again whenever the interface changes:
//
//   node tools/docs/shots.mjs                 every scene, English, Spanish and Portuguese
//   node tools/docs/shots.mjs --lang es       one language
//   node tools/docs/shots.mjs --only tpl-     scenes whose name starts so
//
// Needs Node 22+ and Chromium or Chrome (VISPECTRA_CHROME=/path/to/chrome
// if it is not found). Serves the repository on 127.0.0.1 only, starts
// the browser headless with a throwaway profile, and asks nothing of the
// network. A developer tool: the app does not use it.
// ============================================================
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'docs/img');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i === -1 ? d : args[i + 1]; };
const LANGS = opt('lang') ? [opt('lang')] : ['en', 'es', 'pt'];
const ONLY = opt('only', '');
// Pictures at twice the pixels: the guide shows them at their CSS size
// (srcset 2x), sharp on any screen and when zoomed.
const DPR = 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── A static server for the repository (hidden files left out) ──
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.md': 'text/markdown', '.ttf': 'font/ttf', '.woff2': 'font/woff2',
  '.csv': 'text/csv', '.txt': 'text/plain', '.yaml': 'text/yaml', '.yml': 'text/yaml' };
const server = createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(ROOT, rel.endsWith('/') ? `${rel}index.html` : rel);
  if (!file.startsWith(ROOT) || rel.split('/').some((p) => p.startsWith('.'))) { res.writeHead(404); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ── The browser ──
const CANDIDATES = [process.env.VISPECTRA_CHROME, '/usr/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
const chromePath = CANDIDATES.find((p) => fs.existsSync(p));
if (!chromePath) { console.error('Chromium or Chrome not found: set VISPECTRA_CHROME.'); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-shots-'));
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`,
  '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
let port;
for (let i = 0; i < 100 && !port; i++) {
  await sleep(100);
  try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* not yet */ }
}
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const sock = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => { sock.onopen = r; });
let id = 0;
const pending = new Map();
const errors = [];
sock.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); sock.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

// ── Helpers run in the page ──
const PAGE_HELPERS = `
  window.__s = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__until = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await __s(200); } return false; };
  window.__mode = async (k) => { document.querySelectorAll('.mode-tab')[k].click(); await __s(500); };
  window.__figTab = async (id) => { document.querySelector('#figTabs [data-tab="' + id + '"]')?.click(); await __s(300); };
  // What to crop: the element marked data-shot.
  window.__mark = (el) => { document.querySelectorAll('[data-shot]').forEach((e) => e.removeAttribute('data-shot')); if (el) el.setAttribute('data-shot', ''); return !!el; };
  window.__open = async (toggleId) => { const b = document.getElementById(toggleId); if (b && b.getAttribute('aria-expanded') !== 'true') { b.click(); await __s(300); } };
  // Several elements in one picture: a transparent box over all of them.
  window.__markUnion = (els, pad = 8) => {
    const rs = els.filter(Boolean).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
    if (!rs.length) return false;
    const x0 = Math.min(...rs.map((r) => r.left)) - pad + scrollX, y0 = Math.min(...rs.map((r) => r.top)) - pad + scrollY;
    const x1 = Math.max(...rs.map((r) => r.right)) + pad + scrollX, y1 = Math.max(...rs.map((r) => r.bottom)) + pad + scrollY;
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;pointer-events:none;left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px';
    document.body.appendChild(box);
    return __mark(box);
  };
  // A picture is not a screen: the bar does not follow the scroll into it.
  document.head.insertAdjacentHTML('beforeend', '<style>.header{position:relative!important;top:auto!important}</style>');
  window.__op = async (id) => { const b = [...document.querySelectorAll('.sci-op[data-op="' + id + '"]')].find((x) => x.offsetParent); b?.click(); await __s(700); return !!b; };
`;

async function open({ lang, w = 1440, h = 900, theme = 'light', file = null, url = 'index.html' }) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: DPR, mobile: false });
  await send('Page.navigate', { url: BASE + url });
  await sleep(1200);
  await evaluate(`localStorage.clear(); indexedDB.deleteDatabase('vispectra'); localStorage.setItem('vispectra.lang','${lang}'); localStorage.setItem('vispectra.theme','${theme}')`);
  await send('Page.reload', { ignoreCache: true });
  await sleep(1500);
  await evaluate(PAGE_HELPERS);
  if (file) {
    const doc = await send('DOM.getDocument', { depth: 0 });
    const q = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#entradaArchivos' });
    await send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [].concat(file).map((f) => path.join(ROOT, f)) });
    await sleep(2500);
  }
}

/** The pointer rests on an element (for the help cards). */
async function hover(selector, wait = 1400) {
  const r = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
  if (!r) throw new Error(`hover: ${selector} not found`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x - 30, y: r.y });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y });
  await sleep(wait);
}

/** A picture of the element (selector) or of the window, as WebP. */
async function shoot(name, lang, selector = null, pad = 0) {
  let clip;
  if (selector) {
    const r = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height }; })()`);
    if (!r) throw new Error(`${name}: ${selector} not found`);
    clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.w + 2 * pad, height: r.h + 2 * pad, scale: 1 };
  }
  // Without an element: the window as it is seen.
  const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 90, ...(clip ? { clip, captureBeyondViewport: true } : {}) });
  const dir = path.join(OUT, lang);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.webp`);
  fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
  console.log(`  ${path.relative(ROOT, file)}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
}

const SAMPLE = 'examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv';
const NOTES_YAML = `annotations:
  - {type: vline, space: data, p1: [664, 0], labelAt: 0.55, labelRotate: -90, text: 'λ_(max) = {x} nm', color: '#2f6fde'}
  - {type: hline, space: data, p1: [0, 1.2], labelAt: 0.25, labelSide: before, text: 'A = {y}'}
  - {type: arrow, space: data, p1: [520, 1.05], p2: [600, 0.68], color: '#d97706', width: 1.5}
  - {type: text, space: data, p1: [470, 1.12], text: 'hombro', size: 13, italic: true, color: '#d97706'}
  - {type: text, space: data, p1: [215, 1.5], text: "\\\\textbf{Azul de metileno}, $t = 0$ s\\n$\\\\lambda_{max}$ = 664 nm, \\\\varepsilon \\\\approx 7.4\\\\times10^{4}", size: 14}
`;
const STRUCTURES_YAML = `annotations:
  - type: molecules
    space: frame
    p1: [0.03, 0.04]
    p2: [0.40, 0.40]
    place: top-center
    colors: element
    items:
      - {smiles: 'CN(C)C1=CC2=C(C=C1)N=C3C=CC(=[N+](C)C)C=C3S2', name: 'MB^{+}'}
  # The radical's one electron goes to the sulfur (C–S⁺=C): a half head.
  - {type: text, space: frame, p1: [0.64, 0.19], text: '\\textbf{•OH}', size: 14}
  - {type: curve, space: frame, p1: [0.640, 0.168], p2: [0.516, 0.160], bend: -0.42, barb: half, color: '#d97706', width: 1.4}
`;
const applyYaml = (yaml) => `(async () => {
  await __mode(1); await __figTab('more');
  const b = document.getElementById('toggleConfigPanel'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); await __s(300);
  const ta = document.getElementById('configTextarea'); ta.value = ${JSON.stringify(yaml)}; ta.dispatchEvent(new Event('input'));
  document.getElementById('btnApplyConfig').click(); await __s(1200);
})()`;

const recipe = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const KINETICS = 'examples/recipes/uvvis_cinetica_fotodegradacion.yaml';

/**
 * A scene: open (a file), apply a recipe or YAML, run `js` in the page
 * (helpers: __mode, __figTab, __open, __op, __mark), then shoot the
 * marked element ([data-shot]), a selector, or the window.
 */
const scene = (name, { file = null, yaml = null, w, h, url, js = '', shot = '[data-shot]', pad = 0, hoverOn = null }) => ({
  name,
  async run(lang) {
    await open({ lang, file, w, h, url });
    if (yaml) await evaluate(applyYaml(yaml));
    if (js) await evaluate(`(async () => { ${js} })()`);
    if (hoverOn) {
      await hover(hoverOn);
      // The tile and its card.
      await evaluate(`__markUnion([document.querySelector(${JSON.stringify(hoverOn)}), document.querySelector('.help-card')], 16)`);
    }
    await shoot(this.name, lang, shot, pad);
  },
});

// ── The scenes ──
// A design of experiments: its recipe (in the page's language where there is one) and its run table.
const doeRecipe = (lang, es, en) => (lang === 'en' ? `examples/recipes/en/${en}` : `examples/recipes/${es}`);
const doeScene = (name, { es, en, data, js }) => ({
  name,
  async run(lang) {
    await open({ lang, w: 1440, h: 1000, file: [doeRecipe(lang, es, en), data] });
    await evaluate(`(async () => { await __until(() => document.querySelector('#spectrumSvg .doe-runs, #spectrumSvg .doe-surface, #spectrumSvg .doe-bands'), 30000); ${js}
      await __s(900); window.scrollTo(0, 0); __mark(document.getElementById('plotWrapper')); })()`);
    await shoot(this.name, lang, '[data-shot]', 4);
  },
});

const SCENES = [
  // Getting started
  scene('app-empty', { shot: null }),
  scene('app-analysis', { file: SAMPLE, yaml: recipe(KINETICS), js: `await __mode(0); window.scrollTo(0, 0);`, shot: null }),
  scene('units', { file: SAMPLE, js: `await __mode(0); await __open('toggleXYPanel'); window.scrollTo(0, 0); __markUnion([document.getElementById('toggleXYPanel'), document.getElementById('selectX'), document.getElementById('sciUnitHint'), document.getElementById('sciYQuantity')], 8);` }),
  scene('palette', { file: SAMPLE, js: `await __mode(0); __mark(document.getElementById('sciPalette'));`, pad: 4 }),
  scene('steps', { file: SAMPLE, yaml: recipe(KINETICS), js: `await __mode(0); __mark(document.getElementById('pipelineContainer'));`, pad: 4 }),
  scene('step-editor', { file: SAMPLE, yaml: recipe(KINETICS), js: `await __mode(0); document.querySelector('#pipelineContainer .sci-stage, #pipelineContainer [data-step], #pipelineContainer li')?.click(); await __s(500); __mark(document.getElementById('sciStepEditor'));`, pad: 4 }),
  scene('results', { file: SAMPLE, yaml: recipe(KINETICS), w: 1440, h: 1200, js: `await __mode(0); document.querySelector('.inspector__tab[data-tab="results"]')?.click(); await __s(600); __mark(document.getElementById('inspector'));`, pad: 2 }),
  scene('export-panel', { file: SAMPLE, js: `await __mode(1); __mark(document.getElementById('exportGroup').closest('.role-selector') || document.getElementById('exportGroup'));`, pad: 4 }),
  // Making the figure: one picture per tab (the panel column)
  ...['size', 'text', 'axes', 'series', 'legend', 'more'].map((tab) => scene(`tab-${tab}`, { file: SAMPLE, w: 1440, h: 1400,
    js: `await __mode(1); await __figTab('${tab}'); window.scrollTo(0, 0);
      const ex = document.getElementById('exportGroup').closest('.role-selector') || document.getElementById('exportGroup'); ex.style.display = 'none';
      __mark(document.getElementById('rolePanel'));` })),
  scene('figure-direct', { file: SAMPLE, yaml: recipe('examples/recipes/figura_una_columna.yaml'), js: `await __mode(1); window.scrollTo(0, 0); __mark(document.getElementById('plotWrapper'));` }),
  // Shortcuts and help
  scene('help-card', { file: SAMPLE, js: `await __mode(0);`, hoverOn: '.sci-op[data-op="smooth.savgol"]' }),
  scene('shortcuts-dialog', { js: `document.getElementById('btnShortcuts').click(); await __s(400);`, shot: '#shortcutsDialog' }),
  // Annotations
  scene('notes-panel', { file: SAMPLE, yaml: NOTES_YAML, w: 1440, h: 1400, js: `await __figTab('notes'); document.querySelector('.ann-edit')?.click(); await __s(400); window.scrollTo(0, 0); __mark(document.getElementById('annotationsPanel'));`, pad: 4 }),
  // Samples, mosaic, recipes, batches
  scene('samples-panel', { file: SAMPLE, w: 1440, h: 1400, js: `await __mode(1); await __figTab('more'); await __open('toggleSamplesPanel'); __mark(document.getElementById('samplesSection'));`, pad: 4 }),
  scene('mosaic-panel', { file: SAMPLE, w: 1440, h: 1400, js: `await __mode(1); await __figTab('more'); await __open('toggleMosaicPanel'); __mark(document.getElementById('mosaicSection'));`, pad: 4 }),
  scene('config-live', { file: SAMPLE, yaml: recipe(KINETICS), w: 1440, h: 1400, js: `await __figTab('more'); __mark(document.getElementById('configPanel').closest('.role-selector') || document.getElementById('configPanel'));`, pad: 4 }),
  scene('recipe-chip', { file: SAMPLE, yaml: recipe(KINETICS), w: 1720, js: `window.scrollTo(0, 0); __markUnion([document.getElementById('btnOpen'), document.getElementById('recipeChip')], 10);` }),
  scene('batch-dialog', { file: SAMPLE, js: `document.getElementById('btnBatch').click(); await __s(600);`, shot: '#batchDialog' }),
  // Science pages
  scene('kinetics-figure', { file: SAMPLE, yaml: recipe(KINETICS), js: `await __mode(1); window.scrollTo(0, 0); __mark(document.getElementById('plotWrapper'));` }),
  scene('xrd-figure', { file: 'examples/xrd/synthetic/xrd_nacl_kcl_cuka.xy', yaml: recipe('examples/recipes/xrd_patron.yaml'), js: `await __mode(1); window.scrollTo(0, 0); __mark(document.getElementById('plotWrapper'));` }),
  scene('raman-figure', { file: 'examples/raman/synthetic/raman_minerals_fluorescence.csv', yaml: recipe('examples/recipes/raman_minerales.yaml'), js: `await __mode(1); window.scrollTo(0, 0); __mark(document.getElementById('plotWrapper'));` }),
  // Design of experiments
  doeScene('doe-ternary', { es: 'doe_dopaje_mezcla.yaml', en: 'doe_doping_mixture.yaml', data: 'examples/doe/doping_mixture.csv', js: `await __until(() => document.querySelector('.doe-best'), 20000);` }),
  doeScene('doe-surface', { es: 'doe_calcinacion_ccd.yaml', en: 'doe_calcination_ccd.yaml', data: 'examples/doe/synthesis_ccd.csv',
    js: `const k = document.getElementById('doe-kind'); k.value = 'surface3d'; k.dispatchEvent(new Event('change', { bubbles: true })); await __until(() => document.querySelector('#spectrumSvg .doe-surface path'), 20000);` }),
  scene('raman-analysis', { file: 'examples/raman/synthetic/raman_minerals_fluorescence.csv', yaml: recipe('examples/recipes/raman_minerales.yaml'), js: `await __mode(0); window.scrollTo(0, 0);`, shot: null }),
  // Infographic templates, opened with the example (the gallery's pictures).
  ...['article', 'column', 'pair', 'feature', 'strip', 'poster', 'portrait', 'poster9', 'poster12', 'poster16', 'poster24', 'poster30'].map((tpl) => ({
    name: `tpl-${tpl}`,
    async run(lang) {
      await open({ lang, w: 1500, h: 1000 });
      await evaluate(`(async () => { window.confirm = () => true; await __mode(2);
        const items = [...document.querySelectorAll('.info-stage .tpl-gallery__item')];
        const k = ${JSON.stringify(['article', 'column', 'pair', 'feature', 'strip', 'poster', 'portrait', 'poster9', 'poster12', 'poster16', 'poster24', 'poster30'].indexOf(tpl))};
        items[k].querySelector('.btn-primary').click();
        await __until(() => document.querySelector('.info-sheet svg') && document.getElementById('salida').dataset.kind === 'ok', 120000);
        await __s(800); })()`);
      await shoot(this.name, lang, '.info-sheet');
    },
  })),
  {
    // The tab with a template open: the side bar and the sheet.
    name: 'info-editor',
    async run(lang) {
      await open({ lang, w: 1500, h: 1000 });
      await evaluate(`(async () => { window.confirm = () => true; await __mode(2);
        const items = [...document.querySelectorAll('.info-stage .tpl-gallery__item')];
        items[0].querySelector('.btn-primary').click();
        await __until(() => document.querySelector('.info-sheet svg') && document.getElementById('salida').dataset.kind === 'ok', 40000);
        await __s(800); window.scrollTo(0, 0); })()`);
      await shoot(this.name, lang);
    },
  },
  {
    name: 'tpl-gallery',
    async run(lang) {
      // Twelve cards: a window tall enough that the stage does not scroll.
      await open({ lang, w: 1500, h: 2900 });
      await evaluate('__mode(2)');
      await shoot(this.name, lang, '.info-stage .tpl-groups');
    },
  },
  {
    name: 'figure-notes',
    async run(lang) {
      await open({ lang, file: SAMPLE });
      await evaluate(applyYaml(NOTES_YAML));
      await evaluate(`(async () => { await __figTab('notes'); window.scrollTo(0, 0); })()`);
      await shoot(this.name, lang, '#plotWrapper');
    },
  },
  {
    name: 'text-toolbar',
    async run(lang) {
      await open({ lang, file: SAMPLE });
      // The bar over the text of a note, its table of symbols open.
      await evaluate(applyYaml(NOTES_YAML));
      await evaluate(`(async () => { await __figTab('notes');
        document.querySelector('.ann-edit')?.click(); await __s(400);
        const items = [...document.querySelectorAll('.ann-item')];
        (items.find((li) => /textbf|Azul/.test(li.textContent)) || items[items.length - 1]).querySelector('.ann-item__name').click(); await __s(500);
        const bar = document.querySelector('.ann-form .tex-bar'); bar.querySelector('.tex-bar__more').click(); await __s(300);
        bar.parentElement.id = 'shotTex'; })()`);
      await shoot(this.name, lang, '#shotTex', 8);
    },
  },
  {
    name: 'figure-structures',
    async run(lang) {
      await open({ lang, file: SAMPLE });
      await evaluate(applyYaml(STRUCTURES_YAML));
      await evaluate(`(async () => { await __figTab('notes'); await __s(1500); window.scrollTo(0, 0); })()`);
      await shoot(this.name, lang, '#plotWrapper');
    },
  },
  {
    name: 'structures-panel',
    async run(lang) {
      await open({ lang, file: SAMPLE });
      await evaluate(applyYaml(STRUCTURES_YAML));
      await evaluate(`(async () => { await __figTab('notes'); document.querySelector('.ann-edit')?.click(); await __s(400);
        document.querySelector('.ann-item .ann-item__name').click(); await __s(900);
        const add = document.querySelector('.mol-add'); if (add) add.open = true; await __s(200);
        document.querySelector('.mol-editor').id = 'shotMol'; })()`);
      await shoot(this.name, lang, '#shotMol', 6);
    },
  },
  {
    name: 'figure-tabs',
    async run(lang) {
      await open({ lang, file: SAMPLE });
      await evaluate(`(async () => { await __mode(1); await __figTab('size'); })()`);
      await shoot(this.name, lang);
    },
  },
  {
    name: 'question-commas',
    async run(lang) {
      await open({ lang, file: 'examples/edge-cases/synthetic/abstract_ambiguous_commas.csv' });
      await shoot(this.name, lang, 'dialog.ask-modal[open]', 0);
    },
  },
  {
    name: 'guide',
    async run(lang) {
      await open({ lang, url: 'docs.html#/operations', w: 1440, h: 900 });
      await sleep(800);
      await shoot(this.name, lang);
    },
  },
];

try {
  await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable');
  for (const lang of LANGS) {
    console.log(`${lang}:`);
    for (const scene of SCENES.filter((s) => s.name.startsWith(ONLY))) {
      errors.length = 0;
      try { await scene.run(lang); } catch (err) { console.error(`  ${scene.name}: ${err.message}`); process.exitCode = 1; }
      if (errors.length) { console.error(`  ${scene.name}: page errors:\n    ${errors.join('\n    ')}`); process.exitCode = 1; }
    }
  }
} finally {
  sock.close();
  chrome.kill('SIGKILL');
  server.close();
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left for the system */ }
}
