// Colour by a value (plot/colormap.js): the scale runs over the curves'
// own values, smallest to largest, on a sequential map that stays visible
// on white; it round-trips through the YAML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorScale, resolveColorBy, mapColor, scaleSwatch } from '../../src/plot/colormap.js';
import { configToStatePatch } from '../../src/services/config.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';

const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

test('a scale over the curves drawn: ends at the smallest and largest value, in order', () => {
  const s = colorScale({ by: 'time' }, [{ time: 30 }, { time: 0 }, { time: 10 }, { conc: 5 }]);
  assert.equal(s.min, 0); assert.equal(s.max, 30);
  assert.equal(s.color(0), '#440154', 'viridis starts dark');
  assert.equal(s.color(null), null, 'no value: no colour from the scale');
  // Lighter as the value grows (viridis), and the reverse when asked.
  assert.ok(lum(s.color(0)) < lum(s.color(10)) && lum(s.color(10)) < lum(s.color(30)));
  const r = colorScale({ by: 'time', reverse: true }, [{ time: 0 }, { time: 30 }]);
  assert.ok(lum(r.color(0)) > lum(r.color(30)));
});

test('off, or fewer than two values: no scale', () => {
  assert.equal(colorScale(undefined, [{ time: 1 }, { time: 2 }]), null);
  assert.equal(colorScale({ by: 'none' }, [{ time: 1 }, { time: 2 }]), null);
  assert.equal(colorScale({ by: 'temp' }, [{ time: 1 }, { temp: 300 }]), null);
  assert.deepEqual(resolveColorBy('conc'), { by: 'conc', map: 'viridis', reverse: false });
  assert.equal(resolveColorBy({ by: 'rainbow' }), null);
});

test('every map stops before it is too pale for a line on white', () => {
  for (const map of ['viridis', 'cividis', 'grey']) {
    const s = colorScale({ by: 'conc', map }, [{ conc: 0 }, { conc: 1 }]);
    const palest = Math.max(lum(s.color(0)), lum(s.color(1)));
    assert.ok(1.05 / (palest + 0.05) >= 1.7, `${map}: ${s.color(1)}`);
    assert.equal(scaleSwatch(s, 12).length, 12);
  }
  assert.equal(mapColor('grey', 0), '#000000');
});

test('graph.colorBy in a recipe and a config', () => {
  assert.deepEqual(validateRecipe({ vispectra: 1, recipe: { name: 'x' }, graph: { colorBy: { by: 'time', map: 'cividis' } } }), []);
  assert.deepEqual(configToStatePatch({ graph: { colorBy: { by: 'temp', reverse: true } } }).graphConfig.colorBy, { by: 'temp', map: 'viridis', reverse: true });
  assert.deepEqual(configToStatePatch({ graph: { colorBy: { by: 'none' } } }).graphConfig.colorBy, { by: 'none' });
});
