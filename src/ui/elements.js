// ============================================================
// UI — ELEMENTS: the treatment as a periodic table of operations
// ============================================================
// Every operation is an element tile: a symbol of one or two letters,
// the same in every language (like Fe or Na), a number that is its place
// in the table, and the colour of its family, which is the stage of the
// work (Prepare, Clean, Scale, Measure, Series). The full name always
// stands next to the symbol: the symbol helps the eye, it never replaces
// the words.
// ============================================================

import { STAGES } from './stageOrder.js';

/** Symbols, one per operation id; unique across the table. */
export const SYMBOLS = {
  'interpolate.uniform': 'Iu',
  'convert.axis': 'Cx',
  'convert.transmittance_to_absorbance': 'Ta',
  'convert.absorbance_to_transmittance': 'At',
  'convert.reflectance_pct_to_fraction': 'Rf',
  'convert.absorbance_to_alpha': 'Al',
  'convert.absorbance_to_epsilon': 'Ep',
  'correct.step': 'St',
  'correct.kalpha2': 'Ka',
  'correct.x_shift': 'Xs',
  'baseline.offset': 'Bo',
  'baseline.polynomial': 'Bp',
  'baseline.asls': 'As',
  'baseline.arpls': 'Ar',
  'baseline.airpls': 'Ai',
  'baseline.rubberband': 'Rb',
  'baseline.spline': 'Bs',
  'baseline.scatter': 'Sc',
  'baseline.shirley': 'Sl',
  'baseline.tougaard': 'Tg',
  'smooth.savgol': 'Sg',
  'smooth.whittaker': 'Wh',
  'smooth.median': 'Md',
  'smooth.gaussian': 'Ga',
  'derivative.savgol': 'Dv',
  'normalize.max': 'Nm',
  'normalize.minmax': 'Mm',
  'normalize.at': 'Nx',
  'normalize.area': 'Na',
  'normalize.vector': 'Nv',
  'normalize.snv': 'Sv',
  'peaks.find': 'Pk',
  'peaks.shoulders': 'Sh',
  'peaks.ratio': 'Ra',
  'integrate.area': 'In',
  'optical.absorption_onset': 'On',
  'optical.kubelka_munk': 'Km',
  'optical.tauc': 'Tc',
  'optical.tauc_plot': 'Tp',
  'optical.tauc_baseline_corrected': 'Tb',
  'optical.urbach': 'Ub',
  'xrd.d_spacing': 'Bg',
  'xrd.instrument': 'Cg',
  'xrd.scherrer': 'Sr',
  'xrd.williamson_hall': 'Wi',
  'xrd.anatase_rutile': 'Ph',
  'xps.atomic_percent': 'Ap',
  'echem.cv_peaks': 'Ec',
  'echem.scan_rate': 'Vr',
  'echem.tafel': 'Tf',
  'echem.cottrell': 'Ct',
  'echem.koutecky_levich': 'Kl',
  'echem.eis_fit': 'Eq',
  'fit.trend': 'Tr',
  'fit.deconvolve': 'Dc',
  'fit.convolve': 'Cv',
  'fit.sticks': 'Sk',
  'noise.estimate': 'Ns',
  'series.subtract': 'Su',
  'series.stack': 'Sa',
  'series.mean': 'Mn',
  'series.track_maximum': 'Tm',
  'series.isosbestic': 'Is',
  'series.svd': 'Sd',
  'series.align': 'Ag',
  'series.mcr_als': 'Mc',
  'series.global_fit': 'Gf',
  'kinetics.conversion': 'Cn',
  'kinetics.pseudo_first_order': 'K1',
  'kinetics.pseudo_second_order': 'K2',
  'kinetics.zero_order': 'K0',
  'kinetics.langmuir_hinshelwood': 'Lh',
  'kinetics.compare': 'Cp',
  'kinetics.apparent_quantum_yield': 'Aq',
  'fluorescence.stern_volmer': 'Qn',
  'fluorescence.quantum_yield': 'Qy',
  'fluorescence.thermal_quenching': 'Tq',
  'titration.binding': 'Kb',
  'titration.job': 'Jb',
  'calibration.linear': 'Cl',
  'calibration.weighted': 'Cw',
  'calibration.figures_of_merit': 'Fm',
  'calibration.quadratic': 'Cq',
  'calibration.inverse': 'Ci',
  'calibration.cls': 'Cs',
};

/** A symbol for any id: the curated one, or two letters from the id. */
export function symbolOf(id) {
  if (SYMBOLS[id]) return SYMBOLS[id];
  const [family = '', op = ''] = String(id).split('.');
  const a = family.charAt(0).toUpperCase() || '?';
  const b = (op.replace(/[^a-z]/gi, '').charAt(0) || family.charAt(1) || '').toLowerCase();
  return a + b;
}

/** The stage key an operation belongs to ('prepare' … 'series'), or null. */
export function stageOf(id) {
  const family = String(id).split('.')[0];
  const st = STAGES.find((s) => s.families.includes(family));
  return st ? st.key : null;
}

/**
 * Numbers in table order: stage by stage, family by family (as listed in
 * STAGES), then the ids in the order given. `groups` is menuGroups():
 * [[family, ids[]], …]. Returns Map(id → number from 1).
 */
export function numberTable(groups) {
  const byFamily = new Map(groups);
  const numbers = new Map();
  let n = 0;
  for (const st of STAGES) {
    for (const family of st.families) {
      for (const id of byFamily.get(family) || []) numbers.set(id, ++n);
    }
  }
  for (const [, ids] of groups) for (const id of ids) if (!numbers.has(id)) numbers.set(id, ++n);
  return numbers;
}
