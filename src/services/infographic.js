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
//                recipe: xrd.yaml  or a recipe of the folder, by its file
//                                  name: it owns the data (columns,
//                                  treatment, focus, notes); `style`
//                                  owns the look and wins over it (each
//                                  key it overrules is said)
//                override: { … }   last, over both (a recipe by file)
//   mosaic:    columns, gap, letters, letter_position, legend
//   page:      the poster designed as blocks on a page (services/page.js):
//              format, grid, theme, blocks…; over `poster` when both are given
//   poster:    title, subtitle, authors, notes: [ … ], footer, logo
//              (a file of the folder), accent, background, padding;
//              ^(…) raises and _(…) lowers, except in the footer
//              (plain, so file names keep their underscores)
//   source:    {doi: 10.5281/zenodo.…} or {url}: where its data live (the
//              Link and QR; poster.qr: true prints the QR at the foot)
//   export:    - { name, format: pdf|svg|png|jpeg|tiff, poster: false, transparent,
//                 dpi: 300, width_cm }   PNG/JPEG: resolution and print
//                                        width (else the figure's own size)
//
// Pure: no DOM, no state.
// ============================================================

import { EXPORT_FORMATS } from './raster.js';
import { MOSAIC_LEGENDS, LETTER_STYLES } from './mosaic.js';
import { safeRegExp } from './safeRegex.js';
import { resolveSizes, SIZE_LIMITS } from '../plot/sizes.js';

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

/** The leaves of an object: [[path, value]] (arrays are leaves). */
function leaves(o, path = []) {
  if (!isObj(o)) return [[path, o]];
  return Object.entries(o).flatMap(([k, v]) => leaves(v, [...path, k]));
}
const at = (o, path) => path.reduce((v, k) => (isObj(v) ? v[k] : undefined), o);

/**
 * A panel's recipe in layers: the recipe file (the data), the poster's
 * style over it (the look), the panel's override last. notes: the keys
 * of the recipe that the style overruled ({ path, recipe, poster }).
 */
export function layerRecipe(fileRecipe, style, override = {}) {
  const notes = [];
  for (const [path, v] of leaves(style)) {
    const mine = at(fileRecipe, path);
    if (mine !== undefined && !isObj(mine) && JSON.stringify(mine) !== JSON.stringify(v)) {
      notes.push({ path: path.join('.'), recipe: mine, poster: v });
    }
  }
  return { recipe: deepMerge(deepMerge(fileRecipe, style), isObj(override) ? override : {}), notes };
}

/**
 * The infographic in a parsed YAML, checked; problems as messages.
 * @param {object} o  recipeFiles: { name: parsed YAML } of the folder's
 *   recipes, for panels that name theirs (`recipe: xrd.yaml`)
 * notes: the keys of each panel's recipe file the style overruled.
 */
