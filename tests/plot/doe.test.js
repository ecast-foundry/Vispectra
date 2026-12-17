// Figures of a designed experiment (plot/doe.js), the design: section in
// a recipe run (services/run.js), and the panel's suggestions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../src/science/index.js';
import { parseRunTable } from '../../src/science/doe/table.js';
import { analyzeDesign } from '../../src/science/doe/index.js';
import { figuresFor, resolveDoeFigure, DOE_FIGURES, normalQuantile } from '../../src/plot/doe.js';
import { doeFigureSVG } from '../../src/plot/headless.js';
import { configToStatePatch, stateToConfig } from '../../src/services/config.js';
import { state } from '../../src/plot/state.js';
import { suggestRoles, codedRange } from '../../src/ui/doePanel.js';
import { runRecipes } from '../../src/services/run.js';
import { measureSvg } from '../../src/plot/checks.js';

const ex = (f) => fs.readFileSync(new URL(`../../examples/doe/${f}`, import.meta.url), 'utf8');
const CCD = { factors: { Temperature: [400, 600], Time: [1, 5] }, responses: { Eg: { goal: 'minimize', low: 2.95, high: 3.1 }, k: { goal: 'maximize' } }, model: 'quadratic' };
const MIX = { components: { TiO2: [0.6, 1], N: [0, 0.2], C: [0, 0.2] }, total: 1, responses: { Eg: { goal: 'minimize', low: 2.95, high: 3.1 }, k: { goal: 'maximize' } }, model: 'scheffe_quadratic' };
const SCR = { factors: { Catalyst: [0.5, 1.5], pH: [4, 9], H2O2: [0, 10], Lamp: ['Vis', 'UV'] }, responses: ['Degradation'], model: 'interactions' };

test('the examples recover the models they were made with', () => {
  const a = analyzeDesign(CCD, parseRunTable(ex('synthesis_ccd.csv')));
  const eg = Object.fromEntries(a.fits[0].fit.coefficients.map((c) => [c.term, c.estimate]));
  for (const [k, v] of Object.entries({ Temperature: -0.08, Time: 0.03, 'Temperature·Time': 0.04, 'Temperature²': 0.06 })) assert.ok(Math.abs(eg[k] - v) < 0.01, `${k} ${eg[k]}`);
  const m = analyzeDesign(MIX, parseRunTable(ex('doping_mixture.csv')));
  const b = Object.fromEntries(m.fits[0].fit.coefficients.map((c) => [c.term, c.estimate]));
  assert.ok(Math.abs(b.TiO2 - 3.2) < 0.03 && Math.abs(b['TiO2·N'] + 0.3) < 0.12, JSON.stringify(b));
  // The best blend stays within the bounds.
  assert.ok(m.best.real.every((v, i) => v >= [0.6, 0, 0][i] - 1e-9 && v <= [1, 0.2, 0.2][i] + 1e-9), JSON.stringify(m.best.real));
  const s = analyzeDesign(SCR, parseRunTable(ex('screening_2k.csv')));
  const lamp = s.fits[0].fit.coefficients.find((c) => c.term === 'Lamp');
  assert.ok(Math.abs(lamp.estimate - 11) < 1, 'UV coded +1: the lamp effect');
  assert.ok(s.fits[0].effects, 'a two-level design has effects');
});

test('every figure that fits a design draws, with its parts, at the frame size', () => {
  const MP = { components: { TiO2: [0, 1], ZnO: [0, 1], C3N4: [0, 1] }, total: 1, factors: { 'Calcination (°C)': [400, 500], pH: [5, 9] }, responses: { 'k (1/min)': { goal: 'maximize', low: 0.03, high: 0.05 } }, model: 'scheffe_quadratic', process_model: 'interactions' };
  const cases = [[CCD, 'synthesis_ccd.csv'], [MIX, 'doping_mixture.csv'], [SCR, 'screening_2k.csv'], [MP, 'blend_process.csv']];
  for (const [spec, file] of cases) {
    const a = analyzeDesign(spec, parseRunTable(ex(file)));
    for (const kind of figuresFor(a)) {
      assert.ok(DOE_FIGURES.includes(kind));
      const f = doeFigureSVG({ analysis: a, patch: configToStatePatch({ graph: { template: 'single_column' } }), figure: { kind } });
      assert.ok(f && f.kind === kind, `${file} ${kind}`);
      assert.ok(f.svg.length < 200_000, `${file} ${kind}: ${f.svg.length} bytes`);
      assert.ok(Math.abs(f.width - 321) < 4, `${kind} width ${f.width}`);
      if (['contour', 'ternary'].includes(kind)) assert.match(f.svg, /class="doe-bands"[\s\S]*class="color-bar"/);
      if (kind === 'surface3d') assert.match(f.svg, /class="doe-surface"/);
      if (kind === 'overlay') assert.match(f.svg, /class="doe-window"/);
      // Its text is measured as any figure is (plot/checks.js).
      const m = measureSvg(f.svg);
      assert.ok(m.texts.length > 0);
    }
  }
  assert.ok(Math.abs(normalQuantile(0.975) - 1.959964) < 1e-5);
});

