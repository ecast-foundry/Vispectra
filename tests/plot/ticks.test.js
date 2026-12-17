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
  assert.equal(titleWithFactor('Current (A)', -3, 'slash'), 'Current / 10^{−3} A');
  assert.equal(titleWithFactor('E / V', -3, 'slash'), 'E / 10^{−3} V');
  assert.equal(titleWithFactor('Absorbance', -3, 'slash'), 'Absorbance / 10^{−3}');
});

test('a log axis labels its decades and its corner', async () => {
  const { logAxisTicks, suggestLog } = await import('../../src/plot/ticks.js');
  // |Z| from 20 to 1440 Ω: the start goes down to 10, the top keeps 1440.
  const a = logAxisTicks({ min: Math.log10(20), max: Math.log10(1440), length: 120, axis: 'y', fontPx: 10 });
  assert.equal(a.min, 1);
  assert.ok(Math.abs(a.max - Math.log10(1440)) < 1e-12);
  assert.ok(a.labelled.includes(1));
  // 1440 would touch 10³: the decade keeps its number.
  assert.ok(a.labelled.includes(3) || a.labelled.includes(a.max));
  // 0.01 Hz to 1 MHz on X: every decade fits on a wide axis, one in two on a narrow one.
  const w = (t) => (Math.abs(t - Math.round(t)) < 1e-9 ? 22 : 30);
  const wide = logAxisTicks({ min: -2, max: 6, length: 700, axis: 'x', fontPx: 10, measure: w });
  assert.equal(wide.labelled.length, 9);
  const narrow = logAxisTicks({ min: -2, max: 6, length: 200, axis: 'x', fontPx: 10, measure: w });
  assert.ok(narrow.every > 1);
  assert.ok(narrow.labelled.includes(-2));
  // Random log axes: the start is always labelled, no two numbers touch.
  for (let k = 0; k < 2000; k++) {
    const lo = -6 + Math.random() * 10, hi = lo + 0.05 + Math.random() * 9, len = 30 + Math.random() * 800;
    const axis = Math.random() < 0.5 ? 'x' : 'y';
    const r = logAxisTicks({ min: lo, max: hi, length: len, axis, fontPx: 10, measure: w, auto: Math.random() < 0.5 });
    assert.ok(Math.abs(r.labelled[0] - r.min) < 1e-9, `corner ${lo} ${hi}`);
    const s = [...r.labelled].sort((a, b) => a - b);
    for (let i = 1; i < s.length; i++) {
      const gapPx = ((s[i] - s[i - 1]) / (r.max - r.min)) * len;
      const need = axis === 'x' ? (w(s[i]) + w(s[i - 1])) / 2 + 10 : 10 + 5;
      assert.ok(gapPx >= need - 1e-6, `touch ${lo} ${hi} ${len} ${axis}`);
    }
  }
  // An impedance scan is spread over decades; a linear 1…1000 is not.
  assert.deepEqual(suggestLog(Array.from({ length: 81 }, (_, i) => 10 ** (-2 + i / 10))), { decades: 8 });
  assert.equal(suggestLog(Array.from({ length: 1000 }, (_, i) => i + 1)), null);
  assert.equal(suggestLog([-1, 1, 10, 100, 1000, 10000]), null);
});

test('decimals by hand: written with them, measured with them', () => {
  const w = (v, d) => v.toFixed(d).length * 6;
  const auto = axisTicks({ min: 0, max: 10, length: 300, axis: 'x', fontPx: 10, measure: w });
  const two = axisTicks({ min: 0, max: 10, length: 300, axis: 'x', fontPx: 10, measure: w, decimals: 3 });
  assert.equal(two.decimals, 3);
  // Wider numbers: no more of them, and still none touching.
  assert.ok(two.labelled.length <= auto.labelled.length);
  assert.equal(labelsTouch(two.labelled, two.min, two.max, { axis: 'x', length: 300, fontPx: 10, measure: w, decimals: 3 }), false);
  const saved = { ...state.axisConfig.y };
  try {
    Object.assign(state.axisConfig.y, { decimals: 2, labelPad: 4, factorForm: 'slash' });
    const config = JSON.parse(JSON.stringify(stateToConfig(state)));
    assert.deepEqual(validateRecipe(config), []);
    const y = configToStatePatch(config).axisConfig.y;
    assert.equal(y.decimals, 2);
    assert.equal(y.labelPad, 4);
    assert.equal(y.factorForm, 'slash');
  } finally { state.axisConfig.y = saved; }
});

test('log axes: 2 and 5 between the decades of a short axis when they fit, the decades then plain', async () => {
  const { logAxisTicks } = await import('../../src/plot/ticks.js');
  const w = (t, plain = false) => {
    const decade = !plain && Math.abs(t - Math.round(t)) < 1e-9;
    return (decade ? 3 : String(Number((10 ** t).toPrecision(3))).length) * 6;
  };
  const vals = (r) => r.labelled.map((v) => Number((10 ** v).toPrecision(3)));
  const wide = logAxisTicks({ min: 0, max: 2, length: 300, axis: 'x', fontPx: 10, measure: w });
  assert.deepEqual(vals(wide), [1, 2, 5, 10, 20, 50, 100]);
  assert.ok(wide.plain);
  assert.ok(!wide.minorTicks.some((v) => Math.abs(v - Math.log10(2)) < 1e-9), 'a labelled 2 is no minor tick');
  // Less room: 3 alone (1, 3, 10, 30, 100), or the decades only.
  assert.deepEqual(vals(logAxisTicks({ min: 0, max: 2, length: 120, axis: 'x', fontPx: 10, measure: w })), [1, 3, 10, 30, 100]);
  const tight = logAxisTicks({ min: 0, max: 2, length: 60, axis: 'x', fontPx: 10, measure: w });
  assert.deepEqual(vals(tight), [1, 10, 100]);
  assert.ok(!tight.plain);
  // Under one decade: 2, 3, 5 first.
  assert.deepEqual(vals(logAxisTicks({ min: Math.log10(15), max: Math.log10(90), length: 300, axis: 'x', fontPx: 10, measure: w, auto: false })), [15, 20, 30, 50, 90]);
  // Many decades, or asked not to: decades only, written as powers.
  const many = logAxisTicks({ min: -2, max: 6, length: 700, axis: 'x', fontPx: 10, measure: w });
  assert.deepEqual(many.between, []);
  assert.ok(!many.plain);
  assert.deepEqual(vals(logAxisTicks({ min: 0, max: 2, length: 300, axis: 'x', fontPx: 10, measure: w, between: 'none' })), [1, 10, 100]);
  // Never touching, on random short axes.
  for (let k = 0; k < 2000; k++) {
    const lo = Math.random() * 6 - 3, hi = lo + 0.3 + Math.random() * 2.7, len = 80 + Math.random() * 500, axis = Math.random() < 0.5 ? 'x' : 'y';
    const r = logAxisTicks({ min: lo, max: hi, length: len, axis, fontPx: 10, measure: w, auto: Math.random() < 0.5 });
    const pos = (v) => ((v - r.min) / (r.max - r.min)) * len;
    const s = [...r.labelled].sort((a, b) => a - b);
    for (let i = 1; i < s.length; i++) {
      const need = axis === 'x' ? (w(s[i - 1], r.plain) + w(s[i], r.plain)) / 2 + 10 : 10 + 5;
      assert.ok(pos(s[i]) - pos(s[i - 1]) >= need - 1e-6, `${lo} ${hi} ${len} ${axis}: ${s.join(', ')}`);
    }
  }
});
