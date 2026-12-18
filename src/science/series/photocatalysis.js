// ============================================================
// SCIENCE — SERIES — PHOTOCATALYSIS: COMPARISON AND QUANTUM YIELD
// ============================================================
// kinetics.compare — several runs in one series (catalysts, controls),
// each spectrum tagged with its run: the `groups` param (one name per
// spectrum), the row's `sample` (a batch reads it from the file names,
// {sample}_{time:min}min), or the spectrum's name without its time.
// Each run is fitted to pseudo-first order on its light phase
// (C = C₀·e^(−k·t′), C₀ free). Replicates (`replicate` in the file
// name) are fitted one by one: k is their mean, its SE their SD/√n,
// which holds the run-to-run scatter a single fit cannot see.
//   - The photolysis control (light, no catalyst) is a parallel path:
//     k_cat = k − k_photolysis (first-order rates add).
//   - The dark control (catalyst, no light) says whether adsorption was
//     still going on when the light came on.
//   - Two runs differ when Welch's t on k₁ − k₂, with the
//     Welch–Satterthwaite degrees of freedom, says so.
// Dyes under visible light can bleach by sensitisation, not by the
// catalyst (Barbero & Vione 2016): flagged when the light is visible or
// solar and the band followed is in the visible.
//
// kinetics.apparent_quantum_yield — AQY = n·r / q_p × 100 %, with r
// the initial rate in mol·s⁻¹ (C in mol/L from a calibration, times the
// volume) and q_p the photon flux in mol·s⁻¹ (einstein·s⁻¹), given or
// from a monochromatic power: q_p = P·λ / (h·c·N_A). The initial rate
// is the slope at t = 0 of a parabola through the first points (up to
// `initial_conversion`, at least four), and also k·C₀ from first order
// (Braslavsky et al. 2011, IUPAC).
// ============================================================

import { ScienceError } from '../core/errors.js';
import { linfit } from '../core/linfit.js';
import { tTwoSided } from '../core/distributions.js';
import { estimate, makeResult } from '../model/result.js';
import { requireTimes } from '../model/series.js';
import { signalReader, edgeDiagnostic } from './signal.js';
import { fitKineticModel } from './kinetics.js';

const H = 6.62607015e-34, C_LIGHT = 2.99792458e8, NA = 6.02214076e23;
const TIME_S = { s: 1, min: 60, h: 3600 };
const MOLAR = { 'mol/L': 1, 'mmol/L': 1e-3, 'µmol/L': 1e-6 };

/** The run a spectrum belongs to: its name without the time at the end. */
export function runOfLabel(label) {
  return parseRunLabel(label).run;
}

/** Run and replicate from a name: "P25_r2_30min" → { run: 'P25', replicate: '2' }. */
export function parseRunLabel(label) {
  const s = String(label ?? '').trim();
  const cut = s.replace(/[\s_\-·.,]*(?:t\s*=?\s*)?-?\d+(?:[.,]\d+)?\s*(?:s|min|h)?\s*$/i, '').trim() || s;
  const rep = cut.match(/^(.*?)[\s_\-·]+(?:r|rep|replica|replicate)\s*(\d+)$/i);
  return rep && rep[1] ? { run: rep[1], replicate: rep[2] } : { run: cut, replicate: null };
}

function concentrations(s, p, op) {
  if (p.calibration_slope === undefined || p.calibration_slope === null) return s.slice();
  if (!(p.calibration_slope !== 0)) throw new ScienceError('SCI_BAD_PARAM', { op, param: 'calibration_slope', value: 0, expected: '≠ 0' });
  return s.map((v) => (v - (p.calibration_intercept ?? 0)) / p.calibration_slope);
}

/** One pseudo-first-order fit on the light phase: { k, se, c0, r2, n, deg, df }. */
function firstOrder(t, c, lightOn) {
  const idx = t.map((_, i) => i).filter((i) => t[i] >= lightOn - 1e-12 && Number.isFinite(c[i])).sort((a, b) => t[a] - t[b]);
  if (idx.length < 3) return null;
  const tt = idx.map((i) => t[i] - lightOn), cc = idx.map((i) => c[i]);
  const f = fitKineticModel('first_order', tt, cc, cc[0]);
  const se = f.cov ? Math.sqrt(Math.max(0, f.cov[3])) : null;
  const last = cc[cc.length - 1];
  return { k: f.k, se, c0: f.c0, r2: f.r2, n: tt.length, df: tt.length - 2, deg: (100 * (cc[0] - last)) / cc[0], tt, cc, converged: f.converged };
}

