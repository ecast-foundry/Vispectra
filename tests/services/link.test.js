// A link that opens an analysis (services/link.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLink, linkFor, cleanDoi, sortDeposit } from '../../src/services/link.js';

test('the hash says what to open', () => {
  assert.deepEqual(parseLink('#doi=10.5281/zenodo.25303997'), { doi: '10.5281/zenodo.25303997' });
  assert.deepEqual(parseLink('#doi=https://doi.org/10.5281/zenodo.1'), { doi: '10.5281/zenodo.1' });
  assert.deepEqual(parseLink('#doi=doi:10.5281/ZENODO.7'), { doi: '10.5281/ZENODO.7' });
  assert.deepEqual(parseLink('#zenodo=42'), { doi: '10.5281/zenodo.42' });
  assert.deepEqual(parseLink('#doi=10.1000/xyz'), { error: 'LINK_DOI_NOT_ZENODO', value: '10.1000/xyz' });
  assert.deepEqual(parseLink('#url=' + encodeURIComponent('https://raw.githubusercontent.com/a/b/main/x.zip')), { url: 'https://raw.githubusercontent.com/a/b/main/x.zip' });
  assert.equal(parseLink('#url=https://drive.google.com/x').error, 'LINK_URL_NOT_DIRECT');
  assert.equal(parseLink('#url=http://example.org/x').error, 'LINK_URL_NOT_DIRECT');
  assert.equal(parseLink(''), null);
  assert.equal(parseLink('#section-2'), null);
  assert.equal(cleanDoi(' https://dx.doi.org/10.5281/zenodo.3 '), '10.5281/zenodo.3');
});

test('the link for a deposit or a file, short enough for a QR', () => {
  const base = 'https://ecast-foundry.github.io/Vispectra/#old';
  const l = linkFor(base, { doi: 'https://doi.org/10.5281/zenodo.25303997' });
  assert.equal(l, 'https://ecast-foundry.github.io/Vispectra/#doi=10.5281/zenodo.25303997');
  assert.ok(l.length < 80);
  assert.deepEqual(parseLink(new URL(l).hash), { doi: '10.5281/zenodo.25303997' });
  const u = linkFor(base, { url: 'https://zenodo.org/records/1/files/a b.zip' });
  assert.deepEqual(parseLink(new URL(u).hash), { url: 'https://zenodo.org/records/1/files/a b.zip' });
});

test('a deposit: recipes first, then data and archives', () => {
  const s = sortDeposit([{ name: 'a.yaml' }, { name: 'b.csv' }, { name: 'c.zip' }, { name: 'd.7z' }, { name: 'e.YML' }]);
  assert.deepEqual(s.recipes.map((f) => f.name), ['a.yaml', 'e.YML']);
  assert.deepEqual(s.data.map((f) => f.name), ['b.csv']);
  assert.deepEqual(s.archives.map((f) => f.name), ['c.zip']);
});

test('the QR for print: SVG and EPS of a size, sharp pixels', async () => {
  const { qrForPrint, qrRaster } = await import('../../src/services/qr.js');
  const m = [[true, true, false], [false, true, false], [true, false, true]];
  const svg = qrForPrint(m, { cm: 4, margin: 1 });
  assert.match(svg, /width="4cm" height="4cm" viewBox="0 0 5 5"/);
  assert.match(svg, /M1 1h2v1h-2z/);          // a run of two
  const eps = qrForPrint(m, { cm: 2.54, margin: 1, format: 'eps' });
  assert.match(eps, /^%!PS-Adobe-3\.0 EPSF-3\.0/);
  assert.match(eps, /%%BoundingBox: 0 0 72 72/);
  assert.equal((eps.match(/rectfill/g) || []).length, 1 + 4);
  const r = qrRaster(29, { cm: 4, dpi: 600 });
  assert.equal(r.pixels % (29 + 8), 0);
  assert.ok(Math.abs(r.dpi - 600) < 600 / 37 * 2.54 / 4 * 2);
});

test('a poster with the QR of its data at the foot; its YAML keeps the deposit', async () => {
  const { composeMosaic, defaultMosaic } = await import('../../src/services/mosaic.js');
  const { qrPath } = await import('../../src/services/qr.js');
  const { parseInfographic, infographicToConfig } = await import('../../src/services/infographic.js');
  const info = parseInfographic({ vispectra: 'infographic', source: { doi: '10.5281/zenodo.5' }, panels: [{ file: 'a' }], poster: { title: 'T', qr: true } });
  assert.deepEqual(info.source, { doi: '10.5281/zenodo.5' });
  assert.equal(info.poster.qr, true);
  const qr = { ...qrPath([[true, false], [true, true]], 1), caption: 'doi:10.5281/zenodo.5' };
  const panel = { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"></svg>', width: 100, height: 80, legend: [] };
  const measure = (s, size) => String(s).length * size * 0.5;
  const { svg } = composeMosaic({ ...defaultMosaic(), panels: [panel] }, { measure, fontStack: 'serif', poster: { title: 'T', qr } });
  assert.match(svg, /class="poster-qr"/);
  assert.match(svg, /M1 1h1v1h-1z/);
  assert.match(svg, /doi:10\.5281\/zenodo\.5/);
  const { config } = infographicToConfig({ ...defaultMosaic(), panels: [], poster: { title: 'T', qr: true }, deposit: { doi: '10.5281/zenodo.5' } });
  assert.deepEqual(config.source, { doi: '10.5281/zenodo.5' });
  assert.equal(config.poster.qr, true);
});
