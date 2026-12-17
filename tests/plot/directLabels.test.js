// Direct labels (legend position "direct"): each series' name at the end
// of its curve, spread so that none overlaps, in a colour readable as text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/science/index.js';
import { spreadLabels, textShade } from '../../src/plot/renderer.js';
import { figureSVG } from '../../src/plot/headless.js';

test('direct labels: spread apart, kept inside, in order', () => {
  const out = spreadLabels([{ target: 100 }, { target: 101 }, { target: 300 }, { target: 99 }], 10, 0, 400);
  const ys = out.map((d) => d.y);
  assert.deepEqual(out.map((d) => d.target), [99, 100, 101, 300]);
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 10 - 1e-9);
  assert.equal(ys[3], 300); // far ones stay at their curve
  // Crowded at the bottom: pushed up, not out of the plot.
  const low = spreadLabels([{ target: 398 }, { target: 399 }, { target: 400 }], 10, 0, 400).map((d) => d.y);
  assert.deepEqual(low, [380, 390, 400]);
});

test('direct labels: a pale colour is darkened for text, a dark one kept', () => {
  assert.equal(textShade('#0072B2'), '#0072B2');
  const pale = textShade('#89d447');
  const lum = (h) => { const l = [1, 3, 5].map((i) => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
  assert.ok(1.05 / (lum(pale) + 0.05) >= 3, pale);
});

test('direct labels: drawn in the figure instead of a legend box', () => {
  const x = Array.from({ length: 50 }, (_, i) => 400 + i * 4);
  const cols = [x, x.map((v) => 1 / (1 + Math.exp((v - 450) / 10))), x.map((v) => 0.5 + v / 2000)];
  const { svg } = figureSVG({ columns: cols, xIndex: 0, yIndices: [1, 2], labels: { 1: 'TiO2', 2: 'Ref' }, patch: { graphConfig: { legend: { show: true, position: 'direct' } } } });
  const block = svg.match(/<g class="direct-labels">([\s\S]*?)<\/g>/);
  assert.ok(block, 'labels drawn');
  assert.match(block[1], />TiO2</);
  assert.match(block[1], />Ref</);
  assert.doesNotMatch(svg, /data-legend-col/, 'no legend box');
});
