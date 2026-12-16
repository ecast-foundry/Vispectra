// ============================================================
// FORMATS — Compound File (OLE2) container
// ============================================================
// The container of old Office files and of programs such as Shimadzu
// UVProbe: a small file system in one file. Published by Microsoft as
// [MS-CFB]; only reading, and only what is needed to list the streams
// and take their bytes.
//
//   0     D0 CF 11 E0 A1 B1 1A E1
//   0x1E  sector size, as a power of two (9: 512, 12: 4096)
//   0x20  mini sector size (6: 64)
//   0x30  first directory sector
//   0x38  streams smaller than this (4096) live in the mini stream
//   0x3C  first mini FAT sector; 0x44 first DIFAT sector, 0x48 how many
//   0x4C  the first 109 FAT sector numbers (the DIFAT)
// Sector n starts at (n + 1) × size. The FAT chains the sectors of each
// stream; 0xFFFFFFFE ends a chain. The directory is a list of 128-byte
// entries (name in UTF-16, type, left/right siblings, first child, first
// sector, size), a tree per storage.
//
// Output (readCfb): Map of "Storage/Sub/Stream" → bytes (Uint8Array).
// ============================================================

const SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const END = 0xfffffffe;
const NONE = 0xffffffff;

/** True when the bytes are a Compound File (OLE2). */
export function isCfb(bytes) {
  return !!bytes && bytes.length >= 512 && SIGNATURE.every((b, i) => bytes[i] === b);
}

/** Every stream of a Compound File, by its path; throws on a damaged file. */
export function readCfb(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = (o) => dv.getUint32(o, true);
  const shift = dv.getUint16(0x1e, true);
  if (shift !== 9 && shift !== 12) throw new Error('CFB: sector size');
  const size = 1 << shift;
  const miniSize = 1 << dv.getUint16(0x20, true);
  const cutoff = u32(0x38);
  const sectorAt = (n) => (n + 1) * size;
  const maxSectors = Math.ceil(bytes.length / size);

  // The FAT: its sectors are listed in the header, then in DIFAT sectors.
  const fatSectors = [];
  for (let i = 0; i < 109; i++) { const s = u32(0x4c + 4 * i); if (s < maxSectors) fatSectors.push(s); }
  for (let d = u32(0x44), guard = 0; d !== END && d !== NONE && d < maxSectors && guard < maxSectors; guard++) {
    for (let i = 0; i < size / 4 - 1; i++) { const s = u32(sectorAt(d) + 4 * i); if (s < maxSectors) fatSectors.push(s); }
    d = u32(sectorAt(d) + size - 4);
  }
  const fat = [];
  for (const s of fatSectors) for (let i = 0; i < size / 4; i++) if (sectorAt(s) + 4 * i + 4 <= bytes.length) fat.push(u32(sectorAt(s) + 4 * i));

  const chain = (start, table) => {
    const out = [];
    for (let s = start; s !== END && s !== NONE && s < table.length && out.length <= table.length; s = table[s]) out.push(s);
    return out;
  };
  const join = (sectors, unit, at, length) => {
    const out = new Uint8Array(Math.min(length, sectors.length * unit));
    sectors.forEach((s, i) => {
      const from = at(s), n = Math.min(unit, out.length - i * unit);
      if (n > 0) out.set(bytes.subarray(from, Math.min(from + n, bytes.length)), i * unit);
    });
    return out;
  };
  const regular = (start, length) => join(chain(start, fat), size, sectorAt, length);

  // The directory.
  const dirSectors = chain(u32(0x30), fat);
  const dir = regular(u32(0x30), dirSectors.length * size);
  const ddv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
  const entries = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const nameLen = Math.min(64, ddv.getUint16(o + 64, true));
    let name = '';
    for (let i = 0; i + 2 < nameLen; i += 2) name += String.fromCharCode(ddv.getUint16(o + i, true));
    entries.push({
      name, type: dir[o + 66], left: ddv.getUint32(o + 68, true), right: ddv.getUint32(o + 72, true),
      child: ddv.getUint32(o + 76, true), start: ddv.getUint32(o + 116, true), size: ddv.getUint32(o + 120, true),
    });
  }
  const root = entries[0];
  if (!root || root.type !== 5) throw new Error('CFB: no root');

  // The mini stream (in the root's sectors) and its FAT.
  const miniStream = regular(root.start, root.size);
  const miniFat = [];
  const mf = regular(u32(0x3c), u32(0x40) * size);
  for (let i = 0; i + 4 <= mf.length; i += 4) miniFat.push(new DataView(mf.buffer, mf.byteOffset).getUint32(i, true));
  const mini = (start, length) => {
    const sectors = chain(start, miniFat);
    const out = new Uint8Array(Math.min(length, sectors.length * miniSize));
    sectors.forEach((s, i) => {
      const n = Math.min(miniSize, out.length - i * miniSize);
      if (n > 0) out.set(miniStream.subarray(s * miniSize, s * miniSize + n), i * miniSize);
    });
    return out;
  };

  // Walk the tree: each storage's children are its child and that child's siblings.
  const streams = new Map();
  const seen = new Set();
  const walk = (id, prefix) => {
    if (id === NONE || id >= entries.length || seen.has(id)) return;
    seen.add(id);
    const e = entries[id];
    walk(e.left, prefix);
    walk(e.right, prefix);
    const path = prefix + e.name;
    if (e.type === 2) streams.set(path, e.size < cutoff ? mini(e.start, e.size) : regular(e.start, e.size));
    else if (e.type === 1) walk(e.child, path + '/');
  };
  walk(root.child, '');
  return streams;
}
