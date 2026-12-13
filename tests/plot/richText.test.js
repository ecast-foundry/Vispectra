// plot/richText.test.js — superscripts written with ^ in labels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSuperscripts } from '../../src/plot/richText.js';

test('parseSuperscripts: powers of ten, grouped exponents, plain text untouched', () => {
  assert.deepEqual(parseSuperscripts('y = 2·x'), [{ text: 'y = 2·x' }]);
  assert.deepEqual(parseSuperscripts('8.6×10^−8·e^(0.04·x)'), [
    { text: '8.6×10' }, { sup: [{ text: '−8' }] }, { text: '·e' }, { sup: [{ text: '0.04·x' }] },
  ]);
  assert.deepEqual(parseSuperscripts('x^2 + x^b'), [{ text: 'x' }, { sup: [{ text: '2' }] }, { text: ' + x' }, { sup: [{ text: 'b' }] }]);
  assert.deepEqual(parseSuperscripts('e^(1.2×10^−5·x)')[1], { sup: [{ text: '1.2×10' }, { sup: [{ text: '−5' }] }, { text: '·x' }] });
  assert.deepEqual(parseSuperscripts('a ^ b'), [{ text: 'a ^ b' }], 'a lone caret stays');
});

test('a little LaTeX: bold, italic, math, Greek letters and symbols', async () => {
  const { parseRichText, plainRichText } = await import('../../src/plot/richText.js');
  assert.deepEqual(parseRichText('\\textbf{TiO2} sol-gel'), [{ bold: [{ text: 'TiO2' }] }, { text: ' sol-gel' }]);
  assert.deepEqual(parseRichText('\\textit{in situ}'), [{ italic: [{ text: 'in situ' }] }]);
  assert.equal(plainRichText('\\alpha-Fe_2O_3, 25 \\degree C, 1.54 \\AA', { subscripts: true }), 'α-Fe2O3, 25 ° C, 1.54 Å');
  // Math: _ and ^ always, Latin letters italic, Greek upright.
  assert.deepEqual(parseRichText('$E_g$'), [{ italic: [{ text: 'E' }] }, { sub: [{ italic: [{ text: 'g' }] }] }]);
  assert.equal(plainRichText('$h\\nu \\geq E_{g}$'), 'hν ≥ Eg');
  assert.deepEqual(parseRichText('x^{2n}'), [{ text: 'x' }, { sup: [{ text: '2n' }] }]);
  // Nested and escaped.
  assert.deepEqual(parseRichText('\\textbf{\\textit{a}}'), [{ bold: [{ italic: [{ text: 'a' }] }] }]);
  assert.equal(plainRichText('50\\% \\$ \\{x\\} a\\_b'), '50% $ {x} a_b');
  // Unknown commands and lone marks stay as written.
  assert.equal(plainRichText('\\foo{bar} $5 and'), '\\foo{bar} $5 and');
  assert.equal(plainRichText('file_name'), 'file_name', 'no subscripts in series names');
  assert.equal(plainRichText('25 \\degree{}C'), '25 °C');
});

test('the text toolbar opens a mark, closes it, or wraps the selection', async () => {
  const { toggleMark, openMarks, MARKS } = await import('../../src/ui/texToolbar.js');
  const bold = MARKS.find((m) => m.id === 'bold');
  const sup = MARKS.find((m) => m.id === 'sup');
  let r = toggleMark('ab', 2, 2, bold);
  assert.deepEqual(r, { text: 'ab\\textbf{', start: 10, end: 10 });
  r = toggleMark(r.text + 'xy', 12, 12, bold);
  assert.equal(r.text, 'ab\\textbf{xy}', 'the second press closes it');
  assert.equal(toggleMark('TiO2', 3, 4, MARKS.find((m) => m.id === 'sub')).text, 'TiO_{2}', 'a selection is wrapped');
  assert.deepEqual(openMarks('\\textbf{a ^{b', 13), ['bold', 'sup']);
  assert.deepEqual(openMarks('\\textbf{a} $x', 13), ['math']);
  // Inside sup, pressing bold opens bold (it does not close sup).
  assert.equal(toggleMark('x^{2', 4, 4, bold).text, 'x^{2\\textbf{');
  assert.equal(toggleMark('x^{2', 4, 4, sup).text, 'x^{2}');
});

test('structures: bonds cut around atom labels, molecules in a grid', async () => {
  const { clipOutsideCircles, layoutGrid } = await import('../../src/chem/structures.js');
  assert.deepEqual(clipOutsideCircles(0, 0, 10, 0, [[10, 0, 2]]).map((p) => p.map((v) => Math.round(v * 100) / 100)), [[0, 0, 8, 0]]);
  assert.deepEqual(clipOutsideCircles(0, 0, 10, 0, [[5, 0, 1]]).map((p) => p.map((v) => Math.round(v))), [[0, 0, 4, 0], [6, 0, 10, 0]]);
  assert.deepEqual(clipOutsideCircles(0, 0, 1, 0, [[0.5, 0, 5]]), [], 'all inside: nothing left');
  // Three of the same size in a wide box: one row; one scale for all.
  const g = layoutGrid([{ w: 100, h: 100 }, { w: 100, h: 100 }, { w: 200, h: 100 }], { x: 0, y: 0, w: 430, h: 120 }, { gap: 10 });
  assert.equal(g.columns, 3);
  assert.ok(Math.abs(g.scale - (430 - 20) / 3 / 200) < 1e-9, `the widest sets the scale: ${g.scale}`);
  const tall = layoutGrid([{ w: 100, h: 100 }, { w: 100, h: 100 }, { w: 100, h: 100 }], { x: 0, y: 0, w: 120, h: 400 }, { gap: 10 });
  assert.equal(tall.columns, 1);
  // A short last row is centred.
  const two = layoutGrid([1, 2, 3].map(() => ({ w: 10, h: 10 })), { x: 0, y: 0, w: 210, h: 210 }, { columns: 2, gap: 10 });
  assert.equal(two.cells[2].x, 55);
  assert.equal(layoutGrid([{ w: 10, h: 10 }], { x: 0, y: 0, w: 1000, h: 1000 }, { maxScale: 0.7 }).scale, 0.7, 'never larger than asked');
});
