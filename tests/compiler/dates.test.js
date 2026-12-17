// Dates and times in the first column (compiler/dates.js), read by compile().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readDates } from '../../src/compiler/dates.js';
import '../../src/science/index.js';
import { compile } from '../../src/main.js';

const S = (y, mo, d, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s) / 1000;
const nums = (text) => text.split('\n').filter((l) => /^\d/.test(l)).map((l) => Number(l.split(/[,;\t ]/)[0]));
// Whole seconds before a comma are written 1797501600.0 (a comma between whole numbers could be a decimal one).
const first = (text) => nums(readDates(text).text);

test('ISO, day first, month first, points, two-digit years, AM/PM', () => {
  assert.deepEqual(first('t,y\n2026-12-17 10:00:00,1\n2026-12-17 10:15:00,2\n2026-12-17T10:30,3\n'), [S(2026, 12, 17, 10), S(2026, 12, 17, 10, 15), S(2026, 12, 17, 10, 30)]);
  assert.deepEqual(first('17/12/2026,1\n18/12/2026,2\n19/12/2026,3\n'), [S(2026, 12, 17), S(2026, 12, 18), S(2026, 12, 19)]);
  assert.deepEqual(first('12/17/2026 10:00 PM,1\n12/17/2026 11:00 PM,2\n12/18/2026 1:00 AM,3\n'), [S(2026, 12, 17, 22), S(2026, 12, 17, 23), S(2026, 12, 18, 1)]);
  assert.deepEqual(first('09.03.26;1\n10.03.26;2\n11.03.26;3\n'), [S(2026, 3, 9), S(2026, 3, 10), S(2026, 3, 11)]);
  // Points: day first, without asking; slashes with no day above 12: day first, and said.
  assert.deepEqual(readDates('09.03.2026;1\n10.03.2026;2\n11.03.2026;3\n').diagnostics.map((d) => d.code), ['DATE_COLUMN']);
  assert.deepEqual(readDates('05/06/2026,1\n06/06/2026,2\n07/06/2026,3\n').diagnostics.map((d) => d.code), ['DATE_COLUMN', 'DATE_ORDER_ASSUMED']);
  // Day and month both above 12 somewhere: not dates.
  assert.equal(readDates('13/01/2026,1\n01/13/2026,2\n02/02/2026,3\n'), null);
});

test('a zone: the instant, in UTC; a time of day past midnight: the next day', () => {
  const r = readDates('x\n"2026-12-17T10:00:00Z",1\n"2026-12-17T12:00:00+02:00",2\n"2026-12-17T11:00:00Z",3\n');
  assert.equal(r.meta.zone, 'utc');
  assert.deepEqual(nums(r.text), [S(2026, 12, 17, 10), S(2026, 12, 17, 10), S(2026, 12, 17, 11)]);
  const tm = readDates('23:50:00 1\n23:55:00.5 2\n00:05:00 3\n00:10:00 4\n');
  assert.equal(tm.meta.kind, 'time');
  assert.deepEqual(nums(tm.text), [85800, 86100.5, 86700, 87000]);
});

test('only a column of them: a preamble date, or a comma after the seconds, is not taken', () => {
  assert.equal(readDates('Date: 2026-12-17\n1,2\n3,4\n5,6\n'), null);
  assert.equal(readDates('2026-12-17,1\n2,3\n'), null);
  // "10:00:00,25" is the time, then 25 (a comma is a separator, not a decimal of the seconds).
  assert.deepEqual(first('10:00:00,25\n10:00:01,26\n10:00:02,27\n'), [36000, 36001, 36002]);
  // Plain numbers stay plain.
  assert.equal(readDates('1,2\n3,4\n5,6\n'), null);
});

test('compile: whole numbers after the time, with commas between cells, are not taken for decimals', async () => {
  const csv = 'Time,T\n2026-12-17 10:00:00,25\n2026-12-17 10:15:00,26\n2026-12-17 10:30:00,27\n';
  const bytes = new TextEncoder().encode(csv);
  const r = await compile({ name: 'log.csv', size: bytes.length, arrayBuffer: async () => bytes.buffer, text: async () => csv }, {});
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.columns, [[S(2026, 12, 17, 10), S(2026, 12, 17, 10, 15), S(2026, 12, 17, 10, 30)], [25, 26, 27]]);
});

test('compile: a logger with the date and time in two cells, semicolons and decimal commas; names kept over their columns', async () => {
  const buf = fs.readFileSync(new URL('../../examples/edge-cases/synthetic/logger_day_first.csv', import.meta.url));
  const r = await compile({ name: 'logger_day_first.csv', size: buf.length, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), text: async () => buf.toString('utf8') }, {});
  assert.equal(r.status, 'ok');
  assert.equal(r.columns.length, 3);
  assert.equal(r.columns[0][0], S(2026, 3, 9, 8));
  assert.equal(r.columns[0][1] - r.columns[0][0], 1800);
  assert.equal(r.columns[1][0], 21.5);
  assert.deepEqual(r.datetime, { column: 0, kind: 'datetime', form: 'dmy', order: 'dmy', zone: 'wall' });
  assert.match(r.preamble.join('\n'), /Datum Uhrzeit;Temperatur/);
});
