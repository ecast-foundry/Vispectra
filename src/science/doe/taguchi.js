// ============================================================
// SCIENCE — DESIGN OF EXPERIMENTS — TAGUCHI, AND BETTER WAYS
// ============================================================
// Taguchi's orthogonal arrays and signal-to-noise ratios, as used in many
// laboratories, with what a statistician would add:
//
//   orthogonalArray   L4, L8, L16 (2 levels), L9, L27 (3 levels), L12
//                     (2 levels, Plackett–Burman type), L18 (one column
//                     of 2 levels, seven of 3), in Taguchi's standard
//                     column order (the tables printed in the books)
//   taguchiDesign     the factors put on the columns that confound the
//                     least (minimum aberration), not just the first ones;
//                     which interactions fall on which factor or free column
//   snRatio           larger / smaller is better, nominal is best (dB)
//   taguchiAnalysis   per run its mean, s and S/N; per factor the mean S/N
//                     and mean response at each level, delta and rank; the
//                     best levels and the additive prediction; and the
//                     dual response (the mean and ln s modelled apart)
//   designAdvice      for any design or table of runs: what it cannot
//                     tell, and the better way that would (resolution III,
//                     one factor at a time, a mixture taken as factors, no
//                     centre points, no repeats, more runs than needed…)
//
// Regular arrays are built over GF(2) and GF(3) from their base columns,
// so a column's interactions are known exactly; L12 and L18 are not
// regular (interactions spread thinly over every column).
// Refs.: Taguchi, System of Experimental Design (1987); Phadke, Quality
// Engineering Using Robust Design (1989), ch. 7–8; Montgomery, Design and
// Analysis of Experiments, §8 and §12 (critique of S/N); Box, Technometrics
// 30 (1988) 1–17; Vining & Myers, J. Qual. Technol. 22 (1990) 38–45;
// Wu & Hamada, Experiments (2009), ch. 7–8 (non-regular arrays).
// Pure.
// ============================================================

import { modelTerms, fitModel } from './models.js';

export const TAGUCHI_ARRAYS = ['L4', 'L8', 'L9', 'L12', 'L16', 'L18', 'L27'];
export const SN_KINDS = ['larger', 'smaller', 'nominal'];

// Taguchi's L12 and L18 as printed (levels 1, 2, 3).
const L12 = [
  '11111111111', '11111222222', '11222111222', '12122122112', '12212212121', '12221221211',
  '21221122121', '21212221112', '21122212211', '22211112212', '22121211122', '22112121221',
];
const L18 = [
  '11111111', '11222222', '11333333', '12112233', '12223311', '12331122',
  '13121323', '13232131', '13313212', '21133221', '21211332', '21322113',
  '22123132', '22231213', '22312321', '23132312', '23213123', '23321231',
];

const REGULAR = { L4: [2, 2], L8: [2, 3], L16: [2, 4], L9: [3, 2], L27: [3, 3] };

/** The columns of a regular array: normalized nonzero vectors over GF(s), in Taguchi's order. */
function vectorsOf(s, m) {
  // Two levels: column j holds the base columns whose bits are set in j (A, B, AB, C, AC, BC, ABC…).
  if (s === 2) return Array.from({ length: 2 ** m - 1 }, (_, j) => Array.from({ length: m }, (_, k) => ((j + 1) >> k) & 1));
  // Three levels (the last nonzero coordinate 1): L9 A, B, AB, AB²; L27 as Taguchi's 13 columns.
  if (m === 2) return [[1, 0], [0, 1], [1, 1], [2, 1]];
  return [[1, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0], [0, 0, 1], [1, 0, 1], [2, 0, 1], [0, 1, 1], [1, 1, 1], [2, 1, 1], [0, 2, 1], [1, 2, 1], [2, 2, 1]];
}

/** v scaled so that its last nonzero coordinate is 1 (GF(3); GF(2) is already). */
function normalize(v, s) {
  const last = [...v].reverse().find((x) => x % s !== 0);
  if (!last || s === 2) return v.map((x) => ((x % s) + s) % s);
  const inv = last % s === 1 ? 1 : 2;
  return v.map((x) => (((x * inv) % s) + s) % s);
}
const same = (a, b) => a.every((x, i) => x === b[i]);

