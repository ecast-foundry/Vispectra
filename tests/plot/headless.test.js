import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../src/science/index.js';
import { createDocument, serialize, parseMarkup, setFontLoader, measureText, fontKey } from '../../src/plot/vdom.js';
import { readFontMetrics, textEm } from '../../src/plot/fontMetrics.js';
import { figureSVG } from '../../src/plot/headless.js';
import { plotTable } from '../../src/plot/plotTable.js';

const FONTS = new URL('../../assets/fonts/pdf/', import.meta.url);
const bytes = (rel) => { const b = fs.readFileSync(new URL(rel, FONTS)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
setFontLoader(bytes);

test('font metrics from the bundled files: widths and heights in ems', () => {
  const m = readFontMetrics(bytes('tinos/Tinos_400Regular.ttf'));
  assert.equal(m.unitsPerEm, 2048);
  assert.ok(Math.abs(textEm(m, 'M') - 0.889) < 0.01, 'Times M is 0.889 em');
  assert.ok(m.ascent > 0.8 && m.descent > 0.15);
  assert.ok(measureText('Wavelength (nm)', 16, "'Times New Roman', serif") > 100);
  assert.equal(fontKey("'KaTeX_Main', serif"), 'cm');
  assert.equal(fontKey('system-ui, sans-serif'), 'sans');
  assert.ok(measureText('abc', 16, 'serif', 'bold') > measureText('abc', 16, 'serif'), 'bold is wider');
});

test('the small SVG DOM: build, select, measure, write and read back', () => {
  const d = createDocument();
  const svg = d.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const g = d.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', 'translate(10,20)');
  const tx = d.createElementNS('http://www.w3.org/2000/svg', 'text');
  tx.setAttribute('font-size', '20px');
  tx.setAttribute('font-family', 'serif');
  tx.setAttribute('text-anchor', 'middle');
  tx.textContent = 'A & B';
  g.appendChild(tx);
  svg.appendChild(g);
  tx.dataset.edit = 'title';
  tx.classList.add('t1');
  assert.equal(svg.querySelectorAll('g .t1').length, 1);
  assert.equal(svg.querySelector('[data-edit=title]'), tx);
  const b = tx.getBBox();
  assert.ok(Math.abs(b.x + b.width / 2) < 1e-9, 'centred on x = 0');
  assert.ok(b.y < 0 && b.height > 20);
  assert.equal(svg.getBBox().x, b.x + 10, 'a group moves its children');
  const text = serialize(svg, { root: true });
  assert.match(text, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg">/);
  assert.match(text, /A &amp; B/);
  const [back] = parseMarkup(text);
  assert.equal(back.querySelector('text').textContent, 'A & B');
  const defs = d.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = '<clipPath id="c"><rect x="1" y="2" width="3" height="4" /></clipPath>';
  assert.equal(defs.querySelector('#c rect').getAttribute('height'), '4');
});

test('a figure without a browser: curves, axes, legend, what the steps drew', () => {
  const x = Array.from({ length: 101 }, (_, i) => 400 + 2 * i);
  const y = x.map((v) => Math.exp(-(((v - 500) / 30) ** 2)));
  const base = x.map(() => 0.1);
  const r = figureSVG({
    columns: [x, y], xIndex: 0, yIndices: [1], labels: { 1: 'Sample A' }, units: { xUnit: 'nm', yQuantity: 'absorbance' },
    overlays: [{ name: 'baseline', column: 1, step: 0, values: base }],
    patch: { graphConfig: { title: 'E_{g} test' }, frame: { width: 640, height: 400 } },
    t: (k, p) => (k === 'sci.overlay.baseline' ? `Baseline · ${p.series}` : k),
  });
  assert.equal(r.width, 640);
  assert.match(r.svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"[^>]* width="640" height="400"/);
  assert.match(r.svg, /<rect width="640" height="400" fill="#ffffff"\/>/);
  assert.ok((r.svg.match(/<path /g) || []).length >= 2, 'the curve and the baseline');
  assert.match(r.svg, />Sample A</);
  assert.match(r.svg, />Baseline · Sample A</);
  assert.match(r.svg, /<tspan[^>]*baseline-shift[^>]*>g<\/tspan>/, 'E_{g} as a subscript');
  // Every figure starts from the defaults: the title does not carry over.
  const again = figureSVG({ columns: [x, y], xIndex: 0, yIndices: [1], labels: { 1: 'A' } });
  assert.doesNotMatch(again.svg, /E_\{g\} test|>E</);
  assert.match(again.svg, /width="800" height="500"/);
});

test('the figure table: overlays styled from their series, one legend entry per fit', () => {
  const tb = plotTable({
    columns: [[1, 2, 3], [4, 5, 6]], xIndex: 0, yIndices: [1],
    overlays: [{ name: 'fit_component', column: 1, step: 2, index: 1, values: [1, 1, 1] }, { name: 'fit_component', column: 1, step: 2, index: 2, values: [2, 2, 2] }],
    seriesConfig: { 1: { color: '#ff0000', width: 2 } }, t: (k, p) => `${k}:${p?.n ?? ''}`,
  });
  assert.deepEqual(tb.yIndices, [1, 2, 3]);
  assert.equal(tb.overlayConfig[2].color, '#ff0000');
  assert.equal(tb.overlayConfig[2].style, 'dashed');
  assert.equal(tb.overlayConfig[2].legendGroup, tb.overlayConfig[3].legendGroup);
  assert.equal(tb.overlayConfig[3].legendGroupLabel, 'sci.overlay.fit_components:2');
});
