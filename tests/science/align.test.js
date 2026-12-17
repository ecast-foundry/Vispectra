import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeries } from '../../src/science/model/series.js';
import { seriesAlign } from '../../src/science/series/align.js';
import { pchip } from '../../src/science/core/interp.js';
import { runSeriesPipeline } from '../../src/science/pipeline/runner.js';
import '../../src/science/index.js';

test('PCHIP: the same numbers as scipy.interpolate.PchipInterpolator, and no overshoot', () => {
  const f = pchip([0, 1, 2.5, 3, 4.2, 6], [0, 0.5, 3, 3.1, 1, 1.2]);
  const want = [0.0661178218, 1.7180224268, 3.0799578947, 2.3100694444, 1.017558299, 1.168484225];
  Array.from(f([0.3, 1.7, 2.8, 3.5, 5, 5.9])).forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-9, `${i}: ${v}`));
  const step = pchip([0, 1, 2, 3], [0, 0, 1, 1]);
  for (let x = 0; x <= 3; x += 0.05) { const v = step(x); assert.ok(v >= -1e-12 && v <= 1 + 1e-12, String(v)); }
});

test('series.align: the overlap, gaps filled from each spectrum, nothing extrapolated', () => {
  // Three spectra on a 1 nm union grid: one every 1 nm (300–700), one every
  // 2 nm (310–690), one every 1 nm (300–700) with a 40 nm gap.
  const x = Array.from({ length: 401 }, (_, i) => 300 + i);
  const band = (v) => Math.exp(-(((v - 500) / 40) ** 2));
  const Y = [
    x.map(band),
    x.map((v) => (v >= 310 && v <= 690 && v % 2 === 0 ? 2 * band(v) : NaN)),
    x.map((v) => (v > 480 && v < 520 ? NaN : 3 * band(v))),
  ];
  const s = createSeries({ x, Y, xUnit: 'nm' });
  const { series: out, diagnostics } = seriesAlign(s, { method: 'pchip' });
  const i310 = x.indexOf(310), i690 = x.indexOf(690);
  out.Y.forEach((y) => {
    assert.ok(!Number.isFinite(y[i310 - 1]) && !Number.isFinite(y[i690 + 1]));
    for (let i = i310; i <= i690; i++) assert.ok(Number.isFinite(y[i]));
  });
  // Odd wavelengths of the 2 nm spectrum: within 0.2 % of the true band.
  assert.ok(Math.abs(out.Y[1][x.indexOf(501)] / (2 * band(501)) - 1) < 0.002);
  assert.ok(diagnostics.some((d) => d.code === 'SCI_ALIGN_WIDE_GAP'));
  // After it, SVD (which needs complete data) runs on the common range.
  const r = runSeriesPipeline(s, [{ type: 'series.align', method: 'pchip' }]);
  assert.ok(r.ok);
  assert.throws(() => seriesAlign(createSeries({ x: [1, 2, 3, 4], Y: [[1, 2, NaN, NaN], [NaN, NaN, 3, 4]] }), {}), /SCI_ALIGN_NO_OVERLAP/);
});
