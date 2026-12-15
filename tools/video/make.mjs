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
// A voiced video (scripts/v*.mjs, voice: true) is told in the author's
// voice (lib/voice.mjs): each scene lasts at least its clip, a take can
// wait for a word of it (v.until), and the clips are mixed in at their
// scenes, with subtitles (.srt) for YouTube.
//
// Output in tools/video/out/<id>-<lang>/ (ignored by git). Needs
// Chromium and ffmpeg. A developer tool: the app does not use it.
// ============================================================
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, sleep } from './lib/browser.mjs';
import { voiceFor, wordAt, cuesOf } from './lib/voice.mjs';
import { musicFor, clickFor } from './lib/music.mjs';
import { APP_URL, END_CARD, DESCRIPTION_FOOTER, TAGS } from './scripts/common.mjs';
import v1 from './scripts/v1-vispectra.mjs';
import v2 from './scripts/v2-ejemplos.mjs';
import v3 from './scripts/v3-lote.mjs';
import tutorials from './scripts/tutorials.mjs';
import cases from './scripts/cases.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i === -1 ? d : args[i + 1]; };
const id = args[0];
const lang = opt('lang', 'es');
const only = opt('only', '');
const ALL = [v1, v2, v3, ...cases, ...tutorials];
const video = ALL.find((v) => v.id === id);
if (!video) { console.error(`No video "${id}". Ids: ${ALL.map((v) => v.id).join(', ')}`); process.exit(1); }
const take = (await import(`./takes/${id}.mjs`)).default;

const OUT = path.join(DIR, 'out', `${id}-${lang}`);
const REC = path.join(OUT, 'rec');
const COMP = path.join(OUT, 'comp');
const APP = { w: 1440, h: 810, dpr: 2 };
const FPS = 30;
const now = () => Date.now() / 1000;
// A caption stays long enough to be read twice (as in review.mjs).
const readSeconds = (s) => Math.max(3, (s.length / 14) * 2);
// A caption with a second line (what it is for): the headline twice, the line once, at subtitle pace.
const readTwoLines = (text, sub) => Math.max(5, (text.length / 14) * 1.6 + sub.length / 15 + 1.2);
// A voiced scene: its clip starts LEAD s in, and the scene ends TAIL s after it.
const LEAD = 0.5, TAIL = 0.8;
const VOICE = video.voice ? (only === 'compose' || only === 'encode' ? null : voiceFor(video, lang, path.join(OUT, 'voice'))) : null;
const isEnd = (s) => /^End card/.test(s.shot || '');
const pad2 = (n) => String(n).padStart(2, '0');

