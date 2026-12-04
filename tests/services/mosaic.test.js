// services/mosaic.test.js — several figures as one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  panelLetter, svgParts, scopeIds, sharedLegendEntries, layoutMosaic, legendMarkup, composeMosaic, defaultMosaic, richTextMarkup,
} from '../../src/services/mosaic.js';

const fig = (w, h, body = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="x"><defs><clipPath id="plot-clip-area"><rect/></clipPath></defs><g clip-path="url(#plot-clip-area)">${body}</g></svg>`;

test('panelLetter: styles, and past z', () => {
  assert.deepEqual([0, 1, 2].map((k) => panelLetter(k, '(a)')), ['(a)', '(b)', '(c)']);
  assert.equal(panelLetter(3, 'A)'), 'D)');
  assert.equal(panelLetter(0, 'A'), 'A');
  assert.equal(panelLetter(26, 'a'), 'aa');
  assert.equal(panelLetter(0, 'none'), '');
});

test('svgParts and scopeIds: size from the viewBox; ids of each panel apart', () => {
  const p = svgParts(fig(800, 500, '<path d="M0 0"/>'));
  assert.equal(p.width, 800); assert.equal(p.height, 500);
  assert.ok(p.inner.startsWith('<defs>') && p.inner.endsWith('</g>'));
  const s = scopeIds(p.inner, 'm1-');
  assert.ok(s.includes('id="m1-plot-clip-area"') && s.includes('url(#m1-plot-clip-area)'));
  assert.ok(!/id="plot-clip-area"/.test(s));
  assert.equal(scopeIds('<g fill="url(#elsewhere)"/>', 'm0-'), '<g fill="url(#elsewhere)"/>', 'unknown references untouched');
});

test('layoutMosaic: rows of columns, spans, centring and the letter band', () => {
  const L = layoutMosaic([{ w: 800, h: 500 }, { w: 800, h: 500 }, { w: 1616, h: 400, span: 2 }], { columns: 2, gap: 16, band: 20 });
  assert.deepEqual(L.cells[0], { x: 0, y: 20, w: 800, h: 500 });
  assert.deepEqual(L.cells[1], { x: 816, y: 20, w: 800, h: 500 });
  assert.deepEqual(L.cells[2], { x: 0, y: 556, w: 1616, h: 400 });
  assert.equal(L.width, 1616); assert.equal(L.height, 956);
  const small = layoutMosaic([{ w: 800, h: 500 }, { w: 600, h: 400 }], { columns: 2, gap: 10 });
  assert.equal(small.cells[1].x, 810 + 100, 'a smaller panel centred in its place');
});

test('sharedLegendEntries: one entry per sample, then the other curves without repeats', () => {
  const panels = [
    { entries: [{ label: 'TiO2 A', sample: 'A', color: '#2ca02c' }, { label: 'Ref', color: '#000', style: 'solid' }] },
    { entries: [{ label: 'TiO2 A', sample: 'A', color: '#2ca02c' }, { label: 'P25', sample: 'P25', color: '#9467bd' }, { label: 'Ref', color: '#000', style: 'solid' }] },
  ];
  assert.deepEqual(sharedLegendEntries(panels).map((e) => e.label), ['TiO2 A', 'Ref', 'P25']);
});

test('legendMarkup: rows wrap at the width; a column is one entry per row; superscripts as tspans', () => {
  const entries = ['alpha', 'beta', 'gamma', 'delta'].map((label) => ({ label, color: '#000', style: 'solid', marker: 'square' }));
  const measure = () => 60;
  const rows = legendMarkup(entries, { maxWidth: 220, measure });
  assert.equal(rows.height, 8 * 2 + 20 * 2, 'two entries per row');
  const col = legendMarkup(entries, { orientation: 'column', measure });
  assert.equal(col.height, 8 * 2 + 20 * 4);
  assert.ok(col.markup.includes('<path d="M'), 'the marker drawn');
  assert.equal(richTextMarkup('cm^−1 & x'), 'cm<tspan baseline-shift="super" font-size="0.7em">−1</tspan> &amp; x');
});

test('composeMosaic: panels translated, letters, shared legend from the bare figures', () => {
  const m = { ...defaultMosaic(), legend: 'top', panels: [
    { svg: fig(400, 300, 'LEGEND-A'), svgBare: fig(400, 300, 'A'), entries: [{ label: 'S1', sample: 'S1', color: '#f00', style: 'solid' }] },
    { svg: fig(400, 300, 'LEGEND-B'), svgBare: fig(400, 300, 'B'), entries: [{ label: 'S1', sample: 'S1', color: '#f00', style: 'solid' }] },
  ] };
  const out = composeMosaic(m, { measure: () => 30 });
  assert.ok(!out.svg.includes('LEGEND-'), 'panels without their own legends');
  assert.equal((out.svg.match(/class="mosaic-letter"/g) || []).length, 2);
  assert.ok(out.svg.includes('>(a)<') && out.svg.includes('>(b)<'));
  assert.equal((out.svg.match(/<text x[^>]*>S1</g) || []).length, 1, 'one legend entry for the sample');
  assert.ok(out.svg.includes('id="m0-plot-clip-area"') && out.svg.includes('id="m1-plot-clip-area"'));
  assert.equal(out.width, 816);
  const own = composeMosaic({ ...m, legend: 'panels' });
  assert.ok(own.svg.includes('LEGEND-A') && !own.svg.includes('mosaic-legend'));
  const one = composeMosaic({ ...m, panels: m.panels.slice(0, 1) });
  assert.ok(!one.svg.includes('mosaic-letter'), 'a single panel has no letter');
});

test('wrapText and plainText: words kept whole, marks not measured', async () => {
  const { wrapText, plainText } = await import('../../src/services/mosaic.js');
  const measure = (s, size) => s.length * size * 0.5;
  assert.deepEqual(wrapText('uno dos tres cuatro', 50, 10, measure), ['uno dos', 'tres', 'cuatro']);
  assert.deepEqual(wrapText('a\nb', 500, 10, measure), ['a', 'b']);
  assert.equal(plainText('E_(g) = 3.2 eV, cm^−1'), 'Eg = 3.2 eV, cm−1');
});

test('composeMosaic with a poster: header, accent bar, notes, footer around the mosaic', () => {
  const m = { ...defaultMosaic(), legend: 'panels', panels: [{ svg: fig(400, 300, 'A') }, { svg: fig(400, 300, 'B') }] };
  const plain = composeMosaic(m);
  const out = composeMosaic(m, {
    measure: (s, size) => s.length * size * 0.5,
    poster: { title: 'Fotocatalizadores de TiO_2', subtitle: 'Caracterización', authors: 'A. Autor', notes: ['E_g = 3.2 eV', 'k = 0.03 min^−1'], footer: 'Datos sintéticos', padding: 30, accent: '#123456', logo: { href: 'data:image/png;base64,AAAA', aspect: 2 } },
  });
  assert.equal(out.width, plain.width + 60);
  assert.ok(out.height > plain.height + 150);
  assert.ok(out.svg.includes('font-weight="bold"') && out.svg.includes('TiO<tspan baseline-shift="-0.3em"'));
  assert.ok(out.svg.includes('class="poster-mosaic"') && out.svg.includes('<image '));
  assert.equal((out.svg.match(/fill="#123456"/g) || []).length >= 3, true, 'bar, box edge, bullets');
  assert.ok(out.svg.includes('Datos sintéticos'));
});
