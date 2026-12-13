// ============================================================
// SERVICES — INFOGRAPHIC TEMPLATES
// ============================================================
// Ready layouts for the Infographic tab, each one shown filled with the
// example of the repository (examples/infographic: three TiO₂ seen with
// XRD, Tauc, Raman and photocatalysis), to be looked at and then changed.
//   • "Try it with the example": the example's YAML with the template's
//     panels, layout and poster, opened as a dropped folder would be.
//   • "Use it with my panels": only the layout (and the poster frame)
//     applied to the panels already there.
// sketchSvg() draws a small picture of each one for the gallery and the
// guide: the boxes, letters, legend and poster bands, no data.
// ============================================================
import { layoutMosaic } from './mosaic.js';

/** The example: its YAML and the files it opens, relative to the app's root. */
export const TEMPLATE_EXAMPLE = {
  dir: 'examples/infographic/',
  yaml: 'infografia_TiO2.yaml',
  files: ['xrd_muestras.csv', 'drs_muestras.csv', 'raman_muestras.csv', 'fotocatalisis_azul_metileno.csv', 'logo.svg'],
};

// Panels of the example: 0 XRD, 1 Tauc, 2 Raman, 3 photocatalysis.
// A panel is an index, { i, span } for one wider than a column, or the
// name of a VIEW (or { v, span }).

// ── Views: more panels from the same four files ─────────────
// A poster with 12 or 30 plots does not need 30 files: the same data seen
// again, a peak up close, one sample alone, the raw signal. Each view is a
// panel of the example with its recipe changed (VIEWS[name].recipe
// replaces those keys of the panel's recipe; axis is merged per axis).
const SAMPLES = [
  { col: 1, name: 'TiO₂ sol-gel', color: '#2b6cb0' },
  { col: 2, name: 'N-TiO₂', color: '#d97706' },
  { col: 3, name: 'P25', color: '#2f855a' },
];
const label = (text, extra = {}) => ({ type: 'text', space: 'frame', p1: [0.04, 0.1], text, size: 11, ...extra });
const nameTag = (k) => label(SAMPLES[k].name, { p1: [0.96, 0.1], align: 'end', color: SAMPLES[k].color, bold: true });
const STACK_OFF = [{ type: 'baseline.asls' }, { type: 'normalize.max' }];
const DARK = [
  { type: 'rect', space: 'data', p1: [-40, 0], p2: [0, 1.1], fill: '#4a5568', fillOpacity: 0.12, color: '#4a5568', width: 0 },
  { type: 'text', space: 'data', p1: [-20, 0.05], text: 'oscuridad', size: 10, italic: true, align: 'middle', color: '#4a5568' },
];
const zoom = (i, x, y, text, pipeline = STACK_OFF) => ({ i, recipe: { pipeline, focus: { x, y }, annotations: [label(text)], axis: { y: { label: 'Intensidad normalizada', format: 'none' } } } });
const each = (i, k, recipe) => ({ i, recipe: { columns: { x: 0, y: [SAMPLES[k].col] }, ...recipe } });

