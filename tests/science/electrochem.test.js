// Electrochemistry on voltammograms simulated with known answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sweeps, cvPeaks, scanRate, tafel } from '../../src/science/electrochem/cv.js';
import { applyPipelineDetailed } from '../../src/services/pipeline.js';

const F = 96485.33212, R = 8.314462618, T = 298.15, f = F / (R * T);

/**
 * Reversible R → O + e⁻ (only R in solution), equal D: the current is the
 * semi-derivative of nFA√D·C·θ/(1+θ), θ = exp(f(E − E0)) (Grünwald–Letnikov).
 * Returns E and i (A) over `cycles` cycles, E1 → E2 → E1.
 */
export function reversibleCV({ E0 = 0.3, E1 = 0, E2 = 0.6, v = 0.1, dE = 0.001, A = 0.07, D = 1e-5, C = 1e-6, cyclesN = 1, noise = 0 } = {}) {
  const up = [];
  for (let e = E1; e <= E2 + 1e-12; e += dE) up.push(e);
  const one = [...up, ...up.slice(1, -1).reverse()];
  const E = [];
  for (let c = 0; c < cyclesN; c++) E.push(...one);
  E.push(E1);
  const h = dE / v;
  const m = E.map((e) => { const th = Math.exp(f * (e - E0)); return th / (1 + th); });
  const n = E.length, w = new Float64Array(n);
  w[0] = 1;
  for (let k = 1; k < n; k++) w[k] = (w[k - 1] * (k - 1.5)) / k;
  const k0 = F * A * Math.sqrt(D) * C / Math.sqrt(h);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  const I = E.map((_, t) => { let s = 0; for (let k = 0; k <= t; k++) s += w[k] * m[t - k]; return k0 * s + noise * rnd(); });
  return { x: Float64Array.from(E), y: Float64Array.from(I), rows: E.map((_, i) => i), xUnit: 'V', yQuantity: 'current', label: `${v} V/s` };
}

test('sweeps: three turns of a CV that starts in the middle; noise at a vertex does not cut a sweep', () => {
  const E = [];
  for (let e = 0.3; e <= 0.6; e += 0.01) E.push(e);
  for (let e = 0.6; e >= 0; e -= 0.01) E.push(e);
  for (let e = 0; e <= 0.3; e += 0.01) E.push(e);
  const jitter = E.map((e, i) => e + (i % 2 ? 0.0005 : -0.0005));
  const s = sweeps(jitter);
  assert.deepEqual(s.map((q) => q.dir), [1, -1, 1]);
});

test('cv_peaks on a simulated reversible couple: E½ = E⁰, ΔEp ≈ 57–59 mV, ratio 1, ip as Randles–Ševčík', () => {
  const cv = reversibleCV({ v: 0.1 });
  const r = cvPeaks(cv, {});
  const v = r.values;
  assert.ok(Math.abs(v.e_half.value - 0.3) < 0.002, String(v.e_half.value));
  assert.ok(v.delta_ep.value > 56 && v.delta_ep.value < 62, String(v.delta_ep.value));
  assert.ok(Math.abs(v.ratio_nicholson.value - 1) < 0.05, String(v.ratio_nicholson.value));
  assert.ok(Math.abs(v.current_ratio.value - 1) < 0.1, String(v.current_ratio.value));
  const ipRS = 2.69e5 * 0.07 * Math.sqrt(1e-5) * 1e-6 * Math.sqrt(0.1);
  assert.ok(Math.abs(v.i_pa.value - ipRS) / ipRS < 0.03, `${v.i_pa.value} vs ${ipRS}`);
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_CV_REVERSIBLE'));
  assert.ok(r.markers.length === 2 && Number.isInteger(r.markers[0].row));
});

test('scan_rate: b = 0.5 and D back from a series of reversible CVs; b = 1 for a surface wave', () => {
  const rates = [0.02, 0.05, 0.1, 0.2, 0.5];
  const traces = rates.map((v) => reversibleCV({ v, dE: 0.002 }));
  const r = scanRate({ traces, xUnit: 'V', yQuantity: 'current' }, { scan_rates: rates, area_cm2: 0.07, conc_mm: 1 });
  assert.ok(Math.abs(r.values.b.value - 0.5) < 0.01, String(r.values.b.value));
  assert.ok(Math.abs(r.values.diffusion.value - 1e-5) / 1e-5 < 0.06, String(r.values.diffusion.value));
  assert.ok(Math.abs(r.values.ep_shift.value) < 3);
  assert.ok(r.diagnostics.some((d) => d.code === 'SCI_ECHEM_DIFFUSION'));
  // Adsorbed: i ∝ v (a symmetric surface wave, no tail).
  const surface = rates.map((v) => {
    const base = reversibleCV({ v: 0.1, dE: 0.002 });
    const y = base.x.map((e, i) => { const th = Math.exp(f * (e - 0.3)); const sign = i < base.x.length / 2 ? 1 : -1; return sign * v * 1e-4 * th / (1 + th) ** 2; });
    return { ...base, y: Float64Array.from(y) };
  });
  const s = scanRate({ traces: surface, xUnit: 'V', yQuantity: 'current' }, { scan_rates: rates });
  assert.ok(Math.abs(s.values.b.value - 1) < 0.01, String(s.values.b.value));
  assert.ok(s.diagnostics.some((d) => d.code === 'SCI_ECHEM_SURFACE'));
});

