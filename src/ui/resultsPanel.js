// ============================================================
// UI — SCIENCE RESULTS PANEL
// ============================================================
// Shows what the analysis steps (peaks, Tauc, fits…) returned, per
// step and per column, below the plot. Nothing here computes: it
// only formats the Results of src/science/ (ADR-0112: every value
// with its standard error).
//
// HTML contract (ids are defaults, override with initResultsPanel({ ids })):
//   results  #sciResults   container (shows a short note while there is nothing)
//
// setResults(results, { columnLabel, step }): with `step`, only that
// step's results are shown (with a link back to all of them).
//
// i18n keys: sci.ui.results_*, sci.result.<field>, sci.op.<id>,
// sci.enum.<value>. Field names without a string are shown as is.
//
// CSS hooks: .sci-results__title, .sci-result, .sci-result__head,
// .sci-result__column, .sci-kv, .sci-table, .sci-mini, .sci-copy.
// ============================================================

import { t, hasTranslation } from '../i18n.js';
import { setHtmlRichText } from '../plot/richText.js';
import { el, SVG_NS } from '../util/dom.js';

export const RESULTS_PANEL_IDS = { results: 'sciResults' };

/** Short, language-neutral symbols for units and quantities. */
const SYMBOL = {
  nm: 'nm', eV: 'eV', meV: 'meV', 'cm-1': 'cm⁻¹', deg2theta: '°2θ',
  absorbance: 'A', transmittance_pct: '%T', transmittance: 'T', reflectance_pct: '%R', reflectance: 'R',
  kubelka_munk: 'F(R)', alpha: 'α', epsilon: 'ε', intensity: 'I', derivative: "y′",
};
export function unitSymbol(unit) {
  if (!unit || unit === 'unknown') return '';
  // A unit to a power ("(absorbance)⁻¹") takes its symbol too: A⁻¹.
  const one = (p) => {
    const m = /^\((.+)\)(⁻?[¹²³])$/.exec(p);
    if (m) { const inner = unitSymbol(m[1]); return /[·/]/.test(inner) ? `(${inner})${m[2]}` : `${inner}${m[2]}`; }
    return SYMBOL[p] ?? (p === 'unknown' ? '' : p);
  };
  // Parentheses hold a unit whole ("(mg/L)⁻¹"): split only outside them.
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of String(unit)) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth === 0 && (ch === '·' || ch === '/')) { parts.push(cur, ch); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => (p === '·' || p === '/' ? p : one(p))).join('');
}

export const isEstimate = (v) => v && typeof v === 'object' && 'value' in v && 'stderr' in v;

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const superscript = (n) => String(n).split('').map((c) => SUP[c] ?? c).join('');

/**
 * Value ± SE with the SE rounded to 2 significant figures and the value
 * to the same decimal place; plain numbers to 5 significant figures.
 */
export function formatNumber(value, se = null) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (typeof value !== 'number') return String(value);
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '−∞';
  if (se !== null && se > 0 && Number.isFinite(se)) {
    const d = 1 - Math.floor(Math.log10(se));
    // Small numbers: (8.6 ± 2.1)×10⁻⁸ instead of 0.000000086 ± 0.000000021.
    if (d > 6 && value !== 0 && Math.abs(value) < 1e-3) {
      const e = Math.floor(Math.log10(Math.abs(value)));
      const m = value / 10 ** e, ms = se / 10 ** e;
      const dd = Math.max(0, Math.min(10, 1 - Math.floor(Math.log10(ms))));
      return `(${m.toFixed(dd)} ± ${ms.toFixed(dd)})×10${superscript(e)}`;
    }
    if (d >= 0 && d <= 10) return `${value.toFixed(d)} ± ${se.toFixed(d)}`;
    // SE ≥ 10 with a value below 10⁶: round both to the SE's second digit.
    if (d < 0 && Math.abs(value) < 1e6 && se < 1e6) {
      const q = 10 ** -d;
      return `${Math.round(value / q) * q} ± ${Math.round(se / q) * q}`;
    }
    const p = (v) => Number(v.toPrecision(2)).toExponential();
    return `${Number(value.toPrecision(Math.max(1, Math.floor(Math.log10(Math.abs(value) || 1)) - Math.floor(Math.log10(se)) + 2))).toExponential()} ± ${p(se)}`;
  }
  if (Number.isInteger(value)) return String(value);
  const a = Math.abs(value);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return value.toExponential(4);
  return String(Number(value.toPrecision(5)));
}

export const resultLabel = (key) => (hasTranslation(`sci.result.${key}`) ? t(`sci.result.${key}`) : key);

/** Fields that hold the user's own names (runs, samples, curves): shown as written, never translated. */
const NAME_KEYS = new Set(['run', 'reference', 'best', 'label', 'spectrum', 'sample', 'element', 'with', 'circuit']);

