// ============================================================
// VIDEO — THE APP'S OWN NUMBERS, FOR THE DRAWN SCENES
// ============================================================
// A case's charts (a Tauc plot with its two lines, the band gap for six
// fit windows, the area under four baselines…) are drawn by the stage,
// but their numbers come from here: the repository's file, read by the
// app's compiler, treated by the app's science module. What the video
// draws is what the app computes.
//
//   table(root, file)                  → the compile result (columns, preamble…)
//   spectrumOf(root, file, col, units) → a Spectrum of column `col` (1 = first y)
//   pipe(spectrum, steps)              → runPipeline's output
//   result(out, op)                    → the values of op's (first) result
//   series(...), seriesPipe(...)       → the same for series
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { compile } from '../../../src/main.js';
import { createSpectrum, createSeries, runPipeline, runSeriesPipeline } from '../../../src/science/index.js';

export async function table(root, file) {
  const bytes = fs.readFileSync(path.join(root, file));
  const f = { name: path.basename(file), text: async () => bytes.toString('latin1'), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) };
  let r = await compile(f);
  if (r.status === 'needs_disambiguation') throw new Error(`${file}: the compiler asks; give it resolutions`);
  return r;
}

/** Points sorted by x, without missing values. */
export function clean(x, y) {
  const p = x.map((v, i) => [v, y[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)).sort((a, b) => a[0] - b[0]);
  return { x: p.map((q) => q[0]), y: p.map((q) => q[1]) };
}

export async function spectrumOf(root, file, col, { xUnit, yQuantity }) {
  const r = await table(root, file);
  const { x, y } = clean(r.columns[0], r.columns[col]);
  return createSpectrum({ x, y, xUnit, yQuantity });
}

export const pipe = (s, steps) => {
  const out = runPipeline(s, steps);
  if (!out.ok) throw new Error(JSON.stringify(out.diagnostics.filter((d) => d.severity === 'error')));
  return out;
};
export const result = (out, op) => out.results.find((r) => r.op === op)?.result?.values;
export { createSeries, runSeriesPipeline };

/** Rounds for display, as the app would show it. */
export const fix = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : '—');

/** A number as the app's results panel writes it (value ± SE, 2 significant figures in the SE). */
export { formatNumber as shown } from '../../../src/ui/resultsPanel.js';
