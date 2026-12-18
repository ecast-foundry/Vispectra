// Does the ± mean what it says? For each case (tests/science/
// coverage_cases.mjs) many simulated measurements with a known true
// value: the interval estimate ± t·SE must hold the true value about 95 %
// of the time. A ± that is too small (it held 30–70 % in some of these
// before 2026-12-17) makes a result look surer than it is.
//
// 60 measurements per case here (seeds fixed, so the same numbers every
// run); for the full study:
//   VISPECTRA_COVERAGE=300 node --test tests/science/coverage.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, rng, gauss } from './coverage_cases.mjs';
import { tQuantile } from '../../src/science/core/distributions.js';

const N = Number(process.env.VISPECTRA_COVERAGE || 60);
// Below 85 % on 60 draws is far from 95 % (and a true 90 % rarely gets there).
const FLOOR = 0.85;

for (const c of CASES) {
  test(`± covers the true value: ${c.name}`, () => {
    const q = c.dof ? tQuantile(0.975, c.dof) : 1.96;
    let inside = 0, measured = 0, failed = 0;
    for (let k = 0; k < N; k++) {
      let est, se, truth;
      try { [est, se, truth] = c.read(c.make(gauss(rng(1000 + k)))); } catch { failed++; continue; }
      // No estimate is allowed (the operation said it could not); an estimate without its error is not.
      if (est === undefined) { failed++; continue; }
      assert.ok(Number.isFinite(se) && se > 0, `${c.name}, seed ${1000 + k}: ${est} without its error`);
      measured++;
      if (Math.abs(est - truth) <= q * se) inside++;
    }
    assert.ok(measured >= N / 2, `${c.name}: only ${measured} of ${N} measured`);
    assert.ok(inside / measured >= FLOOR, `${c.name}: the ± held the true value ${inside} of ${measured} times`);
  });
}