export const VIEWS = {
  // XRD
  'xrd-overlay': { i: 0, recipe: { pipeline: STACK_OFF, focus: { x: [20, 80], y: [-0.05, 1.1] }, annotations: [label('Todas, superpuestas')], axis: { y: { label: 'Intensidad normalizada', format: 'none' } } } },
  'xrd-101': zoom(0, [23.5, 27], [-0.05, 1.1], 'Anatasa (101)'),
  'xrd-r110': zoom(0, [26, 29], [-0.02, 0.45], 'Rutilo (110)'),
  'xrd-004': zoom(0, [36.5, 39.5], [-0.02, 0.4], 'Anatasa (004)'),
  'xrd-200': zoom(0, [47, 49.5], [-0.02, 0.45], 'Anatasa (200)'),
  ...Object.fromEntries(SAMPLES.map((_, k) => [`xrd-${k}`, each(0, k, { pipeline: STACK_OFF, focus: { x: [20, 80], y: [-0.05, 1.1] }, annotations: [nameTag(k)], axis: { y: { label: 'Intensidad normalizada', format: 'none' } } })])),
  // DRS
  'drs-raw': { i: 1, recipe: { pipeline: [], focus: { x: [250, 800], y: [0, 100] }, annotations: [label('Reflectancia difusa')], axis: { x: { label: 'λ (nm)' }, y: { label: 'R (%)' } } } },
  'drs-km': { i: 1, recipe: { pipeline: [{ type: 'optical.kubelka_munk' }], focus: { x: [250, 800] }, annotations: [label('Kubelka–Munk')], axis: { x: { label: 'λ (nm)' }, y: { label: 'F(R)' } } } },
  'drs-edge': { i: 1, recipe: { focus: { x: [2.8, 3.4], y: [0, 1.6] }, annotations: [label('El borde, de cerca')], keepAnnotations: [0, 1, 2] } },
  ...Object.fromEntries(SAMPLES.map((_, k) => [`drs-${k}`, each(1, k, { annotations: [nameTag(k)], keepAnnotations: [k] })])),
  // Raman
  'raman-overlay': { i: 2, recipe: { pipeline: STACK_OFF, focus: { x: [100, 750], y: [-0.05, 1.1] }, annotations: [label('Todas, superpuestas')], axis: { y: { label: 'Intensidad normalizada', format: 'none' } } } },
  'raman-eg1': zoom(2, [110, 200], [-0.05, 1.1], 'E_{g}(1)'),
  'raman-eg3': zoom(2, [590, 690], [-0.02, 0.45], 'E_{g}(3)'),
  'raman-mid': zoom(2, [350, 560], [-0.02, 0.45], 'B_{1g} y A_{1g} + B_{1g}'),
  ...Object.fromEntries(SAMPLES.map((_, k) => [`raman-${k}`, each(2, k, { pipeline: STACK_OFF, focus: { x: [100, 750], y: [-0.05, 1.1] }, annotations: [nameTag(k)], axis: { y: { label: 'Intensidad normalizada', format: 'none' } } })])),
  // Photocatalysis
  'kin-light': { i: 3, recipe: { focus: { x: [0, 125], y: [0, 1.05] }, annotations: [label('Solo con luz')] } },
  'kin-dark': { i: 3, recipe: { focus: { x: [-40, 2], y: [0.8, 1.05] }, annotations: [label('Adsorción, en oscuridad')] } },
  ...Object.fromEntries(SAMPLES.map((_, k) => [`kin-${k}`, each(3, k, { annotations: [...DARK, nameTag(k)] })])),
};

