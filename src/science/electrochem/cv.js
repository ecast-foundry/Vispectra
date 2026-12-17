// ============================================================
// SCIENCE — ELECTROCHEMISTRY — VOLTAMMETRY
// ============================================================
// A voltammogram is a curve in time order: the potential goes and comes
// back, so the same E appears on every sweep. These operations take the
// points as they are in the file (kind 'trace'/'traces'), never sorted.
//
//   echem.cv_peaks    one cyclic voltammogram: its sweeps and cycles, the
//                     anodic and cathodic peaks (Ep by a parabola over the
//                     top; ip above a baseline extrapolated from the foot
//                     of the wave), E½, ΔEp against 2.22·RT/nF (57/n mV at
//                     25 °C, a reversible couple swept well past its peak),
//                     and the reverse/forward ratio by Nicholson's
//                     empirical rule (Anal. Chem. 38 (1966) 1406), which
//                     needs no baseline under the decaying forward current.
//   echem.scan_rate   several CVs at known scan rates: log|ip| against
//                     log v (slope 0.5: diffusion; 1: adsorbed or
//                     capacitive), ip against v^½ (Randles–Ševčík: with
//                     the area and the concentration, the diffusion
//                     coefficient), and Ep against log v. With `signal:
//                     at`, the current at one potential instead of the peak
//                     (b-value of battery and supercapacitor materials).
//   echem.tafel       log|i| against E over a range: the Tafel slope
//                     (mV/decade), α from it, the exchange current with the
//                     equilibrium potential, and an iR correction when the
//                     resistance is given.
// Currents are in the file's unit (current_unit says which, for D, i0 and
// iR); potentials in V.
// ============================================================

import { ScienceError } from '../core/errors.js';
import { noiseSigma } from '../core/stats.js';
import { capVertex } from '../core/vertex.js';
import { estimate, makeResult } from '../model/result.js';
import { weightedLine, mandelTest } from '../series/calibration.js';

const F = 96485.33212, R = 8.314462618;
const AMPS = { A: 1, mA: 1e-3, 'µA': 1e-6, nA: 1e-9 };
const round = (v, d = 3) => Number(Number(v).toFixed(d));
const kelvin = (p) => (Number.isFinite(p.temperature_c) ? p.temperature_c : 25) + 273.15;

// ── sweeps and cycles ───────────────────────────────────────

/**
 * Sweeps of a potential trace: [{ from, to, dir }] (indices inclusive,
 * dir +1 rising, −1 falling). A turn is counted once the potential has
 * come back more than `tol` (default 1 % of the span) from its extreme,
 * so noise at a vertex does not cut a sweep.
 */
export function sweeps(E, tolFrac = 0.01) {
  const n = E.length;
  let lo = Infinity, hi = -Infinity;
  for (const v of E) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const tol = Math.max(tolFrac * (hi - lo), 1e-12);
  const turns = [];
  let dir = 0, ext = 0;
  for (let i = 1; i < n; i++) {
    if (dir === 0) {
      if (Math.abs(E[i] - E[0]) > tol) { dir = Math.sign(E[i] - E[0]); ext = i; }
      continue;
    }
    if ((dir > 0 && E[i] >= E[ext]) || (dir < 0 && E[i] <= E[ext])) { ext = i; continue; }
    if (Math.abs(E[ext] - E[i]) > tol) { turns.push(ext); dir = -dir; ext = i; }
  }
  const bounds = [0, ...turns, n - 1];
  const out = [];
  for (let k = 0; k < bounds.length - 1; k++) {
    const from = bounds[k], to = bounds[k + 1];
    if (to - from < 2) continue;
    out.push({ from, to, dir: Math.sign(E[to] - E[from]) || 1 });
  }
  return out;
}

/** Cycles: each forward sweep with the reverse one after it. */
export function cycles(sw) {
  const out = [];
  for (let k = 0; k + 1 < sw.length; k += 2) out.push({ forward: sw[k], reverse: sw[k + 1] });
  return out;
}