// ── 1. Record ──
// The app is taken as it is (screenshots at 2×, back to back, a few a
// second); what moves is not in those frames but logged as events and
// drawn by the stage.
async function record() {
  fs.rmSync(REC, { recursive: true, force: true });
  fs.mkdirSync(REC, { recursive: true });
  const server = await serve(ROOT);
  // The browser's own words (a file input's button) in the video's language.
  const loc = { es: 'es_MX', en: 'en_US', pt: 'pt_BR' }[lang];
  const b = await launch({ flags: [`--lang=${loc.replace('_', '-')}`], env: { LANGUAGE: loc, LANG: `${loc}.UTF-8`, LC_ALL: `${loc}.UTF-8` } });
  const frames = [], camera = [], captions = [], events = [], voices = [];
  let filming = true, n = 0, tSteps = 0, tEnd = 0;
  try {
    await b.send('Emulation.setDeviceMetricsOverride', { width: APP.w, height: APP.h, deviceScaleFactor: APP.dpr, mobile: false });
    await b.send('Page.navigate', { url: `${server.base}index.html` });
    await sleep(1500);
    await b.evaluate(`localStorage.clear(); localStorage.setItem('vispectra.lang', '${lang}'); localStorage.setItem('vispectra.theme', 'light')`);
    await b.send('Page.reload', { ignoreCache: true });
    await sleep(2500);
    // Help cards only when a take rests the pointer on purpose (hover): a
    // control focused by a click would otherwise show its card.
    await b.evaluate(`window.confirm = () => true;
      const st = document.createElement('style'); st.textContent = 'html[data-vid-quiet] .help-card { visibility: hidden !important; }';
      document.head.append(st); document.documentElement.dataset.vidQuiet = ''; 1`);
    // Exports land in the output folder, not in the user's Downloads.
    await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: path.join(OUT, 'downloads') });
    // The results' Copy button writes to the clipboard.
    await b.send('Browser.grantPermissions', { origin: server.base.replace(/\/$/, ''), permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
    // What the take needs before the first frame (a file open, a recipe…).
    if (take.setup) { await take.setup(director(b, [], [])); await sleep(800); }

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
    if (video.voice) {
      // Each scene: the take, and at least its clip. The rótulo (lower third) for its first seconds.
      for (const [i, s] of video.scenes.entries()) {
        if (isEnd(s)) continue;
        const t0 = now(), clip = VOICE[i];
        console.log(`  scene ${i + 1}: ${s.lower?.[lang] ?? ''}`);
        v.scene = { i, t0, clip, from: 0 };
        if (clip) voices.push({ i, t: t0 + LEAD });
        await take.steps[i]?.(v);
        const end = t0 + (clip ? LEAD + clip.dur + TAIL : 3);
        if (now() < end) await sleep((end - now()) * 1000);
        if (s.lower) captions.push({ t0: t0 + 0.3, t1: Math.min(now() - 0.2, t0 + 6.5), text: s.lower[lang], kind: 'lower', step: '' });
        captions.push({ t0, t1: now(), kind: 'scene' });
      }
    }
    // A drawn scene (an opening question, a recap) carries its own words: no caption, no number.
    tSteps = now();
    const numbered = video.scenes.map((_, i) => i).filter((i) => i > 0 && !take.chips?.includes(i) && !video.scenes[i].drawn);
    for (let i = 1; i < (video.voice ? 0 : video.scenes.length); i++) {
      const s = video.scenes[i];
      const text = s.text[lang], sub = s.sub?.[lang] ?? '';
      const t0 = now();
      console.log(`  scene ${i}: ${text}`);
      await take.steps[i]?.(v, s);
      // The chips are read at a glance; a drawn scene holds as long as its take says; a caption, long enough to read it.
      const end = t0 + (s.drawn ? s.hold ?? 0 : take.chips?.includes(i) ? 3.2 : sub ? readTwoLines(text, sub) : readSeconds(text) + 0.6);
      if (now() < end) await sleep((end - now()) * 1000);
      events.push({ t: now(), type: 'notes-clear' });
      if (s.drawn) continue;
      const k = numbered.indexOf(i);
      // A case names its chapter (the question, the trap, the right way…); a tutorial numbers its steps.
      const step = s.chapter ? s.chapter[lang] : k >= 0 ? `${pad2(k + 1)} / ${pad2(numbered.length)}` : '';
      captions.push({ t0, t1: now(), text, sub, kind: take.chips?.includes(i) ? 'chips' : 'caption', step });
    }
    tEnd = now();
    await sleep(900);
    filming = false;
    await camera_;
    if (b.errors.length) console.warn(`  page errors:\n    ${b.errors.join('\n    ')}`);
  } finally {
    b.close();
    server.close();
  }
  const marks = video.voice ? captions.filter((c) => c.kind === 'scene') : [{ t0: tSteps, t1: tEnd }];
  const log = { frames, camera, captions: captions.filter((c) => c.kind !== 'scene'), events, voices, cursorStart: CURSOR_START,
    t0: marks[0].t0 - 0.5, t1: marks.at(-1).t1 + 0.5 };
  fs.writeFileSync(path.join(OUT, 'recording.json'), JSON.stringify(log));
  console.log(`  recorded ${frames.length} frames, ${(log.t1 - log.t0).toFixed(1)} s`);
  return log;
}

const CURSOR_START = { x: APP.w * 0.6, y: APP.h * 0.55 };

