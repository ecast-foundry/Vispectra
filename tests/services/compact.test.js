// The compact notation (services/compact.js): every example recipe goes
// to a link and comes back doing the same; the symbols of version 1 never
// change (a link written today must mean the same in ten years).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import '../../src/science/index.js';
import { getOperation, resolveParams } from '../../src/science/pipeline/registry.js';
import { parseYAML } from '../../src/services/yaml.js';
import { SYMBOLS } from '../../src/ui/elements.js';
import { toCompact, fromCompact, compactLink, linkSymbol } from '../../src/services/compact.js';
import { parseLink } from '../../src/services/link.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';

// Frozen 2026-12-17 with version 1. Add new symbols; never change or reuse these.
const FROZEN_V1 = {"interpolate.uniform":"Iu","convert.axis":"Cx","convert.transmittance_to_absorbance":"Ta","convert.absorbance_to_transmittance":"At","convert.reflectance_pct_to_fraction":"Rf","convert.absorbance_to_alpha":"Al","convert.absorbance_to_epsilon":"Ep","correct.step":"St","correct.kalpha2":"Ka","correct.x_shift":"Xs","baseline.offset":"Bo","baseline.polynomial":"Bp","baseline.asls":"As","baseline.arpls":"Ar","baseline.airpls":"Ai","baseline.rubberband":"Rb","baseline.spline":"Bs","baseline.scatter":"Sc","baseline.shirley":"Sl","baseline.tougaard":"Tg","smooth.savgol":"Sg","smooth.whittaker":"Wh","smooth.median":"Md","smooth.gaussian":"Ga","derivative.savgol":"Dv","normalize.max":"Nm","normalize.minmax":"Mm","normalize.at":"Nx","normalize.area":"Na","normalize.vector":"Nv","normalize.snv":"Sv","peaks.find":"Pk","peaks.shoulders":"Sh","peaks.ratio":"Ra","integrate.area":"In","optical.absorption_onset":"On","optical.kubelka_munk":"Km","optical.tauc":"Tc","optical.tauc_plot":"Tp","optical.tauc_baseline_corrected":"Tb","optical.urbach":"Ub","xrd.d_spacing":"Bg","xrd.instrument":"Cg","xrd.scherrer":"Sr","xrd.williamson_hall":"Wi","xrd.anatase_rutile":"Ph","xps.atomic_percent":"Ap","echem.cv_peaks":"Ec","echem.scan_rate":"Vr","echem.tafel":"Tf","echem.cottrell":"Ct","echem.koutecky_levich":"Kl","echem.eis_fit":"Eq","fit.trend":"Tr","fit.deconvolve":"Dc","fit.convolve":"Cv","fit.sticks":"Sk","noise.estimate":"Ns","series.subtract":"Su","series.stack":"Sa","series.mean":"Mn","series.track_maximum":"Tm","series.isosbestic":"Is","series.svd":"Sd","series.align":"Ag","series.mcr_als":"Mc","series.global_fit":"Gf","kinetics.conversion":"Cn","kinetics.pseudo_first_order":"K1","kinetics.pseudo_second_order":"K2","kinetics.zero_order":"K0","kinetics.langmuir_hinshelwood":"Lh","kinetics.compare":"Cp","kinetics.apparent_quantum_yield":"Aq","fluorescence.stern_volmer":"Qn","fluorescence.quantum_yield":"Qy","fluorescence.thermal_quenching":"Tq","titration.binding":"Kb","titration.job":"Jb","calibration.linear":"Cl","calibration.weighted":"Cw","calibration.figures_of_merit":"Fm","calibration.quadratic":"Cq","calibration.inverse":"Ci","calibration.cls":"Cs"};

test('the symbols of version 1 are frozen, and every symbol is one operation', () => {
  for (const [id, sym] of Object.entries(FROZEN_V1)) assert.equal(SYMBOLS[id], sym, `${id} must keep ${sym}`);
  const seen = new Map();
  for (const [id, sym] of Object.entries(SYMBOLS)) {
    assert.ok(!seen.has(sym), `${sym}: ${seen.get(sym)} and ${id}`);
    assert.match(sym, /^[A-Za-z][A-Za-z0-9]+$/, `${id}: a symbol is letters and digits`);
    seen.set(sym, id);
  }
  // A retired operation's symbol is not given to another.
  for (const [id, sym] of Object.entries(FROZEN_V1)) assert.ok(!Object.entries(SYMBOLS).some(([o, s]) => s === sym && o !== id));
});

