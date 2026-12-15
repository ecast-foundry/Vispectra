// ============================================================
// VIDEO — DRAWN SCENES (what the app cannot show of itself)
// ============================================================
// A take asks for one with v.draw(kind, spec): an event { type: 'draw',
// kind, spec } on the recording's clock; v.draw(null) goes back to the
// app. Each scene is built once and then set as a pure function of
// u, the seconds since it began, like the rest of the stage.
//   qr        a QR on screen, a generic phone scans it, the browser opens
//   install   menu ⋮ → Install app → the icon on the home screen →
//             airplane mode → the app still opens
//   note      a short warning, as a card
//   releases  the release's downloads, drawn in the style of the video
//             (not a screenshot of any site); then the desktop window
//   closing   a phone and a computer, and a cloud crossed out
// Pictures of the app (phone and desktop) are taken by the take
// (v.snapshot) and served from the output folder (/_out/).
// ============================================================
window.Drawn = (() => {
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const out = (x) => 1 - Math.pow(1 - x, 3);
  const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FADE = 0.45;
  let layer, scenes = [], S0 = 0;

  // ── Pieces ──
  const ICON = {
    signal: '<svg viewBox="0 0 18 12" width="18" height="12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>',
    wifi: '<svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0Zm-4-4A5.7 5.7 0 0 1 12 7.5l1.6-1.6a8 8 0 0 0-11.2 0Zm-3.2-3.2a10.2 10.2 0 0 1 14.4 0L16.8 2.7a12.5 12.5 0 0 0-17.6 0Z"/></svg>',
    battery: '<svg viewBox="0 0 26 12" width="26" height="12"><rect x="0.5" y="0.5" width="22" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="2.5" y="2.5" width="15" height="7" rx="1.5"/><rect x="23.5" y="4" width="2" height="4" rx="1"/></svg>',
    plane: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5Z"/></svg>',
    dots: '<svg viewBox="0 0 6 22" width="6" height="22"><circle cx="3" cy="3" r="2.4"/><circle cx="3" cy="11" r="2.4"/><circle cx="3" cy="19" r="2.4"/></svg>',
    lock: '<svg viewBox="0 0 12 14" width="11" height="13"><rect x="1" y="6" width="10" height="7.5" rx="1.6"/><path d="M3 6V4.2a3 3 0 0 1 6 0V6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const statusBar = () => `<div class="ph__status"><span class="ph__time">9:41</span><span class="ph__icons">
      <span class="ph__plane">${ICON.plane}</span><span class="ph__net">${ICON.signal}${ICON.wifi}</span>${ICON.battery}</span></div>`;
  const browserBar = (url) => `<div class="ph__bar"><span class="ph__url">${ICON.lock}<span>${esc(url)}</span></span><span class="ph__menu">${ICON.dots}</span></div>`;
  const phone = (inner) => `<div class="ph"><div class="ph__screen">${inner}<div class="ph__notch"></div>${statusBar()}<div class="ph__rings"></div></div></div>`;
  const node = (html) => { const d = document.createElement('div'); d.className = 'drawn'; d.innerHTML = html; return d; };

  // A tap of a finger at (x, y) of the phone's screen, at time a: a gold ring.
  const tap = (root, u, list) => {
    const box = root.querySelector('.ph__rings');
    if (!box) return;
    box.replaceChildren(...list.filter(([a]) => u >= a && u <= a + 0.7).map(([a, x, y]) => {
      const p = seg(u, a, a + 0.65);
      const r = document.createElement('div');
      r.className = 'tap';
      r.style.left = `${x}px`; r.style.top = `${y}px`;
      r.style.transform = `scale(${0.5 + 2.4 * out(p)})`;
      r.style.opacity = 1 - p;
      return r;
    }));
  };
  const fade = (el, a, b, u, dy = 0) => { const p = out(seg(u, a, b)); el.style.opacity = p; el.style.transform = `translateY(${(1 - p) * dy}px)`; return p; };

  // ── The desktop: wallpaper, a top bar, windows (file manager, text, the app) ──
  const GLYPH = {
    xrd: 'M4 30 L14 30 L16 8 L18 30 L26 30 L27 18 L28 30 L36 30 L37 22 L38 30 L44 30',
    drs: 'M4 30 C14 30 18 29 22 22 S30 8 44 7',
    raman: 'M4 29 C10 29 11 14 13 14 S16 29 20 29 L26 29 C29 29 29 20 31 20 S34 29 37 29 L44 29',
    kin: 'M5 8 C12 9 16 18 22 22 S34 28 44 29',
    yaml: 'M8 10 H30 M12 16 H36 M12 22 H28 M8 28 H24',
    txt: 'M8 10 H36 M8 16 H32 M8 22 H36 M8 28 H22',
    svg: 'M8 28 L18 12 L26 22 L30 17 L40 28 Z',
  };
  const BAND = { csv: '#3FA796', txt: '#7C8A97', yaml: '#E3B93A', svg: '#5B8DEF', zip: '#7A6A9C', pdf: '#E07A5F' };
  const fileIcon = (f, w = 48) => {
    const ext = f.name.split('.').pop().toLowerCase();
    const g = GLYPH[f.glyph || (ext === 'yaml' || ext === 'yml' ? 'yaml' : ext === 'svg' ? 'svg' : 'txt')];
    return `<svg class="fic" viewBox="0 0 48 58" width="${w}" height="${w * 58 / 48}"><path d="M3 3 H33 L45 15 V55 H3 Z" fill="#F4F5F2" stroke="#C9CDC5" stroke-width="1.5"/>
      <path d="M33 3 V15 H45" fill="#DADDD6"/><g transform="translate(0 12)"><path d="${g}" fill="${f.glyph ? 'none' : ext === 'svg' ? '#5B8DEF55' : 'none'}" stroke="${f.glyph ? '#14202B' : '#9AA6B2'}" stroke-width="${f.glyph ? 2.2 : 2.4}" stroke-linecap="round" stroke-linejoin="round"/></g>
      <rect x="3" y="44" width="42" height="11" fill="${BAND[ext] || '#7C8A97'}"/><text x="24" y="52.5" text-anchor="middle" font-size="8" font-weight="800" fill="#fff" font-family="Archivo, sans-serif">${esc(ext.toUpperCase())}</text></svg>`;
  };
  const folderIcon = (w = 54) => `<svg viewBox="0 0 54 44" width="${w}" height="${w * 44 / 54}"><path d="M2 8 a4 4 0 0 1 4 -4 H20 l5 5 H48 a4 4 0 0 1 4 4 V38 a4 4 0 0 1 -4 4 H6 a4 4 0 0 1 -4 -4 Z" fill="#E3B93A"/><path d="M2 15 H52 V38 a4 4 0 0 1 -4 4 H6 a4 4 0 0 1 -4 -4 Z" fill="#F0CB5A"/></svg>`;
  const POINTER = '<svg width="34" height="34" viewBox="0 0 30 30"><path d="M5 3 L5 24 L10.5 19 L14.5 27.5 L18.2 25.8 L14.3 17.6 L21.5 17.6 Z" fill="#F4F5F2" stroke="#14202B" stroke-width="2" stroke-linejoin="round"/></svg>';
  const markName = (name, mark) => {
    if (!mark) return esc(name);
    const k = name.indexOf(mark);
    return k < 0 ? esc(name) : `${esc(name.slice(0, k))}<em>${esc(mark)}</em>${esc(name.slice(k + mark.length))}`;
  };
  const desk = (s) => `<div class="dk"><svg class="dk__wave" viewBox="0 0 1920 1080" preserveAspectRatio="none"><path d="M0 820 C300 815 420 640 520 640 S660 800 820 805 S1180 380 1290 380 S1440 790 1920 800"/></svg>
      <div class="dk__bar"><span class="dk__dots"><i></i><i></i><i></i></span><span class="dk__clock">${esc(s.time || '14:05')}</span><span class="dk__tray">${ICON.wifi}${ICON.battery}</span></div></div>`;
  const fmWin = (f) => {
    const cells = f.files.map((x, k) => (f.view === 'grid'
      ? `<div class="fm__cell" data-k="${k}">${fileIcon(x, 50)}<span>${markName(x.name, x.mark)}</span></div>`
      : `<div class="fm__row${x.dim ? ' is-dim' : ''}" data-k="${k}"><span class="fm__ic">${fileIcon(x, 26)}</span><span class="fm__name">${markName(x.name, x.mark)}</span><span class="fm__size">${esc(x.size || '')}</span><span class="fm__date">${esc(x.date || '')}</span></div>`)).join('');
    const z = f.zoom || 1; // CSS zoom scales the box too: the frame's numbers, divided
    return `<div class="ww fm" style="zoom:${z};left:${f.x / z}px;top:${f.y / z}px;width:${f.w / z}px;height:${f.h / z}px">
      <div class="ww__bar"><span class="fm__crumbs">${f.path.slice(0, -1).map((p) => `<span>${esc(p)}</span><b>›</b>`).join('')}<span class="fm__here">${folderIcon(22)}${esc(f.path.at(-1))}</span></span><i></i><i></i><i></i></div>
      <div class="fm__body">${f.side ? `<div class="fm__side">${f.side.map((x, k) => `<div class="${k === f.sideAt ? 'is-on' : ''}">${esc(x)}</div>`).join('')}</div>` : ''}
      <div class="fm__main fm__main--${f.view}">${f.view === 'list' ? `<div class="fm__head"><span></span><span>${esc(f.cols[0])}</span><span>${esc(f.cols[1])}</span><span>${esc(f.cols[2])}</span></div>` : ''}${cells}</div></div></div>`;
  };
  const textWin = (t, z = t.zoom || 1) => `<div class="ww tx" style="zoom:${z};left:${t.x / z}px;top:${t.y / z}px;width:${t.w / z}px;${t.h ? `height:${t.h / z}px` : ''}">
      <div class="ww__bar"><span class="tx__name">${fileIcon({ name: t.name }, 18)}${esc(t.name)}</span><i></i><i></i><i></i></div>
      <div class="tx__body">${t.lines.map((l, k) => { const x = typeof l === 'string' ? { n: k + 1, text: l } : l;
        return `<div class="tx__ln${/^\s*#/.test(x.text) ? ' is-com' : ''}" data-k="${k}"><b>${x.n ?? ''}</b><span>${esc(x.text) || '&nbsp;'}</span></div>`; }).join('')}</div></div>`;
  const appWin = (a) => `<div class="ww apw" style="left:${a.x}px;top:${a.y}px;width:${a.w}px"><div class="ww__bar"><img class="apw__ic" src="/assets/brand/vispectra-mark-32.png" alt=""><span>Vispectra</span><i></i><i></i><i></i></div>
      <img class="apw__shot" src="${a.shot}" alt=""><div class="apw__drop"></div></div>`;
  const appear = (el, u, at, dy = 16, dur = 0.4) => { const p = out(seg(u, at, at + dur)); el.style.opacity = p; el.style.transform = `translateY(${(1 - p) * dy}px)`; return p; };
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  const mins = (x) => { const [h, m] = x.split(':').map(Number); return h * 60 + m; };

  // ── Scenes ──
  const BUILD = {
    // The desktop of the voiced videos: a folder (list or grid), text windows, the app, a drag.
    desktop(s) {
      const d = node(`${desk(s)}${s.fm ? fmWin(s.fm) : ''}${s.app ? appWin(s.app) : ''}${(s.opens || []).map((t) => textWin(t)).join('')}
        ${s.clock ? `<div class="dk__chip"><svg viewBox="0 0 24 24" width="30" height="30"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path class="dk__hand" d="M12 12 V6.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M12 12 L15.5 14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span></span></div>` : ''}
        ${s.drag ? `<div class="dk__ghost">${folderIcon(64)}<span>${esc(s.drag.label)}</span><b>${s.drag.count}</b></div><div class="dk__ptr">${POINTER}</div>` : ''}`);
      const fm = d.querySelector('.fm'), items = fm ? [...fm.querySelectorAll('[data-k]')] : [];
      const opens = [...d.querySelectorAll('.tx')];
      const apw = d.querySelector('.apw');
      return { el: d, render(u) {
        if (fm) appear(fm, u, s.fm.at ?? 0, 24, 0.5);
        // Files arriving; lit groups; the marked part of their names.
        items.forEach((el, k) => {
          const f = s.fm.files[k];
          if (f.at != null) { const p = out(seg(u, f.at, f.at + 0.35)); el.style.opacity = p; el.style.transform = `translateX(${(1 - p) * -18}px)`; }
          const lit = (s.lit || []).some((g) => u >= g.at && u < (g.until ?? Infinity) && g.names.includes(f.name));
          el.classList.toggle('is-lit', lit);
          const em = el.querySelector('em');
          if (em && s.marks) em.classList.toggle('is-on', u >= s.marks.at + k * (s.marks.stagger || 0.2));
        });
        // Each file opened in its own window, one after another.
        opens.forEach((el, k) => appear(el, u, s.opens[k].at, 30, 0.35));
        // The afternoon going by.
        if (s.clock) {
          const c = d.querySelector('.dk__chip');
          const p = seg(u, s.clock.at, s.clock.at + s.clock.dur);
          c.style.opacity = out(seg(u, s.clock.at - 0.3, s.clock.at + 0.1));
          const m = mins(s.clock.from) + (mins(s.clock.to) - mins(s.clock.from)) * inOut(p);
          c.querySelector('span').textContent = hhmm(m);
          d.querySelector('.dk__clock').textContent = hhmm(m);
          c.querySelector('.dk__hand').style.transform = `rotate(${m * 6}deg)`;
        }
        if (apw) appear(apw, u, s.app.at ?? 0, 24, 0.5);
        // The folder dragged onto the app's window; the window takes the screen.
        if (s.drag) {
          const g = s.drag, ghost = d.querySelector('.dk__ghost'), ptr = d.querySelector('.dk__ptr');
          const reach = seg(u, g.at - 0.7, g.at), move = inOut(seg(u, g.at + 0.25, g.at + 0.25 + g.dur));
          const startP = { x: g.from.x + 90, y: g.from.y + 140 };
          const px = u < g.at ? startP.x + (g.from.x - startP.x) * inOut(reach) : g.from.x + (g.to.x - g.from.x) * move;
          const py = u < g.at ? startP.y + (g.from.y - startP.y) * inOut(reach) : g.from.y + (g.to.y - g.from.y) * move;
          ptr.style.opacity = seg(u, g.at - 0.9, g.at - 0.6) * (1 - seg(u, g.drop + 0.4, g.drop + 0.6));
          ptr.style.transform = `translate(${px}px, ${py}px)`;
          const held = u >= g.at + 0.15 && u < g.drop;
          ghost.style.opacity = held ? 0.95 : 0;
          ghost.style.transform = `translate(${px - 30}px, ${py - 20}px) rotate(-4deg)`;
          const over = u >= g.at + 0.25 + g.dur * 0.75 && u < g.drop + 0.5;
          apw.classList.toggle('is-over', over);
          if (u >= g.drop && u < g.drop + 0.7) {
            const r = (d.querySelector('.dk__ring') || d.appendChild(Object.assign(document.createElement('div'), { className: 'tap dk__ring' })));
            const p = seg(u, g.drop, g.drop + 0.65);
            r.style.left = `${g.to.x}px`; r.style.top = `${g.to.y}px`; r.style.opacity = 1 - p; r.style.transform = `scale(${0.6 + 3 * out(p)})`;
          } else d.querySelector('.dk__ring')?.remove();
        }
        if (s.maximize != null) {
          const p = inOut(seg(u, s.maximize, s.maximize + 0.8)), a = s.app;
          const bar = 36 * (1 - p);
          apw.style.left = `${a.x * (1 - p)}px`; apw.style.top = `${(a.y * (1 - p)) - (36 - bar)}px`;
          apw.style.width = `${a.w + (1920 - a.w) * p}px`;
          apw.style.borderRadius = `${12 * (1 - p)}px`;
          for (const el of [fm, ...opens, d.querySelector('.dk__bar')]) if (el && p > 0) el.style.opacity = Math.min(Number(el.style.opacity || 1), 1 - p);
        }
      } };
    },

    // The sheets of a batch: one per sample, fanned; the comparison; all into the ZIP.
    sheets(s) {
      const d = node(`${desk(s)}<div class="sh">${s.sheets.map((src) => `<img class="sh__p" src="${src}" alt="">`).join('')}
          <img class="sh__p sh__cmp" src="${s.cmp}" alt=""></div>
        <div class="zip"><div class="zip__ic">${fileIcon({ name: s.zip }, 130)}</div><div class="zip__txt"><b>${esc(s.zip)}</b>${s.contents.map((x) => `<span>${fileIcon({ name: x }, 22)}${esc(x)}</span>`).join('')}</div></div>`);
      const P = [...d.querySelectorAll('.sh__p')], cmp = d.querySelector('.sh__cmp'), zip = d.querySelector('.zip');
      const SPOT = [[-430, 30, -7], [0, -10, 0], [430, 30, 7]];
      return { el: d, render(u) {
        const z = inOut(seg(u, s.at.zip, s.at.zip + 0.8));
        P.slice(0, 3).forEach((el, k) => {
          const p = out(seg(u, s.at.fan + 0.25 * k, s.at.fan + 0.25 * k + 0.6));
          const back = inOut(seg(u, s.at.cmp, s.at.cmp + 0.6));
          const [x, y, r] = SPOT[k];
          const sc = (0.8 + 0.2 * p) * (1 - 0.12 * back) * (1 - 0.9 * z);
          el.style.opacity = p * (1 - 0.55 * back) * (1 - z);
          el.style.transform = `translate(${x * p * (1 + 0.1 * back) * (1 - z)}px, ${(y + (1 - p) * 120 - 40 * back) * (1 - z)}px) rotate(${r * p}deg) scale(${sc})`;
        });
        const c = out(seg(u, s.at.cmp, s.at.cmp + 0.7));
        const look = inOut(seg(u, s.at.color, s.at.color + 0.8)) * (1 - inOut(seg(u, s.at.zip - 0.7, s.at.zip - 0.1)));
        cmp.style.opacity = c * (1 - z);
        cmp.style.transformOrigin = '50% 16%';
        cmp.style.transform = `translateY(${(1 - c) * 160 - 10}px) scale(${(1.18 + 0.5 * look) * (1 - 0.9 * z)})`;
        const zp = out(seg(u, s.at.zip + 0.45, s.at.zip + 0.95));
        zip.style.opacity = zp;
        zip.style.transform = `scale(${0.85 + 0.15 * zp})`;
        [...zip.querySelectorAll('.zip__txt span')].forEach((x, k) => appear(x, u, s.at.zip + 0.9 + 0.12 * k, 10, 0.3));
      } };
    },

    // A recipe in a text window, lines lit as they are spoken of; new files arriving in the folder.
    recipe(s) {
      const d = node(`${desk(s)}${textWin(s.text)}${fmWin(s.fm)}`);
      const tx = d.querySelector('.tx'), fm = d.querySelector('.fm');
      const lines = [...tx.querySelectorAll('.tx__ln')], items = [...fm.querySelectorAll('[data-k]')];
      return { el: d, render(u) {
        appear(tx, u, 0, 30, 0.5);
        appear(fm, u, 0.3, 30, 0.5);
        lines.forEach((el, k) => el.classList.toggle('is-lit', (s.text.hl || []).some((h) => u >= h.at && u < (h.until ?? Infinity) && k >= h.from && k <= h.to)));
        items.forEach((el, k) => {
          const f = s.fm.files[k];
          if (f.at != null) { const p = out(seg(u, f.at, f.at + 0.4)); el.style.opacity = p; el.style.transform = `translateY(${(1 - p) * -40}px) scale(${0.8 + 0.2 * p})`; }
          el.classList.toggle('is-lit', f.at != null && u >= f.at);
          if (f.shift) el.style.transform = `translateY(${(1 - inOut(seg(u, f.shift.at, f.shift.at + 0.4))) * -f.shift.dy}px)`;
        });
      } };
    },

    qr(s) {
      const d = node(`
        <div class="qr-card"><div class="qr-card__qr"><img src="/assets/readme/qr.svg" alt=""></div><div class="qr-card__url">${esc(s.url)}</div></div>
        <div class="ph-at">${phone(`
          <div class="ph__cam"><div class="ph__cam-qr"><img src="/assets/readme/qr.svg" alt=""></div>
            <div class="ph__scan"><i></i><i></i><i></i><i></i></div>
            <div class="ph__pill">${ICON.link}<span>${esc(s.url)}</span></div></div>
          <div class="ph__browser">${browserBar(s.url)}<img class="ph__shot" src="/_out/phone-empty.png" alt=""></div>`)}</div>`);
      return { el: d, render(u) {
        fade(d.querySelector('.qr-card'), 0, 0.6, u, 30);
        fade(d.querySelector('.ph-at'), 0.2, 0.9, u, 40);
        // The QR drifts into the frame and is found.
        const qr = d.querySelector('.ph__cam-qr');
        const k = inOut(seg(u, 0.4, 1.5));
        qr.style.transform = `translate(${(1 - k) * 60}px, ${(1 - k) * -40}px) rotate(${(1 - k) * 9 - 3}deg) scale(${0.86 + 0.14 * k})`;
        const found = seg(u, 1.5, 1.8);
        const scan = d.querySelector('.ph__scan');
        scan.style.transform = `scale(${1.12 - 0.12 * out(found) + (found < 1 ? 0.02 * Math.sin(u * 7) : 0)})`;
        scan.classList.toggle('is-found', found >= 1);
        fade(d.querySelector('.ph__pill'), 1.9, 2.3, u, 24);
        // The browser opens.
        const open = inOut(seg(u, 3.0, 3.6));
        d.querySelector('.ph__browser').style.transform = `translateY(${(1 - open) * 100}%)`;
        tap(d, u, [[2.6, 180, 650]]);
      } };
    },

    install(s) {
      const d = node(`
        <ol class="steps">${s.steps.map((x) => `<li><span>${esc(x).replace(/⋮/g, '<span class="vdots"><i></i><i></i><i></i></span>')}</span></li>`).join('')}</ol>
        <div class="ph-at">${phone(`
          <div class="ph__browser is-open">${browserBar(s.url)}<img class="ph__shot" src="/_out/phone-app.png" alt=""></div>
          <div class="ph__dropdown">${s.menu.map((m, i) => `<div class="${i === s.installAt ? 'is-install' : ''}">${esc(m)}</div>`).join('')}</div>
          <div class="ph__sheet"><div class="ph__sheet-app"><img src="/assets/brand/vispectra-mark-192.png" alt=""><div><b>Vispectra</b><small>${esc(s.url)}</small></div></div>
            <div class="ph__sheet-btns"><span>${esc(s.cancel)}</span><span class="is-primary">${esc(s.install)}</span></div></div>
          <div class="ph__home"><div class="ph__grid">${Array.from({ length: 12 }, (_, i) => (i === 5
            ? '<div class="app-ic is-ours"><img src="/assets/brand/vispectra-mark-192.png" alt=""><span>Vispectra</span></div>'
            : `<div class="app-ic"><i style="background:${['#5B6B7A', '#3E7C74', '#7A6A9C', '#A0704F', '#4F6FA0', '#6F8A4C'][i % 6]}"></i><span></span></div>`)).join('')}</div></div>
          <div class="ph__toast">${ICON.plane}<span>${esc(s.airplane)}</span></div>
          <div class="ph__standalone"><img class="ph__shot" src="/_out/phone-app.png" alt=""><div class="ph__offline">${ICON.plane}<span>${esc(s.offline)}</span></div></div>`)}</div>`);
      // Where things are on the phone's screen (360 × 782).
      // The 6th icon of a 3-column grid: row 1, column 2 (60 px icons, 27 px apart; rows of 124 px).
      const ICON_AT = { x: 50 + 2 * 87 + 30, y: 120 + 1 * 124 + 30 };
      return { el: d, render(u) {
        fade(d.querySelector('.ph-at'), 0, 0.5, u, 30);
        const steps = [...d.querySelectorAll('.steps li')];
        [0.6, 1.9, 5.3].forEach((a, i) => {
          const on = seg(u, a, a + 0.4);
          steps[i].style.opacity = 0.28 + 0.72 * out(on);
          steps[i].classList.toggle('is-on', on > 0.5);
        });
        // ⋮ → the menu, "Install app" lit and chosen.
        const menu = d.querySelector('.ph__dropdown');
        const m = out(seg(u, 1.0, 1.25)) * (1 - seg(u, 2.45, 2.65));
        menu.style.opacity = m; menu.style.transform = `scale(${0.92 + 0.08 * m})`;
        menu.querySelector('.is-install').classList.toggle('is-lit', u >= 1.85);
        // The sheet: Install.
        const sh = inOut(seg(u, 2.6, 3.0)) * (1 - seg(u, 3.85, 4.15));
        d.querySelector('.ph__sheet').style.transform = `translateY(${(1 - sh) * 110}%)`;
        // The home screen, and the new icon.
        const home = d.querySelector('.ph__home');
        home.style.opacity = seg(u, 4.1, 4.5) * (1 - seg(u, 7.0, 7.1));
        const ours = d.querySelector('.is-ours');
        const pop = seg(u, 4.55, 5.0);
        ours.style.transform = `scale(${pop < 1 ? out(pop) * 1.12 - 0.12 * seg(u, 4.85, 5.0) : 1})`;
        ours.style.opacity = pop > 0 ? 1 : 0;
        // Airplane mode: the toast, the status bar.
        const toast = d.querySelector('.ph__toast');
        const tz = out(seg(u, 5.3, 5.6)) * (1 - seg(u, 6.5, 6.8));
        toast.style.opacity = tz; toast.style.transform = `translateY(${(1 - tz) * -30}px)`;
        d.querySelector('.ph__plane').style.display = u >= 5.45 ? 'inline-flex' : 'none';
        d.querySelector('.ph__net').style.display = u >= 5.45 ? 'none' : 'inline-flex';
        // The app opens from its icon, offline.
        const st = d.querySelector('.ph__standalone');
        const o = inOut(seg(u, 7.0, 7.5));
        st.style.opacity = o > 0 ? 1 : 0;
        st.style.transformOrigin = `${ICON_AT.x}px ${ICON_AT.y}px`;
        st.style.transform = `scale(${0.12 + 0.88 * o})`;
        st.style.borderRadius = `${(1 - o) * 60}px`;
        fade(d.querySelector('.ph__offline'), 7.8, 8.2, u, 16);
        tap(d, u, [[0.7, 340, 74], [1.85, 200, 92 + 8 + 52 * s.installAt + 26], [3.5, 290, 735], [6.6, ICON_AT.x, ICON_AT.y]]);
      } };
    },

    note(s) {
      const d = node(`<div class="note">
          <div class="note__left"><div class="note__stuck"><div class="spinner"></div><span>${esc(s.stuck)}</span></div>
            ${s.wait ? `<div class="note__wait">${esc(s.wait)}</div>` : ''}</div>
          <div class="note__arrow${s.wait ? ' note__arrow--rule' : ''}">${s.wait ? '' : '→'}</div>
          <div class="note__alts">${s.altsNote ? `<div class="note__altsnote">${esc(s.altsNote)}</div>` : ''}${s.alts.map((a) => `<span>${ICON.check}${esc(a)}</span>`).join('')}</div></div>`);
      return { el: d, render(u) {
        fade(d.querySelector('.note'), 0, 0.6, u, 30);
        d.querySelector('.spinner').style.transform = `rotate(${u * 300}deg)`;
        const stuck = d.querySelector('.note__stuck');
        // Stuck (crossed out) or only slow (it waits, with how long).
        if (!s.wait) stuck.classList.toggle('is-stale', u > 1.6);
        fade(d.querySelector('.note__wait'), 0.8, 1.3, u, 16);
        fade(d.querySelector('.note__altsnote'), 1.8, 2.2, u, 16);
        fade(d.querySelector('.note__arrow'), 1.6, 2.0, u);
        [...d.querySelectorAll('.note__alts span')].forEach((x, i) => fade(x, 2.0 + 0.3 * i, 2.5 + 0.3 * i, u, 20));
      } };
    },

    releases(s) {
      const d = node(`
        <div class="rel"><div class="rel__kicker">${esc(s.kicker)}</div><div class="rel__title">${esc(s.title)}</div>
          ${s.rows.map(([os, file, size]) => `<div class="rel__row"><span class="rel__os">${esc(os)}</span><span class="rel__file">${esc(file)}</span>
            <span class="rel__size">${esc(size)}</span><span class="rel__btn">${ICON.down}</span><i class="rel__bar"></i></div>`).join('')}</div>
        <div class="win"><div class="win__bar"><img src="/assets/brand/vispectra-mark-32.png" alt=""><span>Vispectra</span><i></i><i></i><i></i></div>
          <img class="win__shot" src="/_out/desktop-app.png" alt=""></div>`);
      return { el: d, render(u) {
        const rel = d.querySelector('.rel');
        const leave = seg(u, 4.3, 4.8);
        rel.style.opacity = out(seg(u, 0, 0.5)) * (1 - leave);
        rel.style.transform = `translateY(${(1 - out(seg(u, 0, 0.5))) * 30}px) scale(${1 - 0.04 * leave})`;
        [...d.querySelectorAll('.rel__row')].forEach((r, i) => fade(r, 0.3 + 0.15 * i, 0.8 + 0.15 * i, u, 18));
        const first = d.querySelector('.rel__row');
        first.classList.toggle('is-lit', u >= 2.2);
        const p = seg(u, 2.7, 3.6);
        first.querySelector('.rel__bar').style.transform = `scaleX(${p})`;
        first.querySelector('.rel__btn').innerHTML = p >= 1 ? ICON.check : ICON.down;
        first.querySelector('.rel__btn').classList.toggle('is-done', p >= 1);
        const win = d.querySelector('.win');
        const w = out(seg(u, 4.5, 5.2));
        win.style.opacity = w; win.style.transform = `translateY(${(1 - w) * 40}px) scale(${0.94 + 0.06 * w})`;
        // The click on the Windows download: a ring on its button.
        const rings = d.querySelector('.rel__ring') || d.appendChild(Object.assign(document.createElement('div'), { className: 'tap rel__ring' }));
        const rp = seg(u, 2.3, 2.95);
        rings.style.opacity = u >= 2.3 && u <= 3.0 ? 1 - rp : 0;
        const btn = first.querySelector('.rel__btn').getBoundingClientRect();
        rings.style.left = `${btn.left + btn.width / 2}px`; rings.style.top = `${btn.top + btn.height / 2}px`;
        rings.style.transform = `scale(${0.6 + 3 * out(rp)})`;
      } };
    },

    closing() {
      const d = node(`<svg class="closing" viewBox="0 0 900 420" width="1260" height="588" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <g class="c-line" stroke="#F4F5F2" stroke-width="6">
            <rect x="80" y="110" width="150" height="270" rx="26" pathLength="1"/><path d="M135 140h40" pathLength="1"/>
            <rect x="560" y="140" width="270" height="180" rx="12" pathLength="1"/><path d="M520 350h350l-30-30H550z" pathLength="1"/>
          </g>
          <g class="c-cloud" stroke="#E3B93A" stroke-width="7">
            <path d="M330 170a45 45 0 0 1 8-89 62 62 0 0 1 118-10 48 48 0 0 1 32 95z" pathLength="1"/>
            <path d="M318 40 500 200" pathLength="1"/>
          </g></svg>`);
      return { el: d, render(u) {
        [...d.querySelectorAll('.c-line > *')].forEach((p, i) => { p.style.strokeDasharray = 1; p.style.strokeDashoffset = 1 - inOut(seg(u, 0.1 + 0.12 * i, 0.9 + 0.12 * i)); });
        [...d.querySelectorAll('.c-cloud > *')].forEach((p, i) => { p.style.strokeDasharray = 1; p.style.strokeDashoffset = 1 - inOut(seg(u, 0.9 + 0.5 * i, 1.6 + 0.5 * i)); });
      } };
    },
  };

  // ── The tutorials' opening question and closing recap ──
  // hook:  the spectrum the tutorial is about (from the example file, lib/curve.mjs), drawn
  //        in, and the question the tutorial answers; marks: [{ x, label }] over its bands.
  // recap: what was done, ticked one by one, and the example file to try it with.
  BUILD.hook = (s) => {
    const X0 = 150, X1 = 1770, Y0 = 590, Y1 = 930; // the plot's box on the frame
    const xs = s.curve.map((p) => p[0]), lo = Math.min(...xs), hi = Math.max(...xs);
    const flip = !!s.flipX; // IR: high wavenumbers on the left
    const mx = (x) => X0 + ((flip ? hi - x : x - lo) / (hi - lo)) * (X1 - X0);
    const my = (y) => Y1 - y * (Y1 - Y0);
    const pathOf = (c) => c.map((p, i) => `${i ? 'L' : 'M'}${mx(p[0]).toFixed(1)},${my(p[1]).toFixed(1)}`).join('');
    const d = pathOf(s.curve);
    // More curves (a series): drawn under the main one, fainter.
    const more = (s.curves || []).map((c, i) => `<path class="hk__curve hk__curve--more" style="opacity:${(0.25 + 0.6 * (i + 1) / ((s.curves.length || 1) + 1)).toFixed(2)}" d="${pathOf(c)}" pathLength="1"/>`).join('');
    const ticks = (s.xticks || []).map((x) => `<g><line x1="${mx(x)}" y1="${Y1 + 8}" x2="${mx(x)}" y2="${Y1 + 20}"/><text x="${mx(x)}" y="${Y1 + 54}">${esc(x)}</text></g>`).join('');
    const marks = (s.marks || []).map((m) => {
      const yTop = my(Math.max(...s.curve.filter((p) => Math.abs(p[0] - m.x) <= (hi - lo) / 120).map((p) => p[1]), 0));
      return `<g class="hk__mark"><line x1="${mx(m.x)}" y1="${yTop - 14}" x2="${mx(m.x)}" y2="${Math.min(yTop - 14, Y0 - 10) - 40}" stroke-dasharray="6 8"/>
        <g transform="translate(${mx(m.x)} ${Math.min(yTop - 14, Y0 - 10) - 70})"><circle r="27"/><text y="11">${esc(m.label ?? '?')}</text></g></g>`;
    }).join('');
    const el = node(`<div class="hk"><div class="hk__kicker">${esc(s.kicker)}</div><div class="hk__q">${esc(s.q)}</div><div class="hk__sub">${esc(s.sub || '')}</div>
      <svg class="hk__plot" viewBox="0 0 1920 1080" width="1920" height="1080">
        <line class="hk__axis" x1="${X0}" y1="${Y1 + 8}" x2="${X1}" y2="${Y1 + 8}"/><g class="hk__ticks">${ticks}</g>
        <text class="hk__xlab" x="${(X0 + X1) / 2}" y="${Y1 + 104}">${esc(s.xlabel || '')}</text>
        ${more}<path class="hk__curve" d="${d}" pathLength="1"/>${marks}</svg>${s.source ? `<div class="hk__src">${esc(s.source)}</div>` : ''}</div>`);
    return { el, render(u) {
      fade(el.querySelector('.hk__kicker'), 0.1, 0.6, u, 14);
      fade(el.querySelector('.hk__q'), 0.3, 0.9, u, 24);
      fade(el.querySelector('.hk__sub'), 0.8, 1.4, u, 14);
      [...el.querySelectorAll('.hk__curve')].forEach((c) => { c.style.strokeDasharray = 1; c.style.strokeDashoffset = 1 - inOut(seg(u, 0.2, 2.2)); });
      const src = el.querySelector('.hk__src'); if (src) fade(src, 1.6, 2.2, u, 8);
      el.querySelector('.hk__axis').style.opacity = out(seg(u, 0, 0.6));
      el.querySelector('.hk__ticks').style.opacity = el.querySelector('.hk__xlab').style.opacity = out(seg(u, 0.4, 1.0));
      [...el.querySelectorAll('.hk__mark')].forEach((m, i) => {
        const p = out(seg(u, 2.0 + 0.22 * i, 2.5 + 0.22 * i));
        m.style.opacity = p; m.style.transform = `translateY(${(1 - p) * -16}px)`;
      });
    } };
  };
  // ── The cases: comparisons, trends and the words for the paper ──
  // bars:   one value per method (or choice), with its ± as a whisker, on a zoomed axis
  //         [lo, hi]: how far apart the choices are next to how small each ± looks.
  //         spec: kicker, title, sub, unit, range [lo, hi], ticks, digits, bars: [{ label, value, err, tone: bad|good|plain, tag }],
  //         spread: { a, b, label } (a bracket between two bars), foot.
  // trend:  points (with error bars) against a variable, one or two panels side by side.
  //         spec: kicker, title, panels: [{ xlabel, ylabel, points: [[x, y, err]], xr, yr, xticks, yticks, tone }], foot.
  // report: the sentence for the paper, typed in; the numbers in gold ([[…]] in the text).
  //         spec: kicker, title, paras: ['…[[2.96 ± 0.04 eV]]…'], note.
  const fmt = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : '—');
  BUILD.bars = (s) => {
    const X0 = 560, X1 = 1540, top = 330, rowH = Math.min(150, 440 / Math.max(1, s.bars.length));
    const [lo, hi] = s.range;
    const mx = (v) => X0 + ((v - lo) / (hi - lo)) * (X1 - X0);
    const d = s.digits ?? 2;
    const rows = s.bars.map((b, i) => {
      const y = top + i * rowH + rowH / 2;
      const err = Number.isFinite(b.err) && b.err > 0 ? `<g class="br__err"><line x1="${mx(b.value - b.err)}" y1="${y}" x2="${mx(b.value + b.err)}" y2="${y}"/>
        <line x1="${mx(b.value - b.err)}" y1="${y - 16}" x2="${mx(b.value - b.err)}" y2="${y + 16}"/><line x1="${mx(b.value + b.err)}" y1="${y - 16}" x2="${mx(b.value + b.err)}" y2="${y + 16}"/></g>` : '';
      return `<g class="br__row br__row--${b.tone || 'plain'}" data-v="${mx(b.value)}">
        <text class="br__label" x="${X0 - 36}" y="${y + 12}">${esc(b.label)}</text>
        ${b.tag ? `<text class="br__tag" x="${X0 - 36}" y="${y + 46}">${esc(b.tag)}</text>` : ''}
        <rect class="br__bar" x="${X0}" y="${y - rowH * 0.28}" height="${rowH * 0.56}" width="${mx(b.value) - X0}" rx="8"/>
        ${err}<text class="br__val" x="${mx(b.value + (Number.isFinite(b.err) ? b.err : 0)) + 24}" y="${y + 13}">${esc(fmt(b.value, d))}${Number.isFinite(b.err) && b.err > 0 ? ` ± ${esc(fmt(b.err, b.errDigits ?? d))}` : ''}${s.unit ? ` ${esc(s.unit)}` : ''}</text></g>`;
    }).join('');
    const yb = top + rowH * s.bars.length;
    const ticks = (s.ticks || []).map((t) => `<g><line x1="${mx(t)}" y1="${top - 14}" x2="${mx(t)}" y2="${yb + 8}"/><text x="${mx(t)}" y="${top - 26}">${esc(fmt(t, s.tickDigits ?? d))}</text></g>`).join('');
    // The spread: a bracket on the axis under the bars, from the lowest value to the highest.
    let spread = '';
    if (s.spread) {
      const xa_ = mx(Math.min(s.bars[s.spread.a].value, s.bars[s.spread.b].value)), xb_ = mx(Math.max(s.bars[s.spread.a].value, s.bars[s.spread.b].value));
      spread = `<g class="br__spread"><path d="M${xa_} ${yb + 14} V${yb + 40} H${xb_} V${yb + 14}" pathLength="1"/>
        <text x="${(xa_ + xb_) / 2}" y="${yb + 88}">${esc(s.spread.label)}</text></g>`;
    }
    const el = node(`<div class="br"><div class="hk__kicker">${esc(s.kicker)}</div><div class="br__title">${esc(s.title)}</div>
      ${s.sub ? `<div class="br__sub">${esc(s.sub)}</div>` : ''}
      <svg class="hk__plot" viewBox="0 0 1920 1080" width="1920" height="1080"><g class="br__ticks">${ticks}</g>${rows}${spread}</svg>
      ${s.foot ? `<div class="br__foot">${esc(s.foot)}</div>` : ''}</div>`);
    return { el, render(u) {
      fade(el.querySelector('.hk__kicker'), 0.1, 0.6, u, 14);
      fade(el.querySelector('.br__title'), 0.25, 0.85, u, 20);
      const sub = el.querySelector('.br__sub'); if (sub) fade(sub, 0.6, 1.2, u, 12);
      el.querySelector('.br__ticks').style.opacity = out(seg(u, 0.6, 1.2));
      const rows_ = [...el.querySelectorAll('.br__row')];
      rows_.forEach((r, i) => {
        const a = 1.0 + 0.55 * i, p = inOut(seg(u, a, a + 0.8));
        r.style.opacity = out(seg(u, a - 0.2, a + 0.2));
        const bar = r.querySelector('.br__bar'), w = Number(r.dataset.v) - X0;
        bar.setAttribute('width', Math.max(0, w * p));
        const e = r.querySelector('.br__err'); if (e) e.style.opacity = out(seg(u, a + 0.7, a + 1.0));
        r.querySelector('.br__val').style.opacity = out(seg(u, a + 0.6, a + 1.0));
      });
      const sp = el.querySelector('.br__spread');
      if (sp) {
        const a = 1.0 + 0.55 * rows_.length + 0.6;
        const path = sp.querySelector('path'); path.style.strokeDasharray = 1; path.style.strokeDashoffset = 1 - inOut(seg(u, a, a + 0.8));
        sp.querySelector('text').style.opacity = out(seg(u, a + 0.6, a + 1.0));
      }
      const f = el.querySelector('.br__foot'); if (f) fade(f, 1.0 + 0.55 * rows_.length + 1.4, 1.0 + 0.55 * rows_.length + 2.0, u, 14);
    } };
  };
  BUILD.trend = (s) => {
    const n = s.panels.length, W = n === 1 ? 1500 : 760, gapX = 120, X00 = n === 1 ? 250 : 150, Y0 = 340, Y1 = 790;
    const panels = s.panels.map((pn, k) => {
      const x0 = X00 + k * (W + gapX), x1 = x0 + W - 80;
      const [xa, xb] = pn.xr, [ya, yb] = pn.yr;
      const mx = (v) => x0 + ((v - xa) / (xb - xa)) * (x1 - x0), my = (v) => Y1 - ((v - ya) / (yb - ya)) * (Y1 - Y0);
      const pts = pn.points.map(([x, y, e], i) => `<g class="tr__pt" data-i="${i}">${Number.isFinite(e) && e > 0 ? `<line x1="${mx(x)}" y1="${my(y - e)}" x2="${mx(x)}" y2="${my(y + e)}"/>` : ''}<circle cx="${mx(x)}" cy="${my(y)}" r="9"/></g>`).join('');
      const line = pn.points.map(([x, y], i) => `${i ? 'L' : 'M'}${mx(x).toFixed(1)},${my(y).toFixed(1)}`).join('');
      const xt = (pn.xticks || []).map((t) => `<g><line x1="${mx(t)}" y1="${Y1 + 8}" x2="${mx(t)}" y2="${Y1 + 18}"/><text x="${mx(t)}" y="${Y1 + 50}">${esc(t)}</text></g>`).join('');
      const yt = (pn.yticks || []).map((t) => `<g><line x1="${x0 - 18}" y1="${my(t)}" x2="${x0 - 8}" y2="${my(t)}"/><text class="tr__yt" x="${x0 - 28}" y="${my(t) + 8}">${esc(t)}</text></g>`).join('');
      return `<g class="tr__panel tr__panel--${pn.tone || 'gold'}"><line class="hk__axis" x1="${x0 - 8}" y1="${Y1 + 8}" x2="${x1}" y2="${Y1 + 8}"/><line class="hk__axis" x1="${x0 - 8}" y1="${Y0 - 20}" x2="${x0 - 8}" y2="${Y1 + 8}"/>
        <g class="hk__ticks">${xt}${yt}</g><text class="hk__xlab" x="${(x0 + x1) / 2}" y="${Y1 + 92}">${esc(pn.xlabel)}</text>
        <text class="tr__ylab" x="${x0 - 8}" y="${Y0 - 44}">${esc(pn.ylabel)}</text>
        <path class="tr__line" d="${line}" pathLength="1"/>${pts}</g>`;
    }).join('');
    const el = node(`<div class="br"><div class="hk__kicker">${esc(s.kicker)}</div><div class="br__title">${esc(s.title)}</div>
      <svg class="hk__plot" viewBox="0 0 1920 1080" width="1920" height="1080">${panels}</svg>${s.foot ? `<div class="br__foot">${esc(s.foot)}</div>` : ''}</div>`);
    return { el, render(u) {
      fade(el.querySelector('.hk__kicker'), 0.1, 0.6, u, 14);
      fade(el.querySelector('.br__title'), 0.25, 0.85, u, 20);
      [...el.querySelectorAll('.tr__panel')].forEach((pn, k) => {
        const a = 0.8 + 1.2 * k;
        pn.querySelectorAll('.hk__axis, .hk__ticks, .hk__xlab, .tr__ylab').forEach((q) => { q.style.opacity = out(seg(u, a, a + 0.5)); });
        const pts = [...pn.querySelectorAll('.tr__pt')];
        pts.forEach((p, i) => { const b = a + 0.4 + (1.6 * i) / Math.max(1, pts.length); const q = out(seg(u, b, b + 0.3)); p.style.opacity = q; });
        const l = pn.querySelector('.tr__line'); l.style.strokeDasharray = 1; l.style.strokeDashoffset = 1 - inOut(seg(u, a + 0.4, a + 2.0));
      });
      const f = el.querySelector('.br__foot'); if (f) fade(f, 0.8 + 1.2 * s.panels.length + 1.0, 0.8 + 1.2 * s.panels.length + 1.6, u, 14);
    } };
  };
  BUILD.report = (s) => {
    // [[…]] marks a number: gold. The text is typed in, a few dozen characters a second.
    const parts = s.paras.map((p) => p.split(/(\[\[.*?\]\])/).filter(Boolean).map((t) => (t.startsWith('[[') ? { t: t.slice(2, -2), hi: true } : { t, hi: false })));
    const total = parts.flat().reduce((n, q) => n + q.t.length, 0);
    const el = node(`<div class="rp"><div class="hk__kicker">${esc(s.kicker)}</div><div class="br__title">${esc(s.title)}</div>
      <div class="rp__paper">${parts.map((p) => `<p>${p.map((q) => `<span class="${q.hi ? 'rp__hi' : ''}" data-t="${esc(q.t)}"></span>`).join('')}</p>`).join('')}<span class="rp__caret"></span></div>
      ${s.note ? `<div class="br__foot">${esc(s.note)}</div>` : ''}</div>`);
    const spans = [...el.querySelectorAll('.rp__paper span[data-t]')];
    const CPS = s.cps ?? 45;
    return { el, render(u) {
      fade(el.querySelector('.hk__kicker'), 0.1, 0.6, u, 14);
      fade(el.querySelector('.br__title'), 0.25, 0.85, u, 20);
      fade(el.querySelector('.rp__paper'), 0.6, 1.1, u, 24);
      let left = Math.max(0, Math.floor((u - 1.2) * CPS));
      let last = null;
      for (const sp of spans) {
        const t = sp.dataset.t, k = Math.min(t.length, left);
        sp.textContent = t.slice(0, k); left -= k;
        if (k > 0) last = sp;
      }
      const caret = el.querySelector('.rp__caret');
      caret.style.opacity = (u - 1.2) * CPS < total ? 1 : (Math.floor(u * 2) % 2 ? 0.9 : 0);
      if (last) last.after(caret);
      const f = el.querySelector('.br__foot'); if (f) fade(f, 1.2 + total / CPS + 0.4, 1.2 + total / CPS + 1.0, u, 14);
    } };
  };

  // plot:   a chart that tells a step of the reasoning: curves and dots, straight lines (fits),
  //         marks on the x axis and spans, each appearing at its own time (at, s).
  //         spec: kicker, title, xr, yr, xticks, yticks, xlabel, ylabel, digits,
  //         series: [{ pts, kind: line|dots, tone: gold|chalk|red|muted, at, label, lx, ly }],
  //         marks: [{ x, label, tone, at }], spans: [{ a, b, tone, label, at }], foot, footAt.
  BUILD.plot = (s) => {
    const X0 = 230, X1 = 1700, Y0 = 330, Y1 = 790;
    const [xa, xb] = s.xr, [ya, yb] = s.yr;
    const mx = (v) => X0 + ((v - xa) / (xb - xa)) * (X1 - X0), my = (v) => Y1 - ((v - ya) / (yb - ya)) * (Y1 - Y0);
    const clipY = (v) => Math.min(Y1 + 6, Math.max(Y0 - 30, v));
    const xt = (s.xticks || []).map((t) => `<g><line x1="${mx(t)}" y1="${Y1 + 8}" x2="${mx(t)}" y2="${Y1 + 20}"/><text x="${mx(t)}" y="${Y1 + 54}">${esc(t)}</text></g>`).join('');
    const yt = (s.yticks || []).map((t) => `<g><line x1="${X0 - 20}" y1="${my(t)}" x2="${X0 - 8}" y2="${my(t)}"/><text class="tr__yt" x="${X0 - 30}" y="${my(t) + 8}">${esc(t)}</text></g>`).join('');
    const spans = (s.spans || []).map((sp) => `<g class="pl__span pl__span--${sp.tone || 'gold'}" data-at="${sp.at ?? 0}"><rect x="${mx(sp.a)}" y="${Y0 - 20}" width="${mx(sp.b) - mx(sp.a)}" height="${Y1 - Y0 + 28}"/>
      ${sp.label ? `<text x="${(mx(sp.a) + mx(sp.b)) / 2}" y="${Y0 - 34}">${esc(sp.label)}</text>` : ''}</g>`).join('');
    const series = (s.series || []).map((sr) => {
      const pts = sr.pts.filter(([x, y]) => x >= xa && x <= xb && Number.isFinite(y));
      const body = sr.kind === 'dots'
        ? pts.map(([x, y]) => `<circle cx="${mx(x)}" cy="${clipY(my(y))}" r="${sr.r ?? 8}"/>`).join('')
        : `<path d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${mx(x).toFixed(1)},${clipY(my(y)).toFixed(1)}`).join('')}"${sr.dash ? '' : ' pathLength="1"'}/>`;
      const lab = sr.label ? `<text class="pl__lab" x="${mx(sr.lx ?? pts.at(-1)[0])}" y="${my(sr.ly ?? pts.at(-1)[1]) - 18}">${esc(sr.label)}</text>` : '';
      return `<g class="pl__s pl__s--${sr.kind || 'line'} pl__s--${sr.tone || 'gold'}${sr.dash ? ' pl__s--dash' : ''}" data-at="${sr.at ?? 0}" style="--w:${sr.width ?? 4}">${body}${lab}</g>`;
    }).join('');
    const marks = (s.marks || []).map((m) => `<g class="pl__mark pl__mark--${m.tone || 'gold'}" data-at="${m.at ?? 0}"><circle cx="${mx(m.x)}" cy="${Y1 + 8}" r="11"/>
      <line x1="${mx(m.x)}" y1="${Y1 + 8}" x2="${mx(m.x)}" y2="${Y1 - (m.h ?? 70)}"/><text x="${mx(m.x) + (m.dx ?? 0)}" y="${Y1 - (m.h ?? 70) - 16}">${esc(m.label)}</text></g>`).join('');
    const el = node(`<div class="br"><div class="hk__kicker">${esc(s.kicker)}</div><div class="br__title">${esc(s.title)}</div>
      <svg class="hk__plot" viewBox="0 0 1920 1080" width="1920" height="1080"><g class="pl__frame">
        <line class="hk__axis" x1="${X0 - 8}" y1="${Y1 + 8}" x2="${X1}" y2="${Y1 + 8}"/><line class="hk__axis" x1="${X0 - 8}" y1="${Y0 - 20}" x2="${X0 - 8}" y2="${Y1 + 8}"/>
        <g class="hk__ticks">${xt}${yt}</g><text class="hk__xlab" x="${(X0 + X1) / 2}" y="${Y1 + 96}">${esc(s.xlabel || '')}</text>
        <text class="tr__ylab" x="${X0 - 8}" y="${Y0 - 50}">${esc(s.ylabel || '')}</text></g>${spans}${series}${marks}</svg>
      ${s.foot ? `<div class="br__foot pl__foot">${esc(s.foot)}</div>` : ''}</div>`);
    return { el, render(u) {
      fade(el.querySelector('.hk__kicker'), 0.1, 0.6, u, 14);
      fade(el.querySelector('.br__title'), 0.25, 0.85, u, 20);
      el.querySelector('.pl__frame').style.opacity = out(seg(u, 0.4, 1.0));
      el.querySelectorAll('.pl__span').forEach((g) => { const a = Number(g.dataset.at); g.style.opacity = out(seg(u, a, a + 0.5)); });
      el.querySelectorAll('.pl__s').forEach((g) => {
        const a = Number(g.dataset.at);
        const path = g.querySelector('path');
        if (path) { if (!g.classList.contains('pl__s--dash')) path.style.strokeDasharray = 1; if (!g.classList.contains('pl__s--dash')) path.style.strokeDashoffset = 1 - inOut(seg(u, a, a + 1.2)); g.style.opacity = g.classList.contains('pl__s--dash') ? out(seg(u, a, a + 0.6)) : out(seg(u, a, a + 0.15)); }
        else { const c = [...g.querySelectorAll('circle')]; c.forEach((q, i) => { q.style.opacity = out(seg(u, a + (0.8 * i) / c.length, a + (0.8 * i) / c.length + 0.2)); }); g.style.opacity = 1; }
        const lab = g.querySelector('.pl__lab'); if (lab) lab.style.opacity = out(seg(u, a + 0.9, a + 1.3));
      });
      el.querySelectorAll('.pl__mark').forEach((g) => { const a = Number(g.dataset.at); const q = out(seg(u, a, a + 0.5)); g.style.opacity = q; g.style.transform = `translateY(${(1 - q) * 16}px)`; });
      const f = el.querySelector('.pl__foot'); if (f) fade(f, s.footAt ?? 3, (s.footAt ?? 3) + 0.6, u, 14);
    } };
  };

  // page:   a journal page at its real scale (a column of 8.5 cm): figure `a` (made for the
  //         screen, `a.cm` wide) shrinks into the first column, figure `b` (made at the
  //         column's size) fills the second; each with callouts [{ text, tone, y }] (y: 0–1
  //         down the figure). spec: kicker, title, a: { src, aspect, cm, label, notes },
  //         b: { src, aspect, label, notes }, foot.
  BUILD.page = (s) => {
    const PX = 62;                                  // px per cm on the frame
    const P0 = 300, top = 300;                       // the page's left edge and top
    const col = 8.5 * PX, c1 = P0 + 1.75 * PX, c2 = P0 + 10.75 * PX, W = 21 * PX;
    const lines = (x, y0, y1) => Array.from({ length: Math.max(0, Math.floor((y1 - y0) / 17)) }, (_, i) =>
      `<rect class="pg__ln" x="${x}" y="${y0 + i * 17}" width="${col * (i % 7 === 6 ? 0.6 : 1)}" height="7" rx="2"/>`).join('');
    const ha = col / s.a.aspect, hb = col / s.b.aspect;
    const fy = top + 150;                            // where the figures sit on the page
    const note = (n, x, y, h, side) => `<g class="pg__note pg__note--${n.tone || 'red'}" data-at="${n.at ?? 0}">
      <line x1="${side < 0 ? x - 8 : x + col + 8}" y1="${y + n.y * h}" x2="${side < 0 ? x - 124 : x + col + 124}" y2="${y + n.y * h}"/>
      <text x="${side < 0 ? x - 134 : x + col + 134}" y="${y + n.y * h + 11}" text-anchor="${side < 0 ? 'end' : 'start'}">${esc(n.text)}</text></g>`;
    const el = node(`<div class="br pg"><div class="hk__kicker">${esc(s.kicker)}</div><div class="br__title">${esc(s.title)}</div>
      <div class="pg__paper" style="left:${P0}px;top:${top}px;width:${W}px"></div>
      <svg class="hk__plot" viewBox="0 0 1920 1080" width="1920" height="1080">
        <g class="pg__text">${lines(c1, top + 60, fy - 30)}${lines(c1, fy + ha + 44, top + 530)}${lines(c2, top + 60, fy - 30)}${lines(c2, fy + hb + 44, top + 530)}</g>
        <text class="pg__cap pg__cap--a" x="${c1}" y="${fy + ha + 30}">${esc(s.a.label)}</text>
        <text class="pg__cap pg__cap--b" x="${c2}" y="${fy + hb + 30}">${esc(s.b.label)}</text>
        ${(s.a.notes || []).map((n) => note(n, c1, fy, ha, -1)).join('')}${(s.b.notes || []).map((n) => note(n, c2, fy, hb, 1)).join('')}
      </svg>
      <img class="pg__fig pg__fig--a" src="${s.a.src}" alt=""><img class="pg__fig pg__fig--b" src="${s.b.src}" alt="">
      ${s.foot ? `<div class="br__foot">${esc(s.foot)}</div>` : ''}</div>`);
    const A = el.querySelector('.pg__fig--a'), B = el.querySelector('.pg__fig--b');
    // Figure a starts as the screen shows it (its own width, centred) and shrinks into column 1.
    const big = Math.min(1500, s.a.cm * PX * 1.0), bigH = big / s.a.aspect;
    return { el, render(u) {
      fade(el.querySelector('.hk__kicker'), 0.1, 0.6, u, 14);
      fade(el.querySelector('.br__title'), 0.25, 0.85, u, 20);
      const paper = out(seg(u, 1.6, 2.4));
      el.querySelector('.pg__paper').style.opacity = paper;
      el.querySelector('.pg__text').style.opacity = paper;
      const k = inOut(seg(u, 1.8, 3.2));
      const w = big + (col - big) * k, x = (960 - big / 2) + (c1 - (960 - big / 2)) * k, y = (300 + (560 - bigH) / 2) + (fy - (300 + (560 - bigH) / 2)) * k;
      Object.assign(A.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, opacity: out(seg(u, 0.4, 1.0)) });
      Object.assign(B.style, { left: `${c2}px`, top: `${fy}px`, width: `${col}px`, opacity: out(seg(u, 5.6, 6.3)), transform: `translateY(${(1 - out(seg(u, 5.6, 6.3))) * 24}px)` });
      el.querySelector('.pg__cap--a').style.opacity = out(seg(u, 3.2, 3.7));
      el.querySelector('.pg__cap--b').style.opacity = out(seg(u, 6.2, 6.7));
      el.querySelectorAll('.pg__note').forEach((n) => { const a = Number(n.dataset.at); const q = out(seg(u, a, a + 0.5)); n.style.opacity = q; });
      const f = el.querySelector('.br__foot'); if (f) fade(f, 8.6, 9.2, u, 14);
    } };
  };
  BUILD.recap = (s) => {
    const el = node(`<div class="rc"><div class="rc__kicker">${esc(s.kicker)}</div>
      <ol class="rc__items">${s.items.map((x) => `<li><span class="rc__ok">${ICON.check}</span><span>${esc(x)}</span></li>`).join('')}</ol>
      ${s.file ? `<div class="rc__try"><div class="rc__label">${esc(s.tryLabel)}</div><div class="rc__file">${esc(s.file)}</div></div>` : ''}</div>`);
    return { el, render(u) {
      fade(el.querySelector('.rc__kicker'), 0.1, 0.6, u, 14);
      const items = [...el.querySelectorAll('.rc__items li')];
      items.forEach((li, i) => {
        const p = out(seg(u, 0.5 + 0.45 * i, 1.0 + 0.45 * i));
        li.style.opacity = p; li.style.transform = `translateX(${(1 - p) * -30}px)`;
        li.querySelector('.rc__ok').style.transform = `scale(${0.4 + 0.6 * out(seg(u, 0.75 + 0.45 * i, 1.15 + 0.45 * i))})`;
      });
      const t = el.querySelector('.rc__try');
      if (t) fade(t, 0.9 + 0.45 * items.length, 1.5 + 0.45 * items.length, u, 20);
    } };
  };

  return {
    setup(spec, el) {
      layer = el;
      S0 = spec.rec.t0;
      layer.replaceChildren();
      scenes = [];
      const draws = spec.events.filter((e) => e.type === 'draw');
      draws.forEach((e, i) => {
        const t1 = draws[i + 1]?.t ?? Infinity;
        if (!e.kind) { scenes.push({ t0: e.t, t1, none: true }); return; }
        const sc = BUILD[e.kind](e.spec || {});
        sc.el.style.opacity = 0;
        layer.append(sc.el);
        scenes.push({ t0: e.t, t1, ...sc });
      });
    },
    /** Draws the scenes on at recording time rt; returns how much the layer covers the app (0–1). */
    render(rt) {
      let cover = 0;
      for (const sc of scenes) {
        // A scene that opens the recording is there from its first frame.
        const a = (sc.t0 <= S0 + 0.8 ? 1 : seg(rt, sc.t0, sc.t0 + FADE)) * (Number.isFinite(sc.t1) ? 1 - seg(rt, sc.t1, sc.t1 + FADE) : 1);
        if (sc.none) continue;
        sc.el.style.opacity = a;
        sc.el.hidden = a <= 0;
        if (a > 0) { sc.render(rt - sc.t0); cover = Math.max(cover, a); }
      }
      return cover;
    },
  };
})();
