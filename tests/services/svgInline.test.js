import test from 'node:test';
import assert from 'node:assert/strict';
import { svgFromDataUrl, svgToDataUrl, fitViewBox, safeHref, cleanUrls, scopeCss, svgInText, svgAspect } from '../../src/services/svgInline.js';

test('SVG pictures: data URLs read back, in both encodings', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 5"><text>λ ≈ 5 Å</text></svg>';
  assert.equal(svgFromDataUrl(svgToDataUrl(svg)), svg, 'base64, Unicode kept');
  assert.equal(svgFromDataUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`), svg, 'percent-encoded');
  assert.equal(svgFromDataUrl('data:image/png;base64,AAAA'), null, 'not an SVG');
});

test('a picture fits its box as the <image> did (meet, centred)', () => {
  // A 2:1 drawing in a square box: as wide as the box, centred down.
  assert.deepEqual(fitViewBox([0, 0, 200, 100], 10, 10, 100, 100), { s: 0.5, tx: 10, ty: 35 });
  // Its viewBox may not start at 0.
  assert.deepEqual(fitViewBox([50, 20, 100, 100], 0, 0, 200, 200), { s: 2, tx: -100, ty: -40 });
  assert.equal(fitViewBox([0, 0, 0, 10], 0, 0, 10, 10), null);
});

test('nothing in a picture reaches out', () => {
  assert.ok(safeHref('#g1'));
  assert.ok(safeHref('data:image/png;base64,AAAA'));
  for (const bad of ['http://x/y.png', 'javascript:alert(1)', 'data:text/html,<b>', 'file:///etc/passwd', '//cdn/x']) assert.ok(!safeHref(bad), bad);
  assert.equal(cleanUrls('fill:url(#a);stroke:url("http://evil/x")', (id) => `p-${id}`), 'fill:url(#p-a);stroke:none');
});

test("a picture's CSS touches only the picture", () => {
  const css = '@import url(http://x/y.css); /* c */ .st0{fill:#c00} path, #g1 {stroke:url(http://e/x)} @media print { .st1{fill:red} } text{font-size:8px}';
  const out = scopeCss(css, 'vi1', 'vi1-');
  assert.equal(out, '.vi1 .vi1-st0 {fill:#c00}\n.vi1 path, .vi1 #vi1-g1 {stroke:none}\n.vi1 text {font-size:8px}');
  assert.doesNotMatch(out, /@import|@media|http/);
});

test('pasted markup: the <svg> is found, and its proportions', () => {
  const html = '<html><body><!--StartFragment--><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><rect/></svg><!--EndFragment--></body></html>';
  assert.equal(svgInText(html), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><rect/></svg>');
  assert.equal(svgInText('just text'), null);
  assert.equal(svgAspect('<svg viewBox="0 0 300 120">'), 2.5);
  assert.equal(svgAspect('<svg width="40" height="20">'), 2);
  assert.equal(svgAspect('<svg>'), 0);
});