export function formatValue(v, key = null) {
  if (typeof v === 'string' && NAME_KEYS.has(key)) return v;
  if (isEstimate(v)) {
    const u = unitSymbol(v.unit);
    return `${formatNumber(v.value, v.stderr)}${u ? ` ${u}` : ''}`;
  }
  if (typeof v === 'number') return formatNumber(v);
  if (typeof v === 'boolean') return v ? t('sci.ui.yes') : t('sci.ui.no');
  if (Array.isArray(v) && v.length === 2 && v.every((q) => typeof q === 'number')) return `${formatNumber(v[0])} – ${formatNumber(v[1])}`;
  if (typeof v === 'string') return hasTranslation(`sci.enum.${v}`) ? t(`sci.enum.${v}`) : (SYMBOL[v] || v);
  return null;
}

/** Fields shown elsewhere (tables, plots) or internal; still in the TSV copy. */
const SKIP = new Set(['correlation', 'iterations']);
const TABLE_SKIP = new Set(['x_grid', 'width_height']);

/** Plain rows { field, value, se, unit } for TSV export. */
function flatRows(prefix, values, out = []) {
  for (const [k, v] of Object.entries(values || {})) {
    if (isEstimate(v)) out.push([`${prefix}${k}`, v.value, v.stderr ?? '', unitSymbol(v.unit)]);
    else if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') out.push([`${prefix}${k}`, v, '', '']);
    else if (Array.isArray(v) && v.length && typeof v[0] === 'object') v.forEach((row, i) => flatRows(`${prefix}${k}[${i + 1}].`, row, out));
    else if (Array.isArray(v)) out.push([`${prefix}${k}`, v.join(' – '), '', '']);
    else if (v && typeof v === 'object' && k !== 'correlation') flatRows(`${prefix}${k}.`, v, out);
  }
  return out;
}

function keyValues(values) {
  const dl = el('dl', 'sci-kv');
  for (const [k, v] of Object.entries(values)) {
    if (SKIP.has(k)) continue;
    const text = formatValue(v, k);
    if (text === null) continue;
    const dd = el('dd', null, text);
    if (k === 'equation') setHtmlRichText(dd, text);
    dl.append(el('dt', null, resultLabel(k)), dd);
  }
  return dl;
}

function table(rows) {
  const cols = [];
  rows.forEach((r) => Object.keys(r).forEach((k) => { if (!cols.includes(k) && !k.endsWith('_se') && !TABLE_SKIP.has(k)) cols.push(k); }));
  // A column empty in every row (no times in a temperature series) is left out.
  const filled = (c) => rows.some((r) => r[c] !== null && r[c] !== undefined && r[c] !== '');
  cols.splice(0, cols.length, ...cols.filter(filled));
  const tbl = el('table', 'sci-table');
  const head = el('tr');
  cols.forEach((c) => head.append(el('th', null, resultLabel(c))));
  tbl.append(head);
  rows.forEach((r) => {
    const tr = el('tr');
    cols.forEach((c) => {
      let v = r[c];
      if (typeof v === 'number' && typeof r[`${c}_se`] === 'number') v = { value: v, stderr: r[`${c}_se`], unit: null };
      tr.append(el('td', null, formatValue(v, c) ?? ''));
    });
    tbl.append(tr);
  });
  const wrap = el('div', 'sci-table-wrap');
  wrap.append(tbl);
  return wrap;
}


