// ============================================================
// THE INTERFACE, IN A REAL BROWSER
// ============================================================
//   npm run test:ui        (Chromium or Chrome; VISPECTRA_CHROME=path)
//
// The app served from the repository and driven as a person would:
// files given to its file input, its switches and selects changed, the
// mouse dragged. Each test checks what is on the page afterwards and
// that nothing was thrown. Not part of `npm test` (it needs a browser);
// skipped when there is none.
// ============================================================
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve, launch, sleep } from '../../tools/browser.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ex = (rel) => ROOT + rel;
let srv, b, requests;
let noBrowser = null;

before(async () => {
  srv = await serve(ROOT);
  try { b = await launch(); } catch (e) { noBrowser = e.message; return; }
  requests = [];
  await b.send('Network.enable');
  b.on('Network.requestWillBeSent', (p) => requests.push(p.request.url));
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
});
after(() => { b?.close(); srv?.close(); });

const js = (expr) => b.evaluate(expr);
/** Waits until `expr` is truthy in the page; returns its value. */
async function until(expr, ms = 15000, what = expr) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await js(expr).catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`waited ${ms} ms for: ${what}`);
    await sleep(150);
  }
}
async function open(lang = 'es') {
  // The language is remembered: set it, then load the page afresh.
  await b.send('Page.navigate', { url: `${srv.base}index.html` });
  await until("document.readyState === 'complete'");
  await js(`localStorage.setItem('vispectra.lang', '${lang}'); 1`);
  await b.send('Page.navigate', { url: `${srv.base}index.html` });
  await until(`document.readyState === 'complete' && !!document.getElementById('entradaArchivos') && document.documentElement.lang === '${lang}'`);
  await sleep(400);
  b.errors.length = 0;
}
async function give(...files) {
  const { root } = await b.send('DOM.getDocument');
  const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#entradaArchivos' });
  await b.send('DOM.setFileInputFiles', { nodeId, files });
  await js("document.getElementById('entradaArchivos').dispatchEvent(new Event('change', { bubbles: true })); 1");
}
const status = () => js("document.getElementById('salida').innerText");
const set = (sel, value) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e.type === 'checkbox') e.checked = ${JSON.stringify(value)}; else e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
const openPanel = (toggle) => js(`(() => { const t = document.getElementById('${toggle}'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); return 1; })()`);

