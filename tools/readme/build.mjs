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
//   social.png        GitHub's social preview (1280 × 640; uploaded by hand
//                     in the repository's settings): the hero, still, and
//                     what Vispectra is (needs Chromium, tools/browser.mjs)
//   ai-<lang>.svg     an assistant drives it: a question, the recipe it
//                     writes, the figure Vispectra makes (real numbers: the
//                     TiO₂ case, run here through src/api.js; CSS animation,
//                     still it shows the whole story)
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
const SCENES = ['app-empty', 'app-analysis', 'raman-analysis', 'kinetics-figure', 'figure-structures', 'tpl-article', 'tpl-poster30', 'doe-ternary', 'doe-surface', 'guide'];
function tour(lang) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-tour-'));
  const W = 1280, H = 800, HOLD = 220, STEP = 7, FADES = 4;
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
    execFileSync('magick', [...seq, '-loop', '0', '-quality', '86', '-define', 'webp:method=6', out]);
    return out;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ── ai-<lang>.svg ──
const AI_TEXT = {
  en: { title: 'Works with your AI assistant', s1: 'You ask', ask: ['Band gap of my TiO₂', 'diffuse reflectance,', 'with its error, please.'],
    s2: 'It writes a recipe', s3: 'Vispectra runs it', how: ['It learns Vispectra from', 'llms.txt: every operation,', 'the recipe format, the rules.'], x: 'Energy (eV)',
    foot: 'llms.txt · MCP server · command line · JavaScript API', foot2: 'The assistant proposes; every step is written down for you to check. Your data stay on your computer.' },
  es: { title: 'Funciona con tu asistente de IA', s1: 'Tú preguntas', ask: ['Band gap de mi TiO₂', 'por reflectancia difusa,', 'con su error, porfa.'],
    s2: 'Escribe una receta', s3: 'Vispectra la corre', how: ['Aprende Vispectra de', 'llms.txt: cada operación,', 'el formato de receta, las reglas.'], x: 'Energía (eV)',
    foot: 'llms.txt · servidor MCP · línea de comandos · API de JavaScript', foot2: 'El asistente propone; cada paso queda escrito para que lo revises. Tus datos se quedan en tu computadora.' },
  pt: { title: 'Funciona com seu assistente de IA', s1: 'Você pergunta', ask: ['Band gap do meu TiO₂', 'por refletância difusa,', 'com o erro, por favor.'],
    s2: 'Ele escreve uma receita', s3: 'O Vispectra a executa', how: ['Aprende o Vispectra pelo', 'llms.txt: cada operação,', 'o formato de receita, as regras.'], x: 'Energia (eV)',
    foot: 'llms.txt · servidor MCP · linha de comando · API de JavaScript', foot2: 'O assistente propõe; cada passo fica escrito para você conferir. Seus dados ficam no seu computador.' },
};
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The recipe the assistant writes, as shown, and the one run for the numbers.
const AI_RECIPE = ['vispectra: 1', 'recipe:', '  name: Band gap (Tauc, DRS)', 'data:', '  x_unit: nm', '  y_quantity: reflectance_pct', 'pipeline:',
  '  - type: convert.reflectance_pct_to_fraction', '  - type: optical.kubelka_munk', '  - type: optical.tauc_baseline_corrected', '    transition: indirect'];

async function aiCase() {
  const { run } = await import('../../src/api.js');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vispectra-ai-'));
  const file = path.join(tmp, 'band_gap.yaml');
  fs.writeFileSync(file, `${AI_RECIPE.join('\n')}\n`);
  const w = await run({ recipes: [file], files: [path.join(ROOT, 'examples/reflectance/public/drs_TiO2_300C_no_header_eu.csv')] });
  fs.rmSync(tmp, { recursive: true, force: true });
  const r = w.files[0].results.find((x) => x.op === 'optical.tauc_baseline_corrected')?.result;
  if (!r) throw new Error(`the shown recipe gave no band gap: ${JSON.stringify(w.files[0].diagnostics)}`);
  return { plot: r.plot, eg: r.values.band_gap };
}

