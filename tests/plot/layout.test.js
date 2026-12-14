// plot/layout.test.js — automatic legend and label placement (S4)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InkGrid, placeLegend, placeLabels, legendBox, labelDecimals, legendSlots, legendGrid } from '../../src/plot/layout.js';

const PLOT = { left: 70, top: 40, width: 690, height: 400 };

/** A curve y = f(x) traced over the plot area. */
function curve(grid, f) {
  let prev = null;
  for (let px = PLOT.left; px <= PLOT.left + PLOT.width; px += 2) {
    const py = PLOT.top + PLOT.height * (1 - f((px - PLOT.left) / PLOT.width));
    if (prev) grid.segment(prev[0], prev[1], px, py);
    prev = [px, py];
  }
}

test('InkGrid: segments, discs and box counts', () => {
  const g = new InkGrid(100, 100, 2);
  g.segment(0, 50, 100, 50);
  assert.equal(g.count(0, 40, 100, 20).ink, 50);
  assert.equal(g.count(0, 0, 100, 30).ink, 0);
  g.disc(20, 20, 5);
  assert.ok(g.fraction(15, 15, 10, 10) > 0.5);
});

test('placeLegend: top-right when free, avoids a curve that fills it', () => {
  const empty = new InkGrid(800, 500);
  assert.equal(placeLegend(empty, PLOT, 120, 60).position, 'top-right');
  // A decaying spectrum: high on the left, low on the right → the top
  // right is free.
  const decay = new InkGrid(800, 500);
  curve(decay, (u) => Math.exp(-4 * u));
  assert.equal(placeLegend(decay, PLOT, 120, 60).position, 'top-right');
  // A rising curve crosses the top right; a curve that rises along the
  // right edge leaves the top left free.
  const rise = new InkGrid(800, 500);
  curve(rise, (u) => u ** 3);
  const p = placeLegend(rise, PLOT, 120, 60);
  assert.notEqual(p.position, 'top-right');
  assert.ok(p.fraction < 0.01, `${p.position} ${p.fraction}`);
  // Busy corners everywhere: an edge centre wins.
  const busy = new InkGrid(800, 500);
  for (const pos of ['top-right', 'top-left', 'bottom-right', 'bottom-left']) {
    const b = legendBox(pos, PLOT, 120, 60, 10);
    for (let y = b.y; y < b.y + b.h; y += 4) busy.segment(b.x, y, b.x + b.w, y);
  }
  assert.ok(placeLegend(busy, PLOT, 120, 60).position.includes('center') || placeLegend(busy, PLOT, 120, 60).position.includes('middle'));
});

test('placeLabels: no overlaps between labels or with the legend; leaders when crowded', () => {
  const g = new InkGrid(800, 500);
  curve(g, (u) => 0.5 + 0.3 * Math.sin(u * 12));
  // Five peaks close together near the top.
  const items = [0, 1, 2, 3, 4].map((k) => ({ x: 300 + k * 18, y: 120, w: 44, h: 12, priority: 5 - k }));
  const legend = { x: 600, y: 50, w: 150, h: 60 };
  const out = placeLabels(g, PLOT, items, { obstacles: [legend] });
  const boxes = out.filter(Boolean);
  assert.ok(boxes.length >= 3, `${boxes.length} placed`);
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    assert.ok(a.x >= PLOT.left && a.x + a.w <= PLOT.left + PLOT.width);
    assert.ok(!(a.x < legend.x + legend.w && a.x + a.w > legend.x && a.y < legend.y + legend.h && a.y + a.h > legend.y));
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      assert.ok(!(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y), 'labels overlap');
    }
  }
  assert.ok(boxes.some((b) => b.leader), 'crowded labels use leaders');
  // The most important label sits right above its peak.
  assert.equal(out[0].leader, false);
  assert.ok(out[0].y + out[0].h <= 120);
});

test('labelDecimals', () => {
  assert.equal(labelDecimals(600), 0);
  assert.equal(labelDecimals(40), 1);
  assert.equal(labelDecimals(3), 2);
  assert.equal(labelDecimals(0.5), 3);
});

test('placeLabels: inside the frame with a margin, never over each other, never nearer another mark when there is room', async () => {
  const { placeLabels, InkGrid } = await import('../../src/plot/layout.js');
  const grid = new InkGrid(400, 300, 3).freeze();
  const plot = { left: 50, top: 20, width: 300, height: 200 };
  // Two marks close together near the top edge, one at the right edge.
  const items = [
    { x: 120, y: 24, r: 4, w: 40, h: 12, priority: 2 },
    { x: 150, y: 30, r: 4, w: 40, h: 12, priority: 1 },
    { x: 347, y: 120, r: 4, w: 40, h: 12, priority: 0 },
  ];
  const out = placeLabels(grid, plot, items);
  out.forEach((b, i) => {
    assert.ok(b, `label ${i} placed`);
    const m = 2 + 0.15 * b.h;
    assert.ok(b.x >= plot.left + m && b.y >= plot.top + m && b.x + b.w <= plot.left + plot.width - m && b.y + b.h <= plot.top + plot.height - m, `label ${i} inside`);
  });
  const [a, c] = out;
  assert.ok(Math.min(a.x + a.w, c.x + c.w) <= Math.max(a.x, c.x) || Math.min(a.y + a.h, c.y + c.h) <= Math.max(a.y, c.y), 'no overlap');
  const gap = (b, p) => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h));
  out.forEach((b, i) => items.forEach((o, m) => { if (m !== i) assert.ok(gap(b, items[i]) <= gap(b, o) + 2, `label ${i} nearer its own mark`); }));
});

test('legendSlots: all entries when they fit; else the first, a row for the rest, the last two', () => {
  assert.deepEqual(legendSlots(4, 10), [0, 1, 2, 3]);
  assert.deepEqual(legendSlots(61, 8), [0, 1, 2, 3, 4, { more: 54 }, 59, 60]);
  const s = legendSlots(59, 8);
  assert.equal(s.length, 8);
  // Every series is shown or counted, once.
  assert.equal(s.filter((x) => typeof x === 'number').length + s.find((x) => x.more).more, 59);
});

test('legendGrid: one column up to 10, two up to 20, then 8 rows that stand for all', () => {
  assert.deepEqual(legendGrid(10), { columns: 1, rows: 10, slots: legendSlots(10, 10) });
  const two = legendGrid(13);
  assert.equal(two.columns, 2);
  assert.equal(two.rows, 7);
  assert.equal(two.slots.length, 13);
  const short = legendGrid(61);
  assert.equal(short.columns, 1);
  assert.equal(short.rows, 8);
  assert.deepEqual(short.slots.at(-1), 60);
  // Two columns that do not fit the width: the short form at once.
  assert.equal(legendGrid(13, { twoColumns: false }).rows, 8);
  // A short plot: fewer rows (never under 3).
  assert.equal(legendGrid(61, { rowsFit: 5 }).rows, 5);
  assert.equal(legendGrid(61, { rowsFit: 1 }).rows, 3);
});
