// services/pdfFonts.test.js — Unicode fonts for the PDF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cmapCoverage, splitByCoverage, fontKeyOf, styleKey, PDF_FONTS } from '../../src/services/pdfFonts.js';
import { getFontStack } from '../../src/plot/renderer.js';

/** A TrueType file with only a format-4 cmap: A–Z, λ (mapped to glyph 0: absent), μ, end. */
function tinyFont() {
  const segs = [[0x41, 0x5a, (1 - 0x41) & 0xffff, 0], [0x3bb, 0x3bb, 0, 6], [0x3bc, 0x3bc, 0, 6], [0xffff, 0xffff, 1, 0]];
  const glyphIds = [0, 7];
  const n = segs.length;
  const sub = 16 + 8 * n + 2 * glyphIds.length;
  const buf = new ArrayBuffer(12 + 16 + 12 + sub);
  const dv = new DataView(buf);
  dv.setUint16(4, 1);
  [...'cmap'].forEach((c, i) => dv.setUint8(12 + i, c.charCodeAt(0)));
  dv.setUint32(12 + 8, 28);
  dv.setUint16(28 + 2, 1); dv.setUint16(28 + 4, 3); dv.setUint16(28 + 6, 1); dv.setUint32(28 + 8, 12);
  const at = 40;
  dv.setUint16(at, 4); dv.setUint16(at + 2, sub); dv.setUint16(at + 6, 2 * n);
  segs.forEach(([start, end, delta, ro], i) => {
    dv.setUint16(at + 14 + 2 * i, end);
    dv.setUint16(at + 16 + 2 * n + 2 * i, start);
    dv.setUint16(at + 16 + 4 * n + 2 * i, delta);
    dv.setUint16(at + 16 + 6 * n + 2 * i, ro);
  });
  glyphIds.forEach((g, k) => dv.setUint16(at + 16 + 8 * n + 2 * k, g));
  return buf;
}

test('cmapCoverage: format 4 with deltas and range offsets', () => {
  const has = cmapCoverage(tinyFont());
  assert.equal(has(0x41), true);
  assert.equal(has(0x5a), true);
  assert.equal(has(0x61), false, 'a is not there');
  assert.equal(has(0x3bb), false, 'λ maps to glyph 0');
  assert.equal(has(0x3bc), true, 'μ through the glyph array');
  assert.equal(has(0x1f600), false);
});

test('splitByCoverage: runs of the main font and of the fallback', () => {
  const has = (cp) => cp < 0x80;
  assert.deepEqual(splitByCoverage('E ≈ 3 eV', has), [{ text: 'E ', fallback: false }, { text: '≈', fallback: true }, { text: ' 3 eV', fallback: false }]);
  assert.deepEqual(splitByCoverage('λλx', has, () => false), [{ text: 'λλx', fallback: false }], 'nothing better to use');
});

test('fontKeyOf and styleKey follow the figure fonts', () => {
  assert.equal(fontKeyOf(getFontStack('cm')), 'cm');
  assert.equal(fontKeyOf(getFontStack('serif')), 'serif');
  assert.equal(fontKeyOf(getFontStack('sans')), 'sans');
  assert.equal(fontKeyOf(getFontStack('default')), 'cm');
  assert.equal(styleKey('bold', 'italic'), 'bolditalic');
  assert.equal(styleKey('700', ''), 'bold');
  assert.equal(styleKey('', ''), 'normal');
  for (const set of Object.values(PDF_FONTS)) assert.deepEqual(Object.keys(set.files).sort(), ['bold', 'bolditalic', 'italic', 'normal']);
});

test('fontSizeOf: px, plain numbers, em and % of the parent', async () => {
  const { fontSizeOf } = await import('../../src/services/pdfFonts.js');
  const node = (size, parentNode = null) => ({ nodeType: 1, parentNode, getAttribute: (k) => (k === 'font-size' ? size : null) });
  const text = node('20px');
  assert.equal(fontSizeOf(text), 20);
  assert.equal(fontSizeOf(node('0.7em', text)), 14);
  assert.equal(fontSizeOf(node('50%', node(null, text))), 10);
  assert.equal(fontSizeOf(node('12')), 12);
  assert.equal(fontSizeOf(node(null)), 16, 'the default');
});

test('page fonts: Inter and Source Serif 4 embed as themselves, Arimo and Tinos as the Arial and Times sets', async () => {
  const { fontKeyOf, PDF_FONTS } = await import('../../src/services/pdfFonts.js');
  const { pageFontStack, PAGE_FONTS } = await import('../../src/services/page.js');
  const keys = Object.fromEntries(PAGE_FONTS.map((f) => [f, fontKeyOf(pageFontStack(f))]));
  assert.deepEqual(keys, { sans: 'inter', serif: 'sourceserif', arial: 'sans', times: 'serif', cm: 'cm' });
  const fs = await import('node:fs');
  for (const k of ['inter', 'sourceserif']) for (const file of Object.values(PDF_FONTS[k].files)) assert.ok(fs.existsSync(new URL(`../../assets/fonts/pdf/${file}`, import.meta.url)), file);
  assert.equal(fontKeyOf("system-ui, 'Segoe UI', Roboto, sans-serif"), 'sans', 'the figure fonts as before');
});
