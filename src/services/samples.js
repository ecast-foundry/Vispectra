// ============================================================
// SERVICES — SAMPLES: one identity per sample, across every figure
// ============================================================
// A project holds the samples of a work. Each one has an id (like a
// LaTeX \label), a name and a style. A series that belongs to a sample
// is drawn in the sample's style in every figure: the same colour,
// marker and line in the UV-vis, the Raman and the XRD of that sample.
//
//   project = {
//     name: 'Thesis',
//     legend: 'sample' | 'series',      // legend entry of a linked series
//     samples: [{ id, name, color, marker, line, match: [patterns] }],
//   }
//
// A series is linked:
//   1. by hand: seriesConfig[i].sample = id ('none': never linked);
//   2. by its name: the sample's id, its name (3+ characters) or one of
//      its patterns appears in the series name (case ignored; /re/flags
//      for a regular expression);
//   3. by the file name, when the file has a single series.
// Series of no sample take the palette without the samples' colours, so
// a comparison with other samples never borrows the colour of yours.
// Several series of one sample in one figure share its colour and take
// different line styles.
//
// Pure: no DOM. The YAML form is { vispectra: project, project, legend,
// samples: { id: { name, color, marker, line, match } } }.
// ============================================================

import { safeRegExp } from './safeRegex.js';
import { MARKER_SHAPES } from '../plot/markers.js';

export const LINE_STYLES = ['solid', 'dashed', 'dotted', 'dashdot'];
const HEX = /^#[0-9a-f]{6}$/i;

export function emptyProject() {
  return { name: '', legend: 'sample', samples: [] };
}

/** A pattern as a test: '/re/flags' is a regular expression, else a case-free substring. */
function patternTest(p) {
  const m = /^\/(.+)\/([a-z]*)$/.exec(String(p));
  if (m) {
    // Refused if it could freeze the tab (services/safeRegex.js).
    const re = safeRegExp(m[1], (m[2].includes('i') ? m[2] : `${m[2]}i`).replace(/[^gimsuy]/g, '').replace('g', ''));
    return re ? (s) => re.test(s) : () => false;
  }
  const needle = String(p).trim().toLowerCase();
  return needle ? (s) => s.toLowerCase().includes(needle) : () => false;
}

/** Every test that recognises a sample: its id, its name (3+ chars), its patterns. */
function testsOf(sample) {
  const words = [sample.id, ...(String(sample.name || '').trim().length >= 3 ? [sample.name] : []), ...(sample.match || [])];
  return words.filter((w) => w !== undefined && w !== null && String(w).trim()).map((w) => ({ word: String(w), test: patternTest(w) }));
}

/**
 * The sample a text names, or null. When several do, the most specific
 * (the longest word that matched: "N-TiO2_xrd" is N-TiO2, not TiO2);
 * on a tie, the first in the project's order.
 */
export function sampleForText(project, text) {
  if (!text) return null;
  let best = null, bestLen = -1;
  for (const s of project?.samples || []) {
    for (const { word, test } of testsOf(s)) {
      if (word.length > bestLen && test(String(text))) { best = s.id; bestLen = word.length; }
    }
  }
  return best;
}

/**
 * The sample of each plotted series: { [index]: { id, how } } with how
 * 'manual' | 'name' | 'file'. Series of no sample are left out.
 * @param {object} project
 * @param {number[]} indices         plotted series
 * @param {(i:number)=>string} nameOf  the series' own name (from the file)
 * @param {object} seriesConfig
 * @param {string} [fileName]
 */
export function linkSeries(project, indices, nameOf, seriesConfig = {}, fileName = '') {
  const known = new Set((project?.samples || []).map((s) => s.id));
  const out = {};
  for (const i of indices) {
    const manual = seriesConfig[i]?.sample;
    if (manual === 'none') continue;
    if (manual && known.has(manual)) { out[i] = { id: manual, how: 'manual' }; continue; }
    const byName = sampleForText(project, nameOf(i));
    if (byName) out[i] = { id: byName, how: 'name' };
  }
  const free = indices.filter((i) => !out[i] && seriesConfig[i]?.sample !== 'none');
  if (indices.length === 1 && free.length === 1 && fileName) {
    const byFile = sampleForText(project, fileName.replace(/\.[^.]+$/, ''));
    if (byFile) out[free[0]] = { id: byFile, how: 'file' };
  }
  return out;
}

/** Colours of the palette that no sample has taken (the whole palette if all are). */
export function freePalette(project, palette) {
  const taken = new Set((project?.samples || []).map((s) => String(s.color || '').toLowerCase()));
  const free = palette.filter((c) => !taken.has(String(c).toLowerCase()));
  return free.length ? free : palette;
}

/**
 * Writes the style of the samples into the series config of a figure.
 * Linked series: the sample's colour, marker and line (the next line
 * styles for a second, third… series of the same sample), and the
 * sample's name as legend entry when project.legend is 'sample' and the
 * sample has one series in the figure. Other series: if their colour is
 * a sample's, the next free colour of the palette (unless styles are
 * locked). Returns the links.
 */
