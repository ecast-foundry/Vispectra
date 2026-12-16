// Archives (services/archive.js) and expected files (services/expected.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unpack, untar, archiveKind, keepEntry } from '../../src/services/archive.js';
import { matchExpected, globToRegExp, sha256Hex, isExpectedName } from '../../src/services/expected.js';

const enc = (s) => new TextEncoder().encode(s);

// A ZIP stored without compression (method 0), enough for the reader.
function zipStore(files) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parts = [], central = [];
  let off = 0;
  const u16 = (v) => [v & 255, (v >> 8) & 255], u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  for (const [name, text] of files) {
    const n = enc(name), d = enc(text), c = crc(d);
    const local = [...u32(0x04034b50), ...u16(20), 0, 0, 0, 0, 0, 0, 0, 0, ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(n.length), 0, 0];
    parts.push(new Uint8Array(local), n, d);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), 0, 0, 0, 0, 0, 0, 0, 0, ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(n.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), n);
    off += local.length + n.length + d.length;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), 0, 0]);
  return new Uint8Array(Buffer.concat([...parts, ...central, end]));
}

function tar(files) {
  const blocks = [];
  for (const [name, text] of files) {
    const h = new Uint8Array(512);
    h.set(enc(name).subarray(0, 100), 0);
    const d = enc(text);
    h.set(enc(d.length.toString(8).padStart(11, '0') + '\0'), 124);
    h[156] = 48;
    blocks.push(h);
    const body = new Uint8Array(Math.ceil(d.length / 512) * 512);
    body.set(d);
    blocks.push(body);
  }
  blocks.push(new Uint8Array(1024));
  return new Uint8Array(Buffer.concat(blocks));
}

async function gzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

test('which archives are read', () => {
  assert.equal(archiveKind('datos.zip'), 'zip');
  assert.equal(archiveKind('datos.tar.gz'), 'tgz');
  assert.equal(archiveKind('datos.TGZ'), 'tgz');
  assert.equal(archiveKind('a.csv.gz'), 'gz');
  assert.equal(archiveKind('datos.rar'), 'unread');
  assert.equal(archiveKind('datos.7z'), 'unread');
  assert.equal(archiveKind('datos.csv'), null);
  assert.equal(keepEntry('__MACOSX/._a.csv'), false);
  assert.equal(keepEntry('dir/.DS_Store'), false);
  assert.equal(keepEntry('dir/'), false);
  assert.equal(keepEntry('dir/a.csv'), true);
});

test('a zip, a tar.gz and a gz give their files, named by their last part', async () => {
  const z = await unpack(new File([zipStore([['dep/blanco.csv', 'x,y\n1,2\n'], ['dep/vispectra.yaml', 'recipe: {name: a}\n'], ['__MACOSX/._x', 'junk']])], 'dep.zip'));
  assert.deepEqual(z.files.map((f) => f.name).sort(), ['blanco.csv', 'vispectra.yaml']);
  assert.equal(await z.files.find((f) => f.name === 'blanco.csv').text(), 'x,y\n1,2\n');
  assert.equal(z.files[0].path.startsWith('dep/'), true);
  const t = await unpack(new File([await gzip(tar([['a/m1.csv', '1,2'], ['a/m2.csv', '3,4']]))], 'd.tar.gz'));
  assert.deepEqual(t.files.map((f) => f.name), ['m1.csv', 'm2.csv']);
  const g = await unpack(new File([await gzip(enc('5,6'))], 'm3.csv.gz'));
  assert.equal(g.files[0].name, 'm3.csv');
  assert.equal(await g.files[0].text(), '5,6');
  assert.equal(untar(tar([['n.txt', 'hi']]))[0].path, 'n.txt');
});

