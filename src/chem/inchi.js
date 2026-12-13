// ============================================================
// CHEM — InChI: read with the IUPAC library, drawn as a SMILES
// ============================================================
// inchi-js (assets/vendor, MIT, cheminfo) is the official IUPAC InChI C
// library compiled to WebAssembly, embedded in one file: no network.
// It turns an InChI into atoms and bonds (no coordinates); here they are
// written as a SMILES, which structures.js lays out and draws as always.
//
//   isInchi(text)            whether a molecule was given as InChI
//   inchiSmiles(inchi)       → SMILES | { error: 'inchi' | 'library' } | null
//                              (null: the library
//                              is reading it; 'vispectra:chem-ready' follows)
//   structureToSmiles(st)    the atoms and bonds as a SMILES (pure)
//
// The library loads only when an InChI is written (≈ 600 KB).
// Stereo (wedges) is not drawn: a structure in a figure shows the skeleton.
// ============================================================

const LIB = '../../assets/vendor/inchi-js.min.mjs';

/** "InChI=1S/…" (standard) or "InChI=1/…". */
export const isInchi = (s) => /^InChI=1S?\//.test(String(s || ''));

let lib = null;
let failed = null;
const known = new Map();   // InChI → SMILES | { error }
const reading = new Set();
const MAX_KNOWN = 200;

/** The SMILES of an InChI, once the library has read it (see the header). */
export function inchiSmiles(inchi) {
  if (known.has(inchi)) return known.get(inchi);
  if (failed) return { error: 'library' };
  if (!reading.has(inchi)) {
    reading.add(inchi);
    read(inchi);
  }
  return null;
}

async function read(inchi) {
  let out;
  try {
    lib ||= await import(LIB);
    const r = await lib.structureFromInchi(inchi);
    out = r.returnCode < 0 || !r.atoms?.length ? { error: 'inchi' } : structureToSmiles(r);
  } catch (err) {
    if (!lib) failed = err;
    out = { error: lib ? 'inchi' : 'library' };
  }
  if (known.size >= MAX_KNOWN) known.delete(known.keys().next().value);
  known.set(inchi, out);
  reading.delete(inchi);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('vispectra:chem-ready'));
}

// ── Atoms and bonds → SMILES ────────────────────────────────

// Valences of the SMILES organic subset: written without brackets when
// the hydrogens are the ones these imply.
const ORGANIC = { B: [3], C: [4], N: [3, 5], O: [2], P: [3, 5], S: [2, 4, 6], F: [1], Cl: [1], Br: [1], I: [1] };

/** Hydrogens a bare organic atom gets with these bonds; -1 if none fits. */
function impliedH(el, order) {
  for (const v of ORGANIC[el] || []) if (v >= order) return v - order;
  return -1;
}

/** The valence a charged atom wants (for placing double bonds). */
function wantedValence(el, charge) {
  if (el === 'C' || el === 'Si') return 4 - Math.abs(charge);
  if (el === 'B') return 3 + charge;
  if (el === 'N' || el === 'P') return 3 + charge;
  if (el === 'O' || el === 'S' || el === 'Se') return 2 + charge;
  return null;
}

const ALT = (type) => type >= 4; // aromatic, alternating, tautomeric

/**
 * Bonds as { a, b, order } once each (InChI lists a bond under one or both
 * of its atoms), alternating bonds given single or double (Kekulé form).
 */
