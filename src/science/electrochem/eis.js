// ============================================================
// SCIENCE — ELECTROCHEMISTRY — IMPEDANCE: EQUIVALENT CIRCUITS
// ============================================================
// echem.eis_fit: Z(ω) of a circuit written as text, fitted to the
// measured Z′ and Z″ against frequency (complex nonlinear least squares).
//
// Circuit: elements in series joined by '-', in parallel inside p(…,…):
//   "R0-p(R1,C1)"            a resistor and an RC arc
//   "R0-p(R1-W1,CPE1)"       Randles with a CPE and Warburg diffusion
// Elements (a number after each names it):
//   R    resistance R (Ω)
//   C    capacitance C (F): 1/(jωC)
//   L    inductance L (H): jωL
//   CPE  constant-phase element Q (S·s^α), α (0–1): 1/(Q·(jω)^α)
//   W    semi-infinite Warburg σ (Ω·s^-½): σ(1 − j)/√ω
//   Wo   finite-space Warburg (reflective) R, τ: R·coth(√(jωτ))/√(jωτ)
//   Ws   finite-length Warburg (transmissive) R, τ: R·tanh(√(jωτ))/√(jωτ)
//
// Residuals are weighted by |Z| (modulus weighting: every decade of
// frequency counts, not only the large impedances at low frequency).
// Positive parameters are fitted as logarithms, so a resistance of 20 Ω
// and a capacitance of 2 µF move on the same scale and cannot go
// negative; α is held to 0.3–1. Starting values come from the data (the
// high-frequency intercept, the arc's width and its top frequency) or
// from `initial`. Sixteen starts are tried and the best kept.
//
// For a CPE in parallel with a resistance, the effective capacitance
// C = Q^(1/α)·R^((1−α)/α) (Hsu & Mansfeld, Corrosion 57 (2001) 747).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { levenbergMarquardt } from '../core/lm.js';
import { estimate, makeResult } from '../model/result.js';

// ── complex numbers as [re, im] ─────────────────────────────
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const inv = (a) => div([1, 0], a);
const csqrt = ([x, y]) => { const r = Math.hypot(x, y); const re = Math.sqrt((r + x) / 2); const im = Math.sign(y || 1) * Math.sqrt(Math.max(0, (r - x) / 2)); return [re, im]; };
const cexp = ([x, y]) => [Math.exp(x) * Math.cos(y), Math.exp(x) * Math.sin(y)];
const ctanh = (z) => {
  // tanh z = (1 − e^(−2z)) / (1 + e^(−2z)); for large Re z it is 1.
  if (z[0] > 20) return [1, 0];
  const e = cexp([-2 * z[0], -2 * z[1]]);
  return div([1 - e[0], -e[1]], [1 + e[0], e[1]]);
};

const ELEMENTS = {
  R: { params: ['R'], units: ['Ω'], z: ([R]) => [R, 0] },
  C: { params: ['C'], units: ['F'], z: ([C], w) => [0, -1 / (w * C)] },
  L: { params: ['L'], units: ['H'], z: ([L], w) => [0, w * L] },
  CPE: { params: ['Q', 'alpha'], units: ['S·s^α', null], z: ([Q, a], w) => { const m = 1 / (Q * w ** a); return [m * Math.cos((a * Math.PI) / 2), -m * Math.sin((a * Math.PI) / 2)]; } },
  W: { params: ['sigma'], units: ['Ω·s^-½'], z: ([s], w) => [s / Math.sqrt(w), -s / Math.sqrt(w)] },
  Wo: { params: ['R', 'tau'], units: ['Ω', 's'], z: ([R, tau], w) => { const u = csqrt([0, w * tau]); return mul([R, 0], inv(mul(u, ctanh(u)))); } },
  Ws: { params: ['R', 'tau'], units: ['Ω', 's'], z: ([R, tau], w) => { const u = csqrt([0, w * tau]); return mul([R, 0], div(ctanh(u), u)); } },
};

