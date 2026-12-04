// ============================================================
// examples/batch/ — the infographic example, one file per sample
// ============================================================
// The data of examples/infographic/ (three TiO₂, four techniques) split
// as a lab usually has it: one file per sample and technique, named
// {sample}_{technique}.csv. Each file's y column is named after its
// sample, so Vispectra ties it to the sample by itself.
//
//   node examples/tools/generate_batch.mjs
// ============================================================

import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';

const src = new URL('../infographic/', import.meta.url);
const out = new URL('../batch/', import.meta.url);
const read = (name) => readFileSync(new URL(name, src), 'utf8').trim().split('\n').map((l) => l.split(','));

const SOURCES = [
  ['xrd', 'xrd_muestras.csv'],
  ['drs', 'drs_muestras.csv'],
  ['raman', 'raman_muestras.csv'],
  ['cinetica', 'fotocatalisis_azul_metileno.csv'],
];

let n = 0;
for (const [tech, file] of SOURCES) {
  const [head, ...rows] = read(file);
  const samples = head.slice(1).filter((h) => !h.startsWith('sd '));
  samples.forEach((s) => {
    const yi = head.indexOf(s);
    const sd = head.indexOf(`sd ${s}`);
    const cols = sd > 0 ? [0, yi, sd] : [0, yi];
    const names = sd > 0 ? [head[0], s, `sd ${s}`] : [head[0], s];
    const text = [names, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.join(',')).join('\n');
    writeFileSync(new URL(`${s}_${tech}.csv`, out), `${text}\n`);
    n++;
  });
}
copyFileSync(new URL('logo.svg', src), new URL('logo.svg', out));
console.log(`${n} files in examples/batch/`);
