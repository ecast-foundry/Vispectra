import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePage, renderPage, blockBox, pageAreas, snapToGrid, toMm, layoutText, contrast, posterToPage, minReadablePt, MM_TO_PX } from '../../src/services/page.js';

test('formats and units: A0 portrait and landscape, a journal column, custom sizes', () => {
  const a0 = resolvePage({ format: 'a0' });
  assert.deepEqual([a0.width, a0.height], [841, 1189]);
  const l = resolvePage({ format: 'a0', orientation: 'landscape' });
  assert.deepEqual([l.width, l.height], [1189, 841]);
  assert.deepEqual([resolvePage({ format: 'slide_16_9' }).width > 300, resolvePage({ format: 'ga_elsevier' }).width > 300], [true, true]);
  assert.equal(resolvePage({ format: 'acs_single' }).height, null);
  const c = resolvePage({ format: 'custom', width: 36, height: 48, unit: 'in' });
  assert.ok(Math.abs(c.width - 914.4) < 1e-9 && Math.abs(c.height - 1219.2) < 1e-9);
  assert.equal(toMm(72, 'pt'), 25.4);
  assert.equal(resolvePage({ format: 'nope' }).format, 'a0');
});

test('the grid: cells, spans and snapping', () => {
  const p = resolvePage({ format: 'a4', margin: 10, grid: { columns: 2, rows: 2, gutter: 10 } });
  const a = pageAreas(p);
  assert.deepEqual(blockBox({ at: { col: 1, row: 1, cols: 1, rows: 1 } }, p, a), { x: 10, y: 10, w: 90, h: 133.5 });
  assert.deepEqual(blockBox({ at: { col: 2, row: 1, cols: 1, rows: 2 } }, p, a), { x: 110, y: 10, w: 90, h: 277 });
  assert.deepEqual(blockBox({ at: { col: 1, row: 1, cols: 9, rows: 1 } }, p, a).w, 190, 'a span past the grid stops at its edge');
  assert.deepEqual(snapToGrid(112, 150, p, a), { col: 2, row: 2 });
});

test('text: paragraphs, bullets and shrinking to fit; a long text that does not fit is said', () => {
  const lay = layoutText('one two three\n\n- a bullet', 1000, 20, 1.2);
  assert.equal(lay.lines.filter((l) => l.bullet).length, 1);
  assert.ok(lay.lines.some((l) => l.gap));
  const long = 'word '.repeat(400);
  const page = { format: 'a4', grid: { columns: 1, rows: 10 }, blocks: [{ type: 'text', text: long, at: { col: 1, row: 1, cols: 1, rows: 1 } }] };
  assert.ok(renderPage(page).problems.some((q) => q.code === 'PAGE_TEXT_OVERFLOW'));
  page.blocks[0].fit = 'shrink';
  const r = renderPage(page);
  assert.ok(!r.problems.some((q) => q.code === 'PAGE_TEXT_OVERFLOW'));
  assert.ok(r.problems.some((q) => q.code === 'PAGE_TEXT_SMALL'), 'shrunk below what reads at A4');
});

test('checks: off the page, across the safe area, overlaps, low contrast, a missing picture or panel', () => {
  const r = renderPage({
    format: 'a3', safe: 10,
    blocks: [
      { type: 'text', text: 'Pale', color: '#dddddd', box: [20, 20, 100, 40] },
      { type: 'text', text: 'Over', box: [60, 30, 100, 40] },
      { type: 'text', text: 'Edge', box: [2, 200, 50, 20] },
      { type: 'text', text: 'Off', box: [280, 380, 50, 50] },
      { type: 'picture', src: 'nope.png', box: [20, 300, 50, 50] },
      { type: 'panel', panel: 3, box: [100, 300, 50, 50] },
    ],
  });
  const codes = r.problems.map((q) => q.code);
  for (const c of ['PAGE_LOW_CONTRAST', 'PAGE_OVERLAP', 'PAGE_OUTSIDE_SAFE', 'PAGE_OUTSIDE_PAGE', 'PAGE_PICTURE_MISSING', 'PAGE_NO_ALT', 'PAGE_PANEL_MISSING']) assert.ok(codes.includes(c), c);
  assert.ok(contrast('#000000', '#ffffff') > 20);
});

