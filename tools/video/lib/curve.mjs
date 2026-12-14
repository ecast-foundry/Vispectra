// ============================================================
// VIDEO — A CURVE FOR A DRAWN SCENE (read from an example file)
// ============================================================
// A tutorial's opening scene draws the spectrum it is about. The take
// reads it here from the example file: a column, optionally cleaned
// (a running median, the background taken off by SNIP, scaled to 0–1),
// and thinned to a few hundred points for the stage.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';

/** Columns of a plain CSV/TSV with one header row: { names, x, cols }. */
export function readTable(root, file) {
  const lines = fs.readFileSync(path.resolve(root, file), 'utf8').split(/\r?\n/).filter((l) => l.trim());
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const names = lines[0].split(sep).map((s) => s.trim());
  const rows = lines.slice(1).map((l) => l.split(sep).map(Number)).filter((r) => r.every(Number.isFinite));
  return { names, x: rows.map((r) => r[0]), cols: names.slice(1).map((_, j) => rows.map((r) => r[j + 1])) };
}

const median = (y, w) => y.map((_, i) => {
  const a = y.slice(Math.max(0, i - w), i + w + 1).sort((p, q) => p - q);
  return a[a.length >> 1];
});

/** SNIP background (iterative clipping), on log-log-sqrt values as in the method's paper. */
function snip(y, k) {
  const f = y.map((v) => Math.log(Math.log(Math.sqrt(Math.max(v, 0) + 1) + 1) + 1));
  let b = f.slice();
  for (let m = 1; m <= k; m++) {
    const n = b.slice();
    for (let i = m; i < b.length - m; i++) n[i] = Math.min(b[i], (b[i - m] + b[i + m]) / 2);
    b = n;
  }
  return b.map((v) => (Math.exp(Math.exp(v) - 1) - 1) ** 2 - 1);
}

/**
 * The column `name` of `file` as up to `n` points [[x, y]…], y in 0–1.
 * clean: a 5-point median and the background off (for a spectrum shown cleaned).
 * Thinning keeps each bin's extreme, so narrow bands are not lost.
 */
export function curveOf(root, file, name, { clean = false, n = 600, snipK = 120 } = {}) {
  const t = readTable(root, file);
  const j = t.names.indexOf(name) - 1;
  if (j < 0) throw new Error(`curveOf: no column "${name}" in ${file}`);
  let y = t.cols[j];
  if (clean) { y = median(y, 2); const b = snip(y, snipK); y = y.map((v, i) => v - b[i]); }
  const lo = Math.min(...y), hi = Math.max(...y);
  const step = Math.max(1, Math.ceil(y.length / n));
  const pts = [];
  for (let i = 0; i < y.length; i += step) {
    let k = i;
    for (let q = i; q < Math.min(y.length, i + step); q++) if (Math.abs(y[q] - lo) > Math.abs(y[k] - lo)) k = q;
    pts.push([t.x[k], (y[k] - lo) / (hi - lo)]);
  }
  return pts;
}
