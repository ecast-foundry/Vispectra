// ============================================================
// SERVICES — ONE BUNDLE FOR WHAT WENT IN AND WHAT CAME OUT
// ============================================================
// One .zip for a work: the data and the recipes as they were given
// (in/), everything Vispectra wrote (out/: tables, reports, figures, the
// record), and MANIFEST.sha256 with the SHA-256 of every file in it, in
// the form `sha256sum -c MANIFEST.sha256` checks. The same for the app
// (a batch) and the command line (--zip); ready for Zenodo, a
// supplementary file or a colleague. Pure: bytes in, bytes out.
// ============================================================
import { makeZip } from './zip.js';
import { sha256Hex } from './expected.js';
import { CITATION } from '../citation.js';

const enc = new TextEncoder();
const bytesOf = (b) => (typeof b === 'string' ? enc.encode(b) : b instanceof Uint8Array ? b : new Uint8Array(b));

/** A path inside the bundle: forward slashes, no "..", no leading slash. */
export function bundlePath(p) {
  return String(p || '').replace(/\\/g, '/').split('/').filter((s) => s && s !== '.' && s !== '..').join('/') || 'file';
}

/**
 * @param {{ inputs: Array<{ path, bytes }>, outputs: Array<{ path, bytes }>, name?: string, date?: Date }} o
 * @returns {Promise<{ bytes: Uint8Array, manifest: string, files: Array<{ path, size, sha256 }> }>}
 */
export async function makeBundle({ inputs = [], outputs = [], name = 'vispectra', date = new Date() }) {
  const used = new Set();
  const entries = [];
  const add = (dir, f) => {
    const first = `${dir}/${bundlePath(f.path)}`;
    let p = first;
    for (let k = 2; used.has(p); k++) p = first.replace(/(\.[^./]+)?$/, (ext) => `_${k}${ext || ''}`);
    used.add(p);
    entries.push({ path: p, bytes: bytesOf(f.bytes) });
  };
  inputs.forEach((f) => add('in', f));
  outputs.forEach((f) => add('out', f));
  const files = [];
  for (const e of entries) files.push({ path: e.path, size: e.bytes.length, sha256: await sha256Hex(e.bytes) });
  const manifest = [
    `# ${name}: made with Vispectra ${CITATION.version} (DOI ${CITATION.zenodoVersion}) on ${date.toISOString().slice(0, 10)}.`,
    '# in/: the data and recipes as given. out/: what Vispectra wrote. Check with: sha256sum -c MANIFEST.sha256',
    ...files.map((f) => `${f.sha256}  ${f.path}`),
    '',
  ].join('\n');
  const root = bundlePath(name).replace(/\//g, '_').replace(/[^\w.-]+/g, '_') || 'vispectra';
  const zip = makeZip([...entries.map((e) => ({ name: `${root}/${e.path}`, bytes: e.bytes })), { name: `${root}/MANIFEST.sha256`, bytes: enc.encode(manifest) }], date);
  return { bytes: zip, manifest, files };
}