/** Small bar chart: one bar per run, its SE as a whisker, the name below. */
function miniBars(bars, yLabel) {
  const W = 300, H = 150, m = { l: 46, r: 8, t: 8, b: 30 };
  const ok = bars.filter((b) => Number.isFinite(b.value));
  if (!ok.length) return null;
  const tops = ok.map((b) => b.value + (Number.isFinite(b.err) ? b.err : 0));
  const y0 = Math.min(0, ...ok.map((b) => b.value - (Number.isFinite(b.err) ? b.err : 0))), y1 = Math.max(...tops, 0) || 1;
  const sy = (v) => H - m.b - ((v - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'sci-mini');
  const add = (tag, attrs) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    svg.append(n);
    return n;
  };
  add('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'sci-mini__frame' });
  add('line', { x1: m.l, y1: sy(0), x2: W - m.r, y2: sy(0), class: 'sci-mini__zero' });
  const slot = (W - m.l - m.r) / bars.length;
  bars.forEach((b, i) => {
    const cx = m.l + slot * (i + 0.5), w = Math.min(36, slot * 0.6);
    if (Number.isFinite(b.value)) {
      const top = sy(Math.max(b.value, 0)), base = sy(Math.min(b.value, 0));
      const bar = add('rect', { x: (cx - w / 2).toFixed(1), y: top.toFixed(1), width: w.toFixed(1), height: Math.max(1, base - top).toFixed(1), class: `sci-mini__bar${b.role && b.role !== 'sample' ? ' sci-mini__bar--control' : ''}` });
      const tip = document.createElementNS(SVG_NS, 'title');
      tip.textContent = `${b.label}: ${formatNumber(b.value, b.err)}`;
      bar.append(tip);
      if (Number.isFinite(b.err) && b.err > 0) {
        add('line', { x1: cx, x2: cx, y1: sy(b.value - b.err).toFixed(1), y2: sy(b.value + b.err).toFixed(1), class: 'sci-mini__err' });
        [-1, 1].forEach((s) => add('line', { x1: cx - 4, x2: cx + 4, y1: sy(b.value + s * b.err).toFixed(1), y2: sy(b.value + s * b.err).toFixed(1), class: 'sci-mini__err' }));
      }
    }
    const lab = add('text', { x: cx.toFixed(1), y: H - 16, 'text-anchor': 'middle', class: 'sci-mini__tick' });
    const name = String(b.label);
    lab.textContent = name.length > 12 ? `${name.slice(0, 11)}…` : name;
  });
  const tx = (v, x, y, anchor) => { const n = add('text', { x, y, 'text-anchor': anchor, class: 'sci-mini__tick' }); n.textContent = v; };
  tx(String(Number(y1.toPrecision(3))), m.l - 3, m.t + 8, 'end');
  tx(yLabel, m.l + 4, m.t + 12, 'start');
  return svg;
}

/** Small line plot: data as a polyline, `lines` as dashed segments; `bars` for a bar chart. */
export function miniPlot({ x, y, lines = [], region = null, xLabel = '', yLabel = '', points = false, bars = null }) {
  if (Array.isArray(bars)) return miniBars(bars, yLabel);
  const W = 300, H = 150, m = { l: 46, r: 8, t: 8, b: 26 };
  const pts = x.map((v, i) => [v, y[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  if (pts.length < 2) return null;
  const all = [...pts, ...lines.flatMap((l) => l.x.map((v, i) => [v, l.y[i]]))].filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(0, ...ys), y1 = Math.max(...ys);
  const sx = (v) => m.l + ((v - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
  const sy = (v) => H - m.b - ((v - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'sci-mini');
  const add = (tag, attrs) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    svg.append(n);
    return n;
  };
  if (region) add('rect', { x: sx(region[0]), y: m.t, width: Math.max(1, sx(region[1]) - sx(region[0])), height: H - m.t - m.b, class: 'sci-mini__region' });
  add('line', { x1: m.l, y1: sy(0), x2: W - m.r, y2: sy(0), class: 'sci-mini__zero' });
  add('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'sci-mini__frame' });
  // Lines first (fit, bands), data on top: as points (standards) or a curve.
  lines.forEach((l) => add('polyline', {
    points: l.x.map((v, i) => [v, l.y[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b))
      .map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' '),
    class: `sci-mini__fit${l.name ? ` sci-mini__line--${l.name}` : ''}`,
  }));
  if (points) pts.forEach(([a, b]) => add('circle', { cx: sx(a).toFixed(1), cy: sy(b).toFixed(1), r: 2.5, class: 'sci-mini__point' }));
  else add('polyline', { points: pts.map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' '), class: 'sci-mini__data' });
  const tx = (v, x, y, anchor) => { const n = add('text', { x, y, 'text-anchor': anchor, class: 'sci-mini__tick' }); n.textContent = v; };
  tx(formatNumber(x0), m.l, H - 8, 'start');
  tx(formatNumber(x1), W - m.r, H - 8, 'end');
  tx(xLabel, (W + m.l) / 2, H - 8, 'middle');
  tx(String(Number(y1.toPrecision(3))), m.l - 3, m.t + 8, 'end');
  tx(yLabel, m.l + 4, m.t + 12, 'start');
  return svg;
}

export function initResultsPanel({ ids = {}, summary = null } = {}) {
  const id = { ...RESULTS_PANEL_IDS, ...ids };
  // The whole analysis as text (ui/summary.js), from the page: copy or save.
  const summaryButtons = () => {
    if (!summary?.text) return null;
    const box = el('span', 'sci-results__summary');
    const copy = el('button', 'sci-copy sci-copy--summary', t('sci.summary.copy'));
    copy.type = 'button';
    copy.title = t('sci.summary.copy_help');
    copy.addEventListener('click', async () => {
      const text = summary.text();
      if (!text) return;
      try { await navigator.clipboard.writeText(text); copy.textContent = t('sci.summary.copied'); } catch { copy.textContent = t('sci.ui.copy_failed'); }
      setTimeout(() => { copy.textContent = t('sci.summary.copy'); }, 1500);
    });
    const save = el('button', 'sci-copy', '.md');
    save.type = 'button';
    save.title = t('sci.summary.save');
    save.setAttribute('aria-label', t('sci.summary.save'));
    save.addEventListener('click', () => summary.save?.());
    box.append(copy, save);
    return box;
  };
  const box = () => document.getElementById(id.results);
  let last = { results: [], columnLabel: (i) => `Col ${i}`, step: null };
  let showAll = false;

  function render() {
    const root = box();
    if (!root) return;
    root.innerHTML = '';
    const { columnLabel, step } = last;
    const mine = last.results.filter((r) => r.step === step);
    const filtered = !showAll && mine.length > 0;
    const results = filtered ? mine : last.results;
    if (!results.length) {
      root.append(el('div', 'sci-empty', t('sci.ui.no_results')));
      const b = summaryButtons();
      if (b) root.append(b);
      return;
    }

    const title = el('div', 'sci-results__bar');
    title.append(el('h3', 'sci-results__title', filtered ? t('sci.ui.results_of_step', { n: step + 1 }) : t('sci.ui.results_title')));
    if (filtered && mine.length < last.results.length) {
      const all = el('button', 'sci-copy', t('sci.ui.all_results'));
      all.type = 'button';
      all.addEventListener('click', () => { showAll = true; render(); });
      title.append(all);
    }
    root.append(title);
    const sb = summaryButtons();
    if (sb) root.append(sb);
    const bySteps = new Map();
    results.forEach((r) => { if (!bySteps.has(r.step)) bySteps.set(r.step, []); bySteps.get(r.step).push(r); });

    for (const [step, list] of bySteps) {
      const card = el('section', 'sci-result');
      const head = el('div', 'sci-result__head');
      head.append(el('span', 'sci-result__title', t('sci.ui.results_step', { n: step + 1, op: t(`sci.op.${list[0].op}`) })));
      const copy = el('button', 'sci-copy', t('sci.ui.copy'));
      copy.type = 'button';
      copy.title = t('sci.ui.copy_help');
      copy.addEventListener('click', async () => {
        const rows = [[t('sci.ui.column'), t('sci.ui.field'), t('sci.ui.value'), t('sci.ui.stderr'), t('sci.ui.unit')]];
        list.forEach((r) => flatRows('', r.result.values).forEach((row) => rows.push([columnLabel(r.column), ...row])));
        const tsv = rows.map((r) => r.join('\t')).join('\n');
        try { await navigator.clipboard.writeText(tsv); copy.textContent = t('sci.ui.copied'); } catch { copy.textContent = t('sci.ui.copy_failed'); }
        setTimeout(() => { copy.textContent = t('sci.ui.copy'); }, 1500);
      });
      head.append(copy);
      card.append(head);

      for (const r of list) {
        const col = el('div', 'sci-result__column');
        col.append(el('div', 'sci-result__label', columnLabel(r.column)));
        const v = r.result.values || {};
        const scalars = {}, tables = [];
        for (const [k, val] of Object.entries(v)) {
          if (Array.isArray(val) && val.length && typeof val[0] === 'object') tables.push([k, val]);
          else if (val && typeof val === 'object' && !isEstimate(val) && !Array.isArray(val)) {
            if (k !== 'correlation') tables.push([k, [val]]);
          } else scalars[k] = val;
        }
        col.append(keyValues(scalars));
        for (const [k, rows] of tables) {
          col.append(el('div', 'sci-result__sub', resultLabel(k)), table(rows));
        }
        if (r.result.plot) {
          const p = r.result.plot;
          const svg = miniPlot({ ...p, xLabel: unitSymbol(p.xUnit), yLabel: hasTranslation(`sci.qty.${p.yLabel}`) ? t(`sci.qty.${p.yLabel}`) : p.yLabel });
          if (svg) col.append(svg);
        }
        if (r.result.residuals) {
          const svg = miniPlot({ x: r.result.residuals.x, y: r.result.residuals.y, yLabel: t('sci.result.residuals') });
          if (svg) col.append(el('div', 'sci-result__sub', t('sci.result.residuals')), svg);
        }
        if (v.correlation) {
          const det = el('details', 'sci-result__corr');
          det.append(el('summary', null, resultLabel('correlation')));
          const rows = v.correlation.names.map((n, i) => {
            const row = { '': n };
            v.correlation.names.forEach((m, j) => { row[m] = v.correlation.matrix[i][j]; });
            return row;
          });
          det.append(table(rows));
          col.append(det);
        }
        card.append(col);
      }
      root.append(card);
    }
  }

  return {
    /** results: applyPipelineDetailed().results; columnLabel(i) → series name. */
    setResults(results, { columnLabel, step = null } = {}) {
      if (step !== last.step) showAll = false;
      last = { results: results || [], columnLabel: columnLabel || last.columnLabel, step };
      render();
    },
    render,
  };
}
