// ============================================================
// SCIENCE — DESIGN OF EXPERIMENTS — THE ANALYSIS
// ============================================================
// A table of runs and its `design:` section in, everything a report and
// the figures need out: for each response its model (coefficients,
// ANOVA, R²…), the effects of a two-level design, and the best point by
// desirability when goals are given.
// Pure.
// ============================================================

import { designTable, resolveDesignSpec } from './table.js';
import { modelTerms, mixtureProcessTerms, fitModel, reduceModel, effectsOf, isMixtureModel } from './models.js';
import { bestDesirability } from './desirability.js';
import { taguchiAnalysis, designAdvice, snKindFor } from './taguchi.js';

export { resolveDesignSpec, designTable } from './table.js';
export { MODELS, PROCESS_MODELS, MIXTURE_MODELS, CROSSINGS, modelTerms, mixtureProcessTerms, fitModel, reduceModel, effectsOf } from './models.js';
export { TAGUCHI_ARRAYS, SN_KINDS, orthogonalArray, chooseArray, taguchiDesign, snRatio, taguchiAnalysis, writerAdvice, designAdvice } from './taguchi.js';

/**
 * @param {object} section  the recipe's `design:`
 * @param {{ columns, names }} table
 * @returns {{ table, model, fits: [{ response, fit?, effects?, error? }], best, problems, notes }}
 */
export function analyzeDesign(section, table) {
  const spec = resolveDesignSpec(section);
  const dt = designTable(spec, table);
  const notes = [];
  const out = { spec, table: dt, model: spec.model, fits: [], best: null, problems: dt.problems, notes };
  if (!dt.runs || !dt.variables.length) return out;
  const vars = dt.variables;
  const both = dt.components.length > 0 && dt.factors.length > 0;
  const fvars = vars.filter((v) => v.factor);
  const terms = both
    // A mixture made under process conditions: the two models crossed.
    ? mixtureProcessTerms(spec.model, spec.processModel, dt.components.map((c) => c.name), fvars.map((v) => v.name), {
      crossing: spec.crossing, numeric: fvars.map((v) => v.numeric), group: fvars.map((v) => dt.factors.indexOf(v.factor)),
    })
    : modelTerms(spec.model, vars.map((v) => v.name), {
      numeric: vars.map((v) => v.numeric),
      group: vars.map((v) => dt.factors.indexOf(v.factor) >= 0 ? dt.factors.indexOf(v.factor) : dt.components.indexOf(v.component)),
    });
  const mixture = isMixtureModel(spec.model);
  out.processModel = spec.processModel ?? null;
  out.crossing = spec.crossing ?? null;
  // Two-level process designs: effects (2 × coefficient), for Pareto and half-normal plots.
  const twoLevel = !mixture && dt.coded.every((x) => x.every((v) => Math.abs(Math.abs(v) - 1) < 1e-9 || Math.abs(v) < 1e-9));
  for (const resp of dt.responses) {
    const y = dt.response(resp);
    const ok = y.map((v, i) => [v, i]).filter(([v]) => Number.isFinite(v)).map(([, i]) => i);
    const rows = ok.map((i) => dt.coded[i]);
    const ys = ok.map((i) => y[i]);
    try {
      const fit = spec.reduce ? reduceModel(rows, ys, terms, { alpha: spec.reduce, mixture }) : fitModel(rows, ys, terms, { mixture });
      out.fits.push({ response: resp, fit, rows, y: ys, effects: twoLevel ? effectsOf(fit) : null });
    } catch (e) {
      out.fits.push({ response: resp, error: { key: e.code === 'DOE_TOO_FEW_RUNS' ? 'doe.problem.too_few_runs' : 'doe.problem.aliased', params: { name: resp.name, runs: e.runs ?? ys.length, terms: e.terms ?? terms.length } } });
    }
  }
  // Taguchi's analysis (S/N per run and per level) of each response, when asked for.
  if (spec.taguchi && !mixture && dt.factors.length) {
    out.taguchi = dt.responses.map((r) => taguchiAnalysis(dt, r, spec.taguchi.sn || snKindFor(r.goal)));
  }
  // The best point when the responses have goals.
  // (With Taguchi's analysis the best levels come from S/N: a main-effects
  // model would only send the best point to a corner.)
  const withGoal = spec.taguchi ? [] : out.fits.filter((f) => f.fit && f.response.goal !== 'none');
  if (withGoal.length) {
    const live = withGoal.map((f) => {
      const r = f.response;
      const lo = Math.min(...f.y), hi = Math.max(...f.y);
      return { ...r, low: r.low ?? lo, high: r.high ?? hi, predict: f.fit.predict };
    });
    // A mixture's best blend stays within every component's bounds.
    const inRegion = mixture ? (x) => dt.toReal(x).slice(0, dt.q).every((v, i) => v >= dt.components[i].lower - 1e-9 && v <= dt.components[i].upper + 1e-9) : () => true;
    const best = bestDesirability(live, vars.length, { mixture, numeric: vars.map((v) => v.numeric), inRegion, q: dt.q || 0 });
    if (best) out.best = { ...best, real: dt.toReal(best.point), responses: live.map((r) => r.name) };
  }
  // What this design cannot tell, and the better way.
  out.advice = designAdvice(dt, out);
  return out;
}

