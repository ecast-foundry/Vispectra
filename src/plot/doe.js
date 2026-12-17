// ============================================================
// PLOT — FIGURES OF A DESIGNED EXPERIMENT
// ============================================================
// Drawn from an analysis (science/doe/index.js analyzeDesign) into the
// same <svg> as any figure, with the figure's sizes, type and colours, so
// they export, check and print as the rest:
//
//   contour     two factors, the others fixed (said under the plot):
//               filled bands of the colour map, labelled contour lines,
//               the runs, a colour bar with ticks
//   ternary     three mixture components (the others fixed): the simplex
//               in real proportions, the region the bounds allow, contours
//   surface3d   the fitted surface as a mesh, turned by azimuth and
//               elevation (painter's order), with the runs and their
//               residual stems
//   pareto      |t| of each term (or |effect| / PSE when no error is left),
//               with the 5 % line (Lenth's margin of error)
//   halfnormal  |effects| against half-normal quantiles
//   effects     each factor's main effect (the others at their centre)
//   interaction two factors: the response along one at the low and high
//               of the other
//   trace       Cox trace of a mixture: each component moved from the
//               centroid, the others in proportion
//   predicted   predicted against observed, with the 1:1 line
//   overlay     every response with a goal: the region where all of them
//               are met, shaded, and the limit of each
//   sn_effects  Taguchi: each factor's mean S/N at each level (dB), the
//               grand mean dashed, the best level marked
// ============================================================

import { state } from './state.js';
import { sizesPx } from './sizes.js';
import { getFontStack, textWidth } from './renderer.js';
import { niceTicks } from './ticks.js';
import { mapColor } from './colormap.js';
import { drawColorBar, colorBarWidth } from './colorBar.js';
import { setSvgRichText } from './richText.js';
import { regionGrid, desirability } from '../science/doe/desirability.js';
import { tQuantile } from '../science/core/distributions.js';
import { SVG_NS } from '../util/dom.js';
import { t } from '../i18n.js';

export const DOE_FIGURES = ['contour', 'ternary', 'surface3d', 'pareto', 'halfnormal', 'effects', 'interaction', 'trace', 'predicted', 'overlay', 'sn_effects'];
const SERIES = ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#000000'];
const fmt = (v, d = null) => {
  if (!Number.isFinite(v)) return '—';
  const dd = d ?? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 1 ? 2 : 3);
  return v.toFixed(dd).replace(/^-0(\.0+)?$/, '0$1');
};

/** The figure kinds that make sense for an analysis. */
export function figuresFor(a) {
  const sn = a?.taguchi?.some((tg) => tg.factors.some((f) => f.levels.length >= 2 && Number.isFinite(f.delta)));
  if (!a?.fits?.some((f) => f.fit)) return sn ? ['sn_effects'] : [];
  // Taguchi's analysis: its figure first.
  const out = sn ? ['sn_effects'] : [];
  const numeric = a.table.variables.filter((v) => v.numeric).length;
  const numericFactors = a.table.factors.filter((f) => f.type === 'numeric').length;
  if (a.table.mixture) {
    if (a.table.components.length >= 3) out.push('ternary', 'surface3d');
    out.push('trace');
    // Under process factors: their own map at a fixed blend, and the t of each term.
    if (numericFactors >= 2) out.push('contour');
    if (a.table.factors.length) out.push('pareto');
  } else {
    if (numeric >= 2) out.push('contour', 'surface3d');
    out.push('effects');
    if (a.table.factors.length >= 2) out.push('interaction');
    if (a.fits.some((f) => f.effects)) out.push('halfnormal');
    out.push('pareto');
  }
  out.push('predicted');
  if (a.fits.filter((f) => f.fit && f.response.goal !== 'none').length >= 1 && (a.table.mixture ? a.table.components.length >= 3 : numeric >= 2)) out.push('overlay');
  return out;
}

/** design.figure with defaults for an analysis: { kind, response, axes, fixed, levels, azimuth, elevation, map }. */
export function resolveDoeFigure(cfg = {}, a) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  const kinds = figuresFor(a);
  const kind = DOE_FIGURES.includes(c.kind) && kinds.includes(c.kind) ? c.kind : kinds[0] || null;
  const fits = (a?.fits || []).filter((f) => f.fit);
  const fit = fits.find((f) => f.response.name === c.response) || fits[0] || null;
  // Which variables the figure is drawn over: the components, or (a
  // contour map, and any design without components) the factors.
  const space = a?.table?.mixture && kind !== 'contour' ? 'mixture' : 'process';
  const names = space === 'mixture' ? a.table.components.map((x) => x.name) : (a?.table?.factors || []).map((x) => x.name);
  const axes = Array.isArray(c.axes) ? c.axes.filter((n) => names.includes(n)).slice(0, space === 'mixture' ? 3 : 2) : [];
  const want = space === 'mixture' ? 3 : 2;
  for (const n of names) if (axes.length < want && !axes.includes(n) && (space === 'mixture' || a.table.factors.find((f) => f.name === n)?.type === 'numeric')) axes.push(n);
  return {
    kind, fit, axes, space,
    fixed: c.fixed && typeof c.fixed === 'object' ? c.fixed : {},
    levels: Number.isInteger(c.levels) && c.levels >= 3 && c.levels <= 20 ? c.levels : 8,
    azimuth: Number.isFinite(c.azimuth) ? ((c.azimuth % 360) + 360) % 360 : 35,
    elevation: Number.isFinite(c.elevation) ? Math.max(5, Math.min(85, c.elevation)) : 25,
    map: ['viridis', 'cividis', 'grey'].includes(c.map) ? c.map : 'viridis',
  };
}

// ── Drawing kit: the figure's sizes, type and colours ──
function kit(svg) {
  const SZ = sizesPx(state.graphConfig.sizes);
  const fontStack = getFontStack(state.graphConfig.fontFamily);
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const AXIS_C = HEX.test(state.graphConfig.axisColor || '') ? state.graphConfig.axisColor : '#000';
  const NUM_C = AXIS_C === '#000' ? '#333' : AXIS_C;
  const k = SZ.tick / 12;
  const el = (tag, attrs = {}, parent = svg) => {
    const e = document.createElementNS(SVG_NS, tag);
    for (const [a, v] of Object.entries(attrs)) if (v !== null && v !== undefined) e.setAttribute(a, String(v));
    parent.appendChild(e);
    return e;
  };
  const text = (x, y, s, { size = SZ.tick, anchor = 'middle', weight = null, rotate = 0, color = NUM_C, parent = svg, rich = false, halo = false } = {}) => {
    const e = el('text', {
      x: fmt(x, 2), y: fmt(y, 2), 'font-size': `${size}px`, 'font-family': fontStack, fill: color, 'text-anchor': anchor,
      ...(weight ? { 'font-weight': weight } : {}),
      ...(rotate ? { transform: `rotate(${rotate} ${fmt(x, 2)} ${fmt(y, 2)})` } : {}),
      ...(halo ? { stroke: '#ffffff', 'stroke-width': 3 * k, 'paint-order': 'stroke', 'stroke-linejoin': 'round' } : {}),
    }, parent);
    if (rich) setSvgRichText(e, s, { subscripts: true }); else e.textContent = s;
    return e;
  };
  const measure = (s, size = SZ.tick, weight = '') => textWidth(s, size, fontStack, weight);
  return { SZ, fontStack, AXIS_C, NUM_C, AXIS_W: SZ.axis, k, el, text, measure, TICK: SZ.tickLength };
}

