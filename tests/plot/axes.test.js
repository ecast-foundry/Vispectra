import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateTicks } from '../../src/plot/axes.js';

const AUTO = { mode: 'auto', count: 5, step: 0.5, minor: 0 };
const gaps = (xs) => xs.slice(1).map((v, i) => +(v - xs[i]).toFixed(9));

test('minor ticks are evenly spaced even when an end of the axis is labelled', () => {
  // -0.17 … 1.61: regular ticks every 0.2 from 0, plus a labelled -0.17.
  const r = generateTicks(-0.17, 1.61, { ...AUTO, minor: 3 });
  assert.equal(r.ticks[0], -0.17, 'the end gets its label');
  const all = [...new Set([...r.ticks.filter((t) => t >= 0 && t <= 1.6), ...r.minorTicks])].sort((a, b) => a - b);
  const g = gaps(all.filter((v) => v >= 0));
  assert.ok(g.every((d) => Math.abs(d - 0.05) < 1e-9), `equal gaps of 0.05, got ${g}`);
  // They also run below the first regular tick, down to the end.
  assert.deepEqual(r.minorTicks.filter((v) => v < 0), [-0.15, -0.1, -0.05]);
  assert.ok(r.minorTicks.every((v) => v >= -0.17 && v <= 1.61));
});

test('every number of minor ticks divides the interval in equal parts', () => {
  for (const minor of [1, 2, 3, 4, 5, 9]) {
    const r = generateTicks(200, 800, { ...AUTO, minor });
    const regular = r.ticks.filter((t) => t % 100 === 0);
    const all = [...regular, ...r.minorTicks].sort((a, b) => a - b);
    const g = gaps(all);
    const want = 100 / (minor + 1);
    assert.ok(g.every((d) => Math.abs(d - want) < 1e-6), `minor=${minor}: ${g}`);
    assert.ok(!r.minorTicks.some((v) => regular.includes(v)), 'no minor tick on a major one');
  }
});

test('decimals follow the regular step, not the gap to a labelled end', () => {
  assert.equal(generateTicks(-0.17, 1.61, AUTO).decimals, 2);
  assert.equal(generateTicks(-0.08, 1.61, AUTO).decimals, 2);
});

test('ticks in count and step modes', () => {
  assert.deepEqual(generateTicks(0, 10, { ...AUTO, mode: 'count', count: 3 }).ticks, [0, 5, 10]);
  assert.deepEqual(generateTicks(0, 1, { ...AUTO, mode: 'step', step: 0.25 }).ticks, [0, 0.25, 0.5, 0.75, 1]);
  const m = generateTicks(0, 10, { ...AUTO, mode: 'count', count: 3, minor: 1 });
  assert.deepEqual(m.minorTicks, [2.5, 7.5]);
});

test('settings that used to hang or break the page fall back to auto', () => {
  for (const cfg of [{ mode: 'step', step: 0 }, { mode: 'step', step: -1 }, { mode: 'step', step: 1e-9 },
                     { mode: 'count', count: 1 }, { mode: 'count', count: 0 }, { mode: 'nice', step: 0 }]) {
    const r = generateTicks(0, 100, { ...AUTO, ...cfg, minor: 4 });
    assert.ok(r.ticks.length >= 2 && r.ticks.length < 50, JSON.stringify(cfg));
  }
  assert.deepEqual(generateTicks(0, Infinity, AUTO).ticks, []);
  assert.deepEqual(generateTicks(NaN, 1, AUTO).ticks, []);
  const inv = generateTicks(10, 0, AUTO);
  assert.ok(inv.ticks[0] < inv.ticks[inv.ticks.length - 1], 'reversed limits are put in order');
});

test('log axes: decades, divided at 2…9', () => {
  const r = generateTicks(0, 2, { ...AUTO, minor: 1 }, true);
  assert.deepEqual(r.ticks, [0, 1, 2]);
  assert.equal(r.minorTicks.length, 16);
});