/** Welch: t, df and two-sided p for a − b. */
function welch(a, b) {
  const v = a.se ** 2 + b.se ** 2;
  if (!(v > 0)) return null;
  const t = (a.k - b.k) / Math.sqrt(v);
  const df = v ** 2 / ((a.se ** 4) / Math.max(a.df, 1) + (b.se ** 4) / Math.max(b.df, 1));
  return { t, df, p: tTwoSided(Math.abs(t), df) };
}

/** The wavelength the signal is read at (for the sensitisation flag). */
function signalWavelength(series, p) {
  if (series.xUnit !== 'nm') return null;
  if (p.signal === 'at_x' || (!p.signal && Number.isFinite(p.at))) return p.at;
  if (p.range) return (p.range[0] + p.range[1]) / 2;
  return null;
}

export function compareRuns(series, p = {}) {
  const op = 'kinetics.compare';
  const t = requireTimes(series, op);
  const read = signalReader(series.x, p, op, series.Y);
  const diagnostics = [];
  const reads = series.Y.map((y) => read(y));
  const edge = reads.map((r, i) => (r.edge ? series.rows[i].label ?? i + 1 : null)).filter((v) => v !== null);
  if (edge.length) diagnostics.push(edgeDiagnostic(edge));
  const c = concentrations(reads.map((r) => r.s), p, op);
  const lightOn = p.light_on ?? 0;
  const groupOf = (i) => {
    if (Array.isArray(p.groups) && p.groups[i] !== undefined && p.groups[i] !== null && p.groups[i] !== '') return String(p.groups[i]);
    if (series.rows[i]?.sample !== undefined && series.rows[i]?.sample !== null) return String(series.rows[i].sample);
    return runOfLabel(series.rows[i]?.label ?? i + 1);
  };
  const replicateOf = (i) => {
    const r = series.rows[i]?.replicate;
    if (r !== undefined && r !== null && r !== '') return String(r);
    return Array.isArray(p.groups) ? '' : parseRunLabel(series.rows[i]?.label ?? '').replicate ?? '';
  };
  const names = [];
  const members = new Map();
  series.Y.forEach((_, i) => {
    const g = groupOf(i);
    if (!members.has(g)) { members.set(g, []); names.push(g); }
    members.get(g).push(i);
  });
  if (names.length < 2) throw new ScienceError('SCI_COMPARE_ONE_RUN', { op, run: names[0] ?? '' });
  for (const [param, value] of [['reference', p.reference], ['photolysis', p.photolysis], ['dark', p.dark]]) {
    if (value !== undefined && value !== null && value !== '' && !members.has(String(value))) {
      throw new ScienceError('SCI_COMPARE_UNKNOWN_RUN', { op, param, run: String(value), runs: names.join(', ') });
    }
  }

  // Fit each run (each replicate apart when they are marked).
  const runs = names.map((name) => {
    const idx = members.get(name);
    const reps = new Map();
    idx.forEach((i) => {
      const key = replicateOf(i);
      if (!reps.has(key)) reps.set(key, []);
      reps.get(key).push(i);
    });
    const marked = reps.size > 1;
    const fits = [...reps.values()].map((ii) => firstOrder(ii.map((i) => t[i]), ii.map((i) => c[i]), lightOn)).filter(Boolean);
    if (!fits.length) return { name, fit: null, n: idx.length };
    let fit;
    if (marked && fits.length >= 2) {
      const ks = fits.map((f) => f.k);
      const m = ks.reduce((a, b) => a + b, 0) / ks.length;
      const sd = Math.sqrt(ks.reduce((a, b) => a + (b - m) ** 2, 0) / (ks.length - 1));
      fit = {
        k: m, se: sd / Math.sqrt(ks.length), df: ks.length - 1, replicates: ks.length,
        c0: fits.reduce((a, f) => a + f.c0, 0) / fits.length,
        r2: Math.min(...fits.map((f) => f.r2 ?? 1)), deg: fits.reduce((a, f) => a + f.deg, 0) / fits.length,
        n: fits.reduce((a, f) => a + f.n, 0), first: fits[0],
      };
    } else {
      // Unmarked repeats of the same times: all points in one fit.
      const all = firstOrder(idx.map((i) => t[i]), idx.map((i) => c[i]), lightOn);
      fit = { ...all, replicates: 1, first: all };
    }
    return { name, fit, n: idx.length };
  });
  const bad = runs.filter((r) => !r.fit).map((r) => r.name);
  if (bad.length) diagnostics.push({ severity: 'warn', code: 'SCI_COMPARE_TOO_FEW', params: { runs: bad.join(', ') } });
  const ok = runs.filter((r) => r.fit);
  const byName = new Map(ok.map((r) => [r.name, r]));
  const photo = p.photolysis ? byName.get(String(p.photolysis)) : null;
  const dark = p.dark ? byName.get(String(p.dark)) : null;
  const role = (name) => (photo && name === photo.name ? 'photolysis_control' : dark && name === dark.name ? 'dark_control' : 'sample');
  const samples = ok.filter((r) => role(r.name) === 'sample');
  if (!samples.length) throw new ScienceError('SCI_COMPARE_ONE_RUN', { op, run: '' });
  const ref = p.reference ? byName.get(String(p.reference)) : samples[0];
  const tu = series.timeUnit;
  const kUnit = tu ? `${tu}⁻¹` : null;

  // The catalyst's own k: minus the photolysis path.
  const corrected = (r) => {
    if (!photo || role(r.name) !== 'sample') return { k: r.fit.k, se: r.fit.se, df: r.fit.df };
    return { k: r.fit.k - photo.fit.k, se: Math.sqrt((r.fit.se ?? 0) ** 2 + (photo.fit.se ?? 0) ** 2), df: Math.min(r.fit.df, photo.fit.df) };
  };
  const refC = corrected(ref);
  const table = ok.map((r) => {
    const kc = corrected(r);
    const row = {
      run: r.name,
      role: role(r.name),
      k_app: estimate(r.fit.k, { stderr: r.fit.se, unit: kUnit, method: r.fit.replicates > 1 ? `mean of ${r.fit.replicates} replicates (SE = SD/√n)` : 'pseudo-first order, nonlinear' }),
      half_life: estimate(r.fit.k > 0 ? Math.LN2 / r.fit.k : null, { stderr: r.fit.k > 0 && r.fit.se ? (Math.LN2 * r.fit.se) / r.fit.k ** 2 : null, unit: tu }),
      r2: r.fit.r2,
      degradation_pct: r.fit.deg,
      replicates: r.fit.replicates,
      points: r.fit.n,
    };
    if (photo && role(r.name) === 'sample') row.k_catalytic = estimate(kc.k, { stderr: kc.se, unit: kUnit, method: 'k − k(photolysis)' });
    if (role(r.name) === 'sample' && r !== ref && refC.k !== 0) {
      row.ratio_to_reference = kc.k / refC.k;
      const w = welch(kc, refC);
      row.p_vs_reference = w ? Number(w.p.toPrecision(2)) : null;
    }
    return row;
  });

  const values = { reference: ref.name, runs: table };
  const ranked = samples.map((r) => ({ r, kc: corrected(r) })).sort((a, b) => b.kc.k - a.kc.k);
  values.best = ranked[0].r.name;
  if (ranked.length >= 2) {
    const w = welch(ranked[0].kc, ranked[1].kc);
    if (w && w.p > 0.05) diagnostics.push({ severity: 'warn', code: 'SCI_COMPARE_NOT_DIFFERENT', params: { a: ranked[0].r.name, b: ranked[1].r.name, p: Number(w.p.toPrecision(2)) } });
  }
  if (!photo) diagnostics.push({ severity: 'info', code: 'SCI_COMPARE_NO_PHOTOLYSIS', params: {} });
  else {
    const top = ranked[0].r.fit.k;
    if (top > 0 && photo.fit.k / top > 0.3) diagnostics.push({ severity: 'warn', code: 'SCI_COMPARE_PHOTOLYSIS_LARGE', params: { pct: Math.round((100 * photo.fit.k) / top) } });
  }
  if (dark) {
    const top = ranked[0].r.fit.k;
    if (top > 0 && dark.fit.k / top > 0.1) diagnostics.push({ severity: 'warn', code: 'SCI_COMPARE_DARK_LOSS', params: { pct: Math.round((100 * dark.fit.k) / top) } });
  }
  const curved = samples.filter((r) => r.fit.r2 !== null && r.fit.r2 < 0.95).map((r) => r.name);
  if (curved.length) diagnostics.push({ severity: 'warn', code: 'SCI_COMPARE_NOT_FIRST_ORDER', params: { runs: curved.join(', ') } });
  const c0s = samples.map((r) => r.fit.c0).filter((v) => v > 0);
  if (c0s.length >= 2 && Math.max(...c0s) / Math.min(...c0s) > 1.2) {
    diagnostics.push({ severity: 'warn', code: 'SCI_COMPARE_C0_DIFFER', params: { pct: Math.round(100 * (Math.max(...c0s) / Math.min(...c0s) - 1)) } });
  }
  const wl = signalWavelength(series, p);
  const light = p.illumination ?? 'unknown';
  if ((light === 'visible' || light === 'solar') && series.yQuantity === 'absorbance' && (wl === null || (wl >= 400 && wl <= 800))) {
    diagnostics.push({ severity: 'warn', code: 'SCI_DYE_SENSITIZATION', params: { at: wl === null ? '?' : Math.round(wl) } });
  }

  const result = makeResult('kinetics', values, { diagnostics });
  result.plot = {
    yLabel: 'k', xUnit: '',
    bars: table.map((r) => ({ label: r.run, value: (r.k_catalytic ?? r.k_app).value, err: (r.k_catalytic ?? r.k_app).stderr, role: r.role })),
  };
  return result;
}

