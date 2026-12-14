#!/usr/bin/env node
// ============================================================
// TOOLS — THE README'S PICTURES (assets/readme/)
// ============================================================
// Makes, from the project's own material, what the READMEs show:
//   hero.svg          the mark come alive: loose points pass the gold slit
//                     and leave as a clean spectrum (CSS animation; still,
//                     it is the logo, also with reduced motion)
//   qr.svg            the QR of the published app (assets/vendor/qrcode.js,
//                     as the app draws it)
//   tour-<lang>.webp  a walk through the app, from the guide's screenshots
//                     (docs/img/<lang>/, made by tools/docs/shots.mjs)
//
//   node tools/readme/build.mjs          everything
//   node tools/readme/build.mjs --only hero
//
// Needs ImageMagick 7 (magick) for the tours. A developer tool: the app
// does not use it.
// ============================================================
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { qrSvg, PUBLIC_URL } from '../../src/services/qr.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'assets/readme');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '';
const want = (name) => !only || name.startsWith(only);
fs.mkdirSync(OUT, { recursive: true });

const SHELL = '#14202B', CHALK = '#F4F5F2', GOLD = '#E3B93A', MUTED = '#9AA6B2';
const f1 = (v) => Math.round(v * 10) / 10;

// ── hero.svg ──
function hero() {
  const W = 1000, H = 320;
  // The scene: points on the left, the slit, the spectrum on the right.
  const slit = { x: 300, y: 64, w: 11, h: 200 };
  // A methylene-blue-like UV-Vis spectrum, 230–800 nm, drawn on 340–640 px.
  const bands = [[246, 0.30, 11], [292, 0.55, 13], [380, 0.04, 25], [610, 0.36, 24], [664, 1.0, 17]];
  const A = (nm) => bands.reduce((s, [c, h, w]) => s + h * Math.exp(-0.5 * ((nm - c) / w) ** 2), 0.02);
  const X = (nm) => 340 + ((nm - 230) / (800 - 230)) * 300;
  const Y = (a) => 262 - a * 180;
  const pts = [];
  for (let nm = 230; nm <= 800; nm += 3) pts.push(`${f1(X(nm))},${f1(Y(A(nm)))}`);
  const peak = { x: f1(X(664)), y: f1(Y(A(664))) };
  // Points scattered as in a messy file; each one flies to its own place in the slit.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dots = Array.from({ length: 16 }, (_, i) => {
    const cx = 52 + rnd() * 196, cy = 78 + rnd() * 176;
    const ty = slit.y + 18 + rnd() * (slit.h - 36);
    return `<circle class="dot" cx="${f1(cx)}" cy="${f1(cy)}" r="5.5" style="--dx:${f1(slit.x + 5 - cx)}px;--dy:${f1(ty - cy)}px;animation-delay:${f1(i * 0.09)}s"/>`;
  }).join('\n    ');
  const word = fs.readFileSync(path.join(ROOT, 'assets/brand/vispectra-logo-paths-dark.svg'), 'utf8').match(/id="name">\s*<path\s+d="([^"]+)"/)[1];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
  <title id="t">Vispectra</title>
  <desc id="d">Loose data points pass through a gold slit and come out as a clean spectrum: Vispectra reads any instrument file and makes the figure.</desc>
  <style>
    .dot { fill: ${CHALK}; animation: flow 8s ease-in-out infinite both; transform-box: fill-box; }
    .curve { fill: none; stroke: ${CHALK}; stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round;
             stroke-dasharray: 1; animation: draw 8s ease-in-out infinite; }
    .glow { fill: ${GOLD}; opacity: 0; filter: blur(9px); animation: glow 8s ease-in-out infinite; }
    .mark { animation: mark 8s ease-in-out infinite; }
    @keyframes flow {
      0% { transform: translate(0, 0); opacity: 0; }
      7% { opacity: 1; }
      34% { transform: translate(0, 0); opacity: 1; }
      58% { transform: translate(var(--dx), var(--dy)); opacity: 1; }
      62%, 100% { transform: translate(var(--dx), var(--dy)); opacity: 0; }
    }
    @keyframes draw {
      0%, 54% { stroke-dashoffset: 1; opacity: 1; }
      80%, 93% { stroke-dashoffset: 0; opacity: 1; }
      100% { stroke-dashoffset: 0; opacity: 0; }
    }
    @keyframes glow { 0%, 46% { opacity: 0; } 58% { opacity: .55; } 72%, 100% { opacity: 0; } }
    @keyframes mark { 0%, 78% { opacity: 0; } 84%, 93% { opacity: 1; } 100% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .dot, .curve, .glow, .mark { animation: none; } }
  </style>
  <rect width="${W}" height="${H}" rx="22" fill="${SHELL}"/>
  <g>
    ${dots}
  </g>
  <rect class="glow" x="${slit.x - 8}" y="${slit.y}" width="${slit.w + 16}" height="${slit.h}" rx="6"/>
  <rect x="${slit.x}" y="${slit.y}" width="${slit.w}" height="${slit.h}" fill="${GOLD}"/>
  <path d="M340,263 H642" stroke="${MUTED}" stroke-opacity=".35" stroke-width="1.5"/>
  <polyline class="curve" pathLength="1" points="${pts.join(' ')}"/>
  <g class="mark">
    <circle cx="${peak.x}" cy="${peak.y}" r="5" fill="${GOLD}"/>
    <text x="${peak.x + 12}" y="${peak.y + 5}" fill="${GOLD}" font-family="Archivo, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="16" font-weight="700">664 nm</text>
  </g>
  <g transform="translate(${f1(662 - 153 * 0.76)} ${f1(116 - 37 * 0.76)}) scale(0.76)">
    <path d="${word}" fill="${CHALK}"/>
  </g>
  <text x="664" y="208" fill="${MUTED}" font-family="Archivo, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="15.5" font-weight="600" letter-spacing="0.6">UV-Vis · IR · Raman · XRD · XPS · PL</text>
  <rect x="664" y="230" width="56" height="4" rx="2" fill="${GOLD}"/>
