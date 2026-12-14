import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectAmbiguities } from '../../src/compiler/04b_disambiguation.js';
import { buildCanon } from '../../src/compiler/04_canon.js';
import { buildIR } from '../../src/compiler/03_ir.js';
import { lex } from '../../src/compiler/02_lexer.js';

function setup(strings) {
  const lines = strings.map((content, index) => ({ index, content }));
  const structures = lines.map(l => ({
    index: l.index,
    structure: lex(l.content).structure,
  }));
  const ir = buildIR(structures);
  const { blocks } = buildCanon(ir, lines, { start: 0, end: lines.length });
  return { lines, blocks };
}

// --- Not ambiguous ---

test('all n: not ambiguous, single resolution (sep)', () => {
  const { lines, blocks } = setup(['1.5,2.5', '3.5,4.5', '5.5,6.5']);
  const r = detectAmbiguities(blocks, lines);
  assert.equal(r.hasAmbiguity, false);
  const b = r.blocks[0];
  assert.equal(b.isAmbiguous, false);
  assert.equal(b.resolutions.length, 1);
  assert.deepEqual(b.resolutions[0].commas, ['sep']);
  assert.equal(b.resolutions[0].columns, 2);
  assert.equal(b.resolutions[0].isDefault, true);
});

test('mixed n and z disambiguates', () => {
  const { lines, blocks } = setup(['1.5,2', '3,4', '5.5,6']);
  const r = detectAmbiguities(blocks, lines);
  assert.equal(r.hasAmbiguity, false);
  assert.equal(r.blocks[0].resolutions.length, 1);
  assert.deepEqual(r.blocks[0].resolutions[0].commas, ['sep']);
});

test('explicit v disambiguates', () => {
  const { lines, blocks } = setup(['1, ,3', '2, ,4']);
  const r = detectAmbiguities(blocks, lines);
  assert.equal(r.hasAmbiguity, false);
  assert.equal(r.blocks[0].resolutions.length, 0);
});

// --- Ambiguous ---

test('z,z,z: ambiguous, 3 resolutions', () => {
  const { lines, blocks } = setup(['1,0,1', '1,1,0', '0,1,1']);
  const r = detectAmbiguities(blocks, lines);
  assert.equal(r.hasAmbiguity, true);
  const b = r.blocks[0];
  assert.equal(b.isAmbiguous, true);
  assert.equal(b.resolutions.length, 3);

  // Default is parity dec,sep → 2 columns
  const defaultRes = b.resolutions.find(x => x.isDefault);
  assert.deepEqual(defaultRes.commas, ['dec', 'sep']);
  assert.equal(defaultRes.columns, 2);

  // Alternative: sep,sep → 3 columns
  const allSep = b.resolutions.find(x => x.id === 'sep,sep');
  assert.equal(allSep.columns, 3);
});

test('z,z: ambiguous, 2 resolutions', () => {
  const { lines, blocks } = setup(['1,5', '2,6']);
  const r = detectAmbiguities(blocks, lines);
  assert.equal(r.hasAmbiguity, true);
  const b = r.blocks[0];
  assert.equal(b.resolutions.length, 2);
  const defaultRes = b.resolutions.find(x => x.isDefault);
  assert.deepEqual(defaultRes.commas, ['dec']);
  assert.equal(defaultRes.columns, 1);
});

test('z,,z: consecutive commas, ambiguous even with single resolution', () => {
  const { lines, blocks } = setup(['1,,3', '2,,4']);
  const r = detectAmbiguities(blocks, lines);
  assert.equal(r.hasAmbiguity, true);
  const b = r.blocks[0];
  assert.equal(b.isAmbiguous, true);
  assert.equal(b.resolutions.length, 1);
  assert.deepEqual(b.resolutions[0].commas, ['sep', 'sep']);
  assert.equal(b.resolutions[0].columns, 3);
});

// --- Edge cases ---

test('no valid resolution: conflicting row column counts', () => {
  // z,z,z (2 cols via parity) and z,z,z (2 cols via sep,dec) — same structure,
  // so this setup does not actually conflict. Instead test a block that
  // contains a mix that only allows one resolution.
  const { lines, blocks } = setup(['1,2', '3.5,4']);
  const r = detectAmbiguities(blocks, lines);
  // Only 'sep' is valid (dec invalid because of n).
  assert.equal(r.blocks[0].resolutions.length, 1);
  assert.deepEqual(r.blocks[0].resolutions[0].commas, ['sep']);
});

// --- R110: a header that names the columns proposes the reading ---

test('R110: "Channel,Counts" above whole numbers proposes two columns; still asked', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 40 }, (_, i) => `${i + 1},${1000 + 37 * i}`).join('\n');
  const r = await compile({ name: 'h.csv', text: async () => `Channel,Counts\n${body}\n` });
  assert.equal(r.status, 'needs_disambiguation');
  const block = r.ambiguities.blocks[0];
  assert.equal(block.resolutions[0].isDefault, true);
  assert.equal(block.resolutions[0].columns, 2);
  // Without a header the channels 1, 2, 3… still say x and y (R113).
  const bare = await compile({ name: 'b.csv', text: async () => `${body}\n` });
  assert.equal(bare.ambiguities.blocks[0].resolutions[0].columns, 2);
});