/** Parses a circuit string into a tree: { kind: 'series'|'parallel', items } or { kind: 'el', type, name }. */
export function parseCircuit(text) {
  const src = String(text ?? '').replace(/\s+/g, '');
  let i = 0;
  const fail = () => { throw new ScienceError('SCI_EIS_CIRCUIT', { op: 'echem.eis_fit', circuit: src, at: i + 1 }); };
  const element = () => {
    const m = src.slice(i).match(/^(CPE|Wo|Ws|R|C|L|W)(\d*)/);
    if (!m) fail();
    i += m[0].length;
    return { kind: 'el', type: m[1], name: `${m[1]}${m[2]}` };
  };
  const term = () => {
    if (src.startsWith('p(', i)) {
      i += 2;
      const items = [series()];
      while (src[i] === ',') { i++; items.push(series()); }
      if (src[i] !== ')' || items.length < 2) fail();
      i++;
      return { kind: 'parallel', items };
    }
    return element();
  };
  const series = () => {
    const items = [term()];
    while (src[i] === '-') { i++; items.push(term()); }
    return items.length === 1 ? items[0] : { kind: 'series', items };
  };
  if (!src) fail();
  const tree = series();
  if (i !== src.length) fail();
  return tree;
}

/** Elements in order of appearance; names must be unique. */
function elementsOf(tree, out = []) {
  if (tree.kind === 'el') out.push(tree);
  else tree.items.forEach((t) => elementsOf(t, out));
  return out;
}

/** Z of the tree at ω, the parameters of each element by name. */
function impedance(tree, w, P) {
  if (tree.kind === 'el') return ELEMENTS[tree.type].z(P[tree.name], w);
  if (tree.kind === 'series') return tree.items.reduce((acc, t) => add(acc, impedance(t, w, P)), [0, 0]);
  return inv(tree.items.reduce((acc, t) => add(acc, inv(impedance(t, w, P))), [0, 0]));
}

/** A parameter vector → { name: [values] }. */
function unpack(els, vec) {
  const P = {};
  let k = 0;
  for (const e of els) P[e.name] = ELEMENTS[e.type].params.map(() => vec[k++]);
  return P;
}

/** Starting values from the data: high-frequency R, arc width, arc top frequency. */
function guesses(els, f, re, im) {
  const byF = f.map((_, i) => i).sort((a, b) => f[b] - f[a]);
  const top = byF.slice(0, Math.max(1, Math.floor(f.length / 20)));
  const rHigh = Math.max(1e-6, Math.min(...top.map((i) => re[i])));
  const rLow = Math.max(...re);
  const span = Math.max(rLow - rHigh, rHigh * 0.1, 1e-6);
  let peak = 0;
  for (let i = 1; i < f.length; i++) if (-im[i] > -im[peak]) peak = i;
  const fPeak = f[peak] > 0 ? f[peak] : Math.sqrt(Math.max(...f) * Math.min(...f));
  const fLow = Math.min(...f);
  const nR = els.filter((e) => e.type === 'R').length;
  let firstR = true;
  return els.flatMap((e) => {
    switch (e.type) {
      case 'R': { const v = firstR ? rHigh : span / Math.max(1, nR - 1); firstR = false; return [v]; }
      case 'C': return [1 / (2 * Math.PI * fPeak * span)];
      case 'L': return [1e-7];
      case 'CPE': return [1 / (2 * Math.PI * fPeak * span), 0.85];
      case 'W': return [span / 10];
      default: return [span / 2, 1 / (2 * Math.PI * fLow)];
    }
  });
}

