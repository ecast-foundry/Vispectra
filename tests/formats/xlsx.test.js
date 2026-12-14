// formats/xlsx.test.js — Excel workbooks decoded (not inferred), and the
// reading phase's checks: old .xls, binary files, UTF-16 and Latin-1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { makeZip } from '../../src/services/zip.js';
import { crc32 } from '../../src/services/raster.js';
import { isXlsx, readXlsx, readSheet, sheetToTable } from '../../src/formats/xlsx.js';
import { readFile } from '../../src/compiler/00_reading.js';
import { compile } from '../../src/main.js';

const enc = (s) => new TextEncoder().encode(s);

/** A ZIP whose entries are deflated (what Excel writes), with node's zlib. */
function deflatedZip(files) {
  const local = [], central = [];
  let offset = 0;
  const u16 = (n) => [n & 255, (n >> 8) & 255];
  const u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const { name, bytes } of files) {
    const nm = enc(name), data = new Uint8Array(deflateRawSync(bytes)), crc = crc32(bytes);
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(8), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(bytes.length), ...u16(nm.length), ...u16(0)];
    local.push(Uint8Array.from(head), nm, data);
    central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(8), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(bytes.length), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), nm);
    offset += head.length + nm.length + data.length;
  }
  const cdSize = central.reduce((n, b) => n + b.length, 0);
  const end = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
  const parts = [...local, ...central, end];
  const out = new Uint8Array(parts.reduce((n, b) => n + b.length, 0));
  let p = 0;
  for (const b of parts) { out.set(b, p); p += b.length; }
  return out;
}

const cell = (ref, v) => {
  if (v == null) return '';
  if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`;
  if (typeof v === 'object') return `<c r="${ref}" t="s"><v>${v.s}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`;
};
const col = (k) => String.fromCharCode(65 + k);
const sheetXml = (rows) => `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${
  rows.map((r, i) => `<row r="${i + 1}">${r.map((v, k) => cell(`${col(k)}${i + 1}`, v)).join('')}</row>`).join('')}</sheetData></worksheet>`;

/** A workbook: sheets [{ name, rows, hidden }], shared strings. */
function workbook(sheets, strings = [], zip = makeZip) {
  const files = [
    { name: 'xl/workbook.xml', bytes: enc(`<workbook xmlns:r="r"><sheets>${sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}"${s.hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`) },
    { name: 'xl/_rels/workbook.xml.rels', bytes: enc(`<Relationships>${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`) },
    { name: 'xl/sharedStrings.xml', bytes: enc(`<sst>${strings.map((s) => `<si><t>${s}</t></si>`).join('')}</sst>`) },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, bytes: enc(sheetXml(s.rows)) })),
  ];
  return zip(files);
}

