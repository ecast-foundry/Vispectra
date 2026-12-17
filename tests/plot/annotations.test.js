// plot/annotations.test.js — geometry, anchoring, templates, YAML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newAnnotation, sanitizeAnnotations, toPx, fromPx, reanchor, formatValue, fillTemplate,
  bracePath, arrowHead, snap45, hitTest,
} from '../../src/plot/annotations.js';
import { parseSuperscripts } from '../../src/plot/richText.js';
import { stateToConfig, configToStatePatch, exportStateToYAML, importYAMLToPatch } from '../../src/services/config.js';
import { state, resetForNewFile } from '../../src/plot/state.js';

// x 0..100 → 50..450 px; y 0..10 → 350..50 px (up).
const view = {
  mapX: (x) => 50 + 4 * x, unmapX: (p) => (p - 50) / 4,
  mapY: (y) => 350 - 30 * y, unmapY: (p) => (350 - p) / 30,
  plot: { left: 50, top: 50, width: 400, height: 300 },
};

test('toPx / fromPx / reanchor: data and frame give the same place', () => {
  assert.deepEqual(toPx([25, 5], 'data', view), [150, 200]);
  assert.deepEqual(toPx([0.25, 0.5], 'frame', view), [150, 200]);
  assert.deepEqual(fromPx([150, 200], 'frame', view), [0.25, 0.5]);
  const a = newAnnotation('arrow', [25, 5], [50, 10]);
  const r = reanchor(a, 'frame', view);
  assert.equal(r.space, 'frame');
  assert.deepEqual(r.p1, [0.25, 0.5]);
  assert.deepEqual(r.p2, [0.5, 0]);
  assert.deepEqual(reanchor(r, 'data', view).p2, [50, 10]);
});

test('formatValue and {x}/{y} templates', () => {
  assert.equal(formatValue(382.04999), '382');
  assert.equal(formatValue(0.012345), '0.01235');
  assert.equal(formatValue(2.5e-5), '2.5e-5');
  assert.equal(formatValue(123456), '1.23e+5');
  const v = newAnnotation('vline', [382.0004, 3]);
  assert.equal(fillTemplate('λ = {x} nm', v, view), 'λ = 382 nm');
  const f = newAnnotation('text', [0.25, 0.5], null, 'frame');
  assert.equal(fillTemplate('{x}, {y}', f, view), '25, 5', 'a frame point read in data units');
});

test('bracePath: ends on the points, tip `depth` px to the left of the way', () => {
  const b = bracePath(100, 200, 300, 200, 10);
  assert.ok(b.d.startsWith('M100 200Q') && b.d.includes('M300 200Q'));
  assert.deepEqual(b.tip, [200, 190], 'left of left→right is up on screen');
  assert.deepEqual(bracePath(100, 200, 300, 200, -10).tip, [200, 210], 'flipped');
  const k = bracePath(100, 200, 300, 200, 10, 'bracket');
  assert.equal(k.d, 'M100 200L100 190L300 190L300 200');
});

test('arrowHead and snap45', () => {
  assert.equal(arrowHead(0, 0, 100, 0, 10), 'M100 0L90 4.2L90 -4.2Z');
  const [x, y] = snap45(0, 0, 100, 8);
  assert.ok(Math.abs(y) < 1e-9 && Math.abs(x - Math.hypot(100, 8)) < 1e-9);
  const [x2, y2] = snap45(0, 0, 50, 46);
  assert.ok(Math.abs(x2 - y2) < 1e-9);
});

test('hitTest: handles of the selected one first, then the topmost', () => {
  const hits = [
    { id: 'a', segs: [[0, 0, 100, 0]], boxes: [], handles: [{ key: 'p1', x: 0, y: 0 }, { key: 'p2', x: 100, y: 0 }] },
    { id: 'b', segs: [], boxes: [{ x: 40, y: -10, w: 30, h: 20 }], handles: [] },
  ];
  assert.deepEqual(hitTest(hits, 50, 2), { id: 'b' }, 'the later one is on top');
  assert.deepEqual(hitTest(hits, 20, 3), { id: 'a' });
  assert.deepEqual(hitTest(hits, 99, 1, { selectedId: 'a' }), { id: 'a', handle: 'p2' });
  assert.equal(hitTest(hits, 20, 30), null);
});