function ai(lang, { plot, eg }) {
  const T = AI_TEXT[lang];
  const W = 1000, H = 470, CYCLE = 13;
  const dec = lang === 'en' ? '.' : ',';
  const num = (v, d) => v.toFixed(d).replace('.', dec);
  // The plot (card 3): Tauc (y·E)^½ against E, the edge and the sub-gap baseline.
  const box = { x: 700, y: 118, w: 262, h: 196 };
  const x0 = 1.6, x1 = 3.6;
  const keep = plot.x.map((x, i) => [x, plot.y[i]]).filter(([x]) => x >= x0 && x <= x1);
  const yMax = Math.max(...keep.map(([, y]) => y)) * 1.05;
  const X = (x) => f1(box.x + ((x - x0) / (x1 - x0)) * box.w);
  const Y = (y) => f1(box.y + box.h - (y / yMax) * box.h);
  const curve = keep.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x)} ${Y(y)}`).join('');
  const line = (l, ext = 0) => {
    const [xa, xb] = l.x, [ya, yb] = l.y, k = (yb - ya) / (xb - xa);
    const xe = Math.min(x1, xb + ext);
    return `M${X(xa)} ${Y(ya)}L${X(xe)} ${Y(ya + k * (xe - xa))}`;
  };
  const edge = plot.lines.find((l) => l.name === 'edge'), base = plot.lines.find((l) => l.name === 'sub_gap');
  const ticks = [2, 2.5, 3, 3.5].map((v) => `<line x1="${X(v)}" y1="${box.y + box.h}" x2="${X(v)}" y2="${box.y + box.h + 5}"/><text class="tick" x="${X(v)}" y="${box.y + box.h + 19}">${num(v, 1)}</text>`).join('');
  const yaml = AI_RECIPE.map((l, i) => {
    const [, ind, key, rest] = l.match(/^(\s*-?\s*)([\w.]+)(:?.*)$/) || [null, '', l, ''];
    return `<text class="yaml" x="328" y="${132 + i * 21}" style="animation-delay:${f1(3.4 + i * 0.22)}s"><tspan xml:space="preserve">${esc(ind)}</tspan><tspan class="${rest.startsWith(':') ? 'k' : 'v'}">${esc(key)}</tspan><tspan class="v">${esc(rest)}</tspan></text>`;
  }).join('\n    ');
  const ask = T.ask.map((l, i) => `<text class="ask" x="60" y="${156 + i * 26}" style="animation-delay:${f1(0.5 + i * 0.6)}s">${esc(l)}</text>`).join('\n    ');
  const how = T.how.map((l, i) => `<text class="how" x="44" y="${290 + i * 21}" style="animation-delay:${f1(2.4 + i * 0.25)}s">${esc(l)}</text>`).join('\n    ');
  // The curve's length, for drawing it (pathLength is not honoured everywhere).
  const len = Math.ceil(keep.reduce((sum, [x, y], i) => i ? sum + Math.hypot(X(x) - X(keep[i - 1][0]), Y(y) - Y(keep[i - 1][1])) : 0, 0)) + 2;
  const egX = X(eg.value);
  const label = `E<tspan dy="4" font-size="11">g</tspan><tspan dy="-4"> = ${num(eg.value, 3)} ± ${num(eg.stderr, 3)} eV</tspan>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
  <title id="t">${esc(T.title)}</title>
  <desc id="d">${esc(`${T.s1}: “${T.ask.join(' ')}” ${T.s2}. ${T.s3}: E_g = ${num(eg.value, 3)} ± ${num(eg.stderr, 3)} eV. ${T.foot}. ${T.foot2}`)}</desc>
  <style>
    text { font-family: 'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif; fill: ${CHALK}; }
    .h { font-size: 22px; font-weight: 700; }
    .step { font-size: 13px; font-weight: 700; fill: ${GOLD}; letter-spacing: .08em; text-transform: uppercase; }
    .ask { font-size: 17px; fill: ${SHELL}; animation: in ${CYCLE}s ease-out infinite both; }
    .yaml { font-family: ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace; font-size: 11.2px; animation: in ${CYCLE}s ease-out infinite both; }
    .yaml .k { fill: ${GOLD}; } .yaml .v { fill: ${CHALK}; }
    .tick { font-size: 11px; fill: ${MUTED}; text-anchor: middle; }
    .axis { stroke: ${MUTED}; stroke-width: 1.2; fill: none; }
    .curve { fill: none; stroke: ${CHALK}; stroke-width: 2.6; stroke-linejoin: round; stroke-dasharray: ${len}; animation: draw ${CYCLE}s ease-in-out infinite both; }
    .fit { fill: none; stroke: ${GOLD}; stroke-width: 2; stroke-dasharray: 6 4; animation: fit ${CYCLE}s ease-out infinite both; }
    .eg { animation: eg ${CYCLE}s ease-out infinite both; }
    .card { fill: #1C2B38; stroke: #2A3B4A; }
    .bubble { fill: ${CHALK}; }
    .arrow { fill: none; stroke: ${GOLD}; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
    .foot { font-size: 15px; font-weight: 600; text-anchor: middle; }
    .foot2 { font-size: 13px; fill: ${MUTED}; text-anchor: middle; }
    @keyframes in { 0% { opacity: 0; transform: translateY(6px); } 4%, 90% { opacity: 1; transform: none; } 95%, 100% { opacity: 0; } }
    .how { font-size: 14px; fill: ${MUTED}; animation: in ${CYCLE}s ease-out infinite both; }
    @keyframes draw { 0%, 52% { stroke-dashoffset: ${len}; opacity: 1; } 70%, 92% { stroke-dashoffset: 0; opacity: 1; } 97%, 100% { stroke-dashoffset: 0; opacity: 0; } }
    @keyframes fit { 0%, 68% { opacity: 0; } 74%, 92% { opacity: 1; } 97%, 100% { opacity: 0; } }
    @keyframes eg { 0%, 74% { opacity: 0; transform: translateY(8px); } 80%, 92% { opacity: 1; transform: none; } 97%, 100% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  </style>
  <rect width="${W}" height="${H}" rx="18" fill="${SHELL}"/>
  <text class="h" x="${W / 2}" y="46" text-anchor="middle">${esc(T.title)}</text>

  <rect class="card" x="24" y="72" width="268" height="300" rx="12"/>
  <text class="step" x="44" y="102">1 · ${esc(T.s1)}</text>
  <path class="bubble" d="M44 124h228a10 10 0 0 1 10 10v84a10 10 0 0 1-10 10H84l-22 18v-18H54a10 10 0 0 1-10-10v-84a10 10 0 0 1 10-10z"/>
    ${ask}
    ${how}

  <path class="arrow" d="M295 222h14m-6-6 6 6-6 6"/>
  <rect class="card" x="312" y="72" width="354" height="300" rx="12"/>
  <text class="step" x="330" y="102">2 · ${esc(T.s2)}</text>
    ${yaml}

  <path class="arrow" d="M668 222h14m-6-6 6 6-6 6"/>
  <rect class="card" x="684" y="72" width="292" height="300" rx="12"/>
  <text class="step" x="700" y="102">3 · ${esc(T.s3)}</text>
  <g class="axis"><path d="M${box.x} ${box.y}V${box.y + box.h}H${box.x + box.w}"/>${ticks}</g>
  <text class="tick" x="${box.x + box.w / 2}" y="${box.y + box.h + 38}">${esc(T.x)}</text>
  <path class="fit" d="${line(base)}"/>
  <path class="fit" d="${line(edge, 0.12)}"/>
  <path class="curve" d="${curve}"/>
  <g class="eg">
    <circle cx="${egX}" cy="${Y(base.y[1])}" r="5" fill="${GOLD}"/>
    <rect x="${box.x + 6}" y="${box.y + 4}" width="168" height="28" rx="6" fill="${GOLD}"/>
    <text x="${box.x + 90}" y="${box.y + 23}" text-anchor="middle" font-size="15" font-weight="700" style="fill:${SHELL}">${label}</text>
  </g>

  <text class="foot" x="${W / 2}" y="410">${esc(T.foot)}</text>
  <text class="foot2" x="${W / 2}" y="436">${esc(T.foot2)}</text>
</svg>
`;
}

if (want('ai')) {
  const real = await aiCase();
  for (const lang of ['en', 'es', 'pt']) { fs.writeFileSync(path.join(OUT, `ai-${lang}.svg`), ai(lang, real)); console.log(`assets/readme/ai-${lang}.svg`); }
}
// ── social.png ──
async function social() {
  const { serve, launch, sleep } = await import('../browser.mjs');
  const srv = await serve(ROOT);
  const b = await launch();
  try {
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 640, deviceScaleFactor: 1, mobile: false });
    const html = `<!doctype html><meta charset="utf-8"><style>
      html, body { margin: 0; width: 1280px; height: 640px; background: ${SHELL}; color: ${CHALK}; font-family: Archivo, 'Segoe UI', Helvetica, Arial, sans-serif; overflow: hidden; }
      .hero svg { display: block; width: 1160px; height: auto; margin: 28px auto 0; transform: translateX(-150px); }
      h1 { margin: 6px 0 0; text-align: center; font-size: 46px; font-weight: 800; letter-spacing: -.01em; }
      p { margin: 14px 0 0; text-align: center; font-size: 24px; color: ${MUTED}; }
      .chips { display: flex; justify-content: center; gap: 12px; margin-top: 26px; }
      .chips span { border: 2px solid ${GOLD}; color: ${GOLD}; border-radius: 999px; padding: 6px 18px; font-size: 21px; font-weight: 700; }
    </style>
    <div class="hero">${fs.readFileSync(path.join(OUT, 'hero.svg'), 'utf8')}</div>
    <h1>From the instrument's file to the published figure</h1>
    <p>Any spectroscopy export · methods you can cite, with ± errors · journal figures and posters</p>
    <div class="chips"><span>Offline, in your browser</span><span>Desktop app</span><span>Works with your AI assistant</span></div>`;
    await b.send('Page.navigate', { url: `data:text/html;charset=utf-8,${encodeURIComponent(html)}` });
    await sleep(800);
    // The hero when its spectrum is whole (7 s into its 8 s loop).
    await b.evaluate('document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 7000; }); 1');
    await sleep(300);
    const shot = await b.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, 'social.png'), Buffer.from(shot.data, 'base64'));
  } finally {
    b.close(); srv.close();
  }
}
if (want('social')) { await social(); console.log('assets/readme/social.png'); }

if (want('hero')) { fs.writeFileSync(path.join(OUT, 'hero.svg'), hero()); console.log('assets/readme/hero.svg'); }
if (want('qr')) { fs.writeFileSync(path.join(OUT, 'qr.svg'), qr()); console.log('assets/readme/qr.svg'); }
if (want('tour')) for (const lang of ['en', 'es', 'pt']) {
  const out = tour(lang);
  console.log(`${path.relative(ROOT, out)}  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}