test('a picture below 150 dpi at print size is said; real size in px; bleed and crop marks widen the drawing', () => {
  const images = { 'm.png': { href: 'data:image/png;base64,AA', width: 300, height: 300 } };
  const low = renderPage({ format: 'a0', blocks: [{ type: 'picture', src: 'm.png', alt: 'x', box: [100, 100, 300, 300] }] }, { images });
  assert.ok(low.problems.some((q) => q.code === 'PAGE_PICTURE_DPI'));
  const a4 = renderPage({ format: 'a4' });
  assert.ok(Math.abs(a4.width - 210 * MM_TO_PX) < 0.01);
  const bled = renderPage({ format: 'a4', bleed: 3, crop_marks: true });
  assert.ok(bled.width > a4.width + 6 * MM_TO_PX);
  assert.match(bled.svg, /page-crop-marks/);
  assert.equal(minReadablePt(841), 24);
});

test('a panel is drawn scaled into its box; its smallest text at print size is checked', () => {
  const panel = '<svg viewBox="0 0 800 500" width="800" height="500"><text font-size="12px">1</text></svg>';
  const r = renderPage({ format: 'a0', blocks: [{ type: 'panel', panel: 1, box: [50, 50, 100, 62.5] }] }, { panels: [panel] });
  assert.match(r.svg, /scale\(/);
  assert.ok(r.problems.some((q) => q.code === 'PAGE_PANEL_TEXT_SMALL'), 'a screen figure shrunk onto an A0 reads too small');
});

test('a panel whose lines print too thin is said, as the figure check does (plot/checks.js)', () => {
  // Groups pass their size on: the text inherits 30 px, the line 1 px.
  const panel = '<svg viewBox="0 0 400 250" width="400" height="250"><g font-size="30px" stroke-width="1"><text>Big</text><line stroke="#000" x2="10"/></g></svg>';
  const box = (w) => renderPage({ format: 'a4', blocks: [{ type: 'panel', panel: 1, box: [10, 10, w, w * 0.625] }] }, { panels: [panel] });
  const thin = box(30); // 400 px into 30 mm: lines of 0.22 pt
  assert.ok(thin.problems.some((q) => q.code === 'PAGE_PANEL_LINE_THIN'));
  const wide = box(150);
  assert.ok(!wide.problems.some((q) => q.code === 'PAGE_PANEL_LINE_THIN' || q.code === 'PAGE_PANEL_TEXT_SMALL'));
});

test("today's poster becomes blocks: title, mosaic, notes, footer, QR", () => {
  const page = posterToPage({ title: 'T', subtitle: 'S', notes: ['a', 'b'], footer: 'F', qr: { url: 'https://x' } });
  const types = page.blocks.map((b) => b.type);
  for (const t of ['text', 'mosaic', 'shape', 'qr']) assert.ok(types.includes(t), t);
  const r = renderPage(page, { mosaic: '<svg viewBox="0 0 100 60"></svg>', qr: () => ({ d: 'M0 0h1v1h-1z', size: 1 }) });
  assert.match(r.svg, /<svg/);
  assert.ok(!r.problems.some((q) => q.severity === 'error'), JSON.stringify(r.problems.filter((q) => q.severity === 'error')));
});

test('a key number bound to a panel result: value ± error rounded to the error, redrawn with new results', async () => {
  const { flattenResults, formatEstimate, boundResult } = await import('../../src/services/page.js');
  assert.equal(formatEstimate(3.21234, 0.0234), '3.212 ± 0.023', 'as the Results panel: the error to 2 figures');
  assert.equal(formatEstimate(1234.5, 12), '1235 ± 12');
  assert.equal(formatEstimate(2.5), '2.5');
  const results = flattenResults([{ op: 'bandgap.tauc', step: 1, column: 2, result: { values: { band_gap: { value: 2.931, stderr: 0.014, unit: 'eV' }, r2: 0.998, points: [1, 2] } } }], (c) => `S${c}`);
  assert.deepEqual(results.map((r) => r.key), ['band_gap', 'r2']);
  const from = { panel: 1, op: 'bandgap.tauc', key: 'band_gap', series: 'S2' };
  assert.equal(boundResult(from, [results]).value, 2.931);
  const page = { format: 'a4', blocks: [{ type: 'key', from, label: 'E_g', at: { col: 1, row: 1, cols: 3, rows: 3 } }] };
  assert.match(renderPage(page, { panelResults: [results] }).svg, /2\.931 ± 0\.014 eV/);
  const moved = flattenResults([{ op: 'bandgap.tauc', column: 2, result: { values: { band_gap: { value: 3.05, stderr: 0.02, unit: 'eV' } } } }], (c) => `S${c}`);
  assert.match(renderPage(page, { panelResults: [moved] }).svg, /3\.050 ± 0\.020 eV/);
  assert.ok(renderPage(page, { panelResults: [[]] }).problems.some((q) => q.code === 'PAGE_KEY_UNBOUND'));
});

test('page templates: each draws without errors, keeps the title, binds its key number, fits its format', async () => {
  const { pageTemplate, PAGE_TEMPLATE_IDS, firstResultOf } = await import('../../src/services/pageTemplates.js');
  const panels = [{ results: [] }, { results: [{ op: 'bandgap.tauc', key: 'band_gap', series: 'S', value: 2.9, stderr: 0.01, unit: 'eV' }] }];
  const from = firstResultOf(panels);
  assert.deepEqual(from, { panel: 2, op: 'bandgap.tauc', key: 'band_gap', series: 'S' });
  const svg = '<svg viewBox="0 0 800 500" width="800" height="500"><text font-size="12px">1</text></svg>';
  const panelResults = [[], [{ op: 'bandgap.tauc', key: 'band_gap', series: 'S', value: 2.9, stderr: 0.01, unit: 'eV' }]];
  for (const id of PAGE_TEMPLATE_IDS) {
    const page = pageTemplate(id, { say: (k) => k, panels: 2, firstResult: from, keep: { title: 'My title' } });
    const r = renderPage(page, { panels: [svg, svg], mosaic: svg, panelResults, contentHeight: 120, qr: () => ({ d: 'M0 0h1v1h-1z', size: 1 }) });
    assert.ok(!r.problems.some((q) => q.severity === 'error' && q.code !== 'PAGE_QR_MISSING'), `${id}: ${JSON.stringify(r.problems.filter((q) => q.severity === 'error'))}`);
    assert.ok(!r.problems.some((q) => q.code === 'PAGE_OUTSIDE_PAGE' || q.code === 'PAGE_OVERLAP'), `${id}: ${JSON.stringify(r.problems.filter((q) => ['PAGE_OUTSIDE_PAGE', 'PAGE_OVERLAP'].includes(q.code)))}`);
    if (page.blocks.some((b) => b.type === 'key')) assert.match(r.svg, /2\.900 ± 0\.010|2\.90 ± 0\.01/, id);
    if (id.startsWith('poster')) assert.match(r.svg, /My title/, id);
  }
});

test('a table block: from a panel result table (chosen columns, rows cut, values ± error) or typed', async () => {
  const { resultTables, tableCells } = await import('../../src/services/page.js');
  const results = [{ op: 'peaks.find', column: 1, result: { xUnit: 'deg2theta', values: { count: 3, peaks: [
    { x: 25.31, height: 3.2, fwhm: { value: 0.412, stderr: 0.013, unit: 'deg2theta' }, area: 10 },
    { x: 37.8, height: 1.1, fwhm: { value: 0.5, stderr: 0.05, unit: 'deg2theta' }, area: 4 },
    { x: 48.05, height: 1.4, fwhm: { value: 0.47, stderr: 0.02, unit: 'deg2theta' }, area: 5 },
  ] } } }];
  const tables = resultTables(results, (c) => `S${c}`);
  assert.equal(tables.length, 1);
  assert.deepEqual(tables[0].columns, ['x', 'height', 'fwhm', 'area']);
  const cells = tableCells({ from: { panel: 1, op: 'peaks.find', key: 'peaks' }, columns: ['x', 'fwhm'], max_rows: 2 }, { panelTables: [tables], label: (k) => k.toUpperCase() });
  assert.deepEqual(cells.header, ['X (°2θ)', 'FWHM (°2θ)']);
  assert.deepEqual(cells.rows, [['25.31', '0.412 ± 0.013'], ['37.8', '0.500 ± 0.050']]);
  assert.equal(cells.more, 1);
  const fit = resultTables([{ op: 'fit.trend', column: 2, result: { values: { parameters: [{ name: 'a', value: 0.93957, value_se: 0.0035706 }] } } }]);
  assert.deepEqual(fit[0].columns, ['name', 'value'], 'value_se joins value');
  assert.deepEqual(tableCells({ from: { panel: 1, key: 'parameters' } }, { panelTables: [fit] }).rows, [['a', '0.9396 ± 0.0036']]);
  const typed = tableCells({ text: 'A | B\n1 | 2\n3\t4' });
  assert.deepEqual(typed, { header: ['A', 'B'], rows: [['1', '2'], ['3', '4']], more: 0 });
  const page = { format: 'a4', blocks: [{ type: 'table', from: { panel: 1, key: 'peaks' }, at: { col: 1, row: 1, cols: 3, rows: 4 } }] };
  const r = renderPage(page, { panelTables: [tables] });
  assert.match(r.svg, /0\.412 ± 0\.013/);
  assert.ok(renderPage(page, { panelTables: [[]] }).problems.some((q) => q.code === 'PAGE_TABLE_UNBOUND'));
});

test('an authors block: names with affiliation numbers and *, the affiliations, ORCID checked', async () => {
  const { authorsText, orcidValid } = await import('../../src/services/page.js');
  assert.ok(orcidValid('0000-0002-1825-0097'), 'ORCID\'s own example');
  assert.ok(orcidValid('https://orcid.org/0000-0001-5109-3700'));
  assert.ok(!orcidValid('0000-0002-1825-0098'), 'wrong check digit');
  const b = {
    authors: [{ name: 'Ana Pérez', affiliations: '1,2', corresponding: true, orcid: '0000-0002-1825-0097' }, { name: 'Luis Gómez', affiliations: [2], orcid: '0000-0002-1825-0098' }],
    affiliations: ['Uni A, City', 'Lab B, Town'], contact: 'ana@uni.example',
  };
  const at = authorsText(b);
  assert.equal(at.names, 'Ana Pérez^{1,2,*}, Luis Gómez^{2}');
  assert.equal(at.affiliations.split('\n')[0], '^{1}Uni A, City');
  assert.match(at.affiliations, /\^\{\*\}ana@uni\.example/);
  assert.deepEqual(at.bad, ['Luis Gómez']);
  assert.equal(authorsText({ authors: [{ name: 'X', affiliations: [1] }], affiliations: ['Only one'] }).names, 'X', 'one affiliation: no numbers');
  const r = renderPage({ format: 'a4', blocks: [{ type: 'authors', ...b, at: { col: 1, row: 1, cols: 3, rows: 3 } }] });
  assert.match(r.svg, /Ana Pérez/);
  assert.ok(r.problems.some((q) => q.code === 'PAGE_ORCID_INVALID' && q.params.name === 'Luis Gómez'));
});

test('a logo strip: one height, even space, each checked; the page names its pictures for the folder', async () => {
  const { pagePictureNames } = await import('../../src/services/page.js');
  const page = { format: 'a4', background: { picture: 'bg.jpg' }, blocks: [
    { type: 'picture', src: 'scheme.png', at: { col: 1, row: 1, cols: 1, rows: 1 } },
    { type: 'logos', logos: [{ src: 'a.png', alt: 'A' }, { src: 'b.svg' }, { src: 'a.png' }], at: { col: 1, row: 10, cols: 3, rows: 2 } },
  ] };
  assert.deepEqual(pagePictureNames(page), ['scheme.png', 'a.png', 'b.svg', 'bg.jpg']);
  const images = { 'a.png': { href: 'data:image/png;base64,AA', width: 40, height: 20 }, 'b.svg': { href: 'data:image/png;base64,BB', width: 0, height: 0, aspect: 1 } };
  const r = renderPage({ ...page, blocks: [page.blocks[1]] }, { images });
  const imgs = [...r.svg.matchAll(/<image x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
  assert.equal(imgs.length, 3);
  assert.ok(imgs.every((q) => Math.abs(q[3] - imgs[0][3]) < 0.01), 'one height');
  assert.ok(Math.abs(imgs[0][2] / imgs[0][3] - 2) < 0.01 && Math.abs(imgs[1][2] / imgs[1][3] - 1) < 0.01, 'each keeps its aspect');
  const gaps = [imgs[1][0] - (imgs[0][0] + imgs[0][2]), imgs[2][0] - (imgs[1][0] + imgs[1][2])];
  assert.ok(Math.abs(gaps[0] - gaps[1]) < 0.01, 'even space');
  assert.ok(r.problems.some((q) => q.code === 'PAGE_PICTURE_DPI' && q.params.name === 'a.png'), 'a 40 px logo is too few pixels');
  assert.ok(r.problems.some((q) => q.code === 'PAGE_NO_ALT' && q.params.name === 'b.svg'));
});

test('references: \\cite becomes [n] by first use, the list in that order, unknown and uncited flagged', () => {
  const bib = '@article{a, author={Asahi, R.}, title={T1}, journal={Science}, year={2001}, volume={293}, pages={269}}\n@article{b, author={Tauc, J.}, title={T2}, journal={PSS}, year={1966}}\n@article{c, author={Nobody, N.}, title={T3}, journal={J}, year={2000}}';
  const page = { format: 'a4', blocks: [
    { type: 'text', text: 'Doping \\cite{b} and visible light \\cite{a,b}; also \\cite{zz}.', at: { col: 1, row: 1, cols: 3, rows: 2 } },
    { type: 'references', bibtex: bib, style: 'short', heading: 'References', at: { col: 1, row: 10, cols: 3, rows: 3 } },
  ] };
  const r = renderPage(page);
  assert.match(r.svg, /Doping \[1\] and visible light \[1,2\]; also \[\?\]/);
  assert.match(r.svg, /\[1\] Tauc/);
  assert.match(r.svg, /\[2\] Asahi/);
  assert.doesNotMatch(r.svg, /Nobody/, 'only the cited ones');
  assert.ok(r.problems.some((q) => q.code === 'PAGE_CITE_UNKNOWN' && q.params.key === 'zz' && q.block === 0));
  assert.ok(r.problems.some((q) => q.code === 'PAGE_REF_UNCITED' && q.params.key === 'c' && q.block === 1));
  const all = renderPage({ ...page, blocks: [page.blocks[0], { ...page.blocks[1], only_cited: false }] });
  assert.match(all.svg, /\[3\] Nobody/);
});

test('tiles: an A0 on A4 sheets, the fewer sheets orientation, overlap to glue, every part covered', async () => {
  const { tilePlan } = await import('../../src/services/page.js');
  const p = tilePlan(841, 1189, { sheet: 'a4', margin: 8, overlap: 10 });
  assert.equal(p.tiles.length, p.cols * p.rows);
  assert.ok(p.cols * p.rows <= 25, `${p.cols}×${p.rows}`);
  const last = p.tiles[p.tiles.length - 1];
  assert.ok(last.x + last.w >= 841 && last.y + last.h >= 1189, 'the page is covered');
  assert.equal(p.tiles[1].x, p.cell[0] - 10, 'neighbours overlap by 10 mm');
  assert.deepEqual([p.tiles[0].label, p.tiles[p.cols].label], ['A1', 'B1']);
  const one = tilePlan(150, 100, { sheet: 'letter' });
  assert.equal(one.tiles.length, 1);
});

test('flowing text, numbered lists, arrows, equations, structures, credit and scale bar', () => {
  const words = Array.from({ length: 120 }, (_, i) => `palabra${i}`).join(' ');
  const flow = renderPage({ format: 'a4', blocks: [
    { id: 'c1', type: 'text', text: words, next: 'c2', at: { col: 1, row: 1, cols: 1, rows: 1 } },
    { id: 'c2', type: 'text', text: '', at: { col: 2, row: 1, cols: 1, rows: 12 } },
  ] });
  assert.match(flow.svg, /palabra0\b/);
  assert.match(flow.svg, /palabra119/, 'the rest went on to the second column');
  assert.ok(!flow.problems.some((q) => q.code === 'PAGE_TEXT_OVERFLOW'), 'nothing left over');
  const g1 = flow.svg.split('data-block="c2"')[0];
  assert.doesNotMatch(g1, /palabra119/, 'the first column keeps only what fits');

  const list = renderPage({ format: 'a4', blocks: [{ type: 'text', text: '1. uno\n2. dos', at: { col: 1, row: 1, cols: 3, rows: 2 } }] });
  assert.match(list.svg, />1\.<\/text>/);

  const arrow = renderPage({ format: 'a4', blocks: [{ type: 'shape', shape: 'arrow', dir: 'down', at: { col: 1, row: 1, cols: 1, rows: 2 } }] });
  assert.match(arrow.svg, /<path d="M[\d.]+ [\d.]+ L/);

  const eq = renderPage({ format: 'a4', blocks: [{ type: 'equation', tex: '(\\alpha h\\nu)^{1/n} = A(h\\nu - E_{g})', at: { col: 1, row: 1, cols: 3, rows: 1 } }] });
  assert.match(eq.svg, /CMU Serif/);

  const mol = renderPage({ format: 'a4', blocks: [{ type: 'structure', smiles: 'c1ccccc1', caption: 'benzene', at: { col: 1, row: 1, cols: 1, rows: 2 } }] }, { structure: () => '<path d="M0 0L1 1"/>' });
  assert.match(mol.svg, /M0 0L1 1/);
  assert.ok(renderPage({ format: 'a4', blocks: [{ type: 'structure', smiles: 'x', at: { col: 1, row: 1, cols: 1, rows: 1 } }] }).problems.some((q) => q.code === 'PAGE_STRUCTURE_BAD'));

  const pic = renderPage({ format: 'a4', blocks: [{ type: 'picture', src: 'sem.png', alt: 'SEM', credit: 'Photo: Lab B', scale_bar: { length: 1, unit: 'µm', pixel: 0.01 }, at: { col: 1, row: 1, cols: 3, rows: 6 } }] },
    { images: { 'sem.png': { href: 'data:image/png;base64,AA', width: 1000, height: 800 } } });
  assert.match(pic.svg, /Photo: Lab B/);
  assert.match(pic.svg, />1 µm<\/text>/);
});

test('a cropped picture, a call-out pointing at a panel, a panel older than its data', () => {
  const images = { 'sem.png': { href: 'data:image/png;base64,AA', width: 1000, height: 1000 } };
  const r = renderPage({ format: 'a4', blocks: [{ type: 'picture', src: 'sem.png', alt: 'SEM', crop: [0.25, 0, 0.25, 0.5], at: { col: 1, row: 1, cols: 1, rows: 2 } }] }, { images });
  assert.match(r.svg, /viewBox="250 0 500 500"/, 'the window on the picture');
  const c = renderPage({ format: 'a4', blocks: [
    { id: 'p', type: 'panel', panel: 1, at: { col: 1, row: 1, cols: 2, rows: 4 } },
    { id: 't', type: 'text', text: 'Look here', pointer: { block: 'p', x: 0.5, y: 0.5 }, at: { col: 3, row: 6, cols: 1, rows: 1 } },
  ] }, { panels: ['<svg viewBox="0 0 100 50" width="100" height="50"><text font-size="12px">1</text></svg>'], stalePanels: [0] });
  assert.match(c.svg, /<circle cx="[\d.]+" cy="[\d.]+" r="[\d.]+" fill="#[0-9a-f]{6}"\/>/);
  assert.ok(c.problems.some((q) => q.code === 'PAGE_PANEL_STALE' && q.params.panels === '1'));
});