/**
 * An orthogonal array by its name.
 * @returns {{ name, runs: number[][] (levels 0, 1, 2), levels: number[] (per column), regular: boolean, s?, m?, vectors? }}
 */
export function orthogonalArray(name) {
  const n = String(name).toUpperCase();
  if (REGULAR[n]) {
    const [s, m] = REGULAR[n];
    const vectors = vectorsOf(s, m);
    const runs = Array.from({ length: s ** m }, (_, r) => {
      const d = Array.from({ length: m }, (_, k) => Math.floor(r / s ** (m - 1 - k)) % s);
      return vectors.map((v) => v.reduce((acc, c, k) => acc + c * d[k], 0) % s);
    });
    return { name: n, runs, levels: vectors.map(() => s), regular: true, s, m, vectors };
  }
  if (n === 'L12') return { name: n, runs: L12.map((r) => [...r].map((c) => Number(c) - 1)), levels: Array(11).fill(2), regular: false };
  if (n === 'L18') return { name: n, runs: L18.map((r) => [...r].map((c) => Number(c) - 1)), levels: [2, 3, 3, 3, 3, 3, 3, 3], regular: false };
  throw new Error(`unknown orthogonal array ${name}`);
}

/** The smallest array for k factors of `levels` (2 or 3; 'mixed': one of 2, the rest of 3), or null. */
export function chooseArray(k, levels) {
  if (levels === 2) return k <= 3 ? 'L4' : k <= 7 ? 'L8' : k <= 11 ? 'L12' : k <= 15 ? 'L16' : null;
  if (levels === 3) return k <= 4 ? 'L9' : k <= 7 ? 'L18' : k <= 13 ? 'L27' : null;
  if (levels === 'mixed') return k >= 2 && k <= 8 ? 'L18' : null;
  return null;
}

const LET = 'ABCDEFGHJKLMNOP';

/** The sets of columns among `cols` whose vectors add to zero with nonzero coefficients (the defining words), up to `maxLen`. */
function words(vectors, cols, s, maxLen) {
  const out = [];
  const m = vectors[0].length;
  const rec = (start, chosen) => {
    if (chosen.length >= 3) {
      // Coefficients: the first 1, the others 1 … s−1.
      const nCoef = (s - 1) ** (chosen.length - 1);
      for (let c = 0; c < nCoef; c++) {
        const coef = [1];
        let q = c;
        for (let i = 1; i < chosen.length; i++) { coef.push((q % (s - 1)) + 1); q = Math.floor(q / (s - 1)); }
        const sum = Array(m).fill(0);
        chosen.forEach((ci, i) => vectors[cols[ci]].forEach((x, k) => { sum[k] += coef[i] * x; }));
        if (sum.every((x) => x % s === 0)) { out.push([...chosen]); break; }
      }
    }
    if (chosen.length === maxLen) return;
    for (let i = start; i < cols.length; i++) rec(i + 1, [...chosen, i]);
  };
  rec(0, []);
  return out;
}

/** The interactions of two columns: the column(s) they fall on (GF(2): one; GF(3): two). */
function interactionColumns(vectors, a, b, s) {
  const va = vectors[a], vb = vectors[b];
  const sums = s === 2 ? [va.map((x, k) => x + vb[k])] : [va.map((x, k) => x + vb[k]), va.map((x, k) => x + 2 * vb[k])];
  return sums.map((v) => normalize(v, s)).map((v) => vectors.findIndex((w) => same(w, v))).filter((j) => j >= 0);
}

/**
 * A Taguchi design for k factors: the array, the columns used (1-based,
 * as in the printed table), the runs in coded units (−1, 0, +1), the
 * resolution, and where the two-factor interactions fall.
 * @param {string} name   'L4' … 'L27'
 * @param {number} k      factors (all of the array's levels; L18: the first of 2 levels when `twoLevelFirst`)
 */