/** What a take can do (`v`). Pointer and raw-file windows are events for the stage. */
function director(b, camera, events) {
  // An element below the fold is scrolled into view first (its panel, as a person would).
  // sel: a selector, or { sel, has }: the first match whose text includes `has` (a peak's label, a table cell).
  const rectOf = (sel) => b.evaluate(`(() => { const q = ${JSON.stringify(sel)};
    const e = typeof q === 'string' ? document.querySelector(q) : [...document.querySelectorAll(q.sel)].find((n) => n.textContent.includes(q.has)); if (!e) return null;
    let r = e.getBoundingClientRect();
    if (r.bottom > innerHeight || r.top < 0) { e.scrollIntoView({ block: r.height > innerHeight * 0.8 ? 'start' : 'center', behavior: 'instant' }); r = e.getBoundingClientRect(); }
    return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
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
    // (An SVG element has no click(): a click event, then.)
    await b.evaluate(`(() => { document.documentElement.dataset.vidQuiet = ''; const e = document.querySelector(${JSON.stringify(sel)});
      if (!e) return 0; if (typeof e.click === 'function') e.click(); else e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return 1; })()`);
  }
  const self = {
    wait: (ms) => sleep(ms),
    scene: null, // a voiced video's scene: { i, t0, clip, from }
    /** Waits until the voice of this scene says `word` (after the last word waited for); + `lag` s. */
    async until(word, lag = 0) {
      const sc = self.scene;
      const { s, k } = wordAt(sc.clip, word, sc.from);
      sc.from = k + word.length;
      const at = sc.t0 + LEAD + s + lag;
      if (now() < at) await sleep((at - now()) * 1000);
    },
    /** Seconds from now until the voice of this scene says `word` (for a drawn scene's timing). */
    cue(word, from = 0) {
      const sc = self.scene;
      return sc.t0 + LEAD + wordAt(sc.clip, word, from).s - now();
    },
    L, // the text of the take's language
    lang,
    root: ROOT,
    downloads: path.join(OUT, 'downloads'),
    /** Gives the file at the absolute path `abs` to the file input `sel`. */
    async setFileFromPath(sel, abs) {
      const doc = await b.send('DOM.getDocument', { depth: 0 });
      const q = await b.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: sel });
      await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [abs] });
    },
    moveTo,
    click,
    /** Points at `sel` and presses (the pulse), without clicking it: a file input, whose picker is the take's v.setFile. */
    async point(sel) {
      const r = await rectOf(sel);
      if (!r) throw new Error(`point: ${sel} not found`);
      await moveTo(r.x + Math.min(70, r.w / 2), r.y + r.h / 2);
      events.push({ t: now(), type: 'pulse', at: { ...pos } });
      await sleep(300);
    },
    async focus(sel) {
      const rect = sel ? await rectOf(sel) : null;
      camera.push({ t: now(), rect });
    },
    async peek(file, { head = 0, tail = 0, lines = null, mark = [], chips = [], tag = '', width = 780 } = {}) {
      // UTF-8 when it is (YAML, most CSV); else Latin-1, as old instruments write.
      const bytes = fs.readFileSync(path.join(ROOT, file));
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = bytes.toString('latin1'); }
      const all = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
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
    /** The camera on several elements at once (their union). */
    async focusAll(sels, pad = 8) {
      const rs = (await Promise.all(sels.map(rectOf))).filter(Boolean);
      if (!rs.length) return;
      const x0 = Math.min(...rs.map((r) => r.x)) - pad, y0 = Math.min(...rs.map((r) => r.y)) - pad;
      const x1 = Math.max(...rs.map((r) => r.x + r.w)) + pad, y1 = Math.max(...rs.map((r) => r.y + r.h)) + pad;
      camera.push({ t: now(), rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } });
    },
    /** The pointer rests on `sel` (the app's help cards open on pointerover). */
    async hover(sel) {
      const r = await rectOf(sel);
      if (!r) throw new Error(`hover: ${sel} not found`);
      // Nothing else holds the card: no focused control (its card would win), none open.
      await b.evaluate(`document.activeElement?.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
      const x = r.x + r.w / 2, y = r.y + r.h / 2;
      await moveTo(x, y);
      // The browser's own pointer goes there too: left on the last control
      // clicked, it would hand that control the card at the next layout.
      await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await b.evaluate(`delete document.documentElement.dataset.vidQuiet;
        document.querySelector(${JSON.stringify(sel)})?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))`);
    },
    /** Types `value` into the field `sel` (an input), as a person would: click, value, change. */
    async type(sel, value) {
      await click(sel);
      await sleep(250);
      await b.evaluate(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.focus(); i.value = ${JSON.stringify(String(value))};
        i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
        i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); i.blur(); })()`);
    },
    /** Types `text` into the focused field (or `sel`, focused first), one character at a time. */
    async typeText(sel, text, { cps = 16, enter = false, clear = false } = {}) {
      const S = JSON.stringify(sel || '');
      await b.evaluate(`(() => { const i = ${sel ? `document.querySelector(${S})` : 'document.activeElement'}; i.focus();
        if (${clear}) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); } return 1; })()`);
      // A number field cannot hold "0." on the way to "0.25": its value is set whole each time.
      const numeric = await b.evaluate(`document.activeElement?.type === 'number'`);
      if (numeric) {
        const base = await b.evaluate('document.activeElement.value');
        let typed = '';
        for (const ch of text) {
          typed += ch;
          await b.evaluate(`(() => { const i = document.activeElement; i.value = ${JSON.stringify(base + typed)}; i.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
          await sleep(1000 / cps);
        }
        if (enter) await b.evaluate(`(() => { const i = document.activeElement; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
          i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
        return;
      }
      for (const ch of text) {
        // (A number field has no caret to place: the character goes at the end.)
        await b.evaluate(`(() => { const i = document.activeElement; const n = i.value.length;
          let at = n, end = n; try { at = i.selectionStart ?? n; end = i.selectionEnd ?? n; } catch { /* type=number */ }
          if (at === null) { at = n; end = n; }
          i.value = i.value.slice(0, at) + ${JSON.stringify(ch)} + i.value.slice(end);
          try { i.setSelectionRange(at + 1, at + 1); } catch { /* type=number */ }
          i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true })); return 1; })()`);
        await sleep(1000 / cps);
      }
      if (enter) await b.evaluate(`(() => { const i = document.activeElement; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
    },
    /** Presses a button without taking the focus from the field being typed in (a toolbar). */
    async press(sel) {
      const r = await rectOf(sel);
      if (!r) throw new Error(`press: ${sel} not found`);
      const x = r.x + r.w / 2, y = r.y + r.h / 2;
      await moveTo(x, y, 450);
      events.push({ t: now(), type: 'pulse', at: { x, y } });
      await b.evaluate(`document.querySelector(${JSON.stringify(sel)}).click(); 1`);
    },
    /** Drags `sel` by (dx, dy) app pixels with pointer events, in steps the camera sees. */
    async drag(sel, dx, dy, ms = 1400, from = null) {
      const r = await rectOf(sel);
      if (!r) throw new Error(`drag: ${sel} not found`);
      const x0 = from ? from.x : r.x + r.w / 2, y0 = from ? from.y : r.y + r.h / 2;
      await moveTo(x0, y0);
      events.push({ t: now(), type: 'pulse', at: { x: x0, y: y0 } });
      const S = JSON.stringify(sel);
      const fire = (type, x, y) => b.evaluate(`(() => { const e = document.querySelector(${S}); e.dispatchEvent(new PointerEvent(${JSON.stringify(type)},
        { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, clientX: ${x}, clientY: ${y}, buttons: ${type === 'pointerup' ? 0 : 1} })); return 1; })()`);
      await fire('pointerdown', x0, y0);
      events.push({ t: now(), type: 'move', from: { x: x0, y: y0 }, to: { x: x0 + dx, y: y0 + dy }, dur: ms / 1000 });
      const n = Math.max(6, Math.round(ms / 90)), t0 = Date.now();
      for (let k = 1; k <= n; k++) {
        const f = k / n, e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
        await fire('pointermove', x0 + dx * e, y0 + dy * e);
        const wait = t0 + (ms * k) / n - Date.now();
        if (wait > 0) await sleep(wait);
      }
      pos = { x: x0 + dx, y: y0 + dy };
      await fire('pointerup', pos.x, pos.y);
    },
    /** Clicks the path `sel` at a fraction `frac` of its length (a curve, where it is). */
    async clickPath(sel, frac = 0.5, hit = sel) {
      const at = await b.evaluate(`(() => { const p = document.querySelector(${JSON.stringify(sel)}); if (!p) return null;
        const L = p.getTotalLength(), q = p.getPointAtLength(L * ${frac}), m = p.getScreenCTM();
        return { x: m.a * q.x + m.c * q.y + m.e, y: m.b * q.x + m.d * q.y + m.f }; })()`);
      if (!at) throw new Error(`clickPath: ${sel} not found`);
      await moveTo(at.x, at.y);
      await sleep(250);
      events.push({ t: now(), type: 'pulse', at });
      await b.evaluate(`document.querySelector(${JSON.stringify(hit)}).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: ${at.x}, clientY: ${at.y} })); 1`);
    },
    /** Keys shown on screen (drawn by the stage) and pressed in the page. */
    async keys(labels, { key, ctrl = false, shift = false } = {}) {
      events.push({ t: now(), type: 'keys', keys: labels });
      await sleep(500);
      await b.evaluate(`(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, ctrlKey: ${ctrl}, metaKey: false, shiftKey: ${shift}, bubbles: true, cancelable: true }))`);
    },
    /**
     * A note on the app: a gold outline around `target` (a selector, { sel, has }, or { rect } in app px)
     * and a label beside it (side: right | left | above | below). It stays until v.note(null) or the scene's end.
     * Several can be on at once.
     */
    async note(target, text, { side = 'right', pad = 6 } = {}) {
      if (target === null) { events.push({ t: now(), type: 'notes-clear' }); await sleep(300); return; }
      const r = target.rect || (await rectOf(target));
      if (!r) throw new Error(`note: ${JSON.stringify(target)} not found`);
      events.push({ t: now(), type: 'note', rect: { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad }, text: L(text), side });
      await sleep(450);
    },
    /** The rectangle of `target` in app px (to aim a note at a part of it). */
    rect: (target) => rectOf(target),
    /** A drawn scene (stage/drawn.js) from now on; null: the app again. */
    async draw(kind, spec = {}) { events.push({ t: now(), type: 'draw', kind, spec }); },
    /** A picture of the app at another size (a phone: 390 × 844, 3×), to OUT/<name>.png; then back to the recording's size. */
    /** A picture of one element (as the screen shows it, at the recording's dpr), as OUT/<name>.png → /_out/<name>.png. */
    async capture(name, sel) {
      const r = await rectOf(sel);
      if (!r) throw new Error(`capture: ${sel} not found`);
      const { data } = await b.send('Page.captureScreenshot', { format: 'png', clip: { x: r.x, y: r.y, width: r.w, height: r.h, scale: 1 } });
      fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
      return { w: r.w, h: r.h, src: `/_out/${name}.png` };
    },
    async snapshot(name, { w = APP.w, h = APP.h, dpr = APP.dpr, mobile = false } = {}) {
      await b.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
      await sleep(1500);
      const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
      await b.send('Emulation.setDeviceMetricsOverride', { width: APP.w, height: APP.h, deviceScaleFactor: APP.dpr, mobile: false });
      await sleep(800);
    },
    /** Gives `file` (or several; from the repository, or absolute paths) to the file input `sel` (as its picker would). */
    async setFile(sel, file) {
      const doc = await b.send('DOM.getDocument', { depth: -1, pierce: false });
      const q = await b.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: sel });
      if (!q.nodeId) throw new Error(`setFile: ${sel} not found`);
      await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: (Array.isArray(file) ? file : [file]).map((f) => path.resolve(ROOT, f)) });
    },
    /** Opens a file as the file picker would (no window falling in). */
    async open(file) {
      const doc = await b.send('DOM.getDocument', { depth: 0 });
      const q = await b.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#entradaArchivos' });
      await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: (Array.isArray(file) ? file : [file]).map((f) => path.resolve(ROOT, f)) });
      await sleep(2500);
    },
    /** What was copied, shown as pasted in a spreadsheet (a window drawn by the stage). */
    async pasted(name, { width = 900, rows = 12 } = {}) {
      const text = await b.evaluate('navigator.clipboard.readText()');
      const table = text.trim().split(/\r?\n/).slice(0, rows).map((l) => l.split('\t').slice(0, 8));
      events.push({ t: now(), type: 'peek', spec: { name: L(name), tag: '', lines: [], table, width, chips: [] } });
      const h = 41 + 22 + table.length * 30;
      camera.push({ t: now(), rect: { x: (APP.w - width) / 2, y: Math.max(24, (APP.h - h) / 2), w: width, h } });
      await sleep(550);
    },
    /** Sets the <select> `sel` to `value`, as a person would (pointer, click, change). */
    async choose(sel, value) {
      const r = await rectOf(sel);
      if (!r) throw new Error(`choose: ${sel} not found`);
      await moveTo(r.x + r.w * 0.7, r.y + r.h / 2);
      events.push({ t: now(), type: 'pulse', at: { ...pos } });
      const ok = await b.evaluate(`(() => { const s = document.querySelector(${JSON.stringify(sel)});
        if (![...s.options].some((o) => o.value === ${JSON.stringify(value)})) return false;
        s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      if (!ok) throw new Error(`choose: ${sel} has no option ${value}`);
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
    /** Loads the page again (what setup did is gone; the language and theme stay). */
    async reload() {
      await b.send('Page.reload', { ignoreCache: true });
      await sleep(2500);
      await b.evaluate(`window.confirm = () => true;
        const st = document.createElement('style'); st.textContent = 'html[data-vid-quiet] .help-card { visibility: hidden !important; }';
        document.head.append(st); document.documentElement.dataset.vidQuiet = ''; 1`);
    },
  };
  return self;
}

// ── 2. Compose ──
async function compose(log) {
  // (--tops and --preview leave the frames alone.)
  if (!process.argv.includes('--tops') && !opt('preview', '')) {
    fs.rmSync(COMP, { recursive: true, force: true });
    fs.mkdirSync(COMP, { recursive: true });
  }
  const identEnd = 4.4;
  // A voiced video goes from the ident to its first scene (its rótulo is the title); the card is its thumbnail.
  const titleStart = video.voice ? identEnd : 3.9, titleEnd = video.voice ? identEnd : titleStart + 3.8;
  const recStart = video.voice ? identEnd - 0.5 : titleEnd - 0.6;
  const recLen = log.t1 - log.t0;
  const endStart = recStart + recLen - 0.2;
  const endClip = video.voice ? VOICE_OF(log).find((c) => c && isEnd(video.scenes[c.i])) : null;
  const total = endStart + Math.max(5, endClip ? 0.8 + endClip.dur + 1.6 : 0);
  const tutorialNo = video.voice ? video.order : video.order - 3;
  const spec = {
    lang,
    times: { identEnd, titleStart, titleEnd, recStart, endStart, total },
    rec: { t0: log.t0, t1: log.t1, frames: log.frames, appW: APP.w, appH: APP.h, dpr: APP.dpr },
    camera: log.camera,
    captions: log.captions,
    events: log.events,
    cursorStart: log.cursorStart,
    title: { kicker: video.voice ? L_(take.kicker) : `Tutorial ${pad2(tutorialNo)}`, text: video.voice ? video.scenes[0].lower[lang] : video.scenes[0].text[lang],
      num: pad2(tutorialNo), sym: take.tile.sym, color: take.tile.color },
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
    // --preview 12,18.5,30: those seconds of the video only, as OUT/preview-<s>.jpg.
    if (opt('preview', '')) {
      for (const s of opt('preview', '').split(',').map(Number)) {
        await b.evaluate(`render(${s})`);
        const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
        fs.writeFileSync(path.join(OUT, `preview-${s}.jpg`), Buffer.from(data, 'base64'));
      }
      if (b.errors.length) console.warn(`  stage errors:\n    ${b.errors.join('\n    ')}`);
      b.close(); server.close(); process.exit(0);
    }
    if (process.argv.includes('--tops')) { console.log('  captions at the top:', await b.evaluate('JSON.stringify(window.__tops)')); b.close(); server.close(); process.exit(0); }
    const t0 = Date.now();
    for (let i = 0; i < count; i++) {
      await b.evaluate(`render(${i / FPS})`);
      const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true });
      fs.writeFileSync(path.join(COMP, `${String(i).padStart(6, '0')}.jpg`), Buffer.from(data, 'base64'));
      if (i % 150 === 0) process.stdout.write(`  composing ${i}/${count} (${((Date.now() - t0) / 1000).toFixed(0)} s)\r`);
    }
    // The thumbnail: the title card, whole.
    await b.evaluate(video.voice ? 'thumbnail()' : `render(${titleEnd - 0.9})`);
    const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    fs.writeFileSync(path.join(OUT, 'thumbnail.jpg'), Buffer.from(data, 'base64'));
    if (b.errors.length) console.warn(`  stage errors:\n    ${b.errors.join('\n    ')}`);
  } finally {
    b.close();
    server.close();
  }
  console.log(`  composed ${count} frames (${total.toFixed(1)} s)          `);
  // Where each clip goes, in seconds of the video.
  if (video.voice) {
    const at = VOICE_OF(log).filter(Boolean).map((c) => {
      const v = log.voices.find((x) => x.i === c.i);
      return { file: c.file, clip: c, t: v ? recStart + (v.t - log.t0) : endStart + 0.8 };
    });
    fs.writeFileSync(path.join(OUT, 'voice.json'), JSON.stringify({ total, at }));
  } else {
    // The tutorial's sound: the bed, and a tick at each click (seconds of the video).
    const clicks = log.events.filter((e) => e.type === 'pulse').map((e) => recStart + (e.t - log.t0)).filter((t) => t < endStart);
    fs.writeFileSync(path.join(OUT, 'audio.json'), JSON.stringify({ total, clicks }));
  }
}
function VOICE_OF() { return VOICE ?? voiceFor(video, lang, path.join(OUT, 'voice')); }
const L_ = (x) => (x && typeof x === 'object' ? x[lang] : x ?? '');

// ── 3. Encode ──
function encode() {
  // VP9 in WebM: YouTube takes it as it is, and every player decodes it
  // (H.264 needs a patented decoder that some Linux players leave out).
  const webm = path.join(OUT, `${id}-${lang}.webm`);
  fs.rmSync(path.join(OUT, `${id}-${lang}.mp4`), { force: true });
  const vp9 = ['-c:v', 'libvpx-vp9', '-crf', '20', '-b:v', '0', '-pix_fmt', 'yuv420p', '-color_range', 'tv',
    '-deadline', 'good', '-cpu-used', '3', '-row-mt', '1', '-tile-columns', '2', '-g', '150'];
  if (!video.voice) {
    // The bed under the whole video (fading in and out), quiet; the ticks over it.
    const { total, clicks } = JSON.parse(fs.readFileSync(path.join(OUT, 'audio.json'), 'utf8'));
    const AUDIO = path.join(DIR, 'out', '_audio');
    const bed = musicFor(AUDIO), tick = clickFor(AUDIO);
    const T = total.toFixed(3);
    const ticks = clicks.length
      ? `[2:a]volume=0.5,asplit=${clicks.length}${clicks.map((_, k) => `[c${k}]`).join('')};`
        + clicks.map((c, k) => `[c${k}]adelay=${Math.round(c * 1000)}:all=1[d${k}]`).join(';') + ';'
      : '';
    const mix = `[1:a]aresample=48000,atrim=0:${T},asetpts=N/SR/TB,loudnorm=I=-16:TP=-1.5:LRA=7,afade=t=in:d=1.5,afade=t=out:st=${(total - 3).toFixed(3)}:d=3[m];`
      + ticks + `[m]${clicks.map((_, k) => `[d${k}]`).join('')}amix=inputs=${clicks.length + 1}:normalize=0:duration=first,apad,atrim=0:${T},alimiter=limit=0.89[aout]`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(COMP, '%06d.jpg'), '-stream_loop', '-1', '-i', bed, '-i', tick,
      '-filter_complex', mix, '-map', '0:v', '-map', '[aout]', ...vp9, '-c:a', 'libopus', '-b:a', '128k', '-ar', '48000', '-t', T, webm]);
  } else {
    // The clips at their times, one track, at YouTube's loudness; Opus.
    const { total, at } = JSON.parse(fs.readFileSync(path.join(OUT, 'voice.json'), 'utf8'));
    const ins = at.flatMap((a) => ['-i', a.file]);
    const delays = at.map((a, k) => `[${k + 1}:a]aresample=48000,adelay=${Math.round(a.t * 1000)}:all=1[a${k}]`).join(';');
    const mix = `${delays};${at.map((_, k) => `[a${k}]`).join('')}amix=inputs=${at.length}:normalize=0,apad,atrim=0:${total.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11[aout]`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(COMP, '%06d.jpg'), ...ins,
      '-filter_complex', mix, '-map', '0:v', '-map', '[aout]', ...vp9, '-c:a', 'libopus', '-b:a', '160k', '-ar', '48000', webm]);
    // Subtitles: a cue per sentence, on the clip's own clock.
    const ts = (x) => { const ms = Math.round(x * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
      return `${pad2(h)}:${pad2(m)}:${pad2(s)},${String(ms % 1000).padStart(3, '0')}`; };
    const cues = at.flatMap((a) => cuesOf(a.clip, a.t));
    fs.writeFileSync(path.join(OUT, `${id}-${lang}.srt`), cues.map((c, k) => `${k + 1}\n${ts(c.t0)} --> ${ts(c.t1)}\n${c.text}\n`).join('\n'));
  }
  writeDescription();
  console.log(`  ${path.relative(ROOT, webm)}  ${(fs.statSync(webm).size / 1048576).toFixed(1)} MB`);
}

/** The YouTube description: title, what the case is, its data and references (with licences), the links. */
function writeDescription() {
  const C = video.credits || {};
  const txt = (x) => (typeof x === 'string' ? x : x[lang]);
  const H = {
    data: { es: 'Datos', en: 'Data', pt: 'Dados' }[lang],
    processed: { es: 'Procesados con Vispectra para este video.', en: 'Processed with Vispectra for this video.', pt: 'Processados com o Vispectra para este vídeo.' }[lang],
    refs: { es: 'Referencias', en: 'References', pt: 'Referências' }[lang],
  };
  const credits = [
    ...(C.data?.length ? [`${H.data}:`, ...C.data.map((d) => `• ${txt(d)}`), ...(C.data.some((d) => typeof d === 'string') ? [H.processed] : []), ''] : []),
    ...(C.refs?.length ? [`${H.refs}:`, ...C.refs.map((r) => `• ${txt(r)}`), ''] : []),
  ];
  const yt = [video.title[lang], '', video.description[lang], '', ...credits, DESCRIPTION_FOOTER[lang], '', `# ${TAGS[lang].join(', ')}`, ''].join('\n');
  fs.writeFileSync(path.join(OUT, 'youtube.txt'), yt);
}

console.log(`${id} (${lang})`);
fs.mkdirSync(OUT, { recursive: true });
if (only === 'youtube') { writeDescription(); console.log(`  ${path.relative(ROOT, path.join(OUT, 'youtube.txt'))}`); process.exit(0); }
const log = only === 'compose' || only === 'encode' ? JSON.parse(fs.readFileSync(path.join(OUT, 'recording.json'), 'utf8')) : await record();
if (only !== 'record' && only !== 'encode') await compose(log);
if (only !== 'record') encode();