/** A frame with nice ticks on X and Y and their titles. → { mx, my, plot } */
function cartesian(K, { left, top, width, height, x: [x0, x1], y: [y0, y1], xTitle, yTitle, yTicks = true, xLabels = null }) {
  const { el, text, SZ, AXIS_C, AXIS_W, TICK, k } = K;
  const mx = (v) => left + ((v - x0) / (x1 - x0 || 1)) * width;
  const my = (v) => top + height - ((v - y0) / (y1 - y0 || 1)) * height;
  el('rect', { x: left, y: top, width, height, fill: 'none', stroke: AXIS_C, 'stroke-width': AXIS_W });
  if (xLabels) {
    xLabels.forEach(({ v, label }) => {
      el('line', { x1: mx(v), x2: mx(v), y1: top + height, y2: top + height - TICK, stroke: AXIS_C, 'stroke-width': AXIS_W });
      text(mx(v), top + height + SZ.tick + 6 * k, label, { rich: true });
    });
  } else {
    const xt = niceTicks(x0, x1, Math.max(2, Math.round(width / (70 * k))));
    for (const v of xt.values) {
      el('line', { x1: mx(v), x2: mx(v), y1: top + height, y2: top + height - TICK, stroke: AXIS_C, 'stroke-width': AXIS_W });
      text(mx(v), top + height + SZ.tick + 6 * k, fmt(v, xt.decimals));
    }
  }
  if (yTicks) {
    const yt = niceTicks(y0, y1, Math.max(2, Math.round(height / (50 * k))));
    for (const v of yt.values) {
      el('line', { x1: left, x2: left + TICK, y1: my(v), y2: my(v), stroke: AXIS_C, 'stroke-width': AXIS_W });
      text(left - 6 * k, my(v) + SZ.tick * 0.35, fmt(v, yt.decimals), { anchor: 'end' });
    }
  }
  if (xTitle) text(left + width / 2, top + height + SZ.tick + SZ.label + 16 * k, xTitle, { size: SZ.label, weight: 'bold', color: '#222', rich: true });
  if (yTitle) text(left - (K.yNumW || 40 * k) - 14 * k, top + height / 2, yTitle, { size: SZ.label, weight: 'bold', color: '#222', rotate: -90, rich: true });
  return { mx, my };
}

/** Width of the widest Y number of a range. */
function yNumWidth(K, y0, y1, height) {
  const yt = niceTicks(y0, y1, Math.max(2, Math.round(height / (50 * K.k))));
  return Math.max(10, ...yt.values.map((v) => K.measure(fmt(v, yt.decimals))));
}

// ── Contours on triangles: one algorithm for the square grid (two
//    triangles a cell) and the simplex ──
/** Segments of the level line z = c over triangles [[p, q, r]] with values [[zp, zq, zr]]. */
function isoSegments(tris, zs, c) {
  const segs = [];
  tris.forEach((tri, n) => {
    const z = zs[n];
    const pts = [];
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      const a = z[i] - c, b = z[j] - c;
      if ((a < 0 && b >= 0) || (a >= 0 && b < 0)) {
        const f = a / (a - b);
        pts.push([tri[i][0] + f * (tri[j][0] - tri[i][0]), tri[i][1] + f * (tri[j][1] - tri[i][1])]);
      }
    }
    if (pts.length === 2) segs.push(pts);
  });
  return segs;
}

/** Levels: round values over the range. */
const levelsOf = (lo, hi, n) => niceTicks(lo, hi, n);

/** Filled bands (one path per band) and labelled contour lines. */
function drawBands(K, tris, zs, { lo, hi, levels, map, clip = null }) {
  const { el, text, k, SZ } = K;
  const lv = levelsOf(lo, hi, levels);
  const edges = [lo, ...lv.values.filter((v) => v > lo && v < hi), hi];
  const bandOf = (z) => { let b = 0; while (b < edges.length - 2 && z >= edges[b + 1]) b++; return b; };
  const g = el('g', { class: 'doe-bands', ...(clip ? { 'clip-path': `url(#${clip})` } : {}) });
  const paths = edges.slice(0, -1).map(() => []);
  tris.forEach((tri, n) => {
    const zc = (zs[n][0] + zs[n][1] + zs[n][2]) / 3;
    if (!Number.isFinite(zc)) return;
    paths[bandOf(zc)].push(`M${tri.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}Z`);
  });
  paths.forEach((d, b) => {
    if (!d.length) return;
    // The colour of the band's middle value, as the colour bar shows it.
    const color = mapColor(map, ((edges[b] + edges[b + 1]) / 2 - lo) / (hi - lo || 1));
    // A thin stroke of the same colour hides the seams between triangles.
    el('path', { d: d.join(''), fill: color, stroke: color, 'stroke-width': 0.6, 'stroke-linejoin': 'round' }, g);
  });
  contourLines(K, tris, zs, lv, lo, hi);
  return { min: lo, max: hi };
}

/**
 * What a figure leaves fixed, in real values: components (at the value
 * asked, else the best blend, else the design's mean) and factors (at the
 * value asked, else the best point's, else the middle or first level).
 */
function fixedValues(a, fig) {
  const tb = a.table;
  const q = tb.components.length;
  const best = a.best?.real || null;
  const comps = tb.components.map((c, i) => {
    const v = Number(fig.fixed[c.name]);
    if (Number.isFinite(v)) return v;
    if (best && Number.isFinite(best[i])) return best[i];
    const col = tb.real.map((r) => r[i]);
    return col.reduce((s, x) => s + x, 0) / (col.length || 1);
  });
  const facts = tb.factors.map((f, i) => {
    const asked = fig.fixed[f.name];
    if (f.type === 'numeric') {
      if (Number.isFinite(Number(asked))) return Number(asked);
      // With components too, the best point's conditions (where the runs are).
      if (q && best && Number.isFinite(best[q + i])) return best[q + i];
      return (f.low + f.high) / 2;
    }
    if (f.levels.includes(String(asked))) return String(asked);
    return q && best && f.levels.includes(String(best[q + i])) ? String(best[q + i]) : f.levels[0];
  });
  return { comps, facts };
}

/** The point of the model with the plotted variables set and the rest fixed. */
function pointMaker(a, fig) {
  const tb = a.table;
  const q = tb.components.length;
  const space = fig.space || (tb.mixture ? 'mixture' : 'process');
  const { comps, facts } = fixedValues(a, fig);
  const fmtV = (v) => (typeof v === 'string' ? v : fmt(v));
  if (space === 'mixture') {
    const idx = fig.axes.map((n) => tb.components.findIndex((c) => c.name === n));
    const total = tb.total ?? 1;
    // Components not drawn: fixed; the three drawn share the rest.
    const fixed = tb.components.map((c, i) => (idx.includes(i) ? null : comps[i]));
    const rest = total - fixed.reduce((s, v) => s + (v ?? 0), 0);
    // The triangle drawn is the simplex of the L-pseudo-components of the
    // three: each at least its lower bound, the rest shared.
    const lows = idx.map((i) => tb.components[i].lower);
    const span = rest - lows.reduce((s, v) => s + v, 0);
    // The factors' coded columns at their fixed values (a mixture under
    // process conditions); the runs made at those conditions are drawn.
    const tail = tb.fromReal([...comps, ...facts]).slice(q);
    const notes = [
      ...tb.components.filter((_, i) => fixed[i] !== null).map((c) => `${c.name} = ${fmt(fixed[tb.components.indexOf(c)])}`),
      ...tb.factors.map((f, i) => `${f.name} = ${fmtV(facts[i])}`),
    ];
    return {
      idx, rest, lows, span, tail,
      // (a, b, c) of the triangle → real composition → model point.
      at: (fr) => {
        const real = fixed.map((v) => v ?? 0);
        idx.forEach((i, j) => { real[i] = lows[j] + fr[j] * span; });
        return { real, point: tb.fromReal([...real, ...facts]) };
      },
      // A real composition → (a, b, c) of the triangle.
      frOf: (real) => idx.map((i, j) => (real[i] - lows[j]) / (span || 1)),
      inBounds: (real) => tb.components.every((c, i) => real[i] >= c.lower - 1e-9 && real[i] <= c.upper + 1e-9),
      // A run (coded) made at the fixed conditions?
      here: (x) => tail.every((v, j) => Math.abs(x[q + j] - v) < 1e-6),
      note: notes.join(', '),
      factorNote: tb.factors.map((f, i) => `${f.name} = ${fmtV(facts[i])}`).join(', '),
    };
  }
  const vars = tb.variables;
  const fIdx = fig.axes.map((n) => tb.factors.findIndex((f) => f.name === n));
  // Everything at its fixed value, then the two drawn factors set.
  const base = tb.fromReal([...comps, ...facts]);
  const noteParts = [
    ...tb.components.map((c, i) => `${c.name} = ${fmt(comps[i])}`),
    ...tb.factors.filter((_, i) => !fIdx.includes(i)).map((f) => `${f.name} = ${fmtV(facts[tb.factors.indexOf(f)])}`),
  ];
  const varIdx = fIdx.map((i) => vars.findIndex((v) => v.factor === tb.factors[i]));
  // How far the runs go in coded units (a composite's axial points: ±α).
  const ext = varIdx.map((j) => Math.max(1, ...tb.coded.map((x) => Math.abs(x[j]))));
  const blend = base.slice(0, q);
  return {
    factors: fIdx.map((i) => tb.factors[i]), varIdx, ext,
    real: (qq, u) => { const f = tb.factors[fIdx[qq]]; return f.low + ((u + 1) / 2) * (f.high - f.low); },
    at: (u, v) => { const p = [...base]; p[varIdx[0]] = u; p[varIdx[1]] = v; return p; },
    // A run made with the fixed blend? (Always, with no components.)
    here: (x) => blend.every((v, j) => Math.abs(x[j] - v) < 1e-6),
    note: noteParts.join(', '),
  };
}

