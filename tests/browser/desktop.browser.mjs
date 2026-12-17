// ============================================================
// THE DESKTOP APP'S PAGE SIDE, IN A BROWSER
// ============================================================
//   npm run test:ui
//
// The page as the desktop app runs it, with the app's bridge
// (window.__TAURI__) stood in for: what the page asks of it and what it
// does with the answers. The Rust side has its own tests
// (src-tauri: cargo test).
// ============================================================
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, sleep } from './helpers.mjs';

// The bridge: commands logged and answered as the app would; events sent with __emit.
const BRIDGE = `(() => {
  const listeners = {};
  window.__log = [];
  window.__files = {};
  window.__edited = null;
  window.__TAURI__ = {
    core: { invoke: async (cmd, args, opts) => {
      window.__log.push([cmd, opts?.headers || (args instanceof Uint8Array ? { bytes: args.length } : args || null)]);
      switch (cmd) {
        case 'launch_files': return [];
        case 'launch_link': return null;
        case 'lan_start': return { port: 8765, urls: ['http://192.168.1.20:8765/'] };
        case 'lan_stop': case 'edit_stop': return null;
        case 'edit_external': return '/cache/edit/vispectra-x.svg';
        case 'read_edited': return window.__edited;
        case 'read_dropped': return new TextEncoder().encode(window.__files[args.path]);
        default: throw new Error('unknown ' + cmd);
      }
    } },
    event: { listen: async (name, fn) => { (listeners[name] ||= []).push(fn); return () => {}; } },
  };
  window.__emit = (name, payload) => (listeners[name] || []).forEach((fn) => fn({ payload }));
})();`;

let app, b, js, until, open, status;
let noBrowser = null;

before(async () => {
  app = await start();
  if (app.skip) { noBrowser = app.skip; return; }
  ({ b, js, until, open, status } = app);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: BRIDGE });
});
after(() => { if (!noBrowser) app?.close(); });

describe('the desktop app (its bridge stood in for)', () => {
  it('one window: files opened while it is open go to it', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    assert.ok(await js("document.documentElement.classList.contains('is-desktop')"));
    await js(`window.__files['/data/second.csv'] = 'Wavelength (nm),A\\n400,0.1\\n410,0.2\\n420,0.15\\n430,0.12\\n'; 1`);
    await js("window.__emit('vispectra://opened', { files: [{ path: '/data/second.csv', name: 'second.csv' }], link: null }); 1");
    await until("/second\\.csv/.test(document.getElementById('salida').innerText)");
    assert.ok((await js("JSON.stringify(window.__log)")).includes('/data/second.csv'));
    assert.deepEqual(b.errors, []);
  });

  it('a picture on the figure edited in another program: opened there, each save brought back (one undo step)', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    // A figure, in Figure mode, and a drawing pasted on it.
    await js("document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code: 'Digit2', altKey: true, bubbles: true })); 1");
    await until("document.body.classList.contains('mode-figure') && document.querySelector('#spectrumSvg path')");
    await sleep(300);
    await js(`(() => { const dt = new DataTransfer(); dt.setData('text/plain', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><rect width="40" height="20" fill="#d00"/></svg>');
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); return 1; })()`);
    await until("[...document.querySelectorAll('#annotationsPanel button')].some((x) => x.textContent === 'Editar en otro programa')", 8000, 'the button for a picture');
    await js("[...document.querySelectorAll('#annotationsPanel button')].find((x) => x.textContent === 'Editar en otro programa').click(); 1");
    await until("window.__log.some(([c]) => c === 'edit_external')");
    const [, headers] = await js("window.__log.find(([c]) => c === 'edit_external')");
    assert.equal(decodeURIComponent(headers['x-file-name']), 'picture.svg');
    assert.match(headers['x-edit-id'], /^[A-Za-z0-9_-]+$/);
    await until("/guárdala allí/.test(document.querySelector('.ann-form__note')?.textContent || '')");
    // Saved there: blue now, and wider.
    await js(`window.__edited = new TextEncoder().encode('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 20"><rect width="80" height="20" fill="#00f"/></svg>');
      window.__emit('vispectra://edited', ${JSON.stringify(headers['x-edit-id'])}); 1`);
    const svgOf = "atob(document.querySelector('#spectrumSvg image').getAttribute('href').split(',')[1])";
    await until(`/#00f/.test(${svgOf})`, 8000, 'the picture replaced');
    assert.match(await js("document.querySelector('.ann-form__note').textContent"), /Actualizada desde el otro programa/);
    // Undo brings back the picture as it was.
    await js("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); 1");
    await until(`/#d00/.test(${svgOf})`, 8000, 'undone');
    assert.deepEqual(b.errors, []);
  });

  it('take it to a phone without internet: served on this network, the QR leads there, stopped again', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await js("document.getElementById('btnPhone').click(); 1");
    await until("document.getElementById('phoneDialog').open && !document.getElementById('phoneLanApp').hidden");
    assert.equal(await js("document.getElementById('phoneLanToggle').textContent"), 'Servir en esta red');
    const publicUrl = await js("document.getElementById('phoneUrl').value");
    await js("document.getElementById('phoneLanToggle').click(); 1");
    await until("document.getElementById('phoneUrl').value === 'http://192.168.1.20:8765/'");
    assert.equal(await js("document.getElementById('phoneLanToggle').textContent"), 'Dejar de servir');
    assert.match(await js("document.getElementById('phoneLanText').textContent"), /puerto 8765/);
    assert.equal(await js("document.getElementById('phoneSameNet').hidden"), false);
    assert.equal(await js("document.getElementById('phoneMissing').hidden"), true);
    await until("document.querySelector('#phoneQr svg')");
    await js("document.getElementById('phoneLanToggle').click(); 1");
    await until(`document.getElementById('phoneUrl').value === ${JSON.stringify(publicUrl)}`);
    assert.ok(await js("window.__log.some(([c]) => c === 'lan_stop')"));
    assert.deepEqual(b.errors, []);
  });
});