export const INFOGRAPHIC_TEMPLATES = [
  {
    id: 'article',
    panels: [0, 1, 2, 3],
    mosaic: { columns: 2, gap: 18, letters: '(a)', letter_position: 'inside', letter_size: 17, legend: 'top' },
  },
  {
    id: 'column',
    panels: [0, 2, 1],
    frame: { width: 520, height: 300 },
    mosaic: { columns: 1, gap: 10, letters: '(a)', letter_position: 'inside', letter_size: 15, legend: 'top' },
  },
  {
    id: 'pair',
    panels: [1, 3],
    mosaic: { columns: 2, gap: 22, letters: '(a)', letter_position: 'outside', letter_size: 16, legend: 'bottom' },
  },
  {
    id: 'feature',
    panels: [{ i: 3, span: 2 }, 0, 2],
    mosaic: { columns: 2, gap: 16, letters: '(A)', letter_position: 'inside', letter_size: 18, legend: 'top' },
  },
  {
    id: 'strip',
    panels: [0, 2, 1],
    frame: { width: 460, height: 380 },
    mosaic: { columns: 3, gap: 14, letters: 'a)', letter_position: 'outside', letter_size: 15, legend: 'right' },
  },
  {
    id: 'poster',
    panels: [0, 1, 2, 3],
    mosaic: { columns: 2, gap: 18, letters: '(a)', letter_position: 'inside', letter_size: 17, legend: 'top' },
    poster: { accent: '#1f4e79', background: '#ffffff', padding: 48, logo: 'logo' },
  },
  // Posters with many plots (views of the same four files).
  {
    id: 'portrait',
    poster: { accent: '#7b341e', background: '#ffffff', padding: 56, logo: 'logo' },
    frame: { width: 520, height: 340 },
    panels: [{ i: 3, span: 2 }, 0, 2, 1, 'drs-raw', 'xrd-101', 'raman-eg1', 'kin-light', 'kin-dark'],
    mosaic: { columns: 2, gap: 18, letters: '(a)', letter_position: 'inside', letter_size: 17, legend: 'top' },
  },
  {
    id: 'poster9',
    poster: { accent: '#22543d', background: '#ffffff', padding: 48, logo: 'logo' },
    frame: { width: 480, height: 340 },
    panels: [0, 1, 2, 'xrd-101', 'drs-raw', 'raman-eg1', 3, 'kin-light', 'drs-km'],
    mosaic: { columns: 3, gap: 16, letters: '(a)', letter_position: 'inside', letter_size: 16, legend: 'top' },
  },
  {
    id: 'poster12',
    poster: { accent: '#1f4e79', background: '#f7f9fc', padding: 52, logo: 'logo' },
    frame: { width: 460, height: 330 },
    panels: [0, 1, 2, 3, 'xrd-101', 'drs-edge', 'raman-eg1', 'kin-light', 'xrd-overlay', 'drs-raw', 'raman-mid', 'kin-dark'],
    mosaic: { columns: 4, gap: 16, letters: '(a)', letter_position: 'inside', letter_size: 16, legend: 'top' },
  },
  {
    id: 'poster16',
    poster: { accent: '#553c9a', background: '#ffffff', padding: 52, logo: 'logo' },
    frame: { width: 440, height: 320 },
    panels: [0, 'xrd-0', 'xrd-1', 'xrd-2', 1, 'drs-0', 'drs-1', 'drs-2', 2, 'raman-0', 'raman-1', 'raman-2', 3, 'kin-0', 'kin-1', 'kin-2'],
    mosaic: { columns: 4, gap: 14, letters: '(a)', letter_position: 'inside', letter_size: 15, legend: 'top' },
  },
  {
    id: 'poster24',
    poster: { accent: '#9b2c2c', background: '#ffffff', padding: 56, logo: 'logo' },
    frame: { width: 420, height: 300 },
    panels: [0, 'xrd-overlay', 'xrd-101', 'xrd-0', 'xrd-1', 'xrd-2',
      1, 'drs-raw', 'drs-edge', 'drs-0', 'drs-1', 'drs-2',
      2, 'raman-overlay', 'raman-eg1', 'raman-0', 'raman-1', 'raman-2',
      3, 'kin-light', 'kin-dark', 'kin-0', 'kin-1', 'kin-2'],
    mosaic: { columns: 6, gap: 14, letters: '(a)', letter_position: 'inside', letter_size: 15, legend: 'top' },
  },
  {
    id: 'poster30',
    poster: { accent: '#234e52', background: '#ffffff', padding: 60, logo: 'logo' },
    frame: { width: 400, height: 290 },
    panels: [0, 'xrd-overlay', 'xrd-101', 'xrd-r110', 'xrd-004', 'xrd-200', 'xrd-0', 'xrd-1',
      'xrd-2', 1, 'drs-raw', 'drs-km', 'drs-edge', 'drs-0', 'drs-1', 'drs-2',
      2, 'raman-overlay', 'raman-eg1', 'raman-mid', 'raman-eg3', 'raman-0', 'raman-1', 'raman-2',
      3, 'kin-light', 'kin-dark', 'kin-0', 'kin-1', 'kin-2'],
    mosaic: { columns: 6, gap: 12, letters: '(a)', letter_position: 'inside', letter_size: 14, legend: 'top' },
  },
];

export const templateById = (id) => INFOGRAPHIC_TEMPLATES.find((t) => t.id === id) || null;

/** A template's panel as { i, span, view } (view: the name of a VIEW, or null). */
export function panelRef(p) {
  if (typeof p === 'number') return { i: p, span: 1, view: null };
  if (typeof p === 'string') return VIEWS[p] ? { i: VIEWS[p].i, span: 1, view: p } : { i: -1, span: 1, view: p };
  if (p?.v) return VIEWS[p.v] ? { i: VIEWS[p.v].i, span: p.span || 1, view: p.v } : { i: -1, span: 1, view: p.v };
  return { i: p.i, span: p.span || 1, view: null };
}

/** A panel's recipe seen as a view: its keys replaced (axis merged per axis). */
export function viewRecipe(recipe, view) {
  const out = clone(recipe) || {};
  const patch = clone(view.recipe) || {};
  // A sample alone keeps its own of the panel's notes (the Tauc line).
  if (Array.isArray(patch.keepAnnotations)) {
    const kept = patch.keepAnnotations.map((k) => out.annotations?.[k]).filter(Boolean);
    patch.annotations = [...kept, ...(patch.annotations || [])];
    delete patch.keepAnnotations;
  }
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'axis') {
      out.axis = { ...(out.axis || {}) };
      for (const [ax, conf] of Object.entries(v)) out.axis[ax] = { ...(out.axis[ax] || {}), ...conf };
    } else out[k] = v;
  }
  return out;
}
const clone = (v) => JSON.parse(JSON.stringify(v ?? null));

