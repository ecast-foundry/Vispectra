// Simulated measurements whose true values are known, for the coverage
// test (tests/science/coverage.test.js): each case writes data with noise,
// runs the operation as the app does (services/pipeline), and gives back
// [estimate, its standard error, the true value]. dof: the degrees of
// freedom of the estimate where they are few (Student's t, not 1.96).
import { applyPipelineDetailed } from '../../src/services/pipeline.js';
import '../../src/science/index.js';
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const gauss = (r) => () => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const G = (x, c, fwhm, h) => h * Math.exp(-4 * Math.LN2 * ((x - c) / fwhm) ** 2);
const HC = 1239.84198;
// A Gaussian band in energy (centre c nm, width in eV), on a nm axis.
const GE = (nm, c, fwhmEv, h) => h * Math.exp(-4 * Math.LN2 * ((HC / nm - HC / c) / fwhmEv) ** 2);
// Moving average of white noise: correlated noise, as after smoothing or from a detector.
const smoothNoise = (z, n, w) => { const e = range(n + w, () => z()); return range(n, (i) => e.slice(i, i + w).reduce((a, b) => a + b, 0) / Math.sqrt(w)); };

/** The operation's results, as the app runs it. */
function run(columns, yIdx, pipeline, opts = {}) {
  return applyPipelineDetailed(columns, 0, yIdx, pipeline, opts).results;
}

const v = (o) => (o && typeof o === 'object' ? [o.value, o.stderr] : [undefined, undefined]);

