// The figure checked before export (plot/checks.js): text and lines at
// the printed size against the journal's range (docs/figure-practice.md §1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureChecks } from '../../src/plot/checks.js';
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
