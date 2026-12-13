import test from 'node:test';
import assert from 'node:assert/strict';
import { fitTopbar } from '../../src/ui/topbarFit.js';

// A bar whose content width depends on the classes the header has.
function fake({ full, compact, room }) {
  const classes = new Set();
  const header = { classList: { add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)) } };
  const bar = {
    clientWidth: room,
    get scrollWidth() { return Math.max(room, classes.has('topbar--compact') ? compact : full); },
  };
  return { header, bar, classes };
}

test('names stay when everything fits', () => {
  const f = fake({ full: 500, compact: 380, room: 520 });
  assert.equal(fitTopbar(f.header, f.bar), 'full');
  assert.equal(f.classes.size, 0);
});

test('icons only when the names do not fit', () => {
  const f = fake({ full: 500, compact: 380, room: 420 });
  assert.equal(fitTopbar(f.header, f.bar), 'compact');
  assert.deepEqual([...f.classes], ['topbar--compact']);
});

test('a second row when even the icons do not fit', () => {
  const f = fake({ full: 500, compact: 380, room: 300 });
  assert.equal(fitTopbar(f.header, f.bar), 'wrap');
  assert.ok(f.classes.has('topbar--wrap'));
});

test('measured again from scratch: a wider window gives the names back', () => {
  const f = fake({ full: 500, compact: 380, room: 300 });
  fitTopbar(f.header, f.bar);
  f.bar.clientWidth = 600;
  assert.equal(fitTopbar(f.header, f.bar), 'full');
  assert.equal(f.classes.size, 0);
});
