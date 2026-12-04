// services/seriesTimes.test.js — times of a series from column headers
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTimeLabel, guessColumnTimes, guessColumnNames, convertTime } from '../../src/services/seriesTimes.js';

test('parseTimeLabel: instrument-style labels', () => {
  assert.deepEqual(parseTimeLabel('t_0'), { value: 0, unit: null });
  assert.deepEqual(parseTimeLabel('t_5s'), { value: 5, unit: 's' });
  assert.deepEqual(parseTimeLabel('t_2min'), { value: 2, unit: 'min' });
  assert.deepEqual(parseTimeLabel('15 min'), { value: 15, unit: 'min' });
  assert.deepEqual(parseTimeLabel('t=30'), { value: 30, unit: null });
  assert.deepEqual(parseTimeLabel('3h'), { value: 3, unit: 'h' });
  assert.deepEqual(parseTimeLabel('2,5 horas'), { value: 2.5, unit: 'h' });
  for (const no of ['Wavelength', '664', '100%T', 'Abs', '', null, '5 nm', 'Baseline']) assert.equal(parseTimeLabel(no), null, String(no));
});

test('guessColumnTimes: Cary 60 header (pairs of columns, mixed units)', () => {
  const preamble = [
    'Wavelength;Abs;Wavelength;Abs;Wavelength;Abs;Wavelength;Abs;Wavelength;Abs',
    'nm;nm;nm;nm;nm;nm;nm;nm;nm;nm',
    'Baseline;100%T;t_0;t_0;t_30s;t_30s;t_2min;t_2min;t_3min;t_3min;t_3h;t_3h',
  ];
  // Table columns: x = file column 0, y = file columns 1, 3, 5, 7, 9, 11.
  const g = guessColumnTimes(preamble, [0, 1, 3, 5, 7, 9, 11]);
  assert.equal(g.unit, 'min');
  assert.equal(g.line, 2);
  assert.deepEqual(Object.keys(g.times).map(Number), [2, 3, 4, 5, 6]);
  assert.equal(g.times[3], 0.5);
  assert.equal(g.times[6], 180);
  assert.equal(guessColumnTimes(['A;B;C'], [0, 1, 2]), null);
  assert.equal(convertTime(2, 'h', 'min'), 120);
  // Names: the sample line, not the repeated "Abs" / "nm" lines.
  const names = guessColumnNames(preamble, [0, 1, 3, 5, 7, 9, 11]);
  assert.deepEqual(names, { 0: 'Baseline', 1: '100%T', 2: 't_0', 3: 't_30s', 4: 't_2min', 5: 't_3min', 6: 't_3h' });
  assert.deepEqual(guessColumnNames(['nm,std 1 mg/L,"unknown 1"'], [0, 1, 2]), { 0: 'nm', 1: 'std 1 mg/L', 2: 'unknown 1' });
  assert.equal(guessColumnNames(['1,2,3'], [0, 1, 2]), null);
});

test('guessColumnNames: pandas placeholders lose to the real header above the data', () => {
  const preamble = [
    'CNNi-20R1_2.0_pH2,Unnamed: 1,Unnamed: 2,Unnamed: 3,Unnamed: 4,Unnamed: 5',
    'Company,,Default Company Name,,,',
    'Scan Data,,,,,',
    'No.,Wavelength,Abs1,Abs2,Visible,Remark',
  ];
  const names = guessColumnNames(preamble, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(names, { 0: 'No.', 1: 'Wavelength', 2: 'Abs1', 3: 'Abs2', 4: 'Visible', 5: 'Remark' });
});

test('guessColumnNames: text cells in the data do not shift the names (first data row)', () => {
  const preamble = ['Feedstock biomass;Pyrolysis temperature [C];spectrum #;Band;Position;Height'];
  const firstRow = 'peanut shells;300;1;D;1388.53;278.156';
  assert.deepEqual(guessColumnNames(preamble, [0, 1, 2, 3], firstRow),
    { 0: 'Pyrolysis temperature [C]', 1: 'spectrum #', 2: 'Position', 3: 'Height' });
  // Without the row, cell k names column k (the old reading).
  assert.equal(guessColumnNames(preamble, [0, 1, 2, 3])[0], 'Feedstock biomass');
});