/** The analysis as a result's values (services/batch.js flattenValues): estimates ± SE and plain numbers. */
export function designValues(a) {
  const v = {};
  for (const f of a.fits) {
    if (!f.fit) continue;
    const r = {};
    for (const c of f.fit.coefficients) r[c.term] = { value: c.estimate, stderr: c.se, unit: '' };
    r.R2 = f.fit.r2; r.R2_adj = f.fit.adjR2; r.R2_pred = f.fit.predR2;
    r.s = f.fit.s; r.F = f.fit.anova.model.f; r.p = f.fit.anova.model.p;
    if (f.fit.anova.lackOfFit) r.lack_of_fit_p = f.fit.anova.lackOfFit.p;
    v[f.response.name] = r;
  }
  if (a.best) {
    v.best = { D: a.best.D };
    const names = [...a.table.components.map((c) => c.name), ...a.table.factors.map((f) => f.name)];
    names.forEach((n, i) => { if (Number.isFinite(a.best.real[i])) v.best[n] = a.best.real[i]; });
    a.best.responses.forEach((n, i) => { v.best[`${n} (predicted)`] = a.best.y[i]; });
  }
  return v;
}

const r6 = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)) : null);

/** The analysis as plain data (run.json, the MCP server): no functions, numbers to 6 digits. */
export function designSummary(a) {
  const tb = a.table;
  return {
    model: a.model, runs: tb.runs,
    ...(a.processModel ? { process_model: a.processModel, crossing: a.crossing } : {}),
    ...(tb.factors.length ? { factors: tb.factors.map((f) => (f.type === 'numeric' ? { name: f.name, type: f.type, low: f.low, high: f.high } : { name: f.name, type: f.type, levels: f.levels })) } : {}),
    ...(tb.components.length ? { components: tb.components.map((c) => ({ name: c.name, lower: c.lower, upper: r6(c.upper) })), total: tb.total } : {}),
    responses: a.fits.map((f) => (f.error ? { name: f.response.name, error: f.error } : {
      name: f.response.name, goal: f.response.goal,
      terms: f.fit.coefficients.map((c) => ({ term: c.term, estimate: r6(c.estimate), se: r6(c.se), t: r6(c.t), p: r6(c.p), ...(Number.isFinite(c.vif) ? { vif: r6(c.vif) } : {}) })),
      anova: Object.fromEntries(Object.entries(f.fit.anova).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([q, x]) => [q, r6(x)]))])),
      r2: r6(f.fit.r2), r2_adj: r6(f.fit.adjR2), r2_pred: r6(f.fit.predR2), s: r6(f.fit.s), cv_percent: r6(f.fit.cv), press: r6(f.fit.press),
      ...(f.fit.dropped?.length ? { dropped: f.fit.dropped } : {}),
      ...(f.effects ? { effects: f.effects.effects.map((e) => ({ term: e.term, effect: r6(e.effect) })), lenth: { pse: r6(f.effects.pse), me: r6(f.effects.me) } } : {}),
      notes: f.fit.notes,
    })),
    ...(a.taguchi?.length ? { taguchi: a.taguchi.map((tg) => ({
      response: tg.response, sn: tg.kind, repeats: tg.repeats,
      runs: tg.runs.map((r) => ({ settings: r.settings.map((v) => (typeof v === 'number' ? r6(v) : v)), mean: r6(r.mean), s: r6(r.s), sn_db: r6(r.sn) })),
      factors: tg.factors.map((f) => ({ name: f.name, delta_db: r6(f.delta), rank: f.rank, best: typeof f.best === 'number' ? r6(f.best) : f.best,
        levels: f.levels.map((l) => ({ level: typeof l.value === 'number' ? r6(l.value) : l.value, sn_db: r6(l.sn), mean: r6(l.mean) })) })),
      predicted: { sn_db: r6(tg.predictedSn), mean: r6(tg.predictedMean) },
      ...(tg.dual ? { dual: Object.fromEntries(Object.entries(tg.dual).filter(([, f]) => f).map(([k, f]) => [k === 'lnS' ? 'ln_s' : k, f.coefficients.map((c) => ({ term: c.term, estimate: r6(c.estimate), p: r6(c.p) }))])) } : {}),
      notes: tg.notes,
    })) } : {}),
    ...(a.advice?.length ? { advice: a.advice } : {}),
    ...(a.best ? { best: { D: r6(a.best.D), settings: Object.fromEntries([...tb.components, ...tb.factors].map((x, i) => [x.name, typeof a.best.real[i] === 'string' ? a.best.real[i] : r6(a.best.real[i])]).filter(([, v]) => v !== null)), predicted: Object.fromEntries(a.best.responses.map((n, i) => [n, r6(a.best.y[i])])) } } : {}),
    problems: a.problems,
  };
}

