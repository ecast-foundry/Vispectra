// Stacked segments (plot/stack.js): which curves go where, and where
// each segment goes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveStack, segmentsFor, stackLayout } from '../../src/plot/stack.js';
import { stateToConfig, configToStatePatch } from '../../src/services/config.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';
import { state } from '../../src/plot/state.js';

test('by default each curve takes its own segment, in order', () => {
  const s = segmentsFor({ enabled: true }, [1, 2, 3]);
  assert.deepEqual(s.map((x) => x.series), [[1], [2], [3]]);
  assert.deepEqual(s.map((x) => x.number), [1, 2, 3]);
});

test('curves can share a segment; one not listed takes the next free one', () => {
  const s = segmentsFor({ enabled: true, assign: { 1: 1, 2: 1, 4: 3 }, segments: [{ label: 'A', height: 2 }] }, [1, 2, 3, 4]);
  assert.deepEqual(s.map((x) => [x.number, x.series]), [[1, [1, 2]], [2, [3]], [3, [4]]]);
  assert.equal(s[0].label, 'A');
  assert.equal(s[0].height, 2);
  assert.equal(s[1].height, 1);
});

test('the layout: the first keeps the top margin, the last the bottom one, gaps between', () => {
  const segs = [{ height: 2 }, { height: 1 }, { height: 1 }];
  const L = stackLayout(segs, { height: 500, top: 40, bottom: 70, gap: 10 });
  assert.equal(L.length, 3);
  assert.equal(L[0].y, 0);
  assert.equal(L[0].top, 40);
  assert.equal(L[2].bottom, 70);
  assert.equal(L[1].top, 5);
  const plots = L.map((b) => b.h - b.top - b.bottom);
  assert.ok(Math.abs(plots[0] - 2 * plots[1]) < 1e-9);
  assert.ok(Math.abs(L[2].y + L[2].h - 500) < 1e-9);
  // Plot areas are `gap` apart.
  assert.ok(Math.abs((L[1].y + L[1].top) - (L[0].y + L[0].h - L[0].bottom) - 10) < 1e-9);
});

test('settings out of range fall back; the YAML keeps them and the schema knows them', () => {
  const r = resolveStack({ enabled: true, gap: -5, assign: { 2: 99, x: 1, 3: 2 }, segments: [{ height: -1 }] });
  assert.equal(r.gap, 0);
  assert.deepEqual(r.assign, { 3: 2 });
  assert.equal(r.segments[0].height, 1);
  const saved = state.graphConfig.stack;
  try {
    state.graphConfig.stack = { enabled: true, gap: 8, assign: { 1: 1, 2: 1 }, segments: [{ label: 'Abs', height: 2 }] };
    const config = JSON.parse(JSON.stringify(stateToConfig(state)));
    assert.deepEqual(validateRecipe(config), []);
    assert.deepEqual(configToStatePatch(config).graphConfig.stack, resolveStack(state.graphConfig.stack));
    state.graphConfig.stack = { enabled: false };
    assert.equal('stack' in stateToConfig(state).graph, false);
  } finally { state.graphConfig.stack = saved; }
});

test('titles, legends and alternate sides are read with defaults', () => {
  assert.deepEqual(
    (({ titles, legends, alternate }) => ({ titles, legends, alternate }))(resolveStack({})),
    { titles: 'auto', legends: 'auto', alternate: false });
  const r = resolveStack({ titles: 'inside', legends: 'all', alternate: true });
  assert.equal(r.titles, 'inside');
  assert.equal(r.legends, 'all');
  assert.equal(r.alternate, true);
  assert.equal(resolveStack({ titles: 'top' }).titles, 'auto');
  assert.deepEqual(validateRecipe({ graph: { stack: { enabled: true, titles: 'inside', legends: 'all', alternate: true } } }), []);
});

test('a stacked figure asks to be tall: each plot about 2/5 of its width', async () => {
  const { stackHeight } = await import('../../src/plot/stack.js');
  const margin = { top: 40, right: 40, bottom: 60, left: 70 };
  const h = stackHeight([{}, {}, {}], { width: 800, margin });
  assert.equal(h, Math.round(40 + 60 + 3 * 0.4 * 690));
  assert.ok(h > 800);
  assert.equal(stackHeight([{}, {}], { width: 800, margin }), 652);
  assert.equal(stackHeight(Array(12).fill({ height: 5 }), { width: 800, margin }), 2400);
  assert.equal(stackHeight([], { width: 800, margin }), 0);
});

