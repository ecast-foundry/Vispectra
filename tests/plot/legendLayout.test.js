// The legend's geometry: as it always was by default, and each finer
// setting doing what it says (plot/legendLayout.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveLegend, layoutLegend, legendDiff, LEGEND_DEFAULTS } from '../../src/plot/legendLayout.js';
import { stateToConfig, configToStatePatch } from '../../src/services/config.js';
import { validateRecipe } from '../../src/services/recipeSchema.js';
import { state } from '../../src/plot/state.js';

const plot = { left: 60, top: 20, width: 600, height: 400 };
const base = { width: 700, height: 480 };
const lay = (cfg, more = {}) => layoutLegend({ n: 3, widths: [50, 80, 60], opts: resolveLegend(cfg), plot, base, ...more });

test('by default, a legend inside the plot is laid out as before', () => {
  const L = lay({ position: 'top-right' }, { widths: [20, 30, 25] });
  assert.equal(L.box.h, 3 * 20 + 10);
  assert.equal(L.box.w, 120);                      // never narrower than 120 px
  assert.equal(L.box.x + L.box.w, plot.left + plot.width - 10);
  assert.deepEqual(L.items.map((i) => i.slot), [0, 1, 2]);
  assert.equal(L.items[0].x, L.box.x + 10);
  assert.equal(L.textX, 30);
  assert.equal(L.separator, null);
});

test('outside, the legend takes the width of its names, not a fixed column', () => {
  const short = lay({ position: 'right' }, { widths: [20, 20, 20] });
  const long = lay({ position: 'right' }, { widths: [200, 200, 200] });
  assert.ok(long.extraW - short.extraW === 180, `${short.extraW} → ${long.extraW}`);
  assert.equal(short.items[0].x, base.width + 30);  // the names start at the gap
  assert.ok(short.separator && short.separator.x1 > base.width);
});

test('outside: alignment, separator, box, title and gap', () => {
  const top = lay({ position: 'right' });
  const mid = lay({ position: 'right', align: 'center' });
  const end = lay({ position: 'right', align: 'end' });
  assert.ok(top.items[0].y < mid.items[0].y && mid.items[0].y < end.items[0].y);
  const L = lay({ position: 'right', separator: false, boxOutside: true, title: 'Q / mM', gap: 50 });
  assert.equal(L.separator, null);
  assert.equal(L.box.x, base.width + 50);
  assert.ok(L.title && L.title.y < L.items[0].y);
  const below = lay({ position: 'bottom', align: 'center' }, { widths: [40, 40, 40] });
  const centre = (below.items[0].x + below.items[2].x) / 2;
  assert.ok(Math.abs(centre - (plot.left + plot.width / 2)) < 60, `centred: ${centre}`);
  assert.ok(below.extraH > 0 && below.extraW === 0);
});

test('columns and order: as asked', () => {
  const L = layoutLegend({ n: 6, widths: Array(6).fill(40), opts: resolveLegend({ position: 'top-left', columns: 2, reverse: true }), plot, base });
  assert.deepEqual(L.items.map((i) => i.slot), [5, 4, 3, 2, 1, 0]);
  assert.equal(new Set(L.items.map((i) => i.x)).size, 2);
  const below = layoutLegend({ n: 7, widths: Array(7).fill(40), opts: resolveLegend({ position: 'bottom', columns: 3 }), plot, base });
  assert.equal(new Set(below.items.map((i) => i.y)).size, 3);   // 3 + 3 + 1
  const fixed = lay({ position: 'top-left', columnWidth: 300 });
  assert.equal(fixed.box.w, 300);
});

test('spacing, padding and the line sample change the box', () => {
  const a = lay({ position: 'top-left' });
  const b = lay({ position: 'top-left', spacing: 2, padding: 20, symbolLength: 40 });
  assert.ok(b.box.h > a.box.h * 1.8);
  assert.equal(b.textX, 45);
  assert.equal(b.items[0].x - b.box.x, 20);
});

test('settings out of range or of the wrong kind fall back', () => {
  const r = resolveLegend({ columns: 99, spacing: 0, opacity: 3, background: 'red', align: 'up', title: 5 });
  assert.equal(r.columns, 12);
  assert.equal(r.spacing, 0.5);
  assert.equal(r.opacity, 1);
  assert.equal(r.background, LEGEND_DEFAULTS.background);
  assert.equal(r.align, 'start');
  assert.equal(r.title, '');
});

test('a config writes only the settings that differ, reads them back, and the schema accepts them', () => {
  assert.deepEqual(legendDiff({ show: true, position: 'auto', layout: 'vertical' }), { show: true, position: 'auto', layout: 'vertical' });
  const saved = state.graphConfig.legend;
  try {
    state.graphConfig.legend = { show: true, position: 'bottom', layout: 'vertical', columns: 3, align: 'center', boxOutside: true, title: 'Muestras', opacity: 0.5 };
    const config = JSON.parse(JSON.stringify(stateToConfig(state)));
    assert.deepEqual(config.graph.legend, { show: true, position: 'bottom', layout: 'vertical', columns: 3, title: 'Muestras', align: 'center', boxOutside: true, opacity: 0.5 });
    assert.deepEqual(validateRecipe(config), []);
    assert.deepEqual(configToStatePatch(config).graphConfig.legend, config.graph.legend);
  } finally { state.graphConfig.legend = saved; }
});
