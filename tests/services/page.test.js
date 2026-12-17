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
  assert.equal(formatEstimate(3.21234, 0.0234), '3.21 ± 0.02');
  assert.equal(formatEstimate(3.21234, 0.0134), '3.212 ± 0.013');
  assert.equal(formatEstimate(3.21234, 0.234), '3.2 ± 0.2');
  assert.equal(formatEstimate(1234.5, 12), '1235 ± 12');
  assert.equal(formatEstimate(2.5), '2.5');
  const results = flattenResults([{ op: 'bandgap.tauc', step: 1, column: 2, result: { values: { band_gap: { value: 2.931, stderr: 0.014, unit: 'eV' }, r2: 0.998, points: [1, 2] } } }], (c) => `S${c}`);
  assert.deepEqual(results.map((r) => r.key), ['band_gap', 'r2']);
  const from = { panel: 1, op: 'bandgap.tauc', key: 'band_gap', series: 'S2' };
  assert.equal(boundResult(from, [results]).value, 2.931);
  const page = { format: 'a4', blocks: [{ type: 'key', from, label: 'E_g', at: { col: 1, row: 1, cols: 3, rows: 3 } }] };
  assert.match(renderPage(page, { panelResults: [results] }).svg, /2\.931 ± 0\.014 eV/);
  const moved = flattenResults([{ op: 'bandgap.tauc', column: 2, result: { values: { band_gap: { value: 3.05, stderr: 0.02, unit: 'eV' } } } }], (c) => `S${c}`);
  assert.match(renderPage(page, { panelResults: [moved] }).svg, /3\.05 ± 0\.02 eV/);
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