/**
 * The example's infographic (parsed YAML) as this template: its panels,
 * layout and poster. texts: { name, poster: { title, subtitle, authors,
 * notes: [], footer } } in the reader's language. Nothing is exported.
 */
export function templateConfig(base, template, texts = {}) {
  const out = clone(base) || {};
  const panels = Array.isArray(base?.panels) ? base.panels : [];
  if (template.frame) out.style = { ...(out.style || {}), frame: { ...template.frame } };
  out.mosaic = { ...template.mosaic };
  // A panel over several columns is drawn that wide (panels keep their size).
  const frame = out.style?.frame || { width: 560, height: 400 };
  const gap = Number(out.mosaic.gap) || 16;
  out.panels = template.panels.map(panelRef).filter((r) => panels[r.i]).map((r) => {
    const p = clone(panels[r.i]);
    if (r.view) p.recipe = viewRecipe(p.recipe, VIEWS[r.view]);
    if (r.span > 1) {
      p.span = r.span;
      p.recipe = { ...(p.recipe || {}), frame: { width: frame.width * r.span + gap * (r.span - 1), height: frame.height } };
    }
    return p;
  });
  if (template.poster) {
    out.poster = { ...clone(base?.poster || {}), ...template.poster, ...clone(texts.poster || {}) };
  } else {
    delete out.poster;
  }
  delete out.export;
  delete out.batch;
  out.infographic = { ...(out.infographic || {}), ...(texts.name ? { name: texts.name } : {}) };
  return out;
}

/**
 * The layout of a template applied to an infographic already made: its
 * columns, gap, letters and legend; the spans of its panels in order; the
 * poster switched on (keeping the texts there are) or off.
 */
export function applyTemplateLayout(mosaic, template, posterTexts = {}) {
  const m = template.mosaic;
  const refs = template.panels.map(panelRef);
  const next = {
    ...mosaic,
    columns: m.columns, gap: m.gap, letters: m.letters,
    letterPosition: m.letter_position === 'outside' ? 'outside' : 'inside',
    letterSize: m.letter_size, legend: m.legend,
    panels: (mosaic.panels || []).map((p, k) => ({ ...p, span: refs[k]?.span > 1 ? refs[k].span : 1 })),
    posterOn: !!template.poster,
  };
  if (template.poster) {
    const had = mosaic.poster || {};
    next.poster = {
      accent: template.poster.accent, background: template.poster.background, padding: template.poster.padding,
      ...posterTexts, ...Object.fromEntries(Object.entries(had).filter(([, v]) => v && (!Array.isArray(v) || v.length))),
    };
  }
  return next;
}

// ── The picture of a template ───────────────────────────────

const CURVES = [
  'M0 .8C.15 .8 .18 .2 .22 .2S.3 .8 .4 .8 .55 .45 .6 .45 .7 .8 1 .8',      // peaks (XRD)
  'M0 .85C.3 .85 .4 .8 .5 .6S.7 .15 1 .1',                                 // an edge (Tauc)
  'M0 .8C.1 .8 .12 .15 .16 .15S.22 .8 .35 .8 .55 .5 .6 .5 .68 .8 1 .8',   // bands (Raman)
  'M0 .15C.25 .45 .5 .7 1 .85',                                            // a decay (kinetics)
];
const SAMPLE_COLORS = ['#2b6cb0', '#d97706', '#2f855a'];
const f = (v) => Math.round(v * 10) / 10;

/**
 * A small SVG of the template (no data): panels as framed boxes with a
 * curve, their letters, the shared legend and, for a poster, its bands.
 */