const respTitle = (fit) => fit.response.name;

/** The note under a plot: what is fixed. */
function fixedNote(K, x, y, note) {
  if (note) K.text(x, y, `${t('doe_fixed')}: ${note}`, { size: K.SZ.tick * 0.9, anchor: 'start', color: '#555', rich: true });
}

// ── Contour map ──
/** Filled bands on a rectangle of cells: cells of one band in a row joined, one path per band. */
function fillCells(K, { nx, ny, left, top, width, height, value, bandOf, colorOf, parent }) {
  const paths = new Map();
  const cw = width / nx, ch = height / ny;
  for (let j = 0; j < ny; j++) {
    let start = 0, cur = bandOf(value(0, j));
    for (let i = 1; i <= nx; i++) {
      const b = i < nx ? bandOf(value(i, j)) : Symbol('end');
      if (b === cur) continue;
      if (cur !== null && cur !== undefined) {
        if (!paths.has(cur)) paths.set(cur, []);
        const y = top + height - (j + 1) * ch;
        paths.get(cur).push(`M${(left + start * cw).toFixed(2)} ${y.toFixed(2)}h${((i - start) * cw).toFixed(2)}v${ch.toFixed(2)}h${(-(i - start) * cw).toFixed(2)}Z`);
      }
      start = i; cur = b;
    }
  }
  for (const [b, d] of paths) {
    const color = colorOf(b);
    K.el('path', { d: d.join(''), fill: color, stroke: color, 'stroke-width': 0.4 }, parent);
  }
}

/** Band edges over [lo, hi]. */
function bandEdges(lo, hi, levels) {
  const lv = levelsOf(lo, hi, levels);
  const edges = [lo, ...lv.values.filter((v) => v > lo && v < hi), hi];
  return { lv, edges, bandOf: (z) => { if (!Number.isFinite(z)) return null; let b = 0; while (b < edges.length - 2 && z >= edges[b + 1]) b++; return b; } };
}

/** Contour lines with their values over triangles. */
function contourLines(K, tris, zs, lv, lo, hi) {
  const { el, text, k, SZ } = K;
  const lines = el('g', { class: 'doe-contours', fill: 'none' });
  for (const c of lv.values) {
    if (!(c > lo && c < hi)) continue;
    const segs = isoSegments(tris, zs, c);
    if (!segs.length) continue;
    el('path', { d: segs.map(([a, b]) => `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`).join(''), stroke: '#ffffff', 'stroke-opacity': 0.85, 'stroke-width': Math.max(0.5, 0.8 * k) }, lines);
    // Its value on a line long enough to hold it.
    const length = segs.reduce((acc, [a, b]) => acc + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
    if (length < K.measure(fmt(c, lv.decimals)) * 3) continue;
    const mid = segs[Math.floor(segs.length / 2)];
    text((mid[0][0] + mid[1][0]) / 2, (mid[0][1] + mid[1][1]) / 2 + SZ.tick * 0.3, fmt(c, lv.decimals), { size: SZ.tick * 0.85, color: '#222', halo: true, parent: lines });
  }
}

/** The square of two factors, over the coded extent of the runs. */
function factorSquare(pm, plot, n) {
  const [ea, eb] = pm.ext;
  const u = (i) => -ea + (2 * ea * i) / n, v = (j) => -eb + (2 * eb * j) / n;
  const px = (x) => plot.left + ((x + ea) / (2 * ea)) * plot.width, py = (y) => plot.top + plot.height - ((y + eb) / (2 * eb)) * plot.height;
  const tris = [], pts = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const P = (ii, jj) => [px(u(ii)), py(v(jj))];
    const X = (ii, jj) => pm.at(u(ii), v(jj));
    tris.push([P(i, j), P(i + 1, j), P(i + 1, j + 1)]); pts.push([X(i, j), X(i + 1, j), X(i + 1, j + 1)]);
    tris.push([P(i, j), P(i + 1, j + 1), P(i, j + 1)]); pts.push([X(i, j), X(i + 1, j + 1), X(i, j + 1)]);
  }
  return { u, v, px, py, tris, pts, ea, eb };
}

function drawContour(svg, a, fig, K, W, H) {
  const { SZ, k, el } = K;
  const pm = pointMaker(a, fig);
  const [fa, fb] = pm.factors;
  const fit = fig.fit.fit;
  const [ea, eb] = pm.ext;
  const realA = [pm.real(0, -ea), pm.real(0, ea)], realB = [pm.real(1, -eb), pm.real(1, eb)];
  const nf = 90;
  const zf = (i, j) => fit.predict(pm.at(-ea + (2 * ea * (i + 0.5)) / nf, -eb + (2 * eb * (j + 0.5)) / nf));
  const cache = []; for (let i = 0; i < nf; i++) { cache.push([]); for (let j = 0; j < nf; j++) cache[i].push(zf(i, j)); }
  const all = cache.flat();
  const lo = Math.min(...all), hi = Math.max(...all);
  const barW = colorBarWidth({ min: lo, max: hi, height: H * 0.6, size: SZ.tick, titleSize: SZ.legend, k, title: respTitle(fig.fit), measure: (s, px) => K.measure(s, px) });
  K.yNumW = Math.max(K.measure(fmt(realB[1])), K.measure(fmt(realB[0]))) + 4;
  const left = K.yNumW + SZ.label + 30 * k, right = barW + 26 * k, top = 16 * k, bottom = SZ.tick + SZ.label + 34 * k + SZ.tick;
  const side = Math.min(W - left - right, H - top - bottom);
  const plot = { left, top, width: side, height: side };
  const { edges, lv, bandOf } = bandEdges(lo, hi, fig.levels);
  const g = el('g', { class: 'doe-bands' });
  fillCells(K, { nx: nf, ny: nf, ...plot, value: (i, j) => cache[i][j], bandOf, colorOf: (b) => mapColor(fig.map, ((edges[b] + edges[b + 1]) / 2 - lo) / (hi - lo || 1)), parent: g });
  const sq = factorSquare(pm, plot, 40);
  contourLines(K, sq.tris, sq.pts.map((tr) => tr.map((x) => fit.predict(x))), lv, lo, hi);
  cartesian(K, { ...plot, x: realA, y: realB, xTitle: fa.name, yTitle: fb.name });
  const [ia, ib] = pm.varIdx;
  const runs = el('g', { class: 'doe-runs' });
  const seen = new Set();
  a.table.coded.forEach((x) => {
    if (!pm.here(x)) return;
    const key = `${x[ia]}|${x[ib]}`;
    if (seen.has(key)) return;
    seen.add(key);
    el('circle', { cx: fmt(sq.px(x[ia]), 2), cy: fmt(sq.py(x[ib]), 2), r: 2.6 * k, fill: '#ffffff', stroke: '#000', 'stroke-width': Math.max(0.5, 0.8 * k) }, runs);
  });
  drawColorBar(svg, {
    x: plot.left + plot.width + 16 * k, top: plot.top, height: plot.height, min: lo, max: hi, color: (v) => mapColor(fig.map, (v - lo) / (hi - lo || 1)),
    title: respTitle(fig.fit), size: SZ.tick, titleSize: SZ.legend, k, fontStack: K.fontStack, numColor: K.NUM_C, axisColor: K.AXIS_C, axisWidth: K.AXIS_W,
    format: (v, d) => fmt(v, d), setText: (e, s2) => setSvgRichText(e, s2, { subscripts: true }),
  });
  fixedNote(K, plot.left, plot.top + plot.height + SZ.tick + SZ.label + 32 * k + SZ.tick * 0.5, pm.note);
  return { width: W, height: H };
}

