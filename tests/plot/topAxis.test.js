// A second X scale on the top axis (plot/topAxis.js): round numbers of the
// other unit, placed where they fall on the bottom one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/science/index.js';
import { topAxisPlan, topTicks, niceTicks, resolveTopAxis } from '../../src/plot/topAxis.js';
import { figureSVG } from '../../src/plot/headless.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';
import { configToStatePatch } from '../../src/services/config.js';

test('top axis: conversions between nm, eV and cm⁻¹', () => {
  const ev = topAxisPlan({ unit: 'eV' }, 'nm');
  assert.ok(Math.abs(ev.f(500) - 2.47968) < 1e-4);
  assert.ok(Math.abs(ev.g(ev.f(377)) - 377) < 1e-9);
  const wn = topAxisPlan({ unit: 'cm-1' }, 'nm');
  assert.equal(wn.f(500), 20000);
  assert.ok(Math.abs(topAxisPlan({ unit: 'cm-1' }, 'eV').f(1) - 8065.54) < 0.01);
  assert.equal(topAxisPlan({ unit: 'eV' }, 'eV'), null, 'the same unit');
  assert.equal(topAxisPlan({ unit: 'eV' }, 'deg2theta'), null, 'no conversion');
  assert.equal(topAxisPlan({ unit: 'eV' }, 'unknown'), null);
  assert.equal(resolveTopAxis({ unit: 'none' }), null);
  assert.deepEqual(resolveTopAxis('eV'), { unit: 'eV', label: '' });
});

test('top axis: round values, at their place on the bottom scale', () => {
  assert.deepEqual(niceTicks(1.5, 4.2, 6), { values: [1.5, 2, 2.5, 3, 3.5, 4], decimals: 1 });
  assert.deepEqual(niceTicks(1.5, 4.2, 3), { values: [2, 3, 4], decimals: 0 });
  assert.deepEqual(niceTicks(0.1, 1.1, 4).values, [0.25, 0.5, 0.75, 1]);
  const { ticks, decimals } = topTicks(topAxisPlan({ unit: 'eV' }, 'nm'), 300, 800, { length: 400 });
  assert.equal(decimals, 0);
  assert.deepEqual(ticks.map((t) => t.value), [2, 3, 4]);
  for (const t of ticks) assert.ok(t.x >= 300 && t.x <= 800 && Math.abs(1239.841984 / t.x - t.value) < 1e-9);
  // Not evenly spaced in nm: E = hc/λ.
  assert.ok(ticks[0].x - ticks[1].x > ticks[1].x - ticks[2].x);
  assert.deepEqual(topTicks(topAxisPlan({ unit: 'eV' }, 'nm'), -5, 0).ticks, []);
});

test('top axis: in a recipe and in the figure', () => {
  assert.deepEqual(validateRecipe({ vispectra: 1, recipe: { name: 'x' }, graph: { topAxis: { unit: 'eV', label: 'E (eV)' } } }), []);
  assert.notDeepEqual(validateRecipe({ vispectra: 1, recipe: { name: 'x' }, graph: { topAxis: { unit: 'K' } } }), []);
  assert.deepEqual(configToStatePatch({ graph: { topAxis: { unit: 'eV' } } }).graphConfig.topAxis, { unit: 'eV', label: '' });
  const x = Array.from({ length: 51 }, (_, i) => 300 + i * 10);
  const cols = [x, x.map((v) => 1 / (1 + Math.exp((v - 420) / 12)))];
  const draw = (topAxis, xUnit) => figureSVG({ columns: cols, xIndex: 0, yIndices: [1], labels: { 1: 'TiO2' }, units: { xUnit, yQuantity: 'absorbance' }, patch: { graphConfig: { topAxis } } }).svg;
  const on = draw({ unit: 'eV', label: 'E_{ph} (eV)' }, 'nm');
  assert.match(on, />3\.0</);
  assert.match(on, /<tspan[^>]*baseline-shift[^>]*>ph<\/tspan>/);
  const off = draw({ unit: 'eV' }, 'unknown');
  assert.doesNotMatch(off, />3\.0</, 'no top scale without the X unit');
});
