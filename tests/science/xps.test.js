// XPS: Shirley background, charge correction, doublets in the
// deconvolution, atomic %; on spectra made with known values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectrum } from '../../src/science/model/spectrum.js';
import { shirley, shirleyBackground, xShift, atomicPercent, nameOf } from '../../src/science/xps/xps.js';
import { deconvolve } from '../../src/science/fit/deconvolve.js';

const pv = (x, c, w, h, eta = 0.3) => h * (eta / (1 + 4 * ((x - c) / w) ** 2) + (1 - eta) * Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2));
const grid = (a, b, step) => { const x = []; for (let v = a; v <= b + 1e-9; v += step) x.push(Number(v.toFixed(4))); return x; };
/** Peaks plus their own Shirley step (built point by point from lower BE), plus a flat floor. */
function withShirley(x, peak, { floor = 100, k = 0.08 } = {}) {
  const y = x.map(peak);
  let acc = 0;
  return x.map((v, i) => { if (i) acc += 0.5 * (x[i] - x[i - 1]) * (y[i] + y[i - 1]); return floor + y[i] + k * acc; });
}

test('Shirley: the area above it is the peak’s area', () => {
  const x = grid(450, 475, 0.05);
  // Gaussian: nothing of the peaks lies outside the window (Lorentzian tails
  // cut by any window are lost to any Shirley; the guide says so).
  const peak = (v) => pv(v, 458.8, 1.2, 1000, 0) + pv(v, 464.5, 2.0, 500, 0);
  const y = withShirley(x, peak);
  const out = shirley(createSpectrum({ x, y, xUnit: 'eV', yQuantity: 'intensity' }), {});
  const area = (arr) => arr.reduce((a, v, i) => (i ? a + 0.5 * (x[i] - x[i - 1]) * (v + arr[i - 1]) : a), 0);
  const truth = area(x.map(peak));
  assert.ok(Math.abs(area(Array.from(out.y)) - truth) / truth < 0.005, `${area(Array.from(out.y))} vs ${truth}`);
  // The same when the file runs from high to low binding energy (as most do).
  const rev = shirley(createSpectrum({ x: [...x].reverse(), y: [...y].reverse(), xUnit: 'eV', yQuantity: 'intensity' }), {});
  assert.ok(Math.abs(rev.y[0] - out.y[out.y.length - 1]) < 1e-6);
});

test('charge correction: C 1s found at 285.4 moves to 284.8, by a parabola finer than the grid', () => {
  const x = grid(280, 292, 0.1);
  const y = x.map((v) => 50 + pv(v, 285.43, 1.3, 800));
  const r = xShift(createSpectrum({ x, y, xUnit: 'eV', yQuantity: 'intensity' }), { reference: [283, 288], to: 284.8 });
  assert.ok(Math.abs(r.report.shift - (284.8 - 285.43)) < 0.01, String(r.report.shift));
  assert.equal(xShift(createSpectrum({ x, y, xUnit: 'eV' }), { by: -0.6 }).x[0], 279.4);
});

test('doublets: Ti 2p with a fixed split (5.7 eV) and area ratio (1/2) gives back Ti⁴⁺ and Ti³⁺', () => {
  const x = grid(452, 470, 0.05);
  const truth = (v) => pv(v, 458.8, 1.1, 1000) + pv(v, 458.8 + 5.7, 1.1, 500) + pv(v, 457.3, 1.4, 200) + pv(v, 457.3 + 5.7, 1.4, 100);
  const out = shirley(createSpectrum({ x, y: withShirley(x, truth), xUnit: 'eV', yQuantity: 'intensity' }), {});
  const s = createSpectrum({ x, y: out.y, xUnit: 'eV', yQuantity: 'intensity' });
  const r = deconvolve(s, { profile: 'pseudo_voigt', seeds: [{ center: 459 }, { center: 457 }], doublet_split: 5.7, doublet_ratio: 0.5, center_tolerance: 1, domain: 'native' });
  const [ti4, ti3, p4, p3] = r.values.components;
  assert.ok(Math.abs(ti4.center.value - 458.8) < 0.05 && Math.abs(ti3.center.value - 457.3) < 0.1, `${ti4.center.value} ${ti3.center.value}`);
  assert.ok(Math.abs(p4.center.value - ti4.center.value - 5.7) < 1e-9 && p4.partner_of === 1);
  assert.ok(Math.abs(p4.area.value / ti4.area.value - 0.5) < 1e-9);
  assert.ok(p4.center.stderr > 0);
  // Ti³⁺ share of Ti: (200·1.4) / (1000·1.1 + 200·1.4) by area (same shape).
  const share = (ti3.area.value + p3.area.value) / (ti3.area.value + p3.area.value + ti4.area.value + p4.area.value);
  assert.ok(Math.abs(share - 280 / 1380) < 0.02, String(share));
});

