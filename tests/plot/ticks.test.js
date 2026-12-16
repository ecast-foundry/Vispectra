// The numbers of an axis (plot/ticks.js): round, never touching, and the
// corner always labelled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axisTicks, thinLabels, labelsTouch, decimalsFor, extended } from '../../src/plot/ticks.js';
import { stateToConfig, configToStatePatch } from '../../src/services/config.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';
import { state } from '../../src/plot/state.js';

const measure = (v, d) => v.toFixed(d).length * 7;   // ~12 px digits
const opts = (axis, length) => ({ axis, length, fontPx: 12, measure });

test('round numbers on multiples of the step, and the corner labelled', () => {
  const fl = axisTicks({ min: 440, max: 850, length: 600, measure });
  assert.deepEqual([fl.min, fl.max, fl.step], [400, 850, 50]);
  assert.deepEqual(fl.labelled.slice(0, 3), [400, 450, 500]);
  const y = axisTicks({ min: 0, max: 6.14, length: 400, axis: 'y', measure });
  assert.deepEqual([y.min, y.max, y.step], [0, 7, 1]);
  assert.equal(y.decimals, 0);
  const ftir = axisTicks({ min: 399.2, max: 4000.6, length: 600, measure });
  assert.equal(ftir.labelled[0], 400);        // within 2 px of the end: it stands for it
  assert.equal(ftir.labelled.at(-1), 4000);
});

test('an X axis is widened by at most a tenth of its range; past that it keeps its limits and labels its ends', () => {
  const x = axisTicks({ min: 3.7, max: 127, length: 600, measure });
  assert.ok(3.7 - x.min <= 0.1 * 123.3 + 1e-9 && x.max - 127 <= 0.1 * 123.3 + 1e-9);
  const zoom = axisTicks({ min: 437.3, max: 612.9, length: 600, measure, auto: false });
  assert.equal(zoom.min, 437.3);
  assert.equal(zoom.labelled[0], 437.3);
  assert.equal(zoom.labelled.at(-1), 612.9);
  assert.ok(zoom.labelled.includes(500));
  const data = axisTicks({ min: 440, max: 850, length: 600, measure, limits: 'data' });
  assert.deepEqual([data.min, data.max], [440, 850]);
});

test('on 600 random axes, no two numbers touch and both ends carry one', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 600; i++) {
    const scale = 10 ** Math.floor(rnd() * 12 - 6);
    const a = (rnd() * 2 - 1) * 100 * scale, span = (0.001 + rnd() * 50) * scale;
    const axis = rnd() < 0.5 ? 'x' : 'y';
    const length = 60 + rnd() * 900;
    const r = axisTicks({ min: a, max: a + span, length, axis, measure, auto: rnd() < 0.7, limits: rnd() < 0.2 ? 'data' : 'loose' });
    const label = `${a} … ${a + span} on ${axis} ${length | 0} px`;
    assert.ok(!labelsTouch(r.labelled, r.min, r.max, { ...opts(axis, length), decimals: r.decimals }), `touch: ${label} → ${r.labelled}`);
    const px = (v) => ((v - r.min) / (r.max - r.min)) * length;
    assert.ok(px(Math.min(...r.labelled)) <= 2.01, `start: ${label} → ${r.labelled}`);
    // Only on an axis too short for both ends does the far end go without.
    if (r.labelled.length > 1) assert.ok(length - px(Math.max(...r.labelled)) <= 2.01, `end: ${label} → ${r.labelled}`);
  }
});

test('ticks placed by the user stay; their numbers are thinned on round multiples, ends kept', () => {
  const ticks = [];
  for (let v = 440; v <= 850; v += 5) ticks.push(v);
  const o = { ...opts('x', 900), decimals: 0 };
  assert.ok(labelsTouch(ticks, 440, 850, o));
  const t = thinLabels(ticks, 440, 850, o);
  assert.equal(t.every, 4);
  assert.equal(t.labelled[0], 440);
  assert.equal(t.labelled.at(-1), 850);
  assert.ok(t.labelled.slice(1, -1).every((v) => v % 20 === 0));
  assert.ok(!labelsTouch(t.labelled, 440, 850, o));
  assert.deepEqual(thinLabels([0, 50, 100], 0, 100, o), { labelled: [0, 50, 100], every: 1 });
});

test('decimals: the fewest that write every number exactly', () => {
  assert.equal(decimalsFor([0, 1, 2]), 0);
  assert.equal(decimalsFor([0, 0.25, 0.5]), 2);
  assert.equal(decimalsFor([1.2, 1.202]), 3);
  assert.equal(extended(5, 5), null);
});

test('a config keeps the axis settings, and the schema knows them', () => {
  const saved = { ...state.axisConfig.x };
  try {
    Object.assign(state.axisConfig.x, { limits: 'data', maxTicks: 6, labelGap: 8 });
    const config = JSON.parse(JSON.stringify(stateToConfig(state)));
    assert.deepEqual(validateRecipe(config), []);
    const x = configToStatePatch(config).axisConfig.x;
    assert.deepEqual([x.limits, x.maxTicks, x.labelGap], ['data', 6, 8]);
    assert.ok(validateRecipe({ axis: { y: { limits: 'tight' } } }).length === 1);
  } finally { state.axisConfig.x = saved; }
});

test('a common factor only for numbers of 10 000 or more, or under 0.01', async () => {
  const { commonPower } = await import('../../src/plot/ticks.js');
  assert.equal(commonPower([0, 25000]), 4);
  assert.equal(commonPower([0, 9999]), 0);
  assert.equal(commonPower([0, 10000]), 4);
  assert.equal(commonPower([0, 0.0037]), -3);
  assert.equal(commonPower([0, 0.01]), 0);
  assert.equal(commonPower([-1.2e6, 3e5]), 6);
  assert.equal(commonPower([0, 0]), 0);
  assert.equal(commonPower([1000, 1e3]), 0);
});

test('the factor joins the unit of a title', async () => {
  const { titleWithFactor } = await import('../../src/plot/ticks.js');
  assert.equal(titleWithFactor('Current (A)', -3), 'Current (×10^{−3} A)');
  assert.equal(titleWithFactor('Intensity [counts]', 4), 'Intensity [×10^{4} counts]');
  assert.equal(titleWithFactor('Absorbance', -3), 'Absorbance (×10^{−3})');
  assert.equal(titleWithFactor('f(x)', 4), 'f(x) (×10^{4})');
  assert.equal(titleWithFactor('', 4), '(×10^{4})');
});