export function taguchiDesign(name, k, { twoLevelFirst = true } = {}) {
  const oa = orthogonalArray(name);
  const code = (lv, s) => (s === 2 ? (lv ? 1 : -1) : lv - 1);
  if (!oa.regular) {
    // L12: any k ≤ 11 columns, in order. L18: column 1 (2 levels) for the first factor when wanted, then 2…8.
    const max = oa.name === 'L12' ? 11 : twoLevelFirst ? 8 : 7;
    if (k > max || k < 1) throw Object.assign(new Error('too many factors'), { code: 'DOE_TOO_MANY_FACTORS', max });
    const cols = oa.name === 'L18' && !twoLevelFirst ? Array.from({ length: k }, (_, i) => i + 1) : Array.from({ length: k }, (_, i) => i);
    return {
      array: oa.name, regular: false, columns: cols.map((c) => c + 1), levels: cols.map((c) => oa.levels[c]),
      runs: oa.runs.map((r) => cols.map((c) => code(r[c], oa.levels[c]))),
      resolution: 3, words: [], confounded: [], free: [], partial: true,
    };
  }
  const { s, m, vectors } = oa;
  if (k > vectors.length || k < 1) throw Object.assign(new Error('too many factors'), { code: 'DOE_TOO_MANY_FACTORS', max: vectors.length });
  // The base columns first (a full factorial in them), then the other
  // columns that leave the fewest short words (minimum aberration).
  const base = vectors.map((v, j) => (v.filter((x) => x).length === 1 ? j : -1)).filter((j) => j >= 0);
  let cols;
  if (k <= m) cols = base.slice(0, k);
  else {
    const rest = vectors.map((_, j) => j).filter((j) => !base.includes(j));
    let best = null;
    const rec = (start, acc) => {
      if (acc.length === k - m) {
        const c = [...base, ...acc];
        const w = words(vectors, c, s, Math.min(k, 5));
        const score = [3, 4, 5].map((L) => w.filter((x) => x.length === L).length);
        // Fewer words of 3, then of 4, then of 5 (ties: the lower columns, as found first).
        const d = best ? score.findIndex((v, i) => v !== best.score[i]) : -1;
        if (!best || (d >= 0 && score[d] < best.score[d])) best = { cols: c, score };
        return;
      }
      for (let i = start; i < rest.length; i++) rec(i + 1, [...acc, rest[i]]);
    };
    rec(0, []);
    cols = best.cols;
  }
  const w = k > m ? words(vectors, cols, s, Math.min(k, 6)) : [];
  const resolution = w.length ? Math.min(...w.map((x) => x.length)) : Infinity;
  // Each pair of factors: the columns its interaction falls on; on a
  // factor's column it is confounded with that factor.
  const confounded = [], freeMap = new Map();
  for (let a = 0; a < k; a++) {
    for (let b = a + 1; b < k; b++) {
      for (const j of interactionColumns(vectors, cols[a], cols[b], s)) {
        const f = cols.indexOf(j);
        const label = `${LET[a]}×${LET[b]}`;
        if (f >= 0) confounded.push({ factor: f, interaction: [a, b], label, column: j + 1 });
        else { if (!freeMap.has(j)) freeMap.set(j, []); freeMap.get(j).push(label); }
      }
    }
  }
  return {
    array: oa.name, regular: true, columns: cols.map((c) => c + 1), levels: cols.map(() => s),
    runs: oa.runs.map((r) => cols.map((c) => code(r[c], s))),
    resolution, words: w.map((x) => x.map((i) => LET[i]).join('')),
    confounded, free: [...freeMap.entries()].sort((x, y) => x[0] - y[0]).map(([j, labels]) => ({ column: j + 1, holds: labels })),
    partial: false,
  };
}

// ── Signal-to-noise ──

/** Taguchi's S/N in dB of the repeats of one run. */
export function snRatio(ys, kind) {
  const y = ys.filter(Number.isFinite);
  if (!y.length) return NaN;
  const n = y.length;
  if (kind === 'larger') return y.some((v) => v === 0) ? NaN : -10 * Math.log10(y.reduce((a, v) => a + 1 / (v * v), 0) / n);
  if (kind === 'smaller') return -10 * Math.log10(y.reduce((a, v) => a + v * v, 0) / n);
  // Nominal is best (type I): 10 log(ȳ² / s²).
  if (n < 2) return NaN;
  const mean = y.reduce((a, v) => a + v, 0) / n;
  const s2 = y.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1);
  return s2 > 0 ? 10 * Math.log10((mean * mean) / s2) : NaN;
}

/** The S/N kind for a response's goal. */
export const snKindFor = (goal) => (goal === 'maximize' ? 'larger' : goal === 'minimize' ? 'smaller' : 'nominal');

