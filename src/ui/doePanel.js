// ============================================================
// UI — DESIGN OF EXPERIMENTS: the table of runs, its models, its figure
// ============================================================
// A file that is a table of runs (one row per run): each column's role
// (factor, mixture component, response) with its range, bounds or goal;
// the model; the figure that replaces the X–Y one; the fitted numbers;
// and, with or without a file, a design written as a run sheet.
// Roles are suggested when it is turned on, never applied on their own.
// State: state.doe = { active, spec } (spec: the recipe's design:),
// state.doeTable (the file read as a table, text kept),
// state.doeAnalysis (science/doe analyzeDesign, recomputed on change).
// DOM: #doePanel, toggled by #toggleDoePanel.
// ============================================================
import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../util/text.js';
import { downloadBlob } from '../util/dom.js';
import { switchRow, field } from './controls.js';
import { analyzeDesign, MIXTURE_MODELS, PROCESS_MODELS, CROSSINGS } from '../science/doe/index.js';
import { TAGUCHI_ARRAYS, SN_KINDS, chooseArray, taguchiDesign, writerAdvice } from '../science/doe/taguchi.js';
import { modelTerms } from '../science/doe/models.js';
import { parseRunTable, GOALS } from '../science/doe/table.js';
import { figuresFor, resolveDoeFigure } from '../plot/doe.js';
import * as D from '../science/doe/designs.js';

const ROLES = ['', 'factor', 'component', 'response'];
const num = (v) => (v === '' || v === null || v === undefined ? null : Number(String(v).replace(',', '.')));
const fmt = (v, d = 4) => (Number.isFinite(v) ? (Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : Number(v.toFixed(d)).toString()) : '—');

/** Roles to start from: few distinct values → factor; columns that add to a constant → components; the rest responses. */
/**
 * Constraints on the factors, one per line in real units:
 * "Temperature + 50*Time <= 800", "2*A - B >= 0.5". Returns { list } for
 * designs.js processCandidates, or { error: the line not understood }.
 */
export function parseConstraints(text, names) {
  const list = [];
  for (const line of String(text || '').split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^(.+?)\s*(<=|>=|≤|≥|<|>)\s*(-?[\d.]+(?:[eE][-+]?\d+)?)$/);
    if (!m) return { error: line };
    const terms = {};
    const body = m[1].replace(/\s+/g, '');
    for (const part of body.match(/[+-]?[^+-]+/g) || []) {
      const t = part.match(/^([+-]?)(?:(\d*\.?\d+(?:[eE][-+]?\d+)?)\*?)?(.+)$/);
      const name = t && names.find((n) => n.replace(/\s+/g, '') === t[3]);
      if (!name) return { error: line };
      terms[name] = (terms[name] || 0) + (t[1] === '-' ? -1 : 1) * (t[2] ? Number(t[2]) : 1);
    }
    list.push(/[<≤]/.test(m[2]) ? { terms, max: Number(m[3]) } : { terms, min: Number(m[3]) });
  }
  return { list };
}

