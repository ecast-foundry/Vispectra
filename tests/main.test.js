import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../src/main.js';

function mockFile(name, content) {
  return { name, text: async () => content };
}

function lines(n, fn) {
  return Array.from({ length: n }, (_, i) => fn(i));
}

// --- Happy path ---

test('compile: clean n,n file → status ok', async () => {
  const content = lines(20, (i) => `${350 + i}.0,${0.5 - i * 0.01}`).join('\n');
  const r = await compile(mockFile('clean.csv', content));
  assert.equal(r.status, 'ok');
  assert.equal(r.numColumns, 2);
  assert.equal(r.columns.length, 2);
  assert.equal(r.columns[0].length, r.totalRows);
  assert.equal(r.failedRows, 0);
  assert.equal(r.segments.length, 1);
  assert.equal(r.segments[0].isException, false);
});

// --- Ambiguity ---

test('compile: ambiguous z,z file → needs_disambiguation', async () => {
  const content = lines(20, (i) => `${i},${i + 1}`).join('\n');
  const r = await compile(mockFile('ambiguous.csv', content));
  assert.equal(r.status, 'needs_disambiguation');
  assert.equal(r.columns, null);
  assert.ok(r.ambiguities);
  assert.equal(r.ambiguities.blocks.length, 1);
  assert.ok(r.ambiguities.blocks[0].resolutions.length >= 2);
});