export function applySamples(project, seriesConfig, indices, { nameOf = () => '', fileName = '', palette = [], locked = false } = {}) {
  const links = linkSeries(project, indices, nameOf, seriesConfig, fileName);
  const byId = new Map((project?.samples || []).map((s) => [s.id, s]));
  const count = {};
  for (const i of indices) if (links[i]) count[links[i].id] = (count[links[i].id] || 0) + 1;
  const seen = {};
  for (const i of indices) {
    const conf = (seriesConfig[i] = seriesConfig[i] || {});
    const link = links[i];
    if (link) {
      const s = byId.get(link.id);
      const k = (seen[link.id] = (seen[link.id] ?? -1) + 1);
      if (HEX.test(s.color || '')) conf.color = s.color;
      // Its shape, whenever the figure draws shapes (markers on, points only).
      if (s.marker) conf.sampleMarker = s.marker; else delete conf.sampleMarker;
      if (conf.style !== 'points' && conf.style !== 'sticks') {
        const base = LINE_STYLES.indexOf(s.line);
        conf.style = LINE_STYLES[((base < 0 ? 0 : base) + k) % LINE_STYLES.length];
      }
      conf.sampleLabel = (project.legend || 'sample') === 'sample' && count[link.id] === 1 ? (s.name || s.id) : null;
      conf.linkedSample = link.id;
    } else {
      delete conf.sampleLabel;
      delete conf.linkedSample;
      delete conf.sampleMarker;
    }
  }
  if (!locked && palette.length) {
    const reserved = new Set((project?.samples || []).map((s) => String(s.color || '').toLowerCase()));
    const free = freePalette(project, palette);
    let k = 0;
    for (const i of indices) {
      if (links[i]) continue;
      const conf = seriesConfig[i];
      if (conf.color && reserved.has(String(conf.color).toLowerCase())) conf.color = free[k % free.length];
      k++;
    }
  }
  return links;
}

/** A new sample with a colour and a marker no other sample has. */
export function newSample(project, { id, name = '', color = null, marker = null, palette = [] } = {}) {
  const samples = project.samples || [];
  const used = new Set(samples.map((s) => String(s.color || '').toLowerCase()));
  const usedM = new Set(samples.map((s) => s.marker));
  let base = String(id || name || 'S').trim().replace(/\s+/g, '-') || 'S';
  let sid = base, n = 2;
  while (samples.some((s) => s.id === sid)) sid = `${base}-${n++}`;
  return {
    id: sid,
    name: name || '',
    color: HEX.test(color || '') && !used.has(color.toLowerCase()) ? color : (palette.find((c) => !used.has(c.toLowerCase())) || palette[samples.length % Math.max(1, palette.length)] || '#1f77b4'),
    marker: marker && MARKER_SHAPES.includes(marker) && !usedM.has(marker) ? marker : (MARKER_SHAPES.find((m) => !usedM.has(m)) || MARKER_SHAPES[samples.length % MARKER_SHAPES.length]),
    line: 'solid',
    match: [],
  };
}

/** Gives every sample without a colour or a shape one no other sample has. */
export function completeProject(project, palette = []) {
  const done = { ...project, samples: [] };
  for (const s of project.samples || []) {
    const filler = newSample(done, { id: '__', palette });
    done.samples.push({ ...s, color: s.color || filler.color, marker: s.marker || filler.marker });
  }
  return done;
}

// ── YAML form ───────────────────────────────────────────────

export function isProjectConfig(config) {
  return !!config && typeof config === 'object' && (config.vispectra === 'project' || (config.samples && typeof config.samples === 'object' && !config.pipeline && !config.recipe));
}

/** The project in a parsed YAML (unknown fields dropped, styles checked). */
export function projectFromConfig(config) {
  const p = emptyProject();
  if (typeof config.project === 'string') p.name = config.project;
  if (config.legend === 'series') p.legend = 'series';
  const entries = Array.isArray(config.samples)
    ? config.samples.map((s) => [s?.id, s])
    : Object.entries(config.samples || {});
  for (const [id, raw] of entries) {
    if (id === undefined || id === null || String(id).trim() === '') continue;
    const s = raw && typeof raw === 'object' ? raw : { name: String(raw ?? '') };
    const match = Array.isArray(s.match) ? s.match.map(String) : s.match ? [String(s.match)] : [];
    p.samples.push({
      id: String(id),
      name: s.name ? String(s.name) : '',
      color: HEX.test(String(s.color || '')) ? String(s.color).toLowerCase() : null,
      marker: MARKER_SHAPES.includes(s.marker) ? s.marker : null,
      line: LINE_STYLES.includes(s.line) ? s.line : 'solid',
      match,
    });
  }
  return p;
}

export function projectToConfig(project) {
  const samples = {};
  for (const s of project.samples || []) {
    samples[s.id] = {
      name: s.name || '',
      color: s.color || null,
      marker: s.marker || null,
      line: s.line || 'solid',
      match: s.match || [],
    };
  }
  return { vispectra: 'project', project: project.name || '', legend: project.legend || 'sample', samples };
}
