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
