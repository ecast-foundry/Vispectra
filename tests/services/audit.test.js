import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/science/index.js';
import { applyPipelineDetailed } from '../../src/services/pipeline.js';
import { summarize, change, paramsOf, auditForAssistant, AUDIT_FORMAT } from '../../src/services/audit.js';
import { getOperation } from '../../src/science/index.js';

const x = Array.from({ length: 301 }, (_, i) => 200 + 2 * i);
const y = x.map((v, i) => 0.2 + 0.0005 * (v - 200) + Math.exp(-(((v - 450) / 20) ** 2)) + 0.6 * Math.exp(-(((v - 620) / 25) ** 2)) + 0.004 * Math.sin(i * 1.7));

test('each step leaves its record: parameters written and by default, in and out, change, notes, time', () => {
  const r = applyPipelineDetailed([x, y], 0, [1], [
    { type: 'smooth.savgol', window: 9 },
    { type: 'baseline.arpls' },
    { type: 'peaks.find' },
    { type: 'smooth.median', enabled: false },
  ], { xUnit: 'nm', yQuantity: 'absorbance' });
  const [sg, bl, pk, off] = r.audit.steps;
  assert.equal(sg.op, 'smooth.savgol');
  assert.deepEqual(sg.params.given, { window: 9 });
  assert.deepEqual(sg.params.defaults, { order: 3, grid: 'auto' });
  assert.equal(sg.columns[0].in.n, 301);
  assert.ok(sg.columns[0].change.changed > 0 && sg.columns[0].change.rms > 0 && sg.columns[0].change.rms < 0.01, 'a smoothing moves the curve a little');
  assert.ok(sg.notes.some((n) => n.code === 'AUDIT_SAVGOL_WINDOW' && n.params.span === 18 && n.column === 1));
  // The baseline says how many iterations it took and if it converged.
  const rep = bl.notes.find((n) => n.code === 'AUDIT_REPORT');
  assert.ok(rep && rep.params.iterations > 0 && typeof rep.params.converged === 'boolean');
  assert.ok(bl.columns[0].change.maxAbs > 0.1, 'the sloping baseline was taken off');
  // Peaks: how the candidates were thinned, and the result.
  assert.ok(pk.notes.some((n) => n.code === 'AUDIT_PEAKS_CANDIDATES'));
  const prom = pk.notes.find((n) => n.code === 'AUDIT_PEAKS_BY_PROMINENCE');
  assert.equal(prom.params.kept, 2);
  assert.equal(pk.columns[0].change.changed, 0, 'an analysis never changes the data');
  assert.ok(pk.results[0].keys.includes('peaks'));
  assert.ok(pk.diagnostics.some((d) => d.code === 'SCI_PROMINENCE_FROM_NOISE'));
  assert.equal(off.skipped, true);
  assert.ok(r.audit.steps.every((s) => s.skipped || s.ms >= 0));
  // For an assistant: JSON, its format, no Δy unless asked.
  const json = JSON.parse(JSON.stringify(auditForAssistant(r.audit)));
  assert.equal(json.format, AUDIT_FORMAT);
  assert.equal(json.steps[0].columns[0].change.delta, undefined);
  assert.ok(auditForAssistant(r.audit, { withDelta: true }).steps[0].columns[0].change.delta.length > 10);
});

test('a step that changes x is said: the grid in and out', () => {
  const r = applyPipelineDetailed([x, y], 0, [1], [{ type: 'convert.axis', to: 'eV' }], { xUnit: 'nm', yQuantity: 'absorbance' });
  const s = r.audit.steps[0];
  assert.equal(s.units.in.xUnit, 'nm');
  assert.equal(s.units.out.xUnit, 'eV');
  assert.ok(s.x && s.x.in.xMax === 800 && s.x.out.xMax > 6);
});

test('helpers: a summary, a change, the defaults of an operation', () => {
  assert.deepEqual(summarize([1, 2, 3], [5, null, 7]), { n: 2, missing: 1, xMin: 1, xMax: 3, yMin: 5, yMax: 7 });
  const c = change([1, 2, 3], [1, 1, 1], [1, 3, 1]);
  assert.deepEqual([c.changed, c.maxAbs, c.at], [1, 2, 2]);
  assert.equal(change([1], [1, 2], [1]).resampled, true);
  assert.deepEqual(paramsOf(getOperation('baseline.arpls'), { type: 'baseline.arpls', lambda: 1e4 }).given, { lambda: 1e4 });
});