/** Least-squares line i = a + b·E over points idx. */
function lineFit(E, I, idx) {
  const n = idx.length;
  let se = 0, si = 0;
  for (const j of idx) { se += E[j]; si += I[j]; }
  const em = se / n, im = si / n;
  let sxx = 0, sxy = 0;
  for (const j of idx) { sxx += (E[j] - em) ** 2; sxy += (E[j] - em) * (I[j] - im); }
  const b = sxx > 0 ? sxy / sxx : 0;
  return { a: im - b * em, b };
}

/**
 * The peak of one sweep: the extreme of sign·i inside `range` (anodic:
 * the maximum, cathodic: the minimum), refined by a parabola over its
 * top. Null when the extreme sits at an end of the sweep (no peak, only a
 * rising current).
 */
function sweepPeak(E, I, sw, sign, range, sigma) {
  const idx = [];
  for (let j = sw.from; j <= sw.to; j++) if (!range || (E[j] >= Math.min(...range) && E[j] <= Math.max(...range))) idx.push(j);
  if (idx.length < 5) return null;
  let k = idx[0];
  for (const j of idx) if (sign * I[j] > sign * I[k]) k = j;
  const pos = idx.indexOf(k);
  if (pos < 2 || pos > idx.length - 3) return { edge: true, row: k };
  // Ascending E for the parabola.
  const asc = sw.dir > 0 ? idx : [...idx].reverse();
  const x = asc.map((j) => E[j]), y = asc.map((j) => sign * I[j]);
  const at = asc.indexOf(k);
  let low = Infinity;
  for (const v of y) low = Math.min(low, v);
  // A narrow top (2 % of the height): the peak is asymmetric (diffusion
  // tail), and a wider parabola leans ~1 mV towards the tail.
  const v = capVertex(x, y, at, y[at] - low, 0.02, sigma);
  return { row: k, E: v ? v.x : E[k], se: v?.se ?? null, i: I[k] };
}

/**
 * Baseline under a peak: the tangent at the foot of the wave. Local lines
 * over 3 % of the sweep's span, skipping its first 5 % (the charging
 * transient after a vertex); the wave starts where, walking back from its
 * steepest point, the slope falls below 10 % of that; before it, the
 * flattest line is the baseline, extrapolated to Ep. Or a line through a
 * given potential range.
 */
function footLine(E, I, sw, peak, sign, given) {
  let idx = [];
  if (given) {
    const [a, b] = [Math.min(...given), Math.max(...given)];
    for (let j = sw.from; j <= sw.to; j++) if (E[j] >= a && E[j] <= b) idx.push(j);
  } else {
    const span = Math.abs(E[sw.to] - E[sw.from]);
    const skip = 0.05 * span, win = Math.max(0.03 * span, 1e-9);
    const cand = [];
    for (let j = sw.from; j <= peak.row; j++) if (Math.abs(E[j] - E[sw.from]) >= skip) cand.push(j);
    const wins = [];
    for (let a = 0; a < cand.length; a++) {
      const w = [];
      for (let b = a; b < cand.length && Math.abs(E[cand[b]] - E[cand[a]]) <= win; b++) w.push(cand[b]);
      if (w.length < 5 || w[w.length - 1] >= peak.row) break;
      // Slope along the sweep, in the direction of the peak (positive = rising into it).
      const L = lineFit(E, I, w);
      wins.push({ w, L, s: sign * L.b * sw.dir });
    }
    if (wins.length) {
      let top = 0;
      wins.forEach((q, k) => { if (q.s > wins[top].s) top = k; });
      let start = top;
      while (start > 0 && wins[start].s > 0.1 * wins[top].s) start--;
      let best = null;
      for (let k = 0; k <= start; k++) if (!best || Math.abs(wins[k].L.b) < Math.abs(best.L.b)) best = wins[k];
      idx = best.w;
    }
  }
  if (idx.length < 3) return null;
  const L = lineFit(E, I, idx);
  return { ...L, rows: idx, at: (e) => L.a + L.b * e };
}

// ── echem.cv_peaks ─────────────────────────────────────────

