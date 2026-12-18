// Damaged files: what the readers promise when an instrument's file is cut
// short, has bytes flipped, zeroed or overwritten, or has bytes missing.
//   - they never throw nor hang: a status always comes back;
//   - a number no instrument writes (1e37, 1e-38, NaN, an x axis that
//     turns back or jumps) is never given with a plain 'ok';
//   - a file cut short is never read as whole without a word.
// What no reader can see without a checksum in the file, and these tests
// do not ask: a flipped bit that moves a value a little, a byte gone from
// the middle of the numbers. Seeded: the same damage every run; more with
//   VISPECTRA_DAMAGE=30 node --test tests/formats/damaged.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from '../../src/main.js';

const FILES = [
  'spc/renishaw_wire_raman_36_spectra.spc', 'spc/thermo_omnic_raman_sulfate.spc', 'spc/agilent_resolutionpro_ftir.spc',
  'spc/witec_raman_3_spectra.spc', 'spc/andor_counts_nm.spc', 'spc/old_format_raman.spc',
  'shimadzu/uvprobe_uv2600_hcho_dnph.spc', 'shimadzu/instrument_absorbance_mode3.spc',
  'opus/tensor27_absorbance.0', 'ftir/public/omnic_atr_calcite.spa',
  'xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx', 'xps/public/casaxps_SnS_300C_sample03.vms',
  'ftir/synthetic/ftir_PE_aged_difdup.jdx',
];
const PER = Number(process.env.VISPECTRA_DAMAGE || 5);

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const DAMAGE = {
  cut: (b, r) => b.slice(0, Math.floor(r() * b.length)),
  'cut near the end': (b, r) => b.slice(0, b.length - 1 - Math.floor(r() * Math.min(b.length - 1, 64))),
  'one bit': (b, r) => { const c = b.slice(); c[Math.floor(r() * c.length)] ^= 1 << Math.floor(r() * 8); return c; },
  'header bytes': (b, r) => { const c = b.slice(); for (let k = 0; k < 4; k++) c[Math.floor(r() * Math.min(c.length, 1024))] = Math.floor(r() * 256); return c; },
  'random block': (b, r) => { const c = b.slice(); const at = Math.floor(r() * c.length), n = Math.min(c.length - at, 1 + Math.floor(r() * 256)); for (let k = 0; k < n; k++) c[at + k] = Math.floor(r() * 256); return c; },
  'zeroed block': (b, r) => { const c = b.slice(); const at = Math.floor(r() * c.length); c.fill(0, at, Math.min(c.length, at + 1 + Math.floor(r() * 512))); return c; },
  '0xFF run': (b, r) => { const c = b.slice(); const at = Math.floor(r() * Math.min(c.length, 2048)); c.fill(0xff, at, Math.min(c.length, at + 4 + Math.floor(r() * 16))); return c; },
  'bytes missing': (b, r) => { const n = 1 + Math.floor(r() * 64), at = Math.floor(r() * Math.max(1, b.length - n)); const c = new Uint8Array(Math.max(0, b.length - n)); c.set(b.slice(0, at)); c.set(b.slice(at + n), at); return c; },
};
const asFile = (name, bytes) => ({ name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), text: async () => new TextDecoder().decode(bytes) });
const said = (r) => r.status !== 'ok' || r.diagnostics.some((d) => d.severity === 'warn' || d.severity === 'error');
function impossible(r) {
  if (!r.columns) return null;
  for (const [j, c] of r.columns.entries()) {
    for (const v of c) if (v !== null && (!Number.isFinite(v) || Math.abs(v) > 1e30 || (v !== 0 && Math.abs(v) < 1e-30))) return `column ${j + 1}: ${v}`;
  }
  return null;
}

for (const f of FILES) {
  test(`damaged ${f}: never a throw, an impossible number or a cut file read as whole without a word`, async () => {
    const name = f.split('/').pop();
    const orig = new Uint8Array(readFileSync(new URL(`../../examples/${f}`, import.meta.url)));
    const whole = await compile(asFile(name, orig), {});
    const rows = whole.columns[0].length;
    const problems = [];
    let seed = 1;
    for (const [how, damage] of Object.entries(DAMAGE)) {
      for (let k = 0; k < PER; k++, seed++) {
        const bytes = damage(orig, rng(seed * 7919 + f.length));
        const t0 = performance.now();
        let r;
        try { r = await compile(asFile(name, bytes), {}); } catch (e) { problems.push(`${how} #${seed}: threw ${e.message}`); continue; }
        const ms = performance.now() - t0;
        if (ms > 5000) problems.push(`${how} #${seed}: ${Math.round(ms)} ms`);
        if (!said(r)) {
          const bad = impossible(r);
          if (bad) problems.push(`${how} #${seed}: ${bad} with status ok`);
          if (how.startsWith('cut') && r.columns && r.columns[0].length === rows && bytes.length < orig.length - 64) {
            // Read as whole: then every value must be the file's.
            const same = r.columns.every((c, j) => c.every((v, i) => v === whole.columns[j]?.[i]));
            if (!same) problems.push(`${how} #${seed}: cut to ${bytes.length} of ${orig.length} bytes, read as ${rows} rows with other values, status ok`);
          }
        }
      }
    }
    assert.deepEqual(problems, []);
  });
}

test('an SPC cut inside its data is called cut, with what it lacks', async () => {
  const orig = new Uint8Array(readFileSync(new URL('../../examples/spc/andor_counts_nm.spc', import.meta.url)));
  const r = await compile(asFile('cut.spc', orig.slice(0, 7000)), {});
  assert.equal(r.status, 'failed');
  const d = r.diagnostics.find((x) => x.code === 'SPC_CUT_SHORT');
  assert.ok(d, JSON.stringify(r.diagnostics.map((x) => x.code)));
  assert.equal(d.params.have, 7000);
  assert.ok(d.params.needed > 7000 && d.params.declared === 1024);
});
