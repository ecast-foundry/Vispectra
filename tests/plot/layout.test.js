// plot/layout.test.js — automatic legend and label placement (S4)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InkGrid, placeLegend, placeLabels, legendBox, labelDecimals } from '../../src/plot/layout.js';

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
