// examples/tools/fetch_large.mjs — downloads the public files that are
// too big to keep in git into examples/<technique>/public/_large/
// (ignored by git).
//
//   node examples/tools/fetch_large.mjs            all sets
//   node examples/tools/fetch_large.mjs mixtures   one set
//
// Licences and citations: examples/SOURCES.md. Files are saved
// as published; archives are unpacked with the system `unzip`.

import { mkdir, writeFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const examples = path.dirname(here);
const large = (technique) => path.join(examples, technique, 'public', '_large');
const zenodo = (record, key) => `https://zenodo.org/records/${record}/files/${encodeURIComponent(key)}?download=1`;

const MIXTURES = ['234_Oldhamit', '235_Mix1_90OEn+10Oldh', '236_Mix2_80OEn+20Oldh', '237_Mix3_70OEn+30Oldh',
  '238_Mix4_60OEn+40Oldh', '239_Mix5_50OEn+50Oldh', '240_Mix6_40OEn+60Oldh', '241_Mix7_30OEn+70Oldh',
  '242_Mix8_20OEn+80Oldh', '243_Mix9_10OEn+90Oldh', '244_Mix10_95OEn+5Oldh', '245_Mix11_97OEn+3Oldh',
  '246_Mix12_99OEn+1Oldh'];

const SETS = {
  // 13 reflectance spectra, 0.3–17 µm, of mixtures with known fractions
  // (calibration.cls, normalize.*), ~1.2 MB each. CC BY 4.0.
  mixtures: MIXTURES.map((m) => ({
    url: zenodo('15174002', `PAM#${m}_UV-VIS-IR.txt`),
    dir: large('reflectance'),
    file: `oldhamite_enstatite_mixtures/PAM${m}_UV-VIS-IR.txt`,
  })),
  // High-throughput CsPbBr3 nanocrystals: 1351 absorbance + emission
  // spectra in rows (transposed), absorbance clipped at 4.0. CC0.
  cspbbr: [{ url: zenodo('3962404', 'CsPbBr3_synthesis_dataset.zip'), dir: large('uv-vis'), file: 'cspbbr3/CsPbBr3_synthesis_dataset.zip', unzip: true }],
  // MC-TEMPO in water: 100 consecutive CVs at 50 mV/s, no header; columns
  // in threes per cycle (set E, current, measured E). 5.5 MB. CC BY 4.0.
  tempo: [{ url: zenodo('22938928', 'MC-TEMPO_CV.csv'), dir: large('electrochemistry'), file: 'tempo/MC-TEMPO_CV.csv' }],
};

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

const wanted = process.argv.slice(2);
for (const [name, items] of Object.entries(SETS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  for (const item of items) {
    const dest = path.join(item.dir, item.file);
    if (await exists(dest)) { console.log(`have ${item.file}`); continue; }
    await mkdir(path.dirname(dest), { recursive: true });
    // Zenodo refuses the default Node user agent.
    const res = await fetch(item.url, { headers: { 'User-Agent': 'vispectra-examples/1.0' } });
    if (!res.ok) { console.error(`✗ ${item.file}: HTTP ${res.status}`); process.exitCode = 1; continue; }
    await writeFile(dest, Buffer.from(await res.arrayBuffer()));
    console.log(`got  ${item.file}`);
    if (item.unzip) {
      const r = spawnSync('unzip', ['-o', '-q', dest, '-d', path.dirname(dest)], { stdio: 'inherit' });
      if (r.status !== 0) console.error(`  unzip it by hand: ${dest}`);
    }
  }
}