const fileOf = (name, bytes) => ({ name, text: async () => new TextDecoder().decode(bytes), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
const spectrum = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('xlsx: cells by type — shared and inline strings, numbers, booleans, prefixed tags', () => {
  const xml = `<x:sheetData><x:row r="1"><x:c r="A1" t="s"><x:v>1</x:v></x:c><x:c r="C1" t="inlineStr"><x:is><x:t>a &amp; b_x000D_</x:t></x:is></x:c></x:row>
    <x:row r="3"><x:c r="A3"><x:v>1.5E-3</x:v></x:c><x:c r="B3" t="b"><x:v>1</x:v></x:c><x:c r="D3" t="e"><x:v>#DIV/0!</x:v></x:c><x:c r="E3" t="str"><x:f>A1</x:f><x:v>ok</x:v></x:c></x:row></x:sheetData>`;
  const { rows, numbers } = readSheet(xml, ['nm', 'Abs']);
  assert.equal(rows[0][0], 'Abs');
  assert.equal(rows[0][2], 'a & b\r', 'entities and the _x000D_ escapes of Excel');
  assert.equal(rows[1], undefined);
  assert.equal(rows[2][0], 0.0015);
  assert.equal(rows[2][1], 'TRUE');
  assert.equal(rows[2][3], undefined, 'an error cell is missing');
  assert.equal(rows[2][4], 'ok', 'a formula gives the value saved with it');
  assert.equal(numbers, 1);
});

test('xlsx: a stored and a deflated workbook read the same; the first sheet with numbers', async () => {
  const sheets = [
    { name: 'Notas', rows: [['solo texto']] },
    { name: 'Oculta', hidden: true, rows: spectrum(5, (i) => [i, i]) },
    { name: 'Datos', rows: [[{ s: 0 }, { s: 1 }], ...spectrum(10, (i) => [400 + i, 0.1 * i])] },
    { name: 'Blanco', rows: spectrum(4, (i) => [400 + i, 0]) },
  ];
  for (const zip of [makeZip, deflatedZip]) {
    const bytes = workbook(sheets, ['nm', 'A'], zip);
    assert.ok(isXlsx(bytes));
    const r = await readXlsx(bytes);
    assert.equal(r.sheet, 'Datos');
    assert.deepEqual(r.rows[0], ['nm', 'A']);
    assert.equal(r.diagnostics[0].code, 'XLSX_SHEET');
    assert.equal(r.diagnostics[0].severity, 'warn');
    assert.equal(r.diagnostics[0].params.others, 'Blanco');
  }
});

test('xlsx: the table — header with times as numbers, a label column, holes, text in data, a footer', () => {
  const rows = [
    ['Espectros de MB'],
    [],
    ['muestra', 'nm', 0, 5, 10],
    ...spectrum(20, (i) => ['MB-1', 500 + i, 1 - 0.01 * i, i === 3 ? null : 0.9 - 0.01 * i, i === 5 ? '<LOD' : 0.8 - 0.01 * i]),
    [],
    ['Promedio', null, 0.5, 0.4, 0.3],
  ];
  const t = sheetToTable(rows);
  assert.deepEqual(t.body, { start: 3, end: 23 });
  assert.equal(t.columns.length, 4);
  assert.deepEqual(t.columns.map((c) => c[0]), [500, 1, 0.9, 0.8]);
  assert.equal(t.columns[2][3], null, 'an empty cell is a missing value, nothing moves');
  assert.equal(t.columns[3][3], 0.77);
  assert.equal(t.columns[3][5], null, 'text in a data column is a missing value');
  assert.equal(t.rowLabels[0], 'MB-1');
  assert.equal(t.preamble[2], 'muestra\tnm\t0\t5\t10');
  assert.equal(t.firstRow, 'MB-1\t500\t1\t0.9\t0.8');
});

test('xlsx: compile gives columns, the header names and the format', async () => {
  const bytes = workbook([{ name: 'S1', rows: [['Longitud de onda (nm)', 'A t=0 min', 'A t=5 min'], ...spectrum(30, (i) => [400 + i / 2, i === 7 ? null : 0.1 * i, -0.05 * i])] }], [], deflatedZip);
  const r = await compile(fileOf('k.xlsx', bytes));
  assert.equal(r.status, 'ok');
  assert.equal(r.format, 'xlsx');
  assert.equal(r.columns.length, 3);
  assert.equal(r.columns[0].length, 30, 'no row is lost to a hole');
  assert.equal(r.columns[0][0], 400);
  assert.equal(r.columns[1][7], null);
  assert.ok(Math.abs(r.columns[2][7] + 0.35) < 1e-12);
  assert.deepEqual(r.preamble, ['Longitud de onda (nm)\tA t=0 min\tA t=5 min']);
});

test('reading: old .xls, binary files and a ZIP that is not a workbook say what they are', async () => {
  const xls = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]);
  assert.equal((await readFile(fileOf('a.xls', xls))).diagnostics[0].code, 'READ_XLS_LEGACY');
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  assert.equal((await readFile(fileOf('a.png', png))).diagnostics[0].code, 'READ_BINARY');
  const zip = makeZip([{ name: 'a.txt', bytes: enc('1,2') }]);
  const r = await compile(fileOf('a.zip', zip));
  assert.equal(r.status, 'failed');
  assert.equal(r.diagnostics.find((d) => d.severity === 'error').code, 'READ_BINARY');
  const empty = workbook([{ name: 'S', rows: [['solo'], ['texto']] }]);
  assert.equal((await readFile(fileOf('e.xlsx', empty))).diagnostics[0].code, 'READ_XLSX_EMPTY');
});

test('reading: UTF-16 by its BOM, and Latin-1 when the bytes are not UTF-8', async () => {
  const text = 'nm;Absorción\n400;0,12\n';
  const le = new Uint8Array(2 + text.length * 2);
  le.set([0xff, 0xfe]);
  for (let i = 0; i < text.length; i++) { le[2 + 2 * i] = text.charCodeAt(i) & 255; le[3 + 2 * i] = text.charCodeAt(i) >> 8; }
  const a = await readFile(fileOf('u16.csv', le));
  assert.equal(a.text, text);
  assert.equal(a.diagnostics.find((d) => d.code === 'ENCODING').params.encoding, 'UTF-16LE');
  const latin = Uint8Array.from([...text].map((c) => c.charCodeAt(0)));
  const b = await readFile(fileOf('l1.csv', latin));
  assert.equal(b.text, text);
  assert.equal(b.diagnostics.find((d) => d.code === 'ENCODING').params.encoding, 'Windows-1252');
  const c = await readFile(fileOf('u8.csv', enc(text)));
  assert.equal(c.text, text);
  assert.equal(c.diagnostics.length, 0);
});
