// ============================================================
// SERVICES — INFOGRAPHIC: one YAML that builds a whole figure
// ============================================================
// A folder with data files and one YAML: opened together, Vispectra
// treats every file with its own recipe, keeps each figure as a panel,
// lays them out (services/mosaic.js) and exports the result: a figure
// for an article and, if asked, a poster with a title and notes.
//
//   vispectra: infographic
//   infographic: { name, description, author }
//   project, legend, samples      the samples (services/samples.js)
//   style:     recipe sections every panel shares (frame, graph, axis…)
//   panels:    - file: "^xrd"     the file (regex on its name, any case)
//                span: 2           columns it takes (optional)
//                recipe: { … }     what to do with it (services/recipe.js,
//                                  annotations included); over `style`
//   mosaic:    columns, gap, letters, letter_position, legend
//   poster:    title, subtitle, authors, notes: [ … ], footer, logo
//              (a file of the folder), accent, background, padding;
//              ^(…) raises and _(…) lowers, except in the footer
//              (plain, so file names keep their underscores)
//   export:    - { name, format: pdf|svg|png|jpeg, poster: false, transparent,
//                 dpi: 300, width_cm }   PNG/JPEG: resolution and print
//                                        width (else the figure's own size)
//
// Pure: no DOM, no state.
// ============================================================

import { MOSAIC_LEGENDS, LETTER_STYLES } from './mosaic.js';

export const isInfographic = (config) => !!config && typeof config === 'object' && config.vispectra === 'infographic';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** b over a, objects merged key by key; arrays and values of b replace a's. */
export function deepMerge(a, b) {
  if (!isObj(a) || !isObj(b)) return b === undefined ? a : b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) && isObj(a[k]) ? deepMerge(a[k], v) : v;
  return out;
}

const str = (v) => (v === undefined || v === null ? '' : String(v));
const lines = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : v ? [str(v)] : []);

/** The infographic in a parsed YAML, checked; problems as messages. */
export function parseInfographic(config) {
  const problems = [];
  const meta = isObj(config.infographic) ? config.infographic : {};
  const style = isObj(config.style) ? config.style : {};
  const panels = [];
  (Array.isArray(config.panels) ? config.panels : []).forEach((p, k) => {
    if (!isObj(p) || !p.file) { problems.push({ key: 'infographic.problem_panel', params: { n: k + 1 } }); return; }
    panels.push({
      file: str(p.file),
      span: Number.isInteger(p.span) && p.span > 0 ? p.span : 1,
      recipe: deepMerge(style, isObj(p.recipe) ? p.recipe : {}),
    });
  });
  if (!panels.length) problems.push({ key: 'infographic.problem_no_panels', params: {} });
  const m = isObj(config.mosaic) ? config.mosaic : {};
  const mosaic = {
    columns: Number.isInteger(m.columns) && m.columns >= 1 && m.columns <= 6 ? m.columns : 2,
    gap: Number.isFinite(m.gap) && m.gap >= 0 ? m.gap : 16,
    letters: LETTER_STYLES.includes(m.letters) ? m.letters : '(a)',
    letterPosition: m.letter_position === 'outside' ? 'outside' : 'inside',
    letterSize: Number.isFinite(m.letter_size) && m.letter_size > 4 ? m.letter_size : 16,
    legend: MOSAIC_LEGENDS.includes(m.legend) ? m.legend : 'top',
  };
  const ps = isObj(config.poster) ? config.poster : null;
  const poster = ps ? {
    title: str(ps.title), subtitle: str(ps.subtitle), authors: str(ps.authors),
    notes: lines(ps.notes), footer: str(ps.footer), logo: ps.logo ? str(ps.logo) : '',
    accent: /^#[0-9a-f]{6}$/i.test(str(ps.accent)) ? str(ps.accent) : '#1f4e79',
    background: /^#[0-9a-f]{6}$/i.test(str(ps.background)) ? str(ps.background) : '#ffffff',
    padding: Number.isFinite(ps.padding) && ps.padding >= 0 ? ps.padding : 40,
  } : null;
  const exportList = (Array.isArray(config.export) ? config.export : isObj(config.export) ? [config.export] : []);
  const outputs = exportList.filter(isObj).map((e, k) => ({
    name: str(e.name) || `${str(meta.name) || 'infographic'}${k ? `_${k + 1}` : ''}`,
    format: ['svg', 'png', 'jpeg', 'pdf'].includes(e.format) ? e.format : 'pdf',
    poster: e.poster === true && !!poster,
    transparent: e.transparent === true,
    dpi: Number.isFinite(e.dpi) && e.dpi >= 72 && e.dpi <= 2400 ? Math.round(e.dpi) : 300,
    widthCm: Number.isFinite(e.width_cm) && e.width_cm > 0 && e.width_cm <= 500 ? e.width_cm : null,
  }));
  if (exportList.some((e) => isObj(e) && e.poster === true) && !poster) problems.push({ key: 'infographic.problem_no_poster', params: {} });
  return {
    meta: { name: str(meta.name), description: str(meta.description), author: str(meta.author) },
    project: isObj(config.samples) || Array.isArray(config.samples) ? { project: config.project, legend: config.legend, samples: config.samples } : null,
    panels, mosaic, poster, outputs, problems,
  };
}

/**
 * The file of each panel among the files given (by name): the first
 * whose name matches, a file used once. missing: panels with no file.
 */
export function assignFiles(panels, names) {
  const used = new Set();
  const files = [];
  const missing = [];
  panels.forEach((p, k) => {
    let re;
    try { re = new RegExp(p.file, 'i'); } catch { re = null; }
    const hit = names.findIndex((n, i) => !used.has(i) && (re ? re.test(n) : n.toLowerCase().includes(p.file.toLowerCase())));
    if (hit < 0) { missing.push(k); files.push(null); return; }
    used.add(hit);
    files.push(hit);
  });
  return { files, missing };
}