test('tafel: 118 mV/dec and i0 back from Butler–Volmer; the iR drop removed with the resistance', () => {
  const i0 = 1e-6, alpha = 0.5, Eeq = 0.5, Ru = 20;
  const E = [], I = [], Eapp = [];
  for (let eta = 0.0; eta <= 0.4; eta += 0.002) {
    const i = i0 * (Math.exp(alpha * f * eta) - Math.exp(-(1 - alpha) * f * eta));
    E.push(Eeq + eta); I.push(i); Eapp.push(Eeq + eta + i * Ru);
  }
  const t = { x: Float64Array.from(E), y: Float64Array.from(I), rows: E.map((_, i) => i), xUnit: 'V', yQuantity: 'current' };
  const r = tafel(t, { range: [0.65, 0.85], e_eq: Eeq });
  const b = (2.303 * R * T * 1000) / (alpha * F);
  assert.ok(Math.abs(r.values.tafel_slope.value - b) < 0.5, `${r.values.tafel_slope.value} vs ${b}`);
  assert.ok(Math.abs(r.values.i0.value - i0) / i0 < 0.02, String(r.values.i0.value));
  assert.ok(Math.abs(r.values.alpha.value - alpha) < 0.01);
  // Uncorrected, the iR drop bends the line; corrected, the slope comes back.
  const tR = { ...t, x: Float64Array.from(Eapp) };
  const raw = tafel(tR, { range: [0.65, 0.85], e_eq: Eeq });
  const fixed = tafel(tR, { range: [0.65, 0.85], e_eq: Eeq, resistance: Ru });
  assert.ok(raw.values.tafel_slope.value > b + 5);
  assert.ok(Math.abs(fixed.values.tafel_slope.value - b) < 0.5, String(fixed.values.tafel_slope.value));
});

test('in the pipeline: a CV column in file order (x goes and comes back) gives its peaks, marked on their rows', () => {
  const cv = reversibleCV({ v: 0.1 });
  const r = applyPipelineDetailed([Array.from(cv.x), Array.from(cv.y)], 0, [1], [{ type: 'echem.cv_peaks' }], { xUnit: 'V', yQuantity: 'current' });
  assert.equal(r.diagnostics.filter((d) => d.severity === 'error').length, 0, JSON.stringify(r.diagnostics));
  const res = r.results[0].result.values;
  assert.ok(Math.abs(res.e_half.value - 0.3) < 0.002);
  const marks = r.overlays.find((o) => o.marker);
  assert.equal(marks.values.filter((v) => v !== null).length, 2);
});

// The example recipes on the files in the repo, as the app runs them: a
// recipe that names its columns keeps them all (duplicates included).
import { readFileSync } from 'node:fs';
import { compile } from '../../src/main.js';
import { applyPipelineDetailed as runPipeline } from '../../src/services/pipeline.js';
import { parseRecipe, resolveColumns } from '../../src/services/recipe.js';

const examples = new URL('../../examples/', import.meta.url);
async function recipeOn(recipeFile, dataFile) {
  const recipe = parseRecipe(readFileSync(new URL(`recipes/${recipeFile}`, examples), 'utf8'));
  const text = readFileSync(new URL(dataFile, examples), 'latin1');
  const r = await compile({ name: dataFile.split('/').pop(), text: async () => text });
  assert.equal(r.status, 'ok', dataFile);
  const cols = resolveColumns(recipe.columns || {}, { columns: r.columns, names: {} });
  const sc = recipe.patch.science || {};
  return runPipeline(r.columns, cols.x, cols.y, sc.pipeline || [], { xUnit: sc.xUnit, yQuantity: sc.yQuantity });
}

test('recipes: scan rates give b = 0.5 and D = 1.0e-5; the dye has no anodic peak; the real OER Tafel warns', async () => {
  const sr = await recipeOn('echem_velocidad_barrido.yaml', 'electrochemistry/synthetic/cv_velocidades_reversible.csv');
  const v = sr.results[0].result.values;
  assert.ok(Math.abs(v.b.value - 0.5) < 0.01, String(v.b.value));
  assert.ok(Math.abs(v.diffusion.value / 1e-5 - 1) < 0.02, String(v.diffusion.value));

  const dye = await recipeOn('echem_cv_colorante.yaml', 'electrochemistry/public/cv_PCD2_THF.txt');
  const d = dye.results[0].result.values;
  assert.equal(d.e_pa, undefined);
  assert.ok(Math.abs(d.e_pc.value - 0.625) < 0.01, String(d.e_pc.value));
  assert.ok(d.i_pc.value < 0);
  assert.ok(dye.diagnostics.some((q) => q.code === 'SCI_CV_NO_PEAK' && q.params.side === 'anodic'));

  const oer = await recipeOn('echem_tafel_oer.yaml', 'electrochemistry/public/chi760e_oer_lsv_1.csv');
  const t = oer.results[0].result.values;
  assert.ok(Math.abs(t.tafel_slope.value - 117.5) < 2, String(t.tafel_slope.value));
  for (const code of ['SCI_TAFEL_SHORT', 'SCI_TAFEL_CURVED', 'SCI_TAFEL_NO_IR']) assert.ok(oer.diagnostics.some((q) => q.code === code), code);
});

test('the anodic and cathodic baselines of a curve share one overlay column', () => {
  const cv = reversibleCV();
  const out = runPipeline([Array.from(cv.x), Array.from(cv.y)], 0, [1], [{ type: 'echem.cv_peaks' }], { xUnit: 'V', yQuantity: 'current' });
  const base = out.overlays.filter((o) => o.name === 'baseline');
  assert.equal(base.length, 1);
  const filled = base[0].values.map((v, i) => (v === null ? null : i)).filter((i) => i !== null);
  // Two stretches, with a gap between them (the line breaks there).
  assert.ok(filled.some((r, k) => k > 0 && r - filled[k - 1] > 1));
});