export function sketchSvg(template, { panelW = 60, panelH = 42 } = {}) {
  const refs = template.panels.map(panelRef);
  const m = template.mosaic;
  const ratio = template.frame ? template.frame.height / template.frame.width : panelH / panelW;
  const h = panelW * ratio;
  const gap = Math.max(4, (m.gap || 16) / 4);
  const band = m.letter_position === 'outside' ? 7 : 0;
  const span = (r) => Math.min(m.columns, r.span);
  const grid = layoutMosaic(refs.map((r) => ({ w: panelW * span(r) + gap * (span(r) - 1), h, span: r.span })), { columns: m.columns, gap, band });
  const parts = [];
  const ox = 0;
  let oy = 0;
  let W = grid.width, H = grid.height;
  const legendW = 30, legendH = 7;
  if (m.legend === 'top') oy = legendH + gap / 2;
  if (m.legend === 'top' || m.legend === 'bottom') H += legendH + gap / 2;
  if (m.legend === 'right') W += legendW + gap;
  // Poster: bands for the title, authors and notes, a footer line.
  const poster = !!template.poster;
  const P = poster ? 10 : 0;
  const head = poster ? 26 : 0;
  const foot = poster ? 16 : 0;
  const TW = W + 2 * P, TH = H + 2 * P + head + foot;
  const X = (x) => f(x + P + ox), Y = (y) => f(y + P + head + oy);
  if (poster) {
    const accent = template.poster.accent || '#1f4e79';
    parts.push(`<rect x="${P}" y="${P}" width="${f(W * 0.7)}" height="7" fill="#14202B"/>`,
      `<rect x="${P}" y="${P + 10}" width="${f(W * 0.45)}" height="3.5" fill="#5B6773"/>`,
      `<rect x="${P}" y="${P + 16}" width="${f(W * 0.3)}" height="2.5" fill="#8A949E"/>`,
      `<rect x="${f(TW - P - 14)}" y="${P}" width="14" height="14" fill="none" stroke="${accent}" stroke-width="1.4"/>`,
      `<rect x="0" y="0" width="${TW}" height="3" fill="${accent}"/>`);
    const fy = TH - P - foot + 6;
    parts.push(`<rect x="${P}" y="${f(fy)}" width="${f(W * 0.55)}" height="2" fill="#8A949E"/>`,
      `<rect x="${P}" y="${f(fy + 5)}" width="${f(W * 0.4)}" height="2" fill="#8A949E"/>`);
  }
  grid.cells.forEach((c, k) => {
    const x = c.x, y = c.y;
    const w = c.w, hh = c.h;
    const curve = CURVES[refs[k].i % CURVES.length];
    parts.push(`<rect x="${X(x)}" y="${Y(y)}" width="${f(w)}" height="${f(hh)}" fill="#fff" stroke="#14202B" stroke-width="0.8"/>`);
    parts.push(`<g transform="translate(${X(x + 4)} ${Y(y + 4)}) scale(${f(w - 8)} ${f(hh - 8)})"><path d="${curve}" fill="none" stroke="#14202B" stroke-width="1.2" vector-effect="non-scaling-stroke"/></g>`);
    if (m.letters !== 'none' && refs.length > 1) {
      const lx = X(x + 2.5), ly = m.letter_position === 'outside' ? Y(y - 2) : Y(y + 8);
      parts.push(`<text x="${lx}" y="${ly}" font-size="6.5" font-weight="700" font-family="system-ui, sans-serif" fill="#14202B">${letterOf(k, m.letters)}</text>`);
    }
  });
  // The shared legend: a swatch per sample.
  const swatches = (x, y, vertical) => SAMPLE_COLORS.map((c, k) => (vertical
    ? `<rect x="${f(x)}" y="${f(y + k * 7)}" width="8" height="2.4" fill="${c}"/><rect x="${f(x + 10)}" y="${f(y + k * 7)}" width="16" height="2.4" fill="#8A949E"/>`
    : `<rect x="${f(x + k * 22)}" y="${f(y)}" width="8" height="2.4" fill="${c}"/><rect x="${f(x + k * 22 + 10)}" y="${f(y)}" width="9" height="2.4" fill="#8A949E"/>`)).join('');
  if (m.legend === 'top') parts.push(swatches(X(grid.width / 2 - 32), f(P + head + 2), false));
  if (m.legend === 'bottom') parts.push(swatches(X(grid.width / 2 - 32), Y(grid.height + gap / 2 + 2), false));
  if (m.legend === 'right') parts.push(swatches(X(grid.width + gap), Y(grid.height / 2 - 8), true));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(TW)} ${f(TH)}" role="img"><rect width="${f(TW)}" height="${f(TH)}" fill="#F4F5F2"/>${parts.join('')}</svg>`;
}

function letterOf(k, style) {
  const a = String.fromCharCode(97 + k);
  const A = a.toUpperCase();
  return { '(a)': `(${a})`, 'a)': `${a})`, a, '(A)': `(${A})`, 'A)': `${A})`, A }[style] || `(${a})`;
}
