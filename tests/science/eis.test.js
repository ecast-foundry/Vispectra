import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eisFit, parseCircuit } from '../../src/science/electrochem/eis.js';

const csv = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('circuit strings: series, parallel, nested; errors say where', () => {
  const t = parseCircuit('R0-p(R1-W1,CPE1)');
  assert.equal(t.kind, 'series');
  assert.equal(t.items[1].kind, 'parallel');
  assert.equal(t.items[1].items[0].kind, 'series');
  assert.throws(() => parseCircuit('R0-p(R1)'), /SCI_EIS_CIRCUIT/);
  assert.throws(() => parseCircuit('R0-X1'), /SCI_EIS_CIRCUIT/);
  assert.throws(() => eisFit({ traces: [{ x: [1], y: [1] }, { x: [1], y: [1] }] }, { circuit: 'R1-R1' }), /SCI_EIS_CIRCUIT_NAMES/);
});

test('EIS: the synthetic Randles cell (CPE + Warburg) gives back what it was made with', () => {
  const rows = csv('../../examples/electrochemistry/synthetic/abstract_impedance_randles.csv').trim().split('\n').slice(1).map((l) => l.split(',').map(Number));
  const x = rows.map((r) => r[0]);
  const input = { traces: [{ x, y: rows.map((r) => r[3]) }, { x, y: rows.map((r) => r[4]) }] }; // Z′, −Z″
  const r = eisFit(input, { circuit: 'R0-p(R1-W1,CPE1)' });
  assert.equal(r.values.imaginary_read_as, '-Z″');
  const v = Object.fromEntries(r.values.parameters.map((q) => [q.element, q.value.value]));
  // Made with Rs 20, Rct 850, σ 120, Q 2.2e-6, n 0.9 (0.3 % noise).
  for (const [k, truth] of [['R0', 20], ['R1', 850], ['W1', 120], ['CPE1.Q', 2.2e-6], ['CPE1.α', 0.9]]) {
    assert.ok(Math.abs(v[k] / truth - 1) < 0.01, `${k} ${v[k]}`);
  }
  assert.ok(r.values.residual_rms_pct < 0.5);
  // Without the Warburg the fit is worse, and said.
  const short = eisFit(input, { circuit: 'R0-p(R1,CPE1)' });
  assert.ok(short.diagnostics.some((d) => d.code === 'SCI_EIS_POOR_FIT'));
  assert.ok(short.values.aic > r.values.aic + 10);
});

test('EIS: a real CHI660E spectrum (Ni(OH)₂, CC BY 4.0) wants two arcs; an element it does not show is said', () => {
  const lines = csv('../../examples/electrochemistry/public/chi660e_eis_NiOH2.txt').split(/\r?\n/).filter((l) => /^\s*[0-9.]+e[+-]\d+,/.test(l)).map((l) => l.split(',').map(Number));
  const x = lines.map((r) => r[0]);
  const input = { traces: [{ x, y: lines.map((r) => r[1]) }, { x, y: lines.map((r) => r[2]) }] }; // Z′, Z″ (negative)
  const two = eisFit(input, { circuit: 'R0-p(R1,CPE1)-p(R2,CPE2)' });
  const one = eisFit(input, { circuit: 'R0-p(R1,CPE1)' });
  assert.equal(two.values.imaginary_read_as, 'Z″');
  assert.ok(two.values.residual_rms_pct < 1.5 && one.values.residual_rms_pct > 3);
  assert.ok(two.values.aic < one.values.aic - 10);
  const r0 = two.values.parameters.find((q) => q.element === 'R0').value.value;
  assert.ok(Math.abs(r0 - 51.25) < 0.5, String(r0));
  assert.ok(!two.diagnostics.some((d) => d.code === 'SCI_EIS_UNDEFINED'));
  const extra = eisFit(input, { circuit: 'R0-p(R1,CPE1)-CPE2' });
  assert.ok(extra.diagnostics.some((d) => d.code === 'SCI_EIS_UNDEFINED'));
});
