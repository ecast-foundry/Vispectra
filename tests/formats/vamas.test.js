// VAMAS (ISO 14976): a real CasaXPS file, and a small one written by hand
// on a kinetic-energy axis with a parameter left out after the first block.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isVamas, parseVamas } from '../../src/formats/vamas.js';

test('VAMAS: a CasaXPS file (Bronusiene & Plšek, CC BY 4.0) gives its five blocks', () => {
  const text = readFileSync(new URL('../../examples/xps/public/casaxps_SnS_300C_sample03.vms', import.meta.url), 'utf8');
  assert.ok(isVamas(text));
  const { series, diagnostics } = parseVamas(text);
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(series.map((s) => s.yLabel), ['asta03_01all', 'asta03_02s2p', 'asta03_03c1s', 'asta03_04sn3d', 'asta03_05o1s']);
  const [survey, , c1s, sn3d] = series;
  assert.equal(survey.x.length, 1025);
  assert.equal(survey.x[0], 1000);
  assert.ok(Math.abs(survey.x[1024]) < 1e-9);
  assert.equal(sn3d.x.length, 257);
  assert.equal(sn3d.xUnit, 'eV');
  assert.equal(sn3d.meta.technique, 'XPS');
  assert.equal(sn3d.meta.sourceEnergy, 1486.6);
  assert.equal(sn3d.meta.passEnergy, null); // written as 1e37: not known
  // The C 1s maximum near 285 eV, the Sn 3d5/2 near 487 eV (uncharged).
  const peakAt = (s) => s.x[s.y.indexOf(Math.max(...s.y))];
  assert.ok(Math.abs(peakAt(c1s) - 285.3) < 0.3, String(peakAt(c1s)));
  assert.ok(Math.abs(peakAt(sn3d) - 487.3) < 0.3, String(peakAt(sn3d)));
});

/** A minimal VAMAS file: NORM, REGULAR, two XPS blocks; parameter 31 (the abscissa) left out of the second. */
function handMade() {
  const block = (id, species, transition, values, withAbscissa) => [
    id, 'sample A', '2024', '5', '6', '12', '0', '0', '0',
    '1', 'a comment', 'XPS', '0.5', 'Al', '1486.6', '300', '100', '100', '45', '0', 'FAT', '20', '1', '4.5', '0', '100', '100', '0', '0',
    species, transition, '-1',
    ...(withAbscissa ? ['Kinetic Energy', 'eV', '1000', '0.5'] : []),
    '1', 'counts', 'd', 'pulse counting', '0.1', '2', '0', '0', '0', '0', '0',
    String(values.length), String(Math.min(...values)), String(Math.max(...values)), ...values.map(String),
  ];
  return [
    'VAMAS Surface Chemical Analysis Standard Data Transfer Format 1988 May 4',
    'Lab', 'Instrument', 'Operator', 'Experiment', '1', 'header comment', 'NORM', 'REGULAR', '2',
    '1', 'Etch time', 's',
    '-1', '31', // the abscissa: only in the first block
    '0', '0', '0', '2',
    ...block('b1', 'C', '1s', [10, 20, 30, 20, 10], true),
    ...block('b2', 'O', '1s', [5, 15, 5, 1, 2], false),
  ].join('\r\n');
}

test('VAMAS: kinetic energy becomes binding energy, and a left-out parameter comes from the first block', () => {
  const { series, diagnostics } = parseVamas(handMade());
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(series.map((s) => s.yLabel), ['C 1s', 'O 1s']);
  const [c, o] = series;
  [486.6, 486.1, 485.6, 485.1, 484.6].forEach((v, i) => assert.ok(Math.abs(c.x[i] - v) < 1e-9, String(c.x[i]))); // 1486.6 − (1000 + 0.5·i)
  assert.equal(c.xLabel, 'Binding Energy (eV)');
  assert.deepEqual(c.y, [10, 20, 30, 20, 10]);
  assert.deepEqual(o.x, c.x);
  assert.deepEqual(o.y, [5, 15, 5, 1, 2]);
  assert.equal(c.meta.passEnergy, 20);
});

test('VAMAS: a truncated file is an error, not a crash', () => {
  const lines = handMade().split('\r\n');
  const { series, diagnostics } = parseVamas(lines.slice(0, 40).join('\n'));
  assert.equal(series.length, 0);
  assert.equal(diagnostics[0].code, 'VAMAS_UNREADABLE');
});