export function eisFit(input, p = {}) {
  const op = 'echem.eis_fit';
  const tree = parseCircuit(p.circuit);
  const els = elementsOf(tree);
  const names = els.map((e) => e.name);
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) throw new ScienceError('SCI_EIS_CIRCUIT_NAMES', { op, name: dup });
  const traces = input.traces || [];
  if (traces.length < 2) throw new ScienceError('SCI_EIS_COLUMNS', { op, n: traces.length });
  const [tRe, tIm] = traces;
  // The imaginary part: as written (Z″), or −Z″ (most instruments' Nyquist
  // column). Auto: a capacitive system has Z″ < 0, so mostly positive
  // values are −Z″.
  let sign = 1;
  const imMode = p.imaginary ?? 'auto';
  if (imMode === 'minus_z') sign = -1;
  else if (imMode === 'auto') {
    const pos = tIm.y.filter((v) => v > 0).length, neg = tIm.y.filter((v) => v < 0).length;
    sign = pos > neg ? -1 : 1;
  }
  const [fLo, fHi] = Array.isArray(p.range) ? [Math.min(...p.range), Math.max(...p.range)] : [0, Infinity];
  const pts = [];
  for (let i = 0; i < tRe.x.length; i++) {
    const f = tRe.x[i], zr = tRe.y[i], zi = sign * tIm.y[i];
    if (f > 0 && f >= fLo && f <= fHi && Number.isFinite(zr) && Number.isFinite(zi)) pts.push([f, zr, zi]);
  }
  const k = els.reduce((a, e) => a + ELEMENTS[e.type].params.length, 0);
  if (pts.length < k + 2) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: pts.length, required: k + 2 });
  const f = pts.map((q) => q[0]), re = pts.map((q) => q[1]), im = pts.map((q) => q[2]);
  const w = f.map((v) => 2 * Math.PI * v);
  const mod = pts.map((q) => Math.hypot(q[1], q[2]) || 1);

  // Fit vector: log of positive parameters; α as is.
  const isAlpha = els.flatMap((e) => ELEMENTS[e.type].params.map((n) => n === 'alpha'));
  const toVec = (z) => z.map((v, j) => (isAlpha[j] ? v : Math.exp(v)));
  const residual = (z) => {
    const P = unpack(els, toVec(z));
    const r = new Float64Array(2 * w.length);
    for (let i = 0; i < w.length; i++) {
      const Z = impedance(tree, w[i], P);
      r[2 * i] = (Z[0] - re[i]) / mod[i];
      r[2 * i + 1] = (Z[1] - im[i]) / mod[i];
    }
    return r;
  };
  const g0 = Array.isArray(p.initial) && p.initial.length === k ? p.initial : guesses(els, f, re, im);
  const lower = isAlpha.map((a) => (a ? 0.3 : -60)), upper = isAlpha.map((a) => (a ? 1 : 60));
  const z0 = g0.map((v, j) => (isAlpha[j] ? Math.min(1, Math.max(0.3, v)) : Math.log(Math.max(v, 1e-30))));
  // Starts: the guess, and fifteen more with every positive parameter moved
  // up to two decades either way (seeded: the same file gives the same fit).
  const starts = [z0];
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let s = 0; s < 15; s++) starts.push(z0.map((v, j) => (isAlpha[j] ? 0.5 + 0.5 * rnd() : v + (rnd() * 4 - 2) * Math.LN10)));
  let best = null;
  for (const st of starts) {
    let r;
    try { r = levenbergMarquardt(residual, st, { lower, upper, maxIter: 400 }); } catch { continue; }
    if (Number.isFinite(r.chi2) && (!best || r.chi2 < best.chi2)) best = r;
  }
  if (!best) throw new ScienceError('SCI_NOT_CONVERGED', { op, maxIter: 400 });
  const vec = toVec(best.p);
  const P = unpack(els, vec);
  const dof = 2 * w.length - k;
  const s2 = dof > 0 ? best.chi2 / dof : null;
  const diagnostics = [];
  const rows = [];
  const undefinedNames = [];
  let j = 0;
  for (const e of els) {
    const def = ELEMENTS[e.type];
    def.params.forEach((pn, q) => {
      const v = vec[j];
      const varz = best.cov ? best.cov[j * k + j] : null;
      // SE: α directly; positive ones from the log (SE ≈ v·SE(log v)).
      const se = varz !== null && varz >= 0 ? (isAlpha[j] ? Math.sqrt(varz) : v * Math.sqrt(varz)) : null;
      // One column for the name: R1 for a one-parameter element, CPE1.Q and CPE1.α otherwise.
      const label = def.params.length === 1 ? e.name : `${e.name}.${pn === 'alpha' ? 'α' : pn}`;
      rows.push({ element: label, value: estimate(v, { stderr: se, unit: def.units[q] }) });
      if (se === null || !Number.isFinite(se) || se > v) undefinedNames.push(def.params.length === 1 ? e.name : `${e.name}.${pn === 'alpha' ? 'α' : pn}`);
      if (pn === 'alpha' && v < 0.6) diagnostics.push({ severity: 'info', code: 'SCI_EIS_ALPHA_LOW', params: { name: e.name, alpha: Number(v.toFixed(2)) } });
      j++;
    });
  }
  // Parameters the data do not fix (SE larger than the value, or none):
  // the circuit has more elements than the spectrum shows.
  if (undefinedNames.length) diagnostics.push({ severity: 'warn', code: 'SCI_EIS_UNDEFINED', params: { names: undefinedNames.join(', ') } });
  // Effective capacitance of each CPE in parallel with a resistance (and nothing else).
  const effective = [];
  (function walk(t) {
    if (t.kind === 'parallel' && t.items.length === 2 && t.items.every((x) => x.kind === 'el')) {
      const cpe = t.items.find((x) => x.type === 'CPE'), r = t.items.find((x) => x.type === 'R');
      if (cpe && r) {
        const [Q, a] = P[cpe.name], [R] = P[r.name];
        effective.push({ element: cpe.name, with: r.name, capacitance: estimate(Q ** (1 / a) * R ** ((1 - a) / a), { unit: 'F', method: 'Hsu–Mansfeld: Q^(1/α)·R^((1−α)/α)' }) });
      }
    }
    if (t.items) t.items.forEach(walk);
  })(tree);
  // How far the fit is from the points, as a fraction of |Z|.
  const rr = residual(best.p);
  let ss = 0;
  for (const v of rr) ss += v * v;
  const rms = Math.sqrt(ss / rr.length);
  const values = {
    circuit: String(p.circuit).replace(/\s+/g, ''),
    parameters: rows,
    ...(effective.length ? { effective_capacitance: effective } : {}),
    residual_rms_pct: Number((100 * rms).toFixed(2)),
    chi2_reduced: s2,
    // To compare circuits on the same data: lower is better, by more than 2 to count.
    aic: Number((rr.length * Math.log(Math.max(ss, 1e-300) / rr.length) + 2 * k).toFixed(1)),
    points: w.length,
    imaginary_read_as: sign === -1 ? '-Z″' : 'Z″',
  };
  if (rms > 0.05) diagnostics.push({ severity: 'warn', code: 'SCI_EIS_POOR_FIT', params: { pct: Number((100 * rms).toFixed(1)) } });
  if (!best.converged) diagnostics.push({ severity: 'warn', code: 'SCI_NOT_CONVERGED', params: { maxIter: 400 } });
  const result = makeResult('fit', values, { diagnostics });
  // Nyquist: −Z″ against Z′, data and the circuit over the same frequencies (and between).
  const fMin = Math.min(...f), fMax = Math.max(...f);
  const fs = Array.from({ length: 200 }, (_, i) => fMin * (fMax / fMin) ** (i / 199));
  const fitZ = fs.map((v) => impedance(tree, 2 * Math.PI * v, P));
  result.plot = {
    x: re, y: im.map((v) => -v), xUnit: 'unknown', xLabel: "Z′ (Ω)", yLabel: "−Z″ (Ω)", points: true,
    lines: [{ name: 'fit', x: fitZ.map((z) => z[0]), y: fitZ.map((z) => -z[1]) }],
  };
  return result;
}