test('only what is wanted is taken; limits stop a bomb; .rar is not read', async () => {
  const zip = new File([zipStore([['a.csv', '1'], ['b.csv', '2'], ['notes.txt', '3']])], 'd.zip');
  const r = await unpack(zip, { want: (p, n) => n.endsWith('.csv') });
  assert.deepEqual(r.files.map((f) => f.name), ['a.csv', 'b.csv']);
  assert.deepEqual(r.left, ['notes.txt']);
  await assert.rejects(unpack(zip, { limits: { files: 2 } }), { code: 'ARCHIVE_TOO_MANY' });
  await assert.rejects(unpack(new File([await gzip(new Uint8Array(5000))], 'big.gz'), { limits: { bytes: 1000 } }), { code: 'ARCHIVE_TOO_BIG' });
  await assert.rejects(unpack(new File([new Uint8Array(10)], 'd.rar')), { code: 'ARCHIVE_UNREAD' });
  await assert.rejects(unpack(new File([new Uint8Array(10)], 'd.zip')), { code: 'ARCHIVE_BROKEN' });
});

test('expected files: by name, by pattern, by SHA-256 under another name', async () => {
  const h = await sha256Hex(enc('blank data'));
  const expected = [
    { name: 'blanco.csv', sha256: h.slice(0, 16) },
    { name: 'muestra.csv', size: 10 },
    { match: 't_*.csv', count: 2 },
  ];
  let m = matchExpected(expected, [{ name: 'blanco (1).csv', size: 10, sha256: h }, { name: 't_1.csv', size: 1 }]);
  assert.equal(m.entries[0].files[0].check, 'renamed');
  assert.equal(m.entries[1].have, 0);
  assert.equal(m.entries[2].have, 1);
  assert.equal(m.missing, 2);
  assert.equal(m.complete, false);
  m = matchExpected(expected, [
    { name: 'BLANCO.csv', sha256: 'ff'.repeat(32) }, { name: 'muestra.csv', size: 11 },
    { name: 't_1.csv' }, { name: 't_2.csv' }, { name: 'otro.csv' },
  ]);
  assert.equal(m.complete, true);
  assert.equal(m.entries[0].files[0].check, 'differs');
  assert.equal(m.entries[1].files[0].check, 'differs');
  assert.deepEqual(m.extra, ['otro.csv']);
  // A pattern without a count takes every match; a name is not taken by an earlier pattern.
  m = matchExpected([{ match: '*.csv' }, { name: 'b.csv' }], [{ name: 'a.csv' }, { name: 'b.csv' }, { name: 'c.csv' }]);
  assert.deepEqual(m.entries[0].files.map((f) => f.name), ['a.csv', 'c.csv']);
  assert.deepEqual(m.entries[1].files.map((f) => f.name), ['b.csv']);
  assert.equal(globToRegExp('t_?.csv').test('t_1.csv'), true);
  assert.equal(globToRegExp('(a+)+$').test('(a+)+$'), true);
  assert.equal(isExpectedName(expected, 'T_9.csv'), true);
});

