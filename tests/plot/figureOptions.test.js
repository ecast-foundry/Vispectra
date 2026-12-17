// The figure's finer options: line patterns with each colour, the error as
// a band, a colour bar with ticks, a broken X axis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/science/index.js';
import { state, defaultStyleFor, drawnStyle, dashArrayOf } from '../../src/plot/state.js';
import { figureSVG } from '../../src/plot/headless.js';
import { errorColumns } from '../../src/plot/plotTable.js';
import { resolveBreaks, brokenScale, gapAtBreaks } from '../../src/plot/breaks.js';
import { barTicks } from '../../src/plot/colorBar.js';
import { configToStatePatch, stateToConfig } from '../../src/services/config.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';
import { readBreaks, writeBreaks } from '../../src/ui/axesPanel.js';

const x = Array.from({ length: 41 }, (_, i) => i * 3);
const draw = (config, cols = [x, x.map((v) => Math.exp(-v / 40)), x.map((v) => 0.02 + v / 4000), x.map((v) => Math.exp(-v / 70))], yIndices = [1, 3], extra = {}) =>
  figureSVG({ columns: cols, xIndex: 0, yIndices, labels: { 1: 'A', 3: 'B' }, patch: configToStatePatch(config), ...extra }).svg;

test('line patterns: after the colours by default, with each colour when asked', () => {
  const saved = state.graphConfig.styleCycle;
  state.graphConfig.styleCycle = undefined;
  assert.equal(defaultStyleFor(1), 'solid');
  assert.equal(defaultStyleFor(state.defaultColors.length), 'dashed');
  state.graphConfig.styleCycle = 'with';
  assert.deepEqual([0, 1, 2, 3, 4].map(defaultStyleFor), ['solid', 'dashed', 'dotted', 'dashdot', 'solid']);
  assert.equal(drawnStyle('solid', 2), 'dotted');
  assert.equal(drawnStyle('points', 2), 'points', 'points and sticks are kept');
  state.graphConfig.styleCycle = saved;
  assert.equal(dashArrayOf('dashed'), '6 4');
  const svg = draw({ graph: { styleCycle: 'with' } });
  assert.match(svg, /stroke-dasharray="none"[^>]*data-series="1"/);
  assert.match(svg, /stroke-dasharray="6 4"[^>]*data-series="3"/);
  assert.equal(stateToConfig({ ...state, graphConfig: { ...state.graphConfig, styleCycle: 'with' } }).graph.styleCycle, 'with');
});

test('error: from another column on unchanged values, as bars or as a band (also without a browser)', () => {
  const cols = [x, x.map((v) => Math.exp(-v / 40)), x.map(() => 0.03), x.map((v) => Math.exp(-v / 70)), x.map(() => 0.02)];
  assert.deepEqual(errorColumns(cols, [1, 3], { 1: { errorColumn: 2 }, 3: { errorColumn: 4 } }, [3]), { values: { 1: cols[2] }, off: [3] });
  const svg = draw({ series: { 1: { errorColumn: 2, errorStyle: 'band' }, 3: { errorColumn: 4 } }, graph: { legend: { show: true } } }, cols);
  assert.equal((svg.match(/class="series-errorband"/g) || []).length, 1);
  assert.equal((svg.match(/class="series-errorbars"/g) || []).length, 1);
  assert.match(svg, /<path d="M[^"]*Z" fill="#000000" fill-opacity="0.2"/, 'a closed band in the curve\'s colour');
  assert.match(svg, /<rect[^>]*fill-opacity="0.2"/, 'the legend shows the band');
});

test('colour bar beside the plot: round ticks, its title, no legend entry for the scale', () => {
  assert.deepEqual(barTicks(0, 1800, 300).values, [0, 500, 1000, 1500]);
  const series = Object.fromEntries([1, 2, 3].map((i) => [i, { time: (i - 1) * 900 }]));
  const cols = [x, ...[1, 2, 3].map((k) => x.map((v) => Math.exp(-v / (20 * k))))];
  const svg = figureSVG({ columns: cols, xIndex: 0, yIndices: [1, 2, 3], labels: { 1: 'a', 2: 'b', 3: 'c' }, patch: configToStatePatch({ series, graph: { colorBy: { by: 'time', bar: 'side' }, legend: { show: true } } }) }).svg;
  assert.match(svg, /<g class="color-bar">/);
  const bar = svg.match(/<g class="color-bar">([\s\S]*?)<\/g>/)[1];
  assert.ok((bar.match(/<text/g) || []).length >= 4, 'ticks and title');
  assert.match(bar, />Time \(min\)</);
  assert.doesNotMatch(svg, /data-edit="legend"/, 'nothing else to list: no legend box');
  assert.deepEqual(validateRecipe({ vispectra: 1, recipe: { name: 'x' }, graph: { colorBy: { by: 'time', bar: 'side' } } }), []);
});

test('broken X axis: pieces in proportion, no curve across a gap, its ticks out of the gap', () => {
  assert.deepEqual(resolveBreaks([[600, 500], [550, 700], [100, 120], [0, 5]], 0, 800), [[100, 120], [500, 700]], 'sorted, merged; one touching the end is no break');
  const s = brokenScale(300, 800, [[500, 700]], { left: 0, width: 410, gap: 10 });
  assert.equal(s.map(300), 0);
  assert.ok(Math.abs(s.map(500) - 266.667) < 1e-3 && Math.abs(s.map(700) - 276.667) < 1e-3);
  assert.ok(Math.abs(s.unmap(s.map(750)) - 750) < 1e-9);
  const pts = [300, 400, 480, 520, 650, 720, 800].map((v) => ({ x: v, ys: [1] }));
  assert.deepEqual(gapAtBreaks(pts, [[500, 700]]).map((p) => (p.gap ? '|' : p.x)), [300, 400, 480, '|', 720, 800]);
  assert.deepEqual(readBreaks('40-60; 1,5–2,5'), [[1.5, 2.5], [40, 60]]);
  assert.equal(writeBreaks([[40, 60]]), '40–60');
  const svg = draw({ axis: { x: { breaks: [[40, 70]] } } });
  assert.match(svg, /<g class="axis-breaks">/);
  // No X number inside the break.
  const nums = [...svg.matchAll(/text-anchor="middle">(\d+)</g)].map((m) => Number(m[1]));
  assert.ok(nums.length >= 3 && nums.every((v) => v <= 40 || v >= 70), nums.join(','));
  assert.deepEqual(configToStatePatch({ axis: { x: { breaks: [[70, 40]] } } }).axisConfig.x.breaks, [[40, 70]]);
});