export function suggestRoles(tab) {
  const n = tab.columns[0]?.length || 0;
  const roles = {};
  const numeric = tab.columns.map((c) => c.every((v) => v === null || typeof v === 'number'));
  const distinct = tab.columns.map((c) => new Set(c.filter((v) => v !== null)).size);
  const isRun = (name, c) => /^(run|std|order|#|no\.?|n°|id|sample|run order|std order)$/i.test(String(name).trim()) || (numeric[tab.columns.indexOf(c)] && c.every((v, i) => v === i + 1));
  // Mixture: two or more numeric columns between 0 and the total whose sum is the same in every row.
  const cand = tab.columns.map((c, i) => i).filter((i) => numeric[i] && !isRun(tab.names[i], tab.columns[i]) && tab.columns[i].every((v) => v !== null && v >= 0));
  for (let size = Math.min(6, cand.length); size >= 2; size--) {
    const combos = [];
    const rec = (start, acc) => { if (acc.length === size) { combos.push(acc); return; } for (let j = start; j < cand.length; j++) rec(j + 1, [...acc, cand[j]]); };
    rec(0, []);
    const hit = combos.find((cs) => {
      const sums = Array.from({ length: n }, (_, r) => cs.reduce((s, i) => s + tab.columns[i][r], 0));
      return sums.every((s) => Math.abs(s - sums[0]) < 1e-3 * Math.max(1, Math.abs(sums[0])));
    });
    if (hit) { for (const i of hit) roles[tab.names[i]] = 'component'; break; }
  }
  tab.names.forEach((name, i) => {
    if (roles[name] || isRun(name, tab.columns[i])) return;
    // A factor's values repeat (levels, centre points); a response's hardly
    // do. Beside a mixture, a factor is a process condition (few levels).
    const mixture = Object.values(roles).includes('component');
    if (!numeric[i] || distinct[i] <= (mixture ? Math.min(5, Math.max(2, Math.floor(n / 4))) : Math.max(2, Math.floor(0.6 * n)))) roles[name] = 'factor';
    else roles[name] = 'response';
  });
  return roles;
}

/**
 * Low and high of a factor from its column: the ends, except in a central
 * composite (five levels, symmetric: −α, −1, 0, +1, +α), whose ±1 are the
 * second and fourth.
 */
export function codedRange(col) {
  const v = [...new Set(col.filter(Number.isFinite))].sort((a, b) => a - b);
  if (v.length === 5) {
    const mid = v[2], tol = 1e-6 * Math.max(1, Math.abs(v[4] - v[0]));
    const sym = Math.abs((v[4] - mid) - (mid - v[0])) < tol * 1e3 && Math.abs((v[3] - mid) - (mid - v[1])) < tol * 1e3;
    const alpha = (v[4] - mid) / (v[3] - mid || 1);
    if (sym && alpha > 1.05 && alpha < 3) return [v[1], v[3]];
  }
  return [v[0], v[v.length - 1]];
}

/** The design: section from roles and settings. */
function specFromRoles(roles, extra, tab) {
  const spec = { ...(extra.base || {}) };
  const f = {}, c = {}, r = {};
  for (const [name, role] of Object.entries(roles)) {
    const x = extra.cols?.[name] || {};
    if (role === 'factor') {
      const col = tab.columns[tab.names.indexOf(name)] || [];
      const text = col.some((v) => typeof v === 'string');
      f[name] = text ? null : [num(x.low) ?? codedRange(col)[0], num(x.high) ?? codedRange(col)[1]];
    } else if (role === 'component') c[name] = [num(x.lower) ?? 0, num(x.upper) ?? null].filter((v, k) => k === 0 || v !== null);
    else if (role === 'response') r[name] = x.goal && x.goal !== 'none' ? { goal: x.goal, ...(num(x.low) !== null ? { low: num(x.low) } : {}), ...(num(x.high) !== null ? { high: num(x.high) } : {}), ...(num(x.target) !== null ? { target: num(x.target) } : {}) } : null;
  }
  // Repeats of one measurement ("Yield 1", "Yield 2"…): one response with its replicates.
  const stems = new Map();
  for (const name of Object.keys(r)) {
    const m = name.match(/^(.*?\S)[\s_-]*(\d+)$/);
    if (m) { if (!stems.has(m[1])) stems.set(m[1], []); stems.get(m[1]).push(name); }
  }
  for (const [stem, names] of stems) {
    if (names.length < 2 || r[stem] !== undefined) continue;
    const first = r[names[0]];
    for (const n of names) delete r[n];
    r[stem] = { ...(first || {}), replicates: names };
  }
  delete spec.factors; delete spec.components; delete spec.responses;
  // Components and factors may go together (a mixture under process conditions).
  if (Object.keys(c).length) spec.components = c;
  if (Object.keys(f).length) spec.factors = f;
  if (!(spec.components && spec.factors)) { delete spec.process_model; delete spec.crossing; }
  if (Object.keys(r).length) spec.responses = r;
  return spec;
}

/** Roles and settings back from a design: section. */
function rolesFromSpec(spec) {
  const roles = {}, cols = {};
  const entries = (m) => (Array.isArray(m) ? m.map((k) => [k, null]) : m && typeof m === 'object' ? Object.entries(m) : []);
  for (const [k, v] of entries(spec.factors)) { roles[k] = 'factor'; if (Array.isArray(v) && v.every((x) => typeof x === 'number')) cols[k] = { low: v[0], high: v[1] }; }
  for (const [k, v] of entries(spec.components)) { roles[k] = 'component'; if (Array.isArray(v)) cols[k] = { lower: v[0], upper: v[1] }; }
  for (const [k, v] of entries(spec.responses)) {
    roles[k] = 'response';
    if (v && typeof v === 'object') cols[k] = { goal: v.goal, low: v.low, high: v.high, target: v.target };
    // Each repeat's column is the response too.
    if (Array.isArray(v?.replicates)) for (const n of v.replicates) { roles[n] = 'response'; cols[n] = cols[k]; }
  }
  return { roles, cols };
}

export function initDoePanel({ onUpdate }) {
  const box = document.getElementById('doePanel');
  if (!box) return { setTable() {}, setRecipe() {}, render() {} };
  state.doe ||= { active: false, spec: {} };
  // Roles are matched to the table's columns by name (a design names its columns).
  const roleOf = (name, spec) => {
    const { roles } = rolesFromSpec(spec);
    const key = Object.keys(roles).find((k) => k.toLowerCase() === name.toLowerCase() || name.toLowerCase().startsWith(`${k.toLowerCase()} `) || name.toLowerCase().startsWith(`${k.toLowerCase()}(`));
    return key ? { role: roles[key], key } : { role: '', key: name };
  };

  const recompute = () => {
    state.doeAnalysis = state.doe.active && state.doeTable ? analyzeDesign(state.doe.spec, state.doeTable) : null;
  };
  const changed = () => { recompute(); render(); onUpdate(); };

  function resultsHtml(a) {
    if (!a) return '';
    const parts = [];
    for (const p of a.problems) parts.push(`<p class="doe-warn">${escapeHtml(t(p.key, p.params))}</p>`);
    for (const f of a.fits) {
      if (f.error) { parts.push(`<p class="doe-warn">${escapeHtml(t(f.error.key, f.error.params))}</p>`); continue; }
      const fit = f.fit;
      const rows = fit.coefficients.map((c) => `<tr${c.p < 0.05 ? ' class="doe-sig"' : ''}><th scope="row">${escapeHtml(c.term)}</th><td>${fmt(c.estimate)}</td><td>${fmt(c.se, 3)}</td><td>${c.p < 1e-4 ? '&lt;0.0001' : fmt(c.p, 4)}</td></tr>`).join('');
      const lof = fit.anova.lackOfFit ? ` · ${t('doe_src_lackOfFit')} p = ${fmt(fit.anova.lackOfFit.p, 3)}` : '';
      parts.push(`<details class="doe-fit" open><summary>${escapeHtml(f.response.name)} · R² ${fmt(fit.r2, 3)} · R²adj ${fmt(fit.adjR2, 3)} · R²pred ${fmt(fit.predR2, 3)}</summary>
        <table class="doe-table"><thead><tr><th scope="col">${t('doe_md_term')}</th><th scope="col">${t('doe_md_estimate')}</th><th scope="col">SE</th><th scope="col">p</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="field__hint">${t('doe_src_model')}: F = ${fmt(fit.anova.model.f, 2)}, p = ${fit.anova.model.p < 1e-4 ? '&lt;0.0001' : fmt(fit.anova.model.p, 4)}${lof}${fit.dropped?.length ? ` · ${t('doe_md_dropped')}: ${escapeHtml(fit.dropped.join(', '))}` : ''}</p>
        ${(fit.notes || []).map((n) => `<p class="field__hint">${escapeHtml(t(n.key, n.params))}</p>`).join('')}</details>`);
    }
    if (a.best) {
      const names = a.table.factors.length ? a.table.factors.map((x) => x.name) : a.table.components.map((x) => x.name);
      const settings = names.map((n, i) => (Number.isFinite(a.best.real[i]) ? `${escapeHtml(n)} = ${fmt(a.best.real[i])}` : null)).filter(Boolean).join(', ');
      const preds = a.best.responses.map((n, i) => `${escapeHtml(n)} ≈ ${fmt(a.best.y[i])}`).join(', ');
      parts.push(`<p class="doe-best"><strong>${t('doe_md_best')}</strong> (D = ${fmt(a.best.D, 2)}): ${settings}; ${preds}</p>`);
    }
    for (const tg of a.taguchi || []) {
      const lv = (v) => escapeHtml(typeof v === 'number' ? String(Number(v.toPrecision(6))) : String(v));
      // By rank: each factor, its best level and delta, then the S/N at each level.
      const items = [...tg.factors].sort((x, y) => x.rank - y.rank).map((f) => `<li><strong>${escapeHtml(f.name)}</strong> · ${t('doe_md_best_level').toLowerCase()} ${lv(f.best)} · Δ ${fmt(f.delta, 2)} dB
        <span class="doe-sn__levels">${f.levels.map((l) => `${lv(l.value)}: ${fmt(l.sn, 2)}`).join(' · ')}</span></li>`).join('');
      const dual = tg.dual ? Object.entries(tg.dual).filter(([, f]) => f).map(([k, f]) => `<p class="field__hint">${t(k === 'lnS' ? 'doe_md_dual_ln_s' : 'doe_md_dual_mean')}: ${f.coefficients.filter((c) => c.term !== 'Intercept').map((c) => `${escapeHtml(c.term)} (p ${c.p < 1e-4 ? '&lt;0.0001' : fmt(c.p, 3)})`).join(', ')}</p>`).join('') : '';
      parts.push(`<details class="doe-fit doe-taguchi" open><summary>${t('doe_md_taguchi')}: ${escapeHtml(tg.response)} · S/N ${t(`doe_sn_${tg.kind}`)}</summary>
        <p class="field__hint">${t('doe_md_levels_sn')}</p>
        <ol class="doe-sn">${items}</ol>
        <p class="field__hint">${t('doe_md_sn_predicted')}: S/N ≈ ${fmt(tg.predictedSn, 2)} dB, ${escapeHtml(tg.response)} ≈ ${fmt(tg.predictedMean, 2)}</p>
        ${dual}${(tg.notes || []).map((n) => `<p class="doe-warn">${escapeHtml(t(n.key, n.params))}</p>`).join('')}</details>`);
    }
    if (a.advice?.length) parts.push(adviceHtml(a.advice));
    return parts.join('');
  }

  /** What a design cannot tell, and the better way (science/doe/taguchi.js). */
  function adviceHtml(list) {
    return `<div class="doe-advice" role="note"><strong>${t('doe_md_advice')}</strong><ul>${list.map((x) => `<li>${escapeHtml(t(x.key, x.params))}</li>`).join('')}</ul></div>`;
  }

  function writerHtml() {
    const kinds = ['factorial2', 'factorial3', 'fractional', 'ccd', 'box_behnken', 'taguchi', 'doptimal', 'lattice', 'centroid', 'vertices', 'doptimal_mixture'];
    const models = [...PROCESS_MODELS, ...MIXTURE_MODELS];
    return `<details class="doe-writer"><summary>${t('doe_writer')}</summary>
      ${field({ label: t('doe_writer_kind'), forId: 'doe-w-kind', control: `<select id="doe-w-kind">${kinds.map((k) => `<option value="${k}">${t(`doe_kind_${k}`)}</option>`).join('')}</select>` })}
      ${field({ label: t('doe_writer_vars'), forId: 'doe-w-vars', control: '<textarea id="doe-w-vars" rows="4" spellcheck="false" placeholder="Temperature 400 600&#10;Time 1 5"></textarea>', hint: t('doe_writer_vars_hint') })}
      <div class="doe-writer__row">
        ${field({ label: t('doe_writer_param'), forId: 'doe-w-param', control: '<input type="number" id="doe-w-param" min="0" max="200" step="1" value="1">', hint: t('doe_writer_param_hint') })}
        ${field({ label: t('doe_writer_seed'), forId: 'doe-w-seed', control: '<input type="number" id="doe-w-seed" min="1" step="1" value="1">' })}
      </div>
      <div class="doe-writer__opt" id="doe-w-tg" hidden>
        ${field({ label: t('doe_writer_array'), forId: 'doe-w-array', control: `<select id="doe-w-array"><option value="auto2">${t('doe_writer_array_auto2')}</option><option value="auto3">${t('doe_writer_array_auto3')}</option>${TAGUCHI_ARRAYS.map((n) => `<option value="${n}">${n}</option>`).join('')}</select>` })}
      </div>
      <div class="doe-writer__opt" id="doe-w-dopt" hidden>
        ${field({ label: t('doe_model'), forId: 'doe-w-model', control: `<select id="doe-w-model">${models.map((m) => `<option value="${m}"${m === 'quadratic' ? ' selected' : ''}>${t(`doe_model_${m}`)}</option>`).join('')}</select>` })}
        <div id="doe-w-cons-row">${field({ label: t('doe_writer_cons'), forId: 'doe-w-cons', control: '<textarea id="doe-w-cons" rows="2" spellcheck="false" placeholder="Temperature + 50*Time <= 800"></textarea>', hint: t('doe_writer_cons_hint') })}</div>
      </div>
      ${field({ label: t('doe_writer_responses'), forId: 'doe-w-resp', control: '<input type="text" id="doe-w-resp" placeholder="Eg, k">' })}
      <p class="field__hint" id="doe-w-info" role="status"></p>
      <div id="doe-w-advice"></div>
      <button type="button" class="btn-secondary" id="doe-w-go">${t('doe_writer_go')}</button>
    </details>`;
  }

  function render() {
    const tab = state.doeTable;
    const spec = state.doe.spec || {};
    const a = state.doeAnalysis;
    const mixture = !!(spec.components && Object.keys(spec.components).length);
    const models = mixture ? MIXTURE_MODELS : PROCESS_MODELS;
    const fig = a ? resolveDoeFigure(spec.figure || {}, a) : null;
    const kinds = a ? figuresFor(a) : [];
    const colRows = tab ? tab.names.map((name, i) => {
      const { role, key } = roleOf(name, spec);
      const x = rolesFromSpec(spec).cols[key] || {};
      const text = tab.columns[i].some((v) => typeof v === 'string');
      const extra = role === 'factor' && !text
        ? `<input type="number" step="any" data-doe-low="${i}" value="${x.low ?? ''}" aria-label="${t('doe_low')} ${escapeHtml(name)}" placeholder="${t('doe_low')}"><input type="number" step="any" data-doe-high="${i}" value="${x.high ?? ''}" aria-label="${t('doe_high')} ${escapeHtml(name)}" placeholder="${t('doe_high')}">`
        : role === 'component'
          ? `<input type="number" step="any" data-doe-lower="${i}" value="${x.lower ?? ''}" aria-label="${t('doe_lower')} ${escapeHtml(name)}" placeholder="${t('doe_lower')}"><input type="number" step="any" data-doe-upper="${i}" value="${x.upper ?? ''}" aria-label="${t('doe_upper')} ${escapeHtml(name)}" placeholder="${t('doe_upper')}">`
          : role === 'response'
            ? `<select data-doe-goal="${i}" aria-label="${t('doe_goal')} ${escapeHtml(name)}">${GOALS.map((g) => `<option value="${g}"${(x.goal || 'none') === g ? ' selected' : ''}>${t(`doe_goal_${g}`)}</option>`).join('')}</select>${x.goal && x.goal !== 'none' ? `<input type="number" step="any" data-doe-rlow="${i}" value="${x.low ?? ''}" aria-label="${t('doe_low')} ${escapeHtml(name)}" placeholder="${t('doe_low')}"><input type="number" step="any" data-doe-rhigh="${i}" value="${x.high ?? ''}" aria-label="${t('doe_high')} ${escapeHtml(name)}" placeholder="${t('doe_high')}">` : ''}`
            : '';
      return `<div class="doe-col"><span class="doe-col__name">${escapeHtml(name)}</span>
        <select data-doe-role="${i}" aria-label="${t('doe_role')}: ${escapeHtml(name)}">${ROLES.map((r) => `<option value="${r}"${r === role ? ' selected' : ''}>${t(`doe_role_${r || 'none'}`)}</option>`).join('')}</select>
        <span class="doe-col__extra">${extra}</span></div>`;
    }).join('') : '';
    const respNames = a ? a.fits.filter((f) => f.fit).map((f) => f.response.name) : [];
    // The axes: components (ternary, 3D over the triangle) or numeric factors.
    const overMix = !!a?.table.mixture && fig?.space !== 'process';
    const axisNames = a ? (overMix ? a.table.components.map((c) => c.name) : a.table.factors.filter((f) => f.type === 'numeric').map((f) => f.name)) : [];
    const want = overMix ? 3 : 2;
    box.innerHTML = `
      ${switchRow({ id: 'doe-on', label: t('doe_on'), hint: tab ? t('doe_on_hint') : t('doe_no_table') })}
      <div id="doe-body"${state.doe.active && tab ? '' : ' hidden'}>
        <div class="doe-cols" role="group" aria-label="${t('doe_roles')}">${colRows}</div>
        ${field({ label: t('doe_model'), forId: 'doe-model', control: `<select id="doe-model">${models.map((m) => `<option value="${m}"${(spec.model || (mixture ? 'scheffe_quadratic' : 'quadratic')) === m ? ' selected' : ''}>${t(`doe_model_${m}`)}</option>`).join('')}</select>` })}
        ${mixture && spec.factors && Object.keys(spec.factors).length ? `<div class="doe-writer__row">
          ${field({ label: t('doe_process_model'), forId: 'doe-pmodel', control: `<select id="doe-pmodel">${PROCESS_MODELS.map((m) => `<option value="${m}"${(spec.process_model || 'linear') === m ? ' selected' : ''}>${t(`doe_model_${m}`)}</option>`).join('')}</select>` })}
          ${field({ label: t('doe_crossing'), forId: 'doe-crossing', control: `<select id="doe-crossing">${CROSSINGS.map((m) => `<option value="${m}"${(spec.crossing || 'kcv') === m ? ' selected' : ''}>${t(`doe_crossing_${m}`)}</option>`).join('')}</select>` })}
        </div><p class="field__hint">${t('doe_crossing_hint')}</p>` : ''}
        ${!mixture ? field({ label: t('doe_sn_label'), forId: 'doe-sn', control: `<select id="doe-sn">${['', 'auto', ...SN_KINDS].map((v) => `<option value="${v}"${(spec.taguchi ? (spec.taguchi.sn || 'auto') : '') === v ? ' selected' : ''}>${t(v === '' ? 'doe_sn_off' : `doe_sn_${v}`)}</option>`).join('')}</select>` }) : ''}
        ${field({ label: t('doe_reduce'), forId: 'doe-reduce', control: `<select id="doe-reduce">${['', '0.05', '0.1'].map((v) => `<option value="${v}"${String(spec.reduce ?? '') === v ? ' selected' : ''}>${v ? `p > ${v}` : t('doe_reduce_none')}</option>`).join('')}</select>` })}
        ${a && kinds.length ? `<div class="doe-figure">
          ${field({ label: t('doe_figure'), forId: 'doe-kind', control: `<select id="doe-kind">${kinds.map((k) => `<option value="${k}"${fig?.kind === k ? ' selected' : ''}>${t(`doe_fig_${k}`)}</option>`).join('')}</select>` })}
          ${respNames.length > 1 ? field({ label: t('doe_response'), forId: 'doe-resp', control: `<select id="doe-resp">${respNames.map((n) => `<option${fig?.fit?.response.name === n ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select>` }) : ''}
          ${axisNames.length > want && ['contour', 'ternary', 'surface3d', 'overlay', 'interaction'].includes(fig?.kind) ? `<div class="doe-axes">${Array.from({ length: want }, (_, q) => `<select data-doe-axis="${q}" aria-label="${t('doe_axis')} ${q + 1}">${axisNames.map((n) => `<option${fig.axes[q] === n ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select>`).join('')}</div>` : ''}
          ${fig?.kind === 'surface3d' ? `<p class="field__hint">${t('doe_rotate_hint')}</p>` : ''}
        </div>` : ''}
        <div class="doe-results" aria-live="polite">${resultsHtml(a)}</div>
      </div>
      ${writerHtml()}`;
    wire();
  }

  function setSpec(mutate) {
    const spec = structuredClone(state.doe.spec || {});
    mutate(spec);
    state.doe.spec = spec;
    changed();
  }

  function wire() {
    const on = box.querySelector('#doe-on');
    on.checked = !!state.doe.active;
    on.disabled = !state.doeTable;
    on.addEventListener('change', () => {
      state.doe.active = on.checked;
      // Turned on with nothing said: roles suggested from the table, to be checked.
      if (on.checked && state.doeTable && !Object.keys(state.doe.spec || {}).some((k) => ['factors', 'components'].includes(k))) {
        state.doe.spec = specFromRoles(suggestRoles(state.doeTable), { base: state.doe.spec || {} }, state.doeTable);
      }
      changed();
    });
    const tab = state.doeTable;
    const cur = () => {
      const { roles, cols } = rolesFromSpec(state.doe.spec || {});
      const byCol = {}, extra = {};
      tab.names.forEach((name) => { const { role, key } = roleOf(name, state.doe.spec || {}); if (role) { byCol[name] = role; extra[name] = cols[key] || {}; } });
      void roles;
      return { byCol, extra };
    };
    const rebuild = (fn) => {
      const { byCol, extra } = cur();
      fn(byCol, extra);
      const base = { ...(state.doe.spec || {}) };
      state.doe.spec = specFromRoles(byCol, { base, cols: extra }, tab);
      // Mixture and process models do not mix: the model follows the roles.
      const mixture = !!state.doe.spec.components;
      if (state.doe.spec.model && MIXTURE_MODELS.includes(state.doe.spec.model) !== mixture) delete state.doe.spec.model;
      changed();
    };
    box.querySelectorAll('[data-doe-role]').forEach((sel) => sel.addEventListener('change', () => rebuild((byCol, extra) => {
      const name = tab.names[Number(sel.dataset.doeRole)];
      if (sel.value) byCol[name] = sel.value; else delete byCol[name];
      extra[name] = {};
      // A component makes the others mixture components or nothing: factors go.
      if (sel.value === 'component') for (const [k, v] of Object.entries(byCol)) if (v === 'factor') delete byCol[k];
      if (sel.value === 'factor') for (const [k, v] of Object.entries(byCol)) if (v === 'component') delete byCol[k];
    })));
    const bindNum = (attr, key) => box.querySelectorAll(`[data-doe-${attr}]`).forEach((inp) => inp.addEventListener('change', () => rebuild((byCol, extra) => {
      const name = tab.names[Number(inp.dataset[`doe${attr[0].toUpperCase()}${attr.slice(1)}`])];
      extra[name] = { ...(extra[name] || {}), [key]: inp.value === '' ? null : num(inp.value) };
    })));
    if (tab) {
      bindNum('low', 'low'); bindNum('high', 'high'); bindNum('lower', 'lower'); bindNum('upper', 'upper'); bindNum('rlow', 'low'); bindNum('rhigh', 'high');
      box.querySelectorAll('[data-doe-goal]').forEach((sel) => sel.addEventListener('change', () => rebuild((byCol, extra) => {
        const name = tab.names[Number(sel.dataset.doeGoal)];
        extra[name] = { ...(extra[name] || {}), goal: sel.value };
      })));
    }
    box.querySelector('#doe-model')?.addEventListener('change', (e) => setSpec((s) => { s.model = e.target.value; }));
    box.querySelector('#doe-pmodel')?.addEventListener('change', (e) => setSpec((s) => { s.process_model = e.target.value; }));
    box.querySelector('#doe-crossing')?.addEventListener('change', (e) => setSpec((s) => { s.crossing = e.target.value; }));
    box.querySelector('#doe-sn')?.addEventListener('change', (e) => setSpec((s) => {
      if (!e.target.value) { delete s.taguchi; return; }
      s.taguchi = e.target.value === 'auto' ? {} : { sn: e.target.value };
    }));
    box.querySelector('#doe-reduce')?.addEventListener('change', (e) => setSpec((s) => { if (e.target.value) s.reduce = Number(e.target.value); else delete s.reduce; }));
    box.querySelector('#doe-kind')?.addEventListener('change', (e) => setSpec((s) => { s.figure = { ...(s.figure || {}), kind: e.target.value }; }));
    box.querySelector('#doe-resp')?.addEventListener('change', (e) => setSpec((s) => { s.figure = { ...(s.figure || {}), response: e.target.value }; }));
    box.querySelectorAll('[data-doe-axis]').forEach((sel) => sel.addEventListener('change', () => setSpec((s) => {
      const axes = [...box.querySelectorAll('[data-doe-axis]')].map((x) => x.value);
      s.figure = { ...(s.figure || {}), axes: [...new Set(axes)] };
    })));
    wireWriter();
  }

  function wireWriter() {
    const kind = box.querySelector('#doe-w-kind'), vars = box.querySelector('#doe-w-vars'), param = box.querySelector('#doe-w-param');
    const seed = box.querySelector('#doe-w-seed'), resp = box.querySelector('#doe-w-resp'), info = box.querySelector('#doe-w-info');
    const model = box.querySelector('#doe-w-model'), cons = box.querySelector('#doe-w-cons'), dopt = box.querySelector('#doe-w-dopt');
    const arr = box.querySelector('#doe-w-array'), tgBox = box.querySelector('#doe-w-tg'), adv = box.querySelector('#doe-w-advice');
    const read = () => vars.value.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.match(/^(.*?)[\s;,]+(-?[\d.,eE+-]+)[\s;,]+(-?[\d.,eE+-]+)\s*$/);
      return m ? { name: m[1].trim(), a: num(m[2]), b: num(m[3]) } : { name: l, a: null, b: null };
    });
    const make = () => {
      const v = read();
      const k = v.length;
      const p = Number(param.value) || 0;
      const mixtureKind = ['lattice', 'centroid', 'vertices', 'doptimal_mixture'].includes(kind.value);
      if (k < (mixtureKind ? 3 : 2)) return { error: t('doe_writer_need', { n: mixtureKind ? 3 : 2 }) };
      let runs, note = '';
      switch (kind.value) {
        case 'factorial2': runs = D.factorial(k, 2); break;
        case 'factorial3': runs = D.factorial(k, 3); break;
        case 'fractional': {
          const gens = D.DEFAULT_GENERATORS[`${k}-${p}`];
          if (!gens) return { error: t('doe_writer_no_fraction', { k, p }) };
          const f = D.fractional(k, gens);
          runs = f.runs;
          note = t('doe_writer_fraction', { gens: gens.join(', '), res: f.resolution });
          return { runs: f.runs, v, note, mixture: false, resolution: f.resolution };
        }
        case 'taguchi': {
          const name = arr.value === 'auto2' ? chooseArray(k, 2) : arr.value === 'auto3' ? chooseArray(k, 3) : arr.value;
          if (!name) return { error: t('doe_writer_too_many', { array: arr.value === 'auto2' ? 'L16' : 'L27', max: arr.value === 'auto2' ? 15 : 13 }) };
          let d;
          try { d = taguchiDesign(name, k); } catch (e) { return { error: t('doe_writer_too_many', { array: name, max: e.max ?? '' }) }; }
          const reps = p >= 2 ? Math.min(10, p) : 1;
          const bits = [t('doe_writer_taguchi', { array: name, cols: d.columns.join(', ') })];
          if (d.regular && Number.isFinite(d.resolution)) bits.push(t('doe_writer_res', { res: ['', '', '', 'III', 'IV', 'V', 'VI'][d.resolution] || d.resolution }));
          if (d.free.length) bits.push(t('doe_writer_free', { list: d.free.map((f) => `${f.column} (${f.holds.join(', ')})`).join('; ') }));
          if (reps > 1) bits.push(t('doe_writer_taguchi_reps', { n: reps }));
          return { runs: d.runs, v, note: bits.join(' · '), mixture: false, design: d, reps };
        }
        case 'ccd': runs = D.ccd(k, { center: p || undefined }).runs; break;
        case 'box_behnken': if (k < 3 || k > 5) return { error: t('doe_writer_bbd') }; runs = D.boxBehnken(k, { center: p || undefined }).runs; break;
        case 'lattice': runs = D.simplexLattice(k, Math.max(1, p || 2)); break;
        case 'centroid': runs = D.simplexCentroid(k); break;
        case 'vertices': {
          const ev = D.extremeVertices(v.map((x) => x.a ?? 0), v.map((x) => x.b ?? 1));
          runs = [...ev.vertices, ...ev.edges, ...(ev.centroid ? [ev.centroid] : [])];
          // In real proportions already: as pseudo-components of no bounds.
          return { runs, real: true, v };
        }
        case 'doptimal':
        case 'doptimal_mixture': {
          // Any number of runs, an irregular region: a search (designs.js dOptimal).
          const mix = kind.value === 'doptimal_mixture';
          const m = mix ? (MIXTURE_MODELS.includes(model.value) ? model.value : 'scheffe_quadratic') : (PROCESS_MODELS.includes(model.value) ? model.value : 'quadratic');
          const terms = modelTerms(m, v.map((x) => x.name));
          const n = p > 1 ? p : terms.length + Math.max(3, Math.ceil(terms.length / 2));
          if (n < terms.length) return { error: t('doe_writer_more_runs', { p: terms.length }) };
          let candidates;
          if (mix) candidates = D.mixtureCandidates(v.map((x) => x.a ?? 0), v.map((x) => x.b ?? 1));
          else {
            const parsed = parseConstraints(cons.value, v.map((x) => x.name));
            if (parsed.error) return { error: t('doe_writer_bad_cons', { line: parsed.error }) };
            candidates = D.processCandidates(v.map((x) => ({ name: x.name, low: x.a ?? -1, high: x.b ?? 1 })), { model: m, constraints: parsed.list });
          }
          let d;
          try { d = D.dOptimal(candidates, terms, n, { seed: Number(seed.value) || 1 }); } catch { return { error: t('doe_writer_no_region') }; }
          note = mix ? t('doe_writer_dopt_mix', { p: terms.length }) : t('doe_writer_dopt', { p: terms.length, eff: d.efficiency.toFixed(1) });
          return mix ? { runs: d.runs, real: true, v, note } : { runs: d.runs, v, note, mixture: false };
        }
        default: return { error: '' };
      }
      return { runs, v, note, mixture: mixtureKind };
    };
    const show = () => {
      const dk = ['doptimal', 'doptimal_mixture'].includes(kind.value);
      dopt.hidden = !dk;
      tgBox.hidden = kind.value !== 'taguchi';
      box.querySelector('#doe-w-cons-row').hidden = kind.value !== 'doptimal';
      if (dk) {
        // The model follows the kind (process or Scheffé).
        const want = kind.value === 'doptimal' ? PROCESS_MODELS : MIXTURE_MODELS;
        for (const o of model.options) o.hidden = !want.includes(o.value);
        if (!want.includes(model.value)) model.value = want === PROCESS_MODELS ? 'quadratic' : 'scheffe_quadratic';
      }
      const r = make();
      info.textContent = r.error || `${t('doe_writer_runs', { n: r.runs.length })}${r.note ? ` · ${r.note}` : ''}`;
      // What this design cannot tell, and the better way.
      const advice = r.error ? [] : writerAdvice(kind.value, read().length, { design: r.design || null, resolution: r.resolution ?? null });
      adv.innerHTML = advice.length ? adviceHtml(advice) : '';
    };
    // A D-optimal search takes a moment: shown once the typing stops.
    let timer = null;
    const later = () => { clearTimeout(timer); timer = setTimeout(show, ['doptimal', 'doptimal_mixture'].includes(kind.value) ? 350 : 0); };
    for (const el of [kind, vars, param, model, cons, seed, arr]) { el.addEventListener('input', later); el.addEventListener('change', later); }
    box.querySelector('#doe-w-go').addEventListener('click', () => {
      const r = make();
      if (r.error) { info.textContent = r.error; return; }
      const names = resp.value.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
      // A Taguchi run repeated: one column per repeat ("Yield 1", "Yield 2"…).
      const responses = r.reps > 1 ? names.flatMap((n) => Array.from({ length: r.reps }, (_, i) => `${n} ${i + 1}`)) : names;
      const opts = { responses, seed: Number(seed.value) || 1 };
      const csv = r.real
        ? D.runSheet(r.runs, { components: r.v.map((x) => ({ name: x.name, lower: 0 })), total: 1, ...opts })
        : r.mixture
          ? D.runSheet(r.runs, { components: r.v.map((x) => ({ name: x.name, lower: x.a ?? 0 })), total: 1, ...opts })
          : D.runSheet(r.runs, { factors: r.v.map((x) => ({ name: x.name, low: x.a ?? -1, high: x.b ?? 1 })), ...opts });
      downloadBlob(csv, `design_${r.design ? r.design.array : kind.value}.csv`, 'text/csv');
    });
    show();
  }

  return {
    render,
    /** The file loaded: read as a table of runs (text columns kept). */
    async setFile(file) {
      let tab = null;
      try { tab = file?.text ? parseRunTable(await file.text()) : null; } catch { tab = null; }
      // Only a table: a spectrum of thousands of rows is not a design.
      state.doeTable = tab && tab.columns[0]?.length <= 500 && tab.names.length <= 40 ? tab : null;
      if (!state.doeTable) state.doe.active = false;
      recompute();
      render();
    },
    /** A recipe with design: turns it on with its section. */
    setRecipe(recipe) {
      if (!recipe?.design) return;
      state.doe = { active: true, spec: structuredClone(recipe.design) };
      recompute();
      render();
    },
  };
}