const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const sd = (a) => (a.length > 1 ? Math.sqrt(a.reduce((s, v) => s + (v - avg(a)) ** 2, 0) / (a.length - 1)) : NaN);

/**
 * The Taguchi analysis of a response.
 * @param {object} dt     designTable()'s
 * @param {object} resp   one of dt.responses
 * @param {string} kind   'larger' | 'smaller' | 'nominal'
 */
export function taguchiAnalysis(dt, resp, kind) {
  const notes = [];
  // Runs: the rows of the same settings together, each with its repeats.
  const values = dt.repeats(resp);
  const groups = new Map();
  dt.real.forEach((row, i) => {
    const key = JSON.stringify(row.slice(dt.q));
    if (!groups.has(key)) groups.set(key, { settings: row.slice(dt.q), point: dt.coded[i], ys: [] });
    groups.get(key).ys.push(...values[i].filter(Number.isFinite));
  });
  const runs = [...groups.values()].filter((g) => g.ys.length).map((g) => ({ ...g, mean: avg(g.ys), s: sd(g.ys), n: g.ys.length, sn: snRatio(g.ys, kind) }));
  const nRep = Math.min(...runs.map((r) => r.n));
  if (nRep < 2) notes.push({ key: kind === 'nominal' ? 'doe.advice.sn_need_repeats' : 'doe.advice.sn_one_value', params: { name: resp.name } });
  const ok = runs.filter((r) => Number.isFinite(r.sn));
  // Per factor: the mean S/N and mean response at each level.
  const factors = dt.factors.map((f, fi) => {
    const lv = f.type === 'numeric' ? [...new Set(ok.map((r) => r.settings[fi]))].sort((a, b) => a - b) : f.levels;
    const levels = lv.map((v) => {
      const at = ok.filter((r) => r.settings[fi] === v);
      return { value: v, n: at.length, sn: at.length ? avg(at.map((r) => r.sn)) : NaN, mean: at.length ? avg(at.map((r) => r.mean)) : NaN };
    }).filter((l) => l.n > 0);
    const sns = levels.map((l) => l.sn);
    const best = levels.reduce((b, l) => (l.sn > b.sn ? l : b), levels[0] || { sn: NaN });
    // Unbalanced levels: the means are not comparable as they stand.
    const balanced = levels.every((l) => l.n === levels[0].n);
    return { name: f.name, levels, delta: Math.max(...sns) - Math.min(...sns), best: best?.value, balanced };
  });
  const ranked = [...factors].sort((a, b) => b.delta - a.delta);
  factors.forEach((f) => { f.rank = ranked.indexOf(f) + 1; });
  if (factors.some((f) => !f.balanced)) notes.push({ key: 'doe.advice.sn_unbalanced', params: {} });
  const grand = ok.length ? avg(ok.map((r) => r.sn)) : NaN;
  const grandMean = ok.length ? avg(ok.map((r) => r.mean)) : NaN;
  // The additive prediction at the best levels (it assumes no interactions).
  const predictedSn = grand + factors.reduce((a, f) => a + ((f.levels.find((l) => l.value === f.best)?.sn ?? grand) - grand), 0);
  const predictedMean = grandMean + factors.reduce((a, f) => a + ((f.levels.find((l) => l.value === f.best)?.mean ?? grandMean) - grandMean), 0);
  // The dual response: the mean and ln s, each with its own linear model,
  // to tell the factors that move the mean from those that move the spread.
  let dual = null;
  if (nRep >= 2 && runs.length > dt.variables.length + 1) {
    try {
      const terms = modelTerms('linear', dt.variables.map((v) => v.name), { numeric: dt.variables.map((v) => v.numeric), group: dt.variables.map((v) => dt.factors.indexOf(v.factor)) });
      const pts = runs.map((r) => r.point);
      const mean = fitModel(pts, runs.map((r) => r.mean), terms);
      const lnS = runs.every((r) => r.s > 0) ? fitModel(pts, runs.map((r) => Math.log(r.s)), terms) : null;
      dual = { mean, lnS };
    } catch { dual = null; }
  }
  return { response: resp.name, kind, runs, repeats: nRep, factors, grand, grandMean, predictedSn, predictedMean, dual, notes };
}

