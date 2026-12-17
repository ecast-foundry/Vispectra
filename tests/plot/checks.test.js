// The figure checked before export (plot/checks.js): text and lines at
// the printed size against the journal's range (docs/figure-practice.md §1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureChecks, measureSvg, transformScale } from '../../src/plot/checks.js';
import { configToStatePatch } from '../../src/services/config.js';
import { figureLimits, TEMPLATES, templatePatch, PT_TO_PX } from '../../src/plot/sizes.js';

const txt = (pt, text = 'x') => ({ pt, text });
const ln = (pt) => ({ pt });

test('checks: sizes within range say only the range', () => {
  const r = figureChecks({ texts: [txt(7), txt(8)], lines: [ln(0.5), ln(1)] }, figureLimits('single_column'));
  assert.deepEqual(r.text, [7, 8]);
  assert.equal(r.line, 0.5);
  assert.deepEqual(r.problems, []);
});

test('checks: small text, thin lines, and text over a journal maximum', () => {
  const general = figureChecks({ texts: [txt(4.5, '0.2'), txt(4, 'a'), txt(9)], lines: [ln(0.2), ln(0.75)] }, figureLimits('custom'));
  assert.deepEqual(general.problems.map((p) => p.key), ['check_text_small', 'check_line_thin']);
  assert.deepEqual(general.problems[0].params, { size: 4, min: 5, n: 2, sample: 'a' });
  assert.equal(general.problems[1].params.n, 1);
  // 9 pt is fine in general, too large for Nature (5–7 pt).
  const nature = figureChecks({ texts: [txt(6), txt(9, 'Wavelength')], lines: [] }, figureLimits('nature_single'));
  assert.deepEqual(nature.problems.map((p) => p.key), ['check_text_large']);
  assert.equal(nature.problems[0].params.journal, 'Nature');
  assert.equal(nature.line, null);
});

test('checks: a size typed exactly at the limit is within it (px round trip)', () => {
  const back = (pt) => (pt * PT_TO_PX) * 0.75;
  const r = figureChecks({ texts: [txt(back(5)), txt(back(7))], lines: [ln(back(0.25))] }, figureLimits('nature_single'));
  assert.deepEqual(r.problems, []);
});

test('checks: every journal template meets its own limits', () => {
  for (const [id, tpl] of Object.entries(TEMPLATES)) {
    if (!tpl.journal) continue;
    const { sizes, masterWidth } = templatePatch(id);
    const texts = ['tick', 'label', 'title', 'legend', 'minor'].map((k) => txt(sizes[k]));
    const lines = [ln(sizes.axis), ln(masterWidth / PT_TO_PX)];
    assert.deepEqual(figureChecks({ texts, lines }, figureLimits(id)).problems, [], id);
  }
});

test('checks: sizes read from the markup, inherited and scaled, screen layers left out', () => {
  const m = measureSvg(`<svg><g font-size="12px" stroke="#000" transform="translate(5 5) scale(0.5)">
    <text>ab<tspan font-size="0.7em">2</tspan></text><line stroke-width="1"/><path fill="red" stroke="none"/>
    <rect style="stroke-width: 0.4"/></g><g class="annotation-layer"><text font-size="2px">x</text></g>
    <defs><text font-size="1px">y</text></defs><text font-size="9pt" opacity="0">z</text></svg>`);
  assert.deepEqual(m.texts.map((x) => [Number(x.pt.toFixed(2)), x.text]), [[4.5, 'ab'], [3.15, '2']]);
  assert.deepEqual(m.lines.map((x) => Number(x.pt.toFixed(3))), [0.375, 0.15]);
  assert.equal(transformScale('matrix(2 0 0 2 10 10) scale(0.5)'), 1);
  assert.equal(measureSvg('<svg><text font-size="12px">a</text></svg>', { scale: 0.5 }).texts[0].pt, 4.5);
});

test('checks: a template named alone in a recipe brings its frame and sizes', () => {
  const p = configToStatePatch({ graph: { template: 'nature_single' } });
  assert.equal(p.frame.width, Math.round(8.9 * 96 / 2.54));
  assert.equal(p.graphConfig.sizes.tick, 6);
  assert.equal(p.masterWidth, 1);
  // What the recipe says itself wins.
  const own = configToStatePatch({ frame: { width: 500, height: 300 }, graph: { template: 'nature_single', sizes: { tick: 7 } } });
  assert.equal(own.frame.width, 500);
  assert.equal(own.graphConfig.sizes.tick, 7);
});

test('checks: a journal template draws no line thinner than it accepts (ACS 0.5 pt, grid and frames included)', async () => {
  await import('../../src/science/index.js');
  const { figureSVG } = await import('../../src/plot/headless.js');
  const x = Array.from({ length: 40 }, (_, i) => 400 + i * 5);
  const { svg } = figureSVG({
    columns: [x, x.map((v) => Math.sin(v / 20)), x.map((v) => Math.cos(v / 20))], xIndex: 0, yIndices: [1, 2], labels: { 1: 'a', 2: 'b' },
    patch: configToStatePatch({ graph: { template: 'acs_single', grid: 'both', legend: { show: true } } }),
  });
  const r = figureChecks(measureSvg(svg), figureLimits('acs_single'));
  assert.deepEqual(r.problems, []);
  assert.ok(r.line >= 0.5 - 0.005, String(r.line));
});
