// ============================================================
// THE INTERFACE TESTS — a browser on the app, and what they share
// ============================================================
// start(): a static server of the repository and a headless Chromium
// (phone: a 390×844 touch screen), or { skip } when there is no browser.
// The helpers wait for the page instead of sleeping a fixed time.
// ============================================================
import { fileURLToPath } from 'node:url';
import { serve, launch, sleep } from '../../tools/browser.mjs';

export { sleep };
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const ex = (rel) => ROOT + rel;

export async function start({ phone = false } = {}) {
  const srv = await serve(ROOT);
  let b;
  try { b = await launch(); } catch (e) { srv.close(); return { skip: e.message }; }
  const requests = [];
  await b.send('Network.enable');
  b.on('Network.requestWillBeSent', (p) => requests.push(p.request.url));
  if (phone) {
    await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await b.send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' });
  } else {
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
  }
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
  /** The app afresh, in `lang` (the language is remembered: set, then reload). */
  async function open(lang = 'es') {
    await b.send('Page.navigate', { url: `${srv.base}index.html` });
    await until("document.readyState === 'complete'");
    await js(`localStorage.setItem('vispectra.lang', '${lang}'); 1`);
    await b.send('Page.navigate', { url: `${srv.base}index.html` });
    await until(`document.readyState === 'complete' && !!document.getElementById('entradaArchivos') && document.documentElement.lang === '${lang}'`);
    await sleep(400);
    b.errors.length = 0;
  }
  /** Files given to the app's file input, as a person choosing them. */
  async function give(...files) {
    const { root } = await b.send('DOM.getDocument');
    const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#entradaArchivos' });
    await b.send('DOM.setFileInputFiles', { nodeId, files });
    await js("document.getElementById('entradaArchivos').dispatchEvent(new Event('change', { bubbles: true })); 1");
  }
  const status = () => js("document.getElementById('salida').innerText");
  const set = (sel, value) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e.type === 'checkbox') e.checked = ${JSON.stringify(value)}; else e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
  const openPanel = (toggle) => js(`(() => { const t = document.getElementById('${toggle}'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); return 1; })()`);
  return { b, srv, requests, js, until, open, give, status, set, openPanel, close() { b.close(); srv.close(); } };
}