function bondsOf(atoms) {
  const seen = new Map();
  atoms.forEach((atom, i) => {
    for (const bd of atom.bonds || []) {
      const j = bd.to;
      if (!(j >= 0 && j < atoms.length) || j === i) continue;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (!seen.has(key)) seen.set(key, { a: Math.min(i, j), b: Math.max(i, j), type: bd.type });
    }
  });
  const bonds = [...seen.values()];
  const hOf = (i) => hydrogens(atoms[i]);
  // Alternating bonds count one each; an atom whose valence asks for one
  // more takes a double bond among them: a maximum matching.
  const order = new Array(atoms.length).fill(0);
  for (const bd of bonds) {
    const o = ALT(bd.type) ? 1 : Math.max(1, Math.min(3, bd.type || 1));
    order[bd.a] += o; order[bd.b] += o;
  }
  const needs = atoms.map((atom, i) => {
    const v = wantedValence(atom.element, atom.charge || 0);
    return v !== null && bonds.some((bd) => ALT(bd.type) && (bd.a === i || bd.b === i)) && order[i] + hOf(i) < v;
  });
  const alt = bonds.filter((bd) => ALT(bd.type) && needs[bd.a] && needs[bd.b]);
  const mate = new Array(atoms.length).fill(-1);
  const adj = atoms.map(() => []);
  for (const bd of alt) { adj[bd.a].push(bd.b); adj[bd.b].push(bd.a); }
  const augment = (u, seenSet) => {
    for (const v of adj[u]) {
      if (seenSet.has(v)) continue;
      seenSet.add(v);
      if (mate[v] < 0 || augment(mate[v], seenSet)) { mate[u] = v; mate[v] = u; return true; }
    }
    return false;
  };
  for (let i = 0; i < atoms.length; i++) if (needs[i] && mate[i] < 0) augment(i, new Set([i]));
  return bonds.map((bd) => ({
    a: bd.a, b: bd.b,
    order: ALT(bd.type) ? (mate[bd.a] === bd.b ? 2 : 1) : Math.max(1, Math.min(3, bd.type || 1)),
  }));
}

/** Hydrogens on an atom: [auto (-1: by valence), ¹H, ²H, ³H]. */
function hydrogens(atom) {
  const h = atom.implicitH || [0, 0, 0, 0];
  return Math.max(0, h[0] || 0) + (h[1] || 0) + (h[2] || 0) + (h[3] || 0);
}
const autoH = (atom) => (atom.implicitH?.[0] ?? 0) < 0;

function atomText(atom, order) {
  const el = atom.element || '*';
  const charge = atom.charge || 0;
  const mass = atom.isotopicMass > 0 && atom.isotopicMass < 1000 ? atom.isotopicMass : 0;
  const plain = ORGANIC[el] && !charge && !mass && !atom.radical;
  const h = hydrogens(atom);
  if (plain && (autoH(atom) || impliedH(el, order) === h)) return el;
  // In brackets the hydrogens are written: "by valence" counted here.
  const n = autoH(atom) ? Math.max(0, (wantedValence(el, charge) ?? order) - order) : h;
  const hs = n === 0 ? '' : n === 1 ? 'H' : `H${n}`;
  const q = !charge ? '' : charge === 1 ? '+' : charge === -1 ? '-' : charge > 0 ? `+${charge}` : `-${-charge}`;
  return `[${mass || ''}${el}${hs}${q}]`;
}

/**
 * Nitro and N-oxides as chemists draw them: InChI gives a pentavalent
 * N(=O)=O; one N=O becomes N⁺–O⁻ (the same molecule, one double bond).
 */
function chargeSeparate(atoms, bonds) {
  const order = atoms.map(() => 0);
  const degree = atoms.map(() => 0);
  for (const bd of bonds) { order[bd.a] += bd.order; order[bd.b] += bd.order; degree[bd.a]++; degree[bd.b]++; }
  atoms.forEach((atom, i) => {
    if (atom.element !== 'N' || atom.charge || order[i] + hydrogens(atom) !== 5) return;
    const bd = bonds.find((b) => b.order === 2 && (b.a === i || b.b === i) && (() => {
      const o = b.a === i ? b.b : b.a;
      return atoms[o].element === 'O' && !atoms[o].charge && degree[o] === 1 && hydrogens(atoms[o]) === 0;
    })());
    if (!bd) return;
    const o = bd.a === i ? bd.b : bd.a;
    bd.order = 1;
    atom.charge = 1;
    atoms[o].charge = -1;
  });
}

const BOND_TEXT = ['', '', '=', '#'];
const ringLabel = (n) => (n < 10 ? String(n) : `%${n}`);

/**
 * Hydrogen atoms on one heavy atom (InChI writes them out at stereo
 * centres) counted on that atom instead: a skeleton has no "H" labels.
 */