/** Peaks of one CV; shared by cv_peaks and scan_rate. */
export function analyzeCV(trace, p = {}) {
  const op = p.op ?? 'echem.cv_peaks';
  const E = trace.x, I = trace.y;
  if (E.length < 10) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: E.length, required: 10 });
  const sw = sweeps(E);
  if (sw.length < 1) throw new ScienceError('SCI_CV_NO_SWEEP', { op });
  const cy = cycles(sw);
  const diagnostics = [];
  let pick;
  if (cy.length) {
    const k = p.cycle ? Math.min(Math.max(1, p.cycle), cy.length) : cy.length;
    if (p.cycle && p.cycle > cy.length) diagnostics.push({ severity: 'warn', code: 'SCI_CV_CYCLE_MISSING', params: { cycle: p.cycle, cycles: cy.length } });
    pick = { ...cy[k - 1], n: k };
  } else {
    pick = { forward: sw[0], reverse: null, n: 1 };
    diagnostics.push({ severity: 'info', code: 'SCI_CV_ONE_SWEEP', params: {} });
  }
  const sigma = noiseSigma(I);
  const anodicSweep = [pick.forward, pick.reverse].find((s) => s && s.dir > 0) ?? null;
  const cathodicSweep = [pick.forward, pick.reverse].find((s) => s && s.dir < 0) ?? null;
  const pa = anodicSweep ? sweepPeak(E, I, anodicSweep, 1, p.range, sigma) : null;
  const pc = cathodicSweep ? sweepPeak(E, I, cathodicSweep, -1, p.range, sigma) : null;
  if (pa?.edge) diagnostics.push({ severity: 'warn', code: 'SCI_CV_NO_PEAK', params: { side: 'anodic', at: round(E[pa.row]) } });
  if (pc?.edge) diagnostics.push({ severity: 'warn', code: 'SCI_CV_NO_PEAK', params: { side: 'cathodic', at: round(E[pc.row]) } });
  const okA = pa && !pa.edge, okC = pc && !pc.edge;
  const forwardIsAnodic = pick.forward.dir > 0;
  const fwdPeak = forwardIsAnodic ? (okA ? pa : null) : (okC ? pc : null);
  const fwdSweep = pick.forward;

  const values = { cycles: cy.length || 1, cycle: pick.n };
  const overlays = [], markers = [];
  let ia = null, ic = null;
  if (okA) {
    let base = footLine(E, I, anodicSweep, pa, 1, p.baseline_anodic);
    // A baseline above the peak is no baseline (no flat foot before the
    // wave): measured from zero current instead, and said.
    if (base && !(pa.i - base.at(pa.E) > 0)) {
      base = null;
      diagnostics.push({ severity: 'warn', code: 'SCI_CV_NO_BASELINE', params: { side: 'anodic' } });
    }
    ia = base ? pa.i - base.at(pa.E) : pa.i;
    values.e_pa = estimate(pa.E, { stderr: pa.se, unit: 'V', method: 'parabola over the top of the anodic peak' });
    values.i_pa = estimate(ia, { stderr: Number.isFinite(sigma) ? sigma * Math.SQRT2 : null, unit: p.current_unit ?? 'A', method: base ? 'above a line through the foot of the wave, extrapolated' : 'from zero current' });
    markers.push({ row: trace.rows?.[pa.row], x: pa.E, y: pa.i, kind: 'peak' });
    if (base && trace.rows) {
      const rows = [], y = [];
      for (let j = base.rows[0]; j <= pa.row; j++) { rows.push(trace.rows[j]); y.push(base.at(E[j])); }
      overlays.push({ name: 'baseline', index: 1, rows, y });
    }
  }
  if (okC) {
    let base = footLine(E, I, cathodicSweep, pc, -1, p.baseline_cathodic);
    if (base && !(pc.i - base.at(pc.E) < 0)) {
      base = null;
      diagnostics.push({ severity: 'warn', code: 'SCI_CV_NO_BASELINE', params: { side: 'cathodic' } });
    }
    ic = base ? pc.i - base.at(pc.E) : pc.i;
    values.e_pc = estimate(pc.E, { stderr: pc.se, unit: 'V', method: 'parabola over the top of the cathodic peak' });
    values.i_pc = estimate(ic, { stderr: Number.isFinite(sigma) ? sigma * Math.SQRT2 : null, unit: p.current_unit ?? 'A', method: base ? 'above a line through the foot of the wave, extrapolated (on a reverse sweep, the decaying forward current: see the ratio)' : 'from zero current' });
    markers.push({ row: trace.rows?.[pc.row], x: pc.E, y: pc.i, kind: 'peak' });
    if (base && trace.rows) {
      const rows = [], y = [];
      for (let j = base.rows[0]; j <= pc.row; j++) { rows.push(trace.rows[j]); y.push(base.at(E[j])); }
      overlays.push({ name: 'baseline', index: 2, rows, y });
    }
  }
  const n = p.n_electrons ?? 1;
  const T = kelvin(p);
  if (okA && okC) {
    const dEp = 1000 * (pa.E - pc.E);
    const seD = pa.se !== null && pc.se !== null ? 1000 * Math.hypot(pa.se, pc.se) : null;
    values.e_half = estimate((pa.E + pc.E) / 2, { stderr: seD === null ? null : seD / 2000, unit: 'V', method: '(Epa + Epc)/2' });
    values.delta_ep = estimate(dEp, { stderr: seD, unit: 'mV', method: 'Epa − Epc' });
    // Reverse-to-forward ratio (Nicholson): peak of the reverse sweep from
    // zero current, the current at the switching potential, the forward
    // peak above its baseline.
    const revPeak = forwardIsAnodic ? pc : pa;
    const fwdI = forwardIsAnodic ? ia : ic;
    const sp = I[fwdSweep.to];
    // Two ways: both peaks above their extrapolated baselines (when the
    // reverse one has one), and Nicholson's rule, which needs none but
    // assumes the sweep started at zero current.
    const revI = forwardIsAnodic ? ic : ia;
    let ratio = null;
    if (fwdI && Math.abs(fwdI) > 0) {
      const nich = Math.abs(revPeak.i) / Math.abs(fwdI) + (0.485 * Math.abs(sp)) / Math.abs(fwdI) + 0.086;
      values.ratio_nicholson = estimate(nich, { method: 'Nicholson: |ip,rev⁰/ip,fwd| + 0.485·|isp⁰/ip,fwd| + 0.086' });
      ratio = nich;
      if (revI && Math.sign(revI) !== Math.sign(fwdI)) {
        ratio = Math.abs(revI / fwdI);
        values.current_ratio = estimate(ratio, { method: '|ip,rev / ip,fwd|, each above its baseline' });
      }
      if (ratio < 0.85) diagnostics.push({ severity: 'warn', code: 'SCI_CV_PRODUCT_DECAYS', params: { ratio: round(ratio, 2) } });
      else if (ratio > 1.15) diagnostics.push({ severity: 'warn', code: 'SCI_CV_RATIO_HIGH', params: { ratio: round(ratio, 2) } });
    }
    const swing = Math.abs(E[fwdSweep.to] - (forwardIsAnodic ? pa.E : pc.E)) * 1000;
    if (swing < 90 / n) diagnostics.push({ severity: 'info', code: 'SCI_CV_SWITCH_CLOSE', params: { mv: Math.round(swing) } });
    // ΔEp against the reversible value 2.218·RT/nF (57/n mV at 25 °C).
    const rev = (2.218 * R * T * 1000) / (n * F);
    values.delta_ep_reversible = estimate(rev, { unit: 'mV', method: `2.218·RT/nF, n = ${n}, ${round(T - 273.15, 1)} °C` });
    if (dEp > rev + 15) diagnostics.push({ severity: 'info', code: 'SCI_CV_QUASI', params: { dep: Math.round(dEp), rev: Math.round(rev) } });
    else if (dEp < rev - 15) diagnostics.push({ severity: 'info', code: 'SCI_CV_NARROW', params: { dep: Math.round(dEp), rev: Math.round(rev) } });
    else diagnostics.push({ severity: 'info', code: 'SCI_CV_REVERSIBLE', params: { dep: Math.round(dEp), rev: Math.round(rev), n } });
  }
  if (!okA && !okC) throw new ScienceError('SCI_CV_NO_PEAKS', { op });
  return { values, diagnostics, overlays, markers, pa: okA ? { ...pa, ip: ia } : null, pc: okC ? { ...pc, ip: ic } : null, sweeps: sw, pick };
}

