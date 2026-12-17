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
import os from 'node:os';
import { start, ex, sleep } from './helpers.mjs';

let app, b, srv, requests, js, until, open, give, status, set, openPanel;
let noBrowser = null;

before(async () => {
  app = await start();
  if (app.skip) { noBrowser = app.skip; return; }
  ({ b, srv, requests, js, until, open, give, status, set, openPanel } = app);
});
after(() => { if (!noBrowser) app?.close(); });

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

  it('an X of dates: calendar ticks, the date once in the title, time elapsed, the range typed as dates', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/edge-cases/synthetic/photoreactor_log.csv'));
    await until("/17–18 dic 2026/.test(document.getElementById('spectrumSvg').textContent)", 20000);
    const texts = () => js("[...document.querySelectorAll('#spectrumSvg text')].map((t) => t.textContent)");
    const got = await texts();
    assert.ok(got.includes('20:00') && got.includes('18 dic') && got.includes('04:00'), got.join(' | '));
    assert.equal(await js("document.querySelector('.cfg-dates-only').hidden"), false);
    assert.equal(await js("document.getElementById('rangeXMin').value"), '2026-12-17 20:00:00');
    await js("(() => { const e = document.getElementById('rangeXMin'); e.value = '2026-12-17 23:00'; e.dispatchEvent(new Event('blur')); return 1; })()");
    await until("![...document.querySelectorAll('#spectrumSvg text')].some((t) => t.textContent === '20:00')");
    await set('#ax-x-dates', 'elapsed');
    await until("/Timestamp \\(h\\)/.test(document.getElementById('spectrumSvg').textContent)");
    assert.deepEqual(b.errors, []);
  });

  it('several files at once: asked once (together proposed), curves of one figure; a recipe that says each lists them', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    const raman = ['N-TiO2', 'P25', 'TiO2-SG'].map((n) => ex(`examples/batch/${n}_raman.csv`));
    await give(...raman);
    await until("document.querySelector('dialog.ask-modal[open]')");
    assert.match(await js("document.querySelector('dialog.ask-modal input[type=radio]:checked').parentElement.textContent"), /Juntos/);
    await js("document.querySelector('dialog.ask-modal .ask-modal__actions button:last-child').click(); 1");
    await until("/3 archivos como curvas de una figura/.test(document.getElementById('salida').innerText)");
    await until("['N-TiO2_raman', 'P25_raman', 'TiO2-SG_raman'].every((n) => document.getElementById('spectrumSvg').textContent.includes(n))");
    // Asked once: the same session does not ask again.
    await give(...raman);
    await until("/3 archivos como curvas/.test(document.getElementById('salida').innerText)");
    assert.equal(await js("!!document.querySelector('dialog.ask-modal[open]')"), false);
    // The recipe's word wins, and is not asked: each its own figure, listed.
    const fs = await import('node:fs');
    const os = await import('node:os');
    const dir = fs.mkdtempSync(`${os.tmpdir()}/vispectra-several-`);
    fs.writeFileSync(`${dir}/each.yaml`, 'vispectra: 1\nrecipe: {name: Each}\nopen_several: each\n');
    await open('es');
    await give(`${dir}/each.yaml`, ...raman);
    await until("document.querySelectorAll('#recipeRoutes .routes__file').length === 3");
    assert.equal(await js("!!document.querySelector('dialog.ask-modal[open]')"), false);
    assert.equal(await js("document.querySelector('#recipeRoutes .routes__file.is-current').textContent"), 'N-TiO2_raman.csv');
    assert.deepEqual(b.errors, []);
  });

  it('a mixture under process conditions: crossed model, ternary at fixed conditions, the factors\' map', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/recipes/doe_mezcla_proceso.yaml'), ex('examples/doe/blend_process.csv'));
    await until("document.querySelector('.doe-best')", 20000);
    await openPanel('toggleDoePanel');
    assert.equal(await until("document.getElementById('doe-pmodel')?.value"), 'interactions');
    assert.equal(await js("document.getElementById('doe-crossing').value"), 'kcv');
    assert.equal(await js("document.getElementById('doe-kind').value"), 'ternary');
    assert.match(await js("document.getElementById('spectrumSvg').textContent"), /Calcination \(°C\) = \d+/);
    assert.match(await js("document.querySelector('.doe-best').textContent"), /pH = \d/);
    await set('#doe-kind', 'contour');
    await until("document.querySelectorAll('#spectrumSvg .doe-bands path').length");
    assert.match(await js("document.getElementById('spectrumSvg').textContent"), /TiO2 = 0\.\d+/);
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

  it('Taguchi: an L9 read with its S/N, the dual response and what it cannot tell; an L8 written on the right columns', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    await give(ex('examples/recipes/doe_taguchi_l9.yaml'), ex('examples/doe/taguchi_l9.csv'));
    await until("document.querySelector('.doe-taguchi')", 20000);
    assert.equal(await js("document.getElementById('doe-kind').value"), 'sn_effects');
    assert.equal(await js("document.getElementById('doe-sn').value"), 'larger');
    assert.match(await js("document.querySelector('.doe-taguchi').textContent"), /Temperature.*Time.*Dopant.*pH/s);
    assert.match(await js("document.querySelector('.doe-taguchi').textContent"), /ln s/);
    assert.match(await js("document.querySelector('.doe-advice').textContent"), /Temperature×Time → Dopant, pH/);
    // Its figure: four panels of S/N, each with its best level marked.
    assert.ok(await until("document.querySelectorAll('#spectrumSvg circle').length >= 12"));
    // The writer: four factors in an L8 go on 1, 2, 4, 7; seven say what is lost.
    await js(`(() => { document.querySelector('.doe-writer').open = true;
      const k = document.getElementById('doe-w-kind'); k.value = 'taguchi'; k.dispatchEvent(new Event('change'));
      document.getElementById('doe-w-array').value = 'L8';
      document.getElementById('doe-w-vars').value = 'A 0 1\\nB 0 1\\nC 0 1\\nD 0 1';
      document.getElementById('doe-w-vars').dispatchEvent(new Event('input')); return 1; })()`);
    assert.match(await until("/L8/.test(document.getElementById('doe-w-info').textContent) && document.getElementById('doe-w-info').textContent"), /8 corridas · L8: columnas 1, 2, 4, 7 · resolución IV/);
    await js(`(() => { const v = document.getElementById('doe-w-vars'); v.value = 'A 0 1\\nB 0 1\\nC 0 1\\nD 0 1\\nE 0 1\\nF 0 1\\nG 0 1'; v.dispatchEvent(new Event('input')); return 1; })()`);
    assert.match(await until("/resolución III/.test(document.getElementById('doe-w-info').textContent) && document.getElementById('doe-w-advice').textContent"), /resolución IV con 16 corridas/);
    assert.deepEqual(b.errors, []);
  });

  it('the figure exported with its report: the box, and a recipe that asks for it', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    // The downloads, caught (their names and the report's text).
    await js(`(() => { window.__got = []; const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if (this.download) { const name = this.download; fetch(this.href).then((r) => r.text()).then((text) => window.__got.push({ name, text })); return; } return click.call(this); }; return 1; })()`);
    await give(ex('examples/recipes/en/raman_band_area.yaml'), ex('examples/batch/P25_raman.csv'));
    await until("document.querySelector('#spectrumSvg path')", 20000);
    await js("(() => { const f = document.getElementById('selectFormat'); f.value = 'svg'; f.dispatchEvent(new Event('change')); const r = document.getElementById('exportReport'); r.checked = true; r.dispatchEvent(new Event('change')); document.getElementById('botonExportar').click(); return 1; })()");
    const got = JSON.parse(await until("window.__got.length >= 2 && JSON.stringify(window.__got.map((g) => ({ name: g.name, head: g.text.slice(0, 400), svg: g.text.includes('<svg') })))", 20000));
    assert.ok(got.some((g) => /\.svg$/.test(g.name)), 'the figure');
    const rep = got.find((g) => /_report\.html$/.test(g.name));
    assert.ok(rep, 'its report, named after it');
    assert.ok(rep.svg, 'the figure inside the report');
    // A recipe asks for the JSON report: the box is ticked, the JSON comes out.
    await js("(() => { window.__got = []; const r = document.getElementById('exportReport'); r.checked = false; r.dispatchEvent(new Event('change')); return 1; })()");
    const dir = fs.mkdtempSync(`${os.tmpdir()}/vsp-`);
    fs.writeFileSync(`${dir}/report_json.yaml`, 'vispectra: 1\nrecipe: {name: R}\nexport: {format: svg, report: json}\n');
    await give(`${dir}/report_json.yaml`, ex('examples/batch/P25_raman.csv'));
    await until("document.getElementById('exportReport').checked");
    await js("document.getElementById('botonExportar').click(); 1");
    const got2 = JSON.parse(await until("window.__got.length >= 2 && JSON.stringify(window.__got.map((g) => g.name))", 20000));
    assert.ok(got2.some((n) => /_report\.json$/.test(n)), got2.join(', '));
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

  // Last: it registers the service worker, which then serves the page.
  it('shared to the installed app: the files open, nothing kept; a shared Zenodo link opens as one', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    // The app registers sw.js only over https; here by hand (localhost is secure).
    await js("navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => true)");
    const base = await js("new URL('./', location.href).href");
    // A share is a POST navigation from outside the page (the page itself allows no forms: CSP form-action 'none').
    const submit = (fields) => `data:text/html,${encodeURIComponent(`<!doctype html><body><script>const f = document.createElement('form'); f.method = 'POST'; f.enctype = 'multipart/form-data'; f.action = '${base}?share-target'; ${fields} document.body.appendChild(f); f.submit();</script></body>`)}`;
    await b.send('Page.navigate', { url: submit("const i = document.createElement('input'); i.type = 'file'; i.name = 'files'; const dt = new DataTransfer(); dt.items.add(new File(['Wavelength (nm),A\\n400,0.1\\n410,0.2\\n420,0.15\\n430,0.12\\n'], 'shared_uv.csv', { type: 'text/csv' })); i.files = dt.files; f.appendChild(i);") });
    await until("document.getElementById('salida') && /shared_uv\\.csv/.test(document.getElementById('salida').innerText)", 30000);
    assert.equal(await js("location.search"), '');
    assert.equal(await js("caches.open('vispectra-shared').then((c) => c.keys()).then((k) => k.length)"), 0);
    await b.send('Page.navigate', { url: submit("const i = document.createElement('input'); i.name = 'text'; i.value = 'see https://doi.org/10.5281/zenodo.1234567'; f.appendChild(i);") });
    await until("location.hash === '#zenodo=1234567'", 15000);
    await js("navigator.serviceWorker.getRegistrations().then((rs) => Promise.all(rs.map((r) => r.unregister()))).then(() => true)");
    assert.deepEqual(b.errors, []);
  });
});