test('downloads: what can be fetched, what stays a link, and limits', async () => {
  const { isDirect, zenodoId, zenodoFilesOf, planDownloads, fetchFile } = await import('../../src/services/remote.js');
  assert.equal(isDirect('https://zenodo.org/records/1/files/a.csv'), true);
  assert.equal(isDirect('https://drive.google.com/file/d/x/view'), false);
  assert.equal(isDirect('http://example.org/a.csv'), false);
  assert.equal(zenodoId('10.5281/zenodo.25303997'), '25303997');
  assert.equal(zenodoId('10.1000/xyz'), null);
  const listing = zenodoFilesOf({ files: [
    { key: 'blanco.csv', size: 10, links: { self: 'https://zenodo.org/api/records/1/files/blanco.csv/content' } },
    { key: 't_1.csv', size: 5, links: { self: 'https://zenodo.org/api/records/1/files/t_1.csv/content' } },
    { key: 't_2.csv', size: 5, links: { self: 'https://zenodo.org/api/records/1/files/t_2.csv/content' } },
    { key: 'resto.zip', size: 50, links: { self: 'https://zenodo.org/api/records/1/files/resto.zip/content' } },
  ] });
  const expected = [
    { name: 'blanco.csv' }, { name: 'drive.csv', url: 'https://drive.google.com/uc?id=1' },
    { match: 't_*.csv', count: 2 }, { name: 'muestra.csv' },
  ];
  const plan = planDownloads(matchExpected(expected, []), { listing });
  assert.deepEqual(plan.direct.map((d) => d.name), ['blanco.csv', 't_1.csv', 't_2.csv']);
  assert.deepEqual(plan.manual.map((d) => d.name), ['drive.csv']);
  // muestra.csv is in no listing: the deposit's archive may hold it.
  assert.deepEqual(plan.archives.map((d) => d.name), ['resto.zip']);
  const ok = (body, headers = {}) => async () => new Response(body, { status: 200, headers });
  const f = await fetchFile('https://zenodo.org/x', 'a.csv', { fetchImpl: ok('1,2') });
  assert.equal(await f.text(), '1,2');
  await assert.rejects(fetchFile('https://zenodo.org/x', 'a.csv', { fetchImpl: ok('123456'), limit: 3 }), { code: 'REMOTE_TOO_BIG' });
  await assert.rejects(fetchFile('https://x.org/a', 'a', { fetchImpl: async () => { throw new TypeError('cors'); } }), { code: 'REMOTE_REFUSED' });
  await assert.rejects(fetchFile('https://x.org/a', 'a', { fetchImpl: async () => new Response('', { status: 404 }) }), { code: 'REMOTE_STATUS' });
  await assert.rejects(fetchFile('http://x.org/a', 'a'), { code: 'REMOTE_NOT_HTTPS' });
});

test('desktop: any https through the app, cloud share links turned into downloads', async () => {
  const { canFetch, cloudDirect, planDownloads, fetchFile } = await import('../../src/services/remote.js');
  assert.equal(canFetch('https://drive.google.com/file/d/abc/view'), false);
  assert.equal(canFetch('https://drive.google.com/file/d/abc/view', { desktop: true }), true);
  assert.equal(canFetch('http://x.org/a', { desktop: true }), false);
  assert.equal(cloudDirect('https://drive.google.com/file/d/1AbC-d_e/view?usp=sharing'), 'https://drive.usercontent.google.com/download?id=1AbC-d_e&export=download&confirm=t');
  assert.equal(cloudDirect('https://drive.google.com/open?id=XYZ'), 'https://drive.usercontent.google.com/download?id=XYZ&export=download&confirm=t');
  assert.equal(cloudDirect('https://docs.google.com/spreadsheets/d/SHEET/edit#gid=42'), 'https://docs.google.com/spreadsheets/d/SHEET/export?format=csv&gid=42');
  assert.equal(cloudDirect('https://www.dropbox.com/s/k/a.csv?dl=0'), 'https://www.dropbox.com/s/k/a.csv?dl=1');
  assert.match(cloudDirect('https://1drv.ms/u/s!Abc'), /^https:\/\/api\.onedrive\.com\/v1\.0\/shares\/u!aHR0cHM6Ly8xZHJ2Lm1zL3Uvcy[\w-]*\/root\/content$/);
  assert.match(cloudDirect('https://org.sharepoint.com/:x:/g/a?e=1'), /download=1/);
  assert.equal(cloudDirect('https://zenodo.org/a.csv'), 'https://zenodo.org/a.csv');
  const plan = planDownloads(matchExpected([{ name: 'd.csv', url: 'https://drive.google.com/file/d/x/view' }], []), { desktop: true });
  assert.deepEqual(plan.direct.map((d) => d.name), ['d.csv']);
  let asked = null;
  const f = await fetchFile('https://drive.google.com/file/d/x/view', 'd.csv', { limit: 100, viaApp: async (u, l) => { asked = [u, l]; return new TextEncoder().encode('1,2'); } });
  assert.equal(await f.text(), '1,2');
  assert.deepEqual(asked, ['https://drive.usercontent.google.com/download?id=x&export=download&confirm=t', 100]);
});