/** The summary as Markdown: per response its coefficients and ANOVA, then the best point. */
export function designMarkdown(s, t = (k) => k) {
  const f = (v, d = 4) => (v === null || v === undefined ? '—' : Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : v.toFixed(d));
  const p = (v) => (v === null || v === undefined ? '—' : v < 1e-4 ? '< 0.0001' : v.toFixed(4));
  const model = s.process_model ? `${s.model} × ${s.process_model} (${s.crossing})` : s.model;
  const lines = [`# ${t('doe_md_title')}`, '', `${t('doe_md_model')}: \`${model}\` · ${t('doe_md_runs')}: ${s.runs}`, ''];
  for (const r of s.responses) {
    lines.push(`## ${r.name}`, '');
    if (r.error) { lines.push(t(r.error.key, r.error.params), ''); continue; }
    lines.push(`| ${t('doe_md_term')} | ${t('doe_md_estimate')} | SE | t | p |`, '|---|---:|---:|---:|---:|');
    for (const c of r.terms) lines.push(`| ${c.term} | ${f(c.estimate)} | ${f(c.se)} | ${f(c.t, 2)} | ${p(c.p)} |`);
    lines.push('', `| ${t('doe_md_source')} | df | SS | MS | F | p |`, '|---|---:|---:|---:|---:|---:|');
    for (const [k, v] of Object.entries(r.anova)) lines.push(`| ${t(`doe_src_${k}`)} | ${v.df ?? ''} | ${f(v.ss)} | ${v.ms === undefined || v.ms === null ? '' : f(v.ms)} | ${v.f === undefined || v.f === null ? '' : f(v.f, 2)} | ${v.p === undefined || v.p === null ? '' : p(v.p)} |`);
    lines.push('', `R² = ${f(r.r2)} · R²adj = ${f(r.r2_adj)} · R²pred = ${f(r.r2_pred)} · s = ${f(r.s)}`, '');
    if (r.dropped?.length) lines.push(`${t('doe_md_dropped')}: ${r.dropped.join(', ')}`, '');
    for (const n of r.notes || []) lines.push(`- ${t(n.key, n.params)}`);
    if (r.notes?.length) lines.push('');
  }
  if (s.best) {
    lines.push(`## ${t('doe_md_best')}`, '', `D = ${f(s.best.D, 3)}`, '');
    for (const [k, v] of Object.entries(s.best.settings)) lines.push(`- ${k} = ${typeof v === 'string' ? v : f(v)}`);
    for (const [k, v] of Object.entries(s.best.predicted)) lines.push(`- ${k} (${t('doe_predicted').toLowerCase()}) = ${f(v)}`);
    lines.push('');
  }
  for (const tg of s.taguchi || []) {
    lines.push(`## ${t('doe_md_taguchi')}: ${tg.response} (S/N ${t(`doe_sn_${tg.sn}`)})`, '');
    lines.push(`| ${t('doe_md_factor')} | ${t('doe_md_levels_sn')} | Δ (dB) | ${t('doe_md_rank')} | ${t('doe_md_best_level')} |`, '|---|---|---:|---:|---|');
    for (const fc of tg.factors) lines.push(`| ${fc.name} | ${fc.levels.map((l) => `${l.level}: ${f(l.sn_db, 2)}`).join(' · ')} | ${f(fc.delta_db, 2)} | ${fc.rank} | ${fc.best} |`);
    lines.push('', `${t('doe_md_sn_predicted')}: S/N ≈ ${f(tg.predicted.sn_db, 2)} dB, ${tg.response} ≈ ${f(tg.predicted.mean)}`, '');
    if (tg.dual) {
      for (const [k, terms] of Object.entries(tg.dual)) lines.push(`${t(`doe_md_dual_${k}`)}: ${terms.filter((c) => c.term !== 'Intercept').map((c) => `${c.term} (p ${p(c.p)})`).join(', ')}`);
      lines.push('');
    }
    for (const n of tg.notes || []) lines.push(`- ${t(n.key, n.params)}`);
    if (tg.notes?.length) lines.push('');
  }
  if (s.advice?.length) {
    lines.push(`## ${t('doe_md_advice')}`, '');
    for (const ad of s.advice) lines.push(`- ${t(ad.key, ad.params)}`);
    lines.push('');
  }
  for (const pr of s.problems || []) lines.push(`- ${t(pr.key, pr.params)}`);
  return lines.join('\n') + '\n';
}