test('sanitizeAnnotations: known types, finite points, safe pictures, checked styles', () => {
  const out = sanitizeAnnotations([
    { type: 'text', p1: [1, 2], text: 'TiO_2', size: '15', color: 'red', bold: true, extra: 'x' },
    { type: 'arrow', p1: [0, 0] },                                  // no second point
    { type: 'image', p1: [0, 0], p2: [1, 1], href: 'https://example.com/x.png' },
    { type: 'image', p1: [0, 0], p2: [1, 1], href: 'data:image/png;base64,AAAA' },
    { type: 'script', p1: [0, 0] },
    { type: 'vline', p1: ['382', 0], dash: 'wavy', space: 'frame', id: 'keep-me' },
  ]);
  assert.deepEqual(out.map((a) => a.type), ['text', 'image', 'vline']);
  assert.equal(out[0].size, 15);
  assert.equal(out[0].color, '#222222');
  assert.equal(out[0].bold, true);
  assert.ok(!('extra' in out[0]));
  assert.deepEqual(out[2].p1, [382, 0]);
  assert.equal(out[2].dash, 'solid');
  assert.equal(out[2].space, 'frame');
  assert.equal(out[2].id, 'keep-me');
});

test('YAML: annotations saved and read back; a new file has none', () => {
  state.annotations = [
    newAnnotation('text', [400, 0.5], null, 'data', { text: 'Línea 1\nE_(g) = 3.2 eV' }),
    newAnnotation('bracket', [380, 0.9], [420, 0.9], 'data', { text: 'borde' }),
  ];
  const cfg = stateToConfig(state);
  assert.equal(cfg.annotations.length, 2);
  const patch = importYAMLToPatch(exportStateToYAML(state));
  assert.deepEqual(patch.annotations.map((a) => a.text), ['Línea 1\nE_(g) = 3.2 eV', 'borde']);
  assert.deepEqual(patch.annotations[1].p2, [420, 0.9]);
  assert.equal(configToStatePatch({ annotations: 'no' }).annotations, undefined);
  resetForNewFile();
  assert.deepEqual(state.annotations, []);
  assert.ok(!('annotations' in stateToConfig(state)));
});

test('rich text: subscripts only where asked', () => {
  assert.deepEqual(parseSuperscripts('TiO_2'), [{ text: 'TiO_2' }], 'series names keep their underscores');
  assert.deepEqual(parseSuperscripts('TiO_2 cm^−1', { subscripts: true }), [{ text: 'TiO' }, { sub: [{ text: '2' }] }, { text: ' cm' }, { sup: [{ text: '−1' }] }]);
  assert.deepEqual(parseSuperscripts('E_(g)', { subscripts: true }), [{ text: 'E' }, { sub: [{ text: 'g' }] }]);
});

test('the label of a reference line goes where it is asked', async () => {
  const { refLabel, newAnnotation, sanitizeAnnotations } = await import('../../src/plot/annotations.js');
  const box = { x1: 100, y1: 50, left: 0, top: 0, width: 400, height: 200 };
  const v = newAnnotation('vline', [3, 0]);
  assert.deepEqual(refLabel(v, true, box), { x: 103, y: 13, anchor: 'start', rotate: 0 }, 'default: top, right');
  const low = refLabel({ ...v, labelAt: 1, labelSide: 'before', labelOffset: 6 }, true, box);
  assert.equal(low.x, 94); assert.equal(low.anchor, 'end'); assert.equal(low.y, 198);
  const up = refLabel({ ...v, labelAt: 0.5, labelRotate: -90 }, true, box);
  assert.equal(up.rotate, -90); assert.equal(up.anchor, 'middle'); assert.ok(up.x > 103, 'turned letters clear the line');
  const hl = newAnnotation('hline', [0, 1]);
  assert.deepEqual(refLabel(hl, false, box), { x: 397, y: 47, anchor: 'end', rotate: 0 });
  assert.equal(refLabel({ ...hl, labelSide: 'before' }, false, box).y, 50 + 3 + 11 * 0.8);
  const [s] = sanitizeAnnotations([{ type: 'vline', p1: [1, 0], labelAt: 7, labelSide: 'x', labelRotate: 45 }]);
  assert.equal(s.labelAt, 1); assert.equal(s.labelSide, 'after'); assert.equal(s.labelRotate, 0);
});