// ── Advice: what a design cannot tell, and the better way ──

const bbdRuns = { 3: 15, 4: 27, 5: 46 };
const ccdRuns = (k) => 2 ** k + 2 * k + (k <= 2 ? 5 : 6);
const res4Runs = (k) => 2 ** Math.ceil(Math.log2(2 * k));

/** Advice for a design about to be written (the writer). */
export function writerAdvice(kind, k, { design = null, mixture = false, resolution = null } = {}) {
  const out = [];
  // A fraction of resolution III: the main effects on two-factor interactions.
  if (kind === 'fractional' && resolution === 3) out.push({ key: 'doe.advice.res4_instead', params: { n: res4Runs(k), k } });
  if (kind === 'taguchi' && design) {
    if (mixture) out.push({ key: 'doe.advice.taguchi_mixture', params: {} });
    if (!design.regular) out.push({ key: 'doe.advice.nonregular', params: { array: design.array } });
    else if (design.resolution === 3) {
      const ex = design.confounded.slice(0, 3).map((c) => `${LET[c.factor]} = ${c.label}`).join(', ');
      out.push({ key: 'doe.advice.res3', params: { array: design.array, examples: ex } });
      if (design.levels[0] === 2) out.push({ key: 'doe.advice.res4_instead', params: { n: res4Runs(k), k } });
    } else if (design.resolution === 4) out.push({ key: 'doe.advice.res4', params: { array: design.array } });
    if (design.levels.some((l) => l === 3)) {
      const alt = bbdRuns[k] ? { key: 'doe.advice.rsm_bbd', params: { k, bbd: bbdRuns[k], ccd: ccdRuns(k) } } : k <= 6 ? { key: 'doe.advice.rsm_ccd', params: { k, ccd: ccdRuns(k) } } : null;
      if (alt) out.push(alt);
    }
    out.push({ key: 'doe.advice.sn_dual', params: {} });
  }
  if (kind === 'factorial3' && k >= 3 && bbdRuns[k]) out.push({ key: 'doe.advice.full3_bbd', params: { n: 3 ** k, k, bbd: bbdRuns[k], ccd: ccdRuns(k) } });
  if (kind === 'factorial2' && k >= 5) out.push({ key: 'doe.advice.full2_fraction', params: { n: 2 ** k, half: 2 ** (k - 1), k } });
  if (kind === 'factorial2' || kind === 'fractional') out.push({ key: 'doe.advice.add_centre', params: {} });
  return out;
}

/**
 * Advice on a table of runs and its analysis: what it cannot tell, and
 * the better way. Each { key, params }.
 */