export const CASES = [
  {
    name: 'fit.trend (white noise)',
    make: (z) => {
      const x = range(200, (i) => 400 + i);
      const y = x.map((v) => 0.5 + 0.002 * v + 0.01 * z());
      return run([x, y], [1], [{ type: 'fit.trend' }]);
    },
    read: (r) => { const p = r[0].result.values.parameters[1]; return [p.value, p.value_se, 0.002]; },
  },
  {
    name: 'fit.trend (correlated noise, w=9)',
    make: (z) => {
      const x = range(200, (i) => 400 + i); const e = smoothNoise(z, 200, 9);
      const y = x.map((v, i) => 0.5 + 0.002 * v + 0.01 * e[i]);
      return run([x, y], [1], [{ type: 'fit.trend' }]);
    },
    read: (r) => { const p = r[0].result.values.parameters[1]; return [p.value, p.value_se, 0.002]; },
  },
  {
    name: 'fit.deconvolve (one band)',
    make: (z) => {
      const x = range(201, (i) => 400 + i * 0.5);
      const y = x.map((v) => GE(v, 450, 0.0735, 1) + 0.02 * z());
      return run([x, y], [1], [{ type: 'fit.deconvolve', centers: [450], fwhm_guess: 10 }], { xUnit: 'nm', yQuantity: 'absorbance' });
    },
    read: (r) => [...v(r[0].result.values.components[0].center_nm), 450],
  },
  {
    name: 'fit.deconvolve (two overlapping)',
    make: (z) => {
      const x = range(201, (i) => 400 + i * 0.5);
      const y = x.map((v) => GE(v, 440, 0.09, 1) + GE(v, 458, 0.071, 0.6) + 0.02 * z());
      return run([x, y], [1], [{ type: 'fit.deconvolve', centers: [440, 458], fwhm_guess: 12 }], { xUnit: 'nm', yQuantity: 'absorbance' });
    },
    read: (r) => [...v(r[0].result.values.components[1].center_nm), 458],
  },
  {
    name: 'integrate.area',
    make: (z) => {
      const x = range(201, (i) => 400 + i * 0.5);
      const y = x.map((v) => G(v, 450, 12, 1) + 0.02 * z());
      return run([x, y], [1], [{ type: 'integrate.area', range: [410, 490] }]);
    },
    read: (r) => [...v(r[0].result.values.area), 12 * Math.sqrt(Math.PI / (4 * Math.LN2))],
  },
  {
    name: 'peaks.find (position)',
    make: (z) => {
      const x = range(201, (i) => 400 + i * 0.5);
      const y = x.map((v) => G(v, 450.3, 12, 1) + 0.02 * z());
      return run([x, y], [1], [{ type: 'peaks.find' }]);
    },
    read: (r) => { const p = r[0].result.values.peaks[0]; return [p.x, p.x_se, 450.3]; },
  },
  {
    name: 'kinetics.pseudo_first_order',
    dof: 6,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const times = range(8, (k) => 5 * k);
      const cols = [x, ...times.map((t) => x.map((v) => G(v, 550, 30, Math.exp(-0.05 * t)) + 0.005 * z()))];
      const tm = Object.fromEntries(times.map((t, k) => [k + 1, t]));
      return run(cols, times.map((_, k) => k + 1), [{ type: 'kinetics.pseudo_first_order' }], { series: { times: tm } });
    },
    read: (r) => [...v(r[0].result.values.k_app), 0.05],
  },
  {
    name: 'calibration.linear',
    dof: 4,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const conc = [0, 2, 4, 6, 8, 10];
      const cols = [x, ...conc.map((c) => x.map((v) => G(v, 550, 30, 0.08 * c + 0.01) + 0.004 * z()))];
      const cm = Object.fromEntries(conc.map((c, k) => [k + 1, c]));
      return run(cols, conc.map((_, k) => k + 1), [{ type: 'calibration.linear' }], { series: { conc: cm } });
    },
    read: (r) => [...v(r[0].result.values.slope), 0.08],
  },
  {
    name: 'fluorescence.stern_volmer',
    dof: 4,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const q = [0, 0.01, 0.02, 0.03, 0.04, 0.05];
      const cols = [x, ...q.map((c) => x.map((v) => G(v, 550, 30, 1 / (1 + 40 * c)) + 0.005 * z()))];
      return run(cols, q.map((_, k) => k + 1), [{ type: 'fluorescence.stern_volmer', concentrations: q }]);
    },
    read: (r) => [...v(r[0].result.values.k_sv), 40],
  },
  {
    name: 'optical.tauc (direct, given range)',
    make: (z) => {
      const x = range(301, (i) => 2.5 + i * 0.005); // eV
      const y = x.map((E) => (E > 3.2 ? Math.sqrt(E - 3.2) / E * 3 : 0) + 0.005 * z());
      return run([x, y], [1], [{ type: 'optical.tauc', transition: 'direct', fit_range: [3.3, 3.6] }], { xUnit: 'eV', yQuantity: 'absorbance' });
    },
    read: (r) => [...v(r[0].result.values.band_gap), 3.2],
  },
  {
    name: 'optical.tauc (direct, automatic range)',
    make: (z) => {
      const x = range(301, (i) => 2.5 + i * 0.005);
      const y = x.map((E) => (E > 3.2 ? Math.sqrt(E - 3.2) / E * 3 : 0) + 0.005 * z());
      return run([x, y], [1], [{ type: 'optical.tauc', transition: 'direct' }], { xUnit: 'eV', yQuantity: 'absorbance' });
    },
    read: (r) => [...v(r[0].result.values.band_gap), 3.2],
  },
  {
    name: 'echem.tafel',
    make: (z) => {
      const x = range(101, (i) => 0.3 + i * 0.002); // V
      const y = x.map((E) => 1e-6 * Math.pow(10, (E - 0.3) / 0.06) * (1 + 0.02 * z()));
      return run([x, y], [1], [{ type: 'echem.tafel', range: [0.32, 0.48] }], { xUnit: 'V' });
    },
    read: (r) => [...v(r[0].result.values.tafel_slope), 60],
  },
  {
    name: 'kinetics.pseudo_first_order (signal area)',
    dof: 6,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const times = range(8, (k) => 5 * k);
      const cols = [x, ...times.map((t) => x.map((v) => G(v, 550, 30, Math.exp(-0.05 * t)) + 0.005 * z()))];
      const tm = Object.fromEntries(times.map((t, k) => [k + 1, t]));
      return run(cols, times.map((_, k) => k + 1), [{ type: 'kinetics.pseudo_first_order', signal: 'area' }], { series: { times: tm } });
    },
    read: (r) => [...v(r[0].result.values.k_app), 0.05],
  },
  {
    name: 'calibration.linear (signal area)',
    dof: 4,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const conc = [0, 2, 4, 6, 8, 10];
      const cols = [x, ...conc.map((c) => x.map((v) => G(v, 550, 30, 0.08 * c + 0.01) + 0.004 * z()))];
      const cm = Object.fromEntries(conc.map((c, k) => [k + 1, c]));
      return run(cols, conc.map((_, k) => k + 1), [{ type: 'calibration.linear', signal: 'area' }], { series: { conc: cm } });
    },
    read: (r) => [...v(r[0].result.values.slope), 0.08 * 30 * Math.sqrt(Math.PI / (4 * Math.LN2))],
  },
  {
    name: 'fluorescence.stern_volmer (signal area)',
    dof: 4,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const q = [0, 0.01, 0.02, 0.03, 0.04, 0.05];
      const cols = [x, ...q.map((c) => x.map((v) => G(v, 550, 30, 1 / (1 + 40 * c)) + 0.005 * z()))];
      return run(cols, q.map((_, k) => k + 1), [{ type: 'fluorescence.stern_volmer', concentrations: q, signal: 'area' }]);
    },
    read: (r) => [...v(r[0].result.values.k_sv), 40],
  },
  {
    name: 'optical.urbach (automatic range)',
    make: (z) => {
      const x = range(301, (i) => 2.5 + i * 0.005);
      const y = x.map((E) => (E < 3.2 ? 0.5 * Math.exp((E - 3.2) / 0.05) : 0.5 + 0.3 * (E - 3.2)) + 5e-4 * z());
      return run([x, y], [1], [{ type: 'optical.urbach' }], { xUnit: 'eV', yQuantity: 'absorbance' });
    },
    read: (r) => [...v(r[0].result.values.urbach_energy), 0.05],
  },
  {
    name: 'calibration.inverse (unknown C)',
    dof: 4,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const conc = [0, 2, 4, 6, 8, 10, null, null];
      const truthC = 5.3;
      const cols = [x, ...conc.map((c) => x.map((v) => G(v, 550, 30, 0.08 * (c ?? truthC) + 0.01) + 0.004 * z()))];
      const cm = Object.fromEntries(conc.map((c, k) => [k + 1, c]).filter(([, c]) => c !== null));
      return run(cols, conc.map((_, k) => k + 1), [{ type: 'calibration.inverse' }], { series: { conc: cm } });
    },
    read: (r) => [...v(r[0].result.values.unknowns[0].c), 5.3],
  },
  {
    name: 'kinetics.pseudo_second_order',
    dof: 6,
    make: (z) => {
      const x = range(101, (i) => 500 + i); const times = range(8, (k) => 5 * k);
      const cols = [x, ...times.map((t) => x.map((v) => G(v, 550, 30, 1 / (1 + 0.05 * t)) + 0.005 * z()))];
      const tm = Object.fromEntries(times.map((t, k) => [k + 1, t]));
      return run(cols, times.map((_, k) => k + 1), [{ type: 'kinetics.pseudo_second_order' }], { series: { times: tm } });
    },
    read: (r) => [...v(r[0].result.values.k_app), 0.05],
  },
  {
    name: 'kinetics.langmuir_hinshelwood',
    dof: 4,
    make: (z) => {
      const c0 = [1, 2, 5, 10, 20, 40]; const r0 = c0.map((c) => (2 * 0.5 * c) / (1 + 0.5 * c) * (1 + 0.03 * z()));
      const x = range(11, (i) => i); const cols = [x, x.map(() => 1)];
      return run(cols, [1], [{ type: 'kinetics.langmuir_hinshelwood', c0, r0 }]);
    },
    read: (r) => [...v(r[0].result.values.K), 0.5],
  },
  {
    name: 'xrd.scherrer (one reflection)',
    make: (z) => {
      const x = range(401, (i) => 23 + i * 0.01);
      const y = x.map((t) => 1000 * Math.exp(-4 * Math.LN2 * ((t - 25.3) / 0.4) ** 2) + 50 + Math.sqrt(1050) * z() * 0.5);
      const D = 0.9 * 0.15406 / ((0.4 * Math.PI / 180) * Math.cos((25.3 / 2) * Math.PI / 180));
      return run([x, y], [1], [{ type: 'xrd.scherrer', peaks: [25.3], correction: 'none' }], { xUnit: 'deg2theta', yQuantity: 'intensity' });
    },
    read: (r) => { const q = r[0].result.values.reflections[0]; return [q.size, q.size_se, 0.9 * 0.15406 / ((0.4 * Math.PI / 180) * Math.cos((25.3 / 2) * Math.PI / 180))]; },
  },
  {
    name: 'xrd.williamson_hall',
    dof: 4,
    make: (z) => {
      const peaks = [25.3, 37.8, 48.0, 53.9, 55.1, 62.7]; const Dn = 20, eps = 0.002, lam = 0.15406;
      const x = range(4501, (i) => 20 + i * 0.01);
      const beta = peaks.map((p) => { const th = (p / 2) * Math.PI / 180; return ((0.9 * lam / Dn + 4 * eps * Math.sin(th)) / Math.cos(th)) * 180 / Math.PI; });
      const y = x.map((t) => peaks.reduce((a, p, k) => a + 800 * Math.exp(-4 * Math.LN2 * ((t - p) / beta[k]) ** 2), 40) + 4 * z());
      return run([x, y], [1], [{ type: 'xrd.williamson_hall', peaks, correction: 'none' }], { xUnit: 'deg2theta', yQuantity: 'intensity' });
    },
    read: (r) => [...v(r[0].result.values.size), 20],
  },
  {
    name: 'echem.cottrell (D)',
    make: (z) => {
      const x = range(200, (i) => 0.05 + i * 0.05); // s
      const F = 96485.332, A = 0.07, C = 1e-6 /* mol/cm3 = 1 mM */, D = 1e-5;
      const y = x.map((t) => F * A * C * Math.sqrt(D / (Math.PI * t)) * (1 + 0.01 * z()));
      return run([x, y], [1], [{ type: 'echem.cottrell', area_cm2: A, conc_mm: 1, n_electrons: 1 }], { yQuantity: 'current' });
    },
    read: (r) => [...v(r[0].result.values.diffusion), 1e-5],
  },
  {
    name: 'echem.eis_fit (R1)',
    make: (z) => {
      const f = range(50, (i) => 10 ** (5 - i * 0.14));
      const Z = f.map((fr) => { const w = 2 * Math.PI * fr; const R1 = 100, C1 = 1e-5; const den = 1 + (w * R1 * C1) ** 2; return [10 + R1 / den, (w * R1 * R1 * C1) / den]; });
      const re = Z.map(([a, b]) => a + 0.01 * Math.hypot(a, b) * z()), im = Z.map(([a, b]) => b + 0.01 * Math.hypot(a, b) * z());
      return run([f, re, im], [1, 2], [{ type: 'echem.eis_fit', circuit: 'R0-p(R1,C1)', imaginary: 'minus_z' }], {});
    },
    read: (r) => [...v(r[0].result.values.parameters[1].value), 100],
  },
  {
    name: 'titration.binding (K)',
    dof: 7,
    make: (z) => {
      const x = range(101, (i) => 400 + i); const H0 = 1e-4, K = 2e4;
      const G0 = [0, 0.2, 0.5, 1, 2, 3, 5, 8, 12, 20].map((v) => v * 1e-4);
      const hg = (g) => { const b = H0 + g + 1 / K; return (b - Math.sqrt(b * b - 4 * H0 * g)) / 2; };
      const cols = [x, ...G0.map((g) => { const fr = hg(g) / H0; return x.map((v) => (1 - fr) * G(v, 450, 40, 0.5) + fr * G(v, 480, 40, 0.6) + 0.003 * z()); })];
      return run(cols, G0.map((_, k) => k + 1), [{ type: 'titration.binding', signal: 'at_x', at: 495, host_conc: H0, concentrations: G0 }]);
    },
    read: (r) => [...v(r[0].result.values.k_assoc), 2e4],
  },
  {
    name: 'echem.cottrell (D, additive noise)',
    make: (z) => {
      const x = range(200, (i) => 0.05 + i * 0.05);
      const F = 96485.332, A = 0.07, C = 1e-6, D = 1e-5;
      const y = x.map((t) => F * A * C * Math.sqrt(D / (Math.PI * t)) + 2e-7 * z());
      return run([x, y], [1], [{ type: 'echem.cottrell', area_cm2: A, conc_mm: 1, n_electrons: 1 }], { yQuantity: 'current' });
    },
    read: (r) => [...v(r[0].result.values.diffusion), 1e-5],
  },
];