test('atomic %: a survey of C, O and Ti with known areas and sensitivity factors', () => {
  const x = grid(250, 600, 0.5);
  // Areas ∝ h·w; at % = (A/S)/Σ: C 20 %, O 55 %, Ti 25 % with S = 1, 2.93, 7.81 (illustrative).
  const S = [1, 2.93, 7.81], want = [20, 55, 25];
  const A = want.map((p, i) => p * S[i]);
  const w = 2;
  const peak = (v) => pv(v, 284.8, w, A[0] / w) + pv(v, 531, w, A[1] / w) + pv(v, 458.8, w, A[2] / w);
  const s = createSpectrum({ x, y: withShirley(x, peak, { k: 0.02 }), xUnit: 'eV', yQuantity: 'intensity' });
  const r = atomicPercent(s, { peaks: [284.8, 531, 458.8], rsf: S, window: 8 });
  r.values.lines.forEach((row, i) => assert.ok(Math.abs(row.atomic_pct - want[i]) < 1.5, `${row.line} ${row.atomic_pct}`));
  assert.deepEqual(r.values.lines.map((q) => q.line), ['C 1s', 'O 1s', 'Ti 2p']);
  assert.equal(nameOf(400.2), 'N 1s');
});

test('the example Ti 2p, fitted with an active Shirley: Ti³⁺ is 15 % of Ti, as it was made', async () => {
  const { readFileSync } = await import('node:fs');
  const rows = readFileSync(new URL('../../examples/xps/synthetic/xps_TiO2_Ti2p.csv', import.meta.url), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',').map(Number));
  const s = createSpectrum({ x: rows.map((r) => r[0] - 0.6), y: rows.map((r) => r[1]), xUnit: 'eV', yQuantity: 'intensity' });
  const r = deconvolve(s, { profile: 'pseudo_voigt', seeds: [{ center: 458.8 }, { center: 457.3 }], doublet_split: 5.7, doublet_ratio: 0.5, center_tolerance: 0.5, baseline: 'shirley', domain: 'native', range: [450, 475] });
  const a = r.values.components.map((c) => c.area.value);
  assert.ok(Math.abs((a[1] + a[3]) / (a[0] + a[1] + a[2] + a[3]) - 0.15) < 0.005);
  assert.ok(r.values.baseline.shirley_k.value > 0);
});

test('doublets with their own width: a broader 2p1/2 at 10⁵ counts, the area ratio kept, and the fit converges', () => {
  const x = grid(450, 472, 0.1);
  const truth = (v) => pv(v, 458.8, 1.0, 120000, 0.35) + pv(v, 464.5, 1.9, 120000 * 0.5 * (1.0 / 1.9), 0.35);
  const s = createSpectrum({ x, y: withShirley(x, truth, { floor: 3000, k: 0.06 }), xUnit: 'eV', yQuantity: 'intensity' });
  const p = { profile: 'pseudo_voigt', seeds: [{ center: 458.8 }], doublet_split: 5.7, doublet_ratio: 0.5, baseline: 'shirley', domain: 'native' };
  const free = deconvolve(s, { ...p, doublet_width: 'free' });
  const [main, partner] = free.values.components;
  assert.equal(free.values.converged, true);
  assert.ok(Math.abs(main.fwhm.value - 1.0) < 0.02 && Math.abs(partner.fwhm.value - 1.9) < 0.04, `${main.fwhm.value} ${partner.fwhm.value}`);
  assert.ok(Math.abs(partner.area.value / main.area.value - 0.5) < 1e-9);
  assert.ok(partner.fwhm.stderr > 0);
  // The same width for both fits worse, and still converges (no endless rejected steps).
  const same = deconvolve(s, p);
  assert.equal(same.values.converged, true);
  assert.ok(same.values.metrics.r2 < free.values.metrics.r2);
});

test('Tougaard: a spectrum made with the universal cross-section gives back B and the peak area', async () => {
  const { tougaard, tougaardBackground } = await import('../../src/science/xps/xps.js');
  // Primary peak F and every order of loss: J = F + B·∫K(E − E′)J(E′)dE′
  // (Tougaard's model; K(0) = 0, so J builds up from the low end), plus 50.
  const x = Array.from({ length: 801 }, (_, i) => 440 + i * 0.1); // 440–520 eV
  const peak = (E) => 1000 * Math.exp(-4 * Math.LN2 * ((E - 458.8) / 1.2) ** 2);
  const K = (T) => T / (1643 + T * T) ** 2;
  const Btrue = 2866;
  const F = x.map(peak);
  const J = [];
  x.forEach((E, j) => {
    let acc = 0;
    for (let q = 1; q < j; q++) acc += 0.5 * 0.1 * (K(E - x[q - 1]) * J[q - 1] + K(E - x[q]) * J[q]);
    if (j > 0) acc += 0.5 * 0.1 * K(E - x[j - 1]) * J[j - 1];
    J.push(F[j] + Btrue * acc);
  });
  const y = J.map((v) => v + 50);
  const s = createSpectrum({ x, y, xUnit: 'eV', yQuantity: 'intensity' });
  const r = tougaard(s, {});
  // Fitted from the data's own loss tail, not given.
  assert.ok(Math.abs(r.report.b / Btrue - 1) < 0.01, String(r.report.b));
  const areaF = F.reduce((a, v) => a + v, 0) * 0.1;
  const areaY = r.y.reduce((a, v) => a + v, 0) * 0.1;
  assert.ok(Math.abs(areaY / areaF - 1) < 0.01, `${areaY} vs ${areaF}`);
  // A short window says it is short.
  const short = tougaard(s, { range: [450, 470] });
  assert.ok(short.diagnostics.some((d) => d.code === 'SCI_XPS_TOUGAARD_SHORT'));
  // B given: used as is.
  const fixed = tougaardBackground(Float64Array.from(x), Float64Array.from(y), 0, x.length - 1, { b: 1000 });
  assert.equal(fixed.b, 1000);
  assert.equal(fixed.fitted, false);
});