export function cvPeaks(trace, p = {}) {
  const a = analyzeCV(trace, { ...p, op: 'echem.cv_peaks' });
  const result = makeResult('table', a.values, { diagnostics: a.diagnostics, overlays: a.overlays });
  result.markers = a.markers;
  result.xUnit = trace.xUnit;
  return result;
}

// ── echem.scan_rate ────────────────────────────────────────

/** Current at potential `at` on the sweep of direction dir in the chosen cycle. */
function currentAt(trace, p, dir, at) {
  const E = trace.x, I = trace.y;
  const cy = cycles(sweeps(E));
  const pick = cy.length ? cy[(p.cycle ? Math.min(p.cycle, cy.length) : cy.length) - 1] : null;
  const sw = pick ? [pick.forward, pick.reverse].find((s) => s.dir === dir) : null;
  if (!sw) return null;
  for (let j = sw.from; j < sw.to; j++) {
    const a = E[j], b = E[j + 1];
    if ((a - at) * (b - at) <= 0 && a !== b) return I[j] + ((I[j + 1] - I[j]) * (at - a)) / (b - a);
  }
  return null;
}

export function scanRate(input, p = {}) {
  const op = 'echem.scan_rate';
  const traces = input.traces;
  const rates = p.scan_rates;
  if (!Array.isArray(rates) || rates.length !== traces.length || rates.some((v) => !(v > 0))) {
    throw new ScienceError('SCI_ECHEM_SCAN_RATES', { op, n: traces.length });
  }
  const side = p.peak ?? 'anodic';
  const dir = side === 'anodic' ? 1 : -1;
  const diagnostics = [];
  const rows = traces.map((t, k) => {
    const trace = { ...t, xUnit: input.xUnit, yQuantity: input.yQuantity };
    if (p.signal === 'at') {
      if (!Number.isFinite(p.at)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'at' });
      const i = currentAt(trace, p, dir, p.at);
      return { label: t.label, v: rates[k], i, e: p.at };
    }
    try {
      const a = analyzeCV(trace, { ...p, op });
      const pk = side === 'anodic' ? a.pa : a.pc;
      return { label: t.label, v: rates[k], i: pk ? pk.ip : null, e: pk ? pk.E : null };
    } catch (e) {
      if (!(e instanceof ScienceError)) throw e;
      return { label: t.label, v: rates[k], i: null, e: null };
    }
  });
  const missing = rows.filter((r) => !Number.isFinite(r.i) || r.i === 0).map((r) => r.label);
  if (missing.length) diagnostics.push({ severity: 'warn', code: 'SCI_ECHEM_NO_CURRENT', params: { spectrum: missing.join(', ') } });
  const ok = rows.filter((r) => Number.isFinite(r.i) && r.i !== 0);
  if (ok.length < 3) throw new ScienceError('SCI_STANDARDS_REQUIRED', { op, n: ok.length, required: 3 });
  const amps = AMPS[p.current_unit ?? 'A'];
  const ones = ok.map(() => 1);
  // b-value: log|i| = log a + b·log v.
  const ll = weightedLine(ok.map((r) => Math.log10(r.v)), ok.map((r) => Math.log10(Math.abs(r.i))), ones);
  const values = { points: rows.map((r) => ({ label: r.label, scan_rate: r.v, current: r.i, potential: r.e })) };
  values.b = estimate(ll.m, { stderr: Math.sqrt(ll.varM), method: 'slope of log|i| against log v' });
  const bse = Math.sqrt(ll.varM);
  // Classified only when b is known to ±0.1; otherwise said so.
  if (!(bse <= 0.1)) diagnostics.push({ severity: 'warn', code: 'SCI_ECHEM_B_UNCERTAIN', params: { b: round(ll.m, 2), se: round(bse, 2) } });
  else if (ll.m <= 0.6) diagnostics.push({ severity: 'info', code: 'SCI_ECHEM_DIFFUSION', params: { b: round(ll.m, 2) } });
  else if (ll.m >= 0.85) diagnostics.push({ severity: 'info', code: 'SCI_ECHEM_SURFACE', params: { b: round(ll.m, 2) } });
  else diagnostics.push({ severity: 'info', code: 'SCI_ECHEM_MIXED', params: { b: round(ll.m, 2) } });
  // Randles–Ševčík: |ip| against v^½.
  const rs = weightedLine(ok.map((r) => Math.sqrt(r.v)), ok.map((r) => Math.abs(r.i) * amps), ones);
  values.slope_sqrt_v = estimate(rs.m, { stderr: Math.sqrt(rs.varM), unit: 'A·(V/s)^-½', method: '|ip| against v^½, least squares' });
  values.intercept = estimate(rs.b, { stderr: Math.sqrt(rs.varB), unit: 'A' });
  values.r2 = rs.r2;
  const mt = ok.length >= 4 ? mandelTest(ok.map((r) => Math.sqrt(r.v)), ok.map((r) => Math.abs(r.i) * amps), ones) : null;
  if (mt && mt.p < 0.01) diagnostics.push({ severity: 'warn', code: 'SCI_ECHEM_NOT_LINEAR', params: { p: Number(mt.p.toPrecision(2)) } });
  const n = p.n_electrons ?? 1;
  if (p.signal !== 'at' && p.area_cm2 > 0 && p.conc_mm > 0) {
    // ip = 0.4463·nFAC·√(nFvD/RT): D = (slope / (0.4463·nFAC))² · RT/(nF).
    const T = kelvin(p);
    const C = p.conc_mm * 1e-6; // mol/cm³
    const k0 = 0.4463 * n * F * p.area_cm2 * C;
    const D = (rs.m / k0) ** 2 * ((R * T) / (n * F));
    values.diffusion = estimate(D, { stderr: 2 * D * (Math.sqrt(rs.varM) / rs.m), unit: 'cm²/s', method: `Randles–Ševčík, n = ${n}, A = ${p.area_cm2} cm², C = ${p.conc_mm} mM, ${round(T - 273.15, 1)} °C` });
    if (Math.abs(ll.m - 0.5) > Math.max(0.15, 3 * bse)) diagnostics.push({ severity: 'warn', code: 'SCI_ECHEM_D_NOT_DIFFUSION', params: { b: round(ll.m, 2) } });
  }
  if (p.signal !== 'at') {
    const eps = ok.filter((r) => Number.isFinite(r.e));
    if (eps.length >= 3) {
      const ep = weightedLine(eps.map((r) => Math.log10(r.v)), eps.map((r) => 1000 * r.e), eps.map(() => 1));
      values.ep_shift = estimate(ep.m, { stderr: Math.sqrt(ep.varM), unit: 'mV/decade', method: 'Ep against log v' });
      if (Math.abs(ep.m) > Math.max(10, 3 * Math.sqrt(ep.varM))) diagnostics.push({ severity: 'info', code: 'SCI_ECHEM_EP_SHIFTS', params: { slope: Math.round(ep.m) } });
    }
  }
  const result = makeResult('table', values, { diagnostics });
  const xs = ok.map((r) => Math.sqrt(r.v));
  result.plot = {
    x: xs, y: ok.map((r) => Math.abs(r.i) * amps), xUnit: 'unknown', xLabel: 'v^½ (V/s)^½', yLabel: '|i| (A)', points: true,
    lines: [{ name: 'fit', x: [0, Math.max(...xs)], y: [rs.b, rs.b + rs.m * Math.max(...xs)] }],
  };
  return result;
}