test('the figure section: defaults, a mixture three axes, angles kept in range', () => {
  const a = analyzeDesign(MIX, parseRunTable(ex('doping_mixture.csv')));
  const f = resolveDoeFigure({}, a);
  assert.equal(f.kind, 'ternary');
  assert.deepEqual(f.axes, ['TiO2', 'N', 'C']);
  const g = resolveDoeFigure({ kind: 'surface3d', azimuth: 400, elevation: 120, response: 'k' }, a);
  assert.equal(g.azimuth, 40);
  assert.equal(g.elevation, 85);
  assert.equal(g.fit.response.name, 'k');
  assert.equal(resolveDoeFigure({ kind: 'contour' }, a).kind, 'ternary', 'a contour map is for factors');
});

test('a recipe with design: runs on a table of runs: numbers, results and figure', async () => {
  const text = fs.readFileSync(new URL('../../examples/recipes/en/doe_screening.yaml', import.meta.url), 'utf8');
  const body = ex('screening_2k.csv');
  const file = { name: 'screening_2k.csv', path: 'screening_2k.csv', size: body.length, text: async () => body, arrayBuffer: async () => new TextEncoder().encode(body).buffer };
  const { compile } = await import('../../src/main.js');
  const run = await runRecipes({ recipes: [{ id: 'r', text }], files: [file], compile, doeFigure: (args) => doeFigureSVG(args) });
  const out = run.files[0];
  assert.equal(out.status, 'ok', JSON.stringify(out.notes));
  assert.equal(out.design.model, 'interactions');
  const r = out.design.responses[0];
  assert.ok(r.r2 > 0.99);
  assert.ok(r.dropped.length >= 2, 'terms above p = 0.1 dropped');
  assert.ok(out.tidy.some((row) => row.field === 'Degradation.Lamp' && Number.isFinite(row.stderr)));
  assert.equal(out.figure.kind, 'pareto');
  assert.ok(out.figure.checks);
});

test('the panel: roles suggested, the factorial levels of a composite, the section saved with the figure', () => {
  assert.deepEqual(suggestRoles(parseRunTable(ex('doping_mixture.csv'))), { TiO2: 'component', N: 'component', C: 'component', 'Eg (eV)': 'response', 'k (1/min)': 'response' });
  const roles = suggestRoles(parseRunTable(ex('screening_2k.csv')));
  assert.equal(roles.Lamp, 'factor');
  assert.equal(roles['Degradation (%)'], 'response');
  // A mixture and its process conditions: both found.
  assert.deepEqual(suggestRoles(parseRunTable(ex('blend_process.csv'))), { TiO2: 'component', ZnO: 'component', C3N4: 'component', 'Calcination (°C)': 'factor', pH: 'factor', 'k (1/min)': 'response' });
  assert.equal(roles.Run, undefined);
  assert.deepEqual(codedRange([358.6, 400, 400, 500, 500, 600, 600, 641.4]), [400, 600]);
  assert.deepEqual(codedRange([1, 3, 5]), [1, 5]);
  const saved = state.doe;
  state.doe = { active: true, spec: { ...MIX, figure: { kind: 'surface3d', azimuth: 50 } } };
  assert.deepEqual(stateToConfig(state).design.figure, { kind: 'surface3d', azimuth: 50 });
  state.doe = saved;
});

test('a response filled from the spectra of the same run, with where each value came from', async () => {
  const { fillFromResults } = await import('../../src/services/run.js');
  const { resolveDesignSpec } = await import('../../src/science/doe/table.js');
  const tab = { names: ['Run', 'File', 'Load'], columns: [[1, 2, 3], ['a.csv', 'b.csv', 'c.csv'], [1, 2, 3]] };
  const tidy = [
    { file: 'a.csv', field: 'band_gap.Eg', value: 3.1, stderr: 0.01, step: 2 },
    { file: 'dir/b.csv', field: 'band_gap.Eg', value: 3.0, stderr: 0.02, step: 2 },
    { file: 'c.csv', field: 'other', value: 9 },
  ];
  const filled = fillFromResults(resolveDesignSpec({ factors: ['Load'], responses: { Eg: { from: 'Eg' } } }), tab, tidy);
  assert.deepEqual(tab.names, ['Run', 'File', 'Load', 'Eg']);
  assert.deepEqual(tab.columns[3], [3.1, 3.0, null]);
  assert.deepEqual(filled.map((f) => [f.run, f.file, f.field, f.stderr]), [[1, 'a.csv', 'band_gap.Eg', 0.01], [2, 'dir/b.csv', 'band_gap.Eg', 0.02]]);
});