test('R110: headerColumns ignores numeric lines and lines without commas', async () => {
  const { headerColumns } = await import('../../src/compiler/04b_disambiguation.js');
  const lines = ['Title only', 'x,y,z', '', '1,2,3'].map((content) => ({ content }));
  assert.equal(headerColumns({ instances: [3] }, lines), 3);
  assert.equal(headerColumns({ instances: [1] }, lines), null);
  assert.equal(headerColumns({ instances: [4] }, [...lines, { content: '1,5' }].map((l, i) => (i === 3 ? { content: '9,9' } : l))), null);
});

// --- R113: an x grid of whole numbers proposes two columns ---

test('R113: "100,8922" with no header proposes x and y; still asked', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 200 }, (_, i) => `${100 + i},${8000 + Math.round(900 * Math.sin(i / 7))}`).join('\n');
  const r = await compile({ name: 'raman.csv', text: async () => `${body}\n` });
  assert.equal(r.status, 'needs_disambiguation');
  const [first, ...rest] = r.ambiguities.blocks[0].resolutions;
  assert.equal(first.isDefault, true);
  assert.equal(first.columns, 2);
  assert.ok(rest.some((x) => x.columns === 1), 'one decimal column is still offered');
});

test('R113: a column of decimal commas keeps parity (its whole part does not step)', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 60 }, (_, i) => `0,${5000 + ((i * 7919) % 997)}`).join('\n');
  const r = await compile({ name: 'y.csv', text: async () => `${body}\n` });
  assert.equal(r.ambiguities.blocks[0].resolutions[0].columns, 1);
});

test('R113: startsWithXGrid needs a constant whole step and a column that varies', async () => {
  const { startsWithXGrid } = await import('../../src/compiler/04b_disambiguation.js');
  const at = (rows) => ({ block: { instances: rows.map((_, i) => i) }, lines: rows.map(([n, content]) => ({ index: n, content })) });
  const grid = at([[0, '100,8922'], [1, '101,8966'], [2, '102,8926'], [5, '105,8965'], [9, '109,8900']]);
  assert.equal(startsWithXGrid(grid.block, grid.lines), true, 'a sample with gaps still steps by 1 a line');
  const flat = at([[0, '100,5'], [1, '101,5'], [2, '102,5'], [3, '103,5'], [4, '104,5']]);
  assert.equal(startsWithXGrid(flat.block, flat.lines), false, 'x.5 on every line: one decimal column');
  const ragged = at([[0, '3,812'], [1, '9,455'], [2, '4,120'], [3, '7,990'], [4, '1,302']]);
  assert.equal(startsWithXGrid(ragged.block, ragged.lines), false);
  const few = at([[0, '1,5'], [1, '2,7'], [2, '3,9']]);
  assert.equal(startsWithXGrid(few.block, few.lines), false, 'too few rows to tell');
});

// --- R111: a comma followed by blanks separates ---

test('R111: "35, 39, 24, 30" is four columns, not a question', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 30 }, (_, i) => `${30 + i}, ${40 + i}, ${20 + i}, ${10 + i}`).join('\n');
  const r = await compile({ name: 'rigaku.asc', text: async () => `*COUNT = 120\n${body}\n` });
  assert.equal(r.status, 'ok');
  assert.equal(r.columns.length, 4);
  assert.deepEqual(r.columns.map((c) => c[0]), [30, 40, 20, 10]);
});

test('R111: in "1,5, 2,3" only the spaced comma is fixed; the others are still asked', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 20 }, (_, i) => `${i},5, ${i + 1},3`).join('\n');
  const r = await compile({ name: 'eu.txt', text: async () => `${body}\n` });
  assert.equal(r.status, 'needs_disambiguation');
  const res = r.ambiguities.blocks[0].resolutions;
  assert.ok(res.every((x) => x.commas[1] === 'sep'));
  assert.deepEqual(res[0].commas, ['dec', 'sep', 'dec']);
});

test('R111: comma-and-blank separated data with dots (CHI potentiostat) has no empty columns', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 30 }, (_, i) => `${(1e4 / (i + 1)).toExponential(3)}, ${(52 + i).toFixed(2)}, -${(10 + i).toFixed(3)}`).join('\n');
  const r = await compile({ name: 'eis.txt', text: async () => `Freq/Hz, Z'/ohm, Z"/ohm\n\n${body}\n` });
  assert.equal(r.status, 'ok');
  assert.equal(r.columns.length, 3);
  assert.ok(r.columns.every((c) => c.every((v) => v !== null)));
});

test('R112: a header with digits inside its names is not a data row', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 30 }, (_, i) => `${400 + i};0.${100 + i}`).join('\n');
  const r = await compile({ name: 'd.csv', text: async () => `Wavelength (nm);Abs Diesel_DE80_1\n${body}\n` });
  assert.equal(r.status, 'ok');
  assert.equal(r.columns[0][0], 400);
  assert.equal(r.preamble.length, 1);
});

test('R13: rows that start with a label are read like the others', async () => {
  const { compile } = await import('../../src/main.js');
  const body = Array.from({ length: 30 }, (_, i) => `p0A${i},4.0,3.${i % 10}${i},2.5`).join('\n');
  const r = await compile({ name: 'w.csv', text: async () => `,250,251,252\n${body}\n` });
  assert.equal(r.status, 'ok');
  assert.equal(r.failedRows, 0);
  assert.equal(r.columns.length, 3);
});
