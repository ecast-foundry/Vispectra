// ============================================================
// VIDEO — THE STAGE: ONE FRAME AS A FUNCTION OF TIME
// ============================================================
// setup(spec) once; render(t) for each frame (t in seconds of the
// video). spec (from make.mjs):
//   times:    { identEnd, titleStart, titleEnd, recStart, endStart, total }
//   rec:      { t0, t1, frames: [{ t, src }], appW, appH, dpr }
//   camera:   [{ t, rect: {x, y, w, h} | null }]            (recording time, CSS px)
//   captions: [{ t0, t1, text, step, kind }]                (recording time)
//   events:   [{ t, type: move|pulse|peek|sort|fly|hide, … }] (recording time)
//   title:    { kicker, text, num, sym, color }
//   end:      { url, lines, credit }
// The app's frames are its state, taken a few times a second; what
// moves (pointer, clicks, the raw-file window, the camera) is drawn
// here, so every frame is smooth.
// ============================================================
(() => {
  const W = 1920;
  const $ = (id) => document.getElementById(id);
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const out = (x) => 1 - Math.pow(1 - x, 3);
  const easeIn = (x) => x * x * x;
  const show = (el, on) => { el.hidden = !on; };
  let S, camKeys = [], capIndex = -2, peeks = [], notes = [];
  const loaded = { appA: '', appB: '' };

  const svgText = async (url) => (await (await fetch(url)).text()).replace(/<\?xml[^>]*>/, '').replace(/<!DOCTYPE[^>]*>/, '');

  // ── Camera ──
  const full = () => ({ cx: S.rec.appW / 2, cy: S.rec.appH / 2, vw: S.rec.appW });
  function fit(rect) {
    if (!rect) return full();
    const { appW, appH } = S.rec;
    // Leave the bottom fifth for the caption; the target sits a little above the middle.
    const z = Math.min(1.75, Math.max(1, Math.min(appW / (rect.w * 1.18), (appH * 0.74) / (rect.h * 1.18))));
    const vw = appW / z, vh = appH / z;
    const top = rect.y + rect.h / 2 - 0.43 * vh;
    return { cx: rect.x + rect.w / 2, cy: top + vh / 2, vw };
  }
  const MOVE = 1.1;
  function cameraAt(t) {
    let state = full();
    for (const k of camKeys) {
      if (k.t > t) break;
      const p = inOut(seg(t, k.t, k.t + MOVE));
      state = { cx: k.from.cx + (k.to.cx - k.from.cx) * p, cy: k.from.cy + (k.to.cy - k.from.cy) * p, vw: k.from.vw * Math.pow(k.to.vw / k.from.vw, p) };
    }
    return state;
  }
  function placeApp(state) {
    const { appW, appH, dpr } = S.rec;
    const vw = state.vw, vh = vw * appH / appW;
    const left = Math.min(Math.max(state.cx - vw / 2, 0), appW - vw);
    const top = Math.min(Math.max(state.cy - vh / 2, 0), appH - vh);
    const k = W / vw; // output px per CSS px
    const move = `translate(${-left * k}px, ${-top * k}px)`;
    $('appA').style.transform = $('appB').style.transform = `${move} scale(${k / dpr})`;
    $('overlay').style.transform = `${move} scale(${k})`;
  }

  // ── The recording: the frame before t, and the next one fading in ──
  function frameIndex(t) {
    const f = S.rec.frames;
    let lo = 0, hi = f.length - 1;
    if (t <= f[0].t) return 0;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (f[mid].t <= t) lo = mid; else hi = mid - 1; }
    return lo;
  }
  async function setImg(id, src) {
    if (loaded[id] === src) return;
    const img = $(id);
    img.src = src;
    await img.decode();
    loaded[id] = src;
  }
  async function renderFrames(rt) {
    const f = S.rec.frames, i = frameIndex(rt);
    const a = f[i], b = f[Math.min(i + 1, f.length - 1)];
    await setImg('appA', a.src);
    // The change between two takes of the app dissolves over the last 0.2 s before the next one.
    const w = b === a ? 0 : inOut(seg(rt, Math.max(a.t, b.t - 0.2), b.t));
    if (w > 0) await setImg('appB', b.src);
    $('appB').style.opacity = w;
  }

  // ── Pointer, clicks, raw-file windows ──
  function renderOverlay(rt) {
    const ev = S.events;
    // Pointer
    let pos = S.cursorStart;
    for (const e of ev) {
      if (e.type !== 'move' || e.t > rt) continue;
      const p = inOut(seg(rt, e.t, e.t + e.dur));
      pos = { x: e.from.x + (e.to.x - e.from.x) * p, y: e.from.y + (e.to.y - e.from.y) * p };
    }
    let press = 1;
    const rings = [];
    for (const e of ev) {
      if (e.type !== 'pulse' || rt < e.t || rt > e.t + 0.7) continue;
      const p = seg(rt, e.t, e.t + 0.65);
      rings.push({ x: e.at.x, y: e.at.y, s: 0.4 + 2.8 * out(p), o: 1 - p });
      press = Math.min(press, 1 - 0.14 * Math.sin(Math.PI * seg(rt, e.t, e.t + 0.22)));
    }
    $('cursor').style.transform = `translate(${pos.x}px, ${pos.y}px) scale(${press})`;
    $('cursor').style.opacity = seg(rt, S.rec.t0, S.rec.t0 + 0.4);
    $('rings').replaceChildren(...rings.map((r) => {
      const d = document.createElement('div');
      d.className = 'ring';
      d.style.left = `${r.x}px`; d.style.top = `${r.y}px`;
      d.style.transform = `scale(${r.s})`; d.style.opacity = r.o;
      return d;
    }));
    // Raw-file windows
    for (const pk of peeks) {
      const on = rt >= pk.t && rt < pk.until;
      show(pk.el, on);
      if (!on) continue;
      const enter = out(seg(rt, pk.t, pk.t + 0.52));
      let o = enter, tf = `translateY(${(1 - enter) * 26}px) scale(${0.97 + 0.03 * enter})`;
      if (pk.fly && rt >= pk.fly.t) {
        const p = easeIn(seg(rt, pk.fly.t, pk.fly.t + pk.fly.dur));
        const dx = pk.fly.to.x + pk.fly.to.w / 2 - (pk.x + pk.w / 2), dy = pk.fly.to.y + pk.fly.to.h / 2 - (pk.y + pk.h / 2);
        tf = `translate(${dx * p}px, ${dy * p}px) scale(${1 - 0.88 * p})`;
        o = 1 - p;
      }
      if (pk.hide && rt >= pk.hide) o = Math.min(o, 1 - seg(rt, pk.hide, pk.hide + 0.3));
      pk.el.style.opacity = o;
      pk.el.style.transform = tf;
      const sorted = pk.sort ? seg(rt, pk.sort, pk.sort + 0.5) : 0;
      for (const row of pk.el.querySelectorAll('.peek__ln--meta')) row.style.opacity = 1 - 0.72 * sorted;
      for (const row of pk.el.querySelectorAll('.peek__ln--data')) row.style.backgroundColor = `rgba(227,185,58,${0.2 * sorted})`;
      for (const chip of pk.el.querySelectorAll('.peek__chip')) chip.style.opacity = sorted;
    }
  }
  function buildPeeks() {
    const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const box = $('peeks');
    peeks = [];
    const ev = S.events;
    ev.forEach((e, i) => {
      if (e.type !== 'peek') return;
      const sp = e.spec;
      const el = document.createElement('div');
      el.className = 'peek';
      el.style.width = `${sp.width}px`;
      el.innerHTML = `<div class="peek__bar"><i></i><span>${esc(sp.name)}</span>${sp.tag ? `<span class="peek__tag">${esc(sp.tag)}</span>` : ''}</div>
        <div class="peek__body">${sp.table
          ? `<table class="peek__table">${sp.table.map((r, k) => `<tr>${r.map((c) => (k ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table>`
          : sp.lines.map((l) => `<div class="peek__ln peek__ln--${l.kind}${l.mark ? ' peek__ln--mark' : ''}"><b>${l.n ?? ''}</b><span>${esc(l.text)}</span></div>`).join('')}</div>`;
      box.appendChild(el);
      const w = el.offsetWidth, h = el.offsetHeight;
      const x = sp.x ?? (S.rec.appW - w) / 2, y = sp.y ?? Math.max(24, (S.rec.appH - h) / 2);
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      const rows = el.querySelectorAll('.peek__ln');
      for (const c of sp.chips || []) {
        const row = rows[c.at];
        if (!row) continue;
        const chip = document.createElement('span');
        chip.className = 'peek__chip';
        chip.textContent = c.text;
        chip.style.top = `${row.offsetTop + 1}px`;
        el.appendChild(chip);
      }
      // What happens to it next: sorted, flown into the app, hidden, or replaced.
      const pk = { el, t: e.t, x, y, w, h, until: Infinity, sort: null, fly: null, hide: null };
      for (const n of ev.slice(i + 1)) {
        if (n.type === 'peek') { pk.until = Math.min(pk.until, n.t); break; }
        if (n.type === 'sort' && pk.sort == null) pk.sort = n.t;
        if (n.type === 'fly') { pk.fly = n; pk.until = n.t + n.dur; break; }
        if (n.type === 'hide') { pk.hide = n.t; pk.until = n.t + 0.3; break; }
      }
      el.hidden = true;
      peeks.push(pk);
    });
  }

  // ── Notes on the app: an outline and a label, in video px (they do not grow with the camera) ──
  function buildNotes() {
    notes = [];
    const box = $('notes');
    box.replaceChildren();
    const esc = (x) => String(x).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
    S.events.forEach((e, i) => {
      if (e.type !== 'note') return;
      const end = S.events.slice(i + 1).find((n) => n.type === 'notes-clear');
      const el = document.createElement('div');
      el.className = 'anno';
      el.innerHTML = `<div class="anno__box"></div><div class="anno__lead"></div><div class="anno__label">${esc(e.text)}</div>`;
      el.hidden = true;
      box.appendChild(el);
      notes.push({ ...e, until: end ? end.t : Infinity, el });
    });
  }
  function renderNotes(rt) {
    const st = cameraAt(rt), { appW, appH } = S.rec;
    const vw = st.vw, vh = vw * appH / appW, k = W / vw;
    const left = Math.min(Math.max(st.cx - vw / 2, 0), appW - vw), top = Math.min(Math.max(st.cy - vh / 2, 0), appH - vh);
    for (const n of notes) {
      const on = rt >= n.t && rt < n.until + 0.35;
      show(n.el, on);
      if (!on) continue;
      const a = out(seg(rt, n.t, n.t + 0.5)) * (1 - seg(rt, n.until, n.until + 0.35));
      const x = (n.rect.x - left) * k, y = (n.rect.y - top) * k, w = n.rect.w * k, h = n.rect.h * k;
      const bx = n.el.querySelector('.anno__box');
      Object.assign(bx.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      bx.style.clipPath = `inset(0 ${100 - 100 * inOut(seg(rt, n.t, n.t + 0.55))}% 0 0)`;
      const lab = n.el.querySelector('.anno__label'), lead = n.el.querySelector('.anno__lead');
      const lw = lab.offsetWidth, lh = lab.offsetHeight, gap = 46;
      let lx, ly, l;
      if (n.side === 'left') { lx = x - gap - lw; ly = y + h / 2 - lh / 2; l = { x: lx + lw, y: y + h / 2, w: gap, h: 3 }; }
      else if (n.side === 'above') { lx = x + w / 2 - lw / 2; ly = y - gap - lh; l = { x: x + w / 2 - 1.5, y: ly + lh, w: 3, h: gap }; }
      else if (n.side === 'below') { lx = x + w / 2 - lw / 2; ly = y + h + gap; l = { x: x + w / 2 - 1.5, y: y + h, w: 3, h: gap }; }
      else { lx = x + w + gap; ly = y + h / 2 - lh / 2; l = { x: x + w, y: y + h / 2, w: gap, h: 3 }; }
      // Kept inside the frame.
      lx = Math.min(Math.max(24, lx), W - 24 - lw); ly = Math.min(Math.max(24, ly), 1080 - 24 - lh);
      const p = out(seg(rt, n.t + 0.3, n.t + 0.75));
      lab.style.left = `${lx}px`; lab.style.top = `${ly}px`;
      lab.style.opacity = p; lab.style.transform = `scale(${0.92 + 0.08 * p})`;
      Object.assign(lead.style, { left: `${l.x}px`, top: `${l.y}px`, width: `${l.w}px`, height: `${l.h}px`, opacity: p });
      n.el.style.opacity = a;
    }
  }

  // ── Keys pressed ──
  let keysShown = null;
  function renderKeys(rt) {
    const e = [...S.events].reverse().find((x) => x.type === 'keys' && rt >= x.t && rt <= x.t + 1.8);
    const box = $('keys');
    show(box, !!e);
    if (!e) { keysShown = null; return; }
    if (keysShown !== e) {
      box.innerHTML = e.keys.map((k) => `<span class="key">${k}</span>`).join('<span class="key-plus">+</span>');
      keysShown = e;
    }
    const a = out(seg(rt, e.t, e.t + 0.3)), z = 1 - seg(rt, e.t + 1.45, e.t + 1.8);
    const press = 1 - 0.06 * Math.sin(Math.PI * seg(rt, e.t + 0.45, e.t + 0.75));
    box.style.opacity = Math.min(a, z);
    box.style.transform = `translate(-50%, -50%) scale(${(0.9 + 0.1 * a) * press})`;
  }

  // ── Captions ──
  function captionEl(c) {
    const box = document.createElement('div');
    if (c.kind === 'chips') {
      box.className = 'cap cap--chips';
      box.innerHTML = `<div class="chips">${c.text.split(' · ').map((x) => `<span class="chip">${x}</span>`).join('')}</div>`;
    } else {
      box.className = c.top ? 'cap cap--top' : 'cap';
      box.innerHTML = `${c.step ? `<div class="cap__step">${c.step}</div>` : ''}<div class="cap__text"></div>`;
      // ⋮ is not in Archivo (a fallback draws it as ':'): three dots, drawn.
      const esc = (x) => String(x).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
      box.querySelector('.cap__text').innerHTML = esc(c.text).replace(/⋮/g, '<span class="vdots"><i></i><i></i><i></i></span>');
      // The second line: what it is for.
      if (c.sub) box.insertAdjacentHTML('beforeend', `<div class="cap__sub">${esc(c.sub)}</div>`);
    }
    return box;
  }
  function renderCaption(rt) {
    const i = S.captions.findIndex((c) => rt >= c.t0 && rt <= c.t1);
    const layer = $('captions');
    if (i !== capIndex) { layer.replaceChildren(...(i >= 0 ? [captionEl(S.captions[i])] : [])); capIndex = i; }
    if (i < 0) return;
    const c = S.captions[i], box = layer.firstChild;
    const a = out(seg(rt, c.t0, c.t0 + 0.5)), b = 1 - seg(rt, c.t1 - 0.35, c.t1);
    box.style.opacity = Math.min(a, b);
    if (c.kind === 'chips') {
      box.style.transform = `translate(-50%, 50%) scale(${0.94 + 0.06 * a})`;
      [...box.querySelectorAll('.chip')].forEach((chip, k) => {
        const p = out(seg(rt, c.t0 + 0.25 + k * 0.12, c.t0 + 0.65 + k * 0.12));
        chip.style.opacity = p;
        chip.style.transform = `translateY(${(1 - p) * 18}px)`;
      });
    } else {
      box.style.transform = `translateY(${(1 - a) * (c.top ? -28 : 28)}px)`;
      const sub = box.querySelector('.cap__sub');
      if (sub) { const p = out(seg(rt, c.t0 + 0.45, c.t0 + 1.0)); sub.style.opacity = p; sub.style.transform = `translateY(${(1 - p) * 10}px)`; }
    }
  }

  // ── Setup ──
  window.setup = async (spec) => {
    S = spec;
    document.documentElement.lang = spec.lang;
    $('ident').innerHTML = await svgText('/assets/readme/hero.svg');
    $('end').querySelector('.logo').innerHTML = await svgText('/assets/brand/vispectra-logo-paths-dark.svg');
    $('end').querySelector('.qr').innerHTML = await svgText('/assets/readme/qr.svg');
    $('end').querySelector('.url').textContent = spec.end.url;
    $('end').querySelector('.lines').innerHTML = spec.end.lines.map((l) => `<div>${l}</div>`).join('');
    $('end').querySelector('.credit').textContent = spec.end.credit;
    const tl = $('title');
    tl.querySelector('.tile').style.background = spec.title.color;
    tl.querySelector('.tile__num').textContent = spec.title.num;
    tl.querySelector('.tile__sym').textContent = spec.title.sym;
    tl.querySelector('.kicker').textContent = spec.title.kicker;
    tl.querySelector('.headline').textContent = spec.title.text;
    // A case's title is a sentence: smaller, and the rule goes under it.
    tl.querySelector('.headline').classList.toggle('headline--long', spec.title.text.length > 22);
    // A quiet spectrum along the bottom of the title card.
    const bands = [[0.10, 0.25, 0.03], [0.22, 0.45, 0.035], [0.70, 0.45, 0.05], [0.80, 1, 0.035]];
    let d = '';
    for (let x = 0; x <= 1; x += 0.004) {
      const y = bands.reduce((s, [c, h, w]) => s + h * Math.exp(-0.5 * ((x - c) / w) ** 2), 0.02);
      d += `${d ? 'L' : 'M'}${(x * W).toFixed(1)},${(250 - y * 220).toFixed(1)}`;
    }
    const path = $('titleCurve');
    path.setAttribute('d', d);
    path.setAttribute('pathLength', '1');
    path.style.strokeDasharray = '1';
    await document.fonts.load('600 40px Archivo');
    await document.fonts.load('800 100px Archivo');
    await document.fonts.ready;
    // The app layer must be laid out to measure the raw-file windows.
    $('appLayer').hidden = false;
    buildPeeks();
    buildNotes();
    camKeys = [];
    for (const c of S.camera) camKeys.push({ t: c.t, from: cameraAt(c.t), to: fit(c.rect) });
    window.Drawn.setup(S, $('draw'));
    // A caption whose scene clicks under it (bottom left) goes to the top.
    const toVideo = (t, q) => {
      const st = cameraAt(t), { appW, appH } = S.rec;
      const vw = st.vw, vh = vw * appH / appW, k = W / vw;
      const left = Math.min(Math.max(st.cx - vw / 2, 0), appW - vw), top = Math.min(Math.max(st.cy - vh / 2, 0), appH - vh);
      return { x: (q.x - left) * k, y: (q.y - top) * k };
    };
    for (const c of S.captions) {
      if (c.kind === 'chips') { c.top = false; continue; }
      const lines = Math.ceil(String(c.text).length / 44) + (c.sub ? Math.ceil(String(c.sub).length / 62) * 0.75 : 0);
      const zone = { right: 72 + 1240 + 40, top: 1080 - 64 - (90 + 56 * lines) - 40 };
      const under = (v) => v.x < zone.right && v.y > zone.top;
      c.top = !!S.events.some((e) => e.t >= c.t0 && e.t <= c.t1 && (
        // a click under it,
        (e.type === 'pulse' && [0, 0.6].some((d) => under(toVideo(e.t + d, e.at))))
        // or a note on something under it (once the camera has settled there).
        || (e.type === 'note' && e.rect && (() => {
          const a = toVideo(e.t + 1.2, { x: e.rect.x, y: e.rect.y + e.rect.h }), b = toVideo(e.t + 1.2, { x: e.rect.x + Math.min(e.rect.w, 300), y: e.rect.y + e.rect.h });
          return under(a) || under(b);
        })())));
    }
    window.__tops = S.captions.map((c) => c.top);
    return true;
  };

  // ── The thumbnail of a voiced video: its title card alone, whole ──
  window.thumbnail = async () => {
    const T = S.times;
    S.times = { identEnd: -1, titleStart: 0, titleEnd: 4, recStart: 1e9, endStart: 1e9, total: 4 };
    await window.render(3.3);
    S.times = T;
    return true;
  };
  // ── One frame ──
  window.render = async (t) => {
    const T = S.times;
    // Ident: the README's animation, played faster (its curve is drawn by 80 % of 8 s).
    const identOn = t < T.identEnd;
    show($('ident'), identOn);
    if (identOn) {
      const el = $('ident');
      el.style.opacity = 1 - seg(t, T.identEnd - 0.5, T.identEnd);
      el.getBoundingClientRect();
      for (const a of document.getAnimations()) {
        if (el.contains(a.effect?.target)) { a.pause(); a.currentTime = Math.min(t * 1.7, 7.3) * 1000; }
      }
    }
    // Title card
    const titleOn = t >= T.titleStart && t < T.titleEnd;
    show($('title'), titleOn);
    if (titleOn) {
      const tl = $('title'), t0 = T.titleStart + 0.4;
      tl.style.opacity = 1 - seg(t, T.titleEnd - 0.6, T.titleEnd);
      const pTile = out(seg(t, t0, t0 + 0.8));
      const tile = tl.querySelector('.tile');
      tile.style.opacity = pTile;
      tile.style.transform = `translateY(${(1 - pTile) * 40}px) rotate(${(1 - pTile) * -4}deg) scale(${0.9 + 0.1 * pTile})`;
      const k = out(seg(t, t0 + 0.3, t0 + 0.9));
      tl.querySelector('.kicker').style.opacity = k;
      tl.querySelector('.kicker').style.transform = `translateX(${(1 - k) * -24}px)`;
      const h = out(seg(t, t0 + 0.45, t0 + 1.15));
      tl.querySelector('.headline').style.opacity = h;
      tl.querySelector('.headline').style.transform = `translateY(${(1 - h) * 34}px)`;
      const hl = tl.querySelector('.headline'), rule = tl.querySelector('.rule');
      rule.style.top = `${Math.max(596, hl.offsetTop + hl.offsetHeight + 34)}px`;
      rule.style.transform = `scaleX(${out(seg(t, t0 + 0.8, t0 + 1.5))})`;
      tl.querySelector('.brand').style.opacity = out(seg(t, t0 + 1.0, t0 + 1.6));
      $('titleCurve').style.strokeDashoffset = 1 - inOut(seg(t, T.titleStart, T.titleEnd - 0.4));
    }
    // The recording, its camera, what moves over it, its captions
    const recOn = t >= T.recStart - 0.7 && t < T.endStart + 0.8;
    show($('appLayer'), recOn);
    show($('captions'), recOn);
    show($('keyLayer'), recOn);
    show($('notes'), recOn);
    if (recOn) {
      const rt = Math.min(S.rec.t1, Math.max(S.rec.t0, S.rec.t0 + (t - T.recStart)));
      await renderFrames(rt);
      placeApp(cameraAt(rt));
      renderOverlay(rt);
      renderNotes(rt);
      renderCaption(rt);
      renderKeys(rt);
      // Drawn scenes (phone, downloads…) over the app.
      const cover = window.Drawn.render(rt);
      show($('draw'), cover > 0);
      $('draw').style.opacity = cover;
    } else show($('draw'), false);
    // End card
    const endOn = t >= T.endStart;
    show($('end'), endOn);
    if (endOn) {
      const e = $('end'), t0 = T.endStart;
      e.style.opacity = seg(t, t0, t0 + 0.7);
      const step = (sel, a, b, dy = 24) => { const p = out(seg(t, t0 + a, t0 + b)); const n = e.querySelector(sel); n.style.opacity = p; n.style.translate = `0 ${(1 - p) * dy}px`; };
      step('.logo', 0.3, 1.1, 30);
      step('.url', 0.8, 1.4);
      step('.lines', 1.0, 1.6);
      step('.qr', 0.9, 1.6, 40);
      step('.credit', 1.4, 2.0);
    }
    return true;
  };
})();
