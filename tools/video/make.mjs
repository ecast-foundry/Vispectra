#!/usr/bin/env node
// ============================================================
// VIDEO — MAKE ONE VIDEO (record → compose → encode)
// ============================================================
//   node tools/video/make.mjs t01-abrir --lang es
//   node tools/video/make.mjs t01-abrir --lang es --only compose   (reuse the recording)
//
// 1. Record: the app (1440 × 810 CSS px at 2×) is driven by the take
//    (tools/video/takes/<id>.mjs) and taken as it is, a few frames a
//    second; the pointer, clicks, raw-file windows, camera targets and
//    captions are logged on the same clock, for the stage to draw.
// 2. Compose: tools/video/stage/stage.html draws each frame of the
//    video (1920 × 1080, 30 fps) as a function of time: ident, title
//    card, the recording under a moving camera with the pointer drawn
//    over it, captions, end card.
// 3. Encode: ffmpeg, VP9 WebM. Also a thumbnail and youtube.txt.
//
// Output in tools/video/out/<id>-<lang>/ (ignored by git). Needs
// Chromium and ffmpeg. A developer tool: the app does not use it.
// ============================================================
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, sleep } from './lib/browser.mjs';
import { APP_URL, END_CARD, DESCRIPTION_FOOTER, TAGS } from './scripts/common.mjs';
import v1 from './scripts/v1-vispectra.mjs';
import v2 from './scripts/v2-ejemplos.mjs';
import v3 from './scripts/v3-lote.mjs';
import tutorials from './scripts/tutorials.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i === -1 ? d : args[i + 1]; };
const id = args[0];
const lang = opt('lang', 'es');
const only = opt('only', '');
const video = [v1, v2, v3, ...tutorials].find((v) => v.id === id);
if (!video) { console.error(`No video "${id}". Ids: ${[v1, v2, v3, ...tutorials].map((v) => v.id).join(', ')}`); process.exit(1); }
const take = (await import(`./takes/${id}.mjs`)).default;

const OUT = path.join(DIR, 'out', `${id}-${lang}`);
const REC = path.join(OUT, 'rec');
const COMP = path.join(OUT, 'comp');
const APP = { w: 1440, h: 810, dpr: 2 };
const FPS = 30;
const now = () => Date.now() / 1000;
// A caption stays long enough to be read twice (as in review.mjs).
const readSeconds = (s) => Math.max(3, (s.length / 14) * 2);
const pad2 = (n) => String(n).padStart(2, '0');

// ── 1. Record ──
// The app is taken as it is (screenshots at 2×, back to back, a few a
// second); what moves is not in those frames but logged as events and
// drawn by the stage.
async function record() {
  fs.rmSync(REC, { recursive: true, force: true });
  fs.mkdirSync(REC, { recursive: true });
  const server = await serve(ROOT);
  const b = await launch();
  const frames = [], camera = [], captions = [], events = [];
  let filming = true, n = 0;
  try {
    await b.send('Emulation.setDeviceMetricsOverride', { width: APP.w, height: APP.h, deviceScaleFactor: APP.dpr, mobile: false });
    await b.send('Page.navigate', { url: `${server.base}index.html` });
    await sleep(1500);
    await b.evaluate(`localStorage.clear(); localStorage.setItem('vispectra.lang', '${lang}'); localStorage.setItem('vispectra.theme', 'light')`);
    await b.send('Page.reload', { ignoreCache: true });
    await sleep(2500);
    await b.evaluate('window.confirm = () => true; 1');

    const camera_ = (async () => {
      while (filming) {
        const t = now();
        const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
        const file = `${String(n++).padStart(6, '0')}.jpg`;
        fs.writeFileSync(path.join(REC, file), Buffer.from(data, 'base64'));
        frames.push({ t: (t + now()) / 2, src: `/_out/rec/${file}` });
      }
    })();
    await sleep(500);

    const v = director(b, camera, events);
    const numbered = video.scenes.map((_, i) => i).filter((i) => i > 0 && !take.chips?.includes(i));
    for (let i = 1; i < video.scenes.length; i++) {
      const text = video.scenes[i].text[lang];
      const t0 = now();
      console.log(`  scene ${i}: ${text}`);
      await take.steps[i]?.(v);
      // The chips are read at a glance; a caption, twice.
      const end = t0 + (take.chips?.includes(i) ? 3.2 : readSeconds(text) + 0.6);
      if (now() < end) await sleep((end - now()) * 1000);
      const k = numbered.indexOf(i);
      captions.push({ t0, t1: now(), text, kind: take.chips?.includes(i) ? 'chips' : 'caption', step: k >= 0 ? `${pad2(k + 1)} / ${pad2(numbered.length)}` : '' });
    }
    await sleep(900);
    filming = false;
    await camera_;
    if (b.errors.length) console.warn(`  page errors:\n    ${b.errors.join('\n    ')}`);
  } finally {
    b.close();
    server.close();
  }
  const log = { frames, camera, captions, events, cursorStart: CURSOR_START, t0: captions[0].t0 - 0.5, t1: captions.at(-1).t1 + 0.5 };
  fs.writeFileSync(path.join(OUT, 'recording.json'), JSON.stringify(log));
  console.log(`  recorded ${frames.length} frames, ${(log.t1 - log.t0).toFixed(1)} s`);
  return log;
}