const dir = new URL('../../examples/recipes/', import.meta.url);
const recipes = readdirSync(dir, { recursive: true }).filter((n) => n.endsWith('.yaml'));
const resolved = (step) => resolveParams(getOperation(step.type), Object.fromEntries(Object.entries(step).filter(([k]) => !['type', 'enabled'].includes(k)))).params;

test('every example recipe: to a link and back, the same analysis', () => {
  assert.ok(recipes.length >= 68);
  for (const f of recipes) {
    const config = parseYAML(readFileSync(new URL(f, dir), 'utf8'));
    const { text } = toCompact(config);
    assert.ok(text, f);
    assert.doesNotMatch(text, /[\s#&?"<>{}|\\^`]/, `${f}: only characters a link keeps`);
    const back = fromCompact(text);
    assert.deepEqual(back.problems, [], f);
    assert.deepEqual(validateRecipe(back.config), [], `${f}: a valid recipe`);
    assert.deepEqual(back.config.data || {}, config.data || {}, `${f}: data`);
    assert.equal(back.config.times, config.times === 'header' ? 'header' : undefined, `${f}: times`);
    if (back.config.columns) assert.deepEqual(back.config.columns, config.columns, `${f}: columns`);
    assert.deepEqual(back.config.pipeline?.map((s) => [s.type, resolved(s), s.enabled !== false]) || [],
      (config.pipeline || []).map((s) => [s.type, resolved(s), s.enabled !== false]), `${f}: steps`);
  }
});

test('what a link looks like, and what it leaves to the YAML', () => {
  const drs = parseYAML(readFileSync(new URL('en/drs_band_gap_tauc.yaml', dir), 'utf8'));
  assert.equal(toCompact(drs).text, '1;x=nm;y=reflectance_pct;Rf;Km;Tb,transition=indirect');
  const xps = parseYAML(readFileSync(new URL('en/xps_ti2p_real.yaml', dir), 'utf8'));
  const x = toCompact(xps);
  assert.equal(x.text, '1;x=eV;y=intensity;c=_1;Dc,profile=pseudo_voigt,centers=458.8,doublet_split=5.7,doublet_width=free,baseline=shirley,domain=native,range=450_472');
  assert.deepEqual(x.left, ['expect', 'axis']);
  assert.equal(fromCompact(x.text).config.pipeline[0].profile, 'pseudo_voigt', 'an enum with _ stays one word');
  assert.deepEqual(fromCompact(x.text).config.pipeline[0].range, [450, 472]);
  // Texts with any character; a step that is off; numbers small and large.
  const odd = { data: { conc_unit: 'mg/L' }, pipeline: [{ type: 'kinetics.compare', reference: 'P25 (a_b), 1;2', groups: ['a_1', 'b c'] }, { type: 'baseline.offset', at: -0.6, enabled: false }, { type: 'smooth.whittaker', lambda: 1e21 }] };
  const t = toCompact(odd).text;
  assert.match(t, /conc_unit=mg\/L/);
  assert.match(t, /Bo,at=-0\.6,enabled=no/);
  assert.match(t, /lambda=1e21/);
  const back = fromCompact(t).config;
  assert.equal(back.pipeline[0].reference, 'P25 (a_b), 1;2');
  assert.deepEqual(back.pipeline[0].groups, ['a_1', 'b c']);
  assert.equal(back.pipeline[1].enabled, false);
  assert.equal(back.pipeline[2].lambda, 1e21);
});

test('an operation by its id works too; an unknown one, a newer version and a link are said', () => {
  assert.deepEqual(fromCompact('1;optical.tauc,transition=direct').config.pipeline, [{ type: 'optical.tauc', transition: 'direct' }]);
  assert.equal(linkSymbol('optical.tauc'), 'Tc');
  assert.deepEqual(fromCompact('1;Zz;Tc').problems, [{ code: 'COMPACT_UNKNOWN_OPERATION', params: { symbol: 'Zz' } }]);
  assert.equal(fromCompact('2;Tc').problems[0].code, 'COMPACT_NEWER');
  assert.equal(fromCompact('hello').problems[0].code, 'COMPACT_NOT_ONE');
  const link = compactLink('https://ecast-foundry.github.io/Vispectra/#doi=x', { pipeline: [{ type: 'smooth.savgol', window: 15 }] });
  assert.equal(link, 'https://ecast-foundry.github.io/Vispectra/#r=1;Sg,window=15');
  assert.deepEqual(parseLink(new URL(link).hash), { recipe: '1;Sg,window=15' });
  // A table as a parameter cannot go in a link.
  assert.equal(toCompact({ pipeline: [{ type: 'baseline.spline', anchors: [[1, 2], [3, 4]] }] }).text, null);
});