// ── echem.tafel ────────────────────────────────────────────

export function tafel(trace, p = {}) {
  const op = 'echem.tafel';
  if (!Array.isArray(p.range)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'range' });
  const [lo, hi] = [Math.min(...p.range), Math.max(...p.range)];
  const amps = AMPS[p.current_unit ?? 'A'];
  const sw = sweeps(trace.x);
  // The first sweep that crosses the range (a polarization curve has one).
  const s = sw.find((q) => {
    let a = Infinity, b = -Infinity;
    for (let j = q.from; j <= q.to; j++) { a = Math.min(a, trace.x[j]); b = Math.max(b, trace.x[j]); }
    return a <= lo && b >= hi;
  }) ?? sw[0] ?? { from: 0, to: trace.x.length - 1 };
  const E = [], L = [], rows = [];
  const signs = new Set();
  const Ru = p.resistance > 0 ? p.resistance : 0;
  for (let j = s.from; j <= s.to; j++) {
    const i = trace.y[j] * amps;
    const e = trace.x[j] - i * Ru;
    if (e < lo || e > hi || !(Math.abs(i) > 0)) continue;
    signs.add(Math.sign(i));
    E.push(e); L.push(Math.log10(Math.abs(i))); rows.push(j);
  }
  if (E.length < 5) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: E.length, required: 5 });
  const diagnostics = [];
  if (signs.size > 1) diagnostics.push({ severity: 'warn', code: 'SCI_TAFEL_CROSSES_ZERO', params: {} });
  const fit = weightedLine(E, L, E.map(() => 1));
  const slope = 1000 / fit.m; // mV per decade
  const seSlope = (1000 * Math.sqrt(fit.varM)) / (fit.m * fit.m);
  const T = kelvin(p);
  const values = {
    tafel_slope: estimate(Math.abs(slope), { stderr: Math.abs(seSlope), unit: 'mV/dec', method: `log|i| against E${Ru ? `, iR-corrected (${Ru} Ω)` : ''}, ${round(lo)}–${round(hi)} V` }),
    alpha: estimate((2.303 * R * T * 1000) / (F * Math.abs(slope)), { stderr: ((2.303 * R * T * 1000) / F) * Math.abs(seSlope) / (slope * slope), method: 'α·n = 2.303·RT/(F·b)' }),
    decades: Math.max(...L) - Math.min(...L),
    r2: fit.r2,
    n: E.length,
  };
  if (values.decades < 1) diagnostics.push({ severity: 'warn', code: 'SCI_TAFEL_SHORT', params: { decades: round(values.decades, 2) } });
  const mt = mandelTest(E, L, E.map(() => 1));
  if (mt && mt.p < 0.01) diagnostics.push({ severity: 'warn', code: 'SCI_TAFEL_CURVED', params: { p: Number(mt.p.toPrecision(2)) } });
  if (Number.isFinite(p.e_eq)) {
    const log0 = fit.b + fit.m * p.e_eq;
    const i0 = 10 ** log0;
    const se0 = Math.log(10) * i0 * Math.sqrt(fit.varB + p.e_eq * p.e_eq * fit.varM + 2 * p.e_eq * fit.covMB);
    values.i0 = estimate(i0, { stderr: se0, unit: 'A', method: `the Tafel line at E_eq = ${p.e_eq} V` });
    if (p.area_cm2 > 0) values.j0 = estimate(i0 / p.area_cm2, { stderr: se0 / p.area_cm2, unit: 'A/cm²' });
    values.overpotential_range = `${round(lo - p.e_eq)}–${round(hi - p.e_eq)} V`;
  }
  if (!Ru) diagnostics.push({ severity: 'info', code: 'SCI_TAFEL_NO_IR', params: {} });
  const result = makeResult('table', values, { diagnostics });
  result.plot = {
    x: E, y: L, xUnit: 'V', yLabel: 'log₁₀|i| (A)', points: true,
    lines: [{ name: 'fit', x: [lo, hi], y: [fit.b + fit.m * lo, fit.b + fit.m * hi] }],
  };
  if (trace.rows) {
    result.overlays = [{ name: 'fit_range', rows: rows.map((j) => trace.rows[j]), y: rows.map((j) => trace.y[j]) }];
  }
  return result;
}