/**
 * Slope at t = 0 of C(t) over the first points: a parabola from four
 * points on (the chord of a decaying curve is too shallow by about half
 * the conversion: 10 % at 20 %), a line with three. { slope, se, curve(t) }.
 */
function initialSlope(t, c) {
  const n = t.length;
  if (n < 4) {
    const lf = linfit(t, c);
    return lf ? { slope: lf.a, se: Math.sqrt(lf.varA), curve: (x) => lf.a * x + lf.b, how: 'line' } : null;
  }
  const T = Math.max(...t) || 1;
  const u = t.map((v) => v / T);
  const S = Array.from({ length: 3 }, (_, a) => Array.from({ length: 3 }, (_, b) => u.reduce((q, v) => q + v ** (a + b), 0)));
  const r = [0, 1, 2].map((a) => u.reduce((q, v, i) => q + v ** a * c[i], 0));
  const det = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  const D = det(S);
  if (!(Math.abs(D) > 1e-300)) return null;
  const inv = [0, 1, 2].map((i) => [0, 1, 2].map((j) => {
    const m = S.filter((_, a) => a !== j).map((row) => row.filter((_, b) => b !== i));
    return ((i + j) % 2 ? -1 : 1) * (m[0][0] * m[1][1] - m[0][1] * m[1][0]) / D;
  }));
  const k = inv.map((row) => row.reduce((q, v, j) => q + v * r[j], 0));
  const res = u.reduce((q, v, i) => q + (c[i] - (k[0] + k[1] * v + k[2] * v * v)) ** 2, 0);
  const s2 = res / (n - 3);
  return { slope: k[1] / T, se: Math.sqrt(Math.max(0, s2 * inv[1][1])) / T, curve: (x) => k[0] + (k[1] * x) / T + (k[2] * x * x) / (T * T), how: 'parabola' };
}

