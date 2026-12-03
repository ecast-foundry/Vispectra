// science/optical.test.js — axis and quantity conversions
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectrum, runPipeline, HC_EV_NM, convertAxisValue } from '../../src/science/index.js';

const close = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);
const run = (spec, steps) => runPipeline(createSpectrum(spec), steps);

test('axis: nm ↔ eV ↔ cm⁻¹ values', () => {
  close(convertAxisValue(500, 'nm', 'eV'), HC_EV_NM / 500);
  close(convertAxisValue(500, 'nm', 'cm-1'), 20000);
  close(convertAxisValue(convertAxisValue(321, 'nm', 'eV'), 'eV', 'nm'), 321);
});

test('axis: absorbance only changes the axis; result is ascending in eV', () => {
  const r = run({ x: [400, 500, 600], y: [0.1, 0.5, 0.2], xUnit: 'nm', yQuantity: 'absorbance' },
    [{ type: 'convert.axis', to: 'eV' }]);
  assert.equal(r.spectrum.xUnit, 'eV');
  assert.deepEqual([...r.spectrum.y], [0.2, 0.5, 0.1]); // 600 nm is now first
  assert.ok(r.spectrum.x[0] < r.spectrum.x[2]);
});

test('axis: density Jacobian preserves the integrated area', () => {
  const x = Array.from({ length: 4001 }, (_, i) => 400 + i * 0.1);
  const y = x.map((v) => Math.exp(-0.5 * ((v - 600) / 20) ** 2));
  const trapz = (xs, ys) => { let a = 0; for (let i = 1; i < xs.length; i++) a += 0.5 * (ys[i] + ys[i - 1]) * (xs[i] - xs[i - 1]); return a; };
  const r = run({ x, y, xUnit: 'nm', yQuantity: 'intensity' }, [{ type: 'convert.axis', to: 'eV', density: true }]);
  close(trapz(r.spectrum.x, r.spectrum.y), trapz(x, y), 1e-4);
  assert.equal(r.diagnostics.length, 0);
});

test('axis: intensity without density gets a warning; unknown unit is refused', () => {
  let r = run({ x: [400, 500], y: [1, 1], xUnit: 'nm', yQuantity: 'intensity' }, [{ type: 'convert.axis', to: 'eV' }]);
  assert.equal(r.diagnostics[0].code, 'SCI_DENSITY_JACOBIAN_NOT_APPLIED');
  r = run({ x: [400, 500], y: [1, 1] }, [{ type: 'convert.axis', to: 'eV' }]);
  assert.equal(r.diagnostics[0].code, 'SCI_UNIT_REQUIRED');
});

test('%T → A, with non-positive and stray-light diagnostics', () => {
  const r = run({ x: [1, 2, 3, 4], y: [100, 10, 0, 0.01], yQuantity: 'transmittance_pct' },
    [{ type: 'convert.transmittance_to_absorbance' }]);
  assert.equal(r.spectrum.yQuantity, 'absorbance');
  close(r.spectrum.y[0], 0); close(r.spectrum.y[1], 1);
  assert.ok(Number.isNaN(r.spectrum.y[2]));
  assert.deepEqual(r.diagnostics.map((d) => d.code), ['SCI_NONPOSITIVE_TRANSMITTANCE', 'SCI_STRAY_LIGHT_RANGE']);
});

test('A → α, A → ε, %R → R', () => {
  const s = { x: [1, 2], y: [1, 0.5], yQuantity: 'absorbance' };
  close(run(s, [{ type: 'convert.absorbance_to_alpha', thickness_cm: 1e-4 }]).spectrum.y[0], Math.LN10 * 1e4);
  close(run(s, [{ type: 'convert.absorbance_to_epsilon', concentration_M: 1e-5 }]).spectrum.y[1], 5e4);
  const r = run({ x: [1, 2], y: [50, 80], yQuantity: 'reflectance_pct' }, [{ type: 'convert.reflectance_pct_to_fraction' }]);
  assert.deepEqual([...r.spectrum.y], [0.5, 0.8]);
});

test('quantity mismatch is refused (no Tauc from %T, ADR-0103)', () => {
  const r = run({ x: [1, 2], y: [1, 1], yQuantity: 'unknown' }, [{ type: 'convert.absorbance_to_alpha', thickness_cm: 1 }]);
  assert.equal(r.diagnostics[0].code, 'SCI_QUANTITY_REQUIRED');
});
