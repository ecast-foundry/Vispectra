// services/pipeline_science.test.js — adapter between column UI and src/science/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPipeline } from '../../src/services/pipeline.js';

const xDesc = [805, 804, 803, 802, 801, 800, 799, 798, 797, 796, 795];
const y = xDesc.map((x) => 0.1 + 0.001 * (805 - x));

test('science op runs per column and keeps the original (descending) row order', () => {
  const cols = [xDesc, y];
  const out = applyPipeline(cols, 0, [1], [{ type: 'baseline.offset', at: 805 }]);
  assert.equal(out[1].length, y.length);
  assert.ok(Math.abs(out[1][0]) < 1e-15);              // row 0 is x = 805
  assert.ok(Math.abs(out[1][10] - 0.01) < 1e-12);      // row 10 is x = 795
  assert.deepEqual(cols[1], y, 'input not mutated');
});

test('nulls survive the round trip (R100)', () => {
  const yy = [...y]; yy[3] = null;
  const out = applyPipeline([xDesc, yy], 0, [1], [{ type: 'smooth.median', window: 3 }]);
  assert.equal(out[1][3], null);
});

test('legacy and science steps can be mixed in one pipeline', () => {
  const out = applyPipeline([xDesc, y], 0, [1], [{ type: 'max' }, { type: 'normalize.minmax' }]);
  assert.equal(Math.max(...out[1]), 1);
  assert.equal(Math.min(...out[1]), 0);
});

test('refusals leave the column unchanged and are reported, not thrown', () => {
  const diags = [];
  const out = applyPipeline([xDesc, y], 0, [1],
    [{ type: 'baseline.scatter', region: [795, 805] }, { type: 'convert.axis', to: 'eV' }],
    { onDiagnostic: (d) => diags.push(d) });
  assert.deepEqual(out[1], y);
  assert.deepEqual(diags.map((d) => d.code), ['SCI_UNIT_REQUIRED', 'SCI_CHANGES_X_NOT_SUPPORTED_PER_COLUMN']);
  assert.equal(diags[0].params.column, 1);
});

test('units passed in options unlock unit-aware operations', () => {
  const out = applyPipeline([xDesc, y], 0, [1], [{ type: 'baseline.scatter', region: [795, 805] }],
    { xUnit: 'nm', yQuantity: 'absorbance' });
  assert.notDeepEqual(out[1], y);
});