describe('the app in a browser', () => {
  it('opens without errors and asks for nothing outside itself', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    requests.length = 0;
    await open('es');
    await sleep(1500);
    assert.deepEqual(b.errors, []);
    const outside = requests.filter((u) => !u.startsWith(srv.base) && !/^(data|blob|about|chrome-extension):/.test(u));
    assert.deepEqual(outside, [], 'everything is served by the app itself (offline)');
    assert.equal(await js('document.documentElement.lang'), 'es');
  });

  it('the language switch translates the page', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    const es = await js("document.querySelector('#toggleDoePanel')?.innerText");
    await set('#langSelector', 'pt');
    await until("document.documentElement.lang === 'pt'");
    const pt = await js("document.querySelector('#toggleDoePanel')?.innerText");
    assert.match(es, /Diseño de experimentos/);
    assert.match(pt, /Planejamento de experimentos/);
    assert.deepEqual(b.errors, []);
  });

  it('a table opens: its status, its series, a figure', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/uv-vis/synthetic/uvvis_job_1a2.csv'));
    await until("/uvvis_job_1a2\\.csv/.test(document.getElementById('salida').innerText) && !/Procesando/.test(document.getElementById('salida').innerText)");
    assert.match(await status(), /columnas · \d+ filas/);
    assert.ok(await js("document.querySelectorAll('.checkbox-y').length") >= 2);
    assert.ok(await until("document.querySelectorAll('#spectrumSvg path').length"));
    assert.deepEqual(b.errors, []);
  });

  it('a file that is not read says why in words, not in codes', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    const png = fs.readdirSync(ex('docs/img/es')).find((f) => /\.(png|webp)$/.test(f));
    await give(ex(`docs/img/es/${png}`));
    await until(`document.getElementById('salida').innerText.includes(${JSON.stringify(png)})`);
    const s = await status();
    assert.doesNotMatch(s, /\b[A-Z]{2,}_[A-Z_]{2,}\b/, s);
    assert.ok(s.length > png.length + 10, s);
    assert.deepEqual(b.errors, []);
  });

  it('a recipe with its table of runs: the ternary plot and the best blend', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/recipes/doe_dopaje_mezcla.yaml'), ex('examples/doe/doping_mixture.csv'));
    await until("document.querySelector('.doe-best')", 20000);
    assert.equal(await js("document.getElementById('doe-kind').value"), 'ternary');
    assert.match(await js("document.querySelector('.doe-best').textContent"), /D = 0\.\d+.*TiO2 = 0\.\d+/);
    assert.ok(await js("document.querySelectorAll('#spectrumSvg .doe-runs circle').length") >= 9);
    assert.ok(await js("!!document.querySelector('#spectrumSvg .color-bar')"));
    assert.deepEqual(b.errors, []);
  });

  it('the design panel: roles suggested, a contour map, a 3D surface that turns', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/doe/synthesis_ccd.csv'));
    await until("/synthesis_ccd/.test(document.getElementById('salida').innerText)");
    await openPanel('toggleDoePanel');
    await until("!document.getElementById('doe-on').disabled");
    await set('#doe-on', true);
    await until("document.querySelectorAll('.doe-fit').length === 2");
    assert.equal(await js("[...document.querySelectorAll('[data-doe-role]')].map((s) => s.value || '-').join(',')"), '-,factor,factor,response,response');
    assert.equal(await js("document.getElementById('doe-kind').value"), 'contour');
    assert.ok(await until("document.querySelectorAll('#spectrumSvg .doe-bands path').length"));
    assert.equal(await js("document.getElementById('rangePanel')?.hidden ?? true"), true, 'no X–Y range under a design figure');
    await set('#doe-kind', 'surface3d');
    await until("document.querySelector('#spectrumSvg .doe-surface path')");
    const before = await js("document.querySelector('#spectrumSvg .doe-surface path').getAttribute('d')");
    const r = await js("JSON.parse(JSON.stringify(document.getElementById('spectrumSvg').getBoundingClientRect()))");
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    for (let k = 1; k <= 6; k++) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 15 * k, y: y + 4 * k, button: 'left' });
    await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + 90, y: y + 24, button: 'left', clickCount: 1 });
    await sleep(500);
    assert.notEqual(await js("document.querySelector('#spectrumSvg .doe-surface path').getAttribute('d')"), before, 'the drag turned it');
    // Back to spectra: the design switched off, the X–Y figure returns.
    await set('#doe-on', false);
    await until("!document.querySelector('#spectrumSvg .doe-surface')");
    assert.equal(await js("document.getElementById('rangePanel')?.hidden ?? false"), false);
    assert.deepEqual(b.errors, []);
  });

  it('the design writer: a fraction with its resolution, a D-optimal design in a constrained region', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await openPanel('toggleDoePanel');
    await js(`(() => { document.querySelector('.doe-writer').open = true;
      document.getElementById('doe-w-kind').value = 'fractional';
      document.getElementById('doe-w-vars').value = 'A 0 1\\nB 0 1\\nC 0 1\\nD 0 1\\nE 0 1';
      document.getElementById('doe-w-param').value = '2';
      document.getElementById('doe-w-vars').dispatchEvent(new Event('input')); return 1; })()`);
    assert.match(await until("document.getElementById('doe-w-info').textContent"), /8 corridas.*D=AB.*resolución 3/);
    // D-optimal: a quadratic in two factors with a constraint, 9 runs.
    await js(`(() => { const k = document.getElementById('doe-w-kind'); k.value = 'doptimal'; k.dispatchEvent(new Event('change'));
      document.getElementById('doe-w-vars').value = 'Temperature 400 600\\nTime 1 5';
      document.getElementById('doe-w-param').value = '9';
      document.getElementById('doe-w-cons').value = 'Temperature + 50*Time <= 800';
      document.getElementById('doe-w-cons').dispatchEvent(new Event('input')); return 1; })()`);
    await until("!document.getElementById('doe-w-dopt').hidden", 5000, 'the D-optimal options shown');
    assert.match(await until("/eficiencia D/.test(document.getElementById('doe-w-info').textContent) && document.getElementById('doe-w-info').textContent"), /9 corridas · 6 términos, eficiencia D \d+/);
    assert.equal(await js("document.getElementById('doe-w-model').value"), 'quadratic');
    assert.deepEqual(b.errors, []);
  });

  it('a stacked figure: one panel per segment', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/uv-vis/synthetic/uvvis_job_1a2.csv'));
    await until("document.querySelectorAll('#spectrumSvg path').length");
    // Three curves drawn.
    await js(`(() => { [...document.querySelectorAll('.checkbox-y')].slice(0, 3).forEach((c) => { if (!c.checked) { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); } }); return 1; })()`);
    await until("document.querySelectorAll('.checkbox-y:checked').length >= 3");
    await until("document.getElementById('stk-on')");
    await set('#stk-on', true);
    await until("document.querySelectorAll('#figStack select[data-curve]').length >= 2");
    await js(`(() => { [...document.querySelectorAll('#figStack select[data-curve]')].forEach((s, i) => {
      const opts = [...s.options].map((o) => o.value); s.value = opts[Math.min(i, opts.length - 1)];
      s.dispatchEvent(new Event('change', { bubbles: true })); }); return 1; })()`);
    assert.ok(await until("document.querySelectorAll('#spectrumSvg svg').length >= 2 && document.querySelectorAll('#spectrumSvg svg').length"), 'nested panels drawn');
    assert.deepEqual(b.errors, []);
  });

  it('a treatment step from its tile, undone and redone from the keyboard', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/raman/synthetic/raman_carbon_DG_532nm.csv'));
    await until("document.querySelectorAll('#spectrumSvg path').length");
    await sleep(800);
    const steps = () => js("document.querySelectorAll('#pipelineContainer .sci-row').length");
    assert.equal(await steps(), 0);
    await js("(() => { document.querySelector('.sci-el[data-op=\"smooth.savgol\"]').click(); return 1; })()");
    await until("document.querySelectorAll('#pipelineContainer .sci-row').length === 1");
    await until("document.getElementById('btnUndo') && !document.getElementById('btnUndo').disabled", 8000, 'the step recorded');
    // Ctrl+Z / Ctrl+Shift+Z, as the page receives them.
    const key = (shift) => js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '${shift ? 'Z' : 'z'}', ctrlKey: true, shiftKey: ${shift}, bubbles: true })); 1`);
    await key(false);
    await until("document.querySelectorAll('#pipelineContainer .sci-row').length === 0", 8000, 'undone');
    await until("!document.getElementById('btnRedo').disabled", 8000, 'redo offered');
    await sleep(600);
    await key(true);
    await until("document.querySelectorAll('#pipelineContainer .sci-row').length === 1", 8000, 'redone');
    assert.deepEqual(b.errors, []);
  });
});
