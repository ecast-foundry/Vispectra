// The promise, checked on tables nobody wrote by hand: a number Vispectra
// reads is the number in the file, or Vispectra says something (asks,
// warns, or fails). Never a wrong number with status ok and no word.
//
// The tables come from tests/compiler/generated_tables.mjs (seeded). The
// compiler was tuned on seeds 1–400 and then checked on 1000–2999, which
// it had not seen (0 silent errors, 2026-12-17); this test runs a fixed
// 300 of those for speed. To look at new ones:
//   VISPECTRA_SEEDS=5000:2000 node --test tests/compiler/generated.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../../src/main.js';
import { makeCase } from './generated_tables.mjs';

const [FROM, N] = (process.env.VISPECTRA_SEEDS || '1000:300').split(':').map(Number);
const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

async function judge(seed) {
  const c = makeCase(seed);
  const file = { name: 'f.txt', size: c.content.length, text: async () => c.content, arrayBuffer: async () => new TextEncoder().encode(c.content).buffer };
  let res = await compile(file, {});
  let asked = false;
  if (res.status === 'needs_disambiguation') {
    // Asking is allowed; the answer proposed is then taken.
    asked = true;
    const def = {};
    for (const b of res.ambiguities.blocks) def[b.pattern] = (b.resolutions.find((x) => x.isDefault) || b.resolutions[0]).commas;
    res = await compile(file, { resolutions: def });
  }
  const said = asked || res.status !== 'ok' || res.diagnostics.some((d) => d.severity === 'warn' || d.severity === 'error');
  if (!res.columns) return { seed, kind: 'failed', said: true };
  const rows = res.columns[0].map((_, i) => res.columns.map((col) => col[i])).filter((row) => row.some((v) => v !== null));
  let problem = null;
  if (res.columns.length !== c.nCols) problem = `${res.columns.length} columns, not ${c.nCols}`;
  else if (rows.length !== c.truth.length) problem = `${rows.length} rows, not ${c.truth.length}`;
  else {
    for (let i = 0; i < rows.length && !problem; i++) {
      for (let j = 0; j < c.nCols && !problem; j++) {
        const got = rows[i][j], want = c.truth[i][j];
        if ((want === null) !== (got === null) || (want !== null && !close(got, want))) problem = `row ${i} column ${j}: ${got}, not ${want}`;
      }
    }
  }
  return { seed, kind: problem ? 'wrong' : 'right', said, problem, meta: c.meta };
}

test(`generated tables (seeds ${FROM}–${FROM + N - 1}): never a wrong number without a word`, async () => {
  const silent = [];
  let right = 0;
  for (let seed = FROM; seed < FROM + N; seed++) {
    const r = await judge(seed);
    if (r.kind === 'right') right++;
    if (r.kind === 'wrong' && !r.said) silent.push(`seed ${r.seed}: ${r.problem} ${JSON.stringify(r.meta)}`);
  }
  assert.deepEqual(silent, [], silent.join('\n'));
  // And most are simply read right (96 % on seeds 1000–2999).
  assert.ok(right >= 0.93 * N, `${right} of ${N} read right`);
});