// ── Ternary plot ──
function ternaryGeometry(left, top, side) {
  const h = (side * Math.sqrt(3)) / 2;
  // Vertices: the first component on top, the second bottom left, the third bottom right.
  const A = [left + side / 2, top], B = [left, top + h], C = [left + side, top + h];
  const at = ([a, b, c]) => { const s = a + b + c || 1; return [(a * A[0] + b * B[0] + c * C[0]) / s, (a * A[1] + b * B[1] + c * C[1]) / s]; };
  return { A, B, C, h, at };
}

function drawTernary(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const pm = pointMaker(a, fig);
  const names = fig.axes;
  const barW = colorBarWidth({ min: 0, max: 1, height: H * 0.6, size: SZ.tick, titleSize: SZ.legend, k, title: respTitle(fig.fit), measure: (s, px) => K.measure(s, px) });
  const top = SZ.label + 22 * k, bottom = SZ.label + SZ.tick + 40 * k;
  const side = Math.min(W - barW - 70 * k, ((H - top - bottom) * 2) / Math.sqrt(3));
  const left = (W - barW - 30 * k - side) / 2 + 10 * k;
  const geo = ternaryGeometry(left, top, side);
  const n = 48;
  const tris = [], zs = [];
  const val = (i, j) => {
    const fr = [i / n, j / n, (n - i - j) / n];
    const { real, point } = pm.at(fr);
    return pm.inBounds(real) ? fig.fit.fit.predict(point) : NaN;
  };
  const cache = new Map();
  const V = (i, j) => { const key = `${i},${j}`; if (!cache.has(key)) cache.set(key, val(i, j)); return cache.get(key); };
  const P = (i, j) => geo.at([i / n, j / n, (n - i - j) / n]);
  for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
    tris.push([P(i, j), P(i + 1, j), P(i, j + 1)]); zs.push([V(i, j), V(i + 1, j), V(i, j + 1)]);
    if (i + j < n - 1) { tris.push([P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]); zs.push([V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)]); }
  }
  const finiteZ = zs.flat().filter(Number.isFinite);
  const lo = Math.min(...finiteZ), hi = Math.max(...finiteZ);
  // Outside the bounds: light grey.
  el('path', { d: `M${geo.A.join(' ')}L${geo.B.join(' ')}L${geo.C.join(' ')}Z`, fill: '#ececec', stroke: 'none' });
  drawBands(K, tris.filter((_, q) => zs[q].every(Number.isFinite)), zs.filter((z) => z.every(Number.isFinite)), { lo, hi, levels: fig.levels, map: fig.map });
  // Grid every 0.2 of what the three take, and the frame.
  const gl = el('g', { stroke: '#000', 'stroke-opacity': 0.18, 'stroke-width': 0.5, fill: 'none' });
  for (let s = 1; s < 5; s++) {
    const f = s / 5;
    for (const [p, q] of [[[f, 1 - f, 0], [f, 0, 1 - f]], [[1 - f, f, 0], [0, f, 1 - f]], [[1 - f, 0, f], [0, 1 - f, f]]]) {
      const a1 = geo.at(p), b1 = geo.at(q);
      el('line', { x1: fmt(a1[0], 2), y1: fmt(a1[1], 2), x2: fmt(b1[0], 2), y2: fmt(b1[1], 2) }, gl);
    }
  }
  el('path', { d: `M${geo.A.join(' ')}L${geo.B.join(' ')}L${geo.C.join(' ')}Z`, fill: 'none', stroke: K.AXIS_C, 'stroke-width': K.AXIS_W });
  // Ticks along the edges, in the real proportion of each component.
  const tick = (comp, f) => fmt(pm.lows[comp] + f * pm.span, pm.rest >= 10 ? 0 : 2);
  for (let s = 1; s < 5; s++) {
    const f = s / 5;
    const pa = geo.at([f, 0, 1 - f]); text(pa[0] + 6 * k, pa[1] + SZ.tick * 0.35, tick(0, f), { anchor: 'start', size: SZ.tick * 0.85 });
    const pb = geo.at([1 - f, f, 0]); text(pb[0] - 6 * k, pb[1] + SZ.tick * 0.35, tick(1, f), { anchor: 'end', size: SZ.tick * 0.85 });
    const pc = geo.at([0, 1 - f, f]); text(pc[0], pc[1] + SZ.tick + 4 * k, tick(2, f), { size: SZ.tick * 0.85 });
  }
  text(geo.A[0], geo.A[1] - 8 * k, names[0], { size: SZ.label, weight: 'bold', color: '#222', rich: true });
  text(geo.B[0] - 4 * k, geo.B[1] + SZ.tick + SZ.label + 10 * k, names[1], { size: SZ.label, weight: 'bold', color: '#222', anchor: 'start', rich: true });
  text(geo.C[0] + 4 * k, geo.C[1] + SZ.tick + SZ.label + 10 * k, names[2], { size: SZ.label, weight: 'bold', color: '#222', anchor: 'end', rich: true });
  // The runs.
  const g = el('g', { class: 'doe-runs' });
  const seen = new Set();
  a.table.real.forEach((r, ri) => {
    // Only the runs made at the conditions drawn (process factors fixed).
    if (!pm.here(a.table.coded[ri])) return;
    const fr = pm.frOf(r);
    if (Math.abs(fr.reduce((acc, v) => acc + v, 0) - 1) > 1e-3) return;
    const key = fr.map((v) => v.toFixed(4)).join('|');
    if (seen.has(key)) return;
    seen.add(key);
    const p = geo.at(fr);
    el('circle', { cx: fmt(p[0], 2), cy: fmt(p[1], 2), r: 2.6 * k, fill: '#ffffff', stroke: '#000', 'stroke-width': Math.max(0.5, 0.8 * k) }, g);
  });
  drawColorBar(svg, {
    x: left + side + 30 * k, top, height: geo.h, min: lo, max: hi, color: (v) => mapColor(fig.map, (v - lo) / (hi - lo || 1)),
    title: respTitle(fig.fit), size: SZ.tick, titleSize: SZ.legend, k, fontStack: K.fontStack, numColor: K.NUM_C, axisColor: K.AXIS_C, axisWidth: K.AXIS_W,
    format: (v, d) => fmt(v, d), setText: (e, s) => setSvgRichText(e, s, { subscripts: true }),
  });
  fixedNote(K, left, top + geo.h + SZ.tick + SZ.label + 30 * k, pm.note);
  return { width: W, height: H };
}