test('compile: ambiguity resolved manually → ok', async () => {
  const content = lines(20, (i) => `${i},${i + 1}`).join('\n');
  const r = await compile(mockFile('ambiguous.csv', content), {
    resolutions: { '_,_': ['dec'] },
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.numColumns, 1);
  assert.equal(r.columns[0].length, r.totalRows);
});

test('compile: auto resolution skips editor', async () => {
  const content = lines(20, (i) => `${i},${i + 1}`).join('\n');
  const r = await compile(mockFile('ambiguous.csv', content), {
    resolutions: 'auto',
  });
  assert.notEqual(r.status, 'needs_disambiguation');
});

// --- Partial ---

test('compile: FUSION_UNSAFE rows become partial', async () => {
  // 10 valid fusions (`8,12` → 8.12) + 10 unsafe (`-1,-5` has signs).
  // Structurally all rows are `z,z`, so the block parses; the parser
  // rejects the signed fusions with FUSION_UNSAFE.
  const content = [
    ...lines(10, (i) => `${i + 1},${i + 5}`),
    ...lines(10, (i) => `${-1 - i},${-5 - i}`),
  ].join('\n');

  const r = await compile(mockFile('signed.csv', content), {
    resolutions: { '_,_': ['dec'] },
    maxFailureRatio: 0.6,
  });

  assert.equal(r.status, 'partial');
  assert.equal(r.failedRows, 10);
  assert.equal(r.totalRows, 20);
  assert.equal(r.columns[0].length, 20);

  const codes = r.diagnostics.map((d) => d.code);
  assert.ok(codes.includes('FUSION_UNSAFE'));
  assert.ok(codes.includes('ROW_SKIPPED'));
});

// --- Failed ---

test('compile: resolution rejected by 04c → failed', async () => {
  // Resolution declares 2 comma roles for a pattern that has only 1.
  // 04c rejects it (RESOLUTION_LENGTH_MISMATCH), plans is empty,
  // and main.js returns status: 'failed' with columns: null.
  const content = lines(20, (i) => `${i},${i + 1}`).join('\n');
  const r = await compile(mockFile('rejected.csv', content), {
    resolutions: { '_,_': ['dec', 'dec'] },
    maxFailureRatio: 0.01,
  });
  assert.equal(r.status, 'failed');
  assert.equal(r.columns, null);
});

test('compile: R109 keeps widest block, smaller is discarded', async () => {
  // 10 n,n rows (2 columns) + 10 z,z,z rows (3 columns). Equal row count;
  // the R109 tiebreaker in main.js prefers the wider block, so the 2-column
  // block is discarded as garbage and its rows are null-padded to width 3.
  const content = [
    ...lines(10, (i) => `${350 + i}.0,${0.5 - i * 0.01}`),
    ...lines(10, (i) => `${i},${i + 1},${i + 2}`),
  ].join('\n');

  const r = await compile(mockFile('mixed.csv', content), {
    resolutions: { '_,_,_': ['sep', 'sep'] },
  });

  // Read, but not 'ok': ten rows of numbers were left out, and it says so.
  assert.equal(r.status, 'partial');
  assert.equal(r.numColumns, 3);
  assert.equal(r.columns.length, 3);
  assert.equal(r.totalRows, 20);

  const codes = r.diagnostics.map((d) => d.code);
  assert.ok(
    !codes.includes('BLOCK_COUNT_MISMATCH'),
    'R109 should discard the smaller block instead of aborting'
  );
  const left = r.diagnostics.find((d) => d.code === 'ROWS_LEFT_OUT');
  assert.equal(left?.severity, 'warn');
  assert.equal(left.params.n, 10);

  // Rows from the discarded 2-column block (rows 0-9) are null-padded.
  for (let i = 0; i < 10; i++) {
    assert.equal(r.columns[0][i], null);
    assert.equal(r.columns[1][i], null);
    assert.equal(r.columns[2][i], null);
  }

  // Rows from the winning 3-column block (rows 10-19) carry real values.
  for (let i = 10; i < 20; i++) {
    assert.equal(r.columns[0][i], i - 10);
    assert.equal(r.columns[1][i], i - 9);
    assert.equal(r.columns[2][i], i - 8);
  }
});

test('compile: an empty last cell (tab or semicolon) leaves that cell empty, the row kept (R115)', async () => {
  for (const sep of ['\t', ';']) {
    const content = ['nm' + sep + 'A0' + sep + 'A5', ...lines(200, (i) => [400 + i, (0.1 * i + 0.01).toFixed(3), i === 40 ? '' : (-0.05 * i - 0.01).toFixed(3)].join(sep))].join('\n');
    const r = await compile(mockFile('gap.txt', content));
    assert.equal(r.status, 'ok');
    assert.equal(r.columns[0].length, 200, JSON.stringify(sep));
    assert.equal(r.columns[0][0], 400);
    assert.equal(r.columns[0][39], 439);
    assert.equal(r.columns[0][41], 441);
    // The row stays, in its columns: X and A0 read, A5 empty.
    assert.equal(r.columns[0][40], 440);
    assert.equal(r.columns[1][40], 4.01);
    assert.equal(r.columns[2][40], null);
    assert.ok(r.diagnostics.some((d) => d.code === 'ROWS_SHORT' && d.severity === 'warn' && d.params.n === 1));
  }
});

test('compile: an empty cell in the middle, or a written missing value, keeps the row in its columns (R116)', async () => {
  for (const [sep, gap] of [['\t', ''], [';', ''], ['\t', '--'], ['\t', 'NaN'], [';', 'n/a']]) {
    const comma = sep === ';';
    const num = (v) => (comma ? v.toFixed(3).replace('.', ',') : v.toFixed(3));
    const content = ['nm' + sep + 'A' + sep + 'B', ...lines(60, (i) => [400 + i, i === 20 ? gap : num(0.1 * i + 0.01), num(0.5 + 0.01 * i)].join(sep))].join('\n');
    const r = await compile(mockFile('mid.txt', content));
    const what = JSON.stringify([sep, gap]);
    assert.equal(r.status, 'ok', what);
    assert.equal(r.columns.length, 3, what);
    assert.equal(r.columns[0][20], 420, what);
    assert.equal(r.columns[1][20], null, what);
    assert.ok(Math.abs(r.columns[2][20] - 0.7) < 1e-9, what);
    assert.ok(Math.abs(r.columns[1][21] - 2.11) < 1e-9, what);
    assert.ok(r.diagnostics.some((d) => d.code === 'CELLS_EMPTY'), what);
  }
});

test('compile: blanks alone never make an empty cell, nor does a word (aligned columns, text cells)', async () => {
  const aligned = ['x   a     b', ...lines(30, (i) => `${i}   ${(0.1 * i).toFixed(2)}     ${(0.2 * i).toFixed(2)}`)].join('\n');
  const r = await compile(mockFile('aligned.txt', aligned));
  assert.equal(r.status, 'ok');
  assert.equal(r.columns.length, 3);
  assert.equal(r.columns[2][10], 2);
});

test('compile: 1,200 next to a decimal point is asked about, thousands proposed (R114)', async () => {
  const content = ['Wavelength\tCounts', ...lines(30, (i) => `${(400.5 + i).toFixed(1)}\t${1 + (i % 9)},${String(100 + 7 * i).padStart(3, '0')}`)].join('\n');
  const asked = await compile(mockFile('t.tsv', content));
  assert.equal(asked.status, 'needs_disambiguation');
  const [res] = asked.ambiguities.blocks;
  assert.deepEqual(res.resolutions.map((x) => [x.commas[0], x.isDefault]), [['thou', true], ['dec', false]]);
  assert.ok(asked.diagnostics.some((d) => d.code === 'THOUSANDS_OR_DECIMAL' && d.severity === 'warn'));
  // Answered by a recipe's data.commas, or by the person.
  const thou = await compile(mockFile('t.tsv', content), { commas: 'thousands' });
  assert.equal(thou.status, 'ok');
  assert.equal(thou.columns[1][0], 1100);
  assert.equal(thou.columns[1][1], 2107);
  const dec = await compile(mockFile('t.tsv', content), { commas: 'decimal' });
  assert.equal(dec.columns[1][0], 1.1);
  // Without a decimal point anywhere, the decimal comma is proposed.
  const eu = ['x\ty', ...lines(30, (i) => `${400 + i}\t${1 + (i % 9)},${String(100 + 7 * i).padStart(3, '0')}`)].join('\n');
  const asked2 = await compile(mockFile('eu.tsv', eu));
  assert.equal(asked2.status, 'needs_disambiguation');
  assert.equal(asked2.ambiguities.blocks[0].resolutions.find((x) => x.isDefault).commas[0], 'dec');
  // A decimal comma that is no thousands group is not asked about.
  const plain = ['x\ty', ...lines(30, (i) => `${400 + i}\t0,${String(10 + i)}`)].join('\n');
  const p = await compile(mockFile('plain.tsv', plain));
  assert.equal(p.status, 'ok');
  assert.ok(Math.abs(p.columns[1][0] - 0.1) < 1e-9);
});

test('compile: a thousands group with decimals, and chained groups', async () => {
  const content = ['x\ty', ...lines(30, (i) => `${(1.5 + i).toFixed(1)}\t1,234,${String(100 + i)}.${i % 10}`)].join('\n');
  const r = await compile(mockFile('t2.tsv', content), { commas: 'thousands' });
  assert.equal(r.status, 'ok');
  assert.equal(r.columns[1][0], 1234100);
  assert.equal(r.columns[1][3], 1234103.3);
});

test('compile: 15 rows of data under a report longer than them — the report is never data (R75b)', async () => {
  const data = ['x,y', ...lines(15, (i) => `${400 + i},${(0.1 * i).toFixed(3)}`)];
  const report = ['', 'Instrument report', 'Operator: lab user, Date 2026-12-01, Method: scan',
    'Lamp change at 350 nm, slit 2 nm, speed medium, interval 1 nm',
    ...lines(20, (k) => `Line ${k}: some text value ${k}, another ${k * 2}`)];
  const r = await compile(mockFile('footer.csv', [...data, ...report].join('\n')));
  assert.equal(r.status, 'ok');
  assert.equal(r.columns.length, 2);
  assert.equal(r.columns[0].length, 15);
  assert.equal(r.columns[0][14], 414);
  assert.ok(Math.abs(r.columns[1][14] - 1.4) < 1e-9);
  // The same report above the data.
  const above = await compile(mockFile('header.csv', [...report.slice(1), '', ...data].join('\n')));
  assert.equal(above.status, 'ok');
  assert.equal(above.columns.length, 2);
  assert.equal(above.columns[0].length, 15);
});

test('compile: a short table with a text cell in each row stays data (R75b counts numbers against words)', async () => {
  const content = ['Run,Catalyst,pH,Lamp,Degradation', ...lines(8, (i) => `${i + 1},${(0.5 + (i % 2)).toFixed(1)},${4 + (i % 3)},${i % 2 ? 'UV' : 'Vis'},${(30 + 3 * i).toFixed(1)}`),
    '', 'Notes', ...lines(12, (k) => `Comment ${k}: the lamp was warmed for ${k} minutes before run ${k}`)].join('\n');
  const r = await compile(mockFile('doe.csv', content));
  assert.notEqual(r.status, 'failed');
  assert.equal(r.columns[0].length, 8);
  assert.equal(r.columns[0][7], 8);
});