</svg>
`;
}

// ── qr.svg ──
function qr() {
  const ctx = { window: {} };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/vendor/qrcode.js'), 'utf8'), ctx);
  return qrSvg(ctx.qrcode, PUBLIC_URL, { level: 'Q', margin: 3 }).replace('<svg ', `<svg aria-label="QR: ${PUBLIC_URL}" `);
}

// ── tour-<lang>.webp ──
const SCENES = ['app-empty', 'app-analysis', 'raman-analysis', 'kinetics-figure', 'figure-structures', 'tpl-article', 'tpl-poster30', 'guide'];
function tour(lang) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-tour-'));
  const W = 1000, H = 625, HOLD = 220, STEP = 7, FADES = 4;
  try {
    const frames = SCENES.map((name, i) => {
      const src = path.join(ROOT, `docs/img/${lang}/${name}.webp`);
      const out = path.join(tmp, `s${i}.png`);
      execFileSync('magick', [src, '-resize', `${W}x${H}`, '-background', CHALK, '-gravity', 'center', '-extent', `${W}x${H}`, out]);
      return out;
    });
    // Hold each scene, then cross-fade to the next (and the last back to the first).
    const seq = [];
    frames.forEach((f, i) => {
      const next = frames[(i + 1) % frames.length];
      seq.push('(', f, '-set', 'delay', String(HOLD), ')');
      for (let k = 1; k <= FADES; k++) {
        const blend = path.join(tmp, `b${i}_${k}.png`);
        execFileSync('magick', [f, next, '-compose', 'blend', '-define', `compose:args=${Math.round((k / (FADES + 1)) * 100)}`, '-composite', blend]);
        seq.push('(', blend, '-set', 'delay', String(STEP), ')');
      }
    });
    const out = path.join(OUT, `tour-${lang}.webp`);
    execFileSync('magick', [...seq, '-loop', '0', '-quality', '82', '-define', 'webp:method=6', out]);
    return out;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (want('hero')) { fs.writeFileSync(path.join(OUT, 'hero.svg'), hero()); console.log('assets/readme/hero.svg'); }
if (want('qr')) { fs.writeFileSync(path.join(OUT, 'qr.svg'), qr()); console.log('assets/readme/qr.svg'); }
if (want('tour')) for (const lang of ['en', 'es', 'pt']) {
  const out = tour(lang);
  console.log(`${path.relative(ROOT, out)}  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}
