import test from 'node:test';
import assert from 'node:assert/strict';

// A fake Tauri bridge, as the desktop app's webview provides it.
function withBridge(run, launchedWith = []) {
  let launched = launchedWith;
  const calls = [];
  const listeners = {};
  const win = { __TAURI__: {
    core: { invoke: async (cmd, args, options) => {
      calls.push({ cmd, args, options });
      if (cmd === 'read_dropped') { if (args.path.includes('secret')) throw new Error('not a dropped file'); return new TextEncoder().encode(`bytes of ${args.path}`).buffer; }
      if (cmd === 'launch_files') { const out = launched; launched = []; return out; }
      return cmd === 'save_file' ? '/home/x/fig.pdf' : null;
    } },
    event: { listen: async (name, fn) => { listeners[name] = fn; } },
  } };
  win.emit = (name, payload) => listeners[name]?.({ payload });
  win.parent = win;
  globalThis.window = win;
  globalThis.location = { origin: 'http://tauri.localhost' };
  return run(calls).finally(() => { delete globalThis.window; delete globalThis.location; });
}

test('in a browser nothing changes', async () => {
  const { isDesktop, initDesktop } = await import('../src/desktop.js');
  assert.equal(isDesktop(), false);
  assert.equal(initDesktop({}), false);
});

test('in the desktop app a file goes to the system dialog, as bytes, with its name', () => withBridge(async (calls) => {
  const { downloadBlob } = await import('../src/util/dom.js');
  const path = await downloadBlob('a,b\n1,2\n', 'datos ñ.csv', 'text/csv');
  assert.equal(path, '/home/x/fig.pdf');
  assert.equal(calls[0].cmd, 'save_file');
  assert.ok(calls[0].args instanceof Uint8Array);
  assert.equal(new TextDecoder().decode(calls[0].args), 'a,b\n1,2\n');
  assert.equal(decodeURIComponent(calls[0].options.headers['x-file-name']), 'datos ñ.csv');
}));

test('links to other sites open in the system browser; the app\'s own do not', () => withBridge(async (calls) => {
  const { initDesktop } = await import('../src/desktop.js');
  let onClick;
  const doc = { documentElement: { classList: { add() {} } }, addEventListener: (type, fn) => { onClick = fn; } };
  assert.equal(initDesktop(doc), true);
  const click = (href) => {
    const a = { getAttribute: () => href, href: new URL(href, 'http://tauri.localhost/index.html').href };
    const e = { target: { closest: () => a }, defaultPrevented: false, prevented: false, preventDefault() { this.prevented = true; } };
    onClick(e);
    return e.prevented;
  };
  assert.equal(click('https://github.com/ecast-foundry/Vispectra/issues'), true);
  assert.equal(click('mailto:someone@example.org'), true);
  assert.equal(click('docs.html#start'), false);
  assert.equal(click('#plotStage'), false);
  assert.deepEqual(calls.map((c) => c.args.url), ['https://github.com/ecast-foundry/Vispectra/issues', 'mailto:someone@example.org']);
}));

test('files dropped on the window reach the page as File objects, where they were dropped', () => withBridge(async () => {
  const { onDesktopDrop } = await import('../src/desktop.js');
  const seen = [];
  const got = new Promise((res) => onDesktopDrop({ over: (on) => seen.push(on), drop: (files, at) => res({ files, at }) }));
  window.emit('vispectra://drag', true);
  window.emit('vispectra://drop', { files: [{ path: '/d/spec.csv', name: 'spec.csv' }, { path: '/d/logo.PNG', name: 'logo.PNG' }, { path: '/secret', name: 'secret' }], x: 120, y: 80 });
  const { files, at } = await got;
  assert.deepEqual(seen, [true]);
  assert.deepEqual(at, { clientX: 120, clientY: 80 });
  // A file the window refuses is left out.
  assert.deepEqual(files.map((f) => [f.name, f.type]), [['spec.csv', 'text/csv'], ['logo.PNG', 'image/png']]);
  assert.equal(await files[0].text(), 'bytes of /d/spec.csv');
}));

test('the files the app was opened with reach the page once, as File objects', () => withBridge(async () => {
  const { launchedFiles } = await import('../src/desktop.js');
  const files = await launchedFiles();
  assert.deepEqual(files.map((f) => f.name), ['muestra.spc', 'curva.csv']);
  assert.equal(await files[1].text(), 'bytes of C:\\datos\\curva.csv');
  assert.deepEqual(await launchedFiles(), []);
}, [{ path: 'C:\\datos\\muestra.spc', name: 'muestra.spc' }, { path: 'C:\\datos\\curva.csv', name: 'curva.csv' }]));

test('in a browser nothing was opened with the page', async () => {
  const { launchedFiles } = await import('../src/desktop.js');
  assert.deepEqual(await launchedFiles(), []);
});
