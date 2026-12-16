// Patterns from recipes that could freeze the tab (services/safeRegex.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unsafeReason, safeRegExp, safeTest } from '../../src/services/safeRegex.js';

test('the patterns recipes use are kept', () => {
  for (const p of ['^t_', 'wavelength|nm', '^t_(\\d+)s$', 'std_[0-9.]+', '(abs|absorbance)', '^(sample|blank)_\\d+$', 'cm-1|cm\\^-1', '[a-z]+(\\d+)?', 'a{2}', '\\(.*\\)']) {
    assert.equal(unsafeReason(p), '', p);
    assert.ok(safeRegExp(p), p);
  }
});

test('the forms that blow up are refused', () => {
  assert.equal(unsafeReason('(a+)+$'), 'nested');
  assert.equal(unsafeReason('(\\w*)*x'), 'nested');
  assert.equal(unsafeReason('((ab)*c)+'), 'nested');
  assert.equal(unsafeReason('(\\d+\\s?){2,}'), 'nested');
  assert.equal(unsafeReason('(a|ab)*'), 'alternation');
  assert.equal(unsafeReason('(x+x+)+y'), 'nested');
  assert.equal(unsafeReason('(a)\\1'), 'backref');
  assert.equal(unsafeReason('x'.repeat(201)), 'too_long');
  assert.equal(safeRegExp('(a+)+$'), null);
  assert.equal(safeRegExp('(['), null);              // invalid
  // Refused: matched as the text it is, at once.
  const t0 = Date.now();
  const test1 = safeTest('(a+)+$');
  assert.equal(test1('a'.repeat(40) + '!'), false);
  assert.equal(test1('x (a+)+$ y'), true);
  assert.ok(Date.now() - t0 < 50);
});

test('the recipe check says which patterns are refused; the rest still applies', async () => {
  const { validateRecipe } = await import('../../src/services/recipeSchema.js');
  const { matcher, relabel } = await import('../../src/services/recipe.js');
  const out = validateRecipe({
    columns: { x: 'wavelength|nm', y: { match: '(t_\\d+)+s', exclude: 'blank' } },
    labels: { replace: '^t_(\\d+)s$', with: '$1 s' },
    highlight: { series: '(a|ab)*' },
    per_file: { 'm*': { columns: { y: { match: '(\\w*)*x' } } } },
  });
  assert.deepEqual(out.filter((p) => p.code === 'RECIPE_UNSAFE_PATTERN').map((p) => [p.path, p.params.reason]),
    [['columns.y.match', 'nested'], ['highlight.series', 'alternation'], ['per_file.m*.columns.y.match', 'nested']]);
  // A refused pattern matches as text, at once.
  const m = matcher('(\\w*)*x');
  const t0 = Date.now();
  assert.equal(m('w'.repeat(40) + '!'), false);
  assert.ok(Date.now() - t0 < 50);
  assert.deepEqual(relabel({ replace: '(a+)+$', with: 'z' }, ['aaaa'], [0]), {});
  assert.deepEqual(relabel({ replace: '^t_(\\d+)s$', with: '$1 s' }, ['t_30s'], [0]), { 0: '30 s' });
});