export function parseInfographic(config, { recipeFiles = {} } = {}) {
  const problems = [];
  const notes = [];
  const byName = new Map(Object.entries(recipeFiles).map(([k, v]) => [k.toLowerCase(), v]));
  const meta = isObj(config.infographic) ? config.infographic : {};
  const style = isObj(config.style) ? config.style : {};
  const panels = [];
  (Array.isArray(config.panels) ? config.panels : []).forEach((p, k) => {
    // A panel names its file, or (in a batch) its technique.
    if (!isObj(p) || (!p.file && !p.technique)) { problems.push({ key: 'infographic.problem_panel', params: { n: k + 1 } }); return; }
    let recipe;
    let recipeFile = '';
    if (typeof p.recipe === 'string' && p.recipe.trim()) {
      recipeFile = p.recipe.trim();
      const found = byName.get(recipeFile.toLowerCase()) ?? byName.get(recipeFile.split('/').pop().toLowerCase());
      if (!isObj(found)) { problems.push({ key: 'infographic.problem_recipe_missing', params: { n: k + 1, name: recipeFile } }); return; }
      // The recipe file's own list of data and export are its own business.
      const { files: _f, source: _s, export: _e, recipe: _meta, ...data } = found;
      const layered = layerRecipe(data, style, p.override);
      recipe = layered.recipe;
      for (const n of layered.notes) notes.push({ panel: k + 1, file: recipeFile, ...n });
    } else {
      recipe = deepMerge(style, isObj(p.recipe) ? p.recipe : {});
    }
    panels.push({
      file: p.file ? str(p.file) : '',
      ...(p.technique ? { technique: str(p.technique).toLowerCase() } : {}),
      span: Number.isInteger(p.span) && p.span > 0 ? p.span : 1,
      recipe,
      ...(recipeFile ? { recipeFile } : {}),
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
    qr: ps.qr === true,
  } : null;
  const src = isObj(config.source) ? config.source : null;
  const source = src?.doi ? { doi: str(src.doi) } : src?.url ? { url: str(src.url) } : null;
  const exportList = (Array.isArray(config.export) ? config.export : isObj(config.export) ? [config.export] : []);
  const outputs = exportList.filter(isObj).map((e, k) => ({
    name: str(e.name) || `${str(meta.name) || 'infographic'}${k ? `_${k + 1}` : ''}`,
    format: EXPORT_FORMATS.includes(e.format) ? e.format : 'pdf',
    poster: e.poster === true && (!!poster || isObj(config.page)),
    transparent: e.transparent === true,
    dpi: Number.isFinite(e.dpi) && e.dpi >= 72 && e.dpi <= 2400 ? Math.round(e.dpi) : 300,
    widthCm: Number.isFinite(e.width_cm) && e.width_cm > 0 && e.width_cm <= 500 ? e.width_cm : null,
  }));
  const page = isObj(config.page) ? config.page : null;
  if (exportList.some((e) => isObj(e) && e.poster === true) && !poster && !page) problems.push({ key: 'infographic.problem_no_poster', params: {} });
  // batch: the infographic repeated for every sample of the folder
  // (services/sheets.js): files named {sample}_{technique}.
  const b = config.batch;
  const batch = b === true || isObj(b) ? {
    pattern: str(isObj(b) && b.pattern) || '{sample}_{technique}',
    sheets: !(isObj(b) && b.sheets === false),
    comparison: !(isObj(b) && b.comparison === false),
  } : null;
  if (batch && panels.some((p) => !p.technique)) problems.push({ key: 'infographic.problem_batch_technique', params: {} });
  return {
    batch,
    meta: { name: str(meta.name), description: str(meta.description), author: str(meta.author) },
    project: isObj(config.samples) || Array.isArray(config.samples) ? { project: config.project, legend: config.legend, samples: config.samples } : null,
    panels, mosaic, poster, page, outputs, problems, notes, source,
  };
}

/**
 * The file of each panel among the files given (by name): the first
 * match not used by an earlier panel, else (two panels from one file)
 * the first match. missing: panels with no file.
 */
export function assignFiles(panels, names) {
  const used = new Set();
  const files = [];
  const missing = [];
  panels.forEach((p, k) => {
    let re;
    re = safeRegExp(p.file, 'i');
    const matches = (n) => (re ? re.test(n) : n.toLowerCase().includes(p.file.toLowerCase()));
    let hit = names.findIndex((n, i) => !used.has(i) && matches(n));
    if (hit < 0) hit = names.findIndex(matches);
    if (hit < 0) { missing.push(k); files.push(null); return; }
    used.add(hit);
    files.push(hit);
  });
  return { files, missing };
}

// ── From the infographic built in the app to its YAML ──

const escapeRe = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const round = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)) : v);

/**
 * A panel's recipe from the figure's saved configuration
 * (services/config.js stateToConfig): units, treatment, columns, axes,
 * style, frame, series, annotations, and the zoom as `focus`.
 */
export function panelRecipe(config) {
  const r = {};
  if (config.data) r.data = { ...config.data };
  if (Array.isArray(config.pipeline) && config.pipeline.length) r.pipeline = config.pipeline.map((st) => ({ ...st }));
  if (config.columns) {
    r.columns = { x: config.columns.x ?? null };
    if (Array.isArray(config.columns.selected_y)) r.columns.selected_y = [...config.columns.selected_y];
    if (config.columns.discard?.length) r.columns.discard = [...config.columns.discard];
  }
  if (config.axis) r.axis = { x: { ...config.axis.x }, y: { ...config.axis.y } };
  if (config.graph) r.graph = { ...config.graph };
  if (config.frame) r.frame = { ...config.frame };
  if (config.series && Object.keys(config.series).length) r.series = JSON.parse(JSON.stringify(config.series));
  const v = config.view || {};
  const focus = {};
  if (Number.isFinite(v.minX) && Number.isFinite(v.maxX)) focus.x = [round(v.minX), round(v.maxX)];
  if (Number.isFinite(v.minY) && Number.isFinite(v.maxY)) focus.y = [round(v.minY), round(v.maxY)];
  if (focus.x || focus.y) r.focus = focus;
  if (config.annotations?.length) r.annotations = config.annotations.map((a) => ({ ...a }));
  return r;
}

// The text size of the notes that carry text, when a note gives none (plot/annotations.js).
const NOTE_TEXT_SIZE = { text: 13, bracket: 12, rect: 12, ellipse: 12, vline: 11, hline: 11 };

/**
 * A panel's recipe with all its text `factor` times larger: the figure's
 * sizes (pt, within their limits) and the size of each note that has
 * text (px). For a panel that prints too small on a page.
 */