// ── 3D surface ──
function drawSurface3d(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const az = (fig.azimuth * Math.PI) / 180, elv = (fig.elevation * Math.PI) / 180;
  const fit = fig.fit.fit;
  // The mesh in (u, v) of the base, and z.
  const polys = [];
  let base = null, labels = [];
  const pm = pointMaker(a, fig);
  if (fig.space === 'mixture') {
    const n = 24;
    const T = (fr) => { const s = Math.sqrt(3) / 2; return [fr[2] + fr[0] / 2 - 0.5, fr[0] * s - s / 3]; };
    const Z = (fr) => { const { real, point } = pm.at(fr); return pm.inBounds(real) ? fit.predict(point) : NaN; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      const f = (ii, jj) => [ii / n, jj / n, (n - ii - jj) / n];
      const tri = [f(i, j), f(i + 1, j), f(i, j + 1)];
      polys.push(tri.map((fr) => [...T(fr), Z(fr)]));
      if (i + j < n - 1) polys.push([f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)].map((fr) => [...T(fr), Z(fr)]));
    }
    base = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(T);
    labels = fig.axes.map((nm, i) => ({ at: base[i], name: nm }));
  } else {
    const n = 28;
    const [ea, eb] = pm.ext;
    const Z = (u, v) => fit.predict(pm.at(u * 2 * ea, v * 2 * eb));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const u0 = -0.5 + i / n, u1 = -0.5 + (i + 1) / n, v0 = -0.5 + j / n, v1 = -0.5 + (j + 1) / n;
      polys.push([[u0, v0, Z(u0, v0)], [u1, v0, Z(u1, v0)], [u1, v1, Z(u1, v1)], [u0, v1, Z(u0, v1)]]);
    }
    base = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    labels = [{ at: [0, -0.5], name: pm.factors[0].name, axis: 0 }, { at: [0.5, 0], name: pm.factors[1].name, axis: 1 }];
  }
  const zs = polys.flat().map((p) => p[2]).filter(Number.isFinite);
  const zlo = Math.min(...zs), zhi = Math.max(...zs);
  const zn = (z) => ((z - zlo) / (zhi - zlo || 1)) * 0.6 - 0.3;
  // View: turned by the azimuth around the vertical, tilted by the elevation.
  const view = ([x, y, z]) => {
    const xr = x * Math.cos(az) - y * Math.sin(az), yr = x * Math.sin(az) + y * Math.cos(az);
    return [xr, z * Math.cos(elv) + yr * Math.sin(elv), -yr * Math.cos(elv) + z * Math.sin(elv)];
  };
  const barW = colorBarWidth({ min: zlo, max: zhi, height: H * 0.6, size: SZ.tick, titleSize: SZ.legend, k, title: respTitle(fig.fit), measure: (s, px) => K.measure(s, px) });
  const scale = Math.min((W - barW - 60 * k) / 1.6, (H - 40 * k) / 1.35);
  const cx = (W - barW - 30 * k) / 2, cy = H / 2 + 0.05 * scale;
  const proj = (p) => { const [x, y] = view(p); return [cx + x * scale, cy - y * scale]; };
  const depth = (p) => view(p)[2];
  // The floor, then the faces far to near.
  const floorZ = -0.35;
  const fl = base.map((b) => proj([b[0], b[1], floorZ]));
  el('path', { d: `M${fl.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}Z`, fill: '#f4f4f4', stroke: K.AXIS_C, 'stroke-width': K.AXIS_W });
  const faces = polys.filter((pp) => pp.every((p) => Number.isFinite(p[2]))).map((pp) => {
    const q = pp.map((p) => [p[0], p[1], zn(p[2])]);
    return { q, d: q.reduce((s, p) => s + depth(p), 0) / q.length, z: pp.reduce((s, p) => s + p[2], 0) / pp.length };
  }).sort((x, y) => y.d - x.d);
  const g = el('g', { class: 'doe-surface', 'stroke-width': 0.3, 'stroke-linejoin': 'round' });
  for (const f of faces) {
    const color = mapColor(fig.map, (f.z - zlo) / (zhi - zlo || 1));
    el('path', { d: `M${f.q.map((p) => proj(p).map((v) => v.toFixed(2)).join(' ')).join('L')}Z`, fill: color, stroke: '#00000040' }, g);
  }
  // The runs above or below the surface, with their residual stems.
  const runs = el('g', { class: 'doe-runs' });
  fig.fit.rows.forEach((x, r) => {
    if (!pm.here(x)) return;
    let b2;
    if (fig.space === 'mixture') {
      const fr = pm.frOf(a.table.toReal(x));
      if (Math.abs(fr.reduce((s, v) => s + v, 0) - 1) > 1e-3) return;
      const s = Math.sqrt(3) / 2; b2 = [fr[2] + fr[0] / 2 - 0.5, fr[0] * s - s / 3];
    } else {
      const [ia, ib] = pm.varIdx;
      b2 = [x[ia] / (2 * pm.ext[0]), x[ib] / (2 * pm.ext[1])];
    }
    const top = proj([b2[0], b2[1], zn(fig.fit.y[r])]), on = proj([b2[0], b2[1], zn(fig.fit.fit.fitted[r])]);
    el('line', { x1: fmt(on[0], 2), y1: fmt(on[1], 2), x2: fmt(top[0], 2), y2: fmt(top[1], 2), stroke: '#000', 'stroke-width': Math.max(0.5, 0.8 * k) }, runs);
    el('circle', { cx: fmt(top[0], 2), cy: fmt(top[1], 2), r: 2.2 * k, fill: '#000' }, runs);
  });
  // Each axis named outside the floor, away from its centre on the page.
  const c0 = proj([0, 0, floorZ]);
  for (const l of labels) {
    const p = proj([l.at[0], l.at[1], floorZ]);
    const dx = p[0] - c0[0], dy = p[1] - c0[1], d = Math.hypot(dx, dy) || 1;
    const off = SZ.label * 1.4;
    const x = p[0] + (dx / d) * off, y = p[1] + (dy / d) * off;
    text(x, y + SZ.label * 0.35, l.name, { size: SZ.label, weight: 'bold', color: '#222', rich: true, anchor: Math.abs(dx / d) < 0.3 ? 'middle' : dx > 0 ? 'start' : 'end' });
  }
  // A vertical axis with the response's values, at the corner of the floor most to the left.
  const corner = base.map((b) => [b[0], b[1]]).sort((p, q) => proj([...p, floorZ])[0] - proj([...q, floorZ])[0])[0];
  const zt = niceTicks(zlo, zhi, 4);
  const za = proj([corner[0], corner[1], zn(zlo)]), zb = proj([corner[0], corner[1], zn(zhi)]);
  el('line', { x1: fmt(za[0], 2), y1: fmt(za[1], 2), x2: fmt(zb[0], 2), y2: fmt(zb[1], 2), stroke: K.AXIS_C, 'stroke-width': K.AXIS_W });
  for (const v of zt.values) {
    const p = proj([corner[0], corner[1], zn(v)]);
    el('line', { x1: fmt(p[0] - K.TICK, 2), y1: fmt(p[1], 2), x2: fmt(p[0], 2), y2: fmt(p[1], 2), stroke: K.AXIS_C, 'stroke-width': K.AXIS_W });
    text(p[0] - K.TICK - 3 * k, p[1] + SZ.tick * 0.35, fmt(v, zt.decimals), { anchor: 'end' });
  }
  drawColorBar(svg, {
    x: W - barW - 10 * k, top: H * 0.2, height: H * 0.6, min: zlo, max: zhi, color: (v) => mapColor(fig.map, (v - zlo) / (zhi - zlo || 1)),
    title: respTitle(fig.fit), size: SZ.tick, titleSize: SZ.legend, k, fontStack: K.fontStack, numColor: K.NUM_C, axisColor: K.AXIS_C, axisWidth: K.AXIS_W,
    format: (v, d) => fmt(v, d), setText: (e, s) => setSvgRichText(e, s, { subscripts: true }),
  });
  fixedNote(K, 10 * k, H - 8 * k, pm.note);
  return { width: W, height: H };
}

// ── Pareto chart of the terms ──
function drawPareto(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const f = fig.fit.fit;
  const saturated = !(f.n > f.p);
  const eff = fig.fit.effects;
  let items, crit, xTitle;
  if (saturated && eff) {
    items = eff.effects.map((e) => ({ term: e.term, v: Math.abs(e.effect) / eff.pse }));
    crit = eff.me / eff.pse;
    xTitle = t('doe_pareto_lenth');
  } else {
    // A component's own term is its blend's height, not an effect: its t
    // (against zero) means nothing, so it is left out.
    const blends = new Set(a.table.components.map((c) => c.name));
    items = f.coefficients.filter((c) => c.term !== 'Intercept' && !blends.has(c.term)).map((c) => ({ term: c.term, v: Math.abs(c.t) }));
    const df = f.n - f.p;
    crit = df > 0 ? tCrit(df) : NaN;
    xTitle = t('doe_pareto_t');
  }
  items = items.filter((i) => Number.isFinite(i.v)).sort((x, y) => y.v - x.v);
  const labW = Math.max(...items.map((i) => K.measure(i.term))) + 10 * k;
  // Room above the frame for the line's label (it never sits on a bar).
  const left = labW + 10 * k, top = (Number.isFinite(crit) ? SZ.tick * 0.85 + 10 * k : 0) + 14 * k, right = 20 * k, bottom = SZ.tick + SZ.label + 30 * k;
  const width = W - left - right, height = H - top - bottom;
  const vmax = Math.max(crit || 0, ...items.map((i) => i.v)) * 1.08;
  const { mx } = cartesian(K, { left, top, width, height, x: [0, vmax], y: [0, 1], xTitle, yTicks: false });
  const bh = Math.min(22 * k, (height / Math.max(1, items.length)) * 0.7);
  items.forEach((it, i) => {
    const yc = top + (height * (i + 0.5)) / items.length;
    const strong = Number.isFinite(crit) && it.v >= crit;
    el('rect', { x: left, y: fmt(yc - bh / 2, 2), width: fmt(mx(it.v) - left, 2), height: fmt(bh, 2), fill: strong ? '#0072B2' : '#b9b9b9' });
    text(left - 6 * k, yc + SZ.tick * 0.35, it.term, { anchor: 'end', rich: true });
  });
  if (Number.isFinite(crit)) {
    el('line', { x1: mx(crit), x2: mx(crit), y1: top, y2: top + height, stroke: '#D55E00', 'stroke-width': Math.max(0.6, k), 'stroke-dasharray': '5 3' });
    text(mx(crit), top - 6 * k, saturated ? `ME ${fmt(crit, 2)}` : `t(0.975) ${fmt(crit, 2)}`, { anchor: mx(crit) - left < width * 0.25 ? 'start' : 'middle', size: SZ.tick * 0.85, color: '#D55E00' });
  }
  return { width: W, height: H };
}

