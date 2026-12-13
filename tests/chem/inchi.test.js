import test from 'node:test';
import assert from 'node:assert/strict';
import { isInchi, structureToSmiles } from '../../src/chem/inchi.js';

// Atoms as structureFromInchi (inchi-js) gives them.
const A = (element, h = 0, bonds = [], extra = {}) => ({
  element, charge: 0, radical: 0, isotopicMass: 0, implicitH: [h, 0, 0, 0],
  bonds: bonds.map(([to, type]) => ({ to, type, stereo: 0 })), ...extra,
});
const smiles = (atoms) => structureToSmiles({ atoms });

test('an InChI is told from a SMILES', () => {
  assert.ok(isInchi('InChI=1S/C6H6O/c7-6-4-2-1-3-5-6/h1-5,7H'));
  assert.ok(isInchi('InChI=1/CH4/h1H4'));
  assert.ok(!isInchi('c1ccccc1O'));
  assert.ok(!isInchi('InChIKey=ISWSIDIOOBJBQZ-UHFFFAOYSA-N'));
});

test('atoms and bonds become a SMILES', () => {
  assert.equal(smiles([A('C', 3, [[1, 1]]), A('C', 2, [[2, 1]]), A('O', 1)]), 'CCO');
  // A bond listed under both of its atoms counts once.
  assert.equal(smiles([A('C', 3, [[1, 1]]), A('C', 3, [[0, 1]])]), 'CC');
  // Hydrogens by valence (-1) on organic atoms: bare.
  assert.equal(smiles([A('C', -1, [[1, 1]]), A('O', -1)]), 'CO');
  // Charges, isotopes, ions apart.
  assert.equal(smiles([A('N', 4, [], { charge: 1 })]), '[NH4+]');
  assert.equal(smiles([A('C', 4, [], { isotopicMass: 13 })]), '[13CH4]');
  assert.equal(smiles([A('Na', 0, [], { charge: 1 }), A('Cl', 0, [], { charge: -1 })]), '[Na+].[Cl-]');
  // Nitro as drawn: N⁺(=O)O⁻, not InChI's pentavalent N(=O)=O.
  assert.equal(smiles([A('C', 3, [[1, 1]]), A('N', 0, [[2, 2], [3, 2]]), A('O', 0), A('O', 0)]), 'C[N+]([O-])=O');
});

test('alternating bonds are given a Kekulé form; rings are closed', () => {
  const benzene = Array.from({ length: 6 }, (_, i) => A('C', 1, [[(i + 1) % 6, 4]]));
  assert.equal(smiles(benzene), 'C1=CC=CC=C1');
  const naphthalene = [A('C', 1, [[1, 4]]), A('C', 1, [[2, 4]]), A('C', 1, [[3, 4]]), A('C', 1, [[4, 4]]),
    A('C', 0, [[5, 4], [9, 4]]), A('C', 0, [[0, 4], [6, 4]]), A('C', 1, [[7, 4]]), A('C', 1, [[8, 4]]), A('C', 1, [[9, 4]]), A('C', 1)];
  assert.equal(smiles(naphthalene), 'C1=CC=CC2=C1C=CC=C2');
  const pyridinium = [A('N', 1, [[1, 4], [5, 4]], { charge: 1 }), A('C', 1, [[2, 4]]), A('C', 1, [[3, 4]]), A('C', 1, [[4, 4]]), A('C', 1, [[5, 4]]), A('C', 1)];
  assert.equal(smiles(pyridinium), '[NH+]1=CC=CC=C1');
  assert.deepEqual(structureToSmiles({ atoms: [] }), { error: 'empty' });
});

test('hydrogen atoms at stereo centres join their atom (no "H" labels)', () => {
  // CH3-CH(-H)(OH): one of the CH2's hydrogens written out, as InChI does at a stereo centre
  const atoms = [A('C', 3, [[1, 1]]), A('C', 1, [[2, 1], [3, 1]]), A('O', 1), A('H', 0, [[1, 1]])];
  assert.equal(smiles(atoms), 'CCO');
  // H₂ stays a molecule.
  assert.equal(smiles([A('H', 0, [[1, 1]]), A('H', 0)]), '[H][H]');
});