export function apparentQuantumYield(series, p = {}) {
  const op = 'kinetics.apparent_quantum_yield';
  const diagnostics = [];
  const t = requireTimes(series, op);
  if (p.calibration_slope === undefined || p.calibration_slope === null) throw new ScienceError('SCI_AQY_NEEDS_CONCENTRATION', { op });
  const unit = series.concUnit;
  let toMolar = MOLAR[unit];
  if (unit === 'mg/L') {
    if (!(p.molar_mass > 0)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'molar_mass' });
    toMolar = 1e-3 / p.molar_mass;
  }
  if (!toMolar) throw new ScienceError('SCI_AQY_NEEDS_CONCENTRATION', { op });
  const perS = TIME_S[series.timeUnit];
  if (!perS) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'time_unit' });
  if (!(p.volume_ml > 0)) throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'volume_ml' });
  // Photons per second (mol): given, or from a monochromatic power.
  let qp, qpMethod;
  if (p.photon_flux > 0) { qp = p.photon_flux * 1e-6; qpMethod = 'given (µmol photons/s)'; }
  else if (p.power_mw > 0 && p.wavelength > 0) {
    qp = (p.power_mw * 1e-3 * p.wavelength * 1e-9) / (H * C_LIGHT * NA);
    qpMethod = `P·λ/(h·c·N_A), ${p.power_mw} mW at ${p.wavelength} nm`;
  } else throw new ScienceError('SCI_MISSING_PARAM', { op, param: 'photon_flux' });

  const read = signalReader(series.x, p, op, series.Y);
  const s = series.Y.map((y) => read(y).s);
  const c = concentrations(s, p, op).map((v) => v * toMolar); // mol/L
  const lightOn = p.light_on ?? 0;
  const idx = t.map((_, i) => i).filter((i) => t[i] >= lightOn - 1e-12 && Number.isFinite(c[i])).sort((a, b) => t[a] - t[b]);
  if (idx.length < 3) throw new ScienceError('SCI_TOO_FEW_POINTS', { op, n: idx.length, required: 3 });
  const tt = idx.map((i) => (t[i] - lightOn) * perS), cc = idx.map((i) => c[i]);
  const V = p.volume_ml * 1e-3;
  const n = p.photons_per_molecule ?? 1;
  // Initial rate: C against t while conversion ≤ initial_conversion (≥ 3 points).
  const maxConv = p.initial_conversion ?? 0.2;
  let m = cc.findIndex((v) => (cc[0] - v) / cc[0] > maxConv);
  if (m === -1) m = cc.length;
  m = Math.max(m, Math.min(4, cc.length));
  const coarse = (cc[0] - cc[m - 1]) / cc[0] > 1.5 * maxConv;
  const lf = initialSlope(tt.slice(0, m), cc.slice(0, m));
  const fo = fitKineticModel('first_order', tt, cc, cc[0]);
  const r0 = lf ? -lf.slope * V : null; // mol/s
  const r0se = lf ? lf.se * V : null;
  const rFo = fo.k * fo.c0 * V;
  const rFoSe = fo.cov ? Math.sqrt(Math.max(0, fo.c0 ** 2 * fo.cov[3] + fo.k ** 2 * fo.cov[0] + 2 * fo.k * fo.c0 * fo.cov[1])) * V : null;
  const pct = (r) => (100 * n * r) / qp;
  const values = {
    aqy_pct: estimate(r0 === null ? null : pct(r0), { stderr: r0se === null ? null : pct(r0se), unit: '%', method: `initial rate (slope at t = 0 of a ${lf?.how ?? 'line'} over the first ${m} points, up to ${Math.round((100 * (cc[0] - cc[m - 1])) / cc[0])} % conversion) / photon flux` }),
    aqy_first_order_pct: estimate(pct(rFo), { stderr: rFoSe === null ? null : pct(rFoSe), unit: '%', method: 'k·C₀·V / photon flux (pseudo-first order)' }),
    initial_rate: estimate(r0 === null ? null : r0 * 1e9, { stderr: r0se === null ? null : r0se * 1e9, unit: 'nmol/s' }),
    photon_flux: estimate(qp * 1e9, { unit: 'nmol/s', method: qpMethod }),
    photons_per_molecule: n,
    points_initial: m,
  };
  if (coarse) diagnostics.push({ severity: 'warn', code: 'SCI_AQY_COARSE_START', params: { pct: Math.round((100 * (cc[0] - cc[m - 1])) / cc[0]) } });
  if (lf && lf.slope >= 0) diagnostics.push({ severity: 'warn', code: 'SCI_AQY_NO_DECAY', params: {} });
  if (values.aqy_pct.value > 100 || pct(rFo) > 100) diagnostics.push({ severity: 'warn', code: 'SCI_AQY_ABOVE_100', params: {} });
  if (r0 !== null && rFo > 0 && (r0 / rFo > 1.5 || r0 / rFo < 1 / 1.5)) diagnostics.push({ severity: 'info', code: 'SCI_AQY_RATES_DIFFER', params: { a: Number(pct(r0).toPrecision(3)), b: Number(pct(rFo).toPrecision(3)) } });
  if (!(p.photon_flux > 0)) diagnostics.push({ severity: 'info', code: 'SCI_AQY_INCIDENT', params: {} });
  const result = makeResult('kinetics', values, { diagnostics });
  const tm = tt[m - 1];
  result.plot = {
    x: tt.map((v) => v / perS), y: cc.map((v) => v / toMolar), xUnit: series.timeUnit, yLabel: 'C', points: true,
    lines: lf ? [{ name: 'fit', x: Array.from({ length: 21 }, (_, i) => (tm * i) / 20 / perS), y: Array.from({ length: 21 }, (_, i) => lf.curve((tm * i) / 20) / toMolar) }] : [],
  };
  return result;
}