// Student t quantile at 0.975 (the 5 % two-sided line).
const tCrit = (df) => tQuantile(0.975, df);

// ── Half-normal plot of the effects ──
function drawHalfNormal(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const eff = fig.fit.effects;
  const items = eff.effects.map((e) => ({ term: e.term, v: Math.abs(e.effect) })).sort((x, y) => x.v - y.v);
  const m = items.length;
  items.forEach((it, i) => { it.q = normalQuantile(0.5 + 0.5 * ((i + 0.5) / m)); });
  const vmax = Math.max(...items.map((i) => i.v)) * 1.1 || 1;
  const qmax = Math.max(...items.map((i) => i.q)) * 1.1;
  K.yNumW = yNumWidth(K, 0, qmax, H);
  const left = K.yNumW + SZ.label + 26 * k, top = 14 * k, right = 20 * k, bottom = SZ.tick + SZ.label + 30 * k;
  const { mx, my } = cartesian(K, { left, top, width: W - left - right, height: H - top - bottom, x: [0, vmax], y: [0, qmax], xTitle: t('doe_abs_effect'), yTitle: t('doe_halfnormal_q') });
  // Significant: by its t test when the model leaves error, else beyond Lenth's margin.
  const pOf = Object.fromEntries(eff.effects.map((e) => [e.term, e.p]));
  const withError = fig.fit.fit.n > fig.fit.fit.p;
  // The line of effects that are only noise: through the origin, slope
  // 1 / σ of an effect (2 × the coefficients' SE, or Lenth's PSE).
  const sEff = withError ? 2 * (fig.fit.fit.coefficients.find((c) => c.term !== 'Intercept')?.se || NaN) : eff.pse;
  if (sEff > 0) {
    const vEnd = Math.min(vmax, qmax * sEff);
    el('line', { x1: mx(0), y1: my(0), x2: mx(vEnd), y2: my(vEnd / sEff), stroke: '#999', 'stroke-width': Math.max(0.5, 0.8 * k), 'stroke-dasharray': '4 3' });
  }
  items.forEach((it) => {
    const strong = withError ? pOf[it.term] < 0.05 : it.v >= eff.me;
    el('circle', { cx: fmt(mx(it.v), 2), cy: fmt(my(it.q), 2), r: 2.8 * k, fill: strong ? '#0072B2' : '#ffffff', stroke: strong ? '#0072B2' : '#000', 'stroke-width': Math.max(0.5, 0.8 * k) });
    if (strong) text(mx(it.v) - 5 * k, my(it.q) - 5 * k, it.term, { anchor: 'end', size: SZ.tick * 0.9, color: '#222', rich: true });
  });
  return { width: W, height: H };
}

// Acklam's approximation of the standard normal quantile.
export function normalQuantile(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) return -normalQuantile(1 - p);
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// ── Main effects: one panel per factor, one Y ──
function drawEffects(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const tb = a.table, f = fig.fit.fit;
  const centre = tb.variables.map(() => 0);
  const panels = tb.factors.map((fac) => {
    const cols = tb.variables.map((v, j) => (v.factor === fac ? j : -1)).filter((j) => j >= 0);
    if (fac.type === 'numeric') {
      const xs = Array.from({ length: 21 }, (_, i) => -1 + i / 10);
      return { fac, pts: xs.map((u) => { const p = [...centre]; p[cols[0]] = u; return [u, f.predict(p)]; }), ticks: [{ v: -1, label: fmt(fac.low) }, { v: 1, label: fmt(fac.high) }] };
    }
    const pts = fac.levels.map((lv, kk) => { const p = [...centre]; cols.forEach((j, q) => { p[j] = kk === q + 1 ? 1 : kk === 0 ? -1 : 0; }); return [kk, f.predict(p)]; });
    return { fac, pts, ticks: fac.levels.map((lv, kk) => ({ v: kk, label: lv })), categorical: true };
  });
  const ys = panels.flatMap((p) => p.pts.map((q) => q[1])).concat(fig.fit.y);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.08 || 1;
  K.yNumW = yNumWidth(K, y0 - pad, y1 + pad, H);
  const left = K.yNumW + SZ.label + 26 * k, top = 14 * k, right = 14 * k, bottom = SZ.tick + SZ.label + 30 * k;
  const gap = 10 * k;
  const pw = (W - left - right - gap * (panels.length - 1)) / panels.length;
  panels.forEach((p, i) => {
    const x0 = p.categorical ? -0.5 : -1.15, x1 = p.categorical ? p.fac.levels.length - 0.5 : 1.15;
    const K2 = { ...K, yNumW: K.yNumW };
    const { mx, my } = cartesian(K2, { left: left + i * (pw + gap), top, width: pw, height: H - top - bottom, x: [x0, x1], y: [y0 - pad, y1 + pad], xTitle: p.fac.name, yTitle: i === 0 ? respTitle(fig.fit) : null, yTicks: i === 0, xLabels: p.ticks });
    el('path', { d: `M${p.pts.map(([u, v]) => `${mx(u).toFixed(2)} ${my(v).toFixed(2)}`).join('L')}`, fill: 'none', stroke: '#0072B2', 'stroke-width': Math.max(1, 1.5 * k) });
    if (p.categorical) p.pts.forEach(([u, v]) => el('circle', { cx: fmt(mx(u), 2), cy: fmt(my(v), 2), r: 2.8 * k, fill: '#0072B2' }));
  });
  return { width: W, height: H };
}