test('curved arrows: the middle handle sets the bend, and back', async () => {
  const { curveGeom, bendFrom, sanitizeAnnotations } = await import('../../src/plot/annotations.js');
  const c = curveGeom(0, 0, 100, 0, 0.3);
  assert.deepEqual(c.apex.map((v) => Math.round(v)), [50, -30], 'the middle stands 0.3 of the length to the left (up, y down)');
  const [mx, my] = c.at(0.5);
  assert.ok(Math.abs(mx - 50) < 1e-9 && Math.abs(my + 30) < 1e-9, 'the curve passes through its handle');
  assert.equal(bendFrom(0, 0, 100, 0, 50, -30), 0.3);
  assert.equal(bendFrom(0, 0, 100, 0, 50, 500), -1.5, 'below the line (y down): negative, kept within bounds');
  const [a] = sanitizeAnnotations([{ type: 'curve', p1: [0, 0], p2: [1, 1], bend: 9, barb: 'x' }]);
  assert.equal(a.bend, 1.5); assert.equal(a.barb, 'full');
});

test('a box of molecules: items cleaned, places known', async () => {
  const { sanitizeAnnotations, placeBox } = await import('../../src/plot/annotations.js');
  const [m] = sanitizeAnnotations([{ type: 'molecules', space: 'frame', p1: [0.1, 0.1], p2: [0.5, 0.4],
    items: ['CCO', { smiles: ' c1ccccc1 \n', name: 'Benceno' }, { name: 'sin smiles' }, 42], place: 'nowhere', colors: 'neon', columns: 99 }]);
  assert.deepEqual(m.items, [{ smiles: 'CCO', name: '' }, { smiles: 'c1ccccc1', name: 'Benceno' }]);
  assert.equal(m.place, 'free'); assert.equal(m.colors, 'mono'); assert.equal(m.columns, 12);
  const view = { plot: { left: 0, top: 0, width: 400, height: 300 } };
  assert.deepEqual(placeBox('bottom-left', view, 100, 50), { x: 8, y: 242, w: 100, h: 50 });
  // 'auto': the emptiest spot, away from the legend.
  const ink = { fraction: (x, y) => (y < 150 ? 0.5 : x < 200 ? 0.1 : 0) };
  const best = placeBox('auto', { ...view, ink: () => ink, legend: { x: 290, y: 240, w: 110, h: 60 } }, 100, 50);
  assert.ok(best.y > 150 && best.x + 100 <= 290, `bottom, clear of the legend: ${JSON.stringify(best)}`);
});

test('a text turned, with a halo and a box; a rect with rounded corners and text inside', async () => {
  const { sanitizeAnnotations, rotatedBox } = await import('../../src/plot/annotations.js');
  const [t, r, e] = sanitizeAnnotations([
    { type: 'text', p1: [1, 2], text: 'a', rotate: 400, halo: true, boxed: true, background: '#fff8dc', border: true },
    { type: 'rect', p1: [0, 0], p2: [1, 1], radius: -5, text: 'TiO₂', size: 10 },
    { type: 'ellipse', p1: [0, 0], p2: [1, 1], text: 'x', background: 'red' },
  ]);
  assert.equal(t.rotate, 180);
  assert.equal(t.halo, true);
  assert.equal(t.boxed, true);
  assert.equal(t.background, '#fff8dc');
  assert.equal(r.radius, 0);
  assert.equal(r.text, 'TiO₂');
  assert.equal(r.size, 10);
  assert.equal(e.text, 'x');
  assert.equal('background' in e, false);
  // A box turned a right angle swaps its sides; 45° holds its corners.
  const b = rotatedBox({ x: 0, y: 0, w: 20, h: 10 }, 90, 0, 0);
  assert.deepEqual([b.w, b.h].map(Math.round), [10, 20]);
  const d = rotatedBox({ x: 0, y: 0, w: 10, h: 10 }, 45, 0, 0);
  assert.ok(Math.abs(d.w - 10 * Math.SQRT2) < 1e-9);
});