export function scaleRecipeText(recipe, factor) {
  if (!(factor > 0)) return recipe;
  const r = JSON.parse(JSON.stringify(recipe || {}));
  const sizes = Object.fromEntries(Object.entries(resolveSizes(r.graph?.sizes)).map(([key, v]) => {
    const [lo, hi] = SIZE_LIMITS[key];
    return [key, Math.min(hi, Math.max(lo, Math.round(v * factor * 4) / 4))];
  }));
  r.graph = { ...(r.graph || {}), sizes };
  if (Array.isArray(r.annotations)) {
    r.annotations = r.annotations.map((a) => {
      const base = Number.isFinite(a?.size) ? a.size : NOTE_TEXT_SIZE[a?.type];
      return base ? { ...a, size: Math.round(base * factor * 2) / 2 } : a;
    });
  }
  return r;
}

/**
 * What every panel's recipe has in common (same value of a key of
 * frame, graph, data, axis.x, axis.y) moves to `style`; each panel
 * keeps what is its own. deepMerge(style, panel) gives each back whole.
 */
export function factorStyle(recipes) {
  const rest = recipes.map((r) => JSON.parse(JSON.stringify(r)));
  const style = {};
  if (rest.length < 2) return { style, rest };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const paths = [['frame'], ['graph'], ['data'], ['axis', 'x'], ['axis', 'y']];
  const at = (obj, path) => path.reduce((o, k) => (isObj(o) ? o[k] : undefined), obj);
  for (const path of paths) {
    const first = at(rest[0], path);
    if (!isObj(first)) continue;
    for (const [k, v] of Object.entries(first)) {
      if (!rest.every((r) => { const o = at(r, path); return isObj(o) && k in o && same(o[k], v); })) continue;
      let target = style;
      for (const p of path) target = (target[p] ||= {});
      target[k] = v;
      for (const r of rest) {
        delete at(r, path)[k];
        // Empty sections go away (axis.x, then axis).
        for (let d = path.length; d > 0; d--) {
          const parent = d > 1 ? at(r, path.slice(0, d - 1)) : r;
          if (isObj(parent[path[d - 1]]) && !Object.keys(parent[path[d - 1]]).length) delete parent[path[d - 1]];
        }
      }
    }
  }
  return { style, rest };
}

/**
 * The YAML (as an object, for services/yaml.js stringifyYAML) of an
 * infographic built in the app. mosaic: the mosaic state (panels with
 * fileName and recipe, poster with logo.name); project: the samples
 * (services/samples.js projectToConfig output), or null.
 * Returns { config, skipped } — skipped: panels with no file to name.
 */
export function infographicToConfig(mosaic, { project = null } = {}) {
  const name = mosaic.name || 'Infografía';
  const skipped = [];
  const kept = [];
  (mosaic.panels || []).forEach((p, k) => {
    if (!p.fileName || !p.recipe) skipped.push(k); else kept.push(p);
  });
  // What all panels share is written once, in `style`.
  const { style, rest } = factorStyle(kept.map((p) => p.recipe));
  const panels = kept.map((p, i) => ({ file: `^${escapeRe(p.fileName)}$`, ...((p.span || 1) > 1 ? { span: p.span } : {}), recipe: rest[i] }));
  const base = name.replace(/\s+/g, '_');
  const print = mosaic.print || {};
  const out = {
    vispectra: 'infographic',
    infographic: { name },
  };
  if (project?.samples && Object.keys(project.samples).length) {
    out.project = project.project || '';
    out.legend = project.legend || 'sample';
    out.samples = project.samples;
  }
  if (Object.keys(style).length) out.style = style;
  out.mosaic = {
    columns: mosaic.columns, gap: mosaic.gap, letters: mosaic.letters,
    letter_position: mosaic.letterPosition, letter_size: mosaic.letterSize, legend: mosaic.legend,
  };
  out.panels = panels;
  out.export = [{ name: base, format: 'pdf' }];
  const ps = mosaic.poster;
  if (ps) {
    out.export.push(
      { name: `${base}_cartel`, format: 'pdf', poster: true },
      { name: `${base}_cartel`, format: 'png', poster: true, dpi: print.dpi || 300, ...(print.widthCm ? { width_cm: print.widthCm } : {}) },
    );
    out.poster = {
      title: ps.title || '', subtitle: ps.subtitle || '', authors: ps.authors || '',
      notes: (ps.notes || []).filter(Boolean), footer: ps.footer || '',
      ...(ps.logo?.name ? { logo: `^${escapeRe(ps.logo.name)}$` } : {}),
      accent: ps.accent || '#1f4e79',
      ...(ps.qr ? { qr: true } : {}),
    };
  }
  if (mosaic.page) {
    // The pictures go by their file name (the folder carries them), never inline.
    const clean = (b) => { const { href, ...rest } = b; return rest; };
    out.page = { ...mosaic.page, blocks: (mosaic.page.blocks || []).map(clean) };
    if (!ps) out.export.push({ name: `${base}_cartel`, format: 'pdf', poster: true });
  }
  if (mosaic.deposit?.doi) out.source = { doi: mosaic.deposit.doi };
  else if (mosaic.deposit?.url) out.source = { url: mosaic.deposit.url };
  return { config: out, skipped };
}