export function designAdvice(dt, analysis = null) {
  const out = [];
  if (!dt?.runs) return out;
  const numF = dt.factors.filter((f) => f.type === 'numeric');
  const at = (f) => dt.factorAt[dt.factors.indexOf(f)];
  // Factors that add up to the same total in every run: a mixture taken as factors.
  if (!dt.mixture && numF.length >= 2) {
    const sums = dt.real.map((row) => numF.reduce((a, f) => a + row[dt.q + dt.factors.indexOf(f)], 0));
    const s0 = sums[0];
    if (sums.length >= 3 && Number.isFinite(s0) && s0 !== 0 && sums.every((s) => Math.abs(s - s0) <= 1e-3 * Math.abs(s0))) {
      out.push({ key: 'doe.advice.mixture_as_factors', params: { names: numF.map((f) => f.name).join(', '), total: Number(s0.toPrecision(6)) } });
    }
  }
  if (dt.mixture) return out;
  const pts = dt.coded.map((p) => numF.map((f) => p[at(f)]));
  const k = numF.length;
  if (k >= 2 && pts.length >= 3) {
    // One factor at a time: every run differs from one base run in at most one factor.
    const isOfat = pts.some((b) => pts.every((p) => p.filter((v, i) => Math.abs(v - b[i]) > 1e-9).length <= 1));
    const changes = new Set(pts.map((p) => JSON.stringify(p))).size;
    if (isOfat && changes > 2) out.push({ key: 'doe.advice.ofat', params: { k, n: 2 ** k } });
  }
  // Each two-factor interaction against the other factors' main effects
  // (linear, and quadratic for three or more levels): explained in full,
  // it is confounded with them (resolution III); in part, partly aliased.
  if (k >= 3) {
    const full = [], part = [];
    const levelsOf = (i) => new Set(pts.map((p) => Math.round(p[i] * 1e6))).size;
    for (let a = 0; a < k; a++) {
      for (let b = a + 1; b < k; b++) {
        const y = pts.map((p) => p[a] * p[b]);
        const others = [];
        for (let c = 0; c < k; c++) {
          if (c === a || c === b) continue;
          others.push({ c, col: pts.map((p) => p[c]) });
          if (levelsOf(c) >= 3) others.push({ c, col: pts.map((p) => p[c] * p[c]) });
        }
        const r2 = explained(y, others.map((o) => o.col));
        if (r2 === null) continue;
        const label = `${numF[a].name}×${numF[b].name}`;
        // The factors it falls on: those whose columns explain it most.
        const on = [...new Set(others.filter((o) => Math.abs(corr(y, o.col)) > 0.2).map((o) => numF[o.c].name))];
        if (r2 > 0.999) full.push(`${label} → ${on.join(', ') || '…'}`);
        else if (r2 > 0.1) part.push(label);
      }
    }
    const three = numF.some((_, i) => levelsOf(i) >= 3);
    if (full.length) out.push({ key: three ? 'doe.advice.alias_3level' : 'doe.advice.res3_table', params: { examples: full.slice(0, 3).join('; ') } });
    else if (part.length) out.push({ key: 'doe.advice.partial_alias', params: { names: part.slice(0, 4).join(', ') } });
  }
  // Two-level designs without centre points: curvature cannot be seen.
  const twoLevel = k >= 2 && pts.every((p) => p.every((v) => Math.abs(Math.abs(v) - 1) < 1e-9 || Math.abs(v) < 1e-9));
  if (twoLevel && pts.every((p) => p.every((v) => Math.abs(v) > 0.5))) out.push({ key: 'doe.advice.no_centre', params: {} });
  // No repeated runs: no pure error, lack of fit cannot be judged.
  const keys = dt.coded.map((p) => JSON.stringify(p.map((v) => Math.round(v * 1e6))));
  if (new Set(keys).size === keys.length && !(analysis?.taguchi?.some((tg) => tg.repeats >= 2))) out.push({ key: 'doe.advice.no_repeats', params: {} });
  // A model as long as the runs: nothing is left to judge it.
  if (analysis?.fits?.some((f) => f.fit && f.fit.anova?.residual?.df === 0)) out.push({ key: 'doe.advice.saturated', params: {} });
  // A Taguchi analysis: its S/N and the better reading.
  if (analysis?.taguchi?.length) {
    out.push({ key: 'doe.advice.sn_additive', params: {} });
    if (analysis.taguchi.some((tg) => tg.dual)) out.push({ key: 'doe.advice.sn_dual_done', params: {} });
    if (dt.factors.some((f) => f.type === 'numeric') && analysis.taguchi.some((tg) => tg.factors.some((f) => f.levels.length === 3))) out.push({ key: 'doe.advice.rsm_follow', params: {} });
  }
  return out;
}

/** Pearson correlation of two columns (0 when one is constant). */
function corr(x, y) {
  const n = x.length, mx = avg(x), my = avg(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx > 1e-12 && syy > 1e-12 ? sxy / Math.sqrt(sxx * syy) : 0;
}

/** R² of y on the columns (with an intercept), by Gram–Schmidt; null when y is constant. */
function explained(y, cols) {
  const n = y.length;
  const centre = (v) => { const m = avg(v); return v.map((x) => x - m); };
  const yc = centre(y);
  const syy = yc.reduce((a, v) => a + v * v, 0);
  if (syy < 1e-12) return null;
  const basis = [];
  for (const c of cols) {
    let v = centre(c);
    for (const q of basis) { const d = v.reduce((a, x, i) => a + x * q[i], 0); v = v.map((x, i) => x - d * q[i]); }
    const norm = Math.sqrt(v.reduce((a, x) => a + x * x, 0));
    if (norm > 1e-9 * Math.sqrt(n)) basis.push(v.map((x) => x / norm));
  }
  const ss = basis.reduce((a, q) => a + yc.reduce((s2, x, i) => s2 + x * q[i], 0) ** 2, 0);
  return ss / syy;
}