// ── Interaction of two factors ──
function drawInteraction(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const tb = a.table, f = fig.fit.fit;
  const names = fig.axes.length >= 2 ? fig.axes : tb.factors.slice(0, 2).map((x) => x.name);
  const fa = tb.factors.find((x) => x.name === names[0]) || tb.factors[0];
  const fb = tb.factors.find((x) => x.name === names[1] && x !== fa) || tb.factors.find((x) => x !== fa);
  const colsOf = (fac) => tb.variables.map((v, j) => (v.factor === fac ? j : -1)).filter((j) => j >= 0);
  const set = (p, fac, u) => { const cols = colsOf(fac); if (fac.type === 'numeric') p[cols[0]] = u; else cols.forEach((j, q) => { p[j] = u === q + 1 ? 1 : u === 0 ? -1 : 0; }); };
  const xsA = fa.type === 'numeric' ? Array.from({ length: 21 }, (_, i) => -1 + i / 10) : fa.levels.map((_, i) => i);
  const levelsB = fb.type === 'numeric' ? [{ u: -1, label: fmt(fb.low) }, { u: 1, label: fmt(fb.high) }] : fb.levels.map((lv, i) => ({ u: i, label: lv }));
  const lines = levelsB.map((lb) => xsA.map((u) => { const p = tb.variables.map(() => 0); set(p, fa, u); set(p, fb, lb.u); return [u, f.predict(p)]; }));
  const ys = lines.flat().map((q) => q[1]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.1 || 1;
  K.yNumW = yNumWidth(K, y0 - pad, y1 + pad, H);
  const legendW = Math.max(...levelsB.map((l) => K.measure(`${fb.name} = ${l.label}`, SZ.legend))) + 40 * k;
  const left = K.yNumW + SZ.label + 26 * k, top = 14 * k, right = legendW + 14 * k, bottom = SZ.tick + SZ.label + 30 * k;
  const x0 = fa.type === 'numeric' ? -1.1 : -0.5, x1 = fa.type === 'numeric' ? 1.1 : fa.levels.length - 0.5;
  const ticks = fa.type === 'numeric' ? [{ v: -1, label: fmt(fa.low) }, { v: 1, label: fmt(fa.high) }] : fa.levels.map((lv, i) => ({ v: i, label: lv }));
  const { mx, my } = cartesian(K, { left, top, width: W - left - right, height: H - top - bottom, x: [x0, x1], y: [y0 - pad, y1 + pad], xTitle: fa.name, yTitle: respTitle(fig.fit), xLabels: ticks });
  lines.forEach((pts, i) => {
    const color = SERIES[i % SERIES.length];
    el('path', { d: `M${pts.map(([u, v]) => `${mx(u).toFixed(2)} ${my(v).toFixed(2)}`).join('L')}`, fill: 'none', stroke: color, 'stroke-width': Math.max(1, 1.5 * k), 'stroke-dasharray': i % 2 ? '6 4' : 'none' });
    const ly = top + 12 * k + i * (SZ.legend + 8 * k);
    const lx = W - right + 14 * k;
    el('line', { x1: lx, x2: lx + 22 * k, y1: ly, y2: ly, stroke: color, 'stroke-width': Math.max(1, 1.5 * k), 'stroke-dasharray': i % 2 ? '6 4' : 'none' });
    text(lx + 28 * k, ly + SZ.legend * 0.35, `${fb.name} = ${levelsB[i].label}`, { size: SZ.legend, anchor: 'start', color: '#222', rich: true });
  });
  return { width: W, height: H };
}

// ── Cox trace of a mixture ──
function drawTrace(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const tb = a.table, f = fig.fit.fit;
  const q = tb.components.length;
  const ref = Array(q).fill(1 / q);
  // Under process factors: at their fixed values (said under the plot).
  const pm = tb.factors.length ? pointMaker(a, { ...fig, space: 'mixture', axes: tb.components.slice(0, 3).map((c) => c.name) }) : null;
  const tail = pm ? pm.tail : [];
  // Each component moved by Δ (in pseudo-components), the others in proportion to the reference.
  const traces = tb.components.map((c, i) => {
    const pts = [];
    for (let s = 0; s <= 40; s++) {
      const xi = s / 40;
      const delta = xi - ref[i];
      const x = ref.map((r, j) => (j === i ? xi : r - (delta * r) / (1 - ref[i])));
      if (x.some((v) => v < -1e-9)) continue;
      pts.push([delta, f.predict([...x, ...tail])]);
    }
    return { name: c.name, pts };
  });
  const ys = traces.flatMap((tr) => tr.pts.map((p) => p[1]));
  const y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.08 || 1;
  K.yNumW = yNumWidth(K, y0 - pad, y1 + pad, H);
  const legendW = Math.max(...traces.map((tr) => K.measure(tr.name, SZ.legend))) + 40 * k;
  const left = K.yNumW + SZ.label + 26 * k, top = 14 * k, right = legendW + 14 * k, bottom = SZ.tick + SZ.label + 30 * k + (pm ? SZ.tick + 8 * k : 0);
  const { mx, my } = cartesian(K, { left, top, width: W - left - right, height: H - top - bottom, x: [-ref[0], 1 - ref[0]], y: [y0 - pad, y1 + pad], xTitle: t('doe_trace_x'), yTitle: respTitle(fig.fit) });
  traces.forEach((tr, i) => {
    const color = SERIES[i % SERIES.length];
    const dash = ['none', '6 4', '2 3', '6 3 2 3'][i % 4];
    el('path', { d: `M${tr.pts.map(([u, v]) => `${mx(u).toFixed(2)} ${my(v).toFixed(2)}`).join('L')}`, fill: 'none', stroke: color, 'stroke-width': Math.max(1, 1.5 * k), 'stroke-dasharray': dash });
    const ly = top + 12 * k + i * (SZ.legend + 8 * k), lx = W - right + 14 * k;
    el('line', { x1: lx, x2: lx + 22 * k, y1: ly, y2: ly, stroke: color, 'stroke-width': Math.max(1, 1.5 * k), 'stroke-dasharray': dash });
    text(lx + 28 * k, ly + SZ.legend * 0.35, tr.name, { size: SZ.legend, anchor: 'start', color: '#222', rich: true });
  });
  if (pm) fixedNote(K, left, H - 6 * k, pm.factorNote);
  return { width: W, height: H };
}

// ── Predicted against observed ──
function drawPredicted(svg, a, fig, K, W, H) {
  const { SZ, k, el } = K;
  const obs = fig.fit.y, pred = fig.fit.fit.fitted;
  const all = obs.concat(pred);
  const lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.06 || 1;
  K.yNumW = yNumWidth(K, lo - pad, hi + pad, H);
  const left = K.yNumW + SZ.label + 26 * k, top = 14 * k, bottom = SZ.tick + SZ.label + 30 * k;
  const side = Math.min(W - left - 20 * k, H - top - bottom);
  const { mx, my } = cartesian(K, { left, top, width: side, height: side, x: [lo - pad, hi + pad], y: [lo - pad, hi + pad], xTitle: `${t('doe_observed')} ${respTitle(fig.fit)}`, yTitle: `${t('doe_predicted')} ${respTitle(fig.fit)}` });
  el('line', { x1: mx(lo - pad), y1: my(lo - pad), x2: mx(hi + pad), y2: my(hi + pad), stroke: '#999', 'stroke-width': Math.max(0.5, 0.8 * k), 'stroke-dasharray': '4 3' });
  obs.forEach((o, i) => el('circle', { cx: fmt(mx(o), 2), cy: fmt(my(pred[i]), 2), r: 2.8 * k, fill: '#0072B2', 'fill-opacity': 0.85 }));
  K.text(left + 6 * k, top + SZ.tick + 4 * k, `R² = ${fmt(fig.fit.fit.r2, 3)}`, { anchor: 'start', size: SZ.legend, color: '#222' });
  return { width: W, height: H };
}

// ── Several responses: where every goal is met ──
function drawOverlay(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const fits = a.fits.filter((f) => f.fit && f.response.goal !== 'none');
  const limits = fits.map((f) => ({ f, low: f.response.low ?? Math.min(...f.y), high: f.response.high ?? Math.max(...f.y) }));
  const pm = pointMaker(a, fig);
  const legendW = Math.max(K.measure(t('doe_window'), SZ.legend), ...fits.map((f) => K.measure(f.response.name, SZ.legend))) + 40 * k;
  let tris = [];
  let geo = null, plot = null;
  if (fig.space === 'mixture') {
    const top = SZ.label + 22 * k, bottom = SZ.label + SZ.tick + 40 * k;
    const side = Math.min(W - legendW - 70 * k, ((H - top - bottom) * 2) / Math.sqrt(3));
    geo = ternaryGeometry(10 * k + (W - legendW - side) / 2, top, side);
    const n = 48;
    const P = (i, j) => geo.at([i / n, j / n, (n - i - j) / n]);
    const X = (i, j) => { const { real, point } = pm.at([i / n, j / n, (n - i - j) / n]); return pm.inBounds(real) ? point : null; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      tris.push({ p: [P(i, j), P(i + 1, j), P(i, j + 1)], x: [X(i, j), X(i + 1, j), X(i, j + 1)] });
      if (i + j < n - 1) tris.push({ p: [P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], x: [X(i + 1, j), X(i + 1, j + 1), X(i, j + 1)] });
    }
    el('path', { d: `M${geo.A.join(' ')}L${geo.B.join(' ')}L${geo.C.join(' ')}Z`, fill: '#ececec' });
  } else {
    const [, eb] = pm.ext;
    K.yNumW = Math.max(K.measure(fmt(pm.real(1, eb))), K.measure(fmt(pm.real(1, -eb)))) + 4;
    const left = K.yNumW + SZ.label + 30 * k, top = 16 * k, bottom = SZ.tick + SZ.label + 34 * k + SZ.tick;
    const side = Math.min(W - left - legendW - 20 * k, H - top - bottom);
    plot = { left, top, width: side, height: side };
    const sq = factorSquare(pm, plot, 40);
    sq.tris.forEach((p, q) => tris.push({ p, x: sq.pts[q] }));
    plot.sq = sq;
  }
  tris = tris.filter((tr) => tr.x.every(Boolean));
  // Where every response is acceptable (each d > 0): shaded.
  const meets = (x) => limits.every(({ f, low, high }) => desirability(f.fit.predict(x), { ...f.response, low, high }) > 0);
  if (plot) {
    const nf = 90, [ea, eb] = pm.ext;
    fillCells(K, { nx: nf, ny: nf, ...plot, value: (i, j) => (meets(pm.at(-ea + (2 * ea * (i + 0.5)) / nf, -eb + (2 * eb * (j + 0.5)) / nf)) ? 1 : null), bandOf: (v) => v, colorOf: () => '#F0E442', parent: el('g', { class: 'doe-window' }) });
  } else {
    const ok = tris.filter((tr) => meets(tr.x[0].map((_, q) => (tr.x[0][q] + tr.x[1][q] + tr.x[2][q]) / 3)));
    el('path', { d: tris.map((tr) => `M${tr.p.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}Z`).join(''), fill: '#ffffff', stroke: '#ffffff', 'stroke-width': 0.5 });
    if (ok.length) el('path', { class: 'doe-window', d: ok.map((tr) => `M${tr.p.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}Z`).join(''), fill: '#F0E442', stroke: '#F0E442', 'stroke-width': 0.6 });
  }
  // The limit of each response: its low and its high where they matter.
  limits.forEach(({ f, low, high }, i) => {
    const color = SERIES[i % SERIES.length];
    const zs = tris.map((tr) => tr.x.map((x) => f.fit.predict(x)));
    const ps = tris.map((tr) => tr.p);
    const cuts = f.response.goal === 'maximize' ? [low] : f.response.goal === 'minimize' ? [high] : [low, high];
    for (const c of cuts) {
      const segs = isoSegments(ps, zs, c);
      if (segs.length) el('path', { d: segs.map(([p, q]) => `M${p[0].toFixed(2)} ${p[1].toFixed(2)}L${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join(''), fill: 'none', stroke: color, 'stroke-width': Math.max(1, 1.5 * k), 'stroke-dasharray': ['none', '6 4', '2 3', '6 3 2 3'][i % 4] });
    }
    const ly = 20 * k + i * (SZ.legend + 8 * k), lx = W - legendW + 4 * k;
    el('line', { x1: lx, x2: lx + 22 * k, y1: ly, y2: ly, stroke: color, 'stroke-width': Math.max(1, 1.5 * k), 'stroke-dasharray': ['none', '6 4', '2 3', '6 3 2 3'][i % 4] });
    text(lx + 28 * k, ly + SZ.legend * 0.35, f.response.name, { size: SZ.legend, anchor: 'start', color: '#222', rich: true });
  });
  const wy = 20 * k + limits.length * (SZ.legend + 8 * k), wx = W - legendW + 4 * k;
  el('rect', { x: wx, y: wy - 6 * k, width: 22 * k, height: 12 * k, fill: '#F0E442' });
  text(wx + 28 * k, wy + SZ.legend * 0.35, t('doe_window'), { size: SZ.legend, anchor: 'start', color: '#222' });
  if (geo) {
    el('path', { d: `M${geo.A.join(' ')}L${geo.B.join(' ')}L${geo.C.join(' ')}Z`, fill: 'none', stroke: K.AXIS_C, 'stroke-width': K.AXIS_W });
    text(geo.A[0], geo.A[1] - 8 * k, fig.axes[0], { size: SZ.label, weight: 'bold', color: '#222', rich: true });
    text(geo.B[0], geo.B[1] + SZ.label + 8 * k, fig.axes[1], { size: SZ.label, weight: 'bold', color: '#222', anchor: 'start', rich: true });
    text(geo.C[0], geo.C[1] + SZ.label + 8 * k, fig.axes[2], { size: SZ.label, weight: 'bold', color: '#222', anchor: 'end', rich: true });
    fixedNote(K, geo.B[0], geo.B[1] + SZ.label * 2 + 20 * k, pm.note);
  } else {
    const [fa, fb] = pm.factors;
    cartesian(K, { ...plot, x: [pm.real(0, -pm.ext[0]), pm.real(0, pm.ext[0])], y: [pm.real(1, -pm.ext[1]), pm.real(1, pm.ext[1])], xTitle: fa.name, yTitle: fb.name });
    fixedNote(K, plot.left, plot.top + plot.height + SZ.tick + SZ.label + 32 * k + SZ.tick * 0.5, pm.note);
  }
  if (a.best) {
    // The best point by desirability.
    let p = null;
    if (geo) p = geo.at(pm.frOf(a.best.real));
    else {
      const [ia, ib] = pm.varIdx;
      p = [plot.sq.px(a.best.point[ia]), plot.sq.py(a.best.point[ib])];
    }
    el('path', { d: `M${p[0] - 5 * k} ${p[1]}h${10 * k}M${p[0]} ${p[1] - 5 * k}v${10 * k}`, stroke: '#000', 'stroke-width': Math.max(1, 1.4 * k) });
    text(p[0] + 6 * k, p[1] - 6 * k, `D = ${fmt(a.best.D, 2)}`, { anchor: 'start', size: SZ.tick * 0.9, color: '#000', halo: true });
  }
  return { width: W, height: H };
}

// ── Taguchi: mean S/N at each level of each factor ──
function drawSnEffects(svg, a, fig, K, W, H) {
  const { SZ, k, el, text } = K;
  const want = fig.fit?.response.name;
  const tg = a.taguchi.find((x) => x.response === want) || a.taguchi[0];
  const panels = tg.factors.filter((f) => f.levels.length);
  const ys = panels.flatMap((f) => f.levels.map((l) => l.sn)).filter(Number.isFinite);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.12 || 1;
  K.yNumW = yNumWidth(K, y0 - pad, y1 + pad, H);
  const left = K.yNumW + SZ.label + 26 * k, top = 14 * k, right = 14 * k, bottom = SZ.tick + SZ.label + 30 * k;
  const gap = 10 * k;
  const pw = (W - left - right - gap * (panels.length - 1)) / panels.length;
  panels.forEach((f, i) => {
    const n = f.levels.length;
    const ticks = f.levels.map((l, j) => ({ v: j, label: typeof l.value === 'number' ? String(Number(l.value.toPrecision(6))) : String(l.value) }));
    const { mx, my } = cartesian(K, { left: left + i * (pw + gap), top, width: pw, height: H - top - bottom, x: [-0.5, n - 0.5], y: [y0 - pad, y1 + pad], xTitle: f.name, yTitle: i === 0 ? `${t('doe_sn_axis')} · ${tg.response}` : null, yTicks: i === 0, xLabels: ticks });
    // The grand mean, dashed, across each panel.
    el('line', { x1: mx(-0.5), x2: mx(n - 0.5), y1: my(tg.grand), y2: my(tg.grand), stroke: '#888', 'stroke-width': Math.max(0.6, k), 'stroke-dasharray': `${4 * k} ${3 * k}` });
    el('path', { d: `M${f.levels.map((l, j) => `${mx(j).toFixed(2)} ${my(l.sn).toFixed(2)}`).join('L')}`, fill: 'none', stroke: '#0072B2', 'stroke-width': Math.max(1, 1.5 * k) });
    f.levels.forEach((l, j) => {
      const best = l.value === f.best;
      el('circle', { cx: fmt(mx(j), 2), cy: fmt(my(l.sn), 2), r: (best ? 4 : 2.8) * k, fill: best ? '#D55E00' : '#0072B2' });
    });
  });
  void text;
  return { width: W, height: H };
}

const DRAW = { sn_effects: drawSnEffects, contour: drawContour, ternary: drawTernary, surface3d: drawSurface3d, pareto: drawPareto, halfnormal: drawHalfNormal, effects: drawEffects, interaction: drawInteraction, trace: drawTrace, predicted: drawPredicted, overlay: drawOverlay };

/**
 * Draws a design's figure into `svg` (emptied first), the figure's frame
 * size. → { totalWidth, totalHeight, kind } or null when there is nothing to draw.
 */
export function drawDoeFigure(svg, analysis, cfg = {}) {
  const fig = resolveDoeFigure(cfg, analysis);
  if (!fig.kind || !fig.fit) return null;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const W = state.frame.width, H = state.frame.height;
  const K = kit(svg);
  const out = DRAW[fig.kind](svg, analysis, fig, K, W, H);
  const totalWidth = out.width, totalHeight = out.height;
  svg.setAttribute('viewBox', `0 0 ${totalWidth} ${totalHeight}`);
  if (svg.parentNode?.style) svg.parentNode.style.aspectRatio = `${totalWidth} / ${totalHeight}`;
  return { totalWidth, totalHeight, kind: fig.kind, fig };
}
