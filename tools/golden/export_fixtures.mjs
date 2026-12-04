// ============================================================
// tools/golden/export_fixtures.mjs
// ============================================================
// Compiles real files from examples/ with Vispectra's compiler and
// writes the selected (x, y) columns as JSON inputs for
// generate.py, so golden references are computed on exactly the
// numbers Vispectra reads (ADR-0106).
//
// Usage (from the repository root):
//   node tools/golden/export_fixtures.mjs
// ============================================================

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { compile } from '../../src/main.js';

const OUT = 'tests/fixtures/golden/inputs';

const FIXTURES = [
  // Cary 60, PVDF-HFP + 40 % GO, degradation series. Columns 2–3: t_0.
  { name: 'cary60_t0', file: 'examples/uv-vis/instrument/cary60_pvdf_hfp_40pctgo_2025-05-13.csv', x: 2, y: 3 },
  // CNNi: column 1 is wavelength (800 → 200 nm), column 2 the first sample.
  { name: 'cnni_s1', file: 'examples/uv-vis/instrument/CNNi.csv', x: 1, y: 2 },
];

mkdirSync(OUT, { recursive: true });
for (const f of FIXTURES) {
  const text = readFileSync(f.file, 'utf8');
  const r = await compile({ name: f.file, text: async () => text });
  if (r.status !== 'ok') throw new Error(`${f.file}: compiler status ${r.status}`);
  const pairs = [];
  for (let i = 0; i < r.columns[f.x].length; i++) {
    const x = r.columns[f.x][i], y = r.columns[f.y][i];
    if (Number.isFinite(x) && Number.isFinite(y)) pairs.push([x, y]);
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const doc = { source: f.file, columns: [f.x, f.y], x: pairs.map((p) => p[0]), y: pairs.map((p) => p[1]) };
  writeFileSync(`${OUT}/${f.name}.json`, JSON.stringify(doc));
  console.log(`${f.name}: ${pairs.length} points, x ${pairs[0][0]} → ${pairs[pairs.length - 1][0]}`);
}