test('a curve drawn from another (a fit, a baseline) shares its segment', () => {
  const s = segmentsFor({ enabled: true }, [1, 2, 7, 8], (i) => ({ 7: 1, 8: 2 })[i] ?? null);
  assert.deepEqual(s.map((x) => x.series), [[1, 7], [2, 8]]);
});

test('stacking is suggested for several quantities, not for several samples', async () => {
  const { suggestStack, unitOf } = await import('../../src/plot/stack.js');
  assert.equal(unitOf('Current (mA)'), 'mA');
  assert.equal(unitOf('I [counts]'), 'counts');
  assert.equal(unitOf('E / V'), 'V');
  assert.equal(unitOf('|Z|/Ohm'), 'Ohm');
  assert.equal(unitOf('-Phase/deg'), 'deg');
  assert.equal(unitOf('calcite'), '');
  assert.equal(unitOf('f(x)'), '');
  const ramp = (k, a = 0) => Array.from({ length: 100 }, (_, i) => a + k * i);
  assert.equal(suggestStack([ramp(1), ramp(1.5)], ['a', 'b']), null);
  assert.deepEqual(suggestStack([ramp(1), ramp(1)], ['A (mA)', 'T (°C)']), { reason: 'units', units: ['ma', '°c'] });
  assert.equal(suggestStack([ramp(0.008), ramp(0.6, 20)], ['abs', 'temp']).reason, 'scales');
  assert.equal(suggestStack([ramp(1)], ['a']), null);
});

test('each segment: its Y range, its numbers; one legend; notes where they are asked; room for a top scale', async () => {
  const st = resolveStack({ legends: 'one', segments: [{ min: 5, max: 1, format: 'scientific' }, { min: 2, max: 2, factor: 'off' }, { format: 'roman' }] });
  assert.equal(st.legends, 'one');
  assert.deepEqual([st.segments[0].min, st.segments[0].max, st.segments[0].format], [1, 5, 'scientific'], 'a range the wrong way round is turned');
  assert.deepEqual([st.segments[1].min, st.segments[1].max, st.segments[1].factor], [2, null, 'off'], 'no range of zero width');
  assert.equal(st.segments[2].format, '');
  assert.deepEqual(validateRecipe({ graph: { stack: { enabled: true, legends: 'one', segments: [{ min: 0, max: 2, format: 'fixed', factor: 'off' }] } } }), []);
  // The top segment's extra room leaves every plot its share.
  const boxes = stackLayout([{}, {}], { height: 500, top: 40, bottom: 60, gap: 0, firstExtra: 50 });
  assert.equal(boxes[0].h - 40 - 50, boxes[1].h - 60);

  const { figureSVG } = await import('../../src/plot/headless.js');
  const { sanitizeAnnotations } = await import('../../src/plot/annotations.js');
  const x = Array.from({ length: 30 }, (_, i) => 400 + i * 10);
  const cols = [x, x.map((v) => v / 400), x.map((v) => 1 - v / 1000), x.map((v) => (v - 400) / 50)];
  const draw = (graph, annotations = []) => figureSVG({
    columns: cols, xIndex: 0, yIndices: [1, 2, 3], labels: { 1: 'one', 2: 'two', 3: 'three' }, units: { xUnit: 'nm' },
    patch: { ...configToStatePatch({ graph: { legend: { show: true }, ...graph }, data: { x_unit: 'nm' } }), annotations: sanitizeAnnotations(annotations) },
  }).svg;
  const svg = draw({ stack: { enabled: true, legends: 'one', assign: { 1: 1, 2: 1, 3: 2 }, segments: [{}, { min: 0, max: 10, format: 'fixed' }] }, topAxis: { unit: 'eV' } },
    [{ type: 'text', space: 'frame', p1: [0.1, 0.5], text: 'here', segment: 2 }]);
  const segs = svg.split('data-segment="').slice(1);
  assert.equal(segs.length, 2);
  // One legend, in the top segment, naming the curves of both.
  for (const name of ['one', 'two', 'three']) assert.match(segs[0], new RegExp(`data-legend-label="${name}"`));
  assert.doesNotMatch(segs[1], /data-legend-label=/);
  // The bottom segment's Y range as asked; the note in it.
  assert.match(segs[1], />10</);
  assert.doesNotMatch(segs[1], />12</);
  assert.match(segs[1], />here</);
  assert.doesNotMatch(segs[0], />here</);
  // The top scale over the top segment.
  assert.match(segs[0], /Energy/);
});