function foldHydrogens(atoms) {
  const isLoneH = (atom) => atom.element === 'H' && !atom.charge && !(atom.isotopicMass > 0);
  const partner = atoms.map(() => []);
  atoms.forEach((atom, i) => {
    for (const bd of atom.bonds || []) {
      if (bd.to >= 0 && bd.to < atoms.length && bd.to !== i) { partner[i].push(bd.to); partner[bd.to].push(i); }
    }
  });
  const drop = atoms.map((atom, i) => isLoneH(atom) && new Set(partner[i]).size === 1 && atoms[partner[i][0]].element !== 'H');
  if (!drop.some(Boolean)) return atoms;
  const extra = atoms.map(() => 0);
  atoms.forEach((_, i) => { if (drop[i]) extra[partner[i][0]]++; });
  const index = [];
  let n = 0;
  atoms.forEach((_, i) => { index[i] = drop[i] ? -1 : n++; });
  return atoms.flatMap((atom, i) => {
    if (drop[i]) return [];
    const h = [...(atom.implicitH || [0, 0, 0, 0])];
    if (extra[i]) h[0] = Math.max(0, h[0]) + extra[i];
    return [{ ...atom, implicitH: h, bonds: (atom.bonds || []).filter((bd) => index[bd.to] >= 0).map((bd) => ({ ...bd, to: index[bd.to] })) }];
  });
}

/** The structure read from an InChI as a SMILES (Kekulé, no stereo). */
export function structureToSmiles({ atoms: raw = [] } = {}) {
  if (!raw.length) return { error: 'empty' };
  const atoms = foldHydrogens(raw).map((atom) => ({ ...atom }));
  const bonds = bondsOf(atoms);
  chargeSeparate(atoms, bonds);
  const nbrs = atoms.map(() => []);
  for (const bd of bonds) { nbrs[bd.a].push({ to: bd.b, order: bd.order }); nbrs[bd.b].push({ to: bd.a, order: bd.order }); }
  const valence = nbrs.map((list) => list.reduce((s, n) => s + n.order, 0));

  // A spanning tree by depth-first search; other bonds close rings.
  const parent = new Array(atoms.length).fill(-2);
  const children = atoms.map(() => []);
  const closures = atoms.map(() => []); // { other, order, open }
  const roots = [];
  for (let start = 0; start < atoms.length; start++) {
    if (parent[start] !== -2) continue;
    roots.push(start);
    parent[start] = -1;
    const onPath = new Set();
    const dfs = (u) => {
      onPath.add(u);
      for (const n of nbrs[u]) {
        if (n.to === parent[u]) continue; // the tree bond back up
        if (parent[n.to] === -2) {
          parent[n.to] = u;
          children[u].push(n);
          dfs(n.to);
        } else if (onPath.has(n.to) && !closures[n.to].some((c) => c.other === u)) {
          // a ring: opened at the earlier atom, closed here
          closures[n.to].push({ other: u, order: n.order, open: true });
          closures[u].push({ other: n.to, order: n.order, open: false });
        }
      }
      onPath.delete(u);
    };
    dfs(start);
  }

  // Ring digits, reused once a ring is closed.
  const free = [];
  let next = 1;
  const digitOf = new Map(); // "a-b" → digit
  const write = (u) => {
    let s = atomText(atoms[u], valence[u]);
    // closings first, then openings, in the order met
    for (const c of closures[u]) {
      const key = c.open ? `${u}-${c.other}` : `${c.other}-${u}`;
      if (c.open) {
        const d = free.length ? free.shift() : next++;
        digitOf.set(key, d);
        s += BOND_TEXT[c.order] + ringLabel(d);
      } else {
        const d = digitOf.get(key);
        s += ringLabel(d);
        free.push(d); free.sort((x, y) => x - y);
      }
    }
    const kids = children[u];
    kids.forEach((n, k) => {
      const branch = BOND_TEXT[n.order] + write(n.to);
      s += k < kids.length - 1 ? `(${branch})` : branch;
    });
    return s;
  };
  return roots.map(write).join('.');
}