const CURSOR_START = { x: APP.w * 0.6, y: APP.h * 0.55 };

/** What a take can do (`v`). Pointer and raw-file windows are events for the stage. */
function director(b, camera, events) {
  const rectOf = (sel) => b.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  const L = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x[lang] : x);
  const gap = (k) => ({ es: `⋮  ${k.toLocaleString('es')} líneas más`, en: `⋮  ${k.toLocaleString('en')} more lines`, pt: `⋮  mais ${k.toLocaleString('pt-BR')} linhas` }[lang]);
  let pos = { ...CURSOR_START };
  async function moveTo(x, y, ms = 800) {
    events.push({ t: now(), type: 'move', from: pos, to: { x, y }, dur: ms / 1000 });
    pos = { x, y };
    await sleep(ms + 40);
  }
  async function click(sel) {
    const r = await rectOf(sel);
    if (!r) throw new Error(`click: ${sel} not found`);
    const x = r.x + r.w / 2, y = r.y + r.h / 2;
    await moveTo(x, y);
    await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await sleep(250);
    events.push({ t: now(), type: 'pulse', at: { x, y } });
    // The click itself on the element: synthetic mouse events get lost
    // while the page is being photographed; the stage draws the pulse.
    await b.evaluate(`document.querySelector(${JSON.stringify(sel)})?.click()`);
  }
  return {
    wait: (ms) => sleep(ms),
    moveTo,
    click,
    async focus(sel) {
      const rect = sel ? await rectOf(sel) : null;
      camera.push({ t: now(), rect });
    },
    async peek(file, { head = 0, tail = 0, lines = null, mark = [], chips = [], tag = '', width = 780 } = {}) {
      const all = fs.readFileSync(path.join(ROOT, file), 'latin1').split(/\r\n|\r|\n/);
      if (all.at(-1) === '') all.pop();
      const N = all.length;
      const ranges = lines || [[1, head], ...(tail ? [[N - tail + 1, N]] : [])];
      const out = [];
      let last = 0, tailIndex = -1;
      for (const [a, z] of ranges) {
        if (a > last + 1) out.push({ kind: 'gap', text: gap(a - last - 1) });
        if (tail && a === N - tail + 1) tailIndex = out.length;
        for (let k = a; k <= z; k++) {
          const text = all[k - 1].replace(/\t/g, '   ');
          out.push({ n: k, text: text.length > 92 ? `${text.slice(0, 92)}…` : text, kind: /^\s*[-+]?\.?\d/.test(text) ? 'data' : 'meta', mark: mark.includes(k) });
        }
        last = z;
      }
      if (last < N) out.push({ kind: 'gap', text: gap(N - last) });
      const at = (line) => (line === 'tail' ? tailIndex : out.findIndex((o) => o.n === line));
      events.push({ t: now(), type: 'peek', spec: { name: path.basename(file), tag: L(tag), lines: out, width, chips: chips.map((c) => ({ at: at(c.line), text: L(c.text) })) } });
      // The camera goes to the window (laid out by the stage the same way: centred, 15 px lines of 1.55).
      const h = 41 + 22 + out.length * 23.25;
      camera.push({ t: now(), rect: { x: (APP.w - width) / 2, y: Math.max(24, (APP.h - h) / 2), w: width, h } });
      await sleep(550);
    },
    async sort() { events.push({ t: now(), type: 'sort' }); },
    async hidePeek() { events.push({ t: now(), type: 'hide' }); await sleep(320); },
    async drop(file) {
      const to = await rectOf('#plotWrapper');
      const before = await b.evaluate(`document.getElementById('salida')?.textContent || ''`);
      events.push({ t: now(), type: 'fly', to, dur: 0.62 });
      camera.push({ t: now(), rect: to }); // the camera follows the window into the plot
      await sleep(640);
      const doc = await b.send('DOM.getDocument', { depth: 0 });
      const q = await b.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#entradaArchivos' });
      await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [path.join(ROOT, file)] });
      const t0 = Date.now();
      while (Date.now() - t0 < 20000) {
        const s = await b.evaluate(`({ ask: !!document.querySelector('dialog[open]'), text: document.getElementById('salida')?.textContent || '' })`);
        if (s.ask || (s.text && s.text !== before)) break;
        await sleep(150);
      }
      await sleep(700);
    },
    async accept() {
      await click('dialog[open] .btn-primary');
      const t0 = Date.now();
      while (Date.now() - t0 < 20000 && (await b.evaluate(`!!document.querySelector('dialog[open]')`))) await sleep(150);
      await sleep(900);
    },
    /** Choose, in the <select> `sel`, the first option whose text matches `pattern` (a RegExp source). */
    async pick(sel, pattern) {
      const r = await rectOf(sel);
      if (!r) throw new Error(`pick: ${sel} not found`);
      await moveTo(r.x + r.w * 0.7, r.y + r.h / 2);
      events.push({ t: now(), type: 'pulse', at: { ...pos } });
      const ok = await b.evaluate(`(() => { const s = document.querySelector(${JSON.stringify(sel)}); const re = new RegExp(${JSON.stringify(pattern)});
        const i = [...s.options].findIndex((o) => re.test(o.textContent)); if (i < 0) return false;
        s.selectedIndex = i; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      if (!ok) throw new Error(`pick: no option of ${sel} matches ${pattern}`);
    },
    evaluate: (js) => b.evaluate(js),
  };
}

// ── 2. Compose ──
async function compose(log) {
  fs.rmSync(COMP, { recursive: true, force: true });
  fs.mkdirSync(COMP, { recursive: true });
  const identEnd = 4.4, titleStart = 3.9, titleEnd = titleStart + 3.8;
  const recStart = titleEnd - 0.6;
  const recLen = log.t1 - log.t0;
  const endStart = recStart + recLen - 0.2;
  const total = endStart + 5;
  const tutorialNo = video.voice ? video.order : video.order - 3;
  const spec = {
    lang,
    times: { identEnd, titleStart, titleEnd, recStart, endStart, total },
    rec: { t0: log.t0, t1: log.t1, frames: log.frames, appW: APP.w, appH: APP.h, dpr: APP.dpr },
    camera: log.camera,
    captions: log.captions,
    events: log.events,
    cursorStart: log.cursorStart,
    title: { kicker: `Tutorial ${pad2(tutorialNo)}`, text: video.scenes[0].text?.[lang] ?? video.title[lang], num: pad2(tutorialNo), sym: take.tile.sym, color: take.tile.color },
    end: { url: APP_URL.replace(/^https:\/\//, '').replace(/\/$/, ''), lines: END_CARD.lines[lang], credit: END_CARD.credit },
  };
  const server = await serve(ROOT, { '/_out/': OUT });
  const b = await launch();
  const count = Math.round(total * FPS);
  try {
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await b.send('Page.navigate', { url: `${server.base}tools/video/stage/stage.html` });
    await sleep(1200);
    await b.evaluate(`setup(${JSON.stringify(spec)})`);
    const t0 = Date.now();
    for (let i = 0; i < count; i++) {
      await b.evaluate(`render(${i / FPS})`);
      const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true });
      fs.writeFileSync(path.join(COMP, `${String(i).padStart(6, '0')}.jpg`), Buffer.from(data, 'base64'));
      if (i % 150 === 0) process.stdout.write(`  composing ${i}/${count} (${((Date.now() - t0) / 1000).toFixed(0)} s)\r`);
    }
    // The thumbnail: the title card, whole.
    await b.evaluate(`render(${titleEnd - 0.9})`);
    const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    fs.writeFileSync(path.join(OUT, 'thumbnail.jpg'), Buffer.from(data, 'base64'));
    if (b.errors.length) console.warn(`  stage errors:\n    ${b.errors.join('\n    ')}`);
  } finally {
    b.close();
    server.close();
  }
  console.log(`  composed ${count} frames (${total.toFixed(1)} s)          `);
}

// ── 3. Encode ──
function encode() {
  // VP9 in WebM: YouTube takes it as it is, and every player decodes it
  // (H.264 needs a patented decoder that some Linux players leave out).
  const webm = path.join(OUT, `${id}-${lang}.webm`);
  fs.rmSync(path.join(OUT, `${id}-${lang}.mp4`), { force: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(COMP, '%06d.jpg'),
    '-c:v', 'libvpx-vp9', '-crf', '20', '-b:v', '0', '-pix_fmt', 'yuv420p', '-color_range', 'tv',
    '-deadline', 'good', '-cpu-used', '3', '-row-mt', '1', '-tile-columns', '2', '-g', '150', webm]);
  const yt = [video.title[lang], '', video.description[lang], '', DESCRIPTION_FOOTER[lang], '', `# ${TAGS[lang].join(', ')}`, ''].join('\n');
  fs.writeFileSync(path.join(OUT, 'youtube.txt'), yt);
  console.log(`  ${path.relative(ROOT, webm)}  ${(fs.statSync(webm).size / 1048576).toFixed(1)} MB`);
}

console.log(`${id} (${lang})`);
fs.mkdirSync(OUT, { recursive: true });
const log = only === 'compose' || only === 'encode' ? JSON.parse(fs.readFileSync(path.join(OUT, 'recording.json'), 'utf8')) : await record();
if (only !== 'record' && only !== 'encode') await compose(log);
if (only !== 'record') encode();
